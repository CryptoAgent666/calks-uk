/**
 * Child Benefit and the High Income Child Benefit Charge, one place for every tool that uses them.
 * Roll each April: gov.uk/government/publications/benefit-and-pension-rates-2027-to-2028.
 */
export const CHILD_BENEFIT_YEAR = '2026/27'
/** £ a week for the eldest or only child, and for each other child */
export const CHILD_BENEFIT_ELDEST = 27.05
export const CHILD_BENEFIT_OTHER = 17.9
/**
 * ITEPA 2003 s681H(3): a week is in the tax year if the Monday it begins with is. 2026/27 runs from
 * Monday 6 April 2026 to Monday 5 April 2027, so it holds 53 weeks. 2027/28 holds 52.
 */
export const CHILD_BENEFIT_WEEKS = 53
/** The year whose return is due next: £26.05 and £17.25 a week, 52 Mondays (SA150 notes 2026) */
export const CHILD_BENEFIT_LAST_YEAR = { year: '2025/26', eldest: 26.05, other: 17.25, weeks: 52 }

export const HICBC_START = 60_000
export const HICBC_END = 80_000
/** 1% of the benefit for every whole £200 over the start */
export const HICBC_STEP = 200

export const weeklyChildBenefit = (children: number) =>
  children < 1 ? 0 : CHILD_BENEFIT_ELDEST + (children - 1) * CHILD_BENEFIT_OTHER

export const yearlyChildBenefit = (children: number) => weeklyChildBenefit(children) * CHILD_BENEFIT_WEEKS

export const lastYearChildBenefit = (children: number) =>
  children < 1 ? 0 : (CHILD_BENEFIT_LAST_YEAR.eldest + (children - 1) * CHILD_BENEFIT_LAST_YEAR.other) * CHILD_BENEFIT_LAST_YEAR.weeks

/** Share of the benefit that is paid back, in whole per cent (ITEPA 2003 s681C(3)) */
export const childBenefitChargePercent = (income: number) =>
  Math.min(100, Math.max(0, Math.floor((income - HICBC_START) / HICBC_STEP)))

/** The charge for a year: the benefit and the charge are each rounded down to whole pounds (s681C(3)) */
export const childBenefitCharge = (income: number, children: number, benefit = yearlyChildBenefit(children)) =>
  Math.floor((Math.floor(benefit) * childBenefitChargePercent(income)) / 100)
