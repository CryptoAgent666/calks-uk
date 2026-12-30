import type { CalculatorMeta } from './types'
import { ODDS as PB_ODDS, ELIGIBLE_BONDS as PB_ELIGIBLE, JACKPOTS as PB_JACKPOTS, PRIZE_RATE as PB_RATE, AS_OF as PB_AS_OF, premiumBondOdds } from './premium-bonds'
import { RENT_BENCHMARKS, RENTS_YEAR, toPerAcre } from './farm-rents'

// Premium Bonds title and meta description: the same odds and median the page shows, so a change of
// odds or prizes in premium-bonds.ts moves the search snippet too. The title carries the headline answer
// for "odds of winning premium bonds with 50,000"; the description adds what a search result cannot,
// the typical (median) year against the prize rate. HeaderSearch ships this file, and premiumBondOdds
// runs once at load (a few thousand operations for the median).
const pbChanceMonth = (holding: number) => 1 - Math.pow(1 - 1 / PB_ODDS, holding)
const pbJackpotYearOneIn = (holding: number) => 1 / (1 - Math.pow(1 - PB_JACKPOTS / PB_ELIGIBLE, holding * 12))
const pbPct = (x: number) => `${Math.round(x * 100)}%`
const pb50k = premiumBondOdds(50_000)
// A count of prizes, not a percentage, so the title cannot be read as a 91% return.
const PB_META_TITLE = `Odds of Winning Premium Bonds With £50,000: ${Math.round(pb50k.expectedPrizesPerYear)} Wins a Year`
const PB_META_DESCRIPTION = `£50,000 wins in ${pbPct(pbChanceMonth(50_000))} of months and typically £${pb50k.medianAnnual.toLocaleString('en-GB')} a year (${(pb50k.medianRate * 100).toFixed(1)}%, not ${(PB_RATE * 100).toFixed(2)}%). £1 million: 1 in ${Math.round(pbJackpotYearOneIn(50_000) / 1000).toLocaleString('en-GB')},000 a year. Any amount, ${PB_AS_OF}.`

// Land rent per acre meta description: England-wide Defra averages from farm-rents.ts, per acre and per hectare,
// so the snippet moves with the data when the next Farm Rents release is rolled in.
const RENT_ENGLAND = RENT_BENCHMARKS[0].perHa
const rentPair = (v: [number, number, number] | null) => (v ? `£${Math.round(toPerAcre(v[0]))} an acre (£${v[0]}/ha)` : '')
const LAND_RENT_META_DESCRIPTION = `Farm rent per acre or hectare, by month or year, with the total for your holding. Defra ${RENTS_YEAR}, England: FBT ${rentPair(RENT_ENGLAND.fbt)}, 1986 Act ${rentPair(RENT_ENGLAND.fat)}.`

export const CALCULATORS: CalculatorMeta[] = [
  // ========================================
  // TAX & HMRC
  // ========================================
  {
    slug: 'income-tax-calculator',
    title: 'Income Tax Calculator',
    description: 'Calculate your UK income tax for the 2026/27 tax year. See your Personal Allowance, Basic Rate, Higher Rate and Additional Rate tax breakdown.',
    category: 'tax',
    icon: 'Receipt',
    keywords: ['income tax', 'tax calculator', 'HMRC', 'personal allowance', 'tax bands', 'tax brackets'],
    priority: 1,
    financialYear: '2026-27',
    metaTitle: 'Income Tax Calculator 2026/27: Bands and Take-Home Pay',
  },
  {
    slug: 'sixty-percent-tax-trap-calculator',
    title: '60% Tax Trap Calculator (£100k to £125,140)',
    description: 'See how the Personal Allowance taper creates a 60% marginal rate between £100,000 and £125,140, and the pension contribution that escapes it.',
    category: 'tax',
    icon: 'Receipt',
    keywords: ['60% tax trap', 'personal allowance taper', '100k tax trap', 'adjusted net income', 'marginal rate', 'pension contribution 100k', 'childcare 100k'],
    metaTitle: '60% Tax Trap Calculator 2026/27 (£100k to £125,140)',
    priority: 2,
    financialYear: '2026-27',
  },
  {
    slug: 'second-job-tax-calculator',
    title: 'Second Job Tax Calculator (BR / D0 tax codes)',
    description: 'Work out tax on two PAYE jobs in 2026/27: BR, D0 or D1 code on the second job, National Insurance per employer, student loan per job and P800 adjustments.',
    category: 'tax',
    icon: 'Receipt',
    keywords: ['second job tax', 'two jobs tax', 'BR tax code', 'D0 tax code', 'second job national insurance', 'split personal allowance', 'P800'],
    metaTitle: 'Second Job Tax Calculator 2026/27 (BR, D0, D1 Codes)',
    priority: 2,
    financialYear: '2026-27',
  },
  {
    slug: 'budget-2026-calculator',
    title: 'Budget 2026 Calculator: What It Means for Your Money',
    description: 'What Budget 2026 means for you: fuel duty, planned 24/44/49% tax on savings and rent from April 2027, the £20,000 cash ISA limit and your 2026/27 take-home.',
    category: 'tax',
    icon: 'Receipt',
    keywords: ['budget 2026', 'autumn budget 2026', 'how does the budget affect me', 'budget calculator', 'april 2027 tax changes', 'fuel duty 2027', 'cash isa limit 2027'],
    metaTitle: 'Budget 2026 Calculator: What Changes for Your Money',
    priority: 1,
    financialYear: '2027-28',
  },
  {
    slug: 'scottish-income-tax-calculator',
    title: 'Scottish Income Tax Calculator',
    description: 'Work out Scottish income tax on all six bands, 19% to 48%, for 2026/27 and the bands proposed for 2027/28 in the Scottish Budget.',
    category: 'tax',
    icon: 'Receipt',
    keywords: ['scottish tax', 'scotland income tax', 'scottish tax bands', 'scottish rates'],
    metaTitle: 'Scottish Income Tax Calculator 2026/27 and 2027/28',
    priority: 1,
    financialYear: '2026-27',
  },
  {
    slug: 'national-insurance-calculator',
    title: 'National Insurance Calculator',
    description: 'Work out National Insurance for 2026/27: Class 1 for employees and directors, what the employer pays on top, and Class 4 for the self-employed.',
    category: 'tax',
    icon: 'Receipt',
    keywords: ['national insurance', 'NI', 'NIC', 'class 1', 'employee NI'],
    priority: 1,
    financialYear: '2026-27',
    metaTitle: 'National Insurance Calculator 2026/27 — UK NI Contributions',
  },
  {
    slug: 'employer-ni-calculator',
    title: 'Employer National Insurance Calculator',
    description: 'Calculate employer NI at the 15% rate (since April 2025) above the £5,000 Secondary Threshold, with under-21, apprentice and freeport reliefs.',
    category: 'tax',
    icon: 'Receipt',
    keywords: ['employer NI', 'employer national insurance', 'secondary threshold', 'employer contributions'],
    metaTitle: 'UK Employer NI Calculator 2026/27 — 15% Rate',
    priority: 1,
    financialYear: '2026-27',
  },
  {
    slug: 'vat-calculator',
    title: 'VAT Calculator',
    description: 'Add or remove UK VAT at 20%, 5% or 0% and see the net, VAT and gross amounts, with what each rate covers and the £90,000 registration threshold.',
    category: 'tax',
    icon: 'Receipt',
    keywords: ['VAT', 'value added tax', 'VAT calculator', '20%', 'reverse VAT', 'add VAT', 'remove VAT'],
    priority: 1,
    metaTitle: 'UK VAT Calculator — Add or Remove VAT at 20%',
  },
  {
    slug: 'stamp-duty-calculator',
    title: 'Stamp Duty Calculator (SDLT)',
    description: 'Calculate Stamp Duty Land Tax in England and Northern Ireland, including first-time buyer relief and the 5% additional-property and 2% non-resident surcharges.',
    category: 'tax',
    icon: 'Receipt',
    keywords: ['stamp duty', 'SDLT', 'stamp duty land tax', 'property tax', 'house purchase tax'],
    priority: 1,
    financialYear: '2026-27',
    metaTitle: 'Stamp Duty Calculator 2026/27 — UK SDLT (England & NI)',
  },
  {
    slug: 'stamp-duty-first-time-buyer-calculator',
    title: 'Stamp Duty First-Time Buyer Calculator',
    description: 'Work out first-time buyer Stamp Duty in England and NI at 2026/27 rates: 0% to £300,000, 5% to £500,000, plus the 2% non-resident surcharge.',
    category: 'tax',
    icon: 'Receipt',
    keywords: ['first time buyer', 'stamp duty relief', 'FTB', 'first home'],
    metaTitle: 'First-Time Buyer Stamp Duty Calculator 2026/27',
    priority: 2,
    financialYear: '2026-27',
  },
  {
    slug: 'self-assessment-tax-calculator',
    title: 'Self-Assessment Tax Calculator',
    description: 'Your 2025/26 tax return bill, due 31 January 2027 (or 2026/27): income tax with Scottish bands, Class 4 NI at 6%/2%, PAYE already paid and payments on account.',
    category: 'tax',
    icon: 'Receipt',
    keywords: ['self assessment', 'self employed tax', 'tax return', 'freelancer tax', 'self assessment calculator', 'tax bill 31 january', 'self assessment tax return calculator', 'how much tax do i owe'],
    metaTitle: 'Self Assessment Tax Return Calculator 2025/26 (Due 31 Jan)',
    priority: 1,
    financialYear: '2025-26',
    related: ['self-assessment-penalty-calculator', 'payments-on-account-calculator', 'sole-trader-tax-calculator', 'making-tax-digital-calculator'],
  },
  {
    slug: 'self-assessment-penalty-calculator',
    title: 'Self Assessment Late Penalty Calculator',
    description: 'HMRC penalties and interest on a late tax return or payment: £100, then £10 a day after 3 months, 5% or £300 at 6 and 12 months, 5% late payment and daily interest.',
    category: 'tax',
    icon: 'Receipt',
    keywords: ['self assessment penalty', 'late tax return penalty', 'HMRC late filing penalty', 'late filing penalty calculator', 'Self Assessment late payment penalty', 'HMRC late payment interest', 'missed tax return deadline', '31 January deadline'],
    metaTitle: 'Self Assessment Late Filing Penalty Calculator (£100, £10/Day)',
    priority: 1,
    financialYear: '2025-26',
    isNew: true,
    related: ['self-assessment-tax-calculator', 'payments-on-account-calculator', 'making-tax-digital-calculator', 'sole-trader-tax-calculator'],
  },
  {
    slug: 'payments-on-account-calculator',
    title: 'Payments on Account Calculator',
    description: 'Do you owe payments on account? Two halves of your Self Assessment tax, due 31 January and 31 July 2027, unless it is under £1,000 or over 80% was taxed at source.',
    category: 'tax',
    icon: 'Receipt',
    keywords: ['payments on account', 'payment on account', 'self assessment 31 july', 'balancing payment', 'SA303', 'reduce payments on account', 'first year self employed tax'],
    metaTitle: 'Payments on Account Calculator: 31 Jan & 31 July 2027',
    priority: 1,
    financialYear: '2025-26',
    isNew: true,
    related: ['self-assessment-tax-calculator', 'self-assessment-penalty-calculator', 'sole-trader-tax-calculator', 'freelance-tax-calculator'],
  },
  {
    slug: 'capital-gains-tax-calculator',
    title: 'Capital Gains Tax Calculator',
    description: 'Calculate your Capital Gains Tax for 2026/27. £3,000 annual exempt amount, 18%/24% rates on all asset types (post Oct 2024 Budget unified rates).',
    category: 'tax',
    icon: 'Receipt',
    keywords: ['capital gains tax', 'CGT', 'shares tax', 'investment tax'],
    metaTitle: 'UK CGT Calculator 2026/27 — Capital Gains Tax 18%/24%',
    priority: 2,
    financialYear: '2026-27',
  },
  {
    slug: 'inheritance-tax-calculator',
    title: 'Inheritance Tax Calculator',
    description: 'UK Inheritance Tax for 2026/27: the £325k and £175k nil-rate bands, 40% above them, bands passed on by a late spouse and the taper over £2m.',
    category: 'tax',
    icon: 'Receipt',
    keywords: ['inheritance tax', 'IHT', 'estate tax', 'death tax', 'nil rate band'],
    metaTitle: 'Inheritance Tax Calculator UK 2026/27',
    priority: 2,
    financialYear: '2026-27',
    related: ['farm-inheritance-tax-calculator', 'inheritance-tax-pension-calculator', 'probate-fee-calculator'],
  },
  {
    slug: 'corporation-tax-calculator',
    title: 'Corporation Tax Calculator',
    description: 'UK Corporation Tax for 2026/27: 19% small profits rate, 25% main rate and marginal relief, with associated companies, short periods and payment dates.',
    category: 'tax',
    icon: 'Receipt',
    keywords: ['corporation tax', 'company tax', 'business tax', 'limited company'],
    metaTitle: 'Corporation Tax Calculator 2026/27',
    priority: 2,
    financialYear: '2026-27',
  },
  {
    slug: 'dividend-tax-calculator',
    title: 'Dividend Tax Calculator',
    description: 'Calculate UK dividend tax for 2026/27. £500 allowance + 10.75% basic, 35.75% higher, 39.35% additional rates. Free company director calculator.',
    category: 'tax',
    icon: 'Receipt',
    keywords: ['dividend tax', 'dividend allowance', 'dividend income'],
    metaTitle: 'Dividend Tax Calculator UK 2026/27 — 10.75%/35.75%/39.35%',
    priority: 2,
    financialYear: '2026-27',
  },
  {
    slug: 'council-tax-calculator',
    title: 'Council Tax Calculator',
    description: 'Estimate your council tax from your band and your council\'s Band D, or an average. With 25% and 50% discounts and the disabled band reduction.',
    category: 'tax',
    icon: 'Receipt',
    keywords: ['council tax', 'council tax bands', 'local authority tax'],
    metaTitle: 'Council Tax Calculator UK 2026/27 — All Bands A-H',
    priority: 2,
  },
  {
    slug: 'marriage-allowance-calculator',
    title: 'Marriage Allowance Calculator',
    description: 'Check if you can save up to £252 per year by transferring part of your Personal Allowance to your spouse or civil partner.',
    category: 'tax',
    icon: 'Receipt',
    keywords: ['marriage allowance', 'marriage tax', 'spouse allowance', 'transferable allowance'],
    metaTitle: 'Marriage Allowance Calculator UK 2026/27 (£252 Saving)',
    priority: 2,
    financialYear: '2026-27',
  },
  {
    slug: 'company-car-tax-calculator',
    title: 'Company Car Tax (BiK) Calculator',
    description: 'Company car tax for 2026/27 to 2030/31: BiK from 4% for electric to 37%, your marginal tax, free fuel at £29,200, salary sacrifice and 15% employer Class 1A NI.',
    category: 'tax',
    icon: 'Receipt',
    keywords: ['company car', 'BiK', 'benefit in kind', 'P11D', 'car tax', 'BiK rate', 'company car fuel benefit', 'electric company car tax'],
    metaTitle: 'Company Car Tax Calculator 2026/27: BiK From 4% EV to 37%',
    priority: 2,
    related: ['ev-salary-sacrifice-calculator', 'benefits-in-kind-calculator', 'mileage-allowance-calculator', 'car-tax-calculator', 'employer-ni-calculator'],
    financialYear: '2026-27',
  },
  {
    slug: 'crypto-tax-calculator',
    title: 'Crypto Tax Calculator UK',
    description: 'Calculate capital gains tax on cryptocurrency disposals including Bitcoin, Ethereum and other digital assets.',
    category: 'tax',
    icon: 'Receipt',
    keywords: ['crypto tax', 'bitcoin tax', 'cryptocurrency tax', 'digital assets'],
    metaTitle: 'UK Crypto Tax Calculator 2026/27: Capital Gains Tax',
    priority: 2,
  },

  // ========================================
  // PAY & SALARY
  // ========================================
  {
    slug: 'take-home-pay-calculator',
    title: 'Take-Home Pay Calculator',
    description: 'Calculate your net pay after income tax, National Insurance and pension deductions. See weekly, monthly and annual take-home pay.',
    category: 'pay',
    icon: 'Banknote',
    keywords: ['take home pay', 'net pay', 'salary calculator', 'PAYE', 'after tax'],
    priority: 1,
    financialYear: '2026-27',
    metaTitle: 'UK Take-Home Pay Calculator 2026/27 — Salary After Tax',
  },
  {
    slug: 'hourly-to-salary-calculator',
    title: 'Hourly to Annual Salary Calculator',
    description: 'Convert an hourly rate to an annual salary, or a salary to an hourly rate, with 2026/27 income tax, NI and take-home pay, including Scottish rates.',
    category: 'pay',
    icon: 'Banknote',
    keywords: ['hourly rate', 'annual salary', 'salary conversion', 'hourly to annual'],
    metaTitle: 'Hourly to Salary and Salary to Hourly Calculator UK',
    priority: 2,
  },
  {
    slug: 'holiday-entitlement-calculator',
    title: 'Holiday Entitlement Calculator',
    description: 'Work out statutory holiday in days or hours: 5.6 weeks, 28 days on a 5-day week, 12.07% for irregular hours, plus part-year starters, leavers and rolled-up pay.',
    category: 'pay',
    icon: 'Banknote',
    keywords: ['holiday entitlement', 'annual leave', 'holiday calculator', 'statutory leave', 'holiday hours calculator', 'holiday accrual', 'irregular hours holiday', 'rolled-up holiday pay'],
    metaTitle: 'Holiday Entitlement Calculator UK: Days, Hours, 12.07%',
    priority: 2,
    related: ['zero-hours-calculator', 'pro-rata-salary-calculator', 'notice-period-calculator', 'overtime-calculator', 'hourly-to-salary-calculator'],
  },
  {
    slug: 'redundancy-pay-calculator',
    title: 'Redundancy Pay Calculator',
    description: 'Calculate your statutory redundancy pay for 2026/27. Weekly cap £751 (£783 in Northern Ireland), max 20 years service, and the tax once the total passes £30,000.',
    category: 'pay',
    icon: 'Banknote',
    keywords: ['redundancy', 'redundancy pay', 'statutory redundancy', 'redundancy calculator'],
    metaTitle: 'Redundancy Pay and Tax Calculator UK 2026/27',
    priority: 1,
    financialYear: '2026-27',
  },
  {
    slug: 'maternity-pay-calculator',
    title: 'Statutory Maternity Pay Calculator',
    description: 'Calculate your Statutory Maternity Pay for 2026/27. 90% of AWE for 6 weeks, then £194.32/week (or 90% if lower) for 33 weeks. Free SMP calculator.',
    category: 'pay',
    icon: 'Banknote',
    keywords: ['maternity pay', 'SMP', 'statutory maternity pay', 'maternity leave'],
    metaTitle: 'Maternity Pay (SMP) Calculator 2026/27: £194.32/week',
    priority: 2,
    financialYear: '2026-27',
  },
  {
    slug: 'employer-cost-calculator',
    title: 'Employer Cost Calculator',
    description: 'The true cost of an employee: salary, 15% employer NI, pension and Apprenticeship Levy, then training, equipment and recruitment, per year, day and hour.',
    category: 'pay',
    icon: 'Banknote',
    keywords: ['employer cost', 'cost of employment', 'employment cost', 'total cost', 'employee cost', 'true cost of an employee', 'cost of hiring', 'employment overhead', 'employee cost breakdown'],
    metaTitle: 'Employer Cost Calculator UK 2026/27 — True Cost of Employee',
    priority: 2,
    financialYear: '2026-27',
  },
  {
    slug: 'salary-sacrifice-calculator',
    title: 'Salary Sacrifice Calculator',
    description: 'Work out the tax and NI you save by salary sacrifice into a pension, a bike, an electric car or a nursery place, and compare it with relief at source.',
    category: 'pay',
    icon: 'Banknote',
    keywords: ['salary sacrifice', 'tax savings', 'pension sacrifice', 'cycle to work', 'salary sacrifice pension', 'pension contribution', 'relief at source', 'pension NI saving', 'NI passback', 'salary sacrifice car'],
    metaTitle: 'Salary Sacrifice Calculator UK 2026/27 — Tax & NI Savings',
    priority: 2,
  },
  {
    slug: 'bonus-tax-calculator',
    title: 'Bonus Tax Calculator',
    description: 'Bonus after tax for 2026/27: income tax, NI and student loan on your bonus month. £10,000 on £100,000 keeps £3,800; see the 60% band and pension sacrifice.',
    category: 'pay',
    icon: 'Banknote',
    keywords: ['bonus tax', 'bonus calculator', 'bonus after tax', 'tax on bonus', 'bonus tax 100k salary', 'commission tax', 'bonus sacrifice'],
    metaTitle: 'Bonus Tax Calculator 2026/27: Take-Home and the £100k Trap',
    priority: 2,
    related: ['sixty-percent-tax-trap-calculator', 'take-home-pay-calculator', 'salary-sacrifice-calculator', 'student-loan-repayment-calculator', 'high-income-child-benefit-calculator'],
  },

  // ========================================
  // MORTGAGE & PROPERTY
  // ========================================
  {
    slug: 'mortgage-repayment-calculator',
    title: 'Mortgage Repayment Calculator',
    description: 'Calculate monthly mortgage repayments for repayment and interest-only mortgages. See total interest paid over the term.',
    category: 'mortgage',
    icon: 'Home',
    keywords: ['mortgage', 'mortgage calculator', 'mortgage repayment', 'monthly payment', 'home loan'],
    priority: 1,
    metaTitle: 'Mortgage Repayment Calculator UK: Monthly Payments',
  },
  {
    slug: 'mortgage-affordability-calculator',
    title: 'Mortgage Affordability Calculator',
    description: 'How much mortgage can I get on my salary? See what you could borrow on one or two incomes, the deposit you need and the monthly payment.',
    category: 'mortgage',
    icon: 'Home',
    keywords: ['mortgage affordability', 'how much can I borrow', 'borrowing capacity'],
    metaTitle: 'Mortgage Affordability Calculator',
    priority: 1,
  },
  {
    slug: 'rent-vs-buy-calculator',
    title: 'Rent vs Buy Calculator',
    description: 'Compare renting with buying a UK home over the years you choose, counting stamp duty, mortgage, maintenance, selling costs and investment returns.',
    category: 'mortgage',
    icon: 'Home',
    keywords: ['rent vs buy', 'rent or buy', 'renting vs buying'],
    metaTitle: 'Rent vs Buy Calculator — UK Mortgage Calculator',
    priority: 2,
  },

  // ========================================
  // PENSIONS & RETIREMENT
  // ========================================
  {
    slug: 'pension-calculator',
    title: 'Pension Calculator: Your Pot at Retirement',
    description: 'See your projected workplace pension pot at retirement, what your employer adds and what it costs you after tax relief at UK or Scottish rates.',
    category: 'pension',
    icon: 'PiggyBank',
    keywords: ['workplace pension', 'auto enrolment', 'pension contributions', 'pension pot'],
    metaTitle: 'Pension Calculator UK 2026/27',
    priority: 1,
  },
  {
    slug: 'state-pension-calculator',
    title: 'State Pension Calculator',
    description: 'How much State Pension will you get? Work it out from your NI years, now and at State Pension age. Full rate: £241.30 a week (£12,547.60 a year) in 2026/27.',
    category: 'pension',
    icon: 'PiggyBank',
    keywords: ['state pension', 'new state pension', 'pension age', 'NI record'],
    metaTitle: 'State Pension Calculator UK 2026/27',
    priority: 1,
    financialYear: '2026-27',
  },
  {
    slug: 'voluntary-ni-calculator',
    title: 'Voluntary National Insurance Calculator: Class 3 Top-Up vs State Pension',
    description: 'Is paying voluntary Class 3 or Class 2 National Insurance worth it? Cost per gap year, extra State Pension, payback period and break-even age for 2026/27.',
    category: 'pension',
    icon: 'PiggyBank',
    keywords: ['voluntary national insurance', 'class 3 NI', 'class 2 voluntary contributions', 'NI gaps', 'state pension top up', 'buy NI years'],
    metaTitle: 'Voluntary NI Calculator 2026/27: Class 3 Top-Up Payback',
    priority: 2,
    financialYear: '2026-27',
  },
  {
    slug: 'pension-tax-relief-calculator',
    title: 'Pension Tax Relief Calculator',
    description: 'See how much tax relief you get on UK pension contributions for 2026/27. Basic 20%, Higher 40%, Additional 45%. Annual allowance £60,000.',
    category: 'pension',
    icon: 'PiggyBank',
    keywords: ['pension tax relief', 'tax relief', 'pension savings'],
    metaTitle: 'Pension Tax Relief Calculator UK 2026/27 — 20%/40%/45%',
    priority: 2,
  },

  // ========================================
  // SAVINGS & INVESTMENT
  // ========================================
  {
    slug: 'compound-interest-calculator',
    title: 'Compound Interest Calculator',
    description: 'Calculate how your savings grow with compound interest over time. See the power of compounding with regular contributions.',
    category: 'investment',
    icon: 'TrendingUp',
    keywords: ['compound interest', 'interest calculator', 'savings growth', 'investment growth'],
    metaTitle: 'Compound Interest Calculator UK — Daily, Monthly or Annual',
    priority: 1,
  },
  {
    slug: 'isa-calculator',
    title: 'ISA Calculator — Tax-Free Savings Growth',
    description: 'Calculate your tax-free ISA savings growth within the £20,000 annual allowance, and the tax the same interest would cost in an ordinary savings account.',
    category: 'investment',
    icon: 'TrendingUp',
    keywords: ['ISA', 'individual savings account', 'ISA allowance', 'tax free savings'],
    metaTitle: 'ISA Calculator UK 2026/27',
    priority: 1,
  },

  // ========================================
  // LOANS & DEBT
  // ========================================
  {
    slug: 'student-loan-repayment-calculator',
    title: 'Student Loan Repayment Calculator',
    description: 'Student loan repayments on Plan 1, 2, 4 (Scotland), 5 and Postgraduate loans: monthly deductions, the total cost before write-off and whether to pay off early.',
    category: 'loans',
    icon: 'CreditCard',
    keywords: ['student loan', 'student loan repayment', 'plan 1', 'plan 2', 'plan 4', 'plan 5', 'student loan total cost', 'student loan write off', 'pay off student loan early', 'student loan overpayment', 'student loan early repayment', 'Scottish student loan', 'plan 4 scotland', 'SAAS'],
    priority: 1,
    financialYear: '2026-27',
    metaTitle: 'UK Student Loan Repayment Calculator 2026/27 — All Plans',
  },
  {
    slug: 'personal-loan-calculator',
    title: 'Personal Loan Calculator',
    description: 'Monthly repayment and total interest on a personal loan from its APR, compared over 1 to 7 years, plus what it costs to settle early.',
    category: 'loans',
    icon: 'CreditCard',
    keywords: ['personal loan', 'loan calculator', 'loan repayment', 'personal loan repayments', '10000 loan monthly payment', 'representative APR', 'pay off loan early', 'early settlement'],
    metaTitle: 'Personal Loan Calculator UK: Repayments and Total Cost',
    priority: 2,
    related: ['apr-calculator', 'debt-consolidation-calculator', 'credit-card-repayment-calculator', 'overdraft-cost-calculator', 'car-finance-calculator'],
  },
  {
    slug: 'credit-card-repayment-calculator',
    title: 'Credit Card Repayment Calculator',
    description: 'How long will it take to pay off your credit card, and how much interest will you pay? Compare the minimum payment with a fixed monthly amount.',
    category: 'loans',
    icon: 'CreditCard',
    keywords: ['credit card', 'credit card repayment', 'credit card debt'],
    metaTitle: 'Credit Card Repayment Calculator UK',
    priority: 2,
  },

  // ========================================
  // BUSINESS & SELF-EMPLOYED
  // ========================================
  {
    slug: 'sole-trader-tax-calculator',
    title: 'Sole Trader Tax Calculator',
    description: 'Calculate income tax and Class 4 NI for sole traders and self-employed individuals.',
    category: 'business',
    icon: 'Briefcase',
    keywords: ['sole trader', 'self employed', 'sole trader tax', 'self employed tax'],
    metaTitle: 'Sole Trader Tax Calculator 2026/27: Tax and Class 4 NI',
    priority: 1,
    financialYear: '2026-27',
  },
  {
    slug: 'ir35-calculator',
    title: 'IR35 Take-Home Pay Calculator',
    description: 'Compare your take-home pay inside and outside IR35 as a contractor working through a limited company.',
    category: 'business',
    icon: 'Briefcase',
    keywords: ['IR35', 'off payroll', 'contractor', 'limited company'],
    metaTitle: 'IR35 Calculator UK 2026/27',
    priority: 2,
  },
  {
    slug: 'dividend-vs-salary-calculator',
    title: 'Dividend vs Salary Calculator',
    description: 'Find the most tax-efficient mix of salary and dividends for limited company directors.',
    category: 'business',
    icon: 'Briefcase',
    keywords: ['dividend vs salary', 'director salary', 'tax efficient', 'limited company'],
    metaTitle: 'Dividend vs Salary Calculator 2026/27 for Directors',
    priority: 2,
    financialYear: '2026-27',
  },

  // ========================================
  // BENEFITS & WELFARE
  // ========================================
  {
    slug: 'child-benefit-calculator',
    title: 'Child Benefit Calculator',
    description: 'Calculate your Child Benefit payments and check if the High Income Child Benefit Charge applies.',
    category: 'benefits',
    icon: 'Shield',
    keywords: ['child benefit', 'HICBC', 'high income charge'],
    metaTitle: 'Child Benefit Calculator 2026/27: Rates and £60k Charge',
    priority: 2,
    financialYear: '2026-27',
  },

  // ========================================
  // MOTORING & TRANSPORT
  // ========================================
  {
    slug: 'fuel-cost-calculator',
    title: 'Fuel Cost Calculator',
    description: 'Work out what a journey costs in petrol or diesel from the distance, your mpg or L/100km and the pump price. Opens with the latest UK average prices.',
    category: 'auto',
    icon: 'Car',
    keywords: ['fuel cost', 'petrol cost', 'diesel cost', 'journey cost', 'MPG'],
    metaTitle: 'Fuel Cost Calculator UK: Petrol & Diesel Trips',
    priority: 2,
  },
  {
    slug: 'car-tax-calculator',
    title: 'Car Tax (VED) Calculator',
    description: 'Calculate Vehicle Excise Duty based on your car\'s CO2 emissions, fuel type and registration date.',
    category: 'auto',
    icon: 'Car',
    keywords: ['car tax', 'VED', 'vehicle excise duty', 'road tax'],
    metaTitle: 'UK Car Tax (VED) Calculator 2026/27 — CO2 + List Price',
    priority: 2,
  },

  // ========================================
  // HEALTH & FITNESS
  // ========================================
  {
    slug: 'bmi-calculator',
    title: 'BMI Calculator',
    description: 'Work out your adult BMI in metric or imperial units, see your category and healthy weight range, with NICE thresholds for higher-risk family backgrounds.',
    category: 'health',
    icon: 'Heart',
    keywords: ['BMI', 'body mass index', 'weight', 'healthy weight'],
    priority: 1,
    metaTitle: 'BMI Calculator — Body Mass Index (Metric & Imperial)',
  },
  {
    slug: 'calorie-calculator',
    title: 'Calorie Calculator (TDEE)',
    description: 'How many calories do you need a day to maintain, lose or gain weight? Work out your TDEE from your age, sex, height, weight and activity level.',
    category: 'health',
    icon: 'Heart',
    keywords: ['calorie calculator', 'TDEE', 'daily calories', 'calorie intake'],
    metaTitle: 'TDEE and Calorie Calculator UK: Maintain or Lose Weight',
    priority: 2,
  },

  // ========================================
  // CONSTRUCTION & DIY
  // ========================================
  {
    slug: 'concrete-calculator',
    title: 'Concrete Calculator',
    description: 'Work out concrete in cubic metres: a 3m x 3m slab 100mm deep needs 0.99 m³ with waste, about 2.4 tonnes or 99 bags. With cement and ready-mix cost.',
    category: 'building',
    icon: 'Hammer',
    keywords: ['concrete', 'concrete calculator', 'cement', 'cubic metres'],
    metaTitle: 'Concrete Calculator UK: Cubic Metres, Bags and Cost',
    priority: 2,
  },
  {
    slug: 'paint-calculator',
    title: 'Paint Calculator — Litres & Coverage',
    description: 'Work out how much paint you need for a room, one wall or an area in m², and which tins to buy. With Dulux and Dulux Trade coverage per litre.',
    category: 'building',
    icon: 'Hammer',
    keywords: ['paint calculator', 'wall paint', 'paint coverage'],
    metaTitle: 'Paint Calculator UK: Litres for a Room, Wall or Area',
    priority: 2,
  },

  // ========================================
  // EVERYDAY & UTILITY
  // ========================================
  {
    slug: 'percentage-calculator',
    title: 'Percentage Calculator',
    description: 'Work out X% of a number, one number as a percentage of another, a rise or fall, the price before a percentage was added, or "1 in X" as a percentage.',
    category: 'tools',
    icon: 'Wrench',
    keywords: ['percentage', 'percent', 'percentage calculator', '% calculator'],
    priority: 1,
    metaTitle: 'Percentage Calculator: % Of, Change, Reverse, 1 in X',
  },
  {
    slug: 'age-calculator',
    title: 'Age Calculator — Years, Months & Days',
    description: 'Your exact age in years, months and days from your date of birth, the total in days and weeks, and how long until your next birthday.',
    category: 'tools',
    icon: 'Wrench',
    keywords: ['age calculator', 'date of birth', 'how old am I'],
    metaTitle: 'Age Calculator UK — Years, Months, Days',
    priority: 2,
  },
  {
    slug: 'currency-converter', noindex: true,
    title: 'Currency Converter: Daily Exchange Rates',
    description: 'Convert between 23 currencies, including pounds, euros and US dollars, at mid-market exchange rates updated once a day.',
    category: 'tools',
    icon: 'Wrench',
    keywords: ['currency converter', 'exchange rate', 'GBP', 'EUR', 'USD'],
    metaTitle: 'GBP Currency Converter UK',
    priority: 2,
  },
  {
    slug: 'discount-calculator',
    title: 'Discount Calculator',
    description: 'Work out a sale price and what you save from the percentage off, or find the discount from the original and sale prices.',
    category: 'tools',
    icon: 'Wrench',
    keywords: ['discount', 'sale price', 'percentage off', 'savings'],
    metaTitle: 'Discount Calculator UK — % Off & Savings',
    priority: 2,
  },
  {
    slug: 'tip-calculator',
    title: 'Tip Calculator — Restaurant & Service Tips',
    description: 'Work out a tip or a 12.5% restaurant service charge and split the bill per person. In the UK a tip is optional and staff must get all of it.',
    category: 'tools',
    icon: 'Wrench',
    keywords: ['tip calculator', 'bill split', 'restaurant tip', 'gratuity'],
    metaTitle: 'Tip and Service Charge Calculator UK: Split the Bill',
    priority: 2,
  },

  // ========================================
  // ENERGY & HOME
  // ========================================
  {
    slug: 'energy-bill-calculator',
    title: 'Energy Bill Calculator',
    description: 'Estimate your yearly gas and electricity bill at the Ofgem price cap, with the price per kWh and standing charge for each fuel and the cost a month and a day.',
    category: 'energy',
    icon: 'Zap',
    keywords: ['energy bill', 'gas bill', 'electricity bill', 'Ofgem', 'price cap'],
    metaTitle: 'Energy Bill Calculator UK: Price Cap and Price per kWh',
    priority: 1,
  },
  {
    slug: 'solar-panel-calculator',
    title: 'Solar Panel Savings Calculator',
    description: 'What solar panels cost, what they save a year and how long they take to pay back, by region, roof direction and system size, with export income.',
    category: 'energy',
    icon: 'Zap',
    keywords: ['solar panels', 'solar savings', 'solar payback', 'renewable energy'],
    metaTitle: 'Solar Panel Calculator UK: Cost, Savings and Payback',
    priority: 2,
  },

  // ========================================
  // TAX (additional)
  // ========================================
  {
    slug: 'vat-flat-rate-calculator',
    title: 'VAT Flat Rate Scheme Calculator',
    description: 'Compare the VAT Flat Rate Scheme with standard VAT for your sector, plus the 16.5% limited cost rate and first-year 1% discount. See if you save or lose.',
    category: 'tax',
    icon: 'Receipt',
    keywords: ['VAT flat rate', 'flat rate scheme', 'FRS', 'VAT scheme'],
    metaTitle: 'VAT Flat Rate Scheme Calculator UK 2026/27',
    priority: 2,
  },

  // ========================================
  // CONSTRUCTION & DIY (additional)
  // ========================================
  {
    slug: 'flooring-calculator',
    title: 'Flooring Calculator',
    description: 'Work out how much laminate, LVT or wood flooring you need, with wastage, whole packs and the cost with underlay and fitting.',
    category: 'building',
    icon: 'Hammer',
    keywords: ['flooring', 'laminate', 'vinyl plank', 'engineered wood', 'floor area'],
    metaTitle: 'Flooring Calculator UK: Packs, Wastage and Fitted Cost',
    priority: 2,
  },
  {
    slug: 'tile-calculator',
    title: 'Tile Calculator: Tiles and Boxes Needed',
    description: 'Work out how many tiles and boxes you need for a wall or floor, with grout gaps and waste. Plus tiles per m², adhesive, grout and tiling costs.',
    category: 'building',
    icon: 'Hammer',
    keywords: ['tiles', 'tile calculator', 'wall tiles', 'floor tiles'],
    metaTitle: 'Tile Calculator UK — How Many Tiles',
    priority: 2,
  },
  {
    slug: 'gravel-calculator',
    title: 'Gravel Calculator — Tonnes & Cost',
    description: 'How much gravel you need in tonnes, bulk bags and 25 kg or 20 kg bags for a drive or path, with cost, bags per m² by depth and sub-base.',
    category: 'building',
    icon: 'Hammer',
    keywords: ['gravel', 'aggregate', 'driveway', 'landscaping'],
    metaTitle: 'Gravel Calculator UK: Tonnes and Bags per m²',
    priority: 2,
  },
  {
    slug: 'wallpaper-calculator',
    title: 'Wallpaper Calculator',
    description: 'Work out how many rolls of wallpaper you need for a room or one wall, with pattern repeat, half-drop match, spare rolls and cost.',
    category: 'building',
    icon: 'Hammer',
    keywords: ['wallpaper', 'wallpaper rolls', 'wallpaper calculator', 'pattern repeat'],
    metaTitle: 'Wallpaper Calculator UK: Rolls for a Room or One Wall',
    priority: 2,
  },
  {
    slug: 'decking-calculator',
    title: 'Decking Calculator — Boards & Cost',
    description: 'Work out how many decking boards, joists and screws you need for your deck size, with wastage added, and what the boards will cost.',
    category: 'building',
    icon: 'Hammer',
    keywords: ['decking', 'deck boards', 'garden decking', 'composite decking'],
    metaTitle: 'Decking Calculator UK — Boards Needed',
    priority: 2,
  },
  {
    slug: 'fencing-calculator',
    title: 'Fencing Calculator — Panels & Cost',
    description: 'Calculate fence panels and posts needed for your garden fence with material cost estimates.',
    category: 'building',
    icon: 'Hammer',
    keywords: ['fencing', 'fence panels', 'fence posts', 'garden fence'],
    metaTitle: 'Fencing Calculator UK — Panels & Posts',
    priority: 2,
  },

  // ========================================
  // HEALTH (additional)
  // ========================================
  {
    slug: 'body-fat-calculator',
    title: 'Body Fat Percentage Calculator',
    description: 'Estimate your body fat percentage using the US Navy method with waist, neck and hip measurements.',
    category: 'health',
    icon: 'Heart',
    keywords: ['body fat', 'body fat percentage', 'body composition'],
    metaTitle: 'Body Fat % Calculator — Navy Method',
    priority: 2,
  },
  {
    slug: 'pregnancy-due-date-calculator',
    title: 'Pregnancy Due Date Calculator',
    description: 'Work out your due date from your last period, conception date or IVF transfer, with weeks pregnant, trimesters, booking and scan dates.',
    category: 'health',
    icon: 'Heart',
    keywords: ['pregnancy', 'due date', 'pregnancy calculator', 'maternity'],
    metaTitle: 'Pregnancy Due Date Calculator UK: LMP, Conception or IVF',
    priority: 2,
  },
  {
    slug: 'alcohol-units-calculator',
    title: 'Alcohol Units Calculator',
    description: 'Work out the alcohol units in your drinks, add your own by volume and ABV, and compare the total with the UK guideline of 14 units a week.',
    category: 'health',
    icon: 'Heart',
    keywords: ['alcohol units', 'drink calculator', 'NHS units', 'alcohol intake'],
    metaTitle: 'Alcohol Units Calculator: Pints, Wine, Vodka and Bottles',
    priority: 2,
  },
  {
    slug: 'sleep-calculator',
    title: 'Sleep Calculator — Bedtime & Wake Time',
    description: 'Find a bedtime or wake-up time that gives adults the 7 to 9 hours the NHS suggests, using 90-minute sleep cycles as a rule of thumb.',
    category: 'health',
    icon: 'Heart',
    keywords: ['sleep calculator', 'sleep cycles', 'bedtime', 'wake up time'],
    metaTitle: 'Sleep Calculator — 90-Minute Cycles',
    priority: 2,
  },

  // ========================================
  // TOOLS (additional)
  // ========================================
  {
    slug: 'date-calculator',
    title: 'Date Calculator — Days Between Dates',
    description: 'Days and working days between two dates, less UK bank holidays by nation. Add or subtract days, weeks, months or working days.',
    category: 'tools',
    icon: 'Wrench',
    keywords: ['date calculator', 'days between dates', 'working days', 'working days calculator', 'add working days', 'date difference'],
    metaTitle: 'Date Calculator UK — Days Between Dates',
    priority: 2,
  },
  {
    slug: 'weight-converter',
    title: 'Weight Converter (kg / stone / pounds)',
    description: 'Convert between kilograms, stone, pounds, ounces and tonnes. Includes UK stone & pounds display.',
    category: 'tools',
    icon: 'Wrench',
    keywords: ['weight converter', 'kg to stone', 'stone to kg', 'pounds to kg', 'unit converter'],
    metaTitle: 'Weight Converter UK — Kg/Stones/Pounds',
    priority: 1,
  },
  {
    slug: 'kg-to-stone-converter',
    title: 'Kg to Stone and Pounds Converter',
    description: 'Convert kilograms to stone and pounds in one step, e.g. 76.6 kg = 12 st 0.9 lb, with pounds and ounces too. Full kg to stone chart from 40 kg to 150 kg.',
    category: 'tools',
    icon: 'Wrench',
    keywords: ['kg to stone', 'kg to stone and pounds', 'kilos to stones and pounds', 'kg in stone', 'kgs to stone and lbs', 'weight chart stones and pounds'],
    metaTitle: 'Kg to Stone and Pounds Converter + Chart 40 to 150 kg',
    priority: 1,
  },
  {
    slug: 'stone-to-kg-converter',
    title: 'Stone and Pounds to Kg Converter',
    description: 'Convert stone and pounds to kilograms, e.g. 10 st 5 lb = 65.8 kg. Enter whole stones plus pounds and see kg and total pounds, with a 5 to 25 stone chart.',
    category: 'tools',
    icon: 'Wrench',
    keywords: ['stone to kg', 'stones and pounds to kg', 'stone to kilos', 'st to kg', 'stone in kg', '10 stone 5 in kilos'],
    metaTitle: 'Stone and Pounds to Kg Converter + Chart 5 to 25 st',
    priority: 1,
  },
  {
    slug: 'lbs-to-stone-converter',
    title: 'Pounds to Stone (and Kg) Converter',
    description: 'Convert pounds to stone and pounds, and to kilograms, e.g. 170 lb = 12 st 2 lb = 77.1 kg. Chart from 100 lb to 300 lb in 5 lb steps.',
    category: 'tools',
    icon: 'Wrench',
    keywords: ['lbs to stone', 'pounds to stone', 'lbs to stone and pounds', 'lbs to st', 'pounds in stone', 'lbs to kg'],
    metaTitle: 'Pounds to Stone Converter (lbs to st and kg) + Chart',
    priority: 1,
  },
  {
    slug: 'inflation-calculator',
    title: 'Inflation Calculator',
    description: 'What money from past years is worth today on ONS data: RPI from 1948, CPI and CPIH from 1988. UK inflation rate by year, plus a projection.',
    category: 'tools',
    icon: 'Wrench',
    keywords: ['inflation', 'purchasing power', 'CPI', 'CPIH', 'RPI', 'money worth', 'value of money', 'UK inflation rate by year', '£100 in 2000 worth today', 'inflation adjusted'],
    metaTitle: 'UK Inflation Calculator: Value of Money Since 1948',
    priority: 2,
    related: ['pay-rise-calculator', 'real-return-calculator', 'compound-interest-calculator', 'state-pension-calculator', 'pension-calculator', 'cost-of-living-calculator'],
  },
  {
    slug: 'wedding-budget-calculator',
    title: 'Wedding Budget Calculator',
    description: 'Plan a UK wedding budget two ways: split a total across the usual categories, or add up your own quotes line by line with catering and drinks priced per guest.',
    category: 'tools',
    icon: 'Wrench',
    keywords: ['wedding budget', 'wedding cost', 'wedding planner', 'wedding calculator', 'wedding cost calculator', 'wedding planning', 'wedding price', 'cost per guest'],
    metaTitle: 'UK Wedding Budget Calculator and Cost Breakdown',
    priority: 2,
  },

  // ========================================
  // IMMIGRATION
  // ========================================
  {
    slug: 'visa-points-calculator',
    title: 'UK Skilled Worker Visa Points Calculator',
    description: 'Check if you meet the 70-point threshold for a UK Skilled Worker visa. Calculate mandatory and tradeable points.',
    category: 'immigration',
    icon: 'Globe',
    keywords: ['visa points', 'skilled worker visa', 'UK visa', 'immigration points', 'tier 2'],
    metaTitle: 'UK Skilled Worker Visa Points Calculator',
    priority: 1,
  },

  // ========================================
  // LEGAL
  // ========================================
  {
    slug: 'court-fee-calculator',
    title: 'Court Fee Calculator',
    description: 'Work out the court issue fee and hearing fee for a money claim in England and Wales, and check how much Help with Fees (EX160) would take off.',
    category: 'legal',
    icon: 'Scale',
    keywords: ['court fees', 'money claim', 'small claims', 'court costs', 'help with fees', 'fee remission', 'EX160'],
    metaTitle: 'Court Fee Calculator with Help with Fees Check (EX160)',
    priority: 1,
  },
  {
    slug: 'probate-fee-calculator',
    title: 'Probate Fee Calculator',
    description: 'Probate fees for England and Wales, Scotland and Northern Ireland, with the cost of copies and a solicitor. See the total for your estate.',
    category: 'legal',
    icon: 'Scale',
    keywords: ['probate', 'probate fees', 'grant of probate', 'estate administration'],
    metaTitle: 'Probate Fee Calculator: England, Scotland and NI',
    priority: 2,
  },

  // ========================================
  // INSURANCE
  // ========================================
  {
    slug: 'life-insurance-calculator',
    title: 'Life Insurance Needs Calculator',
    description: 'Work out how much life insurance cover you need from your mortgage, debts, living costs to replace, children\'s and funeral costs, less savings and cover.',
    category: 'insurance',
    icon: 'ShieldCheck',
    keywords: ['life insurance', 'life cover', 'insurance needs', 'death in service'],
    metaTitle: 'UK Life Insurance Calculator — Cover Needed',
    priority: 1,
  },

  // ========================================
  // MATH & SCIENCE
  // ========================================
  {
    slug: 'square-root-calculator',
    title: 'Square Root, Powers & Logarithm Calculator',
    description: 'Calculate square roots, cube roots, nth roots, custom powers, and logarithms (log10, ln, log2).',
    category: 'math',
    icon: 'Calculator',
    keywords: ['square root', 'cube root', 'powers', 'logarithm', 'exponent'],
    metaTitle: 'Square Root Calculator — Free Online',
    priority: 1,
  },
  {
    slug: 'fraction-calculator',
    title: 'Fraction Calculator',
    description: 'Add, subtract, multiply and divide fractions. Shows simplified result, mixed number and decimal.',
    category: 'math',
    icon: 'Calculator',
    keywords: ['fraction', 'fraction calculator', 'add fractions', 'simplify fractions'],
    metaTitle: 'Fraction Calculator — Add, Subtract, Multiply',
    priority: 1,
  },

  // ========================================
  // GARDENING
  // ========================================
  {
    slug: 'lawn-seed-calculator',
    title: 'Lawn Seed Calculator',
    description: 'How much grass seed you need for a new lawn, overseeding or a bare patch, in grams per m², with whole packs to buy and the cost.',
    category: 'gardening',
    icon: 'Flower2',
    keywords: ['lawn seed', 'grass seed', 'new lawn', 'overseeding'],
    metaTitle: 'Lawn Seed Calculator UK: Grams per m² and Packs',
    priority: 1,
  },
  {
    slug: 'topsoil-calculator',
    title: 'Topsoil Calculator: Tonnes & Cost',
    description: 'How much topsoil you need in cubic metres, litres and tonnes for a lawn, border or raised bed, with bags to buy and the cost.',
    category: 'gardening',
    icon: 'Flower2',
    keywords: ['topsoil', 'garden soil', 'compost', 'raised bed'],
    metaTitle: 'Topsoil Calculator UK: Cubic Metres, Litres and Bags',
    priority: 2,
  },
  {
    slug: 'paving-calculator',
    title: 'Patio Paving Calculator',
    description: 'Work out how many slabs or paving blocks you need, the Type 1 sub-base, sand and cement for the bed, and the cost of a patio or drive per m².',
    category: 'gardening',
    icon: 'Flower2',
    keywords: ['paving', 'patio', 'slabs', 'patio calculator'],
    metaTitle: 'Patio & Block Paving Calculator UK: Slabs and Cost',
    priority: 2,
  },

  // ========================================
  // MOTORING (additional)
  // ========================================
  {
    slug: 'ev-charging-calculator',
    title: 'EV Charging Cost Calculator',
    description: 'Calculate electric vehicle charging costs for home and public charging. Compare costs per mile.',
    category: 'auto',
    icon: 'Car',
    keywords: ['EV charging', 'electric car', 'charging cost', 'home charger', 'rapid charge'],
    metaTitle: 'EV Charging Cost Calculator UK: Home and Public',
    priority: 2,
  },
  {
    slug: 'commute-cost-calculator',
    title: 'Commute Cost Calculator',
    description: 'Work out what your commute costs a year, a month and a day by car, train, bus or bike. Set your days in the office, parking, mpg and ticket type.',
    category: 'auto',
    icon: 'Car',
    keywords: ['commute cost', 'travel cost', 'commuting', 'transport cost'],
    metaTitle: 'Commute Cost Calculator UK: Car vs Train vs Bus',
    priority: 2,
  },

  // ========================================
  // PAY (additional)
  // ========================================
  {
    slug: 'mileage-allowance-calculator',
    title: 'Mileage Allowance Calculator (HMRC)',
    description: 'HMRC mileage allowance for car, motorcycle or bicycle: 55p a mile for the first 10,000 miles, then 25p (35p planned from 6 April 2027), 24p motorcycle, 20p bicycle.',
    category: 'pay',
    icon: 'Banknote',
    keywords: ['mileage allowance', 'AMAP', 'HMRC mileage', '55p per mile', '45p per mile', 'business mileage'],
    metaTitle: 'Mileage Allowance Calculator 2026/27: HMRC 55p/25p',
    priority: 2,
  },

  // ========================================
  // CONSTRUCTION (additional)
  // ========================================
  {
    slug: 'radiator-btu-calculator',
    title: 'Radiator BTU Calculator',
    description: 'What size radiator do I need? A 5m x 4m living room needs about 6,550 BTU (1,920 W). BTU calculator with a radiator size chart and Delta T table.',
    category: 'building',
    icon: 'Hammer',
    keywords: ['radiator', 'BTU', 'heating', 'radiator size', 'central heating'],
    metaTitle: 'BTU Calculator UK: What Size Radiator Do I Need?',
    priority: 2,
  },
  {
    slug: 'bricks-calculator',
    title: 'Bricks Calculator',
    description: 'Calculate bricks, sand and cement needed for half-brick and full-brick walls. Accounts for openings and mortar joints.',
    category: 'building',
    icon: 'Hammer',
    keywords: ['bricks', 'mortar', 'bricklaying', 'wall building'],
    metaTitle: 'Bricks Calculator UK — How Many Bricks Needed',
    priority: 2,
  },

  // ========================================
  // HEALTH (additional)
  // ========================================
  {
    slug: 'pace-calculator',
    title: 'Pace Calculator (Running)',
    description: 'Calculate running pace, finish time or distance. Supports km and mile splits for 5K, 10K, half marathon and marathon.',
    category: 'health',
    icon: 'Heart',
    keywords: ['pace calculator', 'running pace', 'marathon pace', '5K time', 'finish time'],
    metaTitle: 'Running Pace Calculator UK — 5K/10K/Half',
    priority: 2,
  },
  {
    slug: 'water-intake-calculator',
    title: 'Water Intake Calculator',
    description: 'The NHS advises 6 to 8 cups or glasses of fluid a day. Work out a figure for your weight, or for pregnancy or breastfeeding, and see which drinks count.',
    category: 'health',
    icon: 'Heart',
    keywords: ['water intake', 'hydration', 'daily water', 'how much water'],
    metaTitle: 'How Much Water Should I Drink a Day? UK Calculator',
    priority: 2,
  },
  // LOANS (additional)
  {
    slug: 'overdraft-cost-calculator',
    title: 'Overdraft Cost Calculator',
    description: 'Work out the interest cost of using your overdraft by balance and days. Big UK banks charge 29.9% to 39.9% EAR on arranged overdrafts.',
    category: 'loans',
    icon: 'CreditCard',
    keywords: ['overdraft', 'overdraft cost', 'overdraft interest', 'bank overdraft'],
    metaTitle: 'Overdraft Cost Calculator UK (30% to 40% EAR)',
    priority: 2,
  },
  {
    slug: 'debt-free-calculator',
    title: 'Debt-Free Date Calculator',
    description: 'Find out when you will be debt-free across several debts, and compare the avalanche and snowball repayment strategies side by side.',
    category: 'loans',
    icon: 'CreditCard',
    keywords: ['debt free', 'pay off debt', 'debt calculator', 'debt repayment'],
    metaTitle: 'Debt-Free Date Calculator UK',
    priority: 2,
  },
  {
    slug: 'car-finance-calculator',
    title: 'Car Finance Calculator (PCP/HP/Loan)',
    description: 'Compare PCP, HP and personal loan for any car. See monthly payments, total cost, balloon payment and which is cheapest.',
    category: 'loans',
    icon: 'CreditCard',
    keywords: ['car finance', 'PCP', 'hire purchase', 'car loan', 'car finance calculator'],
    metaTitle: 'Car Finance Calculator UK — Compare PCP vs HP vs Loan',
    priority: 1,
  },
  // ENERGY (additional)
  {
    slug: 'heat-pump-calculator',
    title: 'Heat Pump Running Cost Calculator',
    description: 'Compare heat pump vs gas/oil boiler running costs. Calculate payback period and annual savings.',
    category: 'energy',
    icon: 'Zap',
    keywords: ['heat pump', 'ASHP', 'heat pump cost', 'boiler replacement', 'green heating'],
    metaTitle: 'Heat Pump Calculator UK: Cost vs Gas or Oil Boiler',
    priority: 2,
  },
  // SAVINGS (additional)
  {
    slug: 'savings-goal-calculator',
    title: 'Savings Goal Calculator',
    description: 'Work out how much to save each month to reach a goal by a set date, or how long your current saving will take, with interest at the rate your account pays.',
    category: 'investment',
    icon: 'TrendingUp',
    keywords: ['savings goal', 'save for', 'savings target', 'how long to save'],
    metaTitle: 'Savings Goal Calculator UK — How Much to Save Each Month',
    priority: 2,
  },
  // TOOLS (additional)
  {
    slug: 'number-to-words-calculator',
    title: 'Number to Words Converter',
    description: 'Write any number in words, British style: 50,705 is fifty thousand, seven hundred and five. Plus the cheque line in pounds and pence, and words to numbers.',
    category: 'tools',
    icon: 'Wrench',
    keywords: ['number to words', 'number in words', 'cheque format', 'spell number', 'amount in words', 'cheque amount in words', 'words to numbers', 'number in figures'],
    metaTitle: 'Number to Words: Cheque Amounts & Words to Numbers',
    priority: 2,
  },
  {
    slug: 'random-number-generator', noindex: true,
    title: 'Random Number Generator',
    description: 'Generate random numbers within a range. Supports multiple numbers with or without duplicates.',
    category: 'tools',
    icon: 'Wrench',
    keywords: ['random number', 'random generator', 'dice roller', 'lottery numbers'],
    metaTitle: 'Random Number Generator UK',
    priority: 2,
  },
  {
    slug: 'shoe-size-converter',
    title: 'Shoe Size Converter (UK/EU/US)',
    description: 'EU 38 is a UK 5, and a UK 8 is EU 42 with a 26.3 cm foot. Convert UK, EU and US shoe sizes, adults and children, or find your size from foot length.',
    category: 'tools',
    icon: 'Wrench',
    keywords: ['shoe size', 'shoe converter', 'UK to EU', 'shoe size chart'],
    metaTitle: 'Shoe Size Converter UK: EU, US, Kids and Foot Length',
    priority: 2,
  },
  {
    slug: 'ratio-calculator',
    title: 'Ratio Calculator: Simplify and Divide an Amount',
    description: 'Divide an amount in any ratio, simplify the ratio or find a missing value. For example, 700 in the ratio 3:4 is 300 and 400.',
    category: 'tools',
    icon: 'Wrench',
    keywords: ['ratio', 'ratio calculator', 'divide ratio', 'proportion'],
    metaTitle: 'Ratio Calculator: Simplify and Divide an Amount',
    priority: 2,
  },
  // MATH (additional)
  {
    slug: 'standard-deviation-calculator',
    title: 'Standard Deviation Calculator',
    description: 'Paste your numbers to get the sample and population standard deviation, variance, mean and median, with the working. Takes frequency tables too.',
    category: 'math',
    icon: 'Calculator',
    keywords: ['standard deviation', 'variance', 'statistics', 'mean', 'median'],
    metaTitle: 'Standard Deviation Calculator: Sample and Population',
    priority: 1,
  },
  // EDUCATION (additional)
  {
    slug: 'ucas-points-calculator',
    title: 'UCAS Tariff Points Calculator',
    description: 'UCAS Tariff points for 2027 entry from A levels, AS, EPQ, BTECs, T Levels, Highers and the IB, shown as A-level grades with the gap to your offer.',
    category: 'education',
    icon: 'GraduationCap',
    keywords: ['UCAS points', 'UCAS tariff', 'tariff points', 'A-level points', 'BTEC points', 'EPQ points', 'Scottish Highers', 'IB points', 'university offer'],
    metaTitle: 'UCAS Points Calculator 2027 Entry: A Level, BTEC, Highers',
    related: ['a-level-grade-calculator', 'gcse-grade-calculator', 'weighted-grade-calculator', 'student-maintenance-loan-calculator'],
    priority: 1,
  },
  {
    slug: 'degree-classification-calculator',
    title: 'Degree Classification Calculator (First, 2:1, 2:2, Third)',
    description: 'UK honours degree classification from module marks and credits with the common Level 5 to Level 6 weightings, plus the marks you need for a First or 2:1.',
    category: 'education',
    icon: 'GraduationCap',
    keywords: ['degree classification', 'first class degree', '2:1 calculator', 'weighted average degree', 'honours degree', 'university grades'],
    metaTitle: 'Degree Classification Calculator UK: First, 2:1, 2:2',
    priority: 2,
  },
  // AUTO (additional)
  {
    slug: 'speed-fine-calculator',
    title: 'Speeding Fine Calculator',
    description: 'Estimate your speeding fine band, penalty points and potential driving ban based on UK sentencing guidelines.',
    category: 'auto',
    icon: 'Car',
    keywords: ['speeding fine', 'speed fine', 'penalty points', 'speeding ticket', 'driving ban'],
    metaTitle: 'Speeding Fine Calculator UK: Fine, Points and Ban',
    priority: 2,
  },
  {
    slug: 'binary-converter',
    title: 'Binary / Hex / Decimal Converter',
    description: 'Convert between binary, decimal, hexadecimal and octal number systems instantly.',
    category: 'math',
    icon: 'Calculator',
    keywords: ['binary', 'hexadecimal', 'decimal', 'octal', 'number converter'],
    metaTitle: 'Binary Converter — Decimal to Binary',
    priority: 2,
  },
  {
    slug: 'mulch-calculator',
    title: 'Mulch Calculator — Bags & Coverage',
    description: 'How much mulch or bark you need in litres, cubic metres and 50L, 100L or bulk bags, from the size of the bed and the depth, with the cost.',
    category: 'gardening',
    icon: 'Flower2',
    keywords: ['mulch', 'bark mulch', 'garden mulch', 'wood chip'],
    metaTitle: 'Mulch Calculator UK: Bags, Coverage, Weight, Cost',
    priority: 2,
  },
  {
    slug: 'ideal-weight-calculator',
    title: 'Ideal Weight Calculator',
    description: 'Your healthy weight range in kg and stones for any height, a chart from 145 to 200 cm (4ft 9in to 6ft 7in), and four ideal weight formulas for comparison.',
    category: 'health',
    icon: 'Heart',
    keywords: ['ideal weight', 'healthy weight', 'target weight', 'weight range'],
    metaTitle: 'Healthy Weight for Height Chart and Ideal Weight Calculator',
    priority: 2,
  },
  // FARMING
  {
    slug: 'fertiliser-calculator',
    title: 'Fertiliser Calculator',
    description: 'Work out how much fertiliser a lawn, border or allotment needs from its area and the g/m² rate on the pack, with packs needed and the coverage of each.',
    category: 'farming',
    icon: 'Wheat',
    keywords: ['fertiliser', 'fertilizer', 'NPK', 'lawn feed', 'garden feed'],
    metaTitle: 'Fertiliser Calculator UK — Garden Feed in g/m²',
    priority: 1,
  },
  {
    slug: 'crop-yield-calculator',
    title: 'Crop Yield Calculator',
    description: 'Estimate crop yields for common vegetables and commercial crops. Calculate value of harvest.',
    category: 'farming',
    icon: 'Wheat',
    keywords: ['crop yield', 'harvest', 'vegetable yield', 'allotment'],
    metaTitle: 'Crop Yield Calculator UK: Per Hectare, Acre or m²',
    priority: 2,
  },
  // BUSINESS (additional)
  {
    slug: 'break-even-calculator',
    title: 'Break-Even Calculator',
    description: 'Work out the sales you need to break even or reach a target profit, with contribution margin, margin of safety and how to treat VAT.',
    category: 'business',
    icon: 'Briefcase',
    keywords: ['break even', 'breakeven', 'contribution margin', 'fixed costs'],
    metaTitle: 'Break-Even Calculator UK',
    priority: 2,
  },
  {
    slug: 'margin-calculator',
    title: 'Profit Margin & Markup Calculator',
    description: 'Calculate profit margin, markup percentage and selling price from cost and revenue.',
    category: 'business',
    icon: 'Briefcase',
    keywords: ['profit margin', 'markup', 'margin calculator', 'gross margin'],
    metaTitle: 'Profit Margin Calculator UK',
    priority: 2,
  },
  {
    slug: 'depreciation-calculator',
    title: 'Depreciation Calculator',
    description: 'Calculate asset depreciation using straight-line or reducing balance methods with a year-by-year schedule.',
    category: 'business',
    icon: 'Briefcase',
    keywords: ['depreciation', 'straight line', 'reducing balance', 'asset value', 'book value'],
    metaTitle: 'Depreciation Calculator UK',
    priority: 2,
  },
  // IMMIGRATION (additional)
  {
    slug: 'visa-fee-calculator',
    title: 'UK Visa Fee Calculator',
    description: 'Calculate total UK visa costs including application fee, IHS surcharge, priority processing and dependants.',
    category: 'immigration',
    icon: 'Globe',
    keywords: ['visa fee', 'UK visa cost', 'IHS', 'immigration fee', 'dependant visa'],
    metaTitle: 'UK Visa Fee Calculator',
    priority: 2,
  },
  // BENEFITS (additional)
  {
    slug: 'universal-credit-calculator',
    title: 'Universal Credit Calculator',
    description: 'Estimate your monthly Universal Credit for 2026/27 from your household, rent, LHA area, savings and pay, with the benefit cap checked.',
    category: 'benefits',
    icon: 'Shield',
    keywords: ['universal credit', 'UC', 'benefits calculator', 'DWP'],
    metaTitle: 'Universal Credit Calculator 2026/27: How Much Will I Get?',
    priority: 1,
  },
  // EDUCATION (additional)
  {
    slug: 'student-budget-calculator',
    title: 'Student Budget Calculator',
    description: 'Plan a UK student budget: loan, grant and job income against monthly costs, with rent counted over your tenancy and the work hours needed to close a gap.',
    category: 'education',
    icon: 'GraduationCap',
    keywords: ['student budget', 'university budget', 'student finance', 'uni budget', 'student budget planner', 'term budget', 'weekly budget', 'cheapest uni cities'],
    metaTitle: 'Student Budget Calculator UK 2026/27',
    priority: 2,
  },
  // BUSINESS (additional)
  {
    slug: 'contractor-day-rate-calculator',
    title: 'Contractor Day Rate Calculator',
    description: 'Find the day rate you need for a target take-home, or what a day rate leaves you after tax, inside or outside IR35, and the permanent salary that matches it.',
    category: 'business',
    icon: 'Briefcase',
    keywords: ['day rate', 'contractor rate', 'freelance rate', 'contract rate'],
    metaTitle: 'Contractor Day Rate Calculator 2026/27: Inside or Outside IR35',
    priority: 1,
  },
  // ENERGY (additional)
  {
    slug: 'electricity-cost-calculator',
    title: 'Electricity Cost Calculator (per appliance)',
    description: 'Calculate how much an appliance costs to run per day, week, month and year. Quick-select from common appliances.',
    category: 'energy',
    icon: 'Zap',
    keywords: ['electricity cost', 'appliance cost', 'running cost', 'kWh cost'],
    metaTitle: 'Electricity Cost Calculator UK (per Appliance)',
    priority: 2,
  },
  {
    slug: 'led-savings-calculator',
    title: 'LED Bulb Savings Calculator',
    description: 'See what an LED bulb costs to run per hour, per day and per year at the current Ofgem rate, and what you save by replacing old bulbs, with the payback.',
    category: 'energy',
    icon: 'Zap',
    keywords: ['LED savings', 'LED bulb', 'light bulb', 'energy saving'],
    metaTitle: 'LED Bulb Running Cost & Savings Calculator UK',
    priority: 2,
  },
  // TAX (additional)
  {
    slug: 'lbtt-ltt-calculator',
    title: 'LBTT (Scotland) / LTT (Wales) Calculator',
    description: 'Calculate Land & Buildings Transaction Tax (Scotland) or Land Transaction Tax (Wales) on a home, second home or commercial property.',
    category: 'tax',
    icon: 'Receipt',
    keywords: ['LBTT', 'LTT', 'Scotland stamp duty', 'Wales stamp duty', 'land tax'],
    metaTitle: 'LBTT (Scotland) & LTT (Wales) Calculator 2026/27',
    priority: 2,
  },
  {
    slug: 'landlord-tax-calculator',
    title: 'Landlord Tax Calculator (Section 24)',
    description: 'Work out tax on rental income with Section 24 mortgage interest relief, for 2026/27 and at the rates planned from April 2027, in Scotland or the rest of the UK.',
    category: 'tax',
    icon: 'Receipt',
    keywords: ['landlord tax', 'rental income tax', 'section 24', 'buy to let tax'],
    metaTitle: 'Landlord Tax Calculator 2026/27 and 2027/28',
    priority: 2,
  },
  {
    slug: 'tax-code-checker',
    title: 'Tax Code Checker — HMRC Code Lookup',
    description: 'Enter your HMRC tax code, including S, C and K prefixes and W1/M1 emergency markers, to see what it means and how much tax-free pay it gives you.',
    category: 'tax',
    icon: 'Receipt',
    keywords: ['tax code', 'HMRC tax code', '1257L', 'tax code meaning', 'check tax code'],
    metaTitle: 'UK Tax Code Checker 2026/27 — What 1257L Means',
    priority: 1,
  },
  // PAY (additional)
  {
    slug: 'sick-pay-calculator',
    title: 'Statutory Sick Pay Calculator',
    description: 'Calculate SSP at £123.25/week or 80% of earnings, paid from the first day since April 2026, up to the 28-week limit.',
    category: 'pay',
    icon: 'Banknote',
    keywords: ['sick pay', 'SSP', 'statutory sick pay', 'illness pay'],
    metaTitle: 'Sick Pay (SSP) Calculator UK 2026/27: £123.25/week',
    priority: 2,
    financialYear: '2026-27',
  },
  {
    slug: 'pay-rise-calculator',
    title: 'Pay Rise Calculator (Real Terms)',
    description: 'Check if your pay rise beats inflation and how much you keep after tax, NI, pension and student loan.',
    category: 'pay',
    icon: 'Banknote',
    keywords: ['pay rise', 'salary increase', 'inflation', 'real terms', 'pay cut'],
    metaTitle: 'Pay Rise Calculator UK — Real Terms vs Inflation',
    priority: 2,
  },
  // MORTGAGE (additional)
  {
    slug: 'shared-ownership-calculator',
    title: 'Shared Ownership Calculator',
    description: 'Calculate monthly costs of shared ownership including mortgage on your share and rent on the unsold share.',
    category: 'mortgage',
    icon: 'Home',
    keywords: ['shared ownership', 'part buy part rent', 'affordable housing', 'first home'],
    metaTitle: 'Shared Ownership Calculator UK — Mortgage + Rent',
    priority: 2,
  },
  // PENSION (additional)
  {
    slug: 'pension-drawdown-calculator',
    title: 'Pension Drawdown Calculator',
    description: 'Calculate how long your pension pot will last with drawdown. See year-by-year projections with growth.',
    category: 'pension',
    icon: 'PiggyBank',
    keywords: ['pension drawdown', 'flexi-access', 'income drawdown', 'pension withdrawal'],
    metaTitle: 'Pension Drawdown Calculator UK 2026/27',
    priority: 1,
  },
  {
    slug: 'annuity-calculator',
    title: 'Annuity Calculator — Retirement Income',
    description: 'Estimate the income from a UK pension annuity. Compare single and joint life, level and escalating annuities by age and pot size at best-of-market rates.',
    category: 'pension',
    icon: 'PiggyBank',
    keywords: ['annuity', 'guaranteed income', 'pension annuity', 'lifetime income'],
    metaTitle: 'Annuity Calculator UK — Pension Annuity Rates',
    priority: 2,
  },
  {
    slug: 'pension-vs-isa-calculator',
    title: 'Pension vs ISA Calculator',
    description: 'Compare a pension and an ISA at the same monthly cost: tax relief at UK or Scottish rates, the 25% tax-free lump sum and tax on withdrawals.',
    category: 'pension',
    icon: 'PiggyBank',
    keywords: ['pension vs ISA', 'pension or ISA', 'tax relief', 'retirement savings'],
    metaTitle: 'Pension vs ISA Calculator UK 2026/27',
    priority: 2,
  },
  // SAVINGS (additional)
  {
    slug: 'lifetime-isa-calculator',
    title: 'Lifetime ISA Calculator',
    description: 'See what a cash or stocks and shares Lifetime ISA will be worth with the 25% bonus, for a first home or at 60. You can pay in up to £4,000 a tax year.',
    category: 'investment',
    icon: 'TrendingUp',
    keywords: ['LISA', 'lifetime ISA', 'government bonus', 'first home', 'help to buy ISA'],
    metaTitle: 'Lifetime ISA Calculator: £4,000 Limit, £1,000 Bonus a Year',
    priority: 1,
  },
  {
    slug: 'premium-bonds-calculator',
    title: 'Premium Bonds Odds Calculator',
    description: PB_META_DESCRIPTION,
    category: 'investment',
    icon: 'TrendingUp',
    keywords: ['premium bonds', 'NS&I', 'prize draw', 'tax free savings'],
    metaTitle: PB_META_TITLE,
    priority: 2,
  },
  // BENEFITS (additional)
  {
    slug: 'child-maintenance-calculator',
    title: 'Child Maintenance (CMS) Calculator',
    description: 'Estimate CMS child maintenance from gross weekly income: 12%, 16% or 19% basic rate, shared-care nights, other children and the £7 flat rate.',
    category: 'benefits',
    icon: 'Shield',
    keywords: ['child maintenance', 'CMS', 'child support', 'maintenance payments'],
    metaTitle: 'Child Maintenance Calculator UK (CMS)',
    priority: 1,
  },
  // MORTGAGE (additional)
  {
    slug: 'equity-release-calculator',
    title: 'Equity Release Calculator',
    description: 'Estimate how much you could release from your home and see how the debt grows with compound interest. No name, email or phone number needed.',
    category: 'mortgage',
    icon: 'Home',
    keywords: ['equity release', 'lifetime mortgage', 'release equity', 'over 55'],
    metaTitle: 'Equity Release Calculator UK — Lifetime Mortgage',
    priority: 2,
  },
  {
    slug: 'moving-cost-calculator',
    title: 'Cost of Moving House Calculator',
    description: 'The average home move in England costs £17,413 (Which?, 2026). Work out yours: stamp duty, LBTT or LTT, solicitors, survey, removals and the cost of selling.',
    category: 'mortgage',
    icon: 'Home',
    keywords: ['moving cost', 'cost of moving house', 'cost of selling a house', 'buying cost', 'conveyancing', 'survey cost', 'home buying'],
    metaTitle: 'Cost of Moving House Calculator UK 2026/27',
    priority: 2,
  },
  // PAY (additional)
  {
    slug: 'paternity-pay-calculator',
    title: 'Statutory Paternity Pay Calculator',
    description: 'Statutory Paternity Pay 2026/27: £194.32 a week or 90% of earnings, up to £388.64. Check the £129 threshold, your qualifying-week dates and employer reclaim.',
    category: 'pay',
    icon: 'Banknote',
    keywords: ['paternity pay', 'SPP', 'statutory paternity pay', 'paternity leave', 'SPP calculator', 'paternity pay employer reclaim', 'qualifying week'],
    metaTitle: 'Paternity Pay Calculator 2026/27: SPP £194.32 a Week, Dates',
    priority: 2,
    related: ['shared-parental-pay-calculator', 'maternity-pay-calculator', 'adoption-pay-calculator', 'shared-parental-leave-calculator', 'take-home-pay-calculator'],
    financialYear: '2026-27',
  },
  {
    slug: 'notice-period-calculator',
    title: 'Notice Period Calculator',
    description: 'Work out notice from your employer (1 week after a month, then 1 week a year from 2 to 12 years) or when you resign, against your contract, with notice pay.',
    category: 'pay',
    icon: 'Banknote',
    keywords: ['notice period', 'resignation', 'notice', 'leaving job'],
    metaTitle: 'UK Notice Period Calculator — Statutory',
    priority: 2,
  },
  {
    slug: 'work-from-home-tax-relief-calculator',
    title: 'Working from Home Tax Relief Calculator',
    description: 'Employee WFH tax relief ended in April 2026. See what you can still claim for 2022/23 to 2025/26 and the £6/week employer allowance.',
    category: 'pay',
    icon: 'Banknote',
    keywords: ['work from home', 'WFH', 'tax relief', 'home office', 'P87'],
    metaTitle: 'Work From Home Tax Relief Calculator: 2022/23 to 2025/26',
    priority: 2,
  },
  // CONSTRUCTION (additional)
  {
    slug: 'insulation-calculator',
    title: 'Insulation Calculator',
    description: 'Compare loft, cavity wall, solid wall and floor insulation costs, savings and payback periods.',
    category: 'building',
    icon: 'Hammer',
    keywords: ['insulation', 'loft insulation', 'cavity wall', 'energy efficiency', 'EPC'],
    metaTitle: 'Insulation Calculator UK: Cost, Saving and Payback',
    priority: 2,
  },
  // BUSINESS (additional)
  {
    slug: 'vat-return-calculator',
    title: 'VAT Return Calculator',
    description: 'Calculate your VAT return — output VAT on sales vs input VAT on purchases. See amount due or refund.',
    category: 'business',
    icon: 'Briefcase',
    keywords: ['VAT return', 'VAT due', 'output VAT', 'input VAT', 'quarterly VAT'],
    metaTitle: 'VAT Return Calculator UK: Boxes 1 to 7 Worked Out',
    priority: 2,
  },
  {
    slug: 'payroll-calculator',
    title: 'Payroll Calculator — UK PAYE & NI',
    description: 'Work out a monthly payslip with tax, NI, pension and employer costs, and see the payroll cut-off and Bacs dates for every month of 2027.',
    category: 'business',
    icon: 'Briefcase',
    keywords: ['payroll', 'payslip', 'run payroll', 'PAYE', 'employer costs'],
    metaTitle: 'UK Payroll Calculator 2026/27',
    priority: 1,
  },
  {
    slug: 'late-payment-interest-calculator',
    title: 'Late Payment Interest Calculator',
    description: 'Interest on a late invoice at Bank Rate plus 8% with £40 to £100 compensation, on a court claim at 8%, on a contract debt, or on tax owed to HMRC.',
    category: 'business',
    icon: 'Briefcase',
    keywords: ['late payment', 'invoice interest', 'statutory interest', 'commercial debt', 'debt interest', 'HMRC late payment interest', 'interest on outstanding balance'],
    metaTitle: 'Late Payment Interest Calculator: Invoices, Court, HMRC',
    priority: 2,
  },
  // PAY (additional)
  {
    slug: 'overtime-calculator',
    title: 'Overtime Pay Calculator',
    description: 'Overtime pay at time-and-a-half, double time or a custom multiplier, from your salary or hourly rate, with the extra tax and NI it costs, Scottish rates included.',
    category: 'pay',
    icon: 'Banknote',
    keywords: ['overtime', 'overtime pay', 'time and a half', 'double time', 'extra hours'],
    metaTitle: 'Overtime Pay Calculator UK — Time-and-a-Half & Double Time',
    priority: 2,
  },
  {
    slug: 'nhs-pay-calculator',
    title: 'NHS Pay Calculator (Agenda for Change)',
    description: 'NHS salary, take-home pay and hourly rate by Agenda for Change band and pay point, full or part time, in England, Scotland, Wales and Northern Ireland.',
    category: 'pay',
    icon: 'Banknote',
    keywords: ['NHS pay', 'agenda for change', 'AFC band', 'nurse salary', 'NHS salary'],
    metaTitle: 'NHS Pay Calculator 2026/27 — Agenda for Change Bands',
    priority: 2,
  },
  // BENEFITS (additional)
  {
    slug: 'childcare-cost-calculator',
    title: 'Childcare Costs Calculator (Tax-Free Childcare)',
    description: 'Work out your childcare bill after Tax-Free Childcare, worth up to £2,000 a year for each child, and the funded hours in England, Scotland and Wales.',
    category: 'benefits',
    icon: 'Shield',
    keywords: ['childcare', 'tax free childcare', '30 hours free', 'nursery costs', 'childminder'],
    metaTitle: 'Childcare Cost Calculator UK — Tax-Free',
    priority: 2,
  },
  // AUTO (additional)
  {
    slug: 'mot-date-calculator',
    title: 'MOT Date Calculator',
    description: 'When is your MOT due? Find the date free by number plate, then see the days left and the earliest day you can test and keep it. First MOT at 3 years, 4 in NI.',
    category: 'auto',
    icon: 'Car',
    keywords: ['MOT', 'MOT date', 'MOT due', 'car MOT', 'vehicle test'],
    metaTitle: 'Earliest MOT Date Calculator: When Is My MOT Due?',
    priority: 2,
  },
  {
    slug: 'train-season-ticket-calculator',
    title: 'Train Season Ticket Calculator',
    description: 'Compare day returns with weekly, monthly, annual and Flexi rail season tickets for the days you travel, and see what the cheapest one saves you a year.',
    category: 'auto',
    icon: 'Car',
    keywords: ['season ticket', 'train ticket', 'rail pass', 'commuter ticket'],
    metaTitle: 'Train Season Ticket Calculator UK',
    priority: 2,
  },
  {
    slug: 'car-depreciation-calculator',
    title: 'Car Depreciation Calculator',
    description: 'See what a new or used car could be worth each year with your mileage, on published UK averages: about 42% lost after three years and 60% after five.',
    category: 'auto',
    icon: 'Car',
    keywords: ['car depreciation', 'car value', 'vehicle depreciation', 'resale value'],
    metaTitle: 'Car Depreciation Calculator UK',
    priority: 2,
  },
  {
    slug: 'driving-test-cost-calculator',
    title: 'Driving Test Cost Calculator',
    description: 'The theory test costs £23 and the practical test £62 on a weekday or £75 at other times. Add your lessons and licence to see what learning to drive will cost.',
    category: 'auto',
    icon: 'Car',
    keywords: ['driving test', 'driving lessons', 'learn to drive', 'provisional licence', 'DVSA'],
    metaTitle: 'Theory Test and Driving Test Cost UK + Calculator',
    priority: 2,
  },
  {
    slug: 'mpg-calculator',
    title: 'Miles Per Gallon Calculator',
    description: 'Calculate your car\'s fuel economy in MPG, L/100km and km/L from distance and fuel used.',
    category: 'auto',
    icon: 'Car',
    keywords: ['MPG', 'miles per gallon', 'fuel economy', 'fuel consumption', 'L/100km'],
    metaTitle: 'MPG Calculator UK — Miles Per Gallon & L/100km Conversion',
    priority: 2,
  },
  // INSURANCE (additional)
  { slug: 'income-protection-calculator', title: 'Income Protection Calculator', description: 'See what income protection would pay each month, what sick pay covers while you wait, and real quotes by age and job to compare with your own.', category: 'insurance', icon: 'ShieldCheck', keywords: ['income protection', 'income insurance', 'sick cover', 'disability insurance'], priority: 2 , metaTitle: 'Income Protection Calculator UK' },
  { slug: 'travel-insurance-calculator', title: 'Travel Insurance Calculator', description: 'Single trip or annual travel insurance? Type your quotes and trips to see which costs less, and check average UK prices by age and medical condition.', category: 'insurance', icon: 'ShieldCheck', keywords: ['travel insurance', 'holiday insurance', 'medical cover', 'trip insurance'], priority: 2 , metaTitle: 'Travel Insurance Calculator: Single or Annual' },
  // LEGAL (additional)
  { slug: 'spousal-maintenance-calculator', title: 'Spousal Maintenance Calculator', description: 'Rough guide to spousal maintenance after divorce in England, Wales, Scotland or Northern Ireland: what one side is short each month against what the other can afford.', category: 'legal', icon: 'Scale', keywords: ['spousal maintenance', 'alimony', 'divorce maintenance', 'spousal support'], priority: 2 , metaTitle: 'Spousal Maintenance Calculator UK' },
  // EDUCATION (additional)
  { slug: 'gcse-grade-calculator', title: 'Attainment 8 & GCSE Grade Calculator', description: 'Work out your Attainment 8 score the DfE way, with English and maths double weighted and former-EBacc and open slots, plus your GCSE average grade and passes.', category: 'education', icon: 'GraduationCap', keywords: ['GCSE', 'GCSE grades', 'attainment 8', '9-1 grades', 'old GCSE grades', 'school results'], related: ['progress-8-calculator', 'a-level-grade-calculator', 'ucas-points-calculator', 'ks2-sats-scaled-score-calculator'], priority: 1 , metaTitle: 'Attainment 8 Calculator 2026: GCSE Points & Average Grade' },
  { slug: 'progress-8-calculator', title: 'Progress 8 Calculator', description: 'Work out a Progress 8 score from Attainment 8 and KS2 scaled scores using DfE averages, and see why 2025 and 2026 have no official score.', category: 'education', icon: 'GraduationCap', keywords: ['Progress 8', 'Progress 8 score', 'attainment 8', 'KS2 scaled score', 'school performance tables'], priority: 2 , metaTitle: 'Progress 8 Calculator: Score from Attainment 8 & KS2' },
  { slug: 'university-cost-calculator', title: 'University Cost Calculator', description: 'How much does university cost? For England from 2026/27, 3 years of tuition is £29,890 and 4 years £39,940. Add your loan and living costs to see the total.', category: 'education', icon: 'GraduationCap', keywords: ['university cost', 'uni fees', 'student debt', 'tuition fees', 'student finance'], priority: 2 , metaTitle: 'University Cost Calculator 2026/27: 3, 4 or 5 Years' },
  { slug: 'ks2-sats-scaled-score-calculator', title: 'KS2 SATs Scaled Score Calculator (Raw to Scaled, 2016 to 2026)', description: 'Turn KS2 SATs raw marks into scaled scores with the STA table for every test year from 2016 to 2026: reading, maths and GPS, and the marks for 100 and 110.', category: 'education', icon: 'GraduationCap', keywords: ['KS2 SATs', 'scaled score', 'raw score to scaled score', 'SATs results', 'expected standard', 'year 6 SATs'], priority: 2, metaTitle: 'KS2 SATs Scaled Score Calculator: 2016 to 2026 Tables' },
  // GARDENING (additional)
  { slug: 'greenhouse-size-calculator', title: 'Greenhouse Size Calculator', description: 'See the floor area, growing space, staging depth and number of plants that fit in a greenhouse, with standard UK sizes in feet and metres.', category: 'gardening', icon: 'Flower2', keywords: ['greenhouse', 'greenhouse size', 'growing space', 'greenhouse plants'], priority: 2 , metaTitle: 'Greenhouse Size Calculator UK' },
  { slug: 'pond-volume-calculator', title: 'Pond Volume Calculator', description: 'Work out how many litres your pond holds from its length, width and depth in metres or feet, plus gallons, pump size and liner size.', category: 'gardening', icon: 'Flower2', keywords: ['pond volume', 'pond calculator', 'pond liner', 'garden pond'], priority: 2 , metaTitle: 'Pond Volume Calculator UK: Litres and Liner Size' },
  // TAX (additional)
  { slug: 'side-hustle-tax-calculator', title: 'Side Hustle / Trading Allowance Calculator', description: 'Tax on side hustle income on top of your salary, with the £1,000 trading allowance (£3,000 planned from April 2027) or your real expenses.', category: 'tax', icon: 'Receipt', keywords: ['side hustle', 'trading allowance', 'extra income', 'freelance tax'], priority: 2 , metaTitle: 'Side Hustle Tax Calculator UK 2026/27 (£1,000 Allowance)' },
  // LEGAL (additional)
  { slug: 'employment-tribunal-calculator', title: 'Employment Tribunal Award Calculator', description: 'Estimate an unfair dismissal award: basic award on pay capped at £751 a week, net lost earnings, and no compensatory cap where employment ends from 1 Jan 2027.', category: 'legal', icon: 'Scale', keywords: ['employment tribunal', 'unfair dismissal', 'tribunal award', 'compensation'], priority: 2 , metaTitle: 'Employment Tribunal Award Calculator UK 2026/27' },
  // CONSTRUCTION (additional)
  { slug: 'roof-tiles-calculator', title: 'Roof Tiles Calculator', description: 'Work out roof tiles, ridge tiles, batten and felt from the roof size and pitch, for Marley Modern, Redland 49, pantiles, plain tiles or slate.', category: 'building', icon: 'Hammer', keywords: ['roof tiles', 'roofing', 'slate', 'ridge tiles', 'roof area'], priority: 2 , metaTitle: 'Roof Tiles Calculator UK' },
  // ENERGY (additional)
  { slug: 'water-bill-calculator', title: 'Water Bill Calculator', description: 'Average water bill by company for 2026/27, plus a water meter calculator: real tariffs, your likely bill, and whether a meter would save you money.', category: 'energy', icon: 'Zap', keywords: ['water bill', 'average water bill', 'water rates', 'metered water', 'sewerage', 'Scottish Water charges', 'water bill by company'], priority: 2 , metaTitle: 'Average Water Bill UK 2026/27 by Company + Calculator' },
  // MORTGAGE (additional)
  { slug: 'buy-to-let-yield-calculator', title: 'Rental Yield Calculator (Buy-to-Let)', description: 'Work out gross and net rental yield on a UK buy-to-let, then cash flow after mortgage interest and the return on the cash you put in, including Stamp Duty.', category: 'mortgage', icon: 'Home', keywords: ['rental yield', 'buy to let', 'BTL yield', 'rental return', 'property investment', 'BTL', 'gross yield', 'net yield', 'rental yield calculator'], priority: 2, metaTitle: 'Buy-to-Let Rental Yield Calculator: Gross, Net, After Tax' },
  { slug: 'ltv-calculator', title: 'Loan-to-Value (LTV) Calculator', description: 'Work out your loan-to-value (LTV) and the deposit you need to reach the 95%, 90%, 85%, 80%, 75% or 60% band, with average mortgage rates by deposit.', category: 'mortgage', icon: 'Home', keywords: ['LTV', 'loan to value', 'equity', 'mortgage ratio'], priority: 2, metaTitle: 'LTV Calculator UK — Loan-to-Value Ratio & Rate Tiers' },
  { slug: 'stamp-duty-additional-property-calculator', title: 'Stamp Duty Additional Property Calculator', description: 'Work out Stamp Duty on a buy-to-let or second home in England and Northern Ireland, with the 5% surcharge on every band and the extra over a main home.', category: 'tax', icon: 'Receipt', keywords: ['additional property', 'second home stamp duty', 'BTL stamp duty', '5% surcharge'], priority: 2 , metaTitle: 'Additional Property Stamp Duty 2026/27 (+5% Surcharge)' },
  { slug: 'remortgage-calculator', title: 'Remortgage Calculator', description: 'Compare your mortgage with a new deal after fees and any early repayment charge, and see your loan-to-value and how much more you could borrow.', category: 'mortgage', icon: 'Home', keywords: ['remortgage', 'switch mortgage', 'mortgage renewal', 'save on mortgage', 'remortgage ltv', 'release equity'], priority: 1 , metaTitle: 'Remortgage Calculator UK: Savings, LTV, Extra Borrowing' },
  { slug: 'debt-to-income-calculator', title: 'Debt-to-Income Ratio Calculator', description: 'Work out your debt-to-income ratio from gross monthly income and debt payments, with and without the mortgage, and see how lenders are likely to view it.', category: 'mortgage', icon: 'Home', keywords: ['debt to income', 'DTI', 'affordability', 'lending ratio'], priority: 2 , metaTitle: 'Debt-to-Income Ratio Calculator UK' },
  // LOANS (additional)
  { slug: 'apr-calculator', title: 'APR Calculator — True Interest Rate', description: 'Work out the APR of a loan from the monthly payment, the total repaid or a flat rate, fees included, or convert a monthly interest rate to an APR and back.', category: 'loans', icon: 'CreditCard', keywords: ['APR', 'annual percentage rate', 'how to calculate APR', 'APR from monthly payment', 'flat rate to APR', 'true cost', 'interest rate'], priority: 2 , metaTitle: 'APR Calculator UK: How to Work Out APR From Monthly Payments' },
  { slug: 'bnpl-calculator', title: 'Buy Now Pay Later Calculator', description: 'Calculate BNPL instalments for Pay in 3, Pay in 4 and interest-bearing plans, with late fees and your total monthly BNPL commitment.', category: 'loans', icon: 'CreditCard', keywords: ['BNPL', 'buy now pay later', 'Klarna', 'Clearpay', 'instalments'], priority: 2 , metaTitle: 'Buy Now Pay Later (BNPL) Cost Calculator UK' },
  // PENSION (additional)
  // TOOLS (additional)
  { slug: 'temperature-converter', noindex: true, title: 'Temperature Converter', description: 'Convert between Celsius, Fahrenheit and Kelvin instantly. Includes common temperature reference points and conversion formulas.', category: 'tools', icon: 'Wrench', keywords: ['temperature', 'celsius', 'fahrenheit', 'kelvin', 'convert temperature'], priority: 2 , metaTitle: 'Temperature Converter — Celsius/Fahrenheit' },
  { slug: 'length-converter', title: 'Length Converter — Metric & Imperial', description: 'Convert metres to feet and inches, cm to inches, mm, km, yards and miles. Type 2.4 m or 5\'10" and get every unit, with a chart from 1 m to 100 m.', category: 'tools', icon: 'Wrench', keywords: ['length converter', 'feet to metres', 'inches to cm', 'miles to km'], priority: 2 , metaTitle: 'Length Converter: Metres to Feet and Inches, cm, mm' },
  { slug: 'area-converter', noindex: true, title: 'Area Converter (m² / ft² / acres)', description: 'Convert between square metres, square feet, acres, hectares and more. Includes all common UK area units with instant results.', category: 'tools', icon: 'Wrench', keywords: ['area converter', 'square feet', 'acres', 'hectares', 'square metres'], priority: 2 , metaTitle: 'Area Converter UK — m²/Sq Ft/Acres' },
  { slug: 'cooking-converter', title: 'Cooking Measurement Converter', description: 'Convert cups, spoons, ml, pints and ounces, and turn cups of flour, sugar or butter into grams. Includes a gas mark chart in °C and °F.', category: 'tools', icon: 'Wrench', keywords: ['cooking converter', 'cups to ml', 'tablespoon', 'gas mark', 'recipe converter'], priority: 2 , metaTitle: 'UK Cooking Converter — Imperial/Metric' },
  { slug: 'timezone-converter', noindex: true, title: 'Time Zone Converter', description: 'Convert a time on any date between 26 world time zones, with daylight saving applied. See all zones at a glance.', category: 'tools', icon: 'Wrench', keywords: ['timezone', 'time zone', 'world clock', 'time difference'], priority: 2 , metaTitle: 'UK Time Zone Converter — GMT/BST' },
  // IMMIGRATION (additional)
  { slug: 'ilr-calculator', title: 'ILR Eligibility Calculator', description: 'Check when you can apply for ILR, from your route, start date and absences, with the 10-year Skilled Worker rule from 27 January 2027.', category: 'immigration', icon: 'Globe', keywords: ['ILR', 'indefinite leave', 'settlement', 'permanent residence'], priority: 1 , metaTitle: 'UK ILR Calculator 2027: 5-Year or 10-Year Rule?' },
  // HEALTH (additional)
  { slug: 'steps-to-miles-calculator', noindex: true, title: 'Steps to Miles/Km Calculator', description: 'Convert steps to miles, kilometres, walking time and calories from your height, gender and weight.', category: 'health', icon: 'Heart', keywords: ['steps', 'steps to miles', 'walking distance', 'step counter', 'pedometer'], priority: 2 , metaTitle: 'Steps to Miles Calculator UK' },
  { slug: 'heart-rate-zone-calculator', title: 'Heart Rate Zone Calculator', description: 'Work out your heart rate zones 1 to 5 in beats per minute from your age, with or without your resting heart rate. Includes Zone 2 and a table by age.', category: 'health', icon: 'Heart', keywords: ['heart rate zones', 'training zones', 'max heart rate', 'Karvonen', 'cardio zones'], priority: 2 , metaTitle: 'Heart Rate Zone Calculator UK: Zones 1 to 5 by Age' },
  // MATH (additional)
  { slug: 'probability-calculator', title: 'Probability Calculator', description: 'A 1 in 13,000 chance is 0.0077%. Convert any chance to a percentage, then see the odds over 100 tries, twice in a row, for two events, nCr and nPr.', category: 'math', icon: 'Calculator', keywords: ['probability', 'combinations', 'permutations', 'nCr', 'nPr', 'odds', '1 in 1000 chance', 'chance to percentage'], priority: 2 , metaTitle: 'Probability Calculator: 1 in N Chance to Percent' },
  // TAX
  { slug: 'annual-tax-summary-calculator', title: 'Annual Tax Summary Calculator', description: 'Total tax on your salary, self-employment, rent, dividends and gains, and how much of your income tax and NI goes to welfare, health and pensions.', category: 'tax', icon: 'Receipt', keywords: ['annual tax', 'tax summary', 'total tax', 'all income', 'tax bill'], priority: 1 , metaTitle: 'Annual Tax Summary Calculator UK 2026/27' },
  // BUSINESS
  { slug: 'business-rates-calculator', title: 'Business Rates Calculator', description: 'Business rates 2026/27 from your rateable value, with small business, transitional and pub relief, for England, Wales, Scotland and Northern Ireland.', category: 'business', icon: 'Briefcase', keywords: ['business rates', 'rateable value', 'SBRR', 'small business rate relief', 'retail hospitality leisure multiplier', 'commercial property'], priority: 2, metaTitle: 'Business Rates Calculator UK 2026/27 + Rate Relief' },
  { slug: 'rd-tax-credit-calculator', title: 'R&D Tax Credit Calculator', description: 'Estimate R&D tax relief under the merged scheme: a 20% credit worth 15p per £1 for profitable companies, 16.2p for loss-makers and about 27p under ERIS.', category: 'business', icon: 'Briefcase', keywords: ['R&D', 'tax credits', 'RDEC', 'research development', 'innovation'], priority: 2 , metaTitle: 'R&D Tax Credit Calculator UK 2026/27' },
  { slug: 'cis-calculator', title: 'CIS Subcontractor Tax Calculator', description: 'Work out CIS deductions on a subcontractor invoice at 20% registered, 30% unverified or 0% gross status, with materials excluded and the net payment due.', category: 'business', icon: 'Briefcase', keywords: ['CIS', 'construction industry scheme', 'subcontractor', 'CIS deduction'], priority: 2 , metaTitle: 'CIS Calculator UK 2026/27' },
  // INSURANCE
  { slug: 'pet-insurance-calculator', title: 'Pet Insurance Calculator', description: 'Average pet insurance quotes for dogs and cats by cover level, and what a policy pays on a vet bill after the excess, co-payment and limit.', category: 'insurance', icon: 'ShieldCheck', keywords: ['pet insurance', 'dog insurance', 'cat insurance', 'vet fees'], priority: 2 , metaTitle: 'Pet Insurance Calculator UK' },
  // EDUCATION
  { slug: 'student-maintenance-loan-calculator', title: 'Student Maintenance Loan Calculator', description: 'How much maintenance loan will I get? England 2026/27: up to £10,830 away from home, £14,135 in London, £9,118 at home, less on household income over £25,000.', category: 'education', icon: 'GraduationCap', keywords: ['maintenance loan', 'student loan', 'student finance', 'living costs loan'], priority: 1 , metaTitle: 'Maintenance Loan Calculator 2026/27: Up to £14,135 a Year' },
  // ENERGY
  { slug: 'boiler-replacement-calculator', title: 'Boiler Replacement Cost Calculator', description: 'A new gas combi costs about £2,300 to £3,000 fitted in 2026, more if you change boiler type. See what yours would cost, save a year and take to pay back.', category: 'energy', icon: 'Zap', keywords: ['boiler', 'boiler replacement', 'gas boiler', 'new boiler cost'], priority: 2 , metaTitle: 'Boiler Replacement Cost Calculator UK' },
  { slug: 'double-glazing-calculator', title: 'Double Glazing Savings Calculator', description: 'Work out what double, triple or secondary glazing costs for your number of windows, with the yearly saving and payback on double glazing.', category: 'energy', icon: 'Zap', keywords: ['double glazing', 'windows', 'energy saving', 'UPVC'], priority: 2 , metaTitle: 'Double, Triple & Secondary Glazing Cost Calculator UK' },
  // HEALTH
  { slug: 'weight-loss-calculator', title: 'Weight Loss Calculator', description: 'Find the calorie deficit to lose 0.5 to 1 kg a week safely, or to reach your target weight by a date, and how much to eat a day. Kg or stone.', category: 'health', icon: 'Heart', keywords: ['weight loss', 'lose weight', 'diet calculator', 'calorie deficit'], priority: 2 , metaTitle: 'Calorie Deficit Calculator UK: Weight Loss Planner' },
  { slug: 'protein-intake-calculator', title: 'Protein Intake Calculator', description: 'How much protein do you need a day? Enter your weight in kg or stone, your age and goal to see a range that starts from the UK reference intake, with a table by weight.', category: 'health', icon: 'Heart', keywords: ['protein', 'protein intake', 'daily protein', 'macros', 'muscle building'], priority: 2 , metaTitle: 'Protein Calculator UK: How Much Do You Need a Day?' },
  { slug: 'ovulation-calculator', noindex: true, title: 'Ovulation Calculator', description: 'Estimate your ovulation date and six-day fertile window from your last period and cycle length, for this cycle and the next two. Not for contraception.', category: 'health', icon: 'Heart', keywords: ['ovulation', 'fertile window', 'conception', 'period tracker', 'fertility'], priority: 2 , metaTitle: 'Ovulation Calculator UK — Fertile Window' },
  // AUTO
  { slug: 'car-lease-vs-buy-calculator', title: 'Car Lease vs Buy Calculator', description: 'Compare leasing vs buying a car on finance. See which is cheaper after depreciation and interest.', category: 'auto', icon: 'Car', keywords: ['lease vs buy', 'car lease', 'PCH', 'car finance comparison'], priority: 2 , metaTitle: 'Car Lease vs Buy Calculator UK' },
  // BUSINESS
  { slug: 'sole-trader-vs-ltd-calculator', title: 'Sole Trader vs Limited Company Calculator', description: 'Compare take-home pay as a sole trader or limited company director on 2026/27 rates, Scotland included, with a table from £20,000 to £100,000 of profit.', category: 'business', icon: 'Briefcase', keywords: ['sole trader vs ltd', 'incorporate', 'limited company', 'self employed', 'sole trader vs ltd table', 'comparison table', 'profit levels', 'when to incorporate', 'should I go limited'], priority: 1 , metaTitle: 'Sole Trader vs Limited Company Calculator UK 2026/27' },
  // BENEFITS
  { slug: 'carer-allowance-calculator', title: "Carer's Allowance Calculator", description: "Check if you qualify for Carer's Allowance at £86.45 a week in 2026/27, with the 35-hour caring test and the £204 weekly net earnings limit.", category: 'benefits', icon: 'Shield', keywords: ['carer allowance', 'caring', 'disability benefit', 'carer'], priority: 2, metaTitle: "Carer's Allowance Calculator 2026/27" },
  { slug: 'pension-credit-calculator', title: 'Pension Credit Calculator', description: 'Estimate Pension Credit, both Guarantee Credit and Savings Credit, based on income, pension and savings.', category: 'benefits', icon: 'Shield', keywords: ['pension credit', 'guarantee credit', 'retirement benefit', 'over 66'], priority: 2, metaTitle: 'Pension Credit Calculator 2026/27: £238 or £363.25 a Week' },
  { slug: 'housing-benefit-calculator', title: 'Housing Benefit Calculator', description: 'Estimate Housing Benefit and look up your Local Housing Allowance: 2026/27 LHA rates by bedroom for all 200 areas of the UK.', category: 'benefits', icon: 'Shield', keywords: ['housing benefit', 'LHA', 'LHA calculator', 'local housing allowance', 'rent help', 'housing element'], priority: 2, metaTitle: 'Housing Benefit and LHA Rates Calculator 2026/27' },
  // BUSINESS
  { slug: 'vat-threshold-calculator', title: 'VAT Threshold Monitor', description: 'Track your rolling 12-month turnover against the £90,000 VAT registration threshold. See headroom remaining.', category: 'business', icon: 'Briefcase', keywords: ['VAT threshold', 'VAT registration', '£90000', 'turnover monitor'], priority: 2 , metaTitle: 'VAT Threshold Calculator UK (£90,000)' },
  { slug: 'umbrella-company-calculator', title: 'Umbrella Company Calculator', description: 'Calculate take-home pay through an umbrella company. See full payslip breakdown with employer NI and fees.', category: 'pay', icon: 'Banknote', keywords: ['umbrella company', 'umbrella pay', 'contractor umbrella', 'PAYE umbrella'], priority: 2 , metaTitle: 'Umbrella Company Calculator UK 2026/27' },
  // CONSTRUCTION
  { slug: 'plaster-calculator', title: 'Plaster Calculator — Bags & Coverage', description: 'Work out how many 25kg bags of plaster you need for walls and ceilings: skim, bonding coat, HardWall or one-coat, with the finish coat added.', category: 'building', icon: 'Hammer', keywords: ['plaster', 'plastering', 'skim coat', 'bonding', 'hardwall'], priority: 2 , metaTitle: 'Plaster Calculator UK — Bags Needed' },
  { slug: 'staircase-calculator', title: 'Staircase Calculator', description: 'Work out risers, treads, going, pitch and stairwell opening, checked against the stair rules for England, Wales, Scotland or Northern Ireland.', category: 'building', icon: 'Hammer', keywords: ['staircase', 'stairs', 'risers', 'treads', 'building regs'], priority: 2 , metaTitle: 'Staircase Calculator UK — Building Regs' },
  // MATH
  { slug: 'roman-numeral-converter', title: 'Roman Numeral Converter', description: 'Turn numbers, years and dates into Roman numerals, or numerals back into numbers, with a chart from 1 to 100. 2027 is MMXXVII and 1999 is MCMXCIX.', category: 'math', icon: 'Calculator', keywords: ['roman numerals', 'roman numbers', 'numeral converter', 'roman numerals date', 'roman numerals chart', 'MMXXVII'], priority: 2 , metaTitle: 'Roman Numeral Converter: Numbers, Years and Dates' },
  // BUSINESS
  { slug: 'capital-allowances-calculator', title: 'Capital Allowances Calculator', description: 'Calculate AIA, Full Expensing or Writing Down Allowance on business assets by purchase date. See year-by-year tax relief.', category: 'business', icon: 'Briefcase', keywords: ['capital allowances', 'AIA', 'full expensing', 'writing down allowance', 'WDA'], priority: 2 , metaTitle: 'Capital Allowances Calculator UK 2026/27 (AIA £1m)' },
  { slug: 'cash-flow-calculator', title: 'Cash Flow Calculator', description: 'Project monthly cash flow with income and expenses. See closing balance and lowest point.', category: 'business', icon: 'Briefcase', keywords: ['cash flow', 'cash flow forecast', 'business planning', 'liquidity'], priority: 2 , metaTitle: 'Cash Flow Calculator UK' },
  // IMMIGRATION
  { slug: 'spouse-visa-calculator', title: 'UK Spouse Visa Income Calculator', description: 'Check if you meet the £29,000 minimum income for a UK Spouse visa. Includes savings calculation and total visa costs.', category: 'immigration', icon: 'Globe', keywords: ['spouse visa', 'partner visa', 'minimum income', 'family visa'], priority: 1 , metaTitle: 'UK Spouse Visa Income Calculator (£29,000)' },
  // FARMING
  { slug: 'farm-operating-cost-calculator', title: 'Farm Operating Cost Calculator', description: 'Work out farm costs and profit per hectare and per acre, with your break-even price per tonne and what it costs on average to run a farm in England.', category: 'farming', icon: 'Wheat', keywords: ['farm costs', 'arable', 'farming profit', 'cost per hectare', 'break even'], priority: 1 , metaTitle: 'Farm Cost & Profit Calculator UK', related: ['farm-tenancy-calculator', 'land-rent-per-acre-calculator', 'farm-inheritance-tax-calculator'] },
  // LEGAL
  { slug: 'personal-injury-calculator', title: 'Personal Injury Compensation Calculator', description: 'Estimate personal injury compensation from the Judicial College Guidelines, 18th edition, and the £275 to £4,830 whiplash tariff, plus lost earnings.', category: 'legal', icon: 'Scale', keywords: ['personal injury', 'compensation', 'whiplash claim', 'accident claim'], priority: 2 , metaTitle: 'Personal Injury Compensation Calculator UK (JCG)' },
  // INVESTMENT
  { slug: 'investment-return-calculator', title: 'Investment Return Calculator', description: 'Calculate nominal and real (inflation-adjusted) investment returns with monthly contributions, and see what the final pot is worth in today\'s money.', category: 'investment', icon: 'TrendingUp', keywords: ['investment return', 'portfolio growth', 'nominal return', 'real return'], priority: 1 , metaTitle: 'Investment Return Calculator UK' },
  { slug: 'savings-interest-tax-calculator', title: 'Savings Interest Tax Calculator', description: 'Calculate tax on savings interest above your Personal Savings Allowance. See max tax-free savings.', category: 'investment', icon: 'TrendingUp', keywords: ['savings interest', 'PSA', 'personal savings allowance', 'tax on savings'], priority: 2 , metaTitle: 'Savings Interest Tax Calculator UK 2026/27' },
  { slug: 'real-return-calculator', title: 'Real Return Calculator (After Inflation)', description: 'Calculate the real return on investments after accounting for inflation. See purchasing power impact.', category: 'investment', icon: 'TrendingUp', keywords: ['real return', 'after inflation', 'purchasing power', 'inflation adjusted'], priority: 2 , metaTitle: 'Real Return Calculator UK (After Inflation)' },
  { slug: 'rule-of-72-calculator', title: 'Rule of 72 Calculator', description: 'Estimate how long it takes to double your money at a given interest rate with the Rule of 72, and compare it with the exact doubling time.', category: 'investment', icon: 'TrendingUp', keywords: ['rule of 72', 'doubling time', 'compound interest', 'money double'], priority: 2 , metaTitle: 'Rule of 72 Calculator — Investment Doubling' },
  { slug: 'cost-of-delay-calculator', noindex: true, title: 'Cost of Delay Calculator', description: 'See how much you lose by waiting to invest. Compare starting now vs delaying by 1-10+ years.', category: 'investment', icon: 'TrendingUp', keywords: ['cost of delay', 'start investing', 'compound growth', 'time in market'], priority: 2 , metaTitle: 'Cost of Delay Calculator — Not Investing' },
  // PAY
  { slug: 'teacher-pay-calculator', title: 'Teacher Pay Calculator', description: 'Teacher pay scales and take-home pay for England, London, Wales, Scotland and Northern Ireland, with pension and student loan.', category: 'pay', icon: 'Banknote', keywords: ['teacher pay', 'teacher salary', 'MPS', 'UPS', 'leadership pay'], priority: 2, metaTitle: 'Teacher Pay Scales 2026/27: UK Take-Home Calculator' },
  { slug: 'shared-parental-leave-calculator', title: 'Shared Parental Leave Calculator', description: 'Split parental leave between parents. Calculate ShPP payments for mother and partner.', category: 'pay', icon: 'Banknote', keywords: ['shared parental leave', 'ShPL', 'ShPP', 'parental pay'], priority: 2, metaTitle: 'Shared Parental Leave Pay Calculator UK 2026/27' },
  // BENEFITS
  { slug: 'high-income-child-benefit-calculator', title: 'High Income Child Benefit Charge Calculator', description: 'Calculate HICBC clawback between £60K-£80K. See if you should still claim for NI credits.', category: 'benefits', icon: 'Shield', keywords: ['HICBC', 'high income', 'child benefit charge', 'clawback'], priority: 1, metaTitle: 'High Income Child Benefit Charge Calculator 2026/27' },
  { slug: 'benefit-cap-calculator', title: 'Benefit Cap Calculator', description: 'Check whether the 2026/27 benefit cap applies to your household in or outside London, how much it takes off each month and who is exempt.', category: 'benefits', icon: 'Shield', keywords: ['benefit cap', 'cap limit', 'benefits limit', 'UC cap'], priority: 2, metaTitle: 'Benefit Cap Calculator 2026/27: £22,020 / £25,323 Limits' },
  // MATH
  { slug: 'trigonometry-calculator', title: 'Trigonometry Calculator', description: 'Calculate sin, cos, tan and their inverses in degrees or radians, and find the missing sides and angles of a triangle.', category: 'math', icon: 'Calculator', keywords: ['trigonometry', 'sin cos tan', 'trig calculator', 'inverse trig', 'radians'], priority: 2 , metaTitle: 'Trigonometry Calculator: sin, cos, tan and Triangles' },
  // PAY
  { slug: 'freelance-tax-calculator', title: 'Freelance Tax Calculator', description: 'Calculate freelancer take-home pay from day rate. Includes tax, NI, expenses and VAT threshold warning.', category: 'pay', icon: 'Banknote', keywords: ['freelance tax', 'freelancer', 'day rate tax', 'self employed'], priority: 1 , metaTitle: 'Freelance Tax Calculator UK 2026/27' },
  // HEALTH
  { slug: 'macro-calculator', title: 'Macro Calculator — Protein, Carbs & Fat', description: 'Calculate daily protein, carbs and fat targets based on your body stats, activity and goal.', category: 'health', icon: 'Heart', keywords: ['macros', 'macro calculator', 'protein carbs fat', 'nutrition', 'IIFYM'], priority: 2 , metaTitle: 'Macro Calculator UK — TDEE-Based' },
  // TOOLS
  { slug: 'cost-of-living-calculator', title: 'Cost of Living Calculator', description: 'Track monthly expenses against take-home pay. See surplus or shortfall with editable UK average costs.', category: 'tools', icon: 'Wrench', keywords: ['cost of living', 'budget', 'monthly expenses', 'living costs', 'affordability'], priority: 1 , metaTitle: 'UK Cost of Living Calculator' },
  { slug: 'smart-meter-calculator', title: 'Smart Meter / Appliance Cost Calculator', description: 'Work out what each appliance costs to run per day at your electricity unit rate, add the standing charge, and see what a smart meter can save.', category: 'energy', icon: 'Zap', keywords: ['smart meter', 'appliance cost', 'electricity usage', 'device cost'], priority: 2 , metaTitle: 'Smart Meter & Appliance Cost Calculator UK' },
  { slug: 'gpa-calculator', noindex: true, title: 'GPA Calculator (UK)', description: 'Enter UK module marks and credits for a credit-weighted average, an indicative degree class and a GPA on the Higher Education Academy 0 to 4.25 scale.', category: 'education', icon: 'GraduationCap', keywords: ['GPA', 'grade point average', 'degree class', 'university grades'], priority: 2 , metaTitle: 'UK GPA Calculator (Degree Class + 4.25 Scale)' },
  { slug: 'solicitor-fee-calculator', title: 'Solicitor Fee Estimate Calculator', description: 'Estimate solicitor fees with VAT for conveyancing, divorce, wills, probate and tribunals, with the £628 and £526 court fees in England and Wales.', category: 'legal', icon: 'Scale', keywords: ['solicitor fees', 'legal fees', 'conveyancing cost', 'divorce cost', 'will cost'], priority: 1 , metaTitle: 'UK Solicitor Fee Calculator' },
  { slug: 'divorce-settlement-calculator', title: 'Divorce Financial Settlement Calculator', description: 'Estimate how the home, savings, debts and pensions might be split in a divorce, and what it would take to keep the house and buy out your ex.', category: 'legal', icon: 'Scale', keywords: ['divorce settlement', 'financial split', 'matrimonial assets', 'divorce calculator'], priority: 2 , metaTitle: 'UK Divorce Settlement Calculator' },
  { slug: 'uk-citizenship-calculator', title: 'UK Citizenship Eligibility Calculator', description: 'Find the earliest date you can apply for British citizenship, from your arrival and ILR dates. Checks absences and shows the full £1,839 cost.', category: 'immigration', icon: 'Globe', keywords: ['citizenship', 'naturalisation', 'British citizenship', 'citizenship cost'], priority: 2 , metaTitle: 'UK Citizenship Eligibility and Cost Calculator' },
  { slug: 'free-school-meals-calculator', title: 'Free School Meals Eligibility Calculator', description: 'Check if your children qualify for free school meals. See annual savings and qualifying benefits.', category: 'benefits', icon: 'Shield', keywords: ['free school meals', 'FSM', 'school dinners', 'pupil premium'], priority: 2 , metaTitle: 'Free School Meals Eligibility Calculator UK 2026/27' },
  { slug: 'loft-conversion-calculator', title: 'Loft Conversion Cost Calculator', description: 'Estimate the cost of a Velux, dormer, hip-to-gable or mansard loft conversion, and compare it with the value an extra bedroom or bathroom adds.', category: 'building', icon: 'Hammer', keywords: ['loft conversion', 'attic conversion', 'dormer', 'loft extension'], priority: 2 , metaTitle: 'Loft Conversion Cost and Value Calculator UK' },
  { slug: 'extension-cost-calculator', title: 'Extension Cost Calculator', description: 'Estimate home extension costs per m² for single/double storey, side return and wrap-around extensions.', category: 'building', icon: 'Hammer', keywords: ['extension cost', 'house extension', 'rear extension', 'building costs'], priority: 2 , metaTitle: 'House Extension Cost Calculator UK' },
  { slug: 'childcare-entitlement-calculator', title: '30 Hours Free Childcare Calculator', description: 'Funded childcare hours in England by child age and household: 30 hours for working parents from 9 months, 15 universal or on benefits, plus Tax-Free Childcare.', category: 'benefits', icon: 'Shield', keywords: ['30 hours', 'free childcare', 'childcare entitlement', '15 hours', 'working parents'], priority: 1 , metaTitle: 'Childcare Entitlement Calculator England 2026/27 (30 Hrs)' },
  { slug: 'stock-unit-calculator', title: 'Livestock Unit (GLU) Calculator', description: 'Count livestock units for cattle, sheep, goats and horses with the official values for England, Wales or Scotland, and work out your stocking rate per hectare.', category: 'farming', icon: 'Wheat', keywords: ['stock units', 'livestock units', 'grazing livestock units', 'GLU', 'stocking rate', 'cattle sheep'], priority: 2 , metaTitle: 'Livestock Unit Calculator UK — GLU and Stocking Rate' },
  { slug: 'agricultural-worker-wage-calculator', title: 'Agricultural Worker Minimum Wage Calculator', description: 'Calculate 2026/27 farm worker pay in England (minimum wage), Wales (grades A-E), Scotland and Northern Ireland, with overtime and holiday entitlement.', category: 'farming', icon: 'Wheat', keywords: ['agricultural wages', 'AWO', 'farm worker pay', 'agricultural minimum wage'], priority: 2 , metaTitle: 'Agricultural Worker Wage Calculator UK 2026/27' },
  // MATH
  { slug: 'mean-median-mode-calculator', noindex: true, title: 'Mean, Median & Mode Calculator', description: 'Calculate mean, median, mode, range, sum, min and max from a set of numbers. Shows sorted data.', category: 'math', icon: 'Calculator', keywords: ['mean', 'median', 'mode', 'average', 'statistics'], priority: 1 , metaTitle: 'Mean Median Mode Calculator — Free Online' },
  { slug: 'prime-number-calculator', noindex: true, title: 'Prime Number Checker', description: 'Check if a number is prime, find prime factorisation, and list primes up to 1,000.', category: 'math', icon: 'Calculator', keywords: ['prime number', 'prime checker', 'factorisation', 'prime factor'], priority: 2 , metaTitle: 'Prime Number Calculator — Check & List' },
  // HEALTH
  { slug: 'waist-hip-ratio-calculator', title: 'Waist-to-Hip Ratio Calculator', description: 'Calculate your waist-to-hip ratio against the WHO cut-offs, and add your height for the NICE waist-to-height class.', category: 'health', icon: 'Heart', keywords: ['waist hip ratio', 'WHR', 'body shape', 'cardiovascular risk'], priority: 2 , metaTitle: 'Waist-Hip Ratio Calculator UK — WHO Cut-offs' },
  // GARDENING
  { slug: 'raised-bed-calculator', title: 'Raised Bed Soil Calculator', description: 'Work out the litres, bags and weight of soil for a raised bed, the RHS soil mix and the sleepers for the frame. Common bed sizes included.', category: 'gardening', icon: 'Flower2', keywords: ['raised bed', 'garden bed', 'soil calculator', 'sleepers'], priority: 1 , metaTitle: 'Raised Bed Soil Calculator UK' },
  { slug: 'fence-paint-calculator', title: 'Fence Paint Calculator', description: 'Work out the litres and tins of fence paint you need, how many panels 5 or 9 litres will cover, and what it costs to have a fence painted.', category: 'gardening', icon: 'Flower2', keywords: ['fence paint', 'fence stain', 'garden fence', 'fence treatment'], priority: 2, metaTitle: 'Fence Paint Calculator UK: Litres, Panels and Cost' },
  // TOOLS
  { slug: 'clothing-size-converter', title: 'Clothing Size Converter (UK/EU/US)', description: 'What is a US XXL, an EU 40 or a 72 cm waist in UK sizes? Convert women\'s and men\'s clothes sizes, or type your bust, waist, hips or chest.', category: 'tools', icon: 'Wrench', keywords: ['clothing size', 'dress size', 'UK to EU', 'size chart', 'size converter'], priority: 2 , metaTitle: 'EU and US to UK Clothing Size Converter, Women and Men' },
  { slug: 'volume-converter', noindex: true, title: 'Volume Converter — Litres, Gallons & More', description: 'Convert between ml, litres, pints, gallons, cups, tablespoons and cubic metres.', category: 'tools', icon: 'Wrench', keywords: ['volume converter', 'litres to pints', 'ml to cups', 'gallons'], priority: 2 , metaTitle: 'Volume Converter — Litres/Pints/Gallons' },
  { slug: 'birthday-calculator', noindex: true, title: 'Birthday Calculator', description: 'Find your day of birth, star sign, Chinese zodiac, days alive and upcoming milestone birthdays.', category: 'tools', icon: 'Wrench', keywords: ['birthday', 'star sign', 'zodiac', 'born on', 'days alive'], priority: 2 , metaTitle: 'Birthday Calculator — Next Birthday Countdown' },
  // INSURANCE
  { slug: 'employers-liability-calculator', title: "Employers' Liability Insurance Calculator", description: "What does employers' liability insurance cost? Published example prices run from £60 to £750 a year for one to five staff. Work out yours from the wage bill.", category: 'insurance', icon: 'ShieldCheck', keywords: ['employers liability', 'EL insurance', 'business insurance', 'employee insurance'], priority: 2 , metaTitle: 'Employers\' Liability Insurance Cost Calculator UK' },
  { slug: 'car-insurance-estimate-calculator', title: 'Car Insurance Estimate Calculator', description: 'How much will my car insurance be? A free UK estimate by age, area, no-claims years, insurance group, cover and mileage, with no personal details needed.', category: 'insurance', icon: 'ShieldCheck', keywords: ['car insurance', 'motor insurance', 'NCB', 'insurance group', 'insurance quote', 'average car insurance', 'young driver insurance'], priority: 1 , metaTitle: 'Car Insurance Estimate Calculator UK: No Personal Details', related: ['driving-test-cost-calculator', 'car-tax-calculator', 'car-finance-calculator', 'fuel-cost-calculator'] },
  { slug: 'home-insurance-calculator', title: 'Home Insurance Cost Calculator', description: 'Average UK home insurance is £389 a year for buildings and contents. See prices by home type and bedrooms, and check your cover would pay a claim in full.', category: 'insurance', icon: 'ShieldCheck', keywords: ['home insurance', 'buildings insurance', 'contents insurance', 'house insurance'], priority: 2 , metaTitle: 'Average Home Insurance Cost UK 2026' },
  { slug: 'critical-illness-calculator', title: 'Critical Illness Cover Calculator', description: 'Work out how much critical illness cover you need and what it costs a month, from published quotes by age, type of cover and smoker status.', category: 'insurance', icon: 'ShieldCheck', keywords: ['critical illness', 'CI cover', 'serious illness', 'cancer cover'], priority: 2 , metaTitle: 'Critical Illness Cover: How Much You Need and What It Costs' },
  // AUTO
  { slug: 'ev-savings-calculator', title: 'EV vs Petrol Running Cost Calculator', description: 'Compare the yearly running cost of an electric car and a petrol one: charging at home and in public, fuel, servicing, car tax and the planned eVED, over five years.', category: 'auto', icon: 'Car', keywords: ['EV vs petrol', 'electric car savings', 'EV running cost', 'petrol vs electric'], priority: 1, metaTitle: 'EV vs Petrol Running Cost Calculator UK' },
  // TAX
  { slug: 'blind-persons-allowance-calculator', title: "Blind Person's Allowance Calculator", description: "Work out the tax saved by Blind Person's Allowance in 2026/27: £3,250 added to your Personal Allowance, for England, Wales, NI and Scottish taxpayers.", category: 'tax', icon: 'Receipt', keywords: ['blind person', 'BPA', 'sight impaired', 'disability allowance'], priority: 2 , metaTitle: 'Blind Person\'s Allowance Calculator UK 2026/27' },
  { slug: 'property-cgt-calculator', title: 'Capital Gains Tax on Property Calculator', description: 'Calculate CGT on residential property sales with PPR relief, costs and improvements deductions.', category: 'tax', icon: 'Receipt', keywords: ['property CGT', 'house sale tax', 'PPR relief', 'residential CGT'], priority: 1 , metaTitle: 'Property CGT Calculator UK 2026/27 (24% Higher Rate)' },
  // EDUCATION
  { slug: 'weighted-grade-calculator', title: 'Weighted Grade Calculator: Average and Mark Needed', description: 'Weighted average from coursework, exams or module credits, and the mark you still need for a First, 2:1, 2:2 or your own target, in percentages or raw marks.', category: 'education', icon: 'GraduationCap', keywords: ['weighted grade', 'weighted average', 'what mark do I need', 'final exam mark', 'module grades', 'assessment weighting', 'exam score', 'raw marks', 'marks needed'], related: ['degree-classification-calculator', 'a-level-grade-calculator', 'ucas-points-calculator', 'gcse-grade-calculator'], priority: 2 , metaTitle: 'Weighted Grade Calculator UK: What Mark Do I Need?' },
  // IMMIGRATION
  { slug: 'cost-of-living-comparison-calculator', title: 'UK Cost of Living Comparison', description: 'Compare the cost of living in two UK cities: rent, food, travel, bills and Council Tax, and the salary that leaves you as well off.', category: 'tools', icon: 'Globe', keywords: ['cost of living', 'city comparison', 'relocation', 'UK cities'], priority: 2 , metaTitle: 'Cost of Living Comparison Calculator: 12 UK Cities' },
  // PENSION
  { slug: 'pension-annual-allowance-calculator', title: 'Pension Annual Allowance Calculator', description: 'Work out the unused pension allowance you can carry forward from the last 3 years, your 2026/27 annual allowance with taper or MPAA, and any tax charge.', category: 'pension', icon: 'PiggyBank', keywords: ['annual allowance', 'pension limit', 'taper', 'MPAA', 'pension tax charge'], priority: 2, financialYear: '2026-27', metaTitle: 'Pension Carry Forward & Annual Allowance Calculator 2026/27' },
  { slug: 'state-pension-age-calculator', title: 'State Pension Age Calculator', description: 'Find your State Pension age and the exact date you reach it from your date of birth, including the 2026 to 2028 rise to 67, with days remaining.', category: 'pension', icon: 'PiggyBank', keywords: ['state pension age', 'SPA', 'pension age', 'when can I retire'], priority: 1, metaTitle: 'UK State Pension Age Calculator — Check Your Pension Date' },
  // LOANS
  // PENSION
  { slug: 'pension-pot-calculator', title: 'How Much Pension Do I Need?', description: 'Work out the pension pot you need for your target income by drawdown, the 4% rule or an annuity, and what to save each month in today\'s money.', category: 'pension', icon: 'PiggyBank', keywords: ['pension pot needed', 'retirement savings', 'how much pension', '4% rule'], priority: 1, metaTitle: 'Pension Pot Calculator 2026/27: How Much Do I Need?' },
  { slug: 'teachers-pension-calculator', title: "Teachers' Pension Calculator", description: "Project your Teachers' Pension Scheme (TPS) career average (1/57th) pension, 2026/27 contribution tiers and the maximum tax-free lump sum you can take.", category: 'pension', icon: 'PiggyBank', keywords: ['teachers pension', 'TPS', 'career average', 'teaching pension'], priority: 2, metaTitle: "Teachers' Pension Calculator 2026/27" },
  // INVESTMENT
  { slug: 'junior-isa-calculator', title: 'Junior ISA Calculator', description: 'Calculate how much a Junior ISA will be worth when your child turns 18. Tax-free growth with £9,000/year limit.', category: 'investment', icon: 'TrendingUp', keywords: ['junior ISA', 'JISA', 'child savings', 'under 18'], priority: 2, metaTitle: 'Junior ISA Calculator UK 2026/27 — £9,000 Annual Allowance' },
  // PAY
  { slug: 'zero-hours-calculator', title: 'Zero-Hours Contract Earnings Calculator', description: 'Calculate annual earnings, tax and holiday pay accrual on a zero-hours contract. NMW check included.', category: 'pay', icon: 'Banknote', keywords: ['zero hours', 'zero-hours contract', 'casual work', 'flexible work'], priority: 2 , metaTitle: 'Zero Hours Contract Calculator UK 2026/27' },
  { slug: 'agency-worker-calculator', title: 'Agency Worker Pay Calculator', description: 'Agency worker take-home pay from the charge rate: agency margin, employer NI and holiday pay, then your tax, NI and pension, plus the 12-week equal-pay uplift.', category: 'pay', icon: 'Banknote', keywords: ['agency worker', 'temp work', 'agency pay', 'charge rate'], priority: 2 , metaTitle: 'Agency Worker Pay Calculator UK 2026/27 (AWR)' },
  { slug: 'settlement-agreement-calculator', title: 'Settlement Agreement Calculator', description: 'Estimate a settlement package: statutory redundancy at the £751 weekly cap, notice, holiday and ex-gratia pay, and the tax due above the £30,000 exemption.', category: 'pay', icon: 'Banknote', keywords: ['settlement agreement', 'compromise agreement', 'redundancy package', 'termination'], priority: 2 , metaTitle: 'Settlement Agreement Calculator UK 2026/27' },
  // MORTGAGE
  { slug: 'buy-to-let-mortgage-calculator', title: 'Buy-to-Let Mortgage Calculator', description: 'Calculate BTL mortgage payments (interest-only and repayment). Check rental coverage stress test.', category: 'mortgage', icon: 'Home', keywords: ['buy to let mortgage', 'BTL mortgage', 'rental coverage', 'landlord mortgage'], priority: 2 , metaTitle: 'Buy-to-Let Mortgage Calculator UK' },
  { slug: 'house-price-sqft-calculator', title: 'House Price per Square Foot Calculator', description: 'Work out price per square foot or square metre for any UK home, compare it with a UK average of about £265/sq ft and see what a local £/sq ft implies.', category: 'mortgage', icon: 'Home', keywords: ['price per sqft', 'price per square foot', 'property value', 'house price'], priority: 2 , metaTitle: 'UK House Price per Sq Ft Calculator' },
  { slug: 'lease-extension-calculator', title: 'Leasehold Extension Calculator', description: 'Estimate lease extension premium including marriage value, ground rent and professional fees.', category: 'mortgage', icon: 'Home', keywords: ['lease extension', 'leasehold', 'marriage value', 'ground rent', 'lease premium'], priority: 2 , metaTitle: 'Lease Extension Calculator UK — 90-Year Premium' },
  // LOANS
  { slug: 'student-loan-interest-calculator', title: 'Student Loan Interest Calculator', description: 'Student loan interest is 4.1% on Plans 1, 4 and 5, 4.1% to 6% on Plan 2 and 6% on Postgraduate Loans. Enter your balance and pay to see what it adds.', category: 'loans', icon: 'CreditCard', keywords: ['student loan interest', 'RPI', 'loan balance', 'interest rate'], priority: 2 , metaTitle: 'Student Loan Interest Rates 2026/27 and Calculator UK' },
  { slug: 'debt-consolidation-calculator', title: 'Debt Consolidation Calculator', description: 'Compare current debt payments vs a consolidation loan. See if you save on monthly payments and total interest.', category: 'loans', icon: 'CreditCard', keywords: ['debt consolidation', 'combine debts', 'consolidation loan', 'one payment'], priority: 2 , metaTitle: 'Debt Consolidation Calculator UK' },
  { slug: 'postgraduate-loan-calculator', title: 'Postgraduate Loan Repayment Calculator', description: 'What you repay each month on a master\'s or doctoral loan at 6% above £21,000, with any undergraduate loan on top, and whether the balance falls.', category: 'loans', icon: 'CreditCard', keywords: ['postgraduate loan', 'masters loan', 'PG loan', 'postgrad repayment'], priority: 2 , metaTitle: 'Postgraduate and Master\'s Loan Repayment Calculator 2026/27' },
  // ENERGY
  { slug: 'epc-calculator', title: 'EPC Rating Improvement Calculator', description: 'Estimate your EPC rating and see which upgrades will improve it most. Includes typical costs and savings where published.', category: 'energy', icon: 'Zap', keywords: ['EPC', 'energy performance', 'EPC rating', 'energy efficiency', 'EPC improvement'], priority: 1, metaTitle: 'EPC Calculator UK — Rating Estimator' },
  // CONSTRUCTION
  { slug: 'bathroom-cost-calculator', title: 'Bathroom Cost Calculator', description: 'Estimate bathroom renovation costs for budget, mid-range and premium finishes with optional extras.', category: 'building', icon: 'Hammer', keywords: ['bathroom cost', 'bathroom renovation', 'bathroom refit', 'shower room'], priority: 2 , metaTitle: 'Bathroom Renovation Cost Calculator UK' },
  { slug: 'kitchen-cost-calculator', title: 'Kitchen Cost Calculator', description: 'New kitchen cost in the UK: about £5,400 small, £12,000 average and £25,650 large at December 2026 prices, split into units, worktops and fitting.', category: 'building', icon: 'Hammer', keywords: ['kitchen cost', 'new kitchen', 'kitchen renovation', 'kitchen units'], priority: 2 , metaTitle: 'New Kitchen Cost Calculator UK: Fitted Prices and Labour' },
  { slug: 'timber-calculator', title: 'Timber Calculator: Stud Wall, Volume & Cost', description: 'Work out timber length, volume and cost, or the studs, plates and noggins for a stud wall. With UK sizes, prices per metre and joist spans.', category: 'building', icon: 'Hammer', keywords: ['timber', 'wood', 'lumber', 'timber volume', 'construction timber'], priority: 2 , metaTitle: 'Timber Calculator UK: Stud Wall, Sizes and Cost' },
  { slug: 'underfloor-heating-calculator', title: 'Underfloor Heating Calculator', description: 'Work out underfloor heating installation cost per m² for electric and wet systems, new build or retrofit, and running cost against gas radiators.', category: 'building', icon: 'Hammer', keywords: ['underfloor heating', 'UFH', 'radiant heating', 'floor heating'], priority: 2 , metaTitle: 'Underfloor Heating Installation Cost Calculator UK' },
  // EDUCATION
  { slug: 'student-allowance-calculator', title: 'Student Allowance and Bursary Calculator', description: 'Work out your maintenance loan and bursaries for 2026/27: NHS Bursary, nursing, teacher training and social work, with what parents and care leavers get.', category: 'education', icon: 'GraduationCap', keywords: ['bursary', 'scholarship', 'student allowance', 'NHS bursary', 'DSA'], priority: 2 , metaTitle: 'Student Allowance and Bursary Calculator 2026/27' },
  // PAY
  { slug: 'night-shift-calculator', title: 'Night Shift Allowance Calculator', description: 'How much is night shift allowance? NHS 30-47%, police 10%, Tesco £2.35 an hour. Work out your own premium and what is left after tax.', category: 'pay', icon: 'Banknote', keywords: ['night shift', 'night premium', 'unsocial hours', 'shift pay'], priority: 2 , metaTitle: 'Night Shift Allowance UK 2026/27: Rates and Calculator' },
  {
    slug: 'benefits-in-kind-calculator',
    title: 'Benefits in Kind (P11D) Calculator',
    description: 'P11D tax for 2026/27 on health insurance, gym membership, accommodation, a company car or van, fuel and cheap loans, at your own rate, with Scotland and the £100k taper.',
    category: 'pay',
    icon: 'Banknote',
    keywords: ['benefits in kind', 'benefit in kind tax calculator', 'P11D', 'BiK tax', 'company benefits', 'perks tax', 'beneficial loan', 'van benefit', 'private medical insurance tax', 'health insurance benefit in kind', 'gym membership benefit in kind', 'accommodation benefit in kind', 'Class 1A'],
    priority: 2,
    metaTitle: 'Benefit in Kind Calculator UK: Health Insurance, Gym, P11D',
    related: ['company-car-tax-calculator', 'sixty-percent-tax-trap-calculator', 'ev-salary-sacrifice-calculator', 'employer-ni-calculator', 'take-home-pay-calculator'],
    financialYear: '2026-27',
  },
  // INVESTMENT
  { slug: 'regular-savings-calculator', title: 'Regular Saver Calculator', description: 'Work out the interest on a regular saver account from your monthly deposit and the AER, and see why it comes to about half the headline rate on what you pay in.', category: 'investment', icon: 'TrendingUp', keywords: ['regular saver calculator', 'regular savings calculator', 'regular saver interest', 'monthly savings', 'AER'], priority: 2 , metaTitle: 'Regular Saver Calculator UK: Interest on Monthly Deposits' },
  // PAY
  { slug: 'business-mileage-calculator', title: 'Business Mileage Calculator', description: 'Compare your employer\'s mileage rate with HMRC\'s 55p/25p tax-free ceiling. See the tax relief on any gap and what your driving costs.', category: 'pay', icon: 'Banknote', keywords: ['business mileage', 'HMRC mileage', 'mileage allowance relief', '55p rate', 'fuel vs allowance'], priority: 2 , metaTitle: 'Business Mileage Calculator UK (HMRC 55p/25p)' },
  // INVESTMENT
  { slug: 'wealth-growth-calculator', noindex: true, title: 'Wealth Growth Projector', description: 'Project wealth growth over time with annual savings and compound returns. See milestones (£100K, £1M).', category: 'investment', icon: 'TrendingUp', keywords: ['wealth growth', 'wealth projector', 'net worth', 'millionaire calculator'], priority: 2 , metaTitle: 'Wealth Growth Calculator UK' },
  { slug: 'cgt-on-shares-calculator', title: 'CGT on Shares Calculator', description: 'Work out capital gains tax on a share sale for 2026/27: the £3,000 exempt amount, 18% and 24% rates, losses, other gains and the reporting deadlines.', category: 'investment', icon: 'TrendingUp', keywords: ['CGT shares', 'share tax', 'stock tax', 'investment tax', 'capital gains shares'], priority: 1 , metaTitle: 'CGT on Shares Calculator UK 2026/27' },
  { slug: 'dividend-income-calculator', title: 'Dividend Income Calculator', description: 'Calculate annual dividend income, estimate 2026/27 dividend tax on top of your other income, and project growth with or without DRIP.', category: 'investment', icon: 'TrendingUp', keywords: ['dividend income', 'dividend yield', 'DRIP', 'passive income', 'dividend investing'], priority: 2 , metaTitle: 'Dividend Income Calculator UK 2026/27' },
  // TAX
  { slug: 'non-dom-tax-calculator', title: 'Non-Dom Tax Calculator (FIG Regime)', description: 'Compare UK tax with and without a claim under the 4-year foreign income and gains (FIG) regime for new UK residents.', category: 'tax', icon: 'Receipt', keywords: ['non-dom', 'FIG', 'foreign income', 'non-domiciled', 'remittance basis'], priority: 2, metaTitle: 'UK Non-Dom Tax Calculator 2026/27 (New Rules)' },
  // BUSINESS
  { slug: 'annual-investment-allowance-calculator', title: 'Annual Investment Allowance Calculator', description: 'Calculate AIA tax relief on plant & machinery spending. 100% deduction on first £1M.', category: 'business', icon: 'Briefcase', keywords: ['AIA', 'annual investment allowance', 'plant machinery', 'capital spending'], priority: 2 , metaTitle: 'Annual Investment Allowance Calculator UK (£1m)' },
  // MORTGAGE
  { slug: 'mortgage-interest-rate-calculator', title: 'Mortgage Interest Rate Comparison', description: 'See the monthly payment and total interest on your mortgage at nine rates from 3% to 7%, to check what a quoted rate or a 0.5% difference really costs.', category: 'mortgage', icon: 'Home', keywords: ['mortgage rate', 'interest rate comparison', 'rate change', 'mortgage payment'], priority: 2 , metaTitle: 'Mortgage Interest Rate Calculator UK' },
  { slug: 'first-home-buyer-calculator', title: 'First-Time Buyer Cost Calculator', description: 'Calculate everything a first-time buyer needs: deposit, stamp duty, solicitor, survey, mortgage fees and monthly payments.', category: 'mortgage', icon: 'Home', keywords: ['first home', 'buying costs', 'first time buyer', 'total cost of buying'], priority: 1 , metaTitle: 'UK First-Time Buyer Calculator — Full Cost' },
  // PENSION
  { slug: 'sipp-calculator', title: 'SIPP Calculator — Self-Invested Pension', description: 'Project a SIPP pot with 20% tax relief added, higher-rate relief at UK or Scottish rates, employer contributions and growth, plus the tax-free lump sum at retirement.', category: 'pension', icon: 'PiggyBank', keywords: ['SIPP', 'self invested pension', 'personal pension', 'pension pot'], priority: 2, metaTitle: 'SIPP Calculator UK 2026/27 — Self-Invested Pension Pot' },
  // BENEFITS
  { slug: 'tax-credits-calculator', title: 'Tax Credits Calculator (Legacy)', description: 'Tax credits ended in April 2025. See what to claim now, how old overpayments are collected and disputed, and check an old 2024/25 award.', category: 'benefits', icon: 'Shield', keywords: ['tax credits', 'working tax credit', 'child tax credit', 'WTC', 'CTC'], priority: 2, metaTitle: 'Tax Credits Calculator: Ended, Old Awards and Debts' },
  // INVESTMENT
  { slug: 'stocks-shares-isa-calculator', title: 'Stocks & Shares ISA Calculator', description: 'See what a stocks and shares ISA could be worth after charges, the average ISA return over the last 10 years, and the tax you save.', category: 'investment', icon: 'TrendingUp', keywords: ['stocks and shares ISA', 'S&S ISA', 'equity ISA', 'investment ISA'], priority: 1 , metaTitle: 'Stocks and Shares ISA Calculator: Returns After Charges' },
  // ENERGY
  { slug: 'epc-rating-comparison-calculator', title: 'EPC Band Comparison Calculator', description: 'Compare typical gas and electricity bills for EPC bands A to G, from official meter data at the price cap, with the payback on what an upgrade costs.', category: 'energy', icon: 'Zap', keywords: ['EPC comparison', 'EPC upgrade', 'energy cost', 'EPC band'], priority: 2 , metaTitle: 'EPC Rating Comparison Calculator UK' },
  // INVESTMENT
  { slug: 'help-to-save-calculator', title: 'Help to Save Calculator', description: 'Calculate Help to Save bonuses: 50% of the highest balance, up to £50 a month for 4 years and £1,200 in total, for Universal Credit claimants in work.', category: 'investment', icon: 'TrendingUp', keywords: ['help to save', 'government bonus', '50% bonus', 'low income savings'], priority: 2 , metaTitle: 'Help to Save Calculator UK — 50% Bonus' },
  { slug: 'ns-i-savings-calculator', title: 'NS&I Savings Calculator', description: 'Choose an NS&I account or enter any rate: monthly income from Income Bonds, growth over time, AER and interest after tax.', category: 'investment', icon: 'TrendingUp', keywords: ['NS&I', 'income bonds', 'savings interest', 'compounding', 'AER', 'interest rate'], priority: 2 , metaTitle: 'NS&I Calculator: Income Bonds, Savings Bonds, Rates' },
  // HEALTH
  { slug: 'bmi-children-calculator', title: 'BMI Calculator for Children', description: "Work out your child's BMI centile from age in months, sex, height and weight, using the UK growth reference behind NHS charts, for ages 2 to 17.", category: 'health', icon: 'Heart', keywords: ['child BMI', 'children BMI', 'child weight', 'paediatric BMI'], priority: 2 , metaTitle: 'Children\'s BMI Calculator UK — Centile' },
  // MORTGAGE
  { slug: 'offset-mortgage-calculator', title: 'Offset Mortgage Calculator', description: 'Compare an offset mortgage with an ordinary one plus a savings account. See the interest saved, the term reduction and how much in savings you need.', category: 'mortgage', icon: 'Home', keywords: ['offset mortgage', 'savings offset', 'interest saving', 'offset account'], priority: 2 , metaTitle: 'Offset Mortgage Calculator UK' },
  { slug: 'ground-rent-calculator', title: 'Ground Rent Calculator', description: 'Check an RPI ground rent increase against the ONS index, or project the rent over the whole lease with doubling, RPI or fixed percentage clauses.', category: 'mortgage', icon: 'Home', keywords: ['ground rent', 'ground rent increase', 'RPI ground rent', 'rent review', 'leasehold', 'rent escalation', 'onerous ground rent'], priority: 2 , metaTitle: 'Ground Rent Calculator: RPI Increase & Doubling Clauses' },
  { slug: 'service-charge-calculator', title: 'Service Charge Calculator', description: 'Estimate your leasehold service charge from building costs. Includes insurance, maintenance and reserve fund.', category: 'mortgage', icon: 'Home', keywords: ['service charge', 'leasehold costs', 'management fee', 'building insurance'], priority: 2 , metaTitle: 'Service Charge Calculator UK' },
  // PENSION
  { slug: 'pension-consolidation-calculator', title: 'Pension Consolidation Calculator', description: 'Compare keeping multiple pension pots vs consolidating into one. See fee savings over time.', category: 'pension', icon: 'PiggyBank', keywords: ['pension consolidation', 'combine pensions', 'pension fees', 'pension transfer'], priority: 2 , metaTitle: 'Pension Consolidation Calculator UK' },
  { slug: 'employer-pension-contribution-calculator', title: 'Workplace Pension Contribution Calculator', description: 'Work out workplace pension contributions a month: your share, your employer\'s share, tax relief and the cost to your take-home pay in 2026/27.', category: 'pension', icon: 'PiggyBank', keywords: ['workplace pension', 'employer pension', 'auto enrolment', 'qualifying earnings', 'pensionable earnings', 'pension contribution'], priority: 2 , metaTitle: 'Workplace Pension Contribution Calculator UK 2026/27' },
  // MORTGAGE
  { slug: 'right-to-buy-calculator', title: 'Right to Buy Calculator', description: 'Work out your Right to Buy discount and price on a council home in England: how the home is valued, the regional cash caps, and the repayment if you sell within 5 years.', category: 'mortgage', icon: 'Home', keywords: ['right to buy', 'council house', 'council house value', 'RTB', 'housing discount'], priority: 2 , metaTitle: 'Right to Buy Calculator: Council House Value and Discount' },
  { slug: 'staircasing-calculator', title: 'Shared Ownership Staircasing Calculator', description: 'Calculate the cost of buying a bigger share of your shared ownership home and new rent.', category: 'mortgage', icon: 'Home', keywords: ['staircasing', 'shared ownership', 'buy more share', 'increase share'], priority: 2 , metaTitle: 'Shared Ownership Staircasing Calculator' },
  // PENSION
  { slug: 'pension-lump-sum-calculator', title: 'Pension Lump Sum Calculator (PCLS)', description: 'Compare taking 0-100% as lump sum. See tax-free portion, tax on excess and remaining pot for drawdown.', category: 'pension', icon: 'PiggyBank', keywords: ['pension lump sum', 'PCLS', 'tax free cash', '25% pension', 'pension withdrawal'], priority: 2 , metaTitle: 'Pension Lump Sum Calculator UK 2026/27 (25% Tax-Free)' },
  // FARMING
  { slug: 'elm-payment-calculator', title: 'ELM Payment Calculator', description: 'Calculate Sustainable Farming Incentive (SFI26) payments for common environmental actions. England, 2026 rates; £100,000 agreement cap.', category: 'farming', icon: 'Wheat', keywords: ['ELM', 'SFI', 'environmental land management', 'farming payments', 'BPS'], priority: 1 , metaTitle: 'ELM Payment Calculator 2026: SFI26 Rates, England' },
  { slug: 'farm-tenancy-calculator', title: 'Farm Tenancy Rent Review Calculator', description: 'Compare your farm rent per hectare with Defra 2024/25 averages for England by tenancy, farm type and region, and see rent as a share of crop revenue.', category: 'farming', icon: 'Wheat', keywords: ['farm tenancy', 'rent review', 'agricultural rent', 'farm rent'], priority: 2 , metaTitle: 'Farm Tenancy Calculator: Rent per Acre and Hectare', related: ['land-rent-per-acre-calculator', 'farm-inheritance-tax-calculator', 'farm-operating-cost-calculator'] },
  {
    slug: 'land-rent-per-acre-calculator',
    title: 'Land Rent per Acre Calculator',
    description: LAND_RENT_META_DESCRIPTION,
    category: 'farming',
    icon: 'Wheat',
    keywords: ['agricultural land rent per acre', 'farm land rent per acre', 'grazing land rent per acre', 'rent per hectare', 'farmland rental rates', 'pasture rent', 'acres to hectares'],
    metaTitle: 'Farm Land Rent per Acre Calculator: Defra Averages 2024/25',
    priority: 2,
    isNew: true,
    related: ['farm-tenancy-calculator', 'farm-operating-cost-calculator', 'farm-inheritance-tax-calculator', 'stock-unit-calculator'],
  },
  {
    slug: 'farm-inheritance-tax-calculator',
    title: 'Farm Inheritance Tax Calculator (APR & BPR)',
    description: 'Inheritance tax on a farm or family business: 100% relief on the first £2.5m (£5m with a late spouse\'s allowance), 50% above, 10 yearly instalments.',
    category: 'farming',
    icon: 'Wheat',
    keywords: ['farm inheritance tax', 'agricultural property relief', 'business property relief', 'APR', 'BPR', '£2.5 million allowance', 'family farm tax', 'inheritance tax instalments', 'AIM shares inheritance tax'],
    metaTitle: 'Farm Inheritance Tax Calculator: £2.5m APR & BPR Allowance',
    priority: 1,
    financialYear: '2026-27',
    isNew: true,
    related: ['inheritance-tax-calculator', 'farm-tenancy-calculator', 'land-rent-per-acre-calculator', 'inheritance-tax-pension-calculator'],
  },
  // EDUCATION
  // PAY
  { slug: 'ev-salary-sacrifice-calculator', title: 'EV Salary Sacrifice Calculator', description: 'Calculate savings from EV salary sacrifice. See tax/NI savings, BiK at 4% and effective monthly cost.', category: 'pay', icon: 'Banknote', keywords: ['EV salary sacrifice', 'electric car scheme', 'BiK EV', 'salary sacrifice car'], priority: 1, metaTitle: 'EV Salary Sacrifice Calculator UK 2026/27 — 4% BiK Rate' },
  // AUTO
  { slug: 'ulez-calculator', title: 'ULEZ Compliance Checker', description: 'Check ULEZ compliance and annual ULEZ and Congestion Charge costs: £12.50 a day for pre-Euro 4 petrol and pre-Euro 6 diesel cars, £180 penalty.', category: 'auto', icon: 'Car', keywords: ['ULEZ', 'ultra low emission', 'London', 'congestion charge', 'euro standard'], priority: 1, metaTitle: 'ULEZ Calculator UK — Charge & Compliance by Euro Standard' },
  { slug: 'car-import-duty-calculator', title: 'Car Import Duty Calculator', description: 'Import duty, VAT, vehicle tax and approval fees on a car brought into the UK. Duty is 10%, or 0% on cars made in the EU, Japan and others with proof.', category: 'auto', icon: 'Car', keywords: ['car import', 'import duty', 'vehicle import', 'customs duty', 'import car from Japan', 'car import tax'], priority: 2 , metaTitle: 'Car Import Duty Calculator UK: From Japan, the EU or USA' },
  { slug: 'road-trip-cost-calculator', title: 'Road Trip Cost Calculator', description: "Cost of a UK road trip by petrol, diesel or electric car, with parking and tolls, split per person. Lists city, tunnel and low emission charges.", category: 'auto', icon: 'Car', keywords: ['road trip', 'journey cost', 'fuel cost trip', 'travel cost'], priority: 2 , metaTitle: 'Road Trip Cost Calculator UK' },
  // TAX
  { slug: 'making-tax-digital-calculator', title: 'Making Tax Digital Readiness Calculator', description: 'Check when MTD for Income Tax applies to you, from each tax year\'s income. See your start date, quarterly updates and what you must do.', category: 'tax', icon: 'Receipt', keywords: ['MTD', 'making tax digital', 'digital records', 'quarterly returns'], priority: 1, metaTitle: 'Making Tax Digital Calculator UK' },
  { slug: 'tax-bracket-visualizer', title: 'Tax Bracket Visualizer', description: 'See your income split across the UK or Scottish tax bands with a visual bar. Highlights the 60% tax trap at £100-125K.', category: 'tax', icon: 'Receipt', keywords: ['tax brackets', 'tax bands', 'marginal rate', '60% trap', 'effective rate'], priority: 1 , metaTitle: 'UK Tax Bracket Visualizer 2026/27 — All Bands' },
  // BUSINESS
  { slug: 'business-mileage-record-calculator', title: 'Business Mileage Log Calculator', description: 'Log business trips with dates, purpose and mileage. Work out your HMRC mileage claim at the rates for each tax year and download the log as a CSV.', category: 'business', icon: 'Briefcase', keywords: ['mileage log', 'mileage record', 'HMRC log', 'business trips'], priority: 2 , metaTitle: 'Business Mileage Record Calculator UK 2026/27' },
  // PENSION (already at 18, but this is a valuable one)
  { slug: 'pension-sharing-divorce-calculator', title: 'Pension Sharing on Divorce Calculator', description: 'Calculate pension division in divorce. Compare sharing orders with different splits.', category: 'pension', icon: 'PiggyBank', keywords: ['pension sharing', 'divorce pension', 'pension split', 'PSO'], priority: 2 , metaTitle: 'Pension Sharing on Divorce Calculator UK' },
  // BENEFITS
  { slug: 'working-hours-benefits-calculator', title: 'Working Hours & Benefits Threshold Calculator', description: 'See what you keep from extra hours on Universal Credit after tax, NI and the 55% taper, and which work-search earnings thresholds your pay meets.', category: 'benefits', icon: 'Shield', keywords: ['working hours', 'benefit threshold', 'UC conditionality', '16 hours'], priority: 2 , metaTitle: 'Working Hours and Benefits Calculator 2026/27: Extra Hours' },
  // TAX
  { slug: 'inheritance-tax-pension-calculator', title: 'Inheritance Tax on Pensions Calculator (2027)', description: 'Compare IHT before and after April 2027 when pensions enter the estate. See extra tax liability.', category: 'tax', icon: 'Receipt', keywords: ['IHT pension', 'pension inheritance tax', 'pension death tax', '2027 pension'], priority: 1, metaTitle: 'IHT on Pension Calculator UK 2027 — New Rules' },
  // BUSINESS
  { slug: 'mtd-readiness-calculator', title: 'MTD Readiness Checklist', description: 'Score your Making Tax Digital readiness across up to 8 checks, from software and sign-up to quarterly deadlines, and see what to fix before the next one.', category: 'business', icon: 'Briefcase', keywords: ['MTD checklist', 'tax digital readiness', 'quarterly reporting', 'MTD preparation'], priority: 2, metaTitle: 'Making Tax Digital Readiness Calculator UK' },
  // AUTO
  { slug: 'congestion-charge-calculator', title: 'London Congestion Charge Calculator', description: 'Work out your annual London Congestion Charge at £18 a day, with the 25% electric-car Auto Pay discount, the 90% residents\' rate and Blue Badge exemption.', category: 'auto', icon: 'Car', keywords: ['congestion charge', 'London driving', 'C-charge', 'central London'], priority: 2 , metaTitle: 'London Congestion Charge Calculator (£18/day)' },
  // EDUCATION
  { slug: 'a-level-grade-calculator', title: 'A-Level Grade Calculator', description: 'Add up UCAS points, check which offers your A-level grades meet, and see what A-level grades students with your GCSE results got in each subject.', category: 'education', icon: 'GraduationCap', keywords: ['A-Level', 'A-Level grades', 'grade profile', 'university offers', 'A-level points', 'predicted grades', 'GCSE to A-level'], related: ['ucas-points-calculator', 'gcse-grade-calculator', 'weighted-grade-calculator', 'degree-classification-calculator'], priority: 1 , metaTitle: 'A-Level Grade Calculator: UCAS Points and GCSE Predictor' },
  // LOANS
  // TAX (trending)
  { slug: 'crypto-carf-calculator', title: 'Crypto Tax CARF Calculator', description: 'Track crypto disposals, calculate CGT and understand CARF automatic reporting from 2026.', category: 'tax', icon: 'Receipt', keywords: ['crypto CARF', 'crypto reporting', 'crypto CGT', 'bitcoin tax'], priority: 2, metaTitle: 'Crypto CARF Calculator UK — OECD Reporting' },
  { slug: 'employer-ni-rise-calculator', title: 'Employer NI Rise Impact Calculator', description: 'Calculate the extra employer NI cost from the April 2025 rate rise (13.8% → 15%, threshold £9,100 → £5,000) for the 2026/27 tax year.', category: 'tax', icon: 'Receipt', keywords: ['employer NI rise', 'NI increase', '15% NI', 'employer cost increase'], priority: 1, metaTitle: 'Employer NI Rise Calculator 2026/27 — 15% Impact' },
  // AUTO (trending)
  { slug: 'pay-per-mile-calculator', title: 'EV Pay-Per-Mile Road Pricing Calculator', description: 'Work out eVED from April 2028, 3p a mile for electric cars and 1.5p for plug-in hybrids, and compare it with fuel duty on a petrol car.', category: 'auto', icon: 'Car', keywords: ['pay per mile', 'road pricing', 'EV tax', 'road user charge'], priority: 2, metaTitle: 'Pay Per Mile Calculator UK' },
  // TAX (trending)
  { slug: 'high-council-tax-calculator', title: 'High-Value Council Tax Surcharge Calculator (2028)', description: 'Estimate the surcharge on homes worth £2m+ (from April 2028) — £2,500 to £7,500 a year on top of Council Tax.', category: 'tax', icon: 'Receipt', keywords: ['high value council tax', 'council tax surcharge', 'mansion tax', '£2 million home', 'HVCTS'], priority: 2, metaTitle: 'High-Value Council Tax Surcharge Calculator 2028' },
  { slug: 'ni-salary-sacrifice-2029-calculator', title: 'NI on Salary Sacrifice Calculator (2029)', description: 'Compare salary sacrifice NI savings now vs from April 2029, when only the first £2,000 stays NI-free. See how much you\'ll lose.', category: 'tax', icon: 'Receipt', keywords: ['NI salary sacrifice', '2029 pension', 'salary sacrifice change', 'pension NI'], priority: 2, metaTitle: 'Salary Sacrifice Pension Calculator: NI Now and from 2029' },
  // BUSINESS
  { slug: 'apprenticeship-levy-calculator', title: 'Apprenticeship Levy Calculator', description: 'Calculate apprenticeship levy at 0.5% of pay bill over £3M. See the monthly levy and the training fund it gives you.', category: 'business', icon: 'Briefcase', keywords: ['apprenticeship levy', 'training levy', 'pay bill', 'digital apprenticeship'], priority: 2 , metaTitle: 'Apprenticeship Levy Calculator UK 2026/27 (0.5%)' },
  // MORTGAGE
  { slug: 'mortgage-early-repayment-calculator', title: 'Mortgage Overpayment & Early Repayment Calculator', description: 'See what overpaying your UK mortgage saves, monthly or as a lump sum, and whether repaying it now beats waiting for the early repayment charge to end.', category: 'mortgage', icon: 'Home', keywords: ['mortgage overpayment', 'overpay mortgage', 'pay off mortgage early', 'early repayment', 'ERC', 'pay off mortgage', 'repayment charge', 'early repayment charge', 'mortgage lump sum'], priority: 2 , metaTitle: 'Mortgage Overpayment Calculator UK — Overpay or Repay Early' },
  // PAY
  { slug: 'shared-parental-pay-calculator', title: 'Shared Parental Pay (ShPP) Quick Calculator', description: 'Shared Parental Pay for 2026/27 at £194.32 a week or 90% of earnings: total pay, weeks left to share and how much salary you would lose.', category: 'pay', icon: 'Banknote', keywords: ['shared parental pay', 'ShPP', 'parental leave pay'], priority: 2 , metaTitle: 'UK Shared Parental Pay Calculator 2026/27' },
  // MORTGAGE
  { slug: 'home-buying-total-cost-calculator', title: 'Home Buying Total Cost Calculator', description: 'Calculate every cost of buying a home — deposit, stamp duty, solicitor, survey, searches, and monthly mortgage.', category: 'mortgage', icon: 'Home', keywords: ['home buying cost', 'buying a house', 'total cost', 'first time buyer costs'], priority: 1 , metaTitle: 'UK Home Buying Total Cost Calculator' },
  // TAX
  { slug: 'council-tax-reduction-calculator', title: 'Council Tax Reduction Calculator', description: 'Estimate your council tax bill after discounts, exemptions and Council Tax Reduction, with the disabled band reduction for England, Scotland and Wales.', category: 'tax', icon: 'Receipt', keywords: ['council tax reduction', 'CT discount', 'single person discount', 'student exemption'], priority: 2 , metaTitle: 'Council Tax Reduction Calculator UK 2026/27' },
  // EDUCATION
  // BENEFITS
  { slug: 'care-cost-calculator', title: 'Care Home Cost Calculator', description: 'Care home fees and the means test in England, Scotland, Wales and Northern Ireland: what you pay, what the council pays and the cost over 5 years.', category: 'benefits', icon: 'Shield', keywords: ['care home', 'care costs', 'means test', 'residential care', 'elderly care'], priority: 2 , metaTitle: 'Care Home Cost Calculator 2026/27: What You Would Pay' },
  // PAY
  { slug: 'minimum-wage-calculator', title: 'UK Minimum Wage Calculator', description: "Are you being paid the legal minimum? Check your hourly, weekly and annual pay against UK National Living Wage (£12.71/hr) and NMW rates by age for 2026/27.", category: 'pay', icon: 'Banknote', keywords: ['minimum wage', 'NMW', 'NLW', 'living wage', 'hourly rate'], priority: 1, metaTitle: "Minimum Wage Calculator 2026/27" },
  { slug: 'minimum-wage-2027-calculator', title: 'Minimum Wage April 2027 Calculator (NLW £13.21)', description: 'Pay from 1 April 2027 at the confirmed rates: NLW £13.21, £11.27 at 18 to 20, £8.31 at 16 to 17 and for apprentices, with take-home and employer cost.', category: 'pay', icon: 'Banknote', keywords: ['minimum wage 2027', 'national living wage april 2027', 'NLW 2027', 'minimum wage increase', 'low pay commission'], priority: 2, metaTitle: 'Minimum Wage April 2027 Calculator: NLW £13.21 Confirmed' },
  // MORTGAGE
  { slug: 'first-homes-scheme-calculator', title: 'First Homes & Your First Home Calculator', description: 'Work out a First Homes price (30-50% off), or the deposit, equity loan and monthly cost under Your First Home, with income limits and price caps.', category: 'mortgage', icon: 'Home', keywords: ['first homes', 'your first home', 'help to buy', 'first homes scheme', 'discounted home', 'affordable housing'], priority: 2 , metaTitle: 'Your First Home and First Homes Scheme Calculator' },
  { slug: 'shared-ownership-affordability-calculator', title: 'Shared Ownership Mortgage Affordability', description: 'Check if you can afford shared ownership: mortgage, rent and service charge against take-home pay, the income limit and the largest share that passes.', category: 'mortgage', icon: 'Home', keywords: ['shared ownership affordability', 'can I afford', 'shared ownership mortgage'], priority: 2 , metaTitle: 'Shared Ownership Affordability Calculator UK' },
  // BUSINESS
  { slug: 'invoice-profit-calculator', title: 'Invoice & Job Profit Calculator', description: 'Profit, margin and markup on a job from materials, labour and overheads, with VAT at 20%, 5% or 0% or the reverse charge, and the invoice total.', category: 'business', icon: 'Briefcase', keywords: ['invoice', 'job profit', 'margin', 'markup', 'quote'], priority: 2 , metaTitle: 'Invoice Profit Calculator UK' },
  { slug: 'employee-vs-contractor-calculator', title: 'Contractor vs Permanent Salary Calculator', description: 'Compare a contractor day rate with a permanent salary on take-home pay, find the break-even day rate, and see what the same client budget pays each way.', category: 'business', icon: 'Briefcase', keywords: ['contractor vs perm', 'contractor vs permanent', 'day rate vs salary', 'employee vs contractor', 'perm vs contract', 'PAYE vs Ltd', 'employment status', 'contract premium', 'freelance vs employed'], priority: 2 , metaTitle: 'Contractor vs Permanent Calculator: Day Rate vs Salary' },
  // ENERGY
  { slug: 'standing-charge-savings-calculator', title: 'Standing Charge Savings Calculator', description: 'See what UK standing charges cost you a year and whether a lower standing charge tariff, with higher unit rates, would save money at your usage.', category: 'energy', icon: 'Zap', keywords: ['standing charge', 'zero standing', 'fixed charge', 'energy standing'], priority: 2 , metaTitle: 'Standing Charge Savings Calculator UK' },
  { slug: 'gas-cost-calculator', title: 'Gas Cost Calculator', description: 'Work out a yearly and monthly gas bill from your kWh, unit rate and daily standing charge, starting from the current Ofgem price cap rates.', category: 'energy', icon: 'Zap', keywords: ['gas cost', 'gas bill', 'gas calculator', 'gas usage'], priority: 2 , metaTitle: 'Gas Cost Calculator UK' },
  // MATH
  { slug: 'exponent-calculator', title: 'Exponent / Power Calculator', description: 'Work out any number to any power, including negative and fractional powers, with a list of common powers. 2^10 is 1,024 and 1.05^30 is 4.32.', category: 'math', icon: 'Calculator', keywords: ['exponent', 'power', 'raised to', 'indices', 'powers'], priority: 2 , metaTitle: 'Exponent Calculator: Powers, Roots and Negative Powers' },
  { slug: 'logarithm-calculator', title: 'Logarithm Calculator', description: 'Calculate log₁₀, ln, log₂ and custom base logarithms. Includes antilog and log rules.', category: 'math', icon: 'Calculator', keywords: ['logarithm', 'log', 'natural log', 'ln', 'log base'], priority: 2 , metaTitle: 'Logarithm Calculator — Free Online' },
  // BUSINESS
  // EDUCATION
  { slug: 'postgraduate-loan-cost-calculator', title: 'Postgraduate Loan Total Cost Calculator', description: 'What will a Master\'s or PhD loan cost in total? Projects repayments of 6% above £21,000 and interest over 30 years as pay grows. England and Wales, 2026/27.', category: 'education', icon: 'GraduationCap', keywords: ['PG loan cost', 'postgrad total', 'masters loan cost', 'PhD loan'], priority: 2 , metaTitle: 'Postgraduate Loan Total Cost Calculator: Master\'s and PhD' },
  // TOOLS
  { slug: 'time-duration-calculator', title: 'Time Duration Calculator', description: 'Work out the hours and minutes between two times, with decimal hours for timesheets, or add hours to a start time to see when you finish.', category: 'tools', icon: 'Wrench', keywords: ['time duration', 'hours between', 'time calculator', 'timesheet'], priority: 2 , metaTitle: 'Time Duration Calculator — Hours & Minutes' },
  { slug: 'split-bill-calculator', title: 'Split Bill Calculator', description: 'Split a restaurant bill equally or by who shared each item, add a tip or service charge, and get shares that add up to the penny.', category: 'tools', icon: 'Wrench', keywords: ['split bill', 'bill splitter', 'share cost', 'divide bill'], priority: 2 , metaTitle: 'Split Bill Calculator with Tip and Unequal Shares' },
  { slug: 'speed-distance-time-calculator', title: 'Speed, Distance & Time Calculator', description: 'Turn miles or km into minutes and hours: see how long any distance takes at common speeds and at real average speeds in England. Also finds speed or distance.', category: 'tools', icon: 'Wrench', keywords: ['speed distance time', 'SDT', 'how long', 'how far', 'how fast'], priority: 2 , metaTitle: 'Speed Distance Time Calculator: Miles to Minutes, mph' },
  // BUSINESS
  { slug: 'profit-and-loss-calculator', title: 'Profit & Loss Calculator', description: 'Build a simple profit and loss statement from revenue, cost of sales, overheads and interest, with gross, operating and net margins and Corporation Tax.', category: 'business', icon: 'Briefcase', keywords: ['profit and loss', 'P&L', 'income statement', 'business profit'], priority: 1 , metaTitle: 'Profit and Loss Calculator UK' },
  { slug: 'freelance-quote-calculator', title: 'Freelance Quote Calculator', description: 'Build a freelance quote from your hourly rate, hours and materials, add a profit margin and VAT, and see the hourly rate you really earn.', category: 'business', icon: 'Briefcase', keywords: ['freelance quote', 'job quote', 'estimate', 'pricing'], priority: 2 , metaTitle: 'Freelance Quote Calculator UK' },
  // ADDED JULY 2026
  { slug: 'winter-fuel-payment-calculator', title: 'Winter Fuel Payment Calculator', description: 'Check if you get the 2026/27 Winter Fuel Payment, how much — and whether HMRC claws it back over the £35,000 income limit.', category: 'benefits', icon: 'Shield', keywords: ['winter fuel payment', 'winter fuel allowance', '£35000 threshold', 'pensioner payment', 'WFP opt out', 'pension age winter heating'], priority: 1, financialYear: '2026-27', isNew: true, metaTitle: 'Winter Fuel Payment Calculator 2026/27 — £35k Income Test' },
  { slug: 'pro-rata-salary-calculator', title: 'Pro-Rata Salary Calculator', description: 'Work out part-time or term-time-only pay from a full-time salary, with statutory holiday, the hourly rate and a check against the 2026/27 minimum wage.', category: 'pay', icon: 'Banknote', keywords: ['pro rata', 'pro rata salary', 'part time salary', 'term time only', 'TTO pay', 'FTE salary', 'reduced hours'], priority: 1, isNew: true, metaTitle: 'Pro-Rata Salary Calculator UK — Part-Time and Term-Time Pay' },
  { slug: 'pension-emergency-tax-calculator', title: 'Pension Emergency Tax Calculator', description: 'See how much emergency Month-1 tax is withheld from your first pension withdrawal, your real tax due — and which form (P55, P53Z, P50Z) gets the refund.', category: 'pension', icon: 'PiggyBank', keywords: ['emergency tax pension', 'pension withdrawal tax', 'month 1 tax code', 'P55', 'P53Z', 'P50Z', 'pension lump sum tax refund'], priority: 1, financialYear: '2026-27', isNew: true, metaTitle: 'Pension Emergency Tax Calculator 2026/27 — Month-1 Refund' },
  { slug: 'tax-refund-calculator', title: 'Tax Refund Calculator', description: 'Estimate your PAYE tax refund if you stopped working mid-year — plus a checklist of rebates people commonly miss.', category: 'tax', icon: 'Receipt', keywords: ['tax refund', 'tax rebate', 'PAYE refund', 'P800', 'P50', 'overpaid tax', 'am I owed tax back'], priority: 1, financialYear: '2026-27', isNew: true, metaTitle: 'UK Tax Refund Calculator 2026/27 — Am I Owed a Rebate?' },
  { slug: 'tax-year-comparison-calculator', title: 'Tax Year Comparison Calculator', description: 'Compare your take-home pay in 2025/26 vs 2026/27 side by side — income tax, NI, student loan and dividend changes.', category: 'tax', icon: 'Receipt', keywords: ['tax year comparison', '2025/26 vs 2026/27', 'april 2026 changes', 'fiscal drag', 'new tax year'], priority: 1, financialYear: '2026-27', isNew: true, metaTitle: 'Tax Year Comparison 2025/26 vs 2026/27 — What Changed in April' },
  { slug: 'nhs-pension-calculator', title: 'NHS Pension Calculator', description: 'Estimate your NHS 2015 Scheme pension: career-average build-up at 1/54, contribution tier and optional lump sum.', category: 'pension', icon: 'PiggyBank', keywords: ['NHS pension', '2015 scheme', 'CARE pension', 'NHS retirement', 'agenda for change pension'], priority: 1, financialYear: '2026-27', isNew: true, metaTitle: 'NHS Pension Calculator 2026/27 — 2015 Scheme Estimate' },
  { slug: 'lgps-pension-calculator', title: 'LGPS Pension Calculator', description: 'Estimate your Local Government Pension Scheme pension: 1/49 career-average build-up, contribution band and 50/50 option.', category: 'pension', icon: 'PiggyBank', keywords: ['LGPS', 'local government pension', 'council pension', '50/50 section', 'CARE pension'], priority: 1, financialYear: '2026-27', isNew: true, metaTitle: 'LGPS Pension Calculator 2026/27: Local Government' },
  { slug: 'adoption-pay-calculator', title: 'Adoption Pay Calculator', description: 'Work out Statutory Adoption Pay: 6 weeks at 90% of earnings then 33 weeks at the statutory rate, over 52 weeks of leave.', category: 'pay', icon: 'Banknote', keywords: ['adoption pay', 'SAP', 'statutory adoption pay', 'adoption leave', 'adoption pay rate', 'adoption allowance', 'paid to adopt'], priority: 2, financialYear: '2026-27', isNew: true, metaTitle: 'Statutory Adoption Pay Calculator 2026/27' },
]

export function getCalculatorBySlug(slug: string): CalculatorMeta | undefined {
  return CALCULATORS.find((c) => c.slug === slug)
}

export function getCalculatorsByCategory(categoryId: string): CalculatorMeta[] {
  return CALCULATORS.filter((c) => c.category === categoryId).sort((a, b) => a.priority - b.priority)
}

// Words that carry no topical signal when comparing calculators.
const RELATED_STOP = new Set(['calculator', 'calculators', 'converter', 'uk', 'and', 'the', 'for', 'with', 'your', 'how', 'much', 'vs', 'from', 'free', 'online', 'estimate', 'cost', 'costs'])
const relatedTokenCache = new Map<string, Set<string>>()

function relatedTokens(c: CalculatorMeta): Set<string> {
  let t = relatedTokenCache.get(c.slug)
  if (!t) {
    t = new Set(
      [c.title, ...c.keywords]
        .join(' ')
        .toLowerCase()
        .replace(/[^a-z0-9£ ]+/g, ' ')
        .split(/\s+/)
        .filter((w) => w.length > 2 && !RELATED_STOP.has(w)),
    )
    relatedTokenCache.set(c.slug, t)
  }
  return t
}

/** How close two calculators are in topic: 3 for the same category, 2 for each shared title or keyword word. */
function relatedScore(a: CalculatorMeta, b: CalculatorMeta): number {
  const mine = relatedTokens(a)
  let score = a.category === b.category ? 3 : 0
  for (const w of relatedTokens(b)) if (mine.has(w)) score += 2
  return score
}

/**
 * Related calculators across the whole site, not only the same category.
 * Explicit `related` slugs come first; the rest are scored by shared title and
 * keyword words (2 points each) plus a same-category bonus (3), so a leasehold
 * page in "mortgage" still reaches ground rent in "legal". Before October 2026
 * this returned the top six of the same category by priority only, which gave
 * every page the same six neighbours and ~1.15 pages per session.
 */
export function getRelatedCalculators(slug: string, limit = 6): CalculatorMeta[] {
  const calc = getCalculatorBySlug(slug)
  if (!calc) return []
  const explicit = (calc.related ?? [])
    .map((s) => getCalculatorBySlug(s))
    .filter((c): c is CalculatorMeta => Boolean(c) && c!.slug !== slug)
  const taken = new Set(explicit.map((c) => c.slug))
  // An indexable page spends its related slots on other indexable pages; noindex
  // tools still link to each other and are still reachable from their category.
  const scored = CALCULATORS
    .filter((c) => c.slug !== slug && !taken.has(c.slug) && (calc.noindex || !c.noindex))
    .map((c) => ({ c, score: relatedScore(calc, c) }))
    .filter((s) => s.score > 0)
    .sort((a, b) => b.score - a.score || a.c.priority - b.c.priority || a.c.title.localeCompare(b.c.title))
    .map((s) => s.c)
  return [...explicit, ...scored].slice(0, limit)
}
