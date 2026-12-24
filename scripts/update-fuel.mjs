/**
 * Read the latest DESNZ weekly road fuel prices and write them into src/data/fuel-prices.ts and the
 * two pump-price entries of the constants ledger.
 *
 *   npm run update:fuel            update the files
 *   npm run update:fuel -- --dry   show the figures only
 */
import { readFileSync, writeFileSync } from 'node:fs'

const DRY = process.argv.includes('--dry')
const API = 'https://www.gov.uk/api/content/government/statistics/weekly-road-fuel-prices'
const MODULE = new URL('../src/data/fuel-prices.ts', import.meta.url)
const LEDGER = new URL('../src/data/regulatory-constants.canonical.json', import.meta.url)

const get = async (url) => {
  const res = await fetch(url)
  if (!res.ok) throw new Error(`${res.status} ${url}`)
  return res
}

const page = await (await get(API)).json()
// The current file starts in 2018; the other CSV holds 2003 to 2017.
const csvs = page.details.attachments.filter((a) => /csv/i.test(a.content_type ?? '') || /\.csv$/i.test(a.url ?? ''))
const file = csvs.find((a) => /2018/.test(`${a.title} ${a.url}`)) ?? csvs[0]
if (!file) throw new Error('No CSV attachment on the gov.uk page')
const rows = (await (await get(file.url)).text()).split(/\r?\n/).map((l) => l.split(',').map((c) => c.trim().replace(/^"|"$/g, '')))
const data = rows.filter((r) => /^\d{2}\/\d{2}\/\d{4}$/.test(r[0]) && Number(r[1]) > 0 && Number(r[2]) > 0)
const [date, petrol, diesel] = data.at(-1)
const [day, month, year] = date.split('/').map(Number)
const when = new Date(Date.UTC(year, month - 1, day))
const week = when.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })
const ageDays = Math.round((Date.now() - when) / 86_400_000)
const P = Number(Number(petrol).toFixed(2))
const D = Number(Number(diesel).toFixed(2))
if (P < 100 || P > 250 || D < 100 || D > 250) throw new Error(`Prices look wrong: ${petrol}, ${diesel}`)
console.log(`Week commencing ${week}: petrol ${P}p, diesel ${D}p (${ageDays} days ago)`)
if (ageDays > 14) console.warn('The latest row is more than two weeks old: check the gov.uk page.')

const set = (src, re, value) => {
  if (!re.test(src)) throw new Error(`Not found: ${re}`)
  return src.replace(re, value)
}
const before = readFileSync(MODULE, 'utf8')
let after = set(before, /export const FUEL_WEEK = '[^']+'/, `export const FUEL_WEEK = '${week}'`)
after = set(after, /export const PETROL_PPL = [\d.]+/, `export const PETROL_PPL = ${P}`)
after = set(after, /export const DIESEL_PPL = [\d.]+/, `export const DIESEL_PPL = ${D}`)
if (after === before) {
  console.log('fuel-prices.ts already has these figures.')
} else if (!DRY) {
  writeFileSync(MODULE, after)
  console.log('fuel-prices.ts updated.')
}

const ledger = JSON.parse(readFileSync(LEDGER, 'utf8'))
const today = new Date().toISOString().slice(0, 10)
for (const [key, value] of [['pump_price_petrol_ppl', P], ['pump_price_diesel_ppl', D]]) {
  const entry = ledger.hardcoded_canonical.find((e) => e.key === key)
  if (!entry) throw new Error(`Ledger key missing: ${key}`)
  Object.assign(entry, {
    value, official_value: value, verified_date: today, verify_method: 'npm run update:fuel (DESNZ CSV)',
    note: `DESNZ week commencing ${week}; defaults round to ${Math.round(value)}p. Site copy: src/data/fuel-prices.ts.`,
  })
}
if (!DRY) {
  writeFileSync(LEDGER, JSON.stringify(ledger, null, 2) + '\n')
  console.log('Ledger updated. Next: npm run check:stale, then rebuild.')
}
