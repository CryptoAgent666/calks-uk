// Maintenance loan 2026/27 (England). Sources: Education (Student Support) Regulations 2011, regs 80 to 80C,
// as amended by SI 2026/130; gov.uk "Student finance: how you're assessed and paid 2026 to 2027".
// Above £25,000 the loan is cut by £1 for every complete `taperPer` of household income until a fixed basic
// rate is left. Students entitled to benefits start higher and lose £1 for every `lowTaper` up to £42,875.
const FULL_AWARD_CEILING = 25_000
const BENEFITS_BAND_TOP = 42_875
export type LivingSituation = 'home_parents' | 'home_away' | 'london' | 'abroad'
export type StudentStatus = 'standard' | 'benefits' | 'care' | 'careBenefits' | 'over60'
interface YearRates { max: number; min: number; benefitsMax: number; lowTaper: number }
export const RATES: Record<LivingSituation, { taperPer: number; full: YearRates; final: YearRates }> = {
  home_parents: { taperPer: 6.54, full: { max: 9_118, min: 4_013, benefitsMax: 10_757, lowTaper: 4.088 }, final: { max: 8_579, min: 3_687, benefitsMax: 10_255, lowTaper: 4.054 } },
  home_away: { taperPer: 6.47, full: { max: 10_830, min: 5_048, benefitsMax: 12_345, lowTaper: 4.179 }, final: { max: 10_242, min: 4_693, benefitsMax: 11_800, lowTaper: 4.137 } },
  london: { taperPer: 6.36, full: { max: 14_135, min: 7_039, benefitsMax: 15_415, lowTaper: 4.37 }, final: { max: 13_096, min: 6_413, benefitsMax: 14_447, lowTaper: 4.295 } },
  abroad: { taperPer: 6.41, full: { max: 12_403, min: 5_996, benefitsMax: 13_806, lowTaper: 4.265 }, final: { max: 11_103, min: 5_210, benefitsMax: 12_597, lowTaper: 4.174 } },
}
// Aged 60 or over on the first day of the course: one rate, fully means-tested, nothing from £43,855 of income.
const OVER_60_MAX = 4_582
const OVER_60_TAPER = 4.16
const OVER_60_NIL_FROM = 43_855

export function maintenanceLoan(householdIncome: number, living: LivingSituation, status: StudentStatus = 'standard', finalYear = false) {
  const over = Math.max(0, householdIncome - FULL_AWARD_CEILING)
  if (status === 'over60') {
    const loan = householdIncome >= OVER_60_NIL_FROM ? 0 : OVER_60_MAX - Math.floor(over / OVER_60_TAPER)
    return { loan, max: OVER_60_MAX, min: 0, minFrom: OVER_60_NIL_FROM }
  }
  const { taperPer } = RATES[living]
  const { max, min, benefitsMax, lowTaper } = RATES[living][finalYear ? 'final' : 'full']
  // Care leavers are not means-tested: they get the maximum of whichever rate fits them (regs 80A(5) and 80B(7))
  if (status === 'care' || status === 'careBenefits') {
    const top = status === 'careBenefits' ? benefitsMax : max
    return { loan: top, max: top, min: top, minFrom: 0 }
  }
  if (status === 'benefits') {
    const band = BENEFITS_BAND_TOP - FULL_AWARD_CEILING
    const lowCut = Math.floor(Math.min(over, band) / lowTaper)
    const highCut = Math.floor(Math.max(0, over - band) / taperPer)
    const highCutToMin = benefitsMax - min - Math.floor(band / lowTaper)
    return { loan: Math.max(min, benefitsMax - lowCut - highCut), max: benefitsMax, min, minFrom: Math.ceil(BENEFITS_BAND_TOP + highCutToMin * taperPer) }
  }
  return { loan: Math.max(min, max - Math.floor(over / taperPer)), max, min, minFrom: Math.ceil(FULL_AWARD_CEILING + (max - min) * taperPer) }
}

// The page's table by household income, built from the same function so it cannot drift from the tool.
const gbp = (n: number) => `£${n.toLocaleString('en-GB')}`
const topIncome = maintenanceLoan(0, 'london').minFrom
export const MAINTENANCE_BY_INCOME_HTML = `<table><thead><tr><th>Household income</th><th>Living with parents</th><th>Away, outside London</th><th>Away, in London</th></tr></thead><tbody>${[FULL_AWARD_CEILING, 30_000, 35_000, 40_000, 45_000, 50_000, 55_000, 60_000, 65_000, topIncome]
  .map((income) => `<tr><td>${gbp(income)}${income === FULL_AWARD_CEILING ? ' or less' : income === topIncome ? ' or more' : ''}</td>${(['home_parents', 'home_away', 'london'] as const).map((l) => `<td>${gbp(maintenanceLoan(income, l).loan)}</td>`).join('')}</tr>`)
  .join('')}</tbody></table><p>Full-time students, any year but the last, not entitled to benefits.</p>`
