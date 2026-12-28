import { useState, useMemo } from 'react'
import { stLbToKg } from '@/data/weight-units'

import { stLb, ftInBoxes, stLbBoxes, metricBox } from '@/data/healthy-weight'

type Gender = 'male' | 'female'
type Activity = 'sedentary' | 'light' | 'moderate' | 'active' | 'veryActive'

const ACTIVITY_MULTIPLIERS: Record<Activity, number> = {
  sedentary: 1.2, light: 1.375, moderate: 1.55, active: 1.725, veryActive: 1.9,
}

function calculate(gender: Gender, age: number, heightCm: number, weightKg: number, activity: Activity) {
  // Mifflin-St Jeor
  let bmr: number
  if (gender === 'male') bmr = 10 * weightKg + 6.25 * heightCm - 5 * age + 5
  else bmr = 10 * weightKg + 6.25 * heightCm - 5 * age - 161

  const tdee = bmr * ACTIVITY_MULTIPLIERS[activity]

  const loseSlow = Math.round(tdee - 250)
  const loseFast = Math.round(tdee - 500)
  // NICE NG246: 800-1,200 kcal/day = low-energy diet, under 800 = very-low-energy diet (specialist support only)
  const lowest = Math.min(loseSlow, loseFast)
  const warning: 'none' | 'low' | 'veryLow' = lowest < 800 ? 'veryLow' : lowest < 1200 ? 'low' : 'none'

  // Targets are for adults only: the equation was derived on adults, and NICE NG246 advises against
  // diet-only approaches for children and young people. Adults with a BMI under 18.5 get no loss targets.
  const bmi = weightKg / Math.pow(heightCm / 100, 2)
  const under18 = age < 18
  const underweight = !under18 && bmi < 18.5

  return {
    // Physical activity levels: SACN, Dietary Reference Values for Energy (2011), quartiles and median
    sacn: [1.49, 1.63, 1.78].map((pal) => Math.round(bmr * pal).toLocaleString('en-GB')), factor: ACTIVITY_MULTIPLIERS[activity],
    bmr: Math.round(bmr), tdee: Math.round(tdee),
    loseSlow, loseFast,
    gain: Math.round(tdee + 500),
    warning, bmi, under18, underweight,
  }
}

export default function CalorieCalculator() {
  const [gender, setGender] = useState<Gender>('male')
  const [age, setAge] = useState('30')
  const [height, setHeight] = useState('175')
  const [weight, setWeight] = useState('75')
  const [unit, setUnit] = useState<'metric' | 'imperial'>('metric')
  const [heightFt, setHeightFt] = useState('5')
  const [heightIn, setHeightIn] = useState('9')
  const [weightSt, setWeightSt] = useState('11')
  const [weightLb, setWeightLb] = useState('11')
  const [activity, setActivity] = useState<Activity>('moderate')

  const a = parseInt(age) || 0
  const metric = unit === 'metric'
  const num = (v: string) => parseFloat(v) || 0
  // The unit typed in last. Its figures are carried over when the unit is changed, and the result is worked out from them
  const [typedIn, setTypedIn] = useState<'metric' | 'imperial' | null>(null)
  const cmFromFt = (num(heightFt) * 12 + num(heightIn)) * 2.54
  const kgFromSt = stLbToKg(num(weightSt), num(weightLb))
  const fromMetric = (typedIn ?? unit) === 'metric'
  const h = fromMetric ? num(height) : cmFromFt
  const w = fromMetric ? num(weight) : kgFromSt
  const edit = (set: (v: string) => void, value: string) => { set(value); setTypedIn(unit) }
  const changeUnit = (to: 'metric' | 'imperial') => {
    setUnit(to)
    if (!typedIn || typedIn === to) return
    if (to === 'imperial') {
      const [ft, inch] = ftInBoxes(num(height)), [st, lb] = stLbBoxes(num(weight))
      setHeightFt(ft); setHeightIn(inch); setWeightSt(st); setWeightLb(lb)
    } else { setHeight(metricBox(cmFromFt)); setWeight(metricBox(kgFromSt)) }
  }
  const inRange = a <= 120 && h >= 50 && h <= 250 && w >= 20 && w <= 300
  const result = useMemo(() => (a > 0 && inRange) ? calculate(gender, a, h, w, activity) : null, [gender, a, h, w, activity, inRange])

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-2">
        {(['male', 'female'] as Gender[]).map((g) => (
          <button aria-pressed={gender === g} key={g} onClick={() => setGender(g)} className={`px-4 py-2.5 rounded-xl text-sm font-medium transition-colors border ${gender === g ? 'bg-primary text-primary-foreground border-primary' : 'bg-muted border-border hover:bg-accent'}`}>{g === 'male' ? 'Male' : 'Female'}</button>
        ))}
      </div>

      <div className="grid grid-cols-2 gap-2">
        {(['metric', 'imperial'] as const).map((u) => (
          <button aria-pressed={unit === u} key={u} type="button" onClick={() => changeUnit(u)} className={`px-4 py-2.5 rounded-xl text-sm font-medium transition-colors border ${unit === u ? 'bg-primary text-primary-foreground border-primary' : 'bg-muted border-border hover:bg-accent'}`}>{u === 'metric' ? 'Kilograms and cm' : 'Stone and feet'}</button>
        ))}
      </div>

      <div className={`grid ${metric ? 'grid-cols-1' : 'grid-cols-2'} sm:grid-cols-3 gap-4`}>
        <div className={metric ? '' : 'col-span-2 sm:col-span-1'}><label className="block text-sm font-medium mb-2">Age</label><input type="number" min="1" max="120" value={age} onChange={(e) => setAge(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Age" /></div>
        {!metric && ([['Height (ft)', heightFt, setHeightFt, '8'], ['Height (in)', heightIn, setHeightIn, '11.5'], ['Weight (st)', weightSt, setWeightSt, '47'], ['Weight (lb)', weightLb, setWeightLb, '13.9']] as const).map(([label, value, set, max]) => (
          <div key={label}><label className="block text-sm font-medium mb-2">{label}</label><input type="number" min="0" max={max} step="any" value={value} onChange={(e) => edit(set, e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring" aria-label={label} /></div>
        ))}
        {metric && <><div><label className="block text-sm font-medium mb-2">Height (cm)</label><input type="number" min="50" max="250" value={height} onChange={(e) => edit(setHeight, e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Height (cm)" /></div>
        <div><label className="block text-sm font-medium mb-2">Weight (kg)</label><input type="number" min="20" max="300" value={weight} onChange={(e) => edit(setWeight, e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Weight (kg)" /></div></>}
      </div>
      {!(a > 0 && h > 0 && w > 0) && <p className="text-sm text-muted-foreground" role="status">Enter your age, height and weight to see a figure.</p>}
      {a > 0 && h > 0 && w > 0 && !inRange && (
        <p className="text-sm text-orange-600" role="status">{a > 120 ? 'Check your age: it needs to be 120 or less.' : metric ? 'Check your height and weight. The height needs to be 50 to 250 cm and the weight 20 to 300 kg. For feet or stone, choose "Stone and feet" above.' : 'Check your height and weight. The height needs to be 1 ft 8 in to 8 ft 2 in and the weight 3 st 3 lb to 47 st 3 lb.'}</p>
      )}

      <div>
        <label className="block text-sm font-medium mb-2">Activity Level</label>
        <select value={activity} onChange={(e) => setActivity(e.target.value as Activity)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring" aria-label="Activity Level">
          <option value="sedentary">Sedentary (office job, little exercise)</option>
          <option value="light">Lightly Active (1-3 days/week)</option>
          <option value="moderate">Moderately Active (3-5 days/week)</option>
          <option value="active">Very Active (6-7 days/week)</option>
          <option value="veryActive">Extra Active (athlete / physical job)</option>
        </select>
      </div>

      {result && (
        <div className="space-y-4 animate-fade-in-up">
          <div className="rounded-2xl bg-primary/10 p-6 text-center">
            <p className="text-sm text-muted-foreground">Daily Calories to Maintain Weight</p>
            <p className="text-3xl font-bold text-primary mt-1">{result.tdee.toLocaleString('en-GB')} kcal</p>
            <p className="text-sm text-muted-foreground mt-1">{Math.round(result.tdee * 4.184).toLocaleString('en-GB')} kJ. BMR: {result.bmr.toLocaleString('en-GB')} kcal</p>
          </div>
          {!result.under18 && (
            <p className="rounded-xl border border-border p-4 text-sm text-muted-foreground">As a check, SACN, which advises the government on nutrition, uses BMR times 1.49 for less active adults, 1.63 for the middle and 1.78 for more active ones. For you that is {result.sacn[0]}, {result.sacn[1]} or {result.sacn[2]} kcal a day.{result.factor < 1.49 ? ' Your activity setting is lower than any of these, so the figure above may be too low for you.' : ''}</p>
          )}
          {result.under18 ? (
            <div className="rounded-xl bg-orange-100 dark:bg-orange-950 p-4 text-sm text-orange-800 dark:text-orange-300" role="alert">
              Weight-loss and weight-gain targets are for adults, so none are shown under 18. The Mifflin-St Jeor equation was built on adults, so even the maintenance figure is only a rough guide for a young person, and NICE (NG246) advises against diet-only approaches for children and young people. Check a child&apos;s weight with the <a href="/calculator/bmi-children-calculator/" className="underline">BMI Calculator for Children</a>, which uses age-adjusted centiles, and talk to your GP or school nurse before changing what they eat.
            </div>
          ) : (
          <div className={`grid ${result.underweight || result.loseSlow < 1200 ? 'grid-cols-1' : result.loseFast < 1200 ? 'grid-cols-2' : 'grid-cols-3'} gap-3`}>
            {!result.underweight && result.loseSlow >= 1200 && <div className="rounded-xl bg-green-100 dark:bg-green-950 p-4 text-center"><p className="text-xs text-muted-foreground">Mild Loss (about 0.25kg/wk)</p><p className="text-lg font-bold text-green-700 dark:text-green-400">{result.loseSlow.toLocaleString('en-GB')}</p></div>}
            {!result.underweight && result.loseFast >= 1200 && <div className="rounded-xl bg-green-100 dark:bg-green-950 p-4 text-center"><p className="text-xs text-muted-foreground">Loss (about 0.5kg/wk)</p><p className="text-lg font-bold text-green-700 dark:text-green-400">{result.loseFast.toLocaleString('en-GB')}</p></div>}
            <div className="rounded-xl bg-muted/50 p-4 text-center"><p className="text-xs text-muted-foreground">Lean Gain (+500 kcal)</p><p className="text-lg font-bold">{result.gain.toLocaleString('en-GB')}</p></div>
          </div>
          )}
          {result.underweight && (
            <div className="rounded-xl bg-orange-100 dark:bg-orange-950 p-4 text-sm text-orange-800 dark:text-orange-300" role="alert">
              Please talk to a GP about your weight, especially if you have lost weight without trying. If you are worried about the way you eat, Beat, the eating disorder charity, has confidential helplines: <a href="tel:08088010677" className="underline whitespace-nowrap">0808 801 0677</a> (England), <a href="tel:08088010432" className="underline whitespace-nowrap">0808 801 0432</a> (Scotland), <a href="tel:08088010433" className="underline whitespace-nowrap">0808 801 0433</a> (Wales) and <a href="tel:08088010434" className="underline whitespace-nowrap">0808 801 0434</a> (Northern Ireland). Your BMI is about {(Math.floor(result.bmi * 10) / 10).toFixed(1)}, which is under 18.5, the NHS underweight threshold, so no weight-loss targets are shown.
            </div>
          )}
          {!result.under18 && !result.underweight && result.bmi < 25 && result.loseSlow >= 1200 && (
            <p className="text-sm text-muted-foreground">Your BMI is already below 25. At your height you would be underweight below {(18.5 * (h / 100) ** 2).toFixed(1)} kg ({stLb(18.5 * (h / 100) ** 2, Math.ceil)}), a BMI of 18.5, so do not aim to go under that.</p>
          )}
          <p className="text-xs text-muted-foreground">Not for use in pregnancy or while breastfeeding, when energy needs change: ask your midwife, health visitor or GP. Do not use it if you have or have had an eating disorder. If you think you may have one, see a GP as soon as you can, or call the charity Beat: <a href="tel:08088010677" className="underline whitespace-nowrap">0808 801 0677</a> (England), <a href="tel:08088010432" className="underline whitespace-nowrap">0808 801 0432</a> (Scotland), <a href="tel:08088010433" className="underline whitespace-nowrap">0808 801 0433</a> (Wales) or <a href="tel:08088010434" className="underline whitespace-nowrap">0808 801 0434</a> (Northern Ireland). If you take medicine for diabetes or blood pressure, talk to a GP before cutting calories, as your dose may need to change.</p>
          {!result.under18 && !result.underweight && result.warning !== 'none' && (
            <div className="rounded-xl bg-orange-100 dark:bg-orange-950 p-4 text-sm text-orange-800 dark:text-orange-300" role="alert">
              {result.loseSlow >= 1200 ? 'Losing about 0.5 kg a week' : 'Losing weight at either rate'} would leave you under 1,200 kcal a day, so no target is shown for that. NICE says diets of 800 to 1,200 kcal should only be used with support from a specialist weight management service, and diets under 800 kcal only when there is a clinically assessed need. A GP can help you find a safe way to lose weight.
            </div>
          )}
        </div>
      )}
    </div>
  )
}
