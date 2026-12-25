#!/usr/bin/env node
// Numbers and dates must name the en-GB locale. Without it they follow the visitor's browser:
// a German or Polish one shows 6,551 as "6.551", and React rebuilds the calculator (error #418)
// because the text differs from the HTML. Runs as part of `npm run check:stale`.
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'

const BAD = /\.toLocale(?:String|DateString|TimeString)\(\s*(?:\)|undefined\b|\[\])|\bIntl\.(?:NumberFormat|DateTimeFormat)\(\s*(?:undefined\b|\)(?!\.resolvedOptions))/
let bad = 0
const walk = (dir) => {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name)
    if (statSync(path).isDirectory()) walk(path)
    else if (/\.(tsx?|astro)$/.test(name)) {
      readFileSync(path, 'utf8').split('\n').forEach((line, i) => {
        if (BAD.test(line)) { bad++; console.log(`✗ формат без 'en-GB': ${path}:${i + 1}`) }
      })
    }
  }
}
walk('src')
console.log(bad ? `✗ чисел и дат без локали: ${bad}` : '✓ числа и даты везде в en-GB')
process.exit(bad ? 1 : 0)
