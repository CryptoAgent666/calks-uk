import { useState, useMemo } from 'react'
import { useUnitSwitch } from '@/components/keep-typed'

type Unit = 'metric' | 'imperial'
type Background = 'standard' | 'lower'

// NICE NG246 (Jan 2025) 1.9.10 and 1.9.11. People of South Asian, Chinese, other Asian,
// Middle Eastern, Black African or African-Caribbean family background: overweight 23 to 27.4,
// obesity 27.5 or above; obesity classes 2 and 3 usually set 2.5 lower than the standard 35 and 40.
const THRESHOLDS: Record<Background, { overweight: number; obese: number; class2: number; class3: number }> = {
  standard: { overweight: 25, obese: 30, class2: 35, class3: 40 },
  lower: { overweight: 23, obese: 27.5, class2: 32.5, class3: 37.5 },
}

const BACKGROUNDS: { value: Background; label: string }[] = [
  { value: 'standard', label: 'White or other' },
  { value: 'lower', label: 'South Asian, Chinese, other Asian, Middle Eastern, Black African or African-Caribbean' },
]

const UNDERWEIGHT_BELOW = 18.5
const KG_PER_LB = 0.453592
const tenth = (n: number) => Math.round(n * 10) / 10

// Outside these limits a box is blank or half typed, so no BMI is shown.
const plausible = (heightM: number, kg: number) => heightM >= 1.2 && heightM <= 2.5 && kg >= 20 && kg <= 400

function getBmiCategory(bmi: number, bg: Background) {
  const t = THRESHOLDS[bg]
  if (bmi < UNDERWEIGHT_BELOW) return { label: 'Underweight', color: 'text-blue-800 dark:text-blue-400' }
  if (bmi < t.overweight) return { label: 'Healthy weight', color: 'text-green-800 dark:text-green-400' }
  if (bmi < t.obese) return { label: 'Overweight', color: 'text-orange-800 dark:text-orange-400' }
  if (bmi < t.class2) return { label: 'Obesity (class 1)', color: 'text-red-800 dark:text-red-400' }
  if (bmi < t.class3) return { label: 'Obesity (class 2)', color: 'text-red-800 dark:text-red-400' }
  return { label: 'Severe obesity (class 3)', color: 'text-red-800 dark:text-red-400' }
}

// NICE NG246 1.9.14: 0.4 to 0.49 healthy, 0.5 to 0.59 increased risk, 0.6 or more further increased.
// To the nearest hundredth (NICE Box 1: 96.5 over 170 is 0.57), but never up to a cut-off: 0.496 is 0.49, still "less than half your height".
function waistRatio(waistM: number, heightM: number) {
  const exact = (waistM / heightM) * 100
  const near = Math.round(exact)
  const ratio = ([40, 50, 60].includes(near) && exact < near - 1e-6 ? near - 1 : near) / 100
  const label = ratio >= 0.6 ? 'further increased health risks'
    : ratio >= 0.5 ? 'increased health risks'
    : ratio >= 0.4 ? 'healthy, no increased health risks'
    : 'below the healthy band of 0.4 to 0.49'
  return { ratio, label }
}

function fmtRange(lo: number, hi: number) {
  return `${lo.toFixed(1)} – ${hi.toFixed(1)}`
}

// The low end of the range is rounded up and the high end down, so that both weights give a healthy BMI when typed in.
function toStLb(kg: number, round: (n: number) => number) {
  const totalLb = round(kg / KG_PER_LB)
  return `${Math.floor(totalLb / 14)} st ${totalLb % 14} lb`
}

const inputCls = 'w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring'

export default function BmiCalculator() {
  const [unit, setUnit] = useState<Unit>('metric')
  const [background, setBackground] = useState<Background>('standard')
  const [heightCm, setHeightCm] = useState('175')
  const [weightKg, setWeightKg] = useState('75')
  const [heightFt, setHeightFt] = useState('5')
  const [heightIn, setHeightIn] = useState('9')
  const [weightSt, setWeightSt] = useState('11')
  const [weightLb, setWeightLb] = useState('10')
  const [waistCm, setWaistCm] = useState('')
  const [waistIn, setWaistIn] = useState('')
  // The unit typed in last. Its figures are carried over when the unit is changed, and the result is worked out from them.
  const [typedIn, setTypedIn] = useState<Unit | null>(null)
  const source = typedIn ?? unit

  function edit(set: (v: string) => void, value: string) {
    set(value)
    setTypedIn(unit)
  }

  // A box the reader did not touch after a switch gets its own figure back, not a rounded copy (171 cm, not 170.9)
  const convertBox = useUnitSwitch()
  function changeUnit(to: Unit) {
    if (to === unit) return
    setUnit(to)
    if (!typedIn) return
    if (to === 'imperial') {
      const h = parseFloat(heightCm) || 0
      const inches = tenth((h < 3 ? h * 100 : h) / 2.54)
      const lb = tenth((parseFloat(weightKg) || 0) / KG_PER_LB)
      const waist = parseFloat(waistCm) || 0
      const [ft, inch] = convertBox('height', heightCm, () => (inches ? `${Math.floor(inches / 12)}|${tenth(inches % 12)}` : '|')).split('|')
      const [st, pounds] = convertBox('weight', weightKg, () => (lb ? `${Math.floor(lb / 14)}|${tenth(lb % 14)}` : '|')).split('|')
      setHeightFt(ft); setHeightIn(inch); setWeightSt(st); setWeightLb(pounds)
      setWaistIn(convertBox('waist', waistCm, () => (waist ? String(tenth(waist / 2.54)) : '')))
    } else {
      const inches = (parseFloat(heightFt) || 0) * 12 + (parseFloat(heightIn) || 0)
      const lb = (parseFloat(weightSt) || 0) * 14 + (parseFloat(weightLb) || 0)
      const waist = parseFloat(waistIn) || 0
      setHeightCm(convertBox('height', `${heightFt}|${heightIn}`, () => (inches ? String(tenth(inches * 2.54)) : '')))
      setWeightKg(convertBox('weight', `${weightSt}|${weightLb}`, () => (lb ? String(tenth(lb * KG_PER_LB)) : '')))
      setWaistCm(convertBox('waist', waistIn, () => (waist ? String(tenth(waist * 2.54)) : '')))
    }
  }

  const result = useMemo(() => {
    let heightM: number
    let weightKgVal: number

    if (source === 'metric') {
      const h = parseFloat(heightCm) || 0
      heightM = h < 3 ? h : h / 100 // 1.75 typed into the cm box means metres
      weightKgVal = parseFloat(weightKg) || 0
    } else {
      const totalInches = (parseFloat(heightFt) || 0) * 12 + (parseFloat(heightIn) || 0)
      heightM = totalInches * 0.0254
      weightKgVal = ((parseFloat(weightSt) || 0) * 14 + (parseFloat(weightLb) || 0)) * KG_PER_LB
    }

    if (!plausible(heightM, weightKgVal)) return null

    const bmi = weightKgVal / (heightM * heightM)
    const shown = Math.round(bmi * 10) / 10
    const category = getBmiCategory(shown, background)
    // Healthy BMI band: 18.5 up to 24.9 (standard) or 22.9 (lower-threshold groups)
    const healthyTop = Math.round((THRESHOLDS[background].overweight - 0.1) * 10) / 10
    const healthyMin = UNDERWEIGHT_BELOW * heightM * heightM
    const healthyMax = healthyTop * heightM * heightM

    const waistM = source === 'metric' ? (parseFloat(waistCm) || 0) / 100 : (parseFloat(waistIn) || 0) * 0.0254
    const waist = waistM >= 0.4 && waistM <= 2 ? waistRatio(waistM, heightM) : null // same 40 to 200 cm range as the waist to hip calculator

    return { bmi: shown, category, healthyTop, healthyMin, healthyMax, waist }
  }, [source, background, heightCm, weightKg, heightFt, heightIn, weightSt, weightLb, waistCm, waistIn])

  return (
    <div className="space-y-6">
      {/* Unit Toggle */}
      <div className="grid grid-cols-2 gap-2">
        {(['metric', 'imperial'] as Unit[]).map((u) => (
          <button aria-pressed={unit === u}
            key={u}
            type="button"
            onClick={() => changeUnit(u)}
            className={`px-4 py-2.5 rounded-xl text-sm font-medium transition-colors border ${
              unit === u ? 'bg-primary text-primary-foreground border-primary' : 'bg-muted border-border hover:bg-accent'
            }`}
          >
            {u === 'metric' ? 'Metric (cm / kg)' : 'Imperial (ft in / st lb)'}
          </button>
        ))}
      </div>

      {/* Inputs */}
      {unit === 'metric' ? (
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium mb-2">Height (cm)</label>
            <input type="number" min="0" value={heightCm} onChange={(e) => edit(setHeightCm, e.target.value)} placeholder="175" className={inputCls} aria-label="Height (cm)" />
          </div>
          <div>
            <label className="block text-sm font-medium mb-2">Weight (kg)</label>
            <input type="number" min="0" value={weightKg} onChange={(e) => edit(setWeightKg, e.target.value)} placeholder="75" className={inputCls} aria-label="Weight (kg)" />
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          <div>
            <label className="block text-sm font-medium mb-2">Feet</label>
            <input type="number" min="0" value={heightFt} onChange={(e) => edit(setHeightFt, e.target.value)} placeholder="5" className={inputCls} aria-label="Feet" />
          </div>
          <div>
            <label className="block text-sm font-medium mb-2">Inches</label>
            <input type="number" min="0" value={heightIn} onChange={(e) => edit(setHeightIn, e.target.value)} placeholder="9" className={inputCls} aria-label="Inches" />
          </div>
          <div>
            <label className="block text-sm font-medium mb-2">Stone</label>
            <input type="number" min="0" value={weightSt} onChange={(e) => edit(setWeightSt, e.target.value)} placeholder="11" className={inputCls} aria-label="Stone" />
          </div>
          <div>
            <label className="block text-sm font-medium mb-2">Pounds</label>
            <input type="number" min="0" value={weightLb} onChange={(e) => edit(setWeightLb, e.target.value)} placeholder="10" className={inputCls} aria-label="Pounds" />
          </div>
        </div>
      )}

      <div>
        <label className="block text-sm font-medium mb-2">Family background</label>
        <select value={background} onChange={(e) => setBackground(e.target.value as Background)} className={`${inputCls} text-sm`} aria-label="Family background">
          {BACKGROUNDS.map((b) => <option key={b.value} value={b.value}>{b.label}</option>)}
        </select>
        <p className="text-xs text-muted-foreground mt-1">NICE uses lower BMI thresholds for people from these backgrounds, because their health risks rise at a lower BMI.</p>
      </div>

      <div>
        <label className="block text-sm font-medium mb-2">{unit === 'metric' ? 'Waist (cm), optional' : 'Waist (inches), optional'}</label>
        {unit === 'metric'
          ? <input type="number" min="0" value={waistCm} onChange={(e) => edit(setWaistCm, e.target.value)} placeholder="85" className={inputCls} aria-label="Waist (cm), optional" />
          : <input type="number" min="0" value={waistIn} onChange={(e) => edit(setWaistIn, e.target.value)} placeholder="34" className={inputCls} aria-label="Waist (inches), optional" />}
        <p className="text-xs text-muted-foreground mt-1">Measure midway between the bottom of your ribs and the top of your hips. Aim for less than half your height.</p>
      </div>

      <div className="rounded-xl border border-border p-4 text-sm space-y-1">
        <p>Do not use this calculator if you are pregnant, have or think you may have an eating disorder, or have a condition that affects your height. Ask your midwife or GP instead.</p>
        <p className="text-muted-foreground">Beat, the eating disorder charity, has confidential helplines, open 3pm to 8pm Monday to Friday: 0808 801 0677 in England, 0808 801 0432 in Scotland, 0808 801 0433 in Wales and 0808 801 0434 in Northern Ireland.</p>
      </div>

      {/* Results */}
      {!result && (
        <p className="rounded-xl border border-border p-4 text-sm font-medium" aria-live="polite">{unit === 'metric'
          ? 'Enter your height (120 to 250 cm) and your weight (20 to 400 kg) to see your BMI.'
          : 'Enter your height (4 to 8 feet) and your weight (4 to 62 stone) to see your BMI.'}</p>
      )}
      {result && (
        <div className="space-y-4 animate-fade-in-up" aria-live="polite">
          <div className="rounded-2xl bg-primary/10 p-6 text-center">
            <p className="text-sm text-muted-foreground">Your BMI</p>
            <p className="text-4xl font-bold mt-1">{result.bmi.toFixed(1)}</p>
            <p className={`text-lg font-semibold mt-1 ${result.category.color}`}>{result.category.label}</p>
          </div>
          {result.bmi < UNDERWEIGHT_BELOW && (
            <p className="rounded-xl border border-border p-4 text-sm">Being underweight can mean you are missing out on nutrients or have a health condition. Speak to a GP, especially if you have lost weight without trying or use food to cope with feelings.</p>
          )}
          {result.bmi >= THRESHOLDS[background].obese && (
            <p className="rounded-xl border border-border p-4 text-sm">BMI is a first check, not a diagnosis. The NHS says to see a GP if you want help to lose weight, if your waist is more than half your height, or if you have a condition such as diabetes, high blood pressure or sleep apnoea.</p>
          )}
          <div className="rounded-xl border border-border p-4 text-sm text-muted-foreground space-y-1">
            <p>Healthy BMI range: <span className="font-medium text-foreground">18.5 – {result.healthyTop.toFixed(1)}</span></p>
            <p>Healthy weight for your height: <span className="font-medium text-foreground">{fmtRange(result.healthyMin, result.healthyMax)} kg</span>
              <span className="font-medium text-foreground"> ({toStLb(result.healthyMin, Math.ceil)} – {toStLb(result.healthyMax, Math.floor)})</span>
            </p>
            {result.waist && (result.bmi < 35
              ? <p>Waist to height ratio: <span className="font-medium text-foreground">{result.waist.ratio.toFixed(2)}, {result.waist.label}</span></p>
              : <p>NICE uses the waist to height ratio only for a BMI under 35.</p>)}
          </div>
        </div>
      )}

      <div className="rounded-xl border border-border p-4 text-sm text-muted-foreground space-y-2">
        <p>For adults aged 18 and over. For under-18s use the <a href="/calculator/bmi-children-calculator/" className="text-primary underline">BMI calculator for children</a>, because adult categories do not apply while they are growing.</p>
        <p>BMI does not tell muscle from fat, so it can mislead if you are very muscular. NICE also says to read it with caution from age 65, when a slightly higher BMI may be protective.</p>
      </div>
    </div>
  )
}
