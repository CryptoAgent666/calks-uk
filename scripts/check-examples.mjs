// Types worked examples into the built calculators and checks that the expected figure is on the screen. Two lists:
//   published  scripts/published-examples.json: examples from GOV.UK, HMRC manuals, DWP, Age UK, lenders, NICE and others
//   page       scripts/page-examples.json: the examples, tables and sums in the text of our own pages
//
//   npm run build && npm run check:examples          both lists, about five minutes
//   node scripts/check-examples.mjs 1/4              one quarter, to run four side by side
//   LIST=published node scripts/check-examples.mjs   one list only, about a minute
//   DIST=/path/to/dist node scripts/check-examples.mjs
//
// scripts/published-examples.json holds [slug, [[field, value], …], [text to find, …], "own sum"?]. A field is one of:
//   "Label"           the first field with this label        "#id"     by id
//   "=Whole label"    the same, but nothing longer           "[2]"     the second box of the tool
//   "2:Label"         the second field with this label       "@Text"   a button; "@=Whole text" for a button or tab
// A figure to find must stand on its own; "£12,06…" asks only for the start. Drop-down lists are not searched.
// Where each figure comes from is in AUDIT-2026-12-29-examples.md. "own sum" marks the few where no worked example was
// found and the figure is a sum done by hand from the published rate or formula. The clock is fixed, so examples with
// ages and dates do not drift. When a rate changes, take the new figure from the source, not from our result.
//
// scripts/page-examples.json holds [slug, [[field, value], …], [text to find in the tool, …], [text to find on the page
// outside the tool, …], "energy"?]. It fails when the tool changes, or when the last copy of a figure leaves the page. It
// does not see one wrong copy beside a right one, and with an empty fourth field it does not look at the page at all.
// "energy" marks the cases that change with the Ofgem price cap each quarter.
import { createServer } from 'node:http'
import { readFile, readdir } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import { homedir } from 'node:os'
import { extname, join } from 'node:path'
import { createRequire } from 'node:module'

const NOW = new Date('2026-12-29T09:00:00Z')
const DIST = process.env.DIST || new URL('../dist', import.meta.url).pathname
const [part, parts] = (process.argv[2] || '1/1').split('/').map(Number)
const require = createRequire(import.meta.url)

// Playwright is not a dependency of the site: take it from the project if it is there, else from the npx cache. Several
// versions can be cached, so use the first one whose browser starts. The rule keeps every other host out: ads, statistics.
async function launch() {
  const cache = join(homedir(), '.npm/_npx')
  const cached = existsSync(cache) ? (await readdir(cache)).map((dir) => join(cache, dir, 'node_modules/playwright')).filter(existsSync) : []
  for (const name of ['playwright', ...cached]) {
    try { return await require(name).chromium.launch({ args: ['--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1'] }) } catch { /* not installed, or its browser is missing */ }
  }
  throw new Error('Playwright is not installed. Run: npx playwright install chromium')
}

const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.json': 'application/json' }
const server = createServer(async (req, res) => {
  let path = decodeURIComponent(req.url.split('?')[0])
  if (path.endsWith('/')) path += 'index.html'
  try {
    const body = await readFile(join(DIST, path))
    res.writeHead(200, { 'content-type': TYPES[extname(path)] || 'application/octet-stream', 'cache-control': 'max-age=3600' })
    res.end(body)
  } catch {
    res.writeHead(404)
    res.end()
  }
})

const read = async (name) => JSON.parse(await readFile(new URL(`./${name}-examples.json`, import.meta.url), 'utf8')).map((row) => [name, ...row])
const all = (await Promise.all((process.env.LIST ? [process.env.LIST] : ['published', 'page']).map(read))).flat()
const examples = all.filter((_, i) => i % parts === part - 1)
await new Promise((done) => server.listen(0, '127.0.0.1', done))
const base = `http://127.0.0.1:${server.address().port}`
const browser = await launch()

// One page for each worker, so scripts come from the cache. Every load starts with nothing stored.
async function open() {
  const context = await browser.newContext({ viewport: { width: 360, height: 900 } })
  await context.clock.setFixedTime(NOW)
  await context.addInitScript(() => { localStorage.clear(); sessionStorage.clear() })
  const page = await context.newPage()
  page.setDefaultTimeout(8_000)
  page.failures = []
  page.on('pageerror', (e) => page.failures.push(e.message.slice(0, 120)))
  return page
}

// A figure must stand on its own: "£20" is not found in "£200", nor "600 litres" in "3,600 litres". Pence may follow.
// "£12,06…" asks only for the start, where the source rounds in another way.
function has(text, want) {
  const start = want.endsWith('…')
  const part = start ? want.slice(0, -1) : want
  const before = /^\d/.test(part) ? '(?<!\\d|\\d[.,])' : ''
  const after = !start && /\d$/.test(part) ? (part.includes('.') ? '(?!\\d)' : '(?!\\d|,\\d)') : ''
  return new RegExp(before + part.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + after).test(text)
}

// The text of the tool without its drop-down lists: they hold the same figures whatever the answer is
const textOf = (tool) => tool.evaluate((el) => {
  const lists = [...el.querySelectorAll('select')]
  lists.forEach((list) => list.style.setProperty('display', 'none', 'important'))
  const text = el.innerText.replace(/\s+/g, ' ')
  lists.forEach((list) => list.style.removeProperty('display'))
  return text
})

const weak = new Set()
async function run(page, [list, slug, steps, expected, onPage]) {
  try {
    page.failures.length = 0
    await page.goto(`${base}/calculator/${slug}/`, { waitUntil: 'domcontentloaded' })
    const tool = page.locator('[data-calc-root]').first()
    await tool.scrollIntoViewIfNeeded()
    // the calculator answers only once React has taken it over
    await page.waitForFunction(() => [...document.querySelectorAll('[data-calc-root] :is(input, textarea, select, button)')]
      .some((el) => Object.keys(el).some((key) => key.startsWith('__react'))), null, { timeout: 15_000 })
    const untouched = await textOf(tool)
    // a tab opened earlier stays in the page, hidden, with its own fields
    const shown = page.locator(':not([hidden] *)')
    for (const [field, value] of steps) {
      if (field.startsWith('@=')) { await tool.locator(`button:text-is(${JSON.stringify(field.slice(2))})`).first().click(); continue }
      if (field.startsWith('@')) { await tool.getByRole('button', { name: field.slice(1) }).first().click(); continue }
      const el = field.startsWith('#') ? tool.locator(field)
        : field.startsWith('[') ? tool.locator('input').and(shown).nth(field.slice(1, -1) - 1)
        : /^\d:/.test(field) ? tool.getByLabel(field.slice(2)).and(shown).nth(field[0] - 1)
        : field.startsWith('=') ? tool.getByLabel(field.slice(1), { exact: true }).and(shown).first()
        : tool.getByLabel(field).and(shown).first()
      // a field inside a closed "work it out" section: open the section first
      const kind = await el.evaluate((node) => { const section = node.closest('details'); if (section) section.open = true; return `${node.tagName} ${node.type}` })
      if (/select/i.test(kind)) await el.selectOption(value)
      else if (/checkbox|radio|button/i.test(kind)) await el.click()
      else if (/date|month|range/.test(kind)) await el.fill(value)
      else {
        await el.focus()
        await page.keyboard.press('ControlOrMeta+a')
        if (value) await page.keyboard.type(value)
        else await page.keyboard.press('Backspace')
      }
    }
    // the answer is there at once in nearly every tool; the slowest get up to 400 ms
    let text, missing
    for (let wait = 0; wait <= 400; wait += 50) {
      if (wait) await page.waitForTimeout(50)
      text = await textOf(tool)
      missing = expected.filter((want) => !has(text, want))
      if (!missing.length) break
    }
    // Every figure was there before anything was typed, so a wrong answer would match too
    if (!missing.length && text !== untouched && expected.every((want) => has(untouched, want))) weak.add(`${slug} ${JSON.stringify(steps)} ${JSON.stringify(expected)}`)
    if (list === 'page' && onPage.length) {
      const around = await page.evaluate(() => {
        const main = document.querySelector('main').cloneNode(true)
        main.querySelectorAll('[data-calc-root], script, style').forEach((el) => el.remove())
        // or two table cells run together: "400" and "600" would read "400600"
        main.querySelectorAll('td, th, li, p, div, h2, h3, summary, br').forEach((el) => el.after(' '))
        return main.textContent.replace(/\s+/g, ' ')
      })
      missing.push(...onPage.filter((want) => !has(around, want)).map((want) => `${want} in the text of the page`))
    }
    return [...missing.map((want) => `no "${want}"`), ...page.failures, .../NaN|Infinity|undefined/.test(text) ? ['NaN on the screen'] : []]
  } catch (e) {
    return [e.message.split('\n')[0].slice(0, 200)]
  }
}

let next = 0
let failed = 0
await Promise.all(Array.from({ length: 6 }, async () => {
  const page = await open()
  while (next < examples.length) {
    const example = examples[next++]
    let problems = await run(page, example)
    if (problems.length) problems = await run(page, example) // a slow machine can miss the first try
    if (!problems.length) continue
    failed++
    console.log(`✗ ${example[1]} ${JSON.stringify(example[2])}\n    ${problems.join('; ')}`)
  }
}))
await browser.close()
server.close()
const ours = examples.filter((e) => e[0] === 'page').length
const own = examples.filter((e) => e[0] === 'published' && e[4]).length
console.log(`${failed ? '✗' : '✓'} worked examples: ${examples.length - failed} of ${examples.length} match (${examples.length - own - ours} published, ${own} our own sums, ${ours} from our pages)`)
if (weak.size) console.log(`• ${weak.size} of them name only figures that the tool shows before anything is typed, so they prove little${process.env.WEAK ? ':\n  ' + [...weak].join('\n  ') : ' (WEAK=1 lists them)'}`)
process.exit(failed ? 1 : 0)
