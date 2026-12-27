/**
 * True "last changed" dates for the sitemap.
 *
 * Google uses <lastmod> only when it is "consistently and verifiably accurate"
 * (developers.google.com/search/docs/crawling-indexing/sitemaps/build-sitemap).
 * Until 26 December 2026 every page got the build time, so all 354 dates moved with
 * every deploy and told Google nothing.
 *
 * Now each deploy fingerprints every sitemap page (title, description, the text and
 * links inside <main>) and compares it with the list published by the previous deploy at
 * /app/page-dates.json. Same fingerprint: the date stays. Different: today. The list
 * also names the changed pages, and scripts/indexnow.sh submits only those. A change in
 * a calculator's code alone does not count: it is not in the page's HTML.
 *
 * The state lives on the site, not in the repository, so a deploy leaves no file to
 * commit. page-dates-seed.json is used only if the site has no list yet; its dates
 * come from the git history.
 */
import { createHash } from 'node:crypto'
import { readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'

const sha = (s) => createHash('sha256').update(s).digest('hex').slice(0, 16)

// The line under the author's name lost its year on 28 December 2026 ("Methodology reviewed for 2026").
// That is not a page change, so the old wording goes into the hash.
const BYLINE_WAS = [
  ['Methodology reviewed', 'Methodology reviewed for 2026'],
  ['Verified against UK lender and FCA guidance', 'Verified against UK lender and FCA 2026 guidance'],
  ['Verified against DVLA and GOV.UK figures', 'Verified against DVLA and GOV.UK 2026 figures'],
  ['Verified against NHS and GOV.UK guidance', 'Verified against NHS and GOV.UK 2026 guidance'],
  ['Verified against UK building regulations', 'Verified against UK building regulations 2026'],
  ['Verified against Ofgem and Ofwat price caps and tariffs', 'Verified against Ofgem and Ofwat 2026 price caps and tariffs'],
  ['Verified against GOV.UK and UKVI rules and fees', 'Verified against GOV.UK and UKVI 2026 rules and fees'],
  ['Verified against ABI and FCA guidance', 'Verified against ABI and FCA 2026 guidance'],
  ['Verified against GOV.UK guidance', 'Verified against GOV.UK 2026 guidance'],
  ['Verified against Defra and GOV.UK guidance', 'Verified against Defra and GOV.UK 2026 guidance'],
  ['Verified against RHS guidance', 'Verified against RHS 2026 guidance'],
]

export function fingerprint(html) {
  const main = html.match(/<main[\s\S]*<\/main>/)?.[0] ?? html
  let text = main
    // The "Popular" badge follows the visit figures, not the page
    .replace(/<span[^>]*data-badge[^>]*>[^<]*<\/span>/g, ' ')
    // noscript holds the same "needs JavaScript" note on every calculator page
    .replace(/<astro-island[\s\S]*?<\/astro-island>|<(script|noscript|style|svg)[\s\S]*?<\/\1>/g, ' ')
    .replace(/<a [^>]*href="([^"]*)"[^>]*>/g, ' [$1] ')
    .replace(/<[^>]+>/g, ' ')
    // RATES_VERIFIED, on the badge and the home page: it moves everywhere at once and is not a page change
    .replace(/(Rates verified:|last checked, most recently)\s*\d+ \w+ \d{4}/g, ' ')
    .replace(/\s+/g, ' ')
  for (const [now, was] of BYLINE_WAS) text = text.replace(`· ${now} `, `· ${was} `)
  const head = [html.match(/<title>[^<]*/)?.[0], html.match(/<meta name="description" content="[^"]*/)?.[0]].join('|')
  return sha(`${head}|${text}`)
}

/** Fingerprint of every page in the built sitemaps: { 'https://…/': hash } */
export function fingerprints(root) {
  const dist = resolve(root, 'dist')
  const out = {}
  for (const f of readdirSync(dist).filter((n) => /^sitemap-\d+\.xml$/.test(n)).sort()) {
    for (const [, url] of readFileSync(resolve(dist, f), 'utf8').matchAll(/<loc>([^<]+)<\/loc>/g)) {
      out[url] = fingerprint(readFileSync(resolve(dist, `.${new URL(url).pathname}index.html`), 'utf8'))
    }
  }
  return out
}

/** Keep the date of unchanged pages, date the others today. */
export function datePages(now, previous, today) {
  const pages = {}
  const changed = []
  for (const [url, h] of Object.entries(now)) {
    const old = previous[url]
    if (old?.h === h) pages[url] = old
    else {
      pages[url] = { h, d: today }
      changed.push(url)
    }
  }
  const removed = Object.keys(previous).filter((url) => !now[url]) // merged, redirected or noindex
  return { generated: today, changed, removed, pages }
}

/** List published by the previous deploy. Throws when the site cannot be read, so that a
 *  network fault never re-dates every page; the seed is only for a site without a list. */
export async function previousDates(root, site) {
  let last
  for (let i = 0; i < 3; i++) {
    try {
      const res = await fetch(`${site}/app/page-dates.json?cb=${Math.floor(Math.random() * 1e9)}`, { cache: 'no-store', signal: AbortSignal.timeout(15_000) })
      if (res.ok && (res.headers.get('content-type') || '').includes('json')) return (await res.json()).pages
      if (res.status === 404) {
        console.warn('   ⚠ The site has no /app/page-dates.json. Normal on the first deploy only. Using scripts/page-dates-seed.json: every page changed since that file was made gets today\'s date.')
        return JSON.parse(readFileSync(resolve(root, 'scripts/page-dates-seed.json'), 'utf8')).pages
      }
      last = res.ok ? 'the answer is not JSON' : `HTTP ${res.status}`
    } catch (err) {
      last = err.message
    }
  }
  throw new Error(`cannot read ${site}/app/page-dates.json: ${last}`)
}

/** Write the dates into dist/sitemap-N.xml. */
export function stampSitemaps(root, pages) {
  const dist = resolve(root, 'dist')
  let n = 0
  for (const f of readdirSync(dist).filter((x) => /^sitemap-\d+\.xml$/.test(x))) {
    const p = resolve(dist, f)
    const xml = readFileSync(p, 'utf8').replace(/<loc>([^<]+)<\/loc>(<lastmod>[^<]*<\/lastmod>)?/g, (_, url) => {
      n++
      return `<loc>${url}</loc><lastmod>${pages[url].d}</lastmod>`
    })
    writeFileSync(p, xml)
  }
  return n
}
