import { useState, useMemo } from 'react'

type Gender = 'male' | 'female'
type Unit = 'cm' | 'in'
const CM_PER_IN = 2.54

// WHO Expert Consultation 2008, Table A1: waist-hip ratio at or above these is
// "substantially increased" risk of metabolic complications. WHO gives one cut-off, no bands.
const WHO_WHR_CUTOFF: Record<Gender, number> = { male: 0.90, female: 0.85 }

const inRange = (value: number, min: number, max: number) => value >= min && value <= max
// To the nearest hundredth, but never up to a cut-off: 0.896 is 0.89, still below 0.90
const twoDp = (value: number, cutoffs: number[]) => {
  const near = Math.round(value * 100)
  const reachesCutoff = cutoffs.some((c) => Math.round(c * 100) === near)
  return (reachesCutoff && value * 100 < near - 1e-6 ? near - 1 : near) / 100
}

function calculate(waist: number, hip: number, gender: Gender, height: number) {
  if (!inRange(waist, 40, 200) || !inRange(hip, 50, 200)) return null
  const cutoff = WHO_WHR_CUTOFF[gender]
  const ratio = twoDp(waist / hip, [cutoff])
  const atOrAbove = ratio >= cutoff

  // Waist figures from the same WHO report, Table A1, which notes they came from a European sample
  const [waistIncreased, waistSubstantial] = gender === 'male' ? [94, 102] : [80, 88]
  let waistRisk = 'Not above the increased-risk figure'
  if (waist > waistSubstantial) waistRisk = 'Substantially increased risk'
  else if (waist > waistIncreased) waistRisk = 'Increased risk'
  // Same report, Table A2: the International Diabetes Federation uses 90 cm for South Asian, Chinese and Japanese men
  const overIdfAsian = gender === 'male' && waist > 90 && waist <= waistIncreased

  // NICE NG246 recommendation 1.9.14: waist-to-height classes
  let whtr: number | null = null
  let whtrClass = ''
  if (inRange(height, 100, 250)) {
    // NICE Box 1: 96.5 over 170 is 0.57. 0.496 stays 0.49, "less than half your height" (same rule as the BMI page).
    whtr = twoDp(waist / height, [0.4, 0.5, 0.6])
    if (whtr >= 0.6) whtrClass = 'High central adiposity'
    else if (whtr >= 0.5) whtrClass = 'Increased central adiposity'
    else if (whtr >= 0.4) whtrClass = 'Healthy central adiposity'
    else whtrClass = 'Below 0.4, under the range NICE calls healthy'
  }

  // A ratio under the cut-off is not a clean result if the waist itself is large
  const waistFlag = waist > waistIncreased || (whtr !== null && whtr >= 0.5)
  const lowWaist = whtr !== null && whtr < 0.4

  return { ratio, cutoff, atOrAbove, waistRisk, whtr, whtrClass, waistFlag, lowWaist, overIdfAsian }
}

export default function WaistHipRatioCalculator() {
  const [waist, setWaist] = useState('')
  const [hip, setHip] = useState('')
  const [height, setHeight] = useState('')
  const [gender, setGender] = useState<Gender>('male')
  const [unit, setUnit] = useState<Unit>('cm')

  // A figure carried over from the other unit keeps its exact length: 90 cm shows as 35.43 inches, and 35.43 inches
  // alone is 89.99 cm, which took a ratio of 0.90 down to 0.89 when the reader only changed the unit
  const [carried, setCarried] = useState<Record<string, number>>({})
  const toCm = (value: string) => carried[value + unit] ?? (parseFloat(value) || 0) * (unit === 'in' ? CM_PER_IN : 1)
  const w = toCm(waist)
  const h = toCm(hip)
  const ht = toCm(height)
  const result = useMemo(() => calculate(w, h, gender, ht), [w, h, gender, ht])
  // Convert figures that already made sense in the old unit. Others stay: the reader typed first and chose the unit after
  const switchUnit = (to: Unit) => {
    if (to !== unit && result) {
      const lengths: Record<string, number> = {}
      const convert = (value: string) => {
        const cm = toCm(value)
        if (!(cm > 0)) return value
        const text = String(Math.round((to === 'in' ? cm / CM_PER_IN : cm) * 100) / 100)
        lengths[text + to] = cm
        return text
      }
      setWaist(convert(waist)); setHip(convert(hip))
      if (!heightOutOfRange) setHeight(convert(height))
      setCarried(lengths)
    }
    setUnit(to)
  }
  const measurementsOutOfRange = waist !== '' && hip !== '' && !result
  const heightOutOfRange = height !== '' && !inRange(ht, 100, 250)

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-2">
        {(['male', 'female'] as Gender[]).map(g => (
          <button aria-pressed={gender === g} key={g} onClick={() => setGender(g)} className={`px-4 py-2.5 rounded-xl text-sm font-medium border ${gender === g ? 'bg-primary text-primary-foreground border-primary' : 'bg-muted border-border hover:bg-accent'}`}>{g === 'male' ? 'Male' : 'Female'}</button>
        ))}
        {(['cm', 'in'] as Unit[]).map(u => (
          <button key={u} type="button" onClick={() => switchUnit(u)} aria-pressed={unit === u} className={`px-4 py-2.5 rounded-xl text-sm font-medium border ${unit === u ? 'bg-primary text-primary-foreground border-primary' : 'bg-muted border-border hover:bg-accent'}`}>{u === 'cm' ? 'Centimetres' : 'Inches'}</button>
        ))}
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div><label className="block text-sm font-medium mb-2">Waist ({unit})</label><input type="number" min="0" step="0.1" value={waist} onChange={(e) => setWaist(e.target.value)} placeholder={unit === 'cm' ? '85' : '34'} className="w-full rounded-xl border border-input bg-background px-4 py-3 text-lg font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label={`Waist (${unit})`} /><p className="text-xs text-muted-foreground mt-1">Midway between lowest rib and top of hip</p></div>
        <div><label className="block text-sm font-medium mb-2">Hip ({unit})</label><input type="number" min="0" step="0.1" value={hip} onChange={(e) => setHip(e.target.value)} placeholder={unit === 'cm' ? '100' : '40'} className="w-full rounded-xl border border-input bg-background px-4 py-3 text-lg font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label={`Hip (${unit})`} /><p className="text-xs text-muted-foreground mt-1">Widest part of the buttocks</p></div>
        <div><label className="block text-sm font-medium mb-2">Height ({unit}, optional)</label><input type="number" min="0" step="0.1" value={height} onChange={(e) => setHeight(e.target.value)} placeholder={unit === 'cm' ? '175' : '69'} className="w-full rounded-xl border border-input bg-background px-4 py-3 text-lg font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label={`Height (${unit}, optional)`} /><p className="text-xs text-muted-foreground mt-1">Adds the NICE waist-to-height class</p></div>
      </div>

      {measurementsOutOfRange && <p className="text-sm text-destructive" role="alert">{unit === 'cm' ? 'Enter a waist from 40 to 200 cm and hips from 50 to 200 cm.' : 'Enter a waist from 16 to 78 inches and hips from 20 to 78 inches.'}</p>}
      {heightOutOfRange && <p className="text-sm text-destructive" role="alert">{unit === 'cm' ? 'Enter a height from 100 to 250 cm, or leave it blank.' : 'Enter a height from 40 to 98 inches (5ft 7in is 67 inches), or leave it blank.'}</p>}

      {result && (
        <div className="space-y-4 animate-fade-in-up">
          <div className="rounded-2xl bg-primary/10 p-6 text-center">
            <p className="text-sm text-muted-foreground">Waist-to-Hip Ratio</p>
            <p className="text-4xl font-bold text-primary mt-1">{result.ratio.toFixed(2)}</p>
            <p className={`text-lg font-semibold mt-1 ${result.atOrAbove ? 'text-destructive' : result.whtr !== null && !result.waistFlag && !result.lowWaist ? 'text-green-800 dark:text-green-400' : 'text-foreground'}`}>{result.atOrAbove ? 'At or above the WHO cut-off' : 'Below the WHO cut-off'}</p>
            {!result.atOrAbove && result.waistFlag && <p className="text-sm text-destructive mt-1">But your waist measurement is in a raised range, so do not read this ratio on its own.</p>}
          </div>
          {result.lowWaist && (
            <p className="text-sm text-destructive" role="alert">A low figure here is not a target to aim for. Check your <a href="/calculator/bmi-calculator/" className="underline">BMI</a>: if it is under 18.5, or you have lost weight without trying, speak to a GP. Beat, the eating disorder charity, has confidential helplines: 0808 801 0677 (England), 0808 801 0432 (Scotland), 0808 801 0433 (Wales) and 0808 801 0434 (Northern Ireland).</p>
          )}
          <div className="rounded-xl border border-border p-4 text-sm text-muted-foreground">
            <p className="font-medium text-foreground">WHO cut-off ({gender === 'male' ? 'Men' : 'Women'}): {result.cutoff.toFixed(2)}</p>
            <p>At or above it, WHO lists a substantially increased risk of metabolic complications.</p>
            <p className="mt-2">Waist circumference ({waist} {unit}): <span className="font-medium text-foreground">{result.waistRisk}</span></p>
            {result.overIdfAsian && <p className="mt-1 text-foreground">If your family background is South Asian, Chinese or Japanese, it is above the lower figure of 90 cm (35.4 inches) that the International Diabetes Federation uses for men.</p>}
            {result.whtr === null && <p className="mt-2">Add your height to see the NICE waist-to-height class, the check the NHS uses.{!result.atOrAbove && !result.waistFlag && ' Its healthy range has a lower end too: a small waist is not a target to aim for, and nor is a low ratio.'}</p>}
            {result.whtr !== null && (
              <p className="mt-2">Waist-to-height ratio {result.whtr.toFixed(2)} (NICE): <span className="font-medium text-foreground">{result.whtrClass}</span></p>
            )}
          </div>
        </div>
      )}
      <p className="text-xs text-muted-foreground">For adults. NICE and the NHS use waist-to-height ratio rather than this ratio. NICE says people with a South Asian, Chinese, other Asian, Middle Eastern, Black African or African-Caribbean background are prone to central adiposity, and these cut-offs are not adjusted for that. The NICE waist-to-height classes are the same for all ethnic backgrounds and both sexes, and are for people with a BMI under 35. Do not use this page in pregnancy, with an eating disorder or with a condition that affects your height; talk to your GP. A low ratio does not mean your weight is healthy.</p>
    </div>
  )
}
