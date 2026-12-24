/**
 * Alcohol unit arithmetic shared by the calculator and the table on its page.
 * One unit is 10 ml of pure alcohol: units = ml x ABV% / 1,000 (NHS).
 */
export const WEEKLY_LIMIT = 14

/** ml x ABV is rounded to whole hundredths first, so 330 ml at 5% shows 1.7 and not 1.6 */
export const calcUnits = (ml: number, abv: number) => Math.round(ml * abv * 100) / 100000
export const fmtUnits = (units: number) => (Math.round(units * 10 + 1e-9) / 10).toFixed(1)

interface TableDrink { name: string; ml: number; abv: number }

const BY_GLASS: TableDrink[] = [
  { name: 'Pint, 3.6%', ml: 568, abv: 3.6 },
  { name: 'Pint, 4%', ml: 568, abv: 4 },
  { name: 'Pint, 5%', ml: 568, abv: 5 },
  { name: 'Half pint, 4%', ml: 284, abv: 4 },
  { name: 'Can, 440ml, 5%', ml: 440, abv: 5 },
  { name: 'Bottle of beer, 330ml, 5%', ml: 330, abv: 5 },
  { name: 'Small wine, 125ml, 12%', ml: 125, abv: 12 },
  { name: 'Medium wine, 175ml, 12%', ml: 175, abv: 12 },
  { name: 'Large wine, 250ml, 12%', ml: 250, abv: 12 },
  { name: 'Prosecco, 125ml, 11%', ml: 125, abv: 11 },
  { name: 'Single spirit, 25ml, 40%', ml: 25, abv: 40 },
  { name: 'Large single, 35ml, 40%', ml: 35, abv: 40 },
  { name: 'Double spirit, 50ml, 40%', ml: 50, abv: 40 },
]

const BY_BOTTLE: TableDrink[] = [
  { name: 'Wine, 750ml, 12%', ml: 750, abv: 12 },
  { name: 'Wine, 750ml, 13.5%', ml: 750, abv: 13.5 },
  { name: 'Prosecco, 750ml, 11%', ml: 750, abv: 11 },
  { name: 'Vodka or gin, 70cl, 37.5%', ml: 700, abv: 37.5 },
  { name: 'Spirits, 70cl, 40%', ml: 700, abv: 40 },
  { name: 'Vodka or gin, 1 litre, 37.5%', ml: 1000, abv: 37.5 },
  { name: 'Spirits, 1 litre, 40%', ml: 1000, abv: 40 },
  { name: 'Cider, 2 litres, 5%', ml: 2000, abv: 5 },
]

export function unitsTableHtml(): string {
  const counts = [1, 2, 3, 5, 10]
  const glass = BY_GLASS.map((d) => {
    const u = calcUnits(d.ml, d.abv)
    return `<tr><td>${d.name}</td>${counts.map((n) => `<td>${n === 1 ? `<strong>${fmtUnits(u)}</strong>` : fmtUnits(u * n)}</td>`).join('')}</tr>`
  }).join('')
  const bottle = BY_BOTTLE.map((d) => {
    const u = calcUnits(d.ml, d.abv)
    return `<tr><td>${d.name}</td><td><strong>${fmtUnits(u)}</strong></td><td>${Math.round((u / WEEKLY_LIMIT) * 100)}%</td></tr>`
  }).join('')
  return `<table><thead><tr><th>Drink</th>${counts.map((n) => `<th>${n}</th>`).join('')}</tr></thead><tbody>${glass}</tbody></table>`
    + `<h3 class="text-base font-semibold mt-6 mb-2">Units in a whole bottle</h3>`
    + `<table><thead><tr><th>Bottle</th><th>Units</th><th>Share of ${WEEKLY_LIMIT} units</th></tr></thead><tbody>${bottle}</tbody></table>`
    + `<p class="text-xs text-muted-foreground mt-3">Units are volume in ml times ABV, divided by 1,000. Totals use the exact figure before rounding. Check the label, because strength varies by brand.</p>`
}
