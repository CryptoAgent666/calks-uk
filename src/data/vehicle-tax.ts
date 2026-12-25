// Vehicle tax for cars first registered before 1 April 2017, 2026/27 rates
// (gov.uk/vehicle-tax-rate-tables, checked 25 Dec 2026). The date that counts is the first
// registration anywhere in the world, so a used import is taxed on its original date
// (Vehicle Excise and Registration Act 1994, Sch. 1 paras 1A and 1GA).

// First registered 1 March 2001 to 31 March 2017: annual rate by CO2 band, the same for
// petrol, diesel, alternative fuel and zero-emission cars.
export const BANDS_2001_2017 = [
  { band: 'A', from: 0, upTo: 100, rate: 20 },
  { band: 'B', from: 101, upTo: 110, rate: 20 },
  { band: 'C', from: 111, upTo: 120, rate: 35 },
  { band: 'D', from: 121, upTo: 130, rate: 170 },
  { band: 'E', from: 131, upTo: 140, rate: 200 },
  { band: 'F', from: 141, upTo: 150, rate: 225 },
  { band: 'G', from: 151, upTo: 165, rate: 275 },
  { band: 'H', from: 166, upTo: 175, rate: 325 },
  { band: 'I', from: 176, upTo: 185, rate: 360 },
  { band: 'J', from: 186, upTo: 200, rate: 410 },
  { band: 'K', from: 201, upTo: 225, rate: 445 },
  { band: 'L', from: 226, upTo: 255, rate: 760 },
  { band: 'M', from: 256, upTo: Infinity, rate: 790 },
]

// First registered before 1 March 2001, or later without an EU or UK type approval that
// records a CO2 figure (many Japanese-market cars): annual rate by engine size.
export const ENGINE_SIZE_RATES = { small: 230, large: 375 } // up to 1,549cc / over 1,549cc
export type EngineSize = keyof typeof ENGINE_SIZE_RATES

export function getBand2001(co2: number) {
  return BANDS_2001_2017.find((b) => co2 <= b.upTo)!
}
