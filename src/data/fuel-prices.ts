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
export const EV_HOME_ELEC_P = 26.32

export const gbp = (n: number, dp = 0) =>
  `£${n.toLocaleString('en-GB', { minimumFractionDigits: dp, maximumFractionDigits: dp })}`
const near = (n: number, step: number) => Math.round(n / step) * step

/**
 * Public charging, pence per kWh: Zapmap Price Index, November 2026 (zapmap.com/ev-stats/charging-price-index).
 * Weighted average pay-as-you-go price on 3 to 49 kW chargers, on 50 kW and faster, and across all of them.
 */
export const EV_PUBLIC_STANDARD_P = 54
export const EV_PUBLIC_RAPID_P = 83
export const EV_PUBLIC_AVG_P = 79
/** Share of the electricity paid for that never reaches the battery, %. ADAC measured 5 to 7% on an 11 kW wallbox, 13 to 24% on a household socket. */
export const EV_LOSS_PCT = 10
/** Lower yearly servicing bill assumed for an electric car, pounds. */
export const EV_SERVICING_SAVING = 150
/** eVED for a battery electric car from 1 April 2028, pence a mile, and the years of it that fall before the end of 2031. */
export const EVED_PPM = 3
export const EVED_YEARS_TO_2031 = 3.75

/** A year of charging in pounds, losses included. */
export const evCharge = (miles: number, miPerKwh: number, homeShare: number, homeP: number, publicP = EV_PUBLIC_AVG_P) =>
  ((miles / miPerKwh / (1 - EV_LOSS_PCT / 100)) * (homeShare * homeP + (1 - homeShare) * publicP)) / 100
/** Pence a mile on electricity, losses included. */
export const evPpm = (pence: number, miPerKwh = 3.5) => `${(pence / miPerKwh / (1 - EV_LOSS_PCT / 100)).toFixed(1)}p`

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
const evTwelveCharge = Math.round(evCharge(12_000, 4, 1, 8))
const evFuelSaving = fuelCost(10_000, 40) - evCharge(10_000, 3.5, 0.8, EV_HOME_ELEC_P)
const evYear = evFuelSaving + EV_SERVICING_SAVING
const evedYear = (10_000 * EVED_PPM) / 100
const evOffPeakYear = evCharge(10_000, 3.5, 0.8, 10)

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

  // EV charging page: the calculator's default (36 kWh into the battery, 40 kWh paid for), then 10,000 miles.
  year10k: gbp(fuelCost(10_000, 40)),
  evHomeRate: `${EV_HOME_ELEC_P}p`,
  evTopUpHome: gbp((40 * EV_HOME_ELEC_P) / 100, 2),
  evTopUpRapid: gbp((40 * EV_PUBLIC_RAPID_P) / 100, 2),
  evOffPeakYear: gbp(evOffPeakYear),
  evChargingSaving: gbp(near(fuelCost(10_000, 40) - evOffPeakYear, 5)),
  evRapidYear: gbp(near(evCharge(10_000, 3.5, 0, 0, EV_PUBLIC_RAPID_P), 5)),
  evRapidExtra: gbp(near(evCharge(10_000, 3.5, 0, 0, EV_PUBLIC_RAPID_P) - fuelCost(10_000, 40), 10)),
  evHomeMile: evPpm(EV_HOME_ELEC_P),
  evStandardMile: evPpm(EV_PUBLIC_STANDARD_P),
  evRapidMile: evPpm(EV_PUBLIC_RAPID_P),
  evMixMile: evPpm(0.8 * EV_HOME_ELEC_P + 0.2 * EV_PUBLIC_RAPID_P),
  evMixNightMile: evPpm(0.8 * 9.4 + 0.2 * EV_PUBLIC_RAPID_P),

  // Commute page: 9,600 miles over 192 days, plus 15p a mile for other costs.
  commute: gbp(commuteFuel),
  commuteTotal: gbp(commuteFuel + 1_440),
  commuteDay: gbp((commuteFuel + 1_440) / 192, 2),
  // One day in London: 190 miles there and back, plus the £18 Congestion Charge.
  dayTrip: gbp(fuelCost(190, 40), 2),
  dayTripCharge: gbp(fuelCost(190, 40) + 18, 2),
  commuterLow: gbp(near(fuelCost(3_600, 40), 10)),
  commuterHigh: gbp(near(fuelCost(7_200, 40), 10)),

  // EV savings page: the calculator's defaults, then 12,000 miles at 4 miles per kWh on 8p.
  evFuelSaving: gbp(near(evFuelSaving, 5)),
  evYear: gbp(near(evYear, 5)),
  evYear2028: gbp(near(evYear - evedYear, 5)),
  evFiveYear: gbp(near(5 * evYear, 5)),
  evFiveYearNet: gbp(near(5 * evYear - EVED_YEARS_TO_2031 * evedYear, 5)),
  evFiveYearInsured: gbp(near(5 * evYear - EVED_YEARS_TO_2031 * evedYear - 750, 5)),
  evTenYear: gbp(near(10 * evYear - 8.75 * evedYear, 5)),
  ev12Petrol: gbp(evTwelve),
  ev12Charge: gbp(evTwelveCharge),
  ev12Saving: gbp(near(evTwelve - evTwelveCharge, 10)),
  ev12WithService: gbp(near(evTwelve - evTwelveCharge + EV_SERVICING_SAVING, 10)),
  ev12From2028: gbp(near(evTwelve - evTwelveCharge + EV_SERVICING_SAVING - 360, 10)),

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
  miles7400Gap: gbp(near(fuelCost(7_400, 45) - evCharge(7_400, 4, 1, 8), 10)),
}
