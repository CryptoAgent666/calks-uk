import { useState, useMemo } from 'react'
import { formatCurrency } from '@/utils'

const GAS_RATE = 10.96 // p/kWh Ofgem price cap 1 Jan–31 Mar 2027, incl. 5% VAT
const GAS_STANDING = 29.65 // p/day

type MeterUnit = 'kwh' | 'm3' | 'ft3'

// gov.uk method: cubic metres x calorific value x 1.02264, divided by 3.6. One imperial unit (100 cubic feet) is 2.83 cubic metres.
function toKwh(amount: number, unit: MeterUnit, calorificValue: number) {
  if (unit === 'kwh') return amount
  return (amount * (unit === 'ft3' ? 2.83 : 1) * calorificValue * 1.02264) / 3.6
}

function calculate(kwh: number, rate: number, standing: number, days: number) {
  const unitCost = kwh * (rate / 100)
  const standingCost = (standing * days) / 100
  const total = unitCost + standingCost
  return { unitCost, standingCost, total, monthly: total / 12, daily: days > 0 ? total / days : 0 }
}

const toNumber = (v: string) => Math.max(0, parseFloat(v.replace(/[£,\s]/g, '')) || 0)

export default function GasCostCalculator() {
  const [kwh, setKwh] = useState('9500')
  const [unit, setUnit] = useState<MeterUnit>('kwh')
  const [calorificValue, setCalorificValue] = useState('39.5')
  const [days, setDays] = useState('365')
  const [rate, setRate] = useState(GAS_RATE.toString())
  const [standing, setStanding] = useState(GAS_STANDING.toString())

  const k = toKwh(toNumber(kwh), unit, toNumber(calorificValue))
  const r = parseFloat(rate) || 0
  const s = parseFloat(standing) || 0
  const d = toNumber(days)
  const fullYear = d === 365
  const missing = [kwh, days, rate, standing, ...(unit === 'kwh' ? [] : [calorificValue])].some((v) => v.trim() === '') // blank is not 0
  const result = useMemo(() => calculate(k, r, s, d), [k, r, s, d])

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label htmlFor="gas-used" className="block text-sm font-medium mb-2">Gas used</label>
          <div className="flex gap-2">
            <input id="gas-used" type="text" inputMode="decimal" value={kwh} onChange={(e) => setKwh(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring" />
            <select value={unit} onChange={(e) => setUnit(e.target.value as MeterUnit)} aria-label="Gas unit" className="rounded-xl border border-input bg-background px-3 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"><option value="kwh">kWh</option><option value="m3">m³</option><option value="ft3">100 ft³</option></select>
          </div>
          <p className="text-xs text-muted-foreground mt-1">{unit === 'kwh' ? 'Ofgem typical: 9,500 kWh a year' : kwh.trim() === '' ? 'Units used, from your meter' : `That is ${Math.round(k).toLocaleString('en-GB')} kWh`}</p>
        </div>
        <div><label htmlFor="gas-days" className="block text-sm font-medium mb-2">Days covered</label><input id="gas-days" type="text" inputMode="numeric" value={days} onChange={(e) => setDays(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring" /><p className="text-xs text-muted-foreground mt-1">365 for a year, or the days between two readings</p></div>
        {unit !== 'kwh' && <div><label htmlFor="gas-cv" className="block text-sm font-medium mb-2">Calorific value</label><input id="gas-cv" type="text" inputMode="decimal" value={calorificValue} onChange={(e) => setCalorificValue(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring" /><p className="text-xs text-muted-foreground mt-1">On your bill, normally 38 to 41</p></div>}
        <div><label className="block text-sm font-medium mb-2">Unit Rate (p/kWh)</label><input type="number" min="0" max="20" step="0.01" value={rate} onChange={(e) => setRate(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Unit Rate (p/kWh)" /></div>
        <div><label className="block text-sm font-medium mb-2">Standing Charge (p/day)</label><input type="number" min="0" max="100" step="0.01" value={standing} onChange={(e) => setStanding(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Standing Charge (p/day)" /></div>
      </div>

      {missing && <p className="text-sm text-muted-foreground" role="status">Fill in every box to see the bill. If your tariff has no standing charge, enter 0.</p>}
      {!missing && d > 0 && result.total > 0 && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 animate-fade-in-up">
          <div className="rounded-xl bg-blue-100 dark:bg-blue-950 p-4 text-center"><p className="text-xs text-muted-foreground">{fullYear ? 'Annual Gas Bill' : `Bill for ${d} Days`}</p><p className="text-xl font-bold text-blue-700 dark:text-blue-400">{formatCurrency(result.total)}</p></div>
          <div className="rounded-xl bg-muted/50 p-4 text-center"><p className="text-xs text-muted-foreground">{fullYear ? 'Monthly' : 'Per Day'}</p><p className="text-lg font-bold">{formatCurrency(fullYear ? result.monthly : result.daily)}</p></div>
          <div className="rounded-xl bg-muted/50 p-4 text-center"><p className="text-xs text-muted-foreground">Unit Cost</p><p className="text-lg font-bold">{formatCurrency(result.unitCost)}</p></div>
          <div className="rounded-xl bg-muted/50 p-4 text-center"><p className="text-xs text-muted-foreground">Standing Charge</p><p className="text-lg font-bold">{formatCurrency(result.standingCost)}</p></div>
        </div>
      )}
    </div>
  )
}
