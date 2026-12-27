import { useMemo } from 'react'
import { formatCurrency } from '@/utils'
import ShareRow, { useUrlParam } from '@/components/ShareRow'
import {
  AGREEMENTS,
  RENT_BENCHMARKS,
  RENTS_YEAR,
  landRent,
  acresToHa,
  toPerHa,
  toPerAcre,
  isWideInterval,
  type AgreementId,
} from '@/data/farm-rents'

const inputCls = 'w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring'
const moneyCls = `${inputCls} pl-8`

const num = (s: string) => {
  const n = parseFloat(String(s).replace(/[,£\s]/g, ''))
  return Number.isFinite(n) ? n : 0
}

type Unit = 'acre' | 'ha'
type RentMode = 'acre' | 'ha' | 'total' | 'month'

const AGREEMENT_IDS = Object.keys(AGREEMENTS) as AgreementId[]
const GROUPS = Array.from(new Set(RENT_BENCHMARKS.map((b) => b.group)))
const gbp0 = (n: number) => `£${Math.round(n).toLocaleString('en-GB')}`
const fmtArea = (n: number) => n.toLocaleString('en-GB', { maximumFractionDigits: 2 })

export default function LandRentPerAcreCalculator() {
  const [areaStr, setArea] = useUrlParam('area', '100')
  const [unitParam, setUnit] = useUrlParam('unit', 'acre')
  const [modeParam, setMode] = useUrlParam('mode', 'acre')
  const [rentStr, setRent] = useUrlParam('rent', '95')
  const [agreementParam, setAgreement] = useUrlParam('type', 'fbt')
  const [benchParam, setBench] = useUrlParam('bench', 'england')
  const [outputStr, setOutput] = useUrlParam('output', '')
  const [monthsStr, setMonths] = useUrlParam('months', '12')

  const unit: Unit = unitParam === 'ha' ? 'ha' : 'acre'
  const mode: RentMode = modeParam === 'ha' || modeParam === 'total' || modeParam === 'month' ? modeParam : 'acre'
  const agreement: AgreementId = (AGREEMENT_IDS as string[]).includes(agreementParam) ? (agreementParam as AgreementId) : 'fbt'
  const bench = RENT_BENCHMARKS.find((b) => b.id === benchParam) ?? RENT_BENCHMARKS[0]
  const benchValue = bench.perHa[agreement]

  const area = Math.max(0, num(areaStr))
  const hectares = unit === 'ha' ? area : acresToHa(area)
  const rentIn = Math.max(0, num(rentStr))
  const monthsIn = num(monthsStr)
  const months = monthsIn > 0 ? Math.min(12, monthsIn) : 12
  const rentPerHa = mode === 'ha' ? rentIn : mode === 'acre' ? toPerHa(rentIn) : mode === 'month' ? toPerHa(rentIn * months) : hectares > 0 ? rentIn / hectares : 0
  const outputIn = outputStr.trim() === '' ? 0 : Math.max(0, num(outputStr))
  // output is entered per acre or per hectare, the same unit as the area
  const outputPerHa = unit === 'ha' ? outputIn : toPerHa(outputIn)

  const r = useMemo(() => landRent({ hectares, rentPerHa, outputPerHa, benchmarkPerHa: benchValue ? benchValue[0] : 0 }), [hectares, rentPerHa, outputPerHa, benchValue])

  const rentLabel = mode === 'acre' ? 'Rent per acre a year' : mode === 'ha' ? 'Rent per hectare a year' : mode === 'month' ? 'Rent per acre a month' : 'Total rent a year'

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label htmlFor="lr-area" className="block text-sm font-medium mb-2">Area let</label>
          <div className="flex gap-2">
            <input id="lr-area" type="text" inputMode="decimal" value={areaStr} onChange={(e) => setArea(e.target.value)} className={inputCls} aria-label="Area let" />
            <select value={unit} onChange={(e) => setUnit(e.target.value)} className="rounded-xl border border-input bg-background px-3 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring" aria-label="Area unit">
              <option value="acre">acres</option>
              <option value="ha">hectares</option>
            </select>
          </div>
          <p className="text-xs text-muted-foreground mt-1">{unit === 'acre' ? `${fmtArea(r.hectares)} hectares` : `${fmtArea(r.acres)} acres`}</p>
        </div>
        <div>
          <label htmlFor="lr-rent" className="block text-sm font-medium mb-2">{rentLabel}</label>
          <div className="flex flex-wrap gap-2">
            <div className="relative flex-1 min-w-[6rem]">
              <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground font-medium">£</span>
              <input id="lr-rent" type="text" inputMode="decimal" value={rentStr} onChange={(e) => setRent(e.target.value)} className={moneyCls} aria-label={rentLabel} />
            </div>
            <select value={mode} onChange={(e) => setMode(e.target.value)} className="rounded-xl border border-input bg-background px-3 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring" aria-label="Rent entered as">
              <option value="acre">per acre</option>
              <option value="ha">per hectare</option>
              <option value="month">per acre a month</option>
              <option value="total">in total</option>
            </select>
          </div>
          <p className="text-xs text-muted-foreground mt-1">{mode === 'month' ? 'The rent for each month the land is let.' : 'The rent you pay, are offered or are asking, for a year. For a shorter let, the rent for the whole let.'}</p>
        </div>
        <div>
          <label htmlFor="lr-months" className="block text-sm font-medium mb-2">Months let in the year</label>
          <input id="lr-months" type="text" inputMode="decimal" value={monthsStr} onChange={(e) => setMonths(e.target.value)} className={inputCls} aria-label="Months let in the year" />
          <p className="text-xs text-muted-foreground mt-1">12 for a tenancy; fewer for a grazing season.</p>
        </div>
        <div>
          <label htmlFor="lr-type" className="block text-sm font-medium mb-2">Type of letting</label>
          <select id="lr-type" value={agreement} onChange={(e) => setAgreement(e.target.value)} className={inputCls} aria-label="Type of letting">
            {AGREEMENT_IDS.map((id) => <option key={id} value={id}>{AGREEMENTS[id]}</option>)}
          </select>
        </div>
        <div>
          <label htmlFor="lr-bench" className="block text-sm font-medium mb-2">Compare with Defra {RENTS_YEAR} average for</label>
          <select id="lr-bench" value={bench.id} onChange={(e) => setBench(e.target.value)} className={inputCls} aria-label={`Compare with Defra ${RENTS_YEAR} average for`}>
            {GROUPS.map((g) => (
              <optgroup key={g} label={g}>
                {RENT_BENCHMARKS.filter((b) => b.group === g).map((b) => <option key={b.id} value={b.id}>{b.label}</option>)}
              </optgroup>
            ))}
          </select>
        </div>
        <div className="sm:col-span-2">
          <label htmlFor="lr-output" className="block text-sm font-medium mb-2">Optional: farm output from the land, £ per {unit === 'ha' ? 'hectare' : 'acre'} a year</label>
          <div className="relative">
            <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground font-medium">£</span>
            <input id="lr-output" type="text" inputMode="decimal" value={outputStr} onChange={(e) => setOutput(e.target.value)} placeholder="e.g. crop sales" className={moneyCls} aria-label={`Farm output from the land per ${unit === 'ha' ? 'hectare' : 'acre'}`} />
          </div>
          <p className="text-xs text-muted-foreground mt-1">Yield times price for a crop, or livestock sales per {unit === 'ha' ? 'hectare' : 'acre'} for grazing, before costs. Shows rent as a share of output.</p>
        </div>
      </div>

      {r.hectares > 0 && r.perHa > 0 && (
        <div className="space-y-4 animate-fade-in-up">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="rounded-xl bg-muted/50 p-3 text-center"><p className="text-xs text-muted-foreground">Per acre</p><p className="text-lg font-bold">{formatCurrency(r.perAcre)}</p></div>
            <div className="rounded-xl bg-muted/50 p-3 text-center"><p className="text-xs text-muted-foreground">Per hectare</p><p className="text-lg font-bold">{formatCurrency(r.perHa)}</p></div>
            <div className="rounded-xl bg-primary/10 p-3 text-center"><p className="text-xs text-muted-foreground">{months < 12 ? `Total for ${fmtArea(months)} ${months === 1 ? 'month' : 'months'}` : 'Total a year'}</p><p className="text-lg font-bold">{formatCurrency(r.total)}</p></div>
            <div className="rounded-xl bg-muted/50 p-3 text-center"><p className="text-xs text-muted-foreground">Per month</p><p className="text-lg font-bold">{formatCurrency(r.total / months)}</p></div>
          </div>

          {benchValue ? (
            <div className="rounded-xl border border-border p-4 text-sm space-y-1">
              <p className="font-medium">
                Defra {RENTS_YEAR} average ({AGREEMENTS[agreement]}; {bench.label}): {gbp0(benchValue[0])} a hectare, {formatCurrency(toPerAcre(benchValue[0]))} an acre
              </p>
              <p>
                At that average this land would let for {formatCurrency(r.benchmarkTotal)} a year. Your rent is {formatCurrency(Math.abs(r.vsBenchmark))} {r.vsBenchmark >= 0 ? 'above' : 'below'} it
                {r.vsBenchmarkPct !== null ? ` (${r.vsBenchmarkPct >= 0 ? '+' : '−'}${Math.abs(r.vsBenchmarkPct * 100).toFixed(0)}%)` : ''}.
              </p>
              <p className="text-muted-foreground">
                Defra&apos;s 95% confidence interval for this average is {gbp0(benchValue[1])} to {gbp0(benchValue[2])} a hectare ({formatCurrency(toPerAcre(benchValue[1]))} to {formatCurrency(toPerAcre(benchValue[2]))} an acre).
                {isWideInterval(benchValue) ? ' That is a wide confidence interval, so treat the average as a rough guide.' : ''}
                {agreement === 'seasonal' ? (months < 10 ? ' Seasonal lets last 10 months on average, so a shorter one will often come out below this.' : '') : months < 12 ? ' The averages are yearly rents, so a short let will often come out below them.' : ''}
              </p>
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">No farm in Defra&apos;s {RENTS_YEAR} survey had this type of letting in this group, so there is no average. Pick another comparison.</p>
          )}

          {r.shareOfOutput !== null && (
            <div className="rounded-xl bg-muted/50 p-4 text-sm">
              <p>Output {formatCurrency(r.outputTotal)} a year. Rent takes <strong>{(r.shareOfOutput * 100).toFixed(1)}%</strong> of it, leaving {formatCurrency(r.outputTotal - r.total)} for every other cost and your margin.</p>
            </div>
          )}

          <p className="text-xs text-muted-foreground">England only. Averages are rents actually paid in the Farm Business Survey year March 2024 to February 2025, and some agreements include a house or buildings. Land quality, location, water, access and the lease terms move real rents a long way from any average.</p>

          <ShareRow params={{ area: String(area), unit, mode, rent: String(rentIn), type: agreement, bench: bench.id, output: outputStr.trim() === '' ? '' : String(outputIn), months: String(months) }} />
        </div>
      )}
    </div>
  )
}
