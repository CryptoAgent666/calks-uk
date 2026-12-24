#!/usr/bin/env node
// Rolls the UK House Price Index averages used by the price per square foot page.
// Usage: npm run update:hpi -- 2026-11        (add --dry to preview)
import { readFileSync, writeFileSync } from 'node:fs'

const month = process.argv.find((a) => /^\d{4}-\d{2}$/.test(a))
if (!month) throw new Error('Give the month of the data, for example: npm run update:hpi -- 2026-11')
const FILE = new URL('../src/data/house-prices.ts', import.meta.url)
const AREAS = ['United Kingdom', 'England', 'Wales', 'Scotland', 'Northern Ireland', 'London', 'South East', 'South West', 'East of England', 'East Midlands', 'West Midlands Region', 'Yorkshire and The Humber', 'North West', 'North East',
  'Kensington and Chelsea', 'City of Bristol', 'Manchester', 'Newcastle upon Tyne', 'Liverpool', 'Sunderland', 'Blackpool']

const res = await fetch(`https://publicdata.landregistry.gov.uk/market-trend-data/house-price-index-data/Average-prices-${month}.csv`, { headers: { 'user-agent': 'Mozilla/5.0' } })
if (!res.ok) throw new Error(`HM Land Registry answered ${res.status} for ${month}: not published yet?`)
const found = {}
for (const line of (await res.text()).split('\n')) {
  const [date, name, , price] = line.split(',')
  if (date === `${month}-01` && AREAS.includes(name)) found[name] = Math.round(Number(price))
}
const missing = AREAS.filter((a) => !found[a])
if (missing.length) throw new Error(`No figure for: ${missing.join(', ')}`)

const before = readFileSync(FILE, 'utf8')
const after = before
  .replace(/(HPI_AVERAGE: Record<string, number> = )\{[^}]*\}/, `$1{\n${AREAS.map((a) => `  '${a}': ${found[a]},`).join('\n')}\n}`)
  .replace(/HPI_MONTH = '[\d-]+'/, `HPI_MONTH = '${month}'`)
  .replace(/ Month [\d-]+\./, ` Month ${month}.`)
console.log(AREAS.map((a) => `${a}: £${found[a].toLocaleString('en-GB')}`).join('\n'))
if (before === after) console.log('Already up to date')
else if (process.argv.includes('--dry')) console.log('Would update src/data/house-prices.ts')
else { writeFileSync(FILE, after); console.log('Updated src/data/house-prices.ts') }
