import { useState, useMemo } from 'react'

type Gender = 'male' | 'female'

// US Navy method. The published constants, +36.76 for men and -78.387 for women, are for inches.
// These are the same formulas for centimetres: 6.465 and 26.525 lower.
function calculate(gender: Gender, waist: number, neck: number, height: number, hip: number) {
  let bf: number
  if (gender === 'male') {
    bf = 86.010 * Math.log10(waist - neck) - 70.041 * Math.log10(height) + 30.295
  } else {
    bf = 163.205 * Math.log10(waist + hip - neck) - 97.684 * Math.log10(height) - 104.912
  }
  if (!(bf >= 2 && bf <= 60)) return null // a typing slip, the wrong unit, or a build the formula was not made for

  bf = Math.round(bf * 10) / 10 // the label goes by the figure shown
  const low = bf < (gender === 'male' ? 6 : 14)
  const category = gender === 'female' && bf < 10 ? 'Below Essential Fat'
    : low ? 'Essential Fat'
    : bf < (gender === 'male' ? 14 : 21) ? 'Athletes'
    : bf < (gender === 'male' ? 18 : 25) ? 'Fitness'
    : bf < (gender === 'male' ? 25 : 32) ? 'Average'
    : 'Obese'

  return { bf, category, low }
}

export default function BodyFatCalculator() {
  const [gender, setGender] = useState<Gender>('male')
  const [waist, setWaist] = useState('')
  const [neck, setNeck] = useState('')
  const [height, setHeight] = useState('')
  const [hip, setHip] = useState('')

  const w = parseFloat(waist) || 0
  const n = parseFloat(neck) || 0
  const h = parseFloat(height) || 0
  const hp = parseFloat(hip) || 0
  const filled = w > 0 && n > 0 && h > 0 && (gender === 'male' || hp > 0)
  // The limits are the ones on the boxes below
  const valid = filled && h >= 100 && h <= 250 && w >= 40 && w <= 200 && n >= 20 && n <= 60 && (gender === 'male' || (hp >= 50 && hp <= 200)) && w > n
  const result = useMemo(() => valid ? calculate(gender, w, n, h, hp) : null, [gender, w, n, h, hp, valid])

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-2">
        {(['male', 'female'] as Gender[]).map((g) => (
          <button aria-pressed={gender === g} key={g} onClick={() => setGender(g)} className={`px-4 py-2.5 rounded-xl text-sm font-medium transition-colors border ${gender === g ? 'bg-primary text-primary-foreground border-primary' : 'bg-muted border-border hover:bg-accent'}`}>{g === 'male' ? 'Male' : 'Female'}</button>
        ))}
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <div><label className="block text-sm font-medium mb-2">Height (cm)</label><input type="number" min="100" max="250" value={height} onChange={(e) => setHeight(e.target.value)} placeholder="175" className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Height (cm)" /></div>
        <div><label className="block text-sm font-medium mb-2">Waist (cm)</label><input type="number" min="40" max="200" value={waist} onChange={(e) => setWaist(e.target.value)} placeholder="85" className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Waist (cm)" /></div>
        <div><label className="block text-sm font-medium mb-2">Neck (cm)</label><input type="number" min="20" max="60" value={neck} onChange={(e) => setNeck(e.target.value)} placeholder="38" className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Neck (cm)" /></div>
        {gender === 'female' && (
          <div><label className="block text-sm font-medium mb-2">Hip (cm)</label><input type="number" min="50" max="200" value={hip} onChange={(e) => setHip(e.target.value)} placeholder="95" className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Hip (cm)" /></div>
        )}
      </div>

      {filled && !result && <p className="text-sm text-muted-foreground" role="status">No result for these measurements. Check that each one is in centimetres and that the waist is larger than the neck. If they are right, this formula does not work for your build: check your <a href="/calculator/bmi-calculator/" className="text-primary underline">BMI</a> instead, or speak to a GP.</p>}
      {result && (
        <div className="space-y-4 animate-fade-in-up">
          <div className="rounded-2xl bg-primary/10 p-6 text-center">
            <p className="text-sm text-muted-foreground">Estimated Body Fat</p>
            <p className="text-4xl font-bold text-primary mt-1">{result.bf.toFixed(1)}%</p>
            <p className="text-lg font-semibold mt-1">{result.category}</p>
          </div>
          {result.low && (
            <p className="rounded-xl border border-border p-4 text-sm font-medium" role="alert">Essential fat is the least your body needs, so this is not a level to aim for. Speak to a GP if you have lost weight without trying{gender === 'female' ? ', have missed 3 periods in a row' : ''} or use food to cope with feelings.</p>
          )}
          <div className="rounded-xl border border-border p-4 text-sm text-muted-foreground">
            <p className="font-medium text-foreground">{gender === 'male' ? 'Male' : 'Female'} body fat ranges:</p>
            <p>Essential: {gender === 'male' ? '2-5%' : '10-13%'} | Athletes: {gender === 'male' ? '6-13%' : '14-20%'} | Fitness: {gender === 'male' ? '14-17%' : '21-24%'} | Average: {gender === 'male' ? '18-24%' : '25-31%'}</p>
          </div>
        </div>
      )}
      <div className="rounded-xl border border-border p-4 text-sm space-y-1">
        <p>For adults only. Do not use this if you are pregnant, or if you have or think you may have an eating disorder. Ask your midwife or GP instead.</p>
        <p className="text-muted-foreground">Beat, the eating disorder charity, has confidential helplines, open 3pm to 8pm Monday to Friday: 0808 801 0677 in England, 0808 801 0432 in Scotland, 0808 801 0433 in Wales and 0808 801 0434 in Northern Ireland.</p>
      </div>
    </div>
  )
}
