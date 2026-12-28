import { useState, useMemo } from 'react'
import { formatCurrency } from '@/utils'

type BoilerType = 'combi' | 'system' | 'regular'
type OldEfficiency = 'old' | 'medium' | 'good'

// Fitted, like for like. Combi: between the published 2026 averages of about £2,300 (Heatable) and £3,000 (Checkatrade).
// System and regular: about £3,000 in Checkatrade's March 2026 guide. A new cylinder is extra.
const INSTALL_COSTS: Record<BoilerType, number> = { combi: 2800, system: 3000, regular: 3000 }
const EFFICIENCY: Record<OldEfficiency, number> = { old: 65, medium: 78, good: 85 }
const NEW_EFFICIENCY = 94
// Gas standing charge at the Ofgem cap from 1 Oct 2026: 29.68p a day x 365 = £108.33 (incl. 5% VAT).
// It is paid whatever the boiler, so the efficiency saving applies only to the unit-rate part.
const DEFAULT_STANDING_CHARGE = 108

function calculate(boilerType: BoilerType, oldEff: OldEfficiency, annualGasBill: number, standingCharge = DEFAULT_STANDING_CHARGE, quote = 0) {
  const oldEffPct = EFFICIENCY[oldEff]
  const savingPct = (1 - oldEffPct / NEW_EFFICIENCY) * 100
  const unitCost = Math.max(0, annualGasBill - standingCharge)
  const annualSaving = unitCost * (savingPct / 100)
  const installCost = quote > 0 ? quote : INSTALL_COSTS[boilerType]
  const payback = annualSaving > 0 ? installCost / annualSaving : 0
  const saving10yr = annualSaving * 10 - installCost

  const newBill = annualGasBill - annualSaving

  return { oldEffPct, newEff: NEW_EFFICIENCY, savingPct, unitCost, annualSaving, newBill, installCost, payback, saving10yr }
}

export default function BoilerReplacementCalculator() {
  const [type, setType] = useState<BoilerType>('combi')
  const [oldEff, setOldEff] = useState<OldEfficiency>('old')
  const [gasBill, setGasBill] = useState('800')
  const [standing, setStanding] = useState(String(DEFAULT_STANDING_CHARGE))
  const [quote, setQuote] = useState('')

  const g = parseFloat(gasBill.replace(/[£,\s]/g, '')) || 0
  const sc = parseFloat(standing.replace(/[£,\s]/g, '')) || 0
  const q = parseFloat(quote.replace(/[£,\s]/g, '')) || 0
  const missing = gasBill.trim() === '' || standing.trim() === '' // blank is not £0
  const result = useMemo(() => calculate(type, oldEff, g, sc, q), [type, oldEff, g, sc, q])

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
        <div><label className="block text-sm font-medium mb-2">Boiler Type</label><select value={type} onChange={(e) => setType(e.target.value as BoilerType)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring" aria-label="Boiler Type"><option value="combi">Combi</option><option value="system">System</option><option value="regular">Regular</option></select></div>
        <div className="sm:col-span-2"><label className="block text-sm font-medium mb-2">Current Boiler</label><select value={oldEff} onChange={(e) => setOldEff(e.target.value as OldEfficiency)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring" aria-label="Current Boiler"><option value="old">Non-condensing, pre-2005 (~65%)</option><option value="medium">Early or ageing condensing (~78%)</option><option value="good">Condensing, 2013 or later (~85%)</option></select></div>
        <div><label className="block text-sm font-medium mb-2">Annual Gas Bill</label><div className="relative"><span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">£</span><input type="text" inputMode="numeric" value={gasBill} onChange={(e) => setGasBill(e.target.value)} className="w-full rounded-xl border border-input bg-background px-8 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Annual Gas Bill" /></div></div>
        <div><label className="block text-sm font-medium mb-2">Gas Standing Charge (£/yr)</label><div className="relative"><span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">£</span><input type="text" inputMode="numeric" value={standing} onChange={(e) => setStanding(e.target.value)} className="w-full rounded-xl border border-input bg-background px-8 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Gas Standing Charge (£/yr)" /></div></div>
        <div><label htmlFor="boiler-quote" className="block text-sm font-medium mb-2">Your Quote (optional)</label><div className="relative"><span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">£</span><input id="boiler-quote" type="text" inputMode="numeric" value={quote} placeholder={String(INSTALL_COSTS[type])} onChange={(e) => setQuote(e.target.value)} className="w-full rounded-xl border border-input bg-background px-8 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring" /></div></div>
      </div>

      {missing && <p className="text-sm text-muted-foreground" role="status">Enter your annual gas bill and its standing charge to see the saving and the payback time.</p>}
      {!missing && <div className="space-y-4 animate-fade-in-up">
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="rounded-xl bg-destructive/10 p-4 text-center"><p className="text-xs text-muted-foreground">{q > 0 ? 'Your Quote' : 'Typical Cost Fitted'}</p><p className="text-xl font-bold text-destructive">{formatCurrency(result.installCost)}</p></div>
          <div className="rounded-xl bg-green-100 dark:bg-green-950 p-4 text-center"><p className="text-xs text-muted-foreground">Annual Saving</p><p className="text-xl font-bold text-green-700 dark:text-green-400">{formatCurrency(result.annualSaving)}</p></div>
          <div className="rounded-xl bg-muted/50 p-4 text-center"><p className="text-xs text-muted-foreground">Payback</p><p className="text-lg font-bold">{result.payback > 0 ? `${result.payback.toFixed(1)} years` : "No saving"}</p></div>
          <div className="rounded-xl bg-muted/50 p-4 text-center"><p className="text-xs text-muted-foreground">10yr Net Saving</p><p className={`text-lg font-bold ${result.saving10yr > 0 ? 'text-green-600' : 'text-destructive'}`}>{formatCurrency(result.saving10yr)}</p></div>
        </div>
        <div className="rounded-xl border border-border p-4 text-sm text-muted-foreground">
          <p>Old boiler: ~{result.oldEffPct}% efficient. New A-rated: ~{result.newEff}%. The new boiler burns ~{result.savingPct.toFixed(0)}% less gas for the same heat. The {result.newEff}% is a rated figure: a 2024 government assessment assumes about 84% in real homes, from field trials, so your saving may be smaller.{oldEff === 'good' ? ' That is no better than the 85% assumed for your boiler, so a new one may save you nothing.' : ''}</p>
          <p className="mt-1">The saving applies to the {formatCurrency(result.unitCost)} spent on gas units, not the standing charge, which you pay whatever the boiler. New annual bill: about {formatCurrency(result.newBill)}. Default standing charge: 29.68p a day at the Ofgem cap from 1 October 2026.</p>
          {q <= 0 && <p className="mt-1">The cost is a typical price for a straight swap.{type === 'combi' ? ' Published averages for a fitted gas combi in 2026 are about £2,300 to £3,000.' : ' Checkatrade put a new system or regular boiler at about £3,000 fitted in March 2026. A new hot water cylinder is extra.'} Type in your own quote for a better answer.</p>}
        </div>
      </div>}
    </div>
  )
}
