import type { CalculatorMeta } from './types'
import { getCalculatorBySlug, getRelatedCalculators } from './calculators'

/**
 * "Next calculation" block shown straight under a calculator's result.
 *
 * Hand-picked for the pages that bring most search clicks (GSC, 90 days to 1 Dec 2026):
 * the step a visitor on that page most plausibly takes next, with a short reason.
 * Every other calculator falls back to the first entries of getRelatedCalculators().
 * Keep reasons free of rates and amounts, so they never go stale.
 */
export const NEXT_CALCULATIONS: Record<string, { slug: string; why: string }[]> = {
  'gcse-grade-calculator': [
    { slug: 'progress-8-calculator', why: 'Turn Attainment 8 into a Progress 8 score' },
    { slug: 'ks2-sats-scaled-score-calculator', why: 'Convert KS2 SATs raw marks to scaled scores' },
    { slug: 'a-level-grade-calculator', why: 'See what A-level grades students with your GCSE average got' },
  ],
  // Education cluster: grades to points to offers, and the mark still needed
  'a-level-grade-calculator': [
    { slug: 'ucas-points-calculator', why: 'Add AS, EPQ, BTEC or Highers to your Tariff total' },
    { slug: 'weighted-grade-calculator', why: 'Find the mark you need on papers still to sit' },
    { slug: 'degree-classification-calculator', why: 'Plan ahead for a First or a 2:1 at university' },
  ],
  'ucas-points-calculator': [
    { slug: 'a-level-grade-calculator', why: 'Check your A-level grades against offers such as ABB' },
    { slug: 'weighted-grade-calculator', why: 'Find the mark you need on papers still to sit' },
    { slug: 'student-maintenance-loan-calculator', why: 'Work out your maintenance loan for university' },
  ],
  'weighted-grade-calculator': [
    { slug: 'degree-classification-calculator', why: 'Combine year averages into a degree class' },
    { slug: 'a-level-grade-calculator', why: 'Turn expected grades into a profile such as ABB' },
    { slug: 'ucas-points-calculator', why: 'Add up UCAS Tariff points across your qualifications' },
  ],
  'premium-bonds-calculator': [
    { slug: 'ns-i-savings-calculator', why: 'Compare with interest from an NS&I savings account' },
    { slug: 'savings-interest-tax-calculator', why: 'Check whether your savings interest is taxed' },
    { slug: 'isa-calculator', why: 'See how the same money grows tax-free in an ISA' },
  ],
  'ns-i-savings-calculator': [
    { slug: 'premium-bonds-calculator', why: 'Your odds of winning with the same savings' },
    { slug: 'savings-interest-tax-calculator', why: 'Tax on interest above your Personal Savings Allowance' },
    { slug: 'isa-calculator', why: 'Tax-free growth inside an ISA' },
  ],
  'weight-converter': [
    { slug: 'kg-to-stone-converter', why: 'Kilograms to stone and pounds, with a full chart' },
    { slug: 'bmi-calculator', why: 'Check your BMI and healthy weight range' },
    { slug: 'ideal-weight-calculator', why: 'Ideal weight for your height by four formulas' },
  ],
  'kg-to-stone-converter': [
    { slug: 'stone-to-kg-converter', why: 'The other way: stone and pounds to kilograms' },
    { slug: 'bmi-calculator', why: 'Check your BMI and healthy weight range' },
    { slug: 'weight-loss-calculator', why: 'How long to reach a target weight' },
  ],
  'car-insurance-estimate-calculator': [
    { slug: 'car-tax-calculator', why: 'Annual road tax (VED) for the same car' },
    { slug: 'car-finance-calculator', why: 'Compare PCP, HP and a personal loan' },
    { slug: 'fuel-cost-calculator', why: 'What your usual journeys cost in fuel' },
  ],
  'zero-hours-calculator': [
    { slug: 'holiday-entitlement-calculator', why: 'Holiday entitlement for irregular hours' },
    { slug: 'sick-pay-calculator', why: 'Statutory Sick Pay on variable earnings' },
    { slug: 'take-home-pay-calculator', why: 'Net pay after tax and National Insurance' },
  ],
  'ground-rent-calculator': [
    { slug: 'lease-extension-calculator', why: 'Estimate the premium to extend your lease' },
    { slug: 'service-charge-calculator', why: 'Break down your annual service charge' },
    { slug: 'mortgage-repayment-calculator', why: 'Monthly repayments on the flat' },
  ],
  'service-charge-calculator': [
    { slug: 'ground-rent-calculator', why: 'How your ground rent grows and if it is onerous' },
    { slug: 'lease-extension-calculator', why: 'Estimate the premium to extend your lease' },
    { slug: 'council-tax-calculator', why: 'Your council tax bill by band' },
  ],
  'fence-paint-calculator': [
    { slug: 'fencing-calculator', why: 'Panels, posts and cost for a new fence' },
    { slug: 'decking-calculator', why: 'Boards, joists and screws for a deck' },
    { slug: 'paint-calculator', why: 'Paint for walls and rooms' },
  ],
  'number-to-words-calculator': [
    { slug: 'roman-numeral-converter', why: 'Numbers to Roman numerals and back' },
    { slug: 'vat-calculator', why: 'Add or remove VAT from an amount' },
    { slug: 'percentage-calculator', why: 'Percentages and percentage change' },
  ],
  'farm-tenancy-calculator': [
    { slug: 'land-rent-per-acre-calculator', why: 'Rent per acre and per hectare for the whole holding' },
    { slug: 'farm-operating-cost-calculator', why: 'Cost per hectare and break-even price' },
    { slug: 'elm-payment-calculator', why: 'Sustainable Farming Incentive payments' },
  ],
  'land-rent-per-acre-calculator': [
    { slug: 'farm-tenancy-calculator', why: 'Tenancy types, rent reviews and compensation' },
    { slug: 'farm-operating-cost-calculator', why: 'Cost per hectare and break-even price' },
    { slug: 'farm-inheritance-tax-calculator', why: 'Inheritance tax relief on farmed and let land' },
  ],
  'farm-inheritance-tax-calculator': [
    { slug: 'inheritance-tax-calculator', why: 'The whole estate, with gifts and the residence band' },
    { slug: 'inheritance-tax-pension-calculator', why: 'Pensions that will count towards the estate' },
    { slug: 'land-rent-per-acre-calculator', why: 'What the land would let for instead' },
  ],
  'business-rates-calculator': [
    { slug: 'corporation-tax-calculator', why: 'Corporation Tax with marginal relief' },
    { slug: 'sole-trader-tax-calculator', why: 'Income tax and Class 4 NI if you are self-employed' },
    { slug: 'break-even-calculator', why: 'Sales you need to cover your costs' },
  ],
  'cost-of-living-comparison-calculator': [
    { slug: 'take-home-pay-calculator', why: 'Net pay after tax and National Insurance' },
    { slug: 'cost-of-living-calculator', why: 'Your monthly budget against take-home pay' },
    { slug: 'energy-bill-calculator', why: 'Gas and electricity at the current price cap' },
  ],
  'clothing-size-converter': [
    { slug: 'shoe-size-converter', why: 'UK, EU and US shoe sizes' },
    { slug: 'length-converter', why: 'Inches to centimetres for measurements' },
    { slug: 'kg-to-stone-converter', why: 'Kilograms to stone and pounds' },
  ],
  'night-shift-calculator': [
    { slug: 'overtime-calculator', why: 'Overtime pay at any multiplier' },
    { slug: 'take-home-pay-calculator', why: 'Net pay after tax and National Insurance' },
    { slug: 'holiday-entitlement-calculator', why: 'Holiday entitlement for your shift pattern' },
  ],
  'car-import-duty-calculator': [
    { slug: 'car-tax-calculator', why: 'Annual road tax (VED) once it is registered' },
    { slug: 'currency-converter', why: 'Convert the purchase price to pounds' },
    { slug: 'car-insurance-estimate-calculator', why: 'Estimate the insurance premium' },
  ],
  'holiday-entitlement-calculator': [
    { slug: 'zero-hours-calculator', why: 'Holiday pay on varying hours by the 52-week average' },
    { slug: 'notice-period-calculator', why: 'Notice you owe or are owed when you leave' },
    { slug: 'pro-rata-salary-calculator', why: 'Pay for a part-time or part-year job' },
  ],
  'bonus-tax-calculator': [
    { slug: 'sixty-percent-tax-trap-calculator', why: 'What the Personal Allowance taper costs you' },
    { slug: 'salary-sacrifice-calculator', why: 'Compare sacrifice with paying in from net pay' },
    { slug: 'take-home-pay-calculator', why: 'Take-home pay in an ordinary month' },
  ],
  'company-car-tax-calculator': [
    { slug: 'ev-salary-sacrifice-calculator', why: 'An electric car through salary sacrifice' },
    { slug: 'benefits-in-kind-calculator', why: 'Tax on other perks from your employer' },
    { slug: 'mileage-allowance-calculator', why: 'Tax-free mileage in your own car instead' },
  ],
  'paternity-pay-calculator': [
    { slug: 'shared-parental-pay-calculator', why: 'Share leave and pay with your partner' },
    { slug: 'maternity-pay-calculator', why: 'Statutory Maternity Pay week by week' },
    { slug: 'take-home-pay-calculator', why: 'Net pay for the month with paternity pay in it' },
  ],
  // Self Assessment season (returns and the balancing payment due 31 January): tax pages whose
  // visitors file a return lead to the Self Assessment trio, which also link to each other.
  'self-assessment-tax-calculator': [
    { slug: 'payments-on-account-calculator', why: 'Whether you also owe payments towards next year' },
    { slug: 'self-assessment-penalty-calculator', why: 'What a late return or late payment costs' },
    { slug: 'sole-trader-tax-calculator', why: 'Profit, income tax and Class 4 NI for the self-employed' },
  ],
  'payments-on-account-calculator': [
    { slug: 'self-assessment-tax-calculator', why: 'The whole bill on your tax return' },
    { slug: 'self-assessment-penalty-calculator', why: 'Penalties and interest if a payment is late' },
    { slug: 'sole-trader-tax-calculator', why: 'Tax on this year’s profit, before the return' },
  ],
  'self-assessment-penalty-calculator': [
    { slug: 'self-assessment-tax-calculator', why: 'The tax due on the return itself' },
    { slug: 'payments-on-account-calculator', why: 'Payments on account that fall due at the same time' },
    { slug: 'tax-code-checker', why: 'Check the tax code on your payslip' },
  ],
  'tax-refund-calculator': [
    { slug: 'self-assessment-tax-calculator', why: 'Claim it back through a Self Assessment return' },
    { slug: 'second-job-tax-calculator', why: 'Tax taken from a second job' },
    { slug: 'annual-tax-summary-calculator', why: 'Where the tax you paid went' },
  ],
  'landlord-tax-calculator': [
    { slug: 'self-assessment-tax-calculator', why: 'Rental profit goes on a Self Assessment return' },
    { slug: 'payments-on-account-calculator', why: 'When you have to pay part of next year’s tax in advance' },
    { slug: 'buy-to-let-mortgage-calculator', why: 'Mortgage costs and rental cover' },
  ],
  'side-hustle-tax-calculator': [
    { slug: 'self-assessment-tax-calculator', why: 'The bill once side income goes on a tax return' },
    { slug: 'self-assessment-penalty-calculator', why: 'What missing the return deadline costs' },
    { slug: 'income-tax-calculator', why: 'Income tax on your main job' },
  ],
  'dividend-tax-calculator': [
    { slug: 'self-assessment-tax-calculator', why: 'Larger dividends are reported on a tax return' },
    { slug: 'dividend-vs-salary-calculator', why: 'The best mix of salary and dividends from your company' },
    { slug: 'income-tax-calculator', why: 'Income tax on your salary' },
  ],
  'high-income-child-benefit-calculator': [
    { slug: 'self-assessment-tax-calculator', why: 'Pay the charge through a Self Assessment return' },
    { slug: 'child-benefit-calculator', why: 'Child Benefit for each child' },
    { slug: 'salary-sacrifice-calculator', why: 'Pension sacrifice can bring income below the charge' },
  ],
  'cis-calculator': [
    { slug: 'self-assessment-tax-calculator', why: 'Claim back CIS deductions on your tax return' },
    { slug: 'sole-trader-tax-calculator', why: 'Income tax and Class 4 NI on your profit' },
    { slug: 'payments-on-account-calculator', why: 'Whether you owe payments on account' },
  ],
  'making-tax-digital-calculator': [
    { slug: 'self-assessment-tax-calculator', why: 'The tax bill your quarterly updates lead to' },
    { slug: 'mtd-readiness-calculator', why: 'Check whether you are ready for MTD' },
    { slug: 'self-assessment-penalty-calculator', why: 'What late filing and late payment cost' },
  ],
  'capital-gains-tax-calculator': [
    { slug: 'cgt-on-shares-calculator', why: 'Tax on a share sale, with losses and the matching rules explained' },
    { slug: 'property-cgt-calculator', why: 'Gains on a second home or let property' },
    { slug: 'self-assessment-tax-calculator', why: 'Report gains on a Self Assessment return' },
  ],
  'first-homes-scheme-calculator': [
    { slug: 'stamp-duty-first-time-buyer-calculator', why: 'First-time buyer Stamp Duty relief' },
    { slug: 'mortgage-affordability-calculator', why: 'How much you could borrow' },
    { slug: 'shared-ownership-calculator', why: 'Compare with buying a share' },
  ],
}

export interface NextCalculation {
  calc: CalculatorMeta
  why?: string
}

/** Up to three next steps for `slug`: hand-picked if listed above, else the top related calculators. */
export function getNextCalculations(slug: string, limit = 3): NextCalculation[] {
  const picked: NextCalculation[] = []
  for (const { slug: s, why } of NEXT_CALCULATIONS[slug] ?? []) {
    const calc = getCalculatorBySlug(s)
    if (calc && calc.slug !== slug) picked.push({ calc, why })
  }
  if (picked.length >= limit) return picked.slice(0, limit)
  const taken = new Set(picked.map((n) => n.calc.slug))
  const fill = getRelatedCalculators(slug, limit + taken.size)
    .filter((c) => !taken.has(c.slug))
    .map((calc) => ({ calc }))
  return [...picked, ...fill].slice(0, limit)
}
