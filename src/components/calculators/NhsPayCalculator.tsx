import { useState, useMemo } from 'react'
import { formatCurrency } from '@/utils'
import { incomeTaxFor } from '@/data/scottish-income-tax'

// NHS Agenda for Change pay points 2026/27 (England), verified vs
// nhsemployers.org/articles/pay-scales-202627. AfC pays discrete step points,
// not a continuous range: entry, an intermediate point for Bands 5-9, and top.
type PayPoint = { label: string; salary: number }
const NHS_BANDS: Record<string, { points: PayPoint[]; description: string }> = {
  '1': { points: [{ label: 'Single point', salary: 25_272 }], description: 'Support staff (closed)' },
  '2': { points: [{ label: 'Single point', salary: 25_272 }], description: 'Care assistants, porters' },
  '3': { points: [{ label: 'Entry (0-2 years)', salary: 25_760 }, { label: 'Top (2+ years)', salary: 27_476 }], description: 'Senior HCA, admin' },
  '4': { points: [{ label: 'Entry (0-3 years)', salary: 28_392 }, { label: 'Top (3+ years)', salary: 31_157 }], description: 'Associate practitioners' },
  '5': { points: [{ label: 'Entry (0-2 years)', salary: 32_073 }, { label: 'Intermediate (2-4 years)', salary: 34_592 }, { label: 'Top (4+ years)', salary: 39_043 }], description: 'New nurses, therapists' },
  '6': { points: [{ label: 'Entry (0-2 years)', salary: 39_959 }, { label: 'Intermediate (2-5 years)', salary: 42_170 }, { label: 'Top (5+ years)', salary: 48_117 }], description: 'Senior nurses, specialists' },
  '7': { points: [{ label: 'Entry (0-2 years)', salary: 49_387 }, { label: 'Intermediate (2-5 years)', salary: 51_932 }, { label: 'Top (5+ years)', salary: 56_515 }], description: 'Advanced staff, team leads' },
  '8a': { points: [{ label: 'Entry (0-2 years)', salary: 57_528 }, { label: 'Intermediate (2-5 years)', salary: 60_417 }, { label: 'Top (5+ years)', salary: 64_750 }], description: 'Senior managers' },
  '8b': { points: [{ label: 'Entry (0-2 years)', salary: 66_582 }, { label: 'Intermediate (2-5 years)', salary: 70_896 }, { label: 'Top (5+ years)', salary: 77_368 }], description: 'Principal specialists' },
  '8c': { points: [{ label: 'Entry (0-2 years)', salary: 79_504 }, { label: 'Intermediate (2-5 years)', salary: 84_346 }, { label: 'Top (5+ years)', salary: 91_609 }], description: 'Heads of service' },
  '8d': { points: [{ label: 'Entry (0-2 years)', salary: 94_356 }, { label: 'Intermediate (2-5 years)', salary: 100_140 }, { label: 'Top (5+ years)', salary: 108_814 }], description: 'Director level' },
  '9': { points: [{ label: 'Entry (0-2 years)', salary: 112_782 }, { label: 'Intermediate (2-5 years)', salary: 119_583 }, { label: 'Top (5+ years)', salary: 129_783 }], description: 'Executive level' },
}

// The other three nations use the same bands on their own scales.
// Scotland: circular PCS(AFC)2026/1, rates from 1 April 2026, 36-hour week, one step fewer in Bands 8A to 9.
// Wales: pay letter AfC(W) 02/2026 of 1 June 2026, annex 1.
// Northern Ireland: circular HSC (AfC) 6/2025, rates from 1 April 2025, except Bands 1 and 2, raised from £24,465 to
// £24,853 (£12.71 an hour) from 1 April 2026 by the Department of Health letter of 20 May 2026. The 3.3% award for 2026/27 was
// still unpaid on 26 December 2026: replace these figures when the 2026/27 circular is published.
type Nation = 'england' | 'scotland' | 'wales' | 'ni'
const NATIONS: Record<Nation, { label: string; fullTime: number }> = {
  england: { label: 'England', fullTime: 37.5 },
  scotland: { label: 'Scotland', fullTime: 36 },
  wales: { label: 'Wales', fullTime: 37.5 },
  ni: { label: 'Northern Ireland', fullTime: 37.5 },
}
const NATION_PAY: Record<Exclude<Nation, 'england'>, Record<string, number[]>> = {
  scotland: {
    '1': [26_557], '2': [26_696, 28_988], '3': [29_103, 31_409], '4': [31_537, 34_303],
    '5': [34_544, 36_911, 43_039], '6': [43_231, 45_135, 52_679], '7': [52_845, 54_863, 61_466],
    '8a': [65_125, 70_303], '8b': [76_888, 82_251], '8c': [90_808, 97_338], '8d': [107_810, 112_426], '9': [127_521, 133_044],
  },
  wales: {
    '1': [26_300], '2': [26_300], '3': [26_813, 27_890], '4': [28_819, 31_626],
    '5': [32_557, 35_114, 39_631], '6': [40_559, 42_805, 48_841], '7': [50_129, 52_712, 57_365],
    '8a': [58_379, 61_317, 65_723], '8b': [67_583, 71_952, 78_530], '8c': [80_698, 85_611, 92_984], '8d': [95_773, 101_643, 110_448], '9': [114_475, 121_377, 131_732],
  },
  ni: {
    '1': [24_853], '2': [24_853], '3': [24_937, 26_598], '4': [27_485, 30_162],
    '5': [31_049, 33_487, 37_796], '6': [38_682, 40_823, 46_580], '7': [47_810, 50_273, 54_710],
    '8a': [55_690, 58_487, 62_682], '8b': [64_455, 68_631, 74_896], '8c': [76_965, 81_652, 88_682], '8d': [91_342, 96_941, 105_337], '9': [109_179, 115_763, 125_637],
  },
}

function payPoints(nation: Nation, band: string): PayPoint[] {
  const england = NHS_BANDS[band]?.points || []
  if (nation === 'england') return england
  const pay = NATION_PAY[nation][band] || []
  // Scotland's two-step bands: Band 2 moves up after 2 years, Bands 8A to 9 after 5
  const years = band === '2' ? 2 : 5
  const twoStep = [`Entry (0-${years} years)`, `Top (${years}+ years)`]
  return pay.map((salary, i) => ({ salary, label: pay.length === england.length ? england[i].label : twoStep[i] }))
}

// Explicit display order — object key iteration would put numeric '9' before string '8a'
const BAND_ORDER = ['1', '2', '3', '4', '5', '6', '7', '8a', '8b', '8c', '8d', '9']

// High Cost Area Supplements 2026/27: % of basic salary, with a minimum and maximum
const HCAS: Record<string, { label: string; rate: number; min: number; max: number }> = {
  none: { label: 'No supplement', rate: 0, min: 0, max: 0 },
  inner: { label: 'Inner London (20%)', rate: 0.20, min: 5_794, max: 8_746 },
  outer: { label: 'Outer London (15%)', rate: 0.15, min: 4_870, max: 6_137 },
  fringe: { label: 'Fringe (5%)', rate: 0.05, min: 1_346, max: 2_270 },
}

// NHS Pension employee contribution tiers from 1 April 2026 (NHSBSA). The tier
// rate applies to ALL pensionable pay, not just the slice inside the tier.
const PENSION_TIERS: { upTo: number; rate: number }[] = [
  { upTo: 13_259, rate: 0.052 },
  { upTo: 28_854, rate: 0.065 },
  { upTo: 35_155, rate: 0.083 },
  { upTo: 52_778, rate: 0.098 },
  { upTo: 67_668, rate: 0.107 },
  { upTo: Infinity, rate: 0.125 },
]

// Scotland: SPPA circular 2026/03, table 2. Northern Ireland: HSC Pension Service, from 1 April 2026.
const NATION_TIERS: Record<Nation, { upTo: number; rate: number }[]> = {
  england: PENSION_TIERS,
  wales: PENSION_TIERS,
  scotland: [
    { upTo: 13_330, rate: 0.057 },
    { upTo: 28_987, rate: 0.064 },
    { upTo: 34_302, rate: 0.07 },
    { upTo: 43_038, rate: 0.087 },
    { upTo: 45_134, rate: 0.098 },
    { upTo: 54_862, rate: 0.105 },
    { upTo: 59_369, rate: 0.112 },
    { upTo: 83_026, rate: 0.116 },
    { upTo: Infinity, rate: 0.127 },
  ],
  ni: [
    { upTo: 13_259, rate: 0.052 },
    { upTo: 28_854, rate: 0.067 },
    { upTo: 35_155, rate: 0.085 },
    { upTo: 52_778, rate: 0.1 },
    { upTo: 67_668, rate: 0.109 },
    { upTo: Infinity, rate: 0.127 },
  ],
}

function pensionRate(pensionablePay: number, nation: Nation) {
  const pay = Math.floor(pensionablePay)
  return NATION_TIERS[nation].find((t) => pay <= t.upTo)!.rate
}

function calculate(band: string, pointIndex: number, area: string, inPension: boolean, nation: Nation = 'england', hours: number = NATIONS[nation].fullTime) {
  const points = payPoints(nation, band)
  if (!points.length) return null
  const point = points[Math.min(pointIndex, points.length - 1)]
  // Part-time: basic pay and the supplement are scaled to contracted hours
  const share = hours / NATIONS[nation].fullTime
  const basic = point.salary * share
  const zone = nation === 'england' ? HCAS[area] || HCAS.none : HCAS.none
  const hcas = zone.rate ? Math.min(zone.max, Math.max(zone.min, point.salary * zone.rate)) * share : 0
  const gross = basic + hcas

  // HCAS is pensionable, so the tier is set on basic + HCAS actually earned, not the full-time figure
  const rate = inPension ? pensionRate(gross, nation) : 0
  const pension = gross * rate

  // Net pay arrangement: pension comes off before income tax, but not before NI
  const taxable = gross - pension
  const tax = incomeTaxFor(nation === 'scotland' ? 'scotland' : 'ruk', taxable)
  let ni = 0
  if (gross > 12_570) {
    if (gross <= 50_270) ni = (gross - 12_570) * 0.08
    else ni = (50_270 - 12_570) * 0.08 + (gross - 50_270) * 0.02
  }
  const takeHome = gross - pension - tax - ni

  // The pay circulars' hourly basis: full-time basic ÷ 52.143 weeks ÷ 37.5 hours (36 in Scotland)
  const hourly = point.salary / 52.143 / NATIONS[nation].fullTime

  return { point, basic, hcas, gross, rate, pension, tax, ni, takeHome, monthly: gross / 12, monthlyTakeHome: takeHome / 12, hourly }
}

export default function NhsPayCalculator() {
  const [nation, setNation] = useState<Nation>('england')
  const [hours, setHours] = useState('37.5')
  const [band, setBand] = useState('5')
  const [point, setPoint] = useState('0')
  const [area, setArea] = useState('none')
  const [inPension, setInPension] = useState(true)

  const fullTime = NATIONS[nation].fullTime
  const h = parseFloat(hours) || 0
  const hoursOk = h > 0 && h <= fullTime
  // Someone on full-time hours stays full-time when the nation changes
  const changeNation = (next: Nation) => { if (h === fullTime) setHours(String(NATIONS[next].fullTime)); setNation(next); setPoint('0') }
  const points = payPoints(nation, band)
  const pointIndex = Math.min(parseInt(point) || 0, points.length - 1)
  const result = useMemo(() => (hoursOk ? calculate(band, pointIndex, area, inPension, nation, h) : null), [band, pointIndex, area, inPension, nation, h, hoursOk])

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div><label className="block text-sm font-medium mb-2">Nation</label><select value={nation} onChange={(e) => changeNation(e.target.value as Nation)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring" aria-label="Nation">
          {(Object.keys(NATIONS) as Nation[]).map((k) => <option key={k} value={k}>{NATIONS[k].label}</option>)}
        </select></div>
        <div><label className="block text-sm font-medium mb-2">Contracted Hours a Week</label><input type="number" min="1" max={fullTime} step="0.5" value={hours} onChange={(e) => setHours(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring" aria-label="Contracted Hours a Week" /><p className="text-xs text-muted-foreground mt-1">Full time is {fullTime} hours in {NATIONS[nation].label}</p></div>
        <div><label className="block text-sm font-medium mb-2">AfC Band</label><select value={band} onChange={(e) => { setBand(e.target.value); setPoint('0') }} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring" aria-label="AfC Band">
          {BAND_ORDER.map((k) => <option key={k} value={k}>Band {k} · {NHS_BANDS[k].description}</option>)}
        </select></div>
        <div><label className="block text-sm font-medium mb-2">Pay Point</label><select value={String(pointIndex)} onChange={(e) => setPoint(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring" aria-label="Pay Point">
          {points.map((p, i) => <option key={p.label} value={i}>{p.label} · {formatCurrency(p.salary)}</option>)}
        </select></div>
        {nation === 'england' && <div><label className="block text-sm font-medium mb-2">High Cost Area Supplement</label><select value={area} onChange={(e) => setArea(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring" aria-label="High Cost Area Supplement">
          {Object.entries(HCAS).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
        </select></div>}
        <div className="flex items-end pb-3">
          <label className="flex items-center gap-3 cursor-pointer"><input type="checkbox" checked={inPension} onChange={(e) => setInPension(e.target.checked)} className="h-5 w-5 rounded border-border" /><span className="text-sm">Member of the NHS Pension Scheme</span></label>
        </div>
      </div>

      {!hoursOk && <p className="text-sm text-orange-600" role="alert">Enter contracted hours above 0 and up to {fullTime} a week.</p>}

      {result && (
        <div className="space-y-4 animate-fade-in-up">
          <div className="rounded-2xl bg-primary/10 p-6 text-center">
            <p className="text-sm text-muted-foreground">Band {band} Gross Pay, {NATIONS[nation].label}{result.hcas > 0 ? ' incl. HCAS' : ''}</p>
            <p className="text-3xl font-bold text-primary mt-1">{formatCurrency(result.gross)}</p>
            <p className="text-sm text-muted-foreground mt-1">Take home: {formatCurrency(result.monthlyTakeHome)}/month</p>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="rounded-xl bg-muted/50 p-3 text-center"><p className="text-xs text-muted-foreground">Basic Pay</p><p className="text-lg font-bold">{formatCurrency(result.basic)}</p></div>
            <div className="rounded-xl bg-muted/50 p-3 text-center"><p className="text-xs text-muted-foreground">HCAS</p><p className="text-lg font-bold">{formatCurrency(result.hcas)}</p></div>
            <div className="rounded-xl bg-muted/50 p-3 text-center"><p className="text-xs text-muted-foreground">Monthly Gross</p><p className="text-lg font-bold">{formatCurrency(result.monthly)}</p></div>
            <div className="rounded-xl bg-muted/50 p-3 text-center"><p className="text-xs text-muted-foreground">Hourly (basic)</p><p className="text-lg font-bold">{formatCurrency(result.hourly)}</p></div>
            <div className="rounded-xl bg-muted/50 p-3 text-center"><p className="text-xs text-muted-foreground">NHS Pension ({(result.rate * 100).toFixed(1)}%)</p><p className="text-lg font-bold">{formatCurrency(result.pension)}</p></div>
            <div className="rounded-xl bg-muted/50 p-3 text-center"><p className="text-xs text-muted-foreground">Income Tax</p><p className="text-lg font-bold">{formatCurrency(result.tax)}</p></div>
            <div className="rounded-xl bg-muted/50 p-3 text-center"><p className="text-xs text-muted-foreground">National Insurance</p><p className="text-lg font-bold">{formatCurrency(result.ni)}</p></div>
            <div className="rounded-xl bg-green-100 dark:bg-green-950 p-3 text-center"><p className="text-xs text-muted-foreground">Annual Take Home</p><p className="text-lg font-bold text-green-700 dark:text-green-400">{formatCurrency(result.takeHome)}</p></div>
          </div>
          <div className="rounded-xl border border-border p-4 text-sm text-muted-foreground space-y-1">
            {nation === 'england' && <p>England's pay scales from 1 April 2026. A reform offer of 8 December 2026 would raise many of them, partly backdated to 1 April 2026, if unions accept it. It is not included here.</p>}
            {nation === 'wales' && <p>Welsh pay scales from 1 April 2026. A reform offer published in December 2026 would raise some of them, partly backdated to 1 April 2026, if unions accept it. It is not included here.</p>}
            {nation === 'scotland' && <p>Scottish pay scales from 1 April 2026, with Scottish income tax and NHS Scotland pension rates. The pay deal guarantees a rise at least 1 point above average inflation in 2026, so about 0.4% more is due in March 2027. It is not included here.</p>}
            {nation === 'ni' && <p>These are the scales from 1 April 2025, except Bands 1 and 2, which rose to £12.71 an hour on 1 April 2026 to meet the legal minimum wage. The 3.3% award for 2026/27 had not been paid in Northern Ireland when we checked on 26 December 2026.</p>}
            <p>Tax and National Insurance are at 2026/27 rates. Overtime, nights, weekends and on-call pay are not included.</p>
          </div>
        </div>
      )}
    </div>
  )
}
