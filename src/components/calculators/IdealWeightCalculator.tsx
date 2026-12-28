import { useState, useMemo } from 'react'
import { BMI_LOW, BMI_TOP, BMI_TOP_LOWER, stLb, weightAtBmi } from '@/data/healthy-weight'

type Gender = 'male' | 'female'
type Unit = 'cm' | 'ftin'
type Background = 'standard' | 'lower'

// Top of the healthy BMI band: 24.9, or 22.9 for people of South Asian, Chinese, other Asian,
// Middle Eastern, Black African or African-Caribbean family background (NICE NG246 1.9.11).
const HEALTHY_TOP: Record<Background, number> = { standard: BMI_TOP, lower: BMI_TOP_LOWER }
const FIVE_FEET_CM = 152.4
const tenth = (n: number) => Math.round(n * 10) / 10

function calculate(heightCm: number, gender: Gender, background: Background) {
  // Outside these limits a box is blank or half typed
  if (!(heightCm >= 120 && heightCm <= 250)) return null
  const heightIn = heightCm / 2.54
  const heightOver5ft = Math.max(0, heightIn - 60)

  // Multiple formulas
  const robinson = gender === 'male'
    ? 52 + 1.9 * heightOver5ft
    : 49 + 1.7 * heightOver5ft

  const miller = gender === 'male'
    ? 56.2 + 1.41 * heightOver5ft
    : 53.1 + 1.36 * heightOver5ft

  const devine = gender === 'male'
    ? 50 + 2.3 * heightOver5ft
    : 45.5 + 2.3 * heightOver5ft

  const hamwi = gender === 'male'
    ? 48 + 2.7 * heightOver5ft
    : 45.5 + 2.2 * heightOver5ft

  // BMI-based healthy range
  const bmiTop = HEALTHY_TOP[background]
  const bmiMin = weightAtBmi(BMI_LOW, heightCm)
  const bmiMax = weightAtBmi(bmiTop, heightCm)

  return {
    robinson, miller, devine, hamwi,
    average: (robinson + miller + devine + hamwi) / 4,
    bmiMin, bmiMax, bmiTop,
    underFiveFeet: heightCm < FIVE_FEET_CM,
  }
}

const toggleCls = (on: boolean) => `px-4 py-2.5 rounded-xl text-sm font-medium transition-colors border ${on ? 'bg-primary text-primary-foreground border-primary' : 'bg-muted border-border hover:bg-accent'}`
const inputCls = 'w-full rounded-xl border border-input bg-background px-4 py-3 text-lg font-medium focus:outline-none focus:ring-2 focus:ring-ring'

export default function IdealWeightCalculator() {
  const [unit, setUnit] = useState<Unit>('cm')
  const [height, setHeight] = useState('175')
  const [feet, setFeet] = useState('5')
  const [inches, setInches] = useState('9')
  const [gender, setGender] = useState<Gender>('male')
  const [background, setBackground] = useState<Background>('standard')

  // The unit typed in last. Its figure is carried over when the unit is changed, and the result is worked out from it.
  const [typedIn, setTypedIn] = useState<Unit | null>(null)

  const cm = parseFloat(height) || 0
  const cmFromCm = cm < 3 ? cm * 100 : cm // 1.75 typed into the cm box means metres
  const cmFromFt = ((parseFloat(feet) || 0) * 12 + (parseFloat(inches) || 0)) * 2.54
  const h = (typedIn ?? unit) === 'cm' ? cmFromCm : cmFromFt

  function edit(set: (v: string) => void, value: string) {
    set(value)
    setTypedIn(unit)
  }

  function changeUnit(to: Unit) {
    setUnit(to)
    if (!typedIn || typedIn === to) return
    if (to === 'cm') return setHeight(cmFromFt ? String(tenth(cmFromFt)) : '')
    const total = tenth(cmFromCm / 2.54)
    setFeet(total ? String(Math.floor(total / 12)) : '')
    setInches(total ? String(tenth(total % 12)) : '')
  }

  const result = useMemo(() => calculate(h, gender, background), [h, gender, background])

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-2">
        {(['male', 'female'] as Gender[]).map(g => (
          <button aria-pressed={gender === g} key={g} type="button" onClick={() => setGender(g)} className={toggleCls(gender === g)}>{g === 'male' ? 'Male' : 'Female'}</button>
        ))}
      </div>
      <div className="grid grid-cols-2 gap-2">
        {(['cm', 'ftin'] as Unit[]).map(u => (
          <button aria-pressed={unit === u} key={u} type="button" onClick={() => changeUnit(u)} className={toggleCls(unit === u)}>{u === 'cm' ? 'Height in cm' : 'Height in ft and in'}</button>
        ))}
      </div>
      {unit === 'cm' ? (
        <div>
          <label className="block text-sm font-medium mb-2">Height (cm)</label>
          <input type="number" min="100" max="250" value={height} onChange={(e) => edit(setHeight, e.target.value)} className={inputCls} aria-label="Height (cm)" />
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium mb-2">Feet</label>
            <input type="number" min="3" max="8" value={feet} onChange={(e) => edit(setFeet, e.target.value)} className={inputCls} aria-label="Height (feet)" />
          </div>
          <div>
            <label className="block text-sm font-medium mb-2">Inches</label>
            <input type="number" min="0" max="11" value={inches} onChange={(e) => edit(setInches, e.target.value)} className={inputCls} aria-label="Height (inches)" />
          </div>
        </div>
      )}
      <div>
        <label className="block text-sm font-medium mb-2">Family background (for the BMI range)</label>
        <select value={background} onChange={(e) => setBackground(e.target.value as Background)} className="w-full rounded-xl border border-input bg-background px-4 py-3 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-ring" aria-label="Family background">
          <option value="standard">White or other</option>
          <option value="lower">South Asian, Chinese, other Asian, Middle Eastern, Black African or African-Caribbean</option>
        </select>
      </div>

      {!result && (
        <p className="rounded-xl border border-border p-4 text-sm font-medium" aria-live="polite">Enter your height, {unit === 'cm' ? '120 to 250 cm' : '4 to 8 feet'}, to see the healthy weight range.</p>
      )}

      {result && (
        <div className="space-y-4 animate-fade-in-up" aria-live="polite">
          <div className="rounded-2xl bg-primary/10 p-6 text-center">
            <p className="text-sm text-muted-foreground">Healthy weight for your height</p>
            <p className="text-3xl font-bold text-primary mt-1">{result.bmiMin.toFixed(1)} to {result.bmiMax.toFixed(1)} kg</p>
            <p className="text-lg font-semibold mt-1">{stLb(result.bmiMin, Math.ceil)} to {stLb(result.bmiMax, Math.floor)}</p>
            <p className="text-sm text-muted-foreground mt-1">A BMI of {BMI_LOW} to {result.bmiTop.toFixed(1)}, the range the NHS uses for adults</p>
          </div>
          {!result.underFiveFeet && <>
          <p className="text-sm text-muted-foreground">Average of the four &ldquo;ideal weight&rdquo; formulas: <span className="font-semibold text-foreground">{result.average.toFixed(1)} kg ({stLb(result.average)})</span></p>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="rounded-xl border border-border p-3 text-center"><p className="text-xs text-muted-foreground">Robinson</p><p className="text-lg font-bold">{result.robinson.toFixed(1)} kg</p></div>
            <div className="rounded-xl border border-border p-3 text-center"><p className="text-xs text-muted-foreground">Miller</p><p className="text-lg font-bold">{result.miller.toFixed(1)} kg</p></div>
            <div className="rounded-xl border border-border p-3 text-center"><p className="text-xs text-muted-foreground">Devine</p><p className="text-lg font-bold">{result.devine.toFixed(1)} kg</p></div>
            <div className="rounded-xl border border-border p-3 text-center"><p className="text-xs text-muted-foreground">Hamwi</p><p className="text-lg font-bold">{result.hamwi.toFixed(1)} kg</p></div>
          </div>
          </>}
          <div className="rounded-xl border border-border p-4 text-sm text-muted-foreground space-y-2">
            {result.underFiveFeet && (
              <p className="font-medium text-foreground">The four &ldquo;ideal weight&rdquo; formulas start at 5ft (152 cm) and give the same figure for everyone shorter, which can be above a healthy weight, so they are not shown for your height.</p>
            )}
            <p>The BMI range is for adults aged 18 and over, men and women alike. The formulas were written for drug dosing, not as health targets, and take no account of build or muscle.</p>
            <p className="font-medium text-foreground">Do not use these figures if you are pregnant or have, or think you may have, an eating disorder. Speak to your midwife or GP. The eating disorder charity Beat has confidential helplines, open 3pm to 8pm Monday to Friday: 0808 801 0677 in England, 0808 801 0432 in Scotland, 0808 801 0433 in Wales and 0808 801 0434 in Northern Ireland.</p>
          </div>
        </div>
      )}
    </div>
  )
}
