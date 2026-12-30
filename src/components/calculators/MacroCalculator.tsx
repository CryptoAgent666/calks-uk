import { useState, useMemo } from 'react'
import { BMI_LOW, BMI_TOP, BMI_TOP_LOWER, ftInBoxes, metricBox, stLb, stLbBoxes, weightAtBmi } from '@/data/healthy-weight'
import { stLbToKg } from '@/data/weight-units'
import { ACTIVITY_KEYS, ACTIVITY_LEVELS, type ActivityLevel } from '@/data/activity-levels'

type Goal = 'lose' | 'maintain' | 'gain' | 'muscle'
type Gender = 'male' | 'female'
type Unit = 'metric' | 'imperial'

const GOAL_ADJ: Record<Goal, number> = { lose: -500, maintain: 0, gain: 500, muscle: 500 }

// Protein set by bodyweight. Working figures between the 0.75 g/kg UK RNI and the 1.6 g/kg
// where Morton et al. (2018) found muscle gains level off in people doing resistance training; not official targets.
// Gaining weight without that training has no reason to go above the 1.5 g/kg the Department of Health advised.
const PROTEIN_PER_KG: Record<Goal, number> = { lose: 1.2, maintain: 1.2, gain: 1.2, muscle: 1.6 }
const SEDENTARY_MAINTAIN_PROTEIN_PER_KG = 1.0
// Department of Health advice: avoid more than twice the 0.75 g/kg RNI (British Nutrition Foundation)
const HIGH_PROTEIN_PER_KG = 1.5
const FAT_SHARE = 0.30
// NHS: a very low calorie diet is "under 800 or 1200 calories" and not suitable or safe for everyone
const VERY_LOW_CALORIES = 1200
// NICE CG32 box 1: a BMI under 16 is a high risk of refeeding problems, so eating more needs supervision
const REFEEDING_RISK_BMI = 16
// Grams per kilogram overstate need at a high weight. UK dietitians (PENG, 2018) take about 75% of the figure
// above BMI 30 and 65% above BMI 50. Using the weight at BMI 30 gives a similar cut without a sudden step.
const PROTEIN_TOP_BMI = 30

function calculate(gender: Gender, age: number, height: number, weight: number, activity: ActivityLevel, goal: Goal) {
  // Mifflin-St Jeor (1990)
  let bmr: number
  if (gender === 'male') bmr = 10 * weight + 6.25 * height - 5 * age + 5
  else bmr = 10 * weight + 6.25 * height - 5 * age - 161

  const tdee = bmr * ACTIVITY_LEVELS[activity].pal
  const targetCals = Math.round(tdee + GOAL_ADJ[goal])
  const bmi = weight / (height / 100) ** 2
  const gaining = GOAL_ADJ[goal] > 0

  const proteinPerKg = goal === 'maintain' && activity === 'less' ? SEDENTARY_MAINTAIN_PROTEIN_PER_KG : PROTEIN_PER_KG[goal]
  const proteinWeight = Math.min(weight, weightAtBmi(PROTEIN_TOP_BMI, height))
  const proteinCals = proteinWeight * proteinPerKg * 4
  const fatCals = targetCals * FAT_SHARE
  const carbsCals = targetCals - proteinCals - fatCals
  const pct = (cals: number) => Math.round((cals / targetCals) * 100)

  return {
    bmr: Math.round(bmr), tdee: Math.round(tdee), targetCals, proteinPerKg,
    veryLowTarget: targetCals < VERY_LOW_CALORIES,
    bmi, proteinWeight, proteinCapped: proteinWeight < weight,
    underweight: bmi < BMI_LOW,
    // no target to lose weight or to stay underweight; under BMI 16 not even to gain without medical help
    underweightNoPlan: bmi < BMI_LOW && (!gaining || bmi < REFEEDING_RISK_BMI),
    healthyAndLosing: goal === 'lose' && bmi >= BMI_LOW && bmi < 25,
    overweightAndGaining: gaining && bmi >= 25,
    olderAndLosing: goal === 'lose' && age >= 65,
    highProtein: proteinPerKg > HIGH_PROTEIN_PER_KG,
    protein: { grams: Math.round(proteinCals / 4), cals: Math.round(proteinCals), pct: pct(proteinCals) },
    carbs: { grams: Math.round(carbsCals / 4), cals: Math.round(carbsCals), pct: pct(carbsCals) },
    fat: { grams: Math.round(fatCals / 9), cals: Math.round(fatCals), pct: pct(fatCals) },
  }
}

const inRange = (value: number, min: number, max: number) => value >= min && value <= max

export default function MacroCalculator() {
  const [gender, setGender] = useState<Gender>('male')
  const [age, setAge] = useState('30')
  const [height, setHeight] = useState('175')
  const [weight, setWeight] = useState('80')
  const [unit, setUnit] = useState<Unit>('metric')
  const [heightFt, setHeightFt] = useState('')
  const [heightIn, setHeightIn] = useState('')
  const [weightSt, setWeightSt] = useState('')
  const [weightLb, setWeightLb] = useState('')
  const [activity, setActivity] = useState<ActivityLevel>('average')
  const [goal, setGoal] = useState<Goal>('maintain')

  const a = parseInt(age) || 0
  const metric = unit === 'metric'
  const num = (v: string) => parseFloat(v) || 0
  const h = metric ? num(height) : (num(heightFt) * 12 + num(heightIn)) * 2.54
  const w = metric ? num(weight) : stLbToKg(num(weightSt), num(weightLb))
  // Carry the figures over when the unit changes, to the nearest 0.1. A blank stays blank, and a figure out of range is
  // dropped: the message sends a reader who typed 5.9 and 12.5 to the other unit, and that is not 5.9 cm and 12.5 kg.
  // Boxes of the other unit that already come to the same are the reader's own figures and stay: 171 must not become 170.9
  const changeUnit = (to: Unit) => {
    if (to === unit) return
    const cm = inRange(h, 100, 250) ? h : 0
    const kg = inRange(w, 30, 250) ? w : 0
    if (to === 'imperial') {
      const [ft, inches] = ftInBoxes(cm), [st, lb] = stLbBoxes(kg)
      if (metricBox((num(heightFt) * 12 + num(heightIn)) * 2.54) !== height) { setHeightFt(ft); setHeightIn(inches) }
      if (metricBox(stLbToKg(num(weightSt), num(weightLb))) !== weight) { setWeightSt(st); setWeightLb(lb) }
    } else {
      if (ftInBoxes(num(height)).join() !== [heightFt, heightIn].join()) setHeight(metricBox(cm))
      if (stLbBoxes(num(weight)).join() !== [weightSt, weightLb].join()) setWeight(metricBox(kg))
    }
    setUnit(to)
  }
  const valid = inRange(a, 18, 90) && inRange(h, 100, 250) && inRange(w, 30, 250)
  const result = useMemo(() => valid ? calculate(gender, a, h, w, activity, goal) : null, [valid, gender, a, h, w, activity, goal])
  // 500 kcal a day less is about 0.5 kg a week
  const weeksToUnderweight = Math.max(1, Math.round((w - weightAtBmi(BMI_LOW, h)) / 0.5))
  const noPlan = result && (result.veryLowTarget || result.underweightNoPlan)

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-2">
        {(['male', 'female'] as Gender[]).map(g => (
          <button aria-pressed={gender === g} key={g} onClick={() => setGender(g)} className={`px-4 py-2.5 rounded-xl text-sm font-medium border ${gender === g ? 'bg-primary text-primary-foreground border-primary' : 'bg-muted border-border hover:bg-accent'}`}>{g === 'male' ? 'Male' : 'Female'}</button>
        ))}
      </div>
      <div className="grid grid-cols-2 gap-2">
        {(['metric', 'imperial'] as Unit[]).map(u => (
          <button aria-pressed={unit === u} key={u} type="button" onClick={() => changeUnit(u)} className={`px-4 py-2.5 rounded-xl text-sm font-medium border ${unit === u ? 'bg-primary text-primary-foreground border-primary' : 'bg-muted border-border hover:bg-accent'}`}>{u === 'metric' ? 'Kilograms and cm' : 'Stone and feet'}</button>
        ))}
      </div>
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
        <div className={metric ? '' : 'col-span-2 sm:col-span-1'}><label className="block text-sm font-medium mb-2">Age</label><input type="number" min="18" max="90" value={age} onChange={(e) => setAge(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Age" /></div>
        {!metric && ([['Height (ft)', heightFt, setHeightFt, '8'], ['Height (in)', heightIn, setHeightIn, '11.9'], ['Weight (st)', weightSt, setWeightSt, '39'], ['Weight (lb)', weightLb, setWeightLb, '13.9']] as const).map(([label, value, set, max]) => (
          <div key={label}><label className="block text-sm font-medium mb-2">{label}</label><input type="number" min="0" max={max} step="any" value={value} onChange={(e) => set(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring" aria-label={label} /></div>
        ))}
        {metric && <><div><label className="block text-sm font-medium mb-2">Height (cm)</label><input type="number" min="100" max="250" value={height} onChange={(e) => setHeight(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Height (cm)" /></div>
        <div><label className="block text-sm font-medium mb-2">Weight (kg)</label><input type="number" min="30" max="250" value={weight} onChange={(e) => setWeight(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Weight (kg)" /></div></>}
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div><label className="block text-sm font-medium mb-2">Activity</label><select value={activity} onChange={(e) => setActivity(e.target.value as ActivityLevel)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring" aria-label="Activity">{ACTIVITY_KEYS.map((k) => <option key={k} value={k}>{ACTIVITY_LEVELS[k].label}</option>)}</select><p className="text-xs text-muted-foreground mt-1">{ACTIVITY_LEVELS[activity].hint}</p></div>
        <div><label className="block text-sm font-medium mb-2">Goal</label><select value={goal} onChange={(e) => setGoal(e.target.value as Goal)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring" aria-label="Goal"><option value="lose">Lose Weight (-500 cal)</option><option value="maintain">Maintain Weight</option><option value="gain">Gain Weight (+500 cal)</option><option value="muscle">Build Muscle (+500 cal)</option></select>{goal === 'muscle' && <p className="text-xs text-muted-foreground mt-1">For people who do regular strength training. Without it, the extra protein does not build muscle: choose Gain Weight.</p>}</div>
      </div>

      {!valid && (
        <p className="text-sm text-destructive" role="alert">This calculator is for adults. Enter an age from 18 to 90, {metric ? 'a height from 100 to 250 cm and a weight from 30 to 250 kg. For feet or stone, choose "Stone and feet" above.' : 'a height from 3ft 4in to 8ft 2in and a weight from 4st 11lb to 39st 5lb.'}</p>
      )}

      {noPlan && result && (
        <div className="rounded-2xl border border-destructive p-6 text-sm animate-fade-in-up" role="alert">
          <p className="font-semibold text-foreground">We can&apos;t suggest a plan from these numbers. Please speak to a GP.</p>
          {/* rounded down so a value just under the line never shows as 18.5 */}
          {result.underweightNoPlan && <p className="mt-2 text-muted-foreground">Your BMI is about {(Math.floor(result.bmi * 10) / 10).toFixed(1)}, which is underweight: the healthy range starts at {BMI_LOW}. {GOAL_ADJ[goal] > 0
            ? 'At a BMI this low, eating much more needs medical support, because the body can react badly after a time of eating very little.'
            : 'So no calorie or macro target is shown for losing weight or staying at this weight.'} If you are worried about your weight or the way you eat, Beat, the eating disorder charity, has confidential helplines: 0808 801 0677 (England), 0808 801 0432 (Scotland), 0808 801 0433 (Wales) and 0808 801 0434 (Northern Ireland).</p>}
          {result.veryLowTarget && <p className="mt-2 text-muted-foreground">This would fall under {VERY_LOW_CALORIES.toLocaleString('en-GB')} kcal a day. NICE says diets of 800 to 1,200 kcal should only be used with support from a specialist weight management service.{goal === 'lose' && !result.underweightNoPlan && <> The <a href="/calculator/weight-loss-calculator/" className="text-primary underline">weight loss calculator</a> shows whether a slower rate keeps you above that.</>}</p>}
        </div>
      )}

      {result && !noPlan && (
        <div className="space-y-4 animate-fade-in-up">
          <div className="rounded-2xl bg-primary/10 p-6 text-center">
            <p className="text-sm text-muted-foreground">Daily Target</p>
            <p className="text-3xl font-bold text-primary mt-1">{result.targetCals.toLocaleString('en-GB')} kcal</p>
            <p className="text-sm text-muted-foreground mt-1">TDEE: {result.tdee.toLocaleString('en-GB')} &middot; BMR: {result.bmr.toLocaleString('en-GB')}</p>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div className="rounded-xl bg-red-100 dark:bg-red-950 p-4 text-center"><p className="text-xs text-muted-foreground">Protein ({result.protein.pct}%)</p><p className="text-2xl font-bold text-red-700 dark:text-red-400">{result.protein.grams}g</p><p className="text-xs text-muted-foreground">{result.proteinPerKg} g/kg &middot; {result.protein.cals} kcal</p></div>
            <div className="rounded-xl bg-amber-100 dark:bg-amber-950 p-4 text-center"><p className="text-xs text-muted-foreground">Carbs ({result.carbs.pct}%)</p><p className="text-2xl font-bold text-amber-700 dark:text-amber-400">{result.carbs.grams}g</p><p className="text-xs text-muted-foreground">{result.carbs.cals} kcal</p></div>
            <div className="rounded-xl bg-blue-100 dark:bg-blue-950 p-4 text-center"><p className="text-xs text-muted-foreground">Fat ({result.fat.pct}%)</p><p className="text-2xl font-bold text-blue-700 dark:text-blue-400">{result.fat.grams}g</p><p className="text-xs text-muted-foreground">{result.fat.cals} kcal</p></div>
          </div>
          {result.healthyAndLosing && (
            <p className="text-sm text-destructive" role="alert">Your BMI is {(Math.floor(result.bmi * 10) / 10).toFixed(1)}, already in the healthy range of {BMI_LOW} to {BMI_TOP}{result.bmi > BMI_TOP_LOWER ? ` (up to ${BMI_TOP_LOWER} for people of South Asian, Chinese, other Asian, Middle Eastern, Black African or African-Caribbean family background)` : ''}, so you may not need to lose weight for your health. Under {weightAtBmi(BMI_LOW, h).toFixed(1)} kg ({stLb(weightAtBmi(BMI_LOW, h), Math.ceil)}) you would be underweight at your height.{weeksToUnderweight <= 12 && ` Losing about 0.5 kg a week, you would get there in about ${weeksToUnderweight === 1 ? '1 week' : `${weeksToUnderweight} weeks`}, so choose Maintain Weight instead, or talk to a GP.`}</p>
          )}
          {result.overweightAndGaining && (
            <p className="text-sm text-destructive" role="alert">Your BMI is {(Math.floor(result.bmi * 10) / 10).toFixed(1)}, above the healthy range of {BMI_LOW} to {BMI_TOP}, and this plan is for putting weight on. BMI can mislead if you have a lot of muscle. If you do not, choose Maintain Weight or Lose Weight, or talk to a GP.</p>
          )}
          {result.olderAndLosing && (
            <p className="text-sm text-destructive" role="alert">At 65 or over, ask a GP before you start to lose weight. NICE says to read BMI with caution at this age, because a slightly higher BMI may protect older people.</p>
          )}
          {result.underweight && (
            <p className="text-sm text-destructive" role="alert">Your BMI is about {(Math.floor(result.bmi * 10) / 10).toFixed(1)}, which is underweight. The NHS suggests gaining gradually, by adding around 300 to 500 calories a day. Speak to a GP first if you have lost weight without trying, or control what you eat to cope with your feelings.</p>
          )}
          {result.proteinCapped && (
            <p className="text-sm text-muted-foreground">Protein is worked out on {result.proteinWeight.toFixed(0)} kg{metric ? '' : ` (${stLb(result.proteinWeight)})`}, the weight that gives a BMI of {PROTEIN_TOP_BMI} at your height, because grams per kilogram of a higher weight overstate what you need.</p>
          )}
          {result.highProtein && (
            <p className="text-sm text-destructive" role="alert">{result.proteinPerKg} g/kg is above {HIGH_PROTEIN_PER_KG} g/kg, twice the UK reference intake. The Department of Health advised adults to avoid going above that level, although no upper limit has been set.</p>
          )}
        </div>
      )}
      <div className="rounded-xl border border-border p-4 text-sm text-muted-foreground space-y-2">
        <p>For adults only. Do not use this if you are pregnant or breastfeeding, or have or have had an eating disorder. Talk to a GP first if you have kidney disease or another medical condition, or take medicine for diabetes or blood pressure: eating less, or fewer carbohydrates, can mean your dose needs to change, and with insulin or tablets such as gliclazide it can cause a hypo.</p>
        <p>Beat, the eating disorder charity, has confidential helplines: 0808 801 0677 (England), 0808 801 0432 (Scotland), 0808 801 0433 (Wales) and 0808 801 0434 (Northern Ireland).</p>
      </div>
      <p className="text-xs text-muted-foreground">Calories use the Mifflin-St Jeor equation times an activity level based on SACN's figures, {ACTIVITY_LEVELS[activity].pal} for this setting. Protein is set by bodyweight at 1.0 to 1.6 g/kg, a working figure rather than an official target; fat is 30% of calories and carbohydrate takes the rest.</p>
    </div>
  )
}
