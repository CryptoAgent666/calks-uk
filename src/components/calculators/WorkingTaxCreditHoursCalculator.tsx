import { useState, useMemo } from 'react'
import { incomeTax, employeeNI, type TaxRegion } from '@/data/uk-paye'
import ScottishToggle from '@/components/ScottishToggle'

// UC work-search and conditionality earnings thresholds (2026/27), per the Universal Credit
// Regulations 2013 regs 90 and 99. Working Tax Credit ended on 5 April 2025, so all thresholds
// below are UC-based.
type RateBand = 'adult' | 'young' | 'under18' | 'apprentice'

const NLW = 12.71
const NMW_BY_BAND: Record<RateBand, number> = { adult: NLW, young: 10.85, under18: 8.00, apprentice: 8.00 }
const BAND_OPTIONS: { value: RateBand; label: string }[] = [
  { value: 'adult', label: '21 or over (£12.71)' },
  { value: 'young', label: '18 to 20 (£10.85)' },
  { value: 'under18', label: 'Under 18 (£8.00)' },
  { value: 'apprentice', label: 'Apprentice (£8.00)' },
]

const toMonthly = (hoursPerWeek: number, hourlyRate: number) => hoursPerWeek * hourlyRate * 52 / 12

type Situation = 'work' | 'child3' | 'child1' | 'child0' | 'lcw' | 'lcwra'
type WorkGroup = 'all' | 'prep' | 'none'
// Who must look for work, and for how many hours: gov.uk/guidance/universal-credit-if-you-have-children (main
// carer, by age of the youngest child) and DWP ADM J2051 and J2082 (limited capability for work, carers)
const SITUATIONS: { value: Situation; label: string; group: WorkGroup; maxHours: number }[] = [
  { value: 'work', label: 'None of these', group: 'all', maxHours: 35 },
  { value: 'child3', label: 'Main carer, child aged 3 to 12', group: 'all', maxHours: 30 },
  { value: 'child1', label: 'Main carer, child aged 1 or 2', group: 'prep', maxHours: 16 },
  { value: 'child0', label: 'Main carer, child under 1', group: 'none', maxHours: 0 },
  { value: 'lcw', label: 'Limited capability for work (LCW)', group: 'prep', maxHours: 16 },
  { value: 'lcwra', label: 'LCWRA, or caring 35+ hours a week', group: 'none', maxHours: 0 },
]

// Reg 6(1A): a fraction of a pound in these thresholds is disregarded
const monthlyThreshold = (hoursPerWeek: number, hourlyRate: number) => Math.floor(toMonthly(hoursPerWeek, hourlyRate) + 1e-6)

// Reg 90(2): pay at the NMW rate for the claimant's age for 16 hours (interviews or work preparation only)
// or for the expected hours. Reg 90(4): apprentices, 30 hours or the expected hours if less, at the apprentice rate.
function individualThreshold(band: RateBand, expectedHours: number) {
  const hours = band === 'apprentice' ? Math.min(30, expectedHours) : expectedHours
  return monthlyThreshold(hours, NMW_BY_BAND[band])
}

function calculate(hoursPerWeek: number, hourlyRate: number, isSingle: boolean, band: RateBand, expectedHours: number, partnerMonthly: number, partnerBand: RateBand, partnerExpectedHours: number, situation: Situation = 'work') {
  const { group, maxHours } = SITUATIONS.find((s) => s.value === situation) ?? SITUATIONS[0]
  const weeklyPay = hoursPerWeek * hourlyRate
  const annualPay = weeklyPay * 52
  const monthlyPay = toMonthly(hoursPerWeek, hourlyRate)
  const combinedPay = isSingle ? monthlyPay : monthlyPay + partnerMonthly

  // Reg 99(6): at the NLW whatever the claimant's age. NI has the same 18 and 29 hours (SR 2016/216 reg 97)
  const aetOwnMonthly = monthlyThreshold(18, NLW) // your own employed earnings, 18 hours
  const aetCoupleMonthly = monthlyThreshold(29, NLW) // a couple's combined employed earnings, 29 hours
  const aetMet = monthlyPay >= aetOwnMonthly || (!isSingle && combinedPay >= aetCoupleMonthly)

  // Reg 90(1) and (3): a couple's threshold is the sum of their individual thresholds
  const ownHours = group === 'prep' ? 16 : Math.min(expectedHours, maxHours)
  const ownThreshold = individualThreshold(band, ownHours)
  const partnerThreshold = isSingle ? 0 : individualThreshold(partnerBand, partnerExpectedHours)
  const cetMonthly = ownThreshold + partnerThreshold
  const cetMet = combinedPay >= cetMonthly

  const meetsNMW = hourlyRate >= NMW_BY_BAND[band]

  // UC work conditionality
  let conditionality = ''
  if (group === 'none') conditionality = 'No work-related conditions for you, whatever you earn'
  else if (cetMet) conditionality = 'No work-related conditions: earning enough'
  else if (group === 'prep') conditionality = 'Interviews or work preparation only, no job search'
  else if (aetMet) conditionality = 'Light touch: may be asked to increase hours or pay'
  else if (combinedPay === 0) conditionality = 'Intensive work search: full job-seeking commitments'
  else conditionality = 'Intensive work search: earnings below the AET'

  const pounds = (n: number) => `£${n.toLocaleString('en-GB')}`
  const thresholds = group === 'none' ? [] : [
    ...(group === 'prep' ? [] : [{ label: `AET (your own earnings, 18 hrs × NLW): ${pounds(aetOwnMonthly)}/mo, ends intensive work search`, met: monthlyPay >= aetOwnMonthly }]),
    ...(isSingle || group === 'prep' ? [] : [{ label: `AET (couple's combined earnings, 29 hrs × NLW): ${pounds(aetCoupleMonthly)}/mo, ends intensive work search`, met: combinedPay >= aetCoupleMonthly }]),
    {
      label: isSingle
        ? `CET (${band === 'apprentice' ? Math.min(30, ownHours) : ownHours} hours × the minimum for your age): ${pounds(cetMonthly)}/mo, no work-related conditions`
        : `CET (your ${pounds(ownThreshold)} + partner's ${pounds(partnerThreshold)}): ${pounds(cetMonthly)}/mo combined, no work-related conditions`,
      met: cetMet,
    },
  ]

  return { weeklyPay, annualPay, monthlyPay, meetsNMW, conditionality, thresholds }
}

const parseExpectedHours = (value: string) => {
  const n = parseFloat(value)
  return Number.isNaN(n) ? 35 : Math.min(35, Math.max(1, n)) // 35 unless a lesser number applies (reg 88)
}

const UC_TAPER = 0.55
// Work allowances 2026/27, for households with a child or limited capability for work
const ALLOWANCES = [
  { value: 0, label: 'None (no child or LCW)' },
  { value: 427, label: '£427 (UC includes housing costs, or council temporary housing)' },
  { value: 710, label: '£710 (no housing costs in UC)' },
]

/** What moving from one number of weekly hours to another adds, after tax, NI and the Universal Credit taper. */
export function extraHours(from: number, to: number, hourlyRate: number, allowance: number, region: TaxRegion) {
  const pence = (n: number) => Math.round(n * 100) / 100
  const net = (hours: number) => {
    const year = hours * hourlyRate * 52
    return pence(year / 12) - pence(incomeTax(year, region) / 12) - pence(employeeNI(year, 'annual') / 12)
  }
  const cut = (monthlyNet: number) => pence(Math.max(0, monthlyNet - allowance) * UC_TAPER)
  const extraNet = net(to) - net(from)
  const ucCut = cut(net(to)) - cut(net(from))
  const kept = extraNet - ucCut
  return { extraNet, ucCut, kept, perHour: kept / ((to - from) * 52 / 12) }
}

function ExtraHoursPanel({ hours, rate, situation }: { hours: number; rate: number; situation: Situation }) {
  const [target, setTarget] = useState('')
  const [allowance, setAllowance] = useState(0)
  const [region, setRegion] = useState<TaxRegion>('ruk')
  const to = Math.min(168, parseFloat(target) || 0)
  const result = to > hours && rate > 0 ? extraHours(hours, to, rate, allowance, region) : null
  const money = (n: number) => `£${n.toLocaleString('en-GB', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
  const field = 'w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring'
  return (
    <div className="rounded-xl border border-border p-4 space-y-3">
      <p className="font-semibold">Thinking of more hours? See what you keep</p>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div><label className="block text-sm font-medium mb-2">New Hours per Week</label><input type="number" min="0" max="168" step="0.5" value={target} onChange={(e) => setTarget(e.target.value)} placeholder="25" className={field} aria-label="New Hours per Week" /></div>
        <div><label className="block text-sm font-medium mb-2">Monthly Work Allowance</label><select value={allowance} onChange={(e) => setAllowance(Number(e.target.value))} className={field} aria-label="Monthly Work Allowance">{ALLOWANCES.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}</select></div>
      </div>
      {allowance === 0 && situation !== 'work' && (
        <p className="text-sm text-orange-600">{situation === 'lcwra' ? 'If you have LCWRA (caring alone does not count)' : 'With a child or limited capability for work'}, you normally have a work allowance. Choose £427 or £710, or this will show less than you keep.</p>
      )}
      <ScottishToggle region={region} onChange={setRegion} />
      {target !== '' && !result && <p className="text-sm text-orange-600">Enter more hours than the {hours} you work now, and an hourly rate above.</p>}
      {result && (
        <div className="rounded-xl bg-primary/10 p-4 text-sm">
          <p className="text-lg font-bold text-primary">You keep {money(result.kept)} a month, {money(result.perHour)} for each extra hour</p>
          <p className="mt-1 text-muted-foreground">Extra pay after tax and NI: {money(result.extraNet)}. Universal Credit falls by {money(result.ucCut)}.</p>
        </div>
      )}
      <p className="text-xs text-muted-foreground">Assumes you still get some Universal Credit at the higher hours. Childcare, travel, pension contributions and Council Tax Reduction are not counted. If your partner&apos;s pay already uses the work allowance, choose None. If you are waiting for a Work Capability Assessment, get advice first: earning £{monthlyThreshold(16, NLW)} a month or more can stop it unless you get PIP or a similar disability benefit.</p>
    </div>
  )
}

export default function WorkingTaxCreditHoursCalculator() {
  const [hours, setHours] = useState('20')
  const [rate, setRate] = useState('12.71')
  const [single, setSingle] = useState(true)
  const [band, setBand] = useState<RateBand>('adult')
  const [expected, setExpected] = useState('35')
  const [situation, setSituation] = useState<Situation>('work')
  const [partnerPay, setPartnerPay] = useState('0')
  const [partnerBand, setPartnerBand] = useState<RateBand>('adult')
  const [partnerExpected, setPartnerExpected] = useState('35')

  const num = (v: string) => Math.max(0, parseFloat(v.replace(/[£,\s]/g, '')) || 0)
  const h = Math.min(168, num(hours)) // a week has 168 hours
  const r = num(rate)
  const e = parseExpectedHours(expected)
  const pp = num(partnerPay)
  const pe = parseExpectedHours(partnerExpected)
  const group = SITUATIONS.find((s) => s.value === situation)?.group
  const result = useMemo(() => calculate(h, r, single, band, e, pp, partnerBand, pe, situation), [h, r, single, band, e, pp, partnerBand, pe, situation])

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-2">
        <button aria-pressed={single} onClick={() => setSingle(true)} className={`px-4 py-2.5 rounded-xl text-sm font-medium border ${single ? 'bg-primary text-primary-foreground border-primary' : 'bg-muted border-border'}`}>Single</button>
        <button aria-pressed={!single} onClick={() => setSingle(false)} className={`px-4 py-2.5 rounded-xl text-sm font-medium border ${!single ? 'bg-primary text-primary-foreground border-primary' : 'bg-muted border-border'}`}>Couple</button>
      </div>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div><label className="block text-sm font-medium mb-2">Hours/Week</label><input type="number" min="0" max="60" step="0.5" value={hours} onChange={(e) => setHours(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 text-lg font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Hours/Week" /></div>
        <div><label className="block text-sm font-medium mb-2">Hourly Rate</label><div className="relative"><span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">£</span><input type="number" min="0" step="0.01" value={rate} onChange={(e) => setRate(e.target.value)} className="w-full rounded-xl border border-input bg-background px-8 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Hourly Rate" /></div></div>
        <div><label className="block text-sm font-medium mb-2">Your Age or Rate</label><select value={band} onChange={(e) => setBand(e.target.value as RateBand)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring" aria-label="Your Age or Rate">{BAND_OPTIONS.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}</select></div>
        <div><label className="block text-sm font-medium mb-2">Expected Hours</label><input type="number" min="1" max="35" step="0.5" value={expected} disabled={group !== 'all'} onChange={(e) => setExpected(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 text-lg font-medium focus:outline-none focus:ring-2 focus:ring-ring disabled:opacity-50"  aria-label="Expected Hours" /></div>
      </div>
      <div>
        <label className="block text-sm font-medium mb-2">Your Situation</label>
        <select value={situation} onChange={(e) => setSituation(e.target.value as Situation)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring" aria-label="Your Situation">{SITUATIONS.map(s => <option key={s.value} value={s.value}>{s.label}</option>)}</select>
        <p className="text-xs text-muted-foreground mt-1">In a couple only one of you can be the main carer. With a child aged 3 to 12, expected hours are capped at 30. LCWRA is limited capability for work and work-related activity.</p>
      </div>
      {!single && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div><label className="block text-sm font-medium mb-2">Partner's Monthly Pay</label><div className="relative"><span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">£</span><input type="number" min="0" value={partnerPay} onChange={(e) => setPartnerPay(e.target.value)} className="w-full rounded-xl border border-input bg-background px-8 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Partner's Monthly Pay" /></div></div>
          <div><label className="block text-sm font-medium mb-2">Partner's Age or Rate</label><select value={partnerBand} onChange={(e) => setPartnerBand(e.target.value as RateBand)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring" aria-label="Partner's Age or Rate">{BAND_OPTIONS.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}</select></div>
          <div><label className="block text-sm font-medium mb-2">Partner's Expected Hours</label><input type="number" min="1" max="35" step="0.5" value={partnerExpected} onChange={(e) => setPartnerExpected(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 text-lg font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Partner's Expected Hours" /><p className="text-xs text-muted-foreground mt-1">16 if they only have interviews or work preparation. If they have no conditions, such as a full-time carer, ask your work coach for your couple figure</p></div>
        </div>
      )}

      <div className="space-y-4 animate-fade-in-up">
        <div className="rounded-xl bg-primary/10 p-4 text-center">
          <p className="text-sm text-muted-foreground">UC Conditionality</p>
          <p className="text-lg font-bold text-primary">{result.conditionality}</p>
        </div>

        <div className="space-y-2">
          {result.thresholds.map(t => (
            <div key={t.label} className={`flex items-center justify-between rounded-xl border p-3 ${t.met ? 'border-green-300 dark:border-green-800 bg-green-100/50 dark:bg-green-950/50' : 'border-border'}`}>
              <span className="text-sm">{t.label}</span>
              <span className={`text-sm font-bold ${t.met ? 'text-green-700 dark:text-green-400' : 'text-muted-foreground'}`}>{t.met ? 'Met' : 'Not met'}</span>
            </div>
          ))}
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div className="rounded-xl bg-muted/50 p-3 text-center"><p className="text-xs text-muted-foreground">Weekly Pay</p><p className="text-lg font-bold">{`£${result.weeklyPay.toFixed(2)}`}</p></div>
          <div className="rounded-xl bg-muted/50 p-3 text-center"><p className="text-xs text-muted-foreground">Annual Pay</p><p className="text-lg font-bold">{`£${result.annualPay.toLocaleString('en-GB', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`}</p></div>
        </div>

        {!result.meetsNMW && <p className="text-sm text-destructive">This hourly rate is below the 2026/27 minimum for the age or rate you chose.</p>}

        <ExtraHoursPanel hours={h} rate={r} situation={situation} />

        <div className="rounded-xl border border-border p-4 text-sm text-muted-foreground space-y-1">
          <p>This is a guide. Your work coach decides your expected hours: 35 is the default, and it can be lower if you care for a child or for someone else. Tell them if your health or caring changes, because it can take away the duty to look for work.</p>
          <p>The AET counts employed earnings only, before tax and NI. Working Tax Credit ended on 5 April 2025, so its 16 and 30 hour rules no longer apply.</p>
        </div>
      </div>
    </div>
  )
}
