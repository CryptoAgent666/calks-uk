import { useState, useMemo } from 'react'
import { stLbToKg } from '@/data/weight-units'
import { BMI_LOW, BMI_TOP, BMI_TOP_LOWER, ftInBoxes, metricBox, stLb, stLbBoxes, weightAtBmi } from '@/data/healthy-weight'

type Unit = 'metric' | 'imperial'
type Goal = 'general' | 'lose' | 'active' | 'muscle' | 'athlete'
// UK Reference Nutrient Intake for adults (COMA 1991), g per kg a day
const RNI_PER_KG = 0.75
// General health starts at the RNI. Hard training sits inside the American College of Sports Medicine's 1.2 to 2.0.
// Muscle starts at 1.6, where a 2018 meta-analysis (Morton et al.) found gains levelled off.
// Endurance: the International Society of Sports Nutrition range quoted by the British Nutrition Foundation.
const RATES: Record<Goal, { min: number; max: number; name: string }> = {
  general: { min: RNI_PER_KG, max: 1.0, name: 'General health' },
  // Leidy et al., American Journal of Clinical Nutrition, 2015: a review of weight-loss studies
  lose: { min: 1.2, max: 1.6, name: 'Losing weight' },
  active: { min: 1.2, max: 1.6, name: 'Hard training' },
  muscle: { min: 1.6, max: 2.2, name: 'Building muscle' },
  athlete: { min: 1.4, max: 2.0, name: 'Endurance sport' },
}
// PROT-AGE study group (2013): at least 1.0 to 1.2 g/kg for people over 65
const OVER_65 = { min: 1.0, max: 1.2 }

const MEAL_OPTIONS = [3, 4, 5]
const MIN_WEIGHT_KG = 30
const MAX_WEIGHT_KG = 200
// Department of Health advice: avoid more than twice the 0.75 g/kg RNI (British Nutrition Foundation)
const HIGH_PROTEIN_PER_KG = 1.5
// Grams per kg overstate need at a high weight. UK dietitians (PENG, 2018) take about 75% of the figure above BMI 30.
// The weight at BMI 30 gives a similar cut without a sudden step, and is what the macro calculator uses.
const PROTEIN_TOP_BMI = 30
const MIN_HEIGHT_CM = 100
const MAX_HEIGHT_CM = 250

// heightCm is 0 when the reader has not given a height
function calculate(fullKg: number, goal: Goal, age: number, meals: number, heightCm: number) {
  const bmi = heightCm > 0 ? fullKg / (heightCm / 100) ** 2 : null
  const weightKg = heightCm > 0 ? Math.min(fullKg, weightAtBmi(PROTEIN_TOP_BMI, heightCm)) : fullKg
  const over65 = goal === 'general' && age > 65
  const rate = over65 ? OVER_65 : RATES[goal]
  const minG = weightKg * rate.min
  const maxG = weightKg * rate.max
  const avgG = (minG + maxG) / 2
  const perMealMin = meals > 0 ? minG / meals : 0
  const perMealMax = meals > 0 ? maxG / meals : 0

  // Common protein sources
  const sources = [
    // per 100 g from the government's food composition tables (CoFID 2021), except whey
    { name: 'Chicken breast', gPer100g: 32, serving: '150g grilled', gPerServing: 48 },
    { name: 'Eggs', gPer100g: 13, serving: '2 medium eggs', gPerServing: 12 },
    { name: 'Greek-style yoghurt', gPer100g: 5.7, serving: '200g, plain', gPerServing: 11 },
    { name: 'Salmon', gPer100g: 20, serving: '125g raw fillet', gPerServing: 25 },
    { name: 'Lentils', gPer100g: 8, serving: '200g boiled', gPerServing: 16 },
    { name: 'Whey Protein', gPer100g: 80, serving: '1 scoop (30g)', gPerServing: 24 },
  ]

  return { minG, maxG, avgG, perMealMin, perMealMax, meals, rate, over65, rniG: weightKg * RNI_PER_KG, sources, bmi, usedKg: weightKg, capped: weightKg < fullKg }
}

export default function ProteinIntakeCalculator() {
  const [unit, setUnit] = useState<Unit>('metric')
  const [weight, setWeight] = useState('75')
  const [stone, setStone] = useState('11')
  const [pounds, setPounds] = useState('11')
  const [height, setHeight] = useState('')
  const [heightFt, setHeightFt] = useState('')
  const [heightIn, setHeightIn] = useState('')
  const [age, setAge] = useState('40')
  const [goal, setGoal] = useState<Goal>('general')
  const [meals, setMeals] = useState('4')

  const w = unit === 'metric' ? parseFloat(weight) || 0 : stLbToKg(parseFloat(stone) || 0, parseFloat(pounds) || 0)
  const a = parseFloat(age) || 0
  const m = parseInt(meals) || 4
  const h = unit === 'metric' ? parseFloat(height) || 0 : ((parseFloat(heightFt) || 0) * 12 + (parseFloat(heightIn) || 0)) * 2.54
  const heightTyped = unit === 'metric' ? height !== '' : heightFt !== '' || heightIn !== ''
  const validHeight = h >= MIN_HEIGHT_CM && h <= MAX_HEIGHT_CM
  const usedHeight = validHeight ? h : 0
  const result = useMemo(() => calculate(w, goal, a, m, usedHeight), [w, goal, a, m, usedHeight])
  // Carry the typed figures over when the unit changes, to the nearest 0.1. A blank stays blank, and a figure out of range
  // is dropped: 12.5 and 5.9 typed here are stones and feet, not 12.5 kg and 5.9 cm. If the boxes of the other unit
  // already come to the same, they are the reader's own figures and stay: 171 cm must not come back as 170.9
  const switchUnit = (u: Unit) => {
    if (u === unit) return
    const kg = validWeight ? w : 0
    if (u === 'imperial') {
      const [ft, inches] = ftInBoxes(usedHeight), [st, lb] = stLbBoxes(kg)
      if (metricBox(((parseFloat(heightFt) || 0) * 12 + (parseFloat(heightIn) || 0)) * 2.54) !== height) { setHeightFt(ft); setHeightIn(inches) }
      if (metricBox(stLbToKg(parseFloat(stone) || 0, parseFloat(pounds) || 0)) !== weight) { setStone(st); setPounds(lb) }
    } else {
      if (ftInBoxes(parseFloat(height) || 0).join() !== [heightFt, heightIn].join()) setHeight(metricBox(usedHeight))
      if (stLbBoxes(parseFloat(weight) || 0).join() !== [stone, pounds].join()) setWeight(metricBox(kg))
    }
    setUnit(u)
  }
  const validWeight = w >= MIN_WEIGHT_KG && w <= MAX_WEIGHT_KG
  const validAge = a >= 18 && a <= 120
  const under18 = a > 0 && a < 18
  const checked = validWeight && validAge
  const underweight = checked && result.bmi !== null && result.bmi < BMI_LOW
  // The range for losing weight depends on BMI: none without a height, none when underweight
  const needHeight = goal === 'lose' && !validHeight
  const showRange = checked && !needHeight && !(goal === 'lose' && underweight)
  const bmiText = result.bmi === null ? '' : (Math.floor(result.bmi * 10) / 10).toFixed(1)
  const inputCls = 'w-full rounded-xl border border-input bg-background px-4 py-3 text-lg font-medium focus:outline-none focus:ring-2 focus:ring-ring'

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-2">
        {(['metric', 'imperial'] as Unit[]).map((u) => (
          <button key={u} type="button" onClick={() => switchUnit(u)} aria-pressed={unit === u} className={`px-4 py-2.5 rounded-xl text-sm font-medium border ${unit === u ? 'bg-primary text-primary-foreground border-primary' : 'bg-muted border-border hover:bg-accent'}`}>{u === 'metric' ? 'Kilograms' : 'Stone and pounds'}</button>
        ))}
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {unit === 'metric' ? (
          <div><label className="block text-sm font-medium mb-2">Weight (kg)</label><input type="number" min="30" max="200" step="0.1" value={weight} onChange={(e) => setWeight(e.target.value)} className={inputCls} aria-label="Weight (kg)" /></div>
        ) : (
          <div className="grid grid-cols-2 gap-2">
            <div><label className="block text-sm font-medium mb-2">Weight (st)</label><input type="number" min="4" max="31" value={stone} onChange={(e) => setStone(e.target.value)} className={inputCls} aria-label="Weight (stone)" /></div>
            <div><label className="block text-sm font-medium mb-2">and (lb)</label><input type="number" min="0" max="13.9" step="0.1" value={pounds} onChange={(e) => setPounds(e.target.value)} className={inputCls} aria-label="Weight (pounds)" /></div>
          </div>
        )}
        {unit === 'metric' ? (
          <div><label className="block text-sm font-medium mb-2">Height (cm, optional)</label><input type="number" min="100" max="250" step="0.1" value={height} onChange={(e) => setHeight(e.target.value)} placeholder="170" className={inputCls} aria-label="Height (cm, optional)" /></div>
        ) : (
          <div className="grid grid-cols-2 gap-2">
            <div><label className="block text-sm font-medium mb-2">Height (ft)</label><input type="number" min="3" max="8" value={heightFt} onChange={(e) => setHeightFt(e.target.value)} placeholder="5" className={inputCls} aria-label="Height (feet, optional)" /></div>
            <div><label className="block text-sm font-medium mb-2">and (in)</label><input type="number" min="0" max="11.9" step="0.1" value={heightIn} onChange={(e) => setHeightIn(e.target.value)} placeholder="7" className={inputCls} aria-label="Height (inches, optional)" /></div>
          </div>
        )}
        <div><label className="block text-sm font-medium mb-2">Age</label><input type="number" min="18" max="120" value={age} onChange={(e) => setAge(e.target.value)} className={inputCls} aria-label="Age" /></div>
        <div><label className="block text-sm font-medium mb-2">Goal</label><select value={goal} onChange={(e) => setGoal(e.target.value as Goal)} className={`${inputCls} !text-base`} aria-label="Goal">{Object.entries(RATES).map(([k, v]) => <option key={k} value={k}>{v.name} ({v.min} to {v.max} g/kg)</option>)}</select></div>
        <div><label className="block text-sm font-medium mb-2">Meals per Day</label><select value={meals} onChange={(e) => setMeals(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 text-lg font-medium focus:outline-none focus:ring-2 focus:ring-ring" aria-label="Meals per Day">{MEAL_OPTIONS.map((n) => <option key={n} value={n}>{n} meals</option>)}</select></div>
      </div>

      {under18 && (
        <p className="text-sm text-destructive" role="alert">This calculator is for adults. The UK reference intake is 42 g a day for boys and 41 g for girls aged 11 to 14, and 55 g and 45 g at 15 to 18. Talk to a GP or school nurse before changing what you eat to gain or lose weight.</p>
      )}
      {!validWeight && !under18 && (
        <p className="text-sm text-destructive" role="alert">Enter a weight from {MIN_WEIGHT_KG} to {MAX_WEIGHT_KG} kg (4st 11lb to 31st 6lb).</p>
      )}
      {!validAge && !under18 && (
        <p className="text-sm text-destructive" role="alert">Enter your age, 18 or over.</p>
      )}

      {heightTyped && !validHeight && !under18 && (
        <p className="text-sm text-destructive" role="alert">Enter a height from 100 to 250 cm (3ft 4in to 8ft 2in){goal === 'lose' ? '.' : ', or leave it blank.'}</p>
      )}
      {checked && needHeight && !heightTyped && (
        <p className="text-sm text-destructive" role="alert">Enter your height too. The range for losing weight depends on your BMI, so none is shown without it.</p>
      )}
      {underweight && (
        <p className="text-sm text-destructive" role="alert">Your BMI is about {bmiText}, which is underweight: the healthy range starts at {BMI_LOW}.{goal === 'lose' ? ' So no range is shown for losing weight.' : ''} Speak to a GP, especially if you have lost weight without trying. If you are worried about the way you eat, Beat, the eating disorder charity, has confidential helplines: 0808 801 0677 (England), 0808 801 0432 (Scotland), 0808 801 0433 (Wales) and 0808 801 0434 (Northern Ireland).</p>
      )}

      {showRange && (
        <div className="space-y-4 animate-fade-in-up">
          <div className="rounded-2xl bg-primary/10 p-6 text-center">
            <p className="text-sm text-muted-foreground">Daily Protein Target</p>
            <p className="text-3xl font-bold text-primary mt-1">{Math.round(result.minG)} – {Math.round(result.maxG)}g</p>
            <p className="text-sm text-muted-foreground mt-1">{result.rate.min} to {result.rate.max} g per kg of body weight{result.over65 ? ', for people over 65' : ''}</p>
            {result.capped && <p className="text-sm text-muted-foreground mt-1">Worked out on {result.usedKg.toFixed(0)} kg{unit === 'imperial' ? ` (${stLb(result.usedKg)})` : ''}, the weight that gives a BMI of {PROTEIN_TOP_BMI} at your height, because grams per kg of a higher weight overstate what you need</p>}
            <p className="text-sm text-muted-foreground mt-1">UK reference intake at {result.capped ? 'that' : 'this'} weight: {Math.round(result.rniG)}g a day{goal === 'general' && !result.over65 && !result.capped && !underweight ? ', enough for nearly all adults who weigh the same' : ''}</p>
          </div>
          <div className="rounded-xl bg-muted/50 p-4 text-center">
            <p className="text-xs text-muted-foreground">Per Meal ({result.meals} meals)</p>
            <p className="text-xl font-bold">{Math.round(result.perMealMin)} – {Math.round(result.perMealMax)}g</p>
            <p className="text-xs text-muted-foreground mt-1">Your daily range divided evenly across your meals</p>
          </div>
          {goal === 'lose' && result.bmi !== null && result.bmi < 25 && (
            <p className="text-sm text-destructive" role="alert">Your BMI is {bmiText}, already in the healthy range of {BMI_LOW} to {BMI_TOP}{result.bmi > BMI_TOP_LOWER ? ` (up to ${BMI_TOP_LOWER} for people of South Asian, Chinese, other Asian, Middle Eastern, Black African or African-Caribbean family background)` : ''}, so you may not need to lose weight for your health. Under {weightAtBmi(BMI_LOW, h).toFixed(1)} kg ({stLb(weightAtBmi(BMI_LOW, h), Math.ceil)}) you would be underweight at your height.</p>
          )}
          {goal === 'lose' && a >= 65 && (
            <p className="text-sm text-destructive" role="alert">At 65 or over, ask a GP before you start to lose weight. NICE says to read BMI with caution at this age, because a slightly higher BMI may protect older people.</p>
          )}
          {result.rate.max > HIGH_PROTEIN_PER_KG && (
            <p className="text-sm text-destructive" role="alert">The top of this range is above {HIGH_PROTEIN_PER_KG} g/kg, twice the UK reference intake. The Department of Health advised adults to avoid going above that level, although no upper limit has been set.</p>
          )}
          <div>
            <h3 className="text-sm font-semibold mb-2">Protein Sources</h3>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {result.sources.map(s => (
                <div key={s.name} className="rounded-xl border border-border p-3">
                  <p className="text-sm font-medium">{s.name}</p>
                  <p className="text-lg font-bold text-primary">{s.gPerServing}g</p>
                  <p className="text-xs text-muted-foreground">{s.serving}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
      <div className="rounded-xl border border-border p-4 text-sm text-muted-foreground space-y-2">
        <p>If you have kidney disease, do not raise your protein without asking your GP or kidney dietitian: when your kidneys do not work well, too much protein can strain them. People on dialysis need different advice. If you are pregnant or breastfeeding, talk to your GP or midwife first. Do not use this page to lose weight if you are pregnant or breastfeeding, or have or have had an eating disorder.</p>
        {showRange && !validHeight && <p>Add your height if you can. Above a BMI of 30, grams per kg of your full weight overstate what you need, and with your height the calculator allows for that.</p>}
      </div>
    </div>
  )
}
