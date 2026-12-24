#!/usr/bin/env node
// Rolls the monthly RPI index (ONS series CHAW) used by the ground rent review tab.
// Run after each ONS inflation release: npm run update:rpi        (add -- --dry to preview)
import { readFileSync, writeFileSync } from 'node:fs'

const URL_CSV = 'https://www.ons.gov.uk/generator?format=csv&uri=/economy/inflationandpriceindices/timeseries/chaw/mm23'
const FILE = new URL('../src/data/rpi-monthly.ts', import.meta.url)
const MONTHS = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC']

const res = await fetch(URL_CSV, { headers: { 'user-agent': 'Mozilla/5.0' } })
if (!res.ok) throw new Error(`ONS answered ${res.status}`)
const csv = await res.text()
if (!csv.includes('"CDID","CHAW"')) throw new Error('This is not the CHAW series; check the address')

const years = {}
for (const [, y, m, v] of csv.matchAll(/"(\d{4}) ([A-Z]{3})","([\d.]+)"/g)) {
  const list = (years[y] ??= [])
  if (MONTHS.indexOf(m) !== list.length) throw new Error(`Gap in the series before ${m} ${y}`)
  list.push(Number(v))
}
const keys = Object.keys(years)
if (years['1987']?.[0] !== 100 || keys.slice(0, -1).some((y) => years[y].length !== 12)) throw new Error('Series is incomplete')
const release = csv.match(/"Release date","([^"]+)"/)[1]

const before = readFileSync(FILE, 'utf8')
const body = `{\n${keys.map((y) => `  ${y}: [${years[y].join(', ')}],`).join('\n')}\n}`
const after = before
  .replace(/(RPI_MONTHLY: Record<number, number\[\]> = )\{[^}]*\}/, `$1${body}`)
  .replace(/Release date \S+?\./, `Release date ${release}.`)
const last = keys.at(-1)
console.log(`Latest: ${MONTHS[years[last].length - 1]} ${last} = ${years[last].at(-1)} (released ${release})`)
if (before === after) console.log('Already up to date')
else if (process.argv.includes('--dry')) console.log('Would update src/data/rpi-monthly.ts')
else { writeFileSync(FILE, after); console.log('Updated src/data/rpi-monthly.ts') }
