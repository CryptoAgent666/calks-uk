// Types worked examples from outside the site (GOV.UK, HMRC manuals, DWP, Age UK, lenders, NICE and others) into the
// built calculators and checks that the published figure is on the screen.
//
//   npm run build && npm run check:examples          all of them, about a minute
//   node scripts/check-examples.mjs 1/2              one half, to run two halves side by side
//   DIST=/path/to/dist node scripts/check-examples.mjs
//
// scripts/published-examples.json holds [slug, [[field, value], …], [text to find, …], "own sum"?]. A field is a label,
// "#id" or "@button". Where each figure comes from is in AUDIT-2026-12-29-examples.md. "own sum" marks the few where no
// worked example was found and the figure is a sum done by hand from the published rate or formula. The clock is fixed, so
// examples with ages and dates do not drift. When a rate changes, take the new figure from the source, not from our result.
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
// versions can be cached, so use the first one whose browser starts.
async function launch() {
  const cache = join(homedir(), '.npm/_npx')
  const cached = existsSync(cache) ? (await readdir(cache)).map((dir) => join(cache, dir, 'node_modules/playwright')).filter(existsSync) : []
  for (const name of ['playwright', ...cached]) {
    try { return await require(name).chromium.launch() } catch { /* not installed, or its browser is missing */ }
  }
  throw new Error('Playwright is not installed. Run: npx playwright install chromium')
}

const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.json': 'application/json' }
const server = createServer(async (req, res) => {
  let path = decodeURIComponent(req.url.split('?')[0])
  if (path.endsWith('/')) path += 'index.html'
  try {
    const body = await readFile(join(DIST, path))
    res.writeHead(200, { 'content-type': TYPES[extname(path)] || 'application/octet-stream' })
    res.end(body)
  } catch {
    res.writeHead(404)
    res.end()
  }
})

const all = JSON.parse(await readFile(new URL('./published-examples.json', import.meta.url), 'utf8'))
const examples = all.filter((_, i) => i % parts === part - 1)
await new Promise((done) => server.listen(0, '127.0.0.1', done))
const base = `http://127.0.0.1:${server.address().port}`
const browser = await launch()

async function run([slug, steps, expected]) {
  const context = await browser.newContext({ viewport: { width: 360, height: 900 } })
  try {
    await context.clock.setFixedTime(NOW)
    await context.route((url) => !url.href.startsWith(base), (route) => route.abort())
    const page = await context.newPage()
    page.setDefaultTimeout(8_000)
    const errors = []
    page.on('pageerror', (e) => errors.push(e.message.slice(0, 120)))
    await page.goto(`${base}/calculator/${slug}/`, { waitUntil: 'domcontentloaded' })
    const tool = page.locator('[data-calc-root]').first()
    await tool.scrollIntoViewIfNeeded()
    // the calculator answers only once React has taken it over
    await page.waitForFunction(() => [...document.querySelectorAll('[data-calc-root] :is(input, select, button)')]
      .some((el) => Object.keys(el).some((key) => key.startsWith('__react'))), null, { timeout: 15_000 })
    for (const [field, value] of steps) {
      if (field.startsWith('@')) { await tool.getByRole('button', { name: field.slice(1) }).first().click(); continue }
      const el = field.startsWith('#') ? tool.locator(field) : tool.getByLabel(field).first()
      // a field inside a closed "work it out" section: open the section first
      const kind = await el.evaluate((node) => { const section = node.closest('details'); if (section) section.open = true; return `${node.tagName} ${node.type}` })
      if (/select/i.test(kind)) await el.selectOption(value)
      else if (/checkbox|radio/.test(kind)) await el.click()
      else if (/date|month/.test(kind)) await el.fill(value)
      else {
        await el.click()
        await el.press('ControlOrMeta+a')
        if (value) await page.keyboard.type(value)
        else await el.press('Backspace')
      }
    }
    await page.waitForTimeout(200)
    const text = (await tool.innerText()).replace(/\s+/g, ' ')
    const missing = expected.filter((want) => !text.includes(want))
    return [...missing.map((want) => `no "${want}"`), ...errors, .../NaN|Infinity|undefined/.test(text) ? ['NaN on the screen'] : []]
  } catch (e) {
    return [e.message.split('\n')[0].slice(0, 200)]
  } finally {
    await context.close()
  }
}

let next = 0
let failed = 0
await Promise.all(Array.from({ length: 5 }, async () => {
  while (next < examples.length) {
    const example = examples[next++]
    let problems = await run(example)
    if (problems.length) problems = await run(example) // a slow machine can miss the first try
    if (!problems.length) continue
    failed++
    console.log(`✗ ${example[0]} ${JSON.stringify(example[1])}\n    ${problems.join('; ')}`)
  }
}))
await browser.close()
server.close()
const own = examples.filter((e) => e[3]).length
console.log(`${failed ? '✗' : '✓'} worked examples: ${examples.length - failed} of ${examples.length} match (${examples.length - own} published, ${own} our own sums)`)
process.exit(failed ? 1 : 0)
