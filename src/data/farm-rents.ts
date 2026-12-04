/**
 * Farm rent benchmarks and acre/hectare conversion, shared by LandRentPerAcreCalculator and its page copy.
 *
 * Source: Defra, Farm Rents in England 2024/25 (Farm Business Survey), published 19 February 2026,
 * updated 12 March 2026: dataset table 3 (machine-readable CSV), mean annual rent per hectare in current
 * prices, 2017 typology, with the 95% confidence interval of each mean. England only. The survey year runs
 * 1 March 2024 to 28 February 2025. These are averages of rents actually paid, not regulated figures:
 * agreements may cover land only or include houses and buildings, and small samples give wide intervals.
 * FAT = Full Agricultural Tenancy, agreed before 1 September 1995 (mostly Agricultural Holdings Act 1986).
 * FBT = Farm Business Tenancy under the Agricultural Tenancies Act 1995. Seasonal = under 12 months
 * (grazing and mowing licences). Next release: Defra statistics calendar, usually February.
 */

/** Weights and Measures Act 1985 Sch 1: acre = 4,840 square yards, yard = 0.9144 m, so 4,046.8564224 m². */
export const HECTARES_PER_ACRE = 0.40468564224
export const ACRES_PER_HECTARE = 1 / HECTARES_PER_ACRE

export const RENTS_YEAR = '2024/25'
export const RENTS_PUBLISHED = '19 February 2026'
export const RENTS_SOURCE_URL = 'https://www.gov.uk/government/statistics/farm-rents/farm-rents-in-england-202425-statistics-notice'

export type AgreementId = 'all' | 'fbt' | 'fat' | 'seasonal' | 'informal'

export const AGREEMENTS: Record<AgreementId, string> = {
  all: 'All agreements',
  fbt: 'Farm Business Tenancy (from Sept 1995)',
  fat: '1986 Act / FAT (before Sept 1995)',
  seasonal: 'Seasonal let or grazing licence',
  informal: 'Informal agreement',
}

export interface RentBenchmark {
  id: string
  group: 'England' | 'Farm type' | 'Land only' | 'Region'
  label: string
  /** £ per hectare by agreement type: [mean, lower 95% CI, upper 95% CI]; null where Defra shows no data. */
  perHa: Record<AgreementId, [number, number, number] | null>
}

export const RENT_BENCHMARKS: RentBenchmark[] = [
  { id: 'england', group: 'England', label: 'All farms in England', perHa: { all: [218, 199, 236], fbt: [230, 198, 263], fat: [174, 148, 199], seasonal: [166, 149, 183], informal: [253, 225, 280] } },
  { id: 'land-only', group: 'Land only', label: 'Land-only agreements (no house or buildings)', perHa: { all: [232, 214, 249], fbt: [242, 213, 270], fat: [172, 131, 214], seasonal: [165, 148, 183], informal: [226, 204, 249] } },
  { id: 'cereals', group: 'Farm type', label: 'Cereals farms', perHa: { all: [251, 234, 267], fbt: [277, 251, 304], fat: [218, 201, 235], seasonal: [182, 142, 222], informal: [240, 199, 280] } },
  { id: 'general-cropping', group: 'Farm type', label: 'General cropping farms', perHa: { all: [254, 194, 315], fbt: [205, 114, 295], fat: [183, 146, 220], seasonal: [244, 79, 409], informal: [387, 289, 485] } },
  { id: 'dairy', group: 'Farm type', label: 'Dairy farms', perHa: { all: [285, 259, 311], fbt: [296, 262, 331], fat: [209, 172, 247], seasonal: [261, 220, 301], informal: [330, 274, 387] } },
  { id: 'lowland-grazing', group: 'Farm type', label: 'Lowland grazing livestock farms', perHa: { all: [138, 100, 176], fbt: [123, 59, 187], fat: [188, 170, 207], seasonal: [127, 104, 149], informal: [145, 121, 169] } },
  { id: 'lfa-grazing', group: 'Farm type', label: 'LFA (hill and upland) grazing livestock farms', perHa: { all: [93, 66, 120], fbt: [114, 86, 143], fat: [57, 26, 88], seasonal: [134, 91, 178], informal: [120, 97, 143] } },
  { id: 'other-type', group: 'Farm type', label: 'Mixed, pig, poultry and horticulture farms', perHa: { all: [272, 227, 317], fbt: [381, 315, 448], fat: [168, 134, 202], seasonal: [144, 118, 169], informal: [263, 199, 328] } },
  { id: 'north-east', group: 'Region', label: 'North East, Yorkshire & Humber', perHa: { all: [210, 182, 238], fbt: [210, 172, 248], fat: [183, 160, 205], seasonal: [176, 142, 211], informal: [281, 179, 384] } },
  { id: 'north-west', group: 'Region', label: 'North West', perHa: { all: [151, 89, 214], fbt: [139, 45, 233], fat: [96, 22, 169], seasonal: [167, 91, 242], informal: [271, 186, 356] } },
  { id: 'east-midlands', group: 'Region', label: 'East Midlands', perHa: { all: [240, 205, 275], fbt: [301, 252, 350], fat: [169, 132, 207], seasonal: [138, 96, 180], informal: [264, 198, 331] } },
  { id: 'west-midlands', group: 'Region', label: 'West Midlands', perHa: { all: [259, 233, 285], fbt: [270, 228, 311], fat: [204, 189, 218], seasonal: [213, 177, 248], informal: [264, 223, 306] } },
  { id: 'east', group: 'Region', label: 'East of England', perHa: { all: [250, 209, 291], fbt: [247, 188, 305], fat: [180, 134, 226], seasonal: null, informal: [284, 205, 364] } },
  { id: 'south-east', group: 'Region', label: 'London & South East', perHa: { all: [234, 188, 279], fbt: [293, 214, 372], fat: [211, 164, 258], seasonal: [96, 69, 123], informal: [196, 116, 275] } },
  { id: 'south-west', group: 'Region', label: 'South West', perHa: { all: [199, 166, 233], fbt: [203, 128, 278], fat: [190, 172, 207], seasonal: [191, 166, 215], informal: [206, 171, 240] } },
]

export const toPerAcre = (perHa: number) => perHa * HECTARES_PER_ACRE
export const toPerHa = (perAcre: number) => perAcre * ACRES_PER_HECTARE
export const acresToHa = (acres: number) => acres * HECTARES_PER_ACRE
export const haToAcres = (ha: number) => ha * ACRES_PER_HECTARE

/** A benchmark whose 95% interval spans more than ±40% of the mean is flagged as a small, uncertain sample. */
export const isWideInterval = ([mean, lo, hi]: [number, number, number]) => hi - lo > 0.8 * mean

export interface RentInput {
  /** Area of the holding in hectares. */
  hectares: number
  /** Annual rent per hectare. */
  rentPerHa: number
  /** Optional annual farm output from the land per hectare (£), for rent as a share of output. */
  outputPerHa?: number
  /** Benchmark £/ha to compare with. */
  benchmarkPerHa?: number
}

export function landRent({ hectares, rentPerHa, outputPerHa = 0, benchmarkPerHa = 0 }: RentInput) {
  const ha = Math.max(0, hectares)
  const perHa = Math.max(0, rentPerHa)
  const total = ha * perHa
  const benchmarkTotal = ha * Math.max(0, benchmarkPerHa)
  return {
    hectares: ha,
    acres: haToAcres(ha),
    perHa,
    perAcre: toPerAcre(perHa),
    total,
    monthly: total / 12,
    outputTotal: ha * Math.max(0, outputPerHa),
    shareOfOutput: outputPerHa > 0 ? perHa / outputPerHa : null,
    benchmarkTotal,
    vsBenchmark: total - benchmarkTotal,
    vsBenchmarkPct: benchmarkPerHa > 0 ? perHa / benchmarkPerHa - 1 : null,
  }
}

const gbp0 = (n: number) => `£${Math.round(n).toLocaleString('en-GB')}`

/** Page table: every benchmark in £/ha and £/acre for FBT, FAT and all agreements. */
export function rentBenchmarkTableHtml(): string {
  const cell = (v: [number, number, number] | null) => (v ? `${gbp0(v[0])} / ${gbp0(toPerAcre(v[0]))}${isWideInterval(v) ? '*' : ''}` : 'withheld')
  const rows = RENT_BENCHMARKS.map((b) => `<tr><td>${b.label}</td><td>${cell(b.perHa.fbt)}</td><td>${cell(b.perHa.fat)}</td><td>${cell(b.perHa.seasonal)}</td><td>${cell(b.perHa.all)}</td></tr>`).join('')
  return `<table><thead><tr><th>England ${RENTS_YEAR}, per hectare / per acre</th><th>Farm Business Tenancy</th><th>1986 Act (FAT)</th><th>Seasonal</th><th>All agreements</th></tr></thead><tbody>${rows}</tbody></table><p class="text-xs text-muted-foreground mt-2">* Wide confidence interval: Defra's 95% interval for this average spans more than 80% of the average itself. Source: Defra, Farm Rents in England ${RENTS_YEAR}, dataset table 3, current prices.</p>`
}
