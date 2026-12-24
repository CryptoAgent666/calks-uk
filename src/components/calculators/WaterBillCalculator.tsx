import { useState, useMemo } from 'react'
import { formatCurrency } from '@/utils'
import { BOTH_SERVICES, WATER_ONLY, EW_AVERAGE, SCOTTISH_CHARGES, TYPICAL_METERED, WATER_YEAR, type ScottishBand } from '@/data/water-bills'

type BillingType = 'metered' | 'unmetered' | 'scotland'

// Council Tax's single-adult discount also comes off the Scottish Water charges on the same bill.
const SCOTTISH_SINGLE_DISCOUNT = 0.25

export interface UnmeteredRates {
  waterRatePerPound: number // £ per £1 of rateable value, from the company's charges scheme
  sewerageRatePerPound: number
  waterStanding: number // £/year
  sewerageStanding: number
}

/** Average bills for the chosen companies. '' means the England and Wales average. */
export function areaAverage(waterId: string, sewerageId: string) {
  const both = BOTH_SERVICES.find((c) => c.id === waterId)
  const water = both?.water ?? WATER_ONLY.find((c) => c.id === waterId)?.water ?? EW_AVERAGE.water
  const sewerage = BOTH_SERVICES.find((c) => c.id === sewerageId)?.sewerage ?? EW_AVERAGE.sewerage
  const combined = both && waterId === sewerageId ? both.combined : !waterId && !sewerageId ? EW_AVERAGE.combined : water + sewerage
  return { water, sewerage, combined }
}

// The typical rates are scaled by how the chosen company's average bill compares with the national average.
export function calculateMetered(people: number, waterId = '', sewerageId = '') {
  const dailyLitres = people * TYPICAL_METERED.litresPerPersonDay
  const annualM3 = (dailyLitres * 365) / 1000
  const area = areaAverage(waterId, sewerageId)
  const waterCharge = (annualM3 * TYPICAL_METERED.waterPerM3 + TYPICAL_METERED.waterStanding) * (area.water / EW_AVERAGE.water)
  const sewerageCharge = (annualM3 * TYPICAL_METERED.seweragePerM3 + TYPICAL_METERED.sewerageStanding) * (area.sewerage / EW_AVERAGE.sewerage)
  const total = waterCharge + sewerageCharge
  return { total, waterCharge, sewerageCharge, monthly: total / 12, dailyLitres, annualM3 }
}

// Unmetered: rateable value x the company's rate per £ of RV, plus any standing charges.
// There is no national rate, so nothing is estimated until the company's rates are entered.
export function calculateUnmetered(rateableValue: number, rates: UnmeteredRates) {
  const hasRates = rates.waterRatePerPound > 0 || rates.sewerageRatePerPound > 0
  const waterCharge = rateableValue * rates.waterRatePerPound + rates.waterStanding
  const sewerageCharge = rateableValue * rates.sewerageRatePerPound + rates.sewerageStanding
  const total = waterCharge + sewerageCharge
  return { hasRates, total, waterCharge, sewerageCharge, monthly: total / 12 }
}

export function calculateScotland(band: ScottishBand, singleAdult: boolean) {
  const k = singleAdult ? 1 - SCOTTISH_SINGLE_DISCOUNT : 1
  const waterCharge = SCOTTISH_CHARGES[band].water * k
  const sewerageCharge = SCOTTISH_CHARGES[band].sewerage * k
  const total = waterCharge + sewerageCharge
  return { total, waterCharge, sewerageCharge, monthly: total / 12 }
}

const inputClass = 'w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring'
const num = (s: string) => Math.max(0, parseFloat(s) || 0)

export default function WaterBillCalculator() {
  const [type, setType] = useState<BillingType>('metered')
  const [people, setPeople] = useState('3')
  const [waterId, setWaterId] = useState('')
  const [sewerageId, setSewerageId] = useState('')
  const [band, setBand] = useState<ScottishBand>('D')
  const [singleAdult, setSingleAdult] = useState(false)
  const [rv, setRv] = useState('200')
  const [waterRate, setWaterRate] = useState('')
  const [sewerageRate, setSewerageRate] = useState('')
  const [waterStanding, setWaterStanding] = useState('')
  const [sewerageStanding, setSewerageStanding] = useState('')

  const p = Math.min(20, Math.max(0, parseInt(people) || 0))
  const metered = useMemo(() => calculateMetered(p, waterId, sewerageId), [p, waterId, sewerageId])
  const scotland = useMemo(() => calculateScotland(band, singleAdult), [band, singleAdult])
  const area = areaAverage(waterId, sewerageId)
  const isWaterOnly = WATER_ONLY.some((c) => c.id === waterId)
  const chosen = waterId !== '' || sewerageId !== ''

  // Most companies do both jobs; where only the water is separate, the reader picks who takes the sewage
  const chooseWater = (id: string) => {
    setWaterId(id)
    setSewerageId(BOTH_SERVICES.some((c) => c.id === id) ? id : '')
  }
  const unmetered = useMemo(() => calculateUnmetered(num(rv), {
    waterRatePerPound: num(waterRate), sewerageRatePerPound: num(sewerageRate),
    waterStanding: num(waterStanding), sewerageStanding: num(sewerageStanding),
  }), [rv, waterRate, sewerageRate, waterStanding, sewerageStanding])
  const result = type === 'metered' ? metered : type === 'scotland' ? scotland : unmetered
  const showResult = type === 'unmetered' ? unmetered.hasRates : type === 'scotland' || p > 0

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-3 gap-2">
        {([['metered', 'Metered'], ['unmetered', 'Unmetered'], ['scotland', 'Scotland']] as [BillingType, string][]).map(([id, label]) => (
          <button key={id} type="button" aria-pressed={type === id} onClick={() => setType(id)} className={`px-2 py-2.5 rounded-xl text-sm font-medium border transition-colors ${type === id ? 'bg-primary text-primary-foreground border-primary' : 'bg-muted border-border hover:bg-accent'}`}>{label}</button>
        ))}
      </div>

      {type === 'scotland' ? (
        <div className="space-y-4">
          <div>
            <label htmlFor="water-band" className="block text-sm font-medium mb-2">Council Tax band</label>
            <select id="water-band" value={band} onChange={(e) => setBand(e.target.value as ScottishBand)} className={inputClass}>
              {(Object.keys(SCOTTISH_CHARGES) as ScottishBand[]).map((b) => <option key={b} value={b}>Band {b}</option>)}
            </select>
          </div>
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={singleAdult} onChange={(e) => setSingleAdult(e.target.checked)} className="h-5 w-5" />Only one adult lives here (25% discount)</label>
        </div>
      ) : type === 'metered' ? (
        <div className="space-y-4">
          <div>
            <label htmlFor="water-company" className="block text-sm font-medium mb-2">Water company</label>
            <select id="water-company" value={waterId} onChange={(e) => chooseWater(e.target.value)} className={inputClass}>
              <option value="">England and Wales average</option>
              <optgroup label="Water and sewerage">{BOTH_SERVICES.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</optgroup>
              <optgroup label="Water only">{WATER_ONLY.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</optgroup>
            </select>
          </div>
          {isWaterOnly && (
            <div>
              <label htmlFor="sewerage-company" className="block text-sm font-medium mb-2">Sewerage company</label>
              <select id="sewerage-company" value={sewerageId} onChange={(e) => setSewerageId(e.target.value)} className={inputClass}>
                <option value="">Not sure: use the average</option>
                {BOTH_SERVICES.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
              <p className="text-xs text-muted-foreground mt-1">This company supplies water only. Your bill names the company that takes away waste water.</p>
            </div>
          )}
          <div><label className="block text-sm font-medium mb-2">People in Household</label><input type="number" min="1" max="10" value={people} onChange={(e) => setPeople(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 text-lg font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="People in Household" /><p className="text-xs text-muted-foreground mt-1">Average usage: {TYPICAL_METERED.litresPerPersonDay} litres/person/day</p></div>
        </div>
      ) : (
        <div className="space-y-4">
          <div><label className="block text-sm font-medium mb-2">Rateable Value (£)</label><input type="number" min="0" max="2000" value={rv} onChange={(e) => setRv(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 text-lg font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Rateable Value (£)" /><p className="text-xs text-muted-foreground mt-1">Find on your water bill</p></div>
          <p className="text-sm text-muted-foreground">Unmetered charges are your rateable value multiplied by your company's rate per £1 of rateable value, plus any standing charge. There is no national rate, so enter the figures from your company's charges scheme or bill.</p>
          <div className="grid grid-cols-2 gap-4">
            <div><label className="block text-sm font-medium mb-2">Water rate (£ per £1 RV)</label><input type="number" min="0" step="0.0001" value={waterRate} onChange={(e) => setWaterRate(e.target.value)} className={inputClass} aria-label="Water rate in pounds per pound of rateable value" /></div>
            <div><label className="block text-sm font-medium mb-2">Sewerage rate (£ per £1 RV)</label><input type="number" min="0" step="0.0001" value={sewerageRate} onChange={(e) => setSewerageRate(e.target.value)} className={inputClass} aria-label="Sewerage rate in pounds per pound of rateable value" /></div>
            <div><label className="block text-sm font-medium mb-2">Water standing charge (£/year)</label><input type="number" min="0" value={waterStanding} onChange={(e) => setWaterStanding(e.target.value)} className={inputClass} aria-label="Water standing charge per year" /></div>
            <div><label className="block text-sm font-medium mb-2">Sewerage standing charge (£/year)</label><input type="number" min="0" value={sewerageStanding} onChange={(e) => setSewerageStanding(e.target.value)} className={inputClass} aria-label="Sewerage standing charge per year" /></div>
          </div>
        </div>
      )}

      <div className="space-y-4 animate-fade-in-up">
        {showResult ? (
          <>
            <div className="rounded-2xl bg-blue-100 dark:bg-blue-950 p-6 text-center">
              <p className="text-sm text-muted-foreground">Estimated Annual Water Bill</p>
              <p className="text-3xl font-bold text-blue-700 dark:text-blue-400 mt-1">{formatCurrency(result.total)}</p>
              <p className="text-sm text-muted-foreground mt-1">{formatCurrency(result.monthly)}/month</p>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-xl bg-muted/50 p-4 text-center"><p className="text-xs text-muted-foreground">Water Supply</p><p className="text-lg font-bold">{formatCurrency(result.waterCharge)}</p></div>
              <div className="rounded-xl bg-muted/50 p-4 text-center"><p className="text-xs text-muted-foreground">Sewerage</p><p className="text-lg font-bold">{formatCurrency(result.sewerageCharge)}</p></div>
            </div>
          </>
        ) : (
          <div className="rounded-2xl bg-muted/50 p-6 text-center text-sm text-muted-foreground">{type === 'metered' ? 'Enter at least 1 person.' : `Enter your company's rate per £1 of rateable value to see the unmetered bill.`}</div>
        )}
        <div className="rounded-xl border border-border p-4 text-sm text-muted-foreground">
          {type === 'metered' && <p>Estimated usage: {metered.dailyLitres} litres/day ({metered.annualM3.toFixed(0)} m³/year)</p>}
          {type === 'metered' && <p className="mt-1">{chosen ? `Typical metered rates, scaled to your company's average bill. The company's own tariff will differ.` : `Metered rates are typical England and Wales figures; choose your water company for a closer estimate.`}</p>}
          {type === 'scotland' && <p>Scottish Water charges for {WATER_YEAR}, the same across Scotland. The council collects them with Council Tax, so they are due even if Council Tax Reduction covers the rest of the bill.</p>}
          {type !== 'scotland' && <p className="mt-1">{chosen ? 'Average bill in this area' : 'England and Wales average bill'} for {WATER_YEAR}, metered and unmetered together: {formatCurrency(area.combined)} ({formatCurrency(area.water)} water, {formatCurrency(area.sewerage)} sewerage), Water UK forecast.</p>}
        </div>
      </div>
    </div>
  )
}
