/**
 * MOT dates. gov.uk/getting-an-mot (read 26 December 2026): an MOT can be done up to a month (minus a day)
 * before it runs out and keep the same renewal date. Expiry 15 May gives 16 April; month ends clamp,
 * so 31 March gives 1 March. All dates are local calendar dates.
 */
export function earliestMotDate(expiry: Date): Date {
  const daysInMonthBefore = new Date(expiry.getFullYear(), expiry.getMonth(), 0).getDate()
  return new Date(expiry.getFullYear(), expiry.getMonth() - 1, Math.min(expiry.getDate(), daysInMonthBefore) + 1)
}

/** Whole years later; 29 February becomes 28 February in a year without one. */
export function addYearsClamped(d: Date, years: number): Date {
  const y = d.getFullYear() + years
  return new Date(y, d.getMonth(), Math.min(d.getDate(), new Date(y, d.getMonth() + 1, 0).getDate()))
}

/** The expiry date a pass on `test` gives: a year from the old expiry inside the window, else a year less a day from the test. */
export function newMotExpiry(test: Date, expiry: Date | null): Date {
  if (expiry && test <= expiry && test >= earliestMotDate(expiry)) return addYearsClamped(expiry, 1)
  return new Date(test.getFullYear() + 1, test.getMonth(), test.getDate() - 1)
}

const TABLE: [number, number][] = [[0, 15], [0, 31], [1, 28], [2, 1], [2, 15], [2, 31], [3, 30], [4, 15], [4, 31], [5, 30], [6, 31], [7, 31], [8, 15], [8, 30], [9, 31], [10, 30], [11, 31]]

/** Expiry date to earliest test date, for 2027 (server-rendered). */
export function earliestMotTableHtml(): string {
  const f = (d: Date) => d.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })
  const rows = TABLE.map(([m, d]) => new Date(2027, m, d)).map((e) => `<tr><td><strong>${f(e)}</strong></td><td>${f(earliestMotDate(e))}</td></tr>`).join('')
  return `<table><thead><tr><th>Your MOT runs out on</th><th>Earliest test that keeps that date</th></tr></thead><tbody>${rows}</tbody></table><p class="text-xs text-muted-foreground mt-2">For any other date, go back one month and add a day: 20 June gives 21 May. Great Britain and Northern Ireland both allow a month.</p>`
}
