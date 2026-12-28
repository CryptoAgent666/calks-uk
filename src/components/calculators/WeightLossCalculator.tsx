import { useState, useMemo, useEffect } from 'react'
import { BMI_LOW, BMI_TOP, BMI_TOP_LOWER, stLb, ftInBoxes, stLbBoxes, metricBox } from '@/data/healthy-weight'
import { stLbToKg } from '@/data/weight-units'

type Unit = 'metric' | 'imperial'
type Sex = 'female' | 'male'
type Activity = 'sedentary' | 'light' | 'moderate' | 'active' | 'veryActive'

// Same factors as the calorie calculator
const ACTIVITY: Record<Activity, { factor: number; label: string }> = {
  sedentary: { factor: 1.2, label: 'Sedentary (little exercise)' },
  light: { factor: 1.375, label: 'Light (1 to 3 days a week)' },
  moderate: { factor: 1.55, label: 'Moderate (3 to 5 days a week)' },
  active: { factor: 1.725, label: 'Very active (6 to 7 days)' },
  veryActive: { factor: 1.9, label: 'Extra (physical job, athlete)' },
}
const RATES = [
  { kg: 0.25, label: '0.25 kg, about ½ lb (slower)' },
  { kg: 0.5, label: '0.5 kg, about 1 lb (NHS range)' },
  { kg: 0.75, label: '0.75 kg, about 1½ lb (NHS range)' },
  { kg: 1, label: '1 kg, about 2 lb (NHS top)' },
]
const KCAL_PER_KG = 7700
// Each kg lost lowers daily energy use by about 20 to 30 kcal (Hall and Kahan, Med Clin North Am 2018)
const SLOWDOWN_KCAL_PER_KG = 25
// NICE NG246 1.16.8: 800 to 1,200 kcal a day is a low-energy diet, for specialist services only
const FLOOR_KCAL = 1200
// NHS Better Health: "around 600 calories a day" is a safe and sustainable cut
const NHS_CUT_KCAL = 600

const kcal = (n: number) => Math.round(n).toLocaleString('en-GB')
const wholeWeeks = (w: number) => Math.ceil(w - 1e-9)

/** Weeks to lose `kg` while eating the same amount throughout, or null if weight levels off first. */
export function weeksOnSameIntake(kg: number, deficit: number): number | null {
  const share = (SLOWDOWN_KCAL_PER_KG * kg) / deficit
  if (share >= 0.95) return null
  return (-(KCAL_PER_KG / SLOWDOWN_KCAL_PER_KG) * Math.log(1 - share)) / 7
}

export interface Inputs { currentKg: number; targetKg: number; heightCm: number; age: number; sex: Sex; activity: Activity; rate: number }

export function assess({ currentKg: c, targetKg: t, heightCm: h, age, sex, activity, rate }: Inputs) {
  let error: string | null = null
  if (!(c >= 30 && c <= 300 && t >= 30 && t <= 300)) error = 'Enter current and target weights between 30 and 300 kg (4st 10lb to 47st 3lb).'
  else if (c <= t) error = 'Your target weight needs to be below your current weight.'
  else if (!(h >= 100 && h <= 250)) error = 'Enter your height, between 100 and 250 cm (3ft 4in to 8ft 2in), so your target can be checked against the healthy weight range.'
  else if (age > 0 && age < 18) error = 'This calculator is for adults. If you are under 18, talk to a GP or school nurse before trying to lose weight.'
  else if (!(age >= 18 && age <= 90)) error = 'Enter your age, from 18 to 90.'
  if (error) return { error, plan: null, underweight: false, tooLow: null, bmiNow: null, bmiTarget: null }

  const bmiNow = c / (h / 100) ** 2
  const bmiTarget = t / (h / 100) ** 2
  if (bmiTarget < BMI_LOW) return { error, plan: null, underweight: true, tooLow: null, bmiNow, bmiTarget }

  // Mifflin-St Jeor
  const need = (10 * c + 6.25 * h - 5 * age + (sex === 'male' ? 5 : -161)) * ACTIVITY[activity].factor
  const deficit = (rate * KCAL_PER_KG) / 7
  const intake = need - deficit
  if (intake < FLOOR_KCAL) {
    const slower = RATES.filter((r) => r.kg < rate && need - (r.kg * KCAL_PER_KG) / 7 >= FLOOR_KCAL).map((r) => r.kg)
    return { error, plan: null, underweight: false, tooLow: { need, slower }, bmiNow, bmiTarget }
  }

  const toLose = c - t
  // Keeping the weekly rate up means eating less as you get lighter: only offered while that stays above the floor
  const canHoldRate = intake - SLOWDOWN_KCAL_PER_KG * toLose >= FLOOR_KCAL
  const steady = weeksOnSameIntake(toLose, deficit)
  const span = (kg: number) => {
    const slow = weeksOnSameIntake(kg, deficit)
    return { fast: canHoldRate ? wholeWeeks(kg / rate) : null, slow: slow === null ? null : wholeWeeks(slow) }
  }
  return {
    error, underweight: false, tooLow: null, bmiNow, bmiTarget,
    plan: {
      startKg: c, need, deficit, intake, toLose, canHoldRate,
      ...span(toLose),
      levelsOffAt: steady === null ? c - deficit / SLOWDOWN_KCAL_PER_KG : null,
      milestones: [25, 50, 75, 100].map((pct) => ({ pct, weight: c - (toLose * pct) / 100, ...span((toLose * pct) / 100) })),
    },
  }
}

export const weeksText = (s: { fast: number | null; slow: number | null }) =>
  s.fast !== null && s.slow !== null ? (s.fast === s.slow ? `${s.fast}` : `${s.fast} to ${s.slow}`)
    : s.fast !== null ? `${s.fast} or more` : s.slow !== null ? `${s.slow}` : ''

const inputCls = 'w-full rounded-xl border border-input bg-background px-4 py-3 text-lg font-medium focus:outline-none focus:ring-2 focus:ring-ring'
const labelCls = 'block text-sm font-medium mb-2'
const toggleCls = (on: boolean) => `px-4 py-2.5 rounded-xl text-sm font-medium transition-colors border ${on ? 'bg-primary text-primary-foreground border-primary' : 'bg-muted border-border hover:bg-accent'}`
const warnCls = 'rounded-xl border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950 p-4 text-sm space-y-2'

function NumberField({ label, value, onChange, min, max, step = '1' }: { label: string; value: string; onChange: (v: string) => void; min: string; max: string; step?: string }) {
  return (
    <div>
      <label className={labelCls}>{label}</label>
      <input type="number" min={min} max={max} step={step} value={value} onChange={(e) => onChange(e.target.value)} className={inputCls} aria-label={label} />
    </div>
  )
}

export default function WeightLossCalculator() {
  const [unit, setUnit] = useState<Unit>('metric')
  const [currentKg, setCurrentKg] = useState('85')
  const [targetKg, setTargetKg] = useState('75')
  const [heightCm, setHeightCm] = useState('165')
  const [currentSt, setCurrentSt] = useState('13')
  const [currentLb, setCurrentLb] = useState('5')
  const [targetSt, setTargetSt] = useState('11')
  const [targetLb, setTargetLb] = useState('11')
  const [heightFt, setHeightFt] = useState('5')
  const [heightIn, setHeightIn] = useState('5')
  const [age, setAge] = useState('40')
  const [sex, setSex] = useState<Sex>('female')
  const [activity, setActivity] = useState<Activity>('light')
  const [rate, setRate] = useState('0.5')
  // Dates depend on today, so they are filled in after the page loads
  const [today, setToday] = useState<Date | null>(null)
  useEffect(() => { setToday(new Date()) }, [])

  const metric = unit === 'metric'
  const n = (s: string) => parseFloat(s) || 0
  // The unit typed in last. Its figures are carried over when the unit is changed, and the result is worked out from them
  const [typedIn, setTypedIn] = useState<Unit | null>(null)
  const fromMetric = (typedIn ?? unit) === 'metric'
  const ftCm = (n(heightFt) * 12 + n(heightIn)) * 2.54
  const currentStKg = stLbToKg(n(currentSt), n(currentLb))
  const targetStKg = stLbToKg(n(targetSt), n(targetLb))
  const edit = (set: (v: string) => void) => (v: string) => { set(v); setTypedIn(unit) }
  const changeUnit = (to: Unit) => {
    setUnit(to)
    if (!typedIn || typedIn === to) return
    if (to === 'imperial') {
      const [ft, inch] = ftInBoxes(n(heightCm)), [cs, cl] = stLbBoxes(n(currentKg)), [ts, tl] = stLbBoxes(n(targetKg))
      setHeightFt(ft); setHeightIn(inch); setCurrentSt(cs); setCurrentLb(cl); setTargetSt(ts); setTargetLb(tl)
    } else { setHeightCm(metricBox(ftCm)); setCurrentKg(metricBox(currentStKg)); setTargetKg(metricBox(targetStKg)) }
  }
  const nowKg = fromMetric ? n(currentKg) : currentStKg
  const goalKg = fromMetric ? n(targetKg) : targetStKg
  const cm = fromMetric ? n(heightCm) : ftCm
  const a = useMemo(() => assess({ currentKg: nowKg, targetKg: goalKg, heightCm: cm, age: n(age), sex, activity, rate: n(rate) }), [nowKg, goalKg, cm, age, sex, activity, rate])
  const p = a.plan
  const show = (kg: number) => (metric ? `${kg.toFixed(1)} kg` : stLb(kg))
  const dateIn = (weeks: number | null) => {
    if (!today || weeks === null) return null
    const d = new Date(today)
    d.setDate(d.getDate() + weeks * 7)
    return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })
  }
  const target = p ? show(p.milestones[3].weight) : ''
  const fastDate = p && dateIn(p.fast)
  const slowDate = p && dateIn(p.slow)

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-2">
        {(['metric', 'imperial'] as Unit[]).map((u) => (
          <button aria-pressed={unit === u} key={u} type="button" onClick={() => changeUnit(u)} className={toggleCls(unit === u)}>{u === 'metric' ? 'Kilograms and cm' : 'Stone and feet'}</button>
        ))}
      </div>

      {metric ? (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <NumberField label="Current weight (kg)" value={currentKg} onChange={edit(setCurrentKg)} min="30" max="300" step="0.1" />
          <NumberField label="Target weight (kg)" value={targetKg} onChange={edit(setTargetKg)} min="30" max="300" step="0.1" />
          <NumberField label="Height (cm)" value={heightCm} onChange={edit(setHeightCm)} min="100" max="250" />
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
          <NumberField label="Current weight (st)" value={currentSt} onChange={edit(setCurrentSt)} min="4" max="47" />
          <NumberField label="Current weight (lb)" value={currentLb} onChange={edit(setCurrentLb)} min="0" max="13.9" step="0.1" />
          <NumberField label="Target weight (st)" value={targetSt} onChange={edit(setTargetSt)} min="4" max="47" />
          <NumberField label="Target weight (lb)" value={targetLb} onChange={edit(setTargetLb)} min="0" max="13.9" step="0.1" />
          <NumberField label="Height (ft)" value={heightFt} onChange={edit(setHeightFt)} min="3" max="8" />
          <NumberField label="Height (in)" value={heightIn} onChange={edit(setHeightIn)} min="0" max="11.9" step="any" />
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label className={labelCls}>Sex (for the energy equation)</label>
          <div className="grid grid-cols-2 gap-2">
            {(['female', 'male'] as Sex[]).map((s) => (
              <button aria-pressed={sex === s} key={s} type="button" onClick={() => setSex(s)} className={toggleCls(sex === s)}>{s === 'female' ? 'Female' : 'Male'}</button>
            ))}
          </div>
        </div>
        <NumberField label="Age" value={age} onChange={setAge} min="18" max="90" />
        <div>
          <label className={labelCls}>Activity level</label>
          <select value={activity} onChange={(e) => setActivity(e.target.value as Activity)} className={`${inputCls} !text-base`} aria-label="Activity level">
            {(Object.keys(ACTIVITY) as Activity[]).map((k) => <option key={k} value={k}>{ACTIVITY[k].label}</option>)}
          </select>
        </div>
        <div>
          <label className={labelCls}>Weekly loss</label>
          <select value={rate} onChange={(e) => setRate(e.target.value)} className={`${inputCls} !text-base`} aria-label="Weekly loss">
            {RATES.map((r) => <option key={r.kg} value={r.kg}>{r.label}</option>)}
          </select>
        </div>
      </div>

      <div aria-live="polite" className="space-y-4">
        {a.error && <div role="alert" className="rounded-xl border border-border p-4 text-sm text-muted-foreground">{a.error}</div>}

        {a.underweight && a.bmiTarget !== null && (
          <div role="alert" className={warnCls}>
            {/* rounded down so a value just under the line never shows as 18.5 */}
            <p className="font-semibold">That target is a BMI of about {(Math.floor(a.bmiTarget * 10) / 10).toFixed(1)} at this height, which is underweight.</p>
            <p>An adult BMI under {BMI_LOW} counts as underweight, so no date or calorie figure is shown. If you are worried about your weight or the way you eat, please speak to a GP. Beat, the eating disorder charity, has confidential helplines: 0808 801 0677 (England), 0808 801 0432 (Scotland), 0808 801 0433 (Wales) and 0808 801 0434 (Northern Ireland).</p>
          </div>
        )}

        {a.tooLow && (
          <div role="alert" className={warnCls}>
            <p className="font-semibold">This rate would leave you under {kcal(FLOOR_KCAL)} kcal a day, so no plan is shown.</p>
            <p>You use an estimated {kcal(a.tooLow.need)} kcal a day. {a.tooLow.slower.length > 0
              ? `Losing ${a.tooLow.slower.map((r) => `${r} kg`).join(', ').replace(/, ([^,]+)$/, ' or $1')} a week keeps you at ${kcal(FLOOR_KCAL)} kcal or more.`
              : `None of the weekly rates here keeps you at ${kcal(FLOOR_KCAL)} kcal or more. A GP or practice nurse can help you find a safe way to lose weight, and being more active raises the amount you use.`}</p>
            <p>NICE says diets of 800 to 1,200 kcal a day should only be used with support from a specialist weight management service.</p>
          </div>
        )}

        {p && a.bmiNow !== null && a.bmiTarget !== null && (
          <div className="space-y-4 animate-fade-in-up">
            <div className="rounded-2xl bg-primary/10 p-6 text-center">
              <p className="text-sm text-muted-foreground">Time to reach {target}</p>
              <p className="text-3xl font-bold text-primary mt-1">{weeksText(p) ? `${weeksText(p)} weeks` : `Levels off near ${show(p.levelsOffAt ?? 0)}`}</p>
              {p.slow !== null && slowDate && (
                <p className="text-sm text-muted-foreground mt-1">
                  {p.fast !== null && p.fast !== p.slow ? `Between ${fastDate} and ${slowDate}` : `Around ${slowDate}`}
                </p>
              )}
              <p className="text-sm text-muted-foreground mt-1">{show(p.toLose)} to lose. BMI now {a.bmiNow.toFixed(1)}, at target {a.bmiTarget.toFixed(1)}</p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="rounded-xl bg-muted/50 p-4 text-center"><p className="text-xs text-muted-foreground">Calories to start on</p><p className="text-lg font-bold">{kcal(p.intake)} kcal a day</p></div>
              <div className="rounded-xl bg-muted/50 p-4 text-center"><p className="text-xs text-muted-foreground">Daily calorie deficit</p><p className="text-lg font-bold">{kcal(p.deficit)} kcal</p></div>
              <div className="rounded-xl bg-muted/50 p-4 text-center"><p className="text-xs text-muted-foreground">You use now (estimate)</p><p className="text-lg font-bold">{kcal(p.need)} kcal a day</p></div>
            </div>
            <div className="rounded-xl border border-border p-4 text-sm text-muted-foreground space-y-2">
              <p>Weight loss slows, because a lighter body uses less: about {SLOWDOWN_KCAL_PER_KG} kcal a day less for each kilogram lost. {p.slow !== null
                ? `Eating ${kcal(p.intake)} kcal all the way takes about ${p.slow} weeks.`
                : `Eating ${kcal(p.intake)} kcal all the way, your weight would level off at about ${show(p.levelsOffAt ?? 0)}, so the plan needs reworking as you go.`} {p.canHoldRate
                ? `Reaching it in ${p.fast} weeks means trimming your calories as you get lighter.`
                : `Trimming further to keep the pace up would take you under ${kcal(FLOOR_KCAL)} kcal a day, so the faster date is not shown.`}</p>
              {p.deficit > NHS_CUT_KCAL && <p className="font-medium text-foreground">This rate cuts more than the {NHS_CUT_KCAL} or so calories a day the NHS calls safe and sustainable. A slower rate is easier to keep to.</p>}
              {a.bmiNow < 25 && <p className="font-medium text-foreground">Your BMI is already in the healthy range of {BMI_LOW} to {BMI_TOP}{a.bmiNow > BMI_TOP_LOWER ? ` (up to ${BMI_TOP_LOWER} for people of South Asian, Chinese, other Asian, Middle Eastern, Black African or African-Caribbean family background)` : ''}, so you may not need to lose weight for your health.</p>}
              {a.bmiNow >= 25 && <p>The NHS says losing 5 to 10% of your body weight can improve your health. For you that is {show(p.startKg * 0.05)} to {show(p.startKg * 0.1)}.</p>}
            </div>
            <div>
              <h3 className="text-sm font-semibold mb-2">Milestones</h3>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {p.milestones.map((m) => (
                  <div key={m.pct} className="rounded-xl border border-border p-3 text-center">
                    <p className="text-xs text-muted-foreground">{m.pct}% done</p>
                    <p className="text-sm font-bold">{show(m.weight)}</p>
                    {weeksText(m) && <p className="text-xs text-muted-foreground">Week {weeksText(m)}</p>}
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>

      <div className="rounded-xl border border-border p-4 text-sm text-muted-foreground space-y-2">
        <p>For adults only. Do not use this if you are pregnant or breastfeeding, or have or have had an eating disorder. Talk to a GP first if you have a medical condition, or take medicine for diabetes or blood pressure, as the dose may need to change as you lose weight.</p>
        <p>Beat, the eating disorder charity, has confidential helplines: 0808 801 0677 (England), 0808 801 0432 (Scotland), 0808 801 0433 (Wales) and 0808 801 0434 (Northern Ireland).</p>
      </div>
    </div>
  )
}
