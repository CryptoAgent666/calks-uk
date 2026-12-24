/**
 * UK average pump prices and every figure on the site that is worked out from them.
 *
 * Source: DESNZ weekly road fuel prices (gov.uk/government/statistics/weekly-road-fuel-prices),
 * published each Tuesday for the week commencing the day before. To update, run
 * `npm run update:fuel` (or change the three constants below by hand). The calculators' default
 * prices, the prose, the worked examples and the FAQs all read this file, so nothing else moves.
 */

export const FUEL_WEEK = '21 December 2026'
/** Average pump price, pence a litre: ULSP and ULSD. */
export const PETROL_PPL = 148.3
export const DIESEL_PPL = 181.7

/** Fuel duty, pence a litre: 52.95p to 30 June 2027 (Budget 2026). */
export const FUEL_DUTY_PPL = 52.95
/** End of August 2026 averages, the comparison point in the text. */
const AUGUST = { petrol: 161.6, diesel: 183.5 }

export const LITRES_PER_GALLON = 4.546

/** Whole pence, as the calculators open with and the examples use. */
export const PETROL_P = Math.round(PETROL_PPL)
export const DIESEL_P = Math.round(DIESEL_PPL)

/**
 * Home electricity rate the EV savings calculator opens with, pence per kWh: the Ofgem cap
 * unit rate. Change it with each cap quarter.
 */
export const EV_HOME_ELEC_P = 32.69

export const gbp = (n: number, dp = 0) =>
  `£${n.toLocaleString('en-GB', { minimumFractionDigits: dp, maximumFractionDigits: dp })}`
const near = (n: number, step: number) => Math.round(n / step) * step

/** Fuel for a journey in pounds, at the rounded average price. */
export const fuelCost = (miles: number, mpg: number, pence = PETROL_P) => ((miles / mpg) * LITRES_PER_GALLON * pence) / 100
/** Pence a mile, one decimal. */
export const ppm = (mpg: number, pence = PETROL_P) => `${((pence * LITRES_PER_GALLON) / mpg).toFixed(1)}p`

/** "about 13p below" / "about 1p above" / "about level with" */
const versus = (now: number, then: number) => {
  const d = Math.round(now - then)
  return d === 0 ? 'about level with' : `about ${Math.abs(d)}p ${d < 0 ? 'below' : 'above'}`
}

const vat = PETROL_PPL / 6
const tax = FUEL_DUTY_PPL + vat

const commuteFuel = fuelCost(9_600, 40)
const evTwelve = near(fuelCost(12_000, 40), 10)
const tripFuel = Math.round(fuelCost(800, 40))
const tripTotal = tripFuel + 24 + 180 + 30
const evFuelSaving = fuelCost(10_000, 40) - ((10_000 / 3.5) * (0.8 * EV_HOME_ELEC_P + 0.2 * 70)) / 100
const evFiveYear = 5 * (evFuelSaving + 200)

/** Strings for calculator-content.ts and faqs.ts. */
export const FUEL = {
  petrol: gbp(PETROL_P / 100, 2),
  diesel: gbp(DIESEL_P / 100, 2),
  petrolExact: `${PETROL_PPL.toFixed(2)}p`,
  dieselExact: `${DIESEL_PPL.toFixed(2)}p`,
  gallon: gbp((PETROL_P * LITRES_PER_GALLON) / 100, 2),
  petrolVsAugust: versus(PETROL_PPL, AUGUST.petrol),
  dieselVsAugust: versus(DIESEL_PPL, AUGUST.diesel),
  petrolAugust: `${AUGUST.petrol}p`,
  dieselAugust: `${AUGUST.diesel}p`,
  vat: `${vat.toFixed(2)}p`,
  tax: `${tax.toFixed(2)}p`,
  taxShare: `${Math.round((tax / PETROL_PPL) * 100)}%`,
  dieselTaxShare: `${Math.round(((FUEL_DUTY_PPL + DIESEL_PPL / 6) / DIESEL_PPL) * 100)}%`,
  beforeTax: `${(PETROL_PPL - tax).toFixed(2)}p`,
  dieselGap: `${(DIESEL_PPL - PETROL_PPL).toFixed(1)}p`,

  // Fuel cost page: 200 miles at 40 mpg against 55p a mile.
  trip200: gbp(fuelCost(200, 40), 2),
  trip200Left: gbp(110 - Number(fuelCost(200, 40).toFixed(2)), 2),

  // EV charging page: 10,000 miles against £628.30 of charging.
  year10k: gbp(fuelCost(10_000, 40)),
  evChargingSaving: gbp(fuelCost(10_000, 40) - 628.3),

  // Commute page: 9,600 miles over 192 days, plus 15p a mile for other costs.
  commute: gbp(commuteFuel),
  commuteTotal: gbp(commuteFuel + 1_440),
  commuteDay: gbp((commuteFuel + 1_440) / 192, 2),
  commuterLow: gbp(near(fuelCost(3_600, 40), 10)),
  commuterHigh: gbp(near(fuelCost(7_200, 40), 10)),

  // EV savings page: the calculator's defaults, then 12,000 miles at 4 miles per kWh on 8p.
  evFuelSaving: gbp(near(evFuelSaving, 5)),
  evFiveYear: gbp(near(evFiveYear, 5)),
  evFiveYearNet: gbp(near(evFiveYear - 900 - 750, 5)),
  ev12Petrol: gbp(evTwelve),
  ev12Saving: gbp(evTwelve - 240),
  ev12WithService: gbp(evTwelve - 40),
  ev12WithServiceLow: gbp(evTwelve - 140),
  ev12From2028: gbp(evTwelve - 400),

  // Road trip page.
  miles500: gbp(fuelCost(500, 40)),
  miles1000: gbp(fuelCost(1_000, 40)),
  edinburghFuel: gbp(tripFuel),
  edinburghTotal: gbp(tripTotal),
  edinburghEach: gbp(Math.round(tripTotal / 2)),

  // Pay per mile page: fuel plus 5p insurance, 2p tax, 3p MOT and servicing, 25p depreciation.
  focusTotal: `${(Number(ppm(40).slice(0, -1)) + 35).toFixed(1)}p`,

  // MPG page: 40 litres over 350 miles; 8,000 and 7,400 miles at 45 mpg.
  tank40: gbp(PETROL_P * 0.4, 2),
  tank40Mile: `${((PETROL_P * 40) / 350).toFixed(1)}p`,
  miles8000: gbp(near(fuelCost(8_000, 45), 10)),
  miles7400: gbp(fuelCost(7_400, 45)),
  miles7400Gap: gbp(near(fuelCost(7_400, 45) - 148, 10)),
}
