import type { CalculatorMeta } from './types'
import { CALCULATORS, getCalculatorBySlug, getRelatedCalculators } from './calculators'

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
    { slug: 'zero-hours-calculator', why: 'A year of take-home pay, holiday pay included' },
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

const SIDEBAR_SIZE = 6
/** A page with fewer links than this from other calculators gets more, from the pages named in LINK_FROM. */
const MIN_INBOUND = 5
/** At most this many of a page's own six links give way. */
const MAX_SWAPS = 2
/**
 * Where to link a page from when too few other calculators link to it. Chosen by hand, closest first:
 * a score made of shared words put the VAT flat rate on the inheritance tax page.
 */
const LINK_FROM: Record<string, string[]> = {
  'employer-cost-calculator': ['employer-ni-calculator', 'payroll-calculator', 'minimum-wage-calculator', 'apprenticeship-levy-calculator', 'pay-rise-calculator'],
  'fuel-cost-calculator': ['mpg-calculator', 'road-trip-cost-calculator', 'commute-cost-calculator', 'ev-savings-calculator', 'pay-per-mile-calculator'],
  'tip-calculator': ['split-bill-calculator', 'percentage-calculator', 'discount-calculator', 'cooking-converter', 'road-trip-cost-calculator'],
  'wallpaper-calculator': ['paint-calculator', 'plaster-calculator', 'tile-calculator', 'flooring-calculator', 'bathroom-cost-calculator'],
  'pregnancy-due-date-calculator': ['maternity-pay-calculator', 'paternity-pay-calculator', 'shared-parental-leave-calculator', 'age-calculator', 'date-calculator'],
  'sleep-calculator': ['night-shift-calculator', 'calorie-calculator', 'heart-rate-zone-calculator', 'bmi-calculator', 'alcohol-units-calculator'],
  'inflation-calculator': ['real-return-calculator', 'compound-interest-calculator', 'pay-rise-calculator', 'savings-interest-tax-calculator', 'cost-of-living-calculator'],
  'wedding-budget-calculator': ['marriage-allowance-calculator', 'personal-loan-calculator', 'savings-goal-calculator', 'split-bill-calculator', 'regular-savings-calculator'],
  'visa-points-calculator': ['spouse-visa-calculator', 'ilr-calculator', 'visa-fee-calculator', 'uk-citizenship-calculator'],
  'radiator-btu-calculator': ['boiler-replacement-calculator', 'heat-pump-calculator', 'underfloor-heating-calculator', 'gas-cost-calculator', 'insulation-calculator'],
  'water-intake-calculator': ['calorie-calculator', 'bmi-calculator', 'alcohol-units-calculator', 'protein-intake-calculator', 'heart-rate-zone-calculator'],
  'number-to-words-calculator': ['roman-numeral-converter', 'percentage-calculator', 'binary-converter', 'invoice-profit-calculator', 'vat-calculator'],
  'shoe-size-converter': ['clothing-size-converter', 'length-converter', 'steps-to-miles-calculator', 'age-calculator'],
  'ratio-calculator': ['percentage-calculator', 'fraction-calculator', 'cooking-converter', 'concrete-calculator', 'probability-calculator'],
  'speed-fine-calculator': ['driving-test-cost-calculator', 'car-insurance-estimate-calculator', 'road-trip-cost-calculator', 'speed-distance-time-calculator', 'car-tax-calculator'],
  'margin-calculator': ['break-even-calculator', 'profit-and-loss-calculator', 'vat-calculator', 'discount-calculator', 'invoice-profit-calculator'],
  'depreciation-calculator': ['capital-allowances-calculator', 'profit-and-loss-calculator', 'car-depreciation-calculator', 'annual-investment-allowance-calculator', 'cash-flow-calculator'],
  'visa-fee-calculator': ['spouse-visa-calculator', 'ilr-calculator', 'uk-citizenship-calculator', 'visa-points-calculator'],
  'notice-period-calculator': ['redundancy-pay-calculator', 'settlement-agreement-calculator', 'employment-tribunal-calculator', 'holiday-entitlement-calculator', 'agency-worker-calculator'],
  'vat-return-calculator': ['vat-calculator', 'vat-flat-rate-calculator', 'mtd-readiness-calculator', 'making-tax-digital-calculator', 'vat-threshold-calculator'],
  'childcare-cost-calculator': ['childcare-entitlement-calculator', 'maternity-pay-calculator', 'child-benefit-calculator', 'shared-parental-leave-calculator', 'working-hours-benefits-calculator'],
  'train-season-ticket-calculator': ['commute-cost-calculator', 'ulez-calculator', 'congestion-charge-calculator', 'road-trip-cost-calculator', 'fuel-cost-calculator'],
  'mpg-calculator': ['fuel-cost-calculator', 'road-trip-cost-calculator', 'ev-savings-calculator', 'car-tax-calculator', 'pay-per-mile-calculator'],
  'progress-8-calculator': ['gcse-grade-calculator', 'ks2-sats-scaled-score-calculator', 'a-level-grade-calculator', 'weighted-grade-calculator', 'ucas-points-calculator'],
  'roof-tiles-calculator': ['solar-panel-calculator', 'loft-conversion-calculator', 'timber-calculator', 'bricks-calculator', 'extension-cost-calculator'],
  'water-bill-calculator': ['energy-bill-calculator', 'cost-of-living-calculator', 'gas-cost-calculator', 'electricity-cost-calculator', 'council-tax-calculator'],
  'debt-to-income-calculator': ['mortgage-affordability-calculator', 'debt-consolidation-calculator', 'personal-loan-calculator', 'credit-card-repayment-calculator', 'debt-free-calculator'],
  'length-converter': ['speed-distance-time-calculator', 'weight-converter', 'volume-converter', 'steps-to-miles-calculator', 'flooring-calculator'],
  'cis-calculator': ['sole-trader-tax-calculator', 'self-assessment-tax-calculator', 'freelance-tax-calculator', 'tax-refund-calculator', 'contractor-day-rate-calculator'],
  'protein-intake-calculator': ['macro-calculator', 'calorie-calculator', 'weight-loss-calculator', 'body-fat-calculator', 'bmi-calculator'],
  'vat-threshold-calculator': ['vat-calculator', 'vat-flat-rate-calculator', 'vat-return-calculator', 'freelance-tax-calculator', 'profit-and-loss-calculator', 'sole-trader-vs-ltd-calculator'],
  'plaster-calculator': ['paint-calculator', 'wallpaper-calculator', 'extension-cost-calculator', 'loft-conversion-calculator', 'tile-calculator'],
  'staircase-calculator': ['timber-calculator', 'loft-conversion-calculator', 'decking-calculator', 'flooring-calculator', 'extension-cost-calculator'],
  'capital-allowances-calculator': ['annual-investment-allowance-calculator', 'corporation-tax-calculator', 'depreciation-calculator', 'company-car-tax-calculator'],
  'cash-flow-calculator': ['profit-and-loss-calculator', 'break-even-calculator', 'late-payment-interest-calculator', 'invoice-profit-calculator', 'freelance-quote-calculator'],
  'spouse-visa-calculator': ['visa-fee-calculator', 'ilr-calculator', 'uk-citizenship-calculator', 'visa-points-calculator', 'marriage-allowance-calculator'],
  'real-return-calculator': ['inflation-calculator', 'compound-interest-calculator', 'stocks-shares-isa-calculator', 'investment-return-calculator'],
  'rule-of-72-calculator': ['compound-interest-calculator', 'investment-return-calculator', 'inflation-calculator', 'regular-savings-calculator'],
  'uk-citizenship-calculator': ['ilr-calculator', 'visa-fee-calculator', 'spouse-visa-calculator', 'visa-points-calculator'],
  'free-school-meals-calculator': ['universal-credit-calculator', 'childcare-entitlement-calculator', 'child-maintenance-calculator', 'benefit-cap-calculator'],
  'loft-conversion-calculator': ['extension-cost-calculator', 'staircase-calculator', 'insulation-calculator', 'kitchen-cost-calculator', 'timber-calculator'],
  'waist-hip-ratio-calculator': ['bmi-calculator', 'body-fat-calculator', 'ideal-weight-calculator', 'weight-loss-calculator', 'heart-rate-zone-calculator'],
  'cost-of-living-comparison-calculator': ['cost-of-living-calculator', 'moving-cost-calculator', 'take-home-pay-calculator', 'commute-cost-calculator', 'rent-vs-buy-calculator'],
  'settlement-agreement-calculator': ['redundancy-pay-calculator', 'employment-tribunal-calculator', 'notice-period-calculator', 'holiday-entitlement-calculator', 'bonus-tax-calculator'],
  'kitchen-cost-calculator': ['extension-cost-calculator', 'bathroom-cost-calculator', 'loft-conversion-calculator', 'tile-calculator', 'personal-loan-calculator'],
  'underfloor-heating-calculator': ['radiator-btu-calculator', 'heat-pump-calculator', 'boiler-replacement-calculator', 'flooring-calculator', 'tile-calculator'],
  'employer-ni-rise-calculator': ['employer-ni-calculator', 'employer-cost-calculator', 'payroll-calculator', 'apprenticeship-levy-calculator', 'national-insurance-calculator'],
  'ni-salary-sacrifice-2029-calculator': ['salary-sacrifice-calculator', 'ev-salary-sacrifice-calculator', 'employer-ni-calculator', 'pension-tax-relief-calculator', 'national-insurance-calculator'],
  'care-cost-calculator': ['pension-credit-calculator', 'carer-allowance-calculator', 'equity-release-calculator', 'inheritance-tax-calculator', 'annuity-calculator'],
  'time-duration-calculator': ['date-calculator', 'zero-hours-calculator', 'night-shift-calculator', 'overtime-calculator', 'pro-rata-salary-calculator'],
  'split-bill-calculator': ['tip-calculator', 'percentage-calculator', 'road-trip-cost-calculator', 'discount-calculator', 'cost-of-living-calculator'],
  'speed-distance-time-calculator': ['pace-calculator', 'road-trip-cost-calculator', 'mpg-calculator', 'steps-to-miles-calculator', 'length-converter'],
  'freelance-quote-calculator': ['freelance-tax-calculator', 'invoice-profit-calculator', 'contractor-day-rate-calculator', 'margin-calculator', 'late-payment-interest-calculator'],
  'vat-flat-rate-calculator': ['vat-calculator', 'vat-return-calculator', 'vat-threshold-calculator', 'margin-calculator', 'making-tax-digital-calculator', 'freelance-tax-calculator'],
  'corporation-tax-calculator': ['sole-trader-vs-ltd-calculator', 'rd-tax-credit-calculator', 'annual-investment-allowance-calculator', 'profit-and-loss-calculator'],
  'tax-code-checker': ['take-home-pay-calculator', 'tax-refund-calculator', 'pension-emergency-tax-calculator', 'payroll-calculator', 'national-insurance-calculator'],
  'work-from-home-tax-relief-calculator': ['tax-refund-calculator', 'mileage-allowance-calculator', 'benefits-in-kind-calculator', 'commute-cost-calculator'],
  'umbrella-company-calculator': ['agency-worker-calculator', 'contractor-day-rate-calculator', 'cis-calculator', 'employee-vs-contractor-calculator'],
  'blind-persons-allowance-calculator': ['marriage-allowance-calculator', 'tax-code-checker', 'pension-credit-calculator', 'income-tax-calculator'],
  'teachers-pension-calculator': ['teacher-pay-calculator', 'lgps-pension-calculator', 'nhs-pension-calculator', 'pension-pot-calculator'],
  'zero-hours-calculator': ['minimum-wage-calculator', 'agency-worker-calculator', 'overtime-calculator', 'night-shift-calculator', 'pro-rata-salary-calculator'],
  'non-dom-tax-calculator': ['dividend-tax-calculator', 'capital-gains-tax-calculator', 'crypto-tax-calculator'],
  'sipp-calculator': ['pension-tax-relief-calculator', 'pension-annual-allowance-calculator', 'pension-drawdown-calculator', 'stocks-shares-isa-calculator'],
  'pension-consolidation-calculator': ['pension-calculator', 'pension-pot-calculator', 'sipp-calculator', 'pension-drawdown-calculator', 'annuity-calculator'],
  'employer-pension-contribution-calculator': ['pension-tax-relief-calculator', 'pension-pot-calculator', 'salary-sacrifice-calculator', 'payroll-calculator', 'employer-cost-calculator'],
  'pension-sharing-divorce-calculator': ['pension-consolidation-calculator', 'teachers-pension-calculator', 'nhs-pension-calculator', 'lgps-pension-calculator'],
  'council-tax-reduction-calculator': ['universal-credit-calculator', 'pension-credit-calculator', 'benefit-cap-calculator', 'council-tax-calculator'],
  'tax-refund-calculator': ['tax-code-checker', 'pension-emergency-tax-calculator', 'work-from-home-tax-relief-calculator', 'marriage-allowance-calculator', 'income-tax-calculator', 'annual-tax-summary-calculator'],
  'tax-year-comparison-calculator': ['tax-bracket-visualizer', 'take-home-pay-calculator', 'national-insurance-calculator', 'scottish-income-tax-calculator'],
}
let sidebars: Map<string, CalculatorMeta[]> | undefined

/**
 * Sidebar lists for the whole site. Each page first gets its own related calculators minus those in
 * the "Next calculation" block. By December 2026 that left some pages with no link from any other
 * calculator, or one, while others had thirty. So a page with few links then takes a slot from a page
 * that keeps enough without it, on the calculators named for it in LINK_FROM.
 */
function buildSidebars(): Map<string, CalculatorMeta[]> {
  const lists = new Map<string, CalculatorMeta[]>()
  const nexts = new Map<string, Set<string>>()
  const inbound = new Map<string, number>()
  const add = (slug: string, n: number) => inbound.set(slug, (inbound.get(slug) ?? 0) + n)
  for (const calc of CALCULATORS) {
    const next = new Set(getNextCalculations(calc.slug).map((n) => n.calc.slug))
    const list = getRelatedCalculators(calc.slug, SIDEBAR_SIZE + next.size)
      .filter((r) => !next.has(r.slug))
      .slice(0, SIDEBAR_SIZE)
    nexts.set(calc.slug, next)
    lists.set(calc.slug, list)
    if (!calc.noindex) for (const slug of [...next, ...list.map((c) => c.slug)]) add(slug, 1)
  }
  const weak = CALCULATORS
    .filter((c) => !c.noindex && (inbound.get(c.slug) ?? 0) < MIN_INBOUND)
    .sort((a, b) => (inbound.get(a.slug) ?? 0) - (inbound.get(b.slug) ?? 0))
  const swaps = new Map<string, number>()
  for (const calc of weak) {
    const named = (LINK_FROM[calc.slug] ?? []).map(getCalculatorBySlug).filter((c) => c !== undefined)
    for (const host of named) {
      if ((inbound.get(calc.slug) ?? 0) >= MIN_INBOUND) break
      const list = lists.get(host.slug)!
      if (host.noindex || (swaps.get(host.slug) ?? 0) >= MAX_SWAPS || nexts.get(host.slug)!.has(calc.slug) || list.some((c) => c.slug === calc.slug)) continue
      const chosen = new Set(host.related ?? [])
      // The first two are the closest to the page and stay
      const free = (c: CalculatorMeta, i: number) => i > 1 && !chosen.has(c.slug) && (inbound.get(c.slug) ?? 0) > MIN_INBOUND
      // A link to another category goes first (income tax tools on a pay page), then the lowest in the list
      const other = list.findLastIndex((c, i) => free(c, i) && c.category !== host.category)
      const slot = other >= 0 ? other : list.findLastIndex(free)
      if (slot < 0) continue
      add(list[slot].slug, -1)
      add(calc.slug, 1)
      list[slot] = calc
      swaps.set(host.slug, (swaps.get(host.slug) ?? 0) + 1)
    }
  }
  return lists
}

/** The six calculators in the sidebar of `slug`. They never repeat the "Next calculation" block. */
export function getSidebarCalculators(slug: string): CalculatorMeta[] {
  sidebars ??= buildSidebars()
  return sidebars.get(slug) ?? []
}
