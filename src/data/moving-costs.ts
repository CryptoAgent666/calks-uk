/**
 * The cost of buying, selling and moving home, used by the moving cost calculator and by the
 * tables on its page, so the prose can never disagree with the widget.
 *
 * Property tax (rates on 25 December 2026):
 *  - SDLT, England and Northern Ireland: gov.uk/stamp-duty-land-tax. No rate change in the
 *    Budget of 28 October 2026.
 *  - LBTT, Scotland: revenue.scot. Rates, bands and the 8% ADS kept for 2027/28 in the Scottish
 *    Budget of 3 December 2026.
 *  - LTT, Wales: gov.wales. Rates kept for 2027/28 in the draft Welsh Budget of November 2026.
 * Registration fees:
 *  - HM Land Registry Scale 1, portal, whole title (England and Wales, from 9 December 2024).
 *  - Registers of Scotland (Fees) Order 2014, Schedule 1, as amended by SSI 2021/139.
 *  - Land Registry (Fees) Order (Northern Ireland) 2014, Schedule 1, paper column
 *    (electronic lodgement is cheaper). SR 2026/224 replaces the scale on 28 June 2028.
 * The other lines are estimates a reader can overwrite with a quote.
 */

export type Nation = 'england' | 'wales' | 'scotland' | 'ni'
export type BuyerOptions = { ftb: boolean; additional: boolean; nonResident: boolean }
export type CostKey = 'conveyancing' | 'searches' | 'survey' | 'mortgageFee' | 'saleConveyancing' | 'saleReport' | 'saleSearches' | 'removals' | 'redirection' | 'other'
type Band = { from: number; to: number; rate: number }

export const NATION_LABEL: Record<Nation, string> = { england: 'England', wales: 'Wales', scotland: 'Scotland', ni: 'Northern Ireland' }
export const TAX_NAME: Record<Nation, string> = { england: 'Stamp Duty (SDLT)', wales: 'Land Transaction Tax (LTT)', scotland: 'LBTT', ni: 'Stamp Duty (SDLT)' }

const SDLT: Band[] = [
  { from: 0, to: 125_000, rate: 0 },
  { from: 125_000, to: 250_000, rate: 0.02 },
  { from: 250_000, to: 925_000, rate: 0.05 },
  { from: 925_000, to: 1_500_000, rate: 0.10 },
  { from: 1_500_000, to: Infinity, rate: 0.12 },
]
const SDLT_FTB: Band[] = [
  { from: 0, to: 300_000, rate: 0 },
  { from: 300_000, to: 500_000, rate: 0.05 },
]
export const SDLT_FTB_MAX_PRICE = 500_000
const LBTT: Band[] = [
  { from: 0, to: 145_000, rate: 0 },
  { from: 145_000, to: 250_000, rate: 0.02 },
  { from: 250_000, to: 325_000, rate: 0.05 },
  { from: 325_000, to: 750_000, rate: 0.10 },
  { from: 750_000, to: Infinity, rate: 0.12 },
]
// First-time buyers in Scotland: the nil rate band ends at £175,000, with no price limit
const LBTT_FTB: Band[] = [{ from: 0, to: 175_000, rate: 0 }, { from: 175_000, to: 250_000, rate: 0.02 }, ...LBTT.slice(2)]
const LTT: Band[] = [
  { from: 0, to: 225_000, rate: 0 },
  { from: 225_000, to: 400_000, rate: 0.06 },
  { from: 400_000, to: 750_000, rate: 0.075 },
  { from: 750_000, to: 1_500_000, rate: 0.10 },
  { from: 1_500_000, to: Infinity, rate: 0.12 },
]
// Wales has a separate table for additional homes, charged from the first pound
const LTT_HIGHER: Band[] = [
  { from: 0, to: 180_000, rate: 0.05 },
  { from: 180_000, to: 250_000, rate: 0.085 },
  { from: 250_000, to: 400_000, rate: 0.10 },
  { from: 400_000, to: 750_000, rate: 0.125 },
  { from: 750_000, to: 1_500_000, rate: 0.15 },
  { from: 1_500_000, to: Infinity, rate: 0.17 },
]
const SDLT_ADDITIONAL = 0.05 // since 31 October 2024
const SDLT_NON_RESIDENT = 0.02 // since 1 April 2021
const LBTT_ADS = 0.08 // since 5 December 2024
export const ADDITIONAL_MIN_PRICE = 40_000 // no surcharge or higher rates below £40,000 in any nation

function bandTax(price: number, bands: Band[]) {
  let tax = 0
  for (const band of bands) {
    if (price <= band.from) break
    tax += (Math.min(price, band.to) - band.from) * band.rate
  }
  return tax
}

export function propertyTax(nation: Nation, price: number, buyer: BuyerOptions) {
  if (price <= 0) return 0
  const additional = buyer.additional && price >= ADDITIONAL_MIN_PRICE
  const ftb = buyer.ftb && !buyer.additional // relief is never available with an additional home
  if (nation === 'scotland') return bandTax(price, ftb ? LBTT_FTB : LBTT) + (additional ? price * LBTT_ADS : 0)
  if (nation === 'wales') return bandTax(price, additional ? LTT_HIGHER : LTT) // no first-time buyer relief
  let tax = bandTax(price, ftb && price <= SDLT_FTB_MAX_PRICE ? SDLT_FTB : SDLT)
  if (additional) tax += price * SDLT_ADDITIONAL
  if (buyer.nonResident && price >= ADDITIONAL_MIN_PRICE) tax += price * SDLT_NON_RESIDENT
  return tax
}

type Fee = { upTo: number; fee: number }
const HMLR: Fee[] = [
  { upTo: 80_000, fee: 20 }, { upTo: 100_000, fee: 40 }, { upTo: 200_000, fee: 100 },
  { upTo: 500_000, fee: 150 }, { upTo: 1_000_000, fee: 295 }, { upTo: Infinity, fee: 500 },
]
const REGISTRATION: Record<Nation, Fee[]> = {
  england: HMLR,
  wales: HMLR,
  scotland: [
    { upTo: 50_000, fee: 80 }, { upTo: 100_000, fee: 140 }, { upTo: 150_000, fee: 260 }, { upTo: 200_000, fee: 400 },
    { upTo: 300_000, fee: 530 }, { upTo: 500_000, fee: 660 }, { upTo: 700_000, fee: 800 }, { upTo: 1_000_000, fee: 930 },
    { upTo: 2_000_000, fee: 1_100 }, { upTo: 3_000_000, fee: 3_300 }, { upTo: 5_000_000, fee: 5_500 }, { upTo: Infinity, fee: 8_250 },
  ],
  ni: [
    { upTo: 20_000, fee: 100 }, { upTo: 80_000, fee: 160 }, { upTo: 100_000, fee: 220 }, { upTo: 150_000, fee: 260 },
    { upTo: 200_000, fee: 370 }, { upTo: 250_000, fee: 425 }, { upTo: Infinity, fee: 535 },
  ],
}

// Registering the lender's mortgage: free in England and Wales when it goes in with the transfer
const MORTGAGE_REGISTRATION: Record<Nation, number> = { england: 0, wales: 0, scotland: 80, ni: 110 }

/** Fee for registering the buyer as owner of a whole, already registered title, and the lender's mortgage. */
export function registrationFee(nation: Nation, price: number, mortgaged: boolean) {
  if (price <= 0) return 0
  return REGISTRATION[nation].find((b) => price <= b.upTo)!.fee + (mortgaged ? MORTGAGE_REGISTRATION[nation] : 0)
}

export const VAT = 0.2
export const DEFAULT_AGENT_PCT = 1 // plus VAT; averages quoted for 2026 run from about 1.1% to 1.4% including VAT
const REDIRECTION_12_MONTHS = 95 // Royal Mail, one person, prices from April 2026
export const SALE_CONVEYANCING = 1_000 // HomeOwners Alliance £929, Compare My Move £1,023, VAT and disbursements included
export const SEARCHES = 300 // HomeOwners Alliance: a package typically costs £250 to £450
// Paid by the seller in Scotland and Northern Ireland. Scotland: £176 (Gillespie Macandrew, January 2026) and £185 (Morgan Law).
// Northern Ireland: council property certificate £100 (April 2026) and regional property certificate £88 (nidirect).
const SALE_SEARCHES = 180
export const LEASEHOLD_EXTRA = 300 // HomeOwners Alliance: around £300 more in legal fees on a leasehold home

/**
 * The buyer's legal fee, VAT included and before searches and registration. One scale for every page that
 * shows it (moving cost, home buying, first-time buyer, solicitor fee). HomeOwners Alliance puts the average
 * buyer's bill at £1,509 with VAT, searches and registration, so this sits a little above the average.
 */
export function buyerLegalFee(price: number) {
  return price < 250_000 ? 1200 : price < 500_000 ? 1500 : 2000
}
/** Removals by number of bedrooms, one to five. HomeOwners Alliance, December 2026, within 25 km: £330, £543, £792, £1,169, £1,590. */
export const REMOVALS = [330, 540, 800, 1_170, 1_590]
export const DEFAULT_BEDROOMS = 3
const EPC = 65 // HomeOwners Alliance and Which?, 2026
const HOME_REPORT = 450 // Scotland: Compare My Move average £433, rounded up; it includes the energy report

/** Typical estimates, each of which can be replaced with a real quote. A price of 0 means that side is not happening. */
export function defaultCosts(nation: Nation, price: number, mortgaged: boolean, salePrice = 0, bedrooms = DEFAULT_BEDROOMS): Record<CostKey, number> {
  const buying = price > 0
  const selling = salePrice > 0
  return {
    conveyancing: buying ? buyerLegalFee(price) : 0,
    // In Scotland and Northern Ireland the seller's solicitor orders the searches and passes them to the buyer's
    searches: !buying || nation === 'scotland' || nation === 'ni' ? 0 : SEARCHES,
    // In Scotland the seller's Home Report already contains a survey. Elsewhere, HomeOwners Alliance (December 2026):
    // Level 2 averages £520 and runs from £400 to £1,000 with the price of the home.
    survey: !buying || nation === 'scotland' ? 0 : price < 250_000 ? 400 : price < 500_000 ? 600 : 1000,
    mortgageFee: buying && mortgaged ? 999 : 0, // HomeOwners Alliance assumes £1,000
    saleConveyancing: selling ? SALE_CONVEYANCING : 0,
    saleReport: !selling ? 0 : nation === 'scotland' ? HOME_REPORT : EPC,
    saleSearches: selling && (nation === 'scotland' || nation === 'ni') ? SALE_SEARCHES : 0,
    removals: REMOVALS[bedrooms - 1],
    redirection: REDIRECTION_12_MONTHS,
    other: 0,
  }
}

export function moveCost(m: { nation: Nation; price: number; buyer: BuyerOptions; mortgaged: boolean; costs: Record<CostKey, number>; salePrice?: number; agentPct?: number }) {
  const tax = propertyTax(m.nation, m.price, m.buyer)
  const registration = registrationFee(m.nation, m.price, m.mortgaged)
  const estateAgent = (m.salePrice ?? 0) * ((m.agentPct ?? 0) / 100) * (1 + VAT)
  const total = Object.values(m.costs).reduce((sum, c) => sum + c, 0) + tax + registration + estateAgent
  return { tax, registration, estateAgent, total }
}

const NO_BUYER: BuyerOptions = { ftb: false, additional: false, nonResident: false }

/** Typical cost of buying (including removals and mail redirection) at the default estimates, with a mortgage. */
export function buyingCost(price: number, nation: Nation = 'england', buyer: Partial<BuyerOptions> = {}) {
  return moveCost({ nation, price, buyer: { ...NO_BUYER, ...buyer }, mortgaged: true, costs: defaultCosts(nation, price, true) })
}

/** What selling adds: the agent's fee, the sale-side solicitor, the EPC or Home Report and, in Scotland and Northern Ireland, the searches. */
export function sellingCost(price: number, nation: Nation = 'england') {
  const c = defaultCosts(nation, 0, false, price)
  const agent = price * (DEFAULT_AGENT_PCT / 100) * (1 + VAT)
  return { agent, solicitor: c.saleConveyancing, report: c.saleReport, total: agent + c.saleConveyancing + c.saleReport + c.saleSearches }
}

const gbp = (n: number) => `£${Math.round(n).toLocaleString('en-GB')}`
export const TABLE_PRICES = [150_000, 200_000, 250_000, 300_000, 400_000, 500_000, 750_000]

/** Buying, selling and both at a range of prices (England). */
export function movingCostTableHtml() {
  const rows = TABLE_PRICES.map((p) => {
    const buy = buyingCost(p)
    const sell = sellingCost(p).total
    return `<tr><td><strong>${gbp(p)}</strong></td><td>${gbp(buy.tax)}</td><td>${gbp(buy.total)}</td><td>${gbp(buyingCost(p, 'england', { ftb: true }).total)}</td><td>${gbp(sell)}</td><td><strong>${gbp(buy.total + sell)}</strong></td></tr>`
  }).join('')
  return `<table><thead><tr><th>Price</th><th>Stamp Duty</th><th>Buying (moving home)</th><th>Buying (first-time buyer)</th><th>Selling</th><th>Selling and buying</th></tr></thead><tbody>${rows}</tbody></table><p class="text-xs text-muted-foreground mt-2">England, one home sold and one bought at the same price, at the calculator's own estimates. Buying includes Stamp Duty, solicitor, searches, survey, Land Registry fee, a £999 mortgage fee, £800 for removals and a year of mail redirection. Selling includes an agent at ${DEFAULT_AGENT_PCT}% plus VAT, the sale-side solicitor and an EPC. The deposit is not included.</p>`
}

/** Published averages, each with what it covers. Update when the sources do. */
export function averageMovingCostHtml() {
  return `<p>There is no official figure. These are the averages published by the main consumer guides, read on 25 December 2026. They differ because they assume different prices and leave out different things.</p><table><thead><tr><th>Who</th><th>What it covers</th><th>Average</th></tr></thead><tbody><tr><td><a href="https://www.which.co.uk/news/article/how-much-does-it-cost-to-move-home-in-2026-a9KxQ2x7T3dh" target="_blank" rel="noopener noreferrer" class="text-primary underline">Which?</a>, Reallymoving data for 2026</td><td>Selling and buying in England at £390,000, no mortgage fee</td><td><strong>£17,413</strong></td></tr><tr><td>Which?, same data</td><td>Selling and buying: Northern Ireland, Wales, Scotland</td><td>£12,225, £11,337, £10,174</td></tr><tr><td>Which?, same data</td><td>Selling and buying in London</td><td>£32,017</td></tr><tr><td>Which?, same data</td><td>First-time buyer: England, Northern Ireland, Wales, Scotland</td><td>£2,293, £2,243, £2,183, £1,581</td></tr><tr><td><a href="https://hoa.org.uk/cost-of-moving-calculator/" target="_blank" rel="noopener noreferrer" class="text-primary underline">HomeOwners Alliance</a></td><td>Selling and buying at £292,000 in England or Northern Ireland, with a £1,000 mortgage fee</td><td>£13,968</td></tr><tr><td><a href="https://www.comparemymove.com/house-removals/cost-of-moving-house-calculator" target="_blank" rel="noopener noreferrer" class="text-primary underline">Compare My Move</a>, December 2026</td><td>Selling and buying at £270,000</td><td>£11,733</td></tr></tbody></table><p>On the calculator's own estimates, selling and buying at £300,000 in England comes to ${gbp(buyingCost(300_000).total + sellingCost(300_000).total)}. Stamp Duty and the estate agent make up most of it, so the price of the two homes matters far more than the removal van.</p>`
}

/** What selling costs at a range of prices, with Scotland's Home Report shown separately. */
export function sellingCostHtml() {
  const rows = TABLE_PRICES.map((p) => {
    const s = sellingCost(p)
    return `<tr><td><strong>${gbp(p)}</strong></td><td>${gbp(s.agent)}</td><td>${gbp(s.solicitor)}</td><td>${gbp(s.report)}</td><td><strong>${gbp(s.total)}</strong></td><td>${gbp(sellingCost(p, 'scotland').total)}</td></tr>`
  }).join('')
  return `<p>A seller pays the estate agent, a solicitor for the sale, and the paperwork the law requires before marketing. In England, Wales and Northern Ireland that is an EPC. In Scotland it is a Home Report, which contains a survey, an energy report and a questionnaire, so it costs more, but your buyer does not need to pay for a survey of their own. In Scotland and Northern Ireland the seller also pays for the property searches, about £180. You pay no Stamp Duty, LBTT or LTT on a sale.</p><table><thead><tr><th>Sale price</th><th>Agent at ${DEFAULT_AGENT_PCT}% + VAT</th><th>Solicitor</th><th>EPC</th><th>Total</th><th>Total in Scotland (Home Report and searches)</th></tr></thead><tbody>${rows}</tbody></table><p>To work out your own, choose "Selling only" in the calculator and enter the agent's fee you have been quoted. Removals and mail redirection come on top. A leasehold flat needs a management pack from the freeholder or managing agent, which the HomeOwners Alliance puts at £300 to £800, and a mortgage deal you leave early can carry an <a href="/calculator/mortgage-early-repayment-calculator/" class="text-primary underline">early repayment charge</a>.</p>`
}
