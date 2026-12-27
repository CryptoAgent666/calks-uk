/**
 * Inheritance tax on a farm or family business after the April 2026 reform of Agricultural Property
 * Relief (APR) and Business Property Relief (BPR). Shared by FarmInheritanceTaxCalculator and the
 * page copy, so every figure in the worked example and the table comes from the same maths.
 *
 * Law (all checked 3 December 2026):
 * - Finance Act 2026 c.11 s.65 and Schedule 12 (legislation.gov.uk/ukpga/2026/11/schedule/12):
 *   IHTA 1984 ss.104 and 116 now give 50% relief, and 100% only on value that does not exceed the
 *   "100% relief allowance" of £2.5m (new s.124D), less the allowance used by chargeable transfers in
 *   the 7 years before. Property that qualifies only at 50% (AIM and other "not listed" shares, land let
 *   on a tenancy that began before 1 September 1995 without the transferor's interest condition) never
 *   uses the allowance. The allowance applies only to CHARGEABLE transfers: leaving the farm to a spouse
 *   is exempt and uses none of it (HMRC IHTM25520).
 * - s.124E: a late spouse's or civil partner's unused allowance transfers as a PERCENTAGE of the
 *   survivor's allowance, up to 100% (so £5m in all). Where the first death was before 6 April 2026
 *   the full £2.5m is assumed unused (Sch 12 para 17; IHTM25537 for the percentage method).
 * - s.124L: the allowance is CPI-indexed, but no increase before 6 April 2031.
 * - Nil-rate band £325,000, residence nil-rate band £175,000 and the £2m taper threshold are frozen
 *   to 5 April 2031 (FA 2021 s.86 as amended by FA 2026 s.72).
 * - RNRB taper is tested on the net estate BEFORE APR/BPR and exemptions (gov.uk RNRB guidance), so a
 *   large farm estate usually loses the residence band even when the farm itself is relieved.
 * - Instalments: from 6 April 2026 tax on any property qualifying for APR or BPR can be paid in 10 equal
 *   yearly instalments, interest-free (IHTA ss.227(2)(aa) and 234 as amended by Sch 12 para 13;
 *   gov.uk/paying-inheritance-tax/yearly-instalments). First instalment at the end of the sixth month
 *   after the death; the option ends if the property is sold.
 * - Tax is attributed to each property in proportion to its chargeable value (IHTA 1984 s.265), which is
 *   how the instalment share is worked out here.
 */

export const NIL_RATE_BAND = 325_000
export const RESIDENCE_NIL_RATE_BAND = 175_000
export const RNRB_TAPER_THRESHOLD = 2_000_000
export const IHT_RATE = 0.4
/** 100% relief allowance per person for deaths and chargeable transfers from 6 April 2026 (IHTA s.124D). */
export const RELIEF_ALLOWANCE = 2_500_000
/** Relief on qualifying value above the allowance, and on AIM / pre-1995-tenancy property (IHTA ss.104, 116). */
export const REDUCED_RELIEF_RATE = 0.5
export const INSTALMENT_YEARS = 10
export const REFORM_START = '6 April 2026'
export const BANDS_FROZEN_TO = '5 April 2031'
export const ALLOWANCE_INDEXED_FROM = '6 April 2031'

export const FARM_IHT_LAW_URL = 'https://www.legislation.gov.uk/ukpga/2026/11/schedule/12'
export const FARM_IHT_GUIDANCE_URL = 'https://www.gov.uk/guidance/agricultural-relief-on-inheritance-tax'

export interface FarmIhtInput {
  /** Farmland, buildings, farmhouse at agricultural value, farm or trading business, unlisted trading shares: property qualifying for 100% relief within the allowance. */
  fullReliefProperty: number
  /** AIM shares and other property that only ever gets 50% relief (does not use the allowance). */
  halfReliefProperty?: number
  /** Everything else, after debts: home, savings, investments, non-agricultural value. */
  otherEstate: number
  /** Value of a home (or share) passing to children or grandchildren; 0 if none. Part of otherEstate. */
  homeToDescendants?: number
  /** Late spouse's unused nil-rate band, residence band and 100% relief allowance, each 0-100 (%). */
  transferredNrbPct?: number
  transferredRnrbPct?: number
  transferredAllowancePct?: number
  /** 100% relief already used by chargeable lifetime gifts since 30 October 2024 and within 7 years of death (s.124D(2)(b)). */
  allowanceUsedByGifts?: number
}

export interface FarmIhtResult {
  grossEstate: number
  allowance: number
  /** Lifetime gifts of farm property above the allowance: 50% relief only. */
  giftsAboveAllowance: number
  /** Nil-rate band taken by the unrelieved half of those gifts before the estate gets it (IHTA 1984 s.7). */
  nrbUsedByGifts: number
  allowanceUsed: number
  allowanceUnused: number
  /** Value relieved at 100% (inside the allowance). */
  relief100: number
  /** Qualifying value above the allowance. */
  excessOverAllowance: number
  /** 50% relief on the excess plus 50% relief on half-relief property. */
  relief50: number
  totalRelief: number
  /** Value of the APR/BPR property left in charge after relief. */
  reliefPropertyChargeable: number
  chargeableEstate: number
  nrb: number
  rnrbDefault: number
  rnrbTaper: number
  rnrb: number
  rnrbLimitedByHome: boolean
  taxable: number
  iht: number
  /** Share of the tax attributable to APR/BPR property (s.265): payable over 10 years interest-free. */
  instalmentTax: number
  annualInstalment: number
  /** Tax on the rest of the estate, due in full. */
  upfrontTax: number
  /** Tax the same estate would pay if the 100%-qualifying property had no cap (before 6 April 2026 rules for it). */
  ihtWithoutCap: number
  capCost: number
}

const clampPct = (n: number | undefined) => Math.min(100, Math.max(0, n ?? 0)) / 100
const pos = (n: number | undefined) => Math.max(0, Number.isFinite(n ?? 0) ? (n ?? 0) : 0)

function bandsAndTax(grossEstate: number, chargeableEstate: number, home: number, nrbPct: number, rnrbPct: number, nrbUsed = 0) {
  const nrb = NIL_RATE_BAND * (1 + nrbPct) - nrbUsed
  let rnrbDefault = 0
  let rnrbTaper = 0
  let rnrb = 0
  let rnrbLimitedByHome = false
  if (home > 0) {
    // s.8D/8E: default allowance (own + brought forward), less £1 per £2 of the whole estate above £2m
    // (measured before reliefs and exemptions), then limited to the value of the home inherited.
    rnrbDefault = RESIDENCE_NIL_RATE_BAND * (1 + rnrbPct)
    rnrbTaper = Math.min(rnrbDefault, Math.max(0, Math.floor((grossEstate - RNRB_TAPER_THRESHOLD) / 2)))
    const adjusted = rnrbDefault - rnrbTaper
    rnrb = Math.min(adjusted, home)
    rnrbLimitedByHome = home < adjusted
  }
  const taxable = Math.max(0, chargeableEstate - nrb - rnrb)
  return { nrb, rnrbDefault, rnrbTaper, rnrb, rnrbLimitedByHome, taxable, iht: taxable * IHT_RATE }
}

export function farmIht(input: FarmIhtInput): FarmIhtResult {
  const full = pos(input.fullReliefProperty)
  const half = pos(input.halfReliefProperty)
  const other = pos(input.otherEstate)
  const home = Math.min(pos(input.homeToDescendants), other)
  const nrbPct = clampPct(input.transferredNrbPct)
  const rnrbPct = clampPct(input.transferredRnrbPct)
  const allowancePct = clampPct(input.transferredAllowancePct)

  const grossEstate = full + half + other
  const fullAllowance = RELIEF_ALLOWANCE * (1 + allowancePct)
  const gifts = pos(input.allowanceUsedByGifts)
  const allowance = Math.max(0, fullAllowance - gifts)
  const giftsAboveAllowance = Math.max(0, gifts - fullAllowance)
  const nrbUsedByGifts = Math.min(NIL_RATE_BAND * (1 + nrbPct), (1 - REDUCED_RELIEF_RATE) * giftsAboveAllowance)
  const relief100 = Math.min(full, allowance)
  const excessOverAllowance = full - relief100
  const relief50 = REDUCED_RELIEF_RATE * (excessOverAllowance + half)
  const totalRelief = relief100 + relief50
  const reliefPropertyChargeable = full + half - totalRelief
  const chargeableEstate = grossEstate - totalRelief

  const b = bandsAndTax(grossEstate, chargeableEstate, home, nrbPct, rnrbPct, nrbUsedByGifts)
  const instalmentTax = chargeableEstate > 0 ? (b.iht * reliefPropertyChargeable) / chargeableEstate : 0

  // Same estate, 100%-qualifying property fully relieved with no cap: what the cap costs.
  const noCap = bandsAndTax(grossEstate, grossEstate - full - REDUCED_RELIEF_RATE * half, home, nrbPct, rnrbPct)

  return {
    grossEstate,
    allowance,
    giftsAboveAllowance,
    nrbUsedByGifts,
    allowanceUsed: relief100,
    allowanceUnused: allowance - relief100,
    relief100,
    excessOverAllowance,
    relief50,
    totalRelief,
    reliefPropertyChargeable,
    chargeableEstate,
    ...b,
    instalmentTax,
    annualInstalment: instalmentTax / INSTALMENT_YEARS,
    upfrontTax: b.iht - instalmentTax,
    ihtWithoutCap: noCap.iht,
    capCost: b.iht - noCap.iht,
  }
}

const gbp0 = (n: number) => `£${Math.round(n).toLocaleString('en-GB')}`

/** Values for the page's table: qualifying property only, nothing else in the estate. */
export const FARM_IHT_TABLE_VALUES = [1_000_000, 2_500_000, 3_000_000, 4_000_000, 5_000_000, 7_500_000, 10_000_000]

export function farmIhtTableHtml(): string {
  const rows = FARM_IHT_TABLE_VALUES.map((v) => {
    const single = farmIht({ fullReliefProperty: v, otherEstate: 0 })
    const widowed = farmIht({ fullReliefProperty: v, otherEstate: 0, transferredNrbPct: 100, transferredRnrbPct: 100, transferredAllowancePct: 100 })
    return `<tr><td>${gbp0(v)}</td><td>${gbp0(single.iht)}</td><td>${single.iht > 0 ? gbp0(single.annualInstalment) : '–'}</td><td>${gbp0(widowed.iht)}</td></tr>`
  }).join('')
  return `<table><thead><tr><th>Farm or business property qualifying for 100% relief</th><th>Inheritance tax, one person</th><th>10 yearly instalments of</th><th>Inheritance tax with a late spouse's unused allowances</th></tr></thead><tbody>${rows}</tbody></table>`
}
