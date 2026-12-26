import { useState } from 'react'
import { BMI_LMS, BMI_LMS_FIRST_MONTH } from '@/data/uk-who-bmi-lms'

// BMI centile for children aged 2-17 against the UK-WHO / UK90 reference, with the UK clinical
// cut-offs used by the NHS and RCPCH: on or below the 2nd centile underweight, 91st or above
// overweight, 98th or above very overweight (obese). NCMP guidance asks for proactive follow-up on or below the
// 0.4th and on or above the 99.6th centile, and NICE NG246 calls the 99.6th and above severe obesity.
const Z_04TH = -2.6521
const Z_996TH = 2.6521
const Z_2ND = -2.0537
const Z_91ST = 1.3408
const Z_98TH = 2.0537

// Abramowitz-Stegun approximation of the normal CDF (error < 1e-7)
function normalCdf(z: number) {
  const t = 1 / (1 + 0.2316419 * Math.abs(z))
  const d = 0.3989423 * Math.exp((-z * z) / 2)
  const p = d * t * (0.3193815 + t * (-0.3565638 + t * (1.781478 + t * (-1.821256 + t * 1.330274))))
  return z > 0 ? 1 - p : p
}

function bmiZ(sex: 'boy' | 'girl', ageMonths: number, bmi: number) {
  const rows = BMI_LMS[sex]
  const pos = Math.min(Math.max(ageMonths - BMI_LMS_FIRST_MONTH, 0), rows.length - 1)
  const i = Math.min(Math.floor(pos), rows.length - 2)
  const f = pos - i
  const [L, M, S] = rows[i].map((v, k) => v + (rows[i + 1][k] - v) * f)
  return L === 0 ? Math.log(bmi / M) / S : (Math.pow(bmi / M, L) - 1) / (L * S)
}

// The label always comes from the unrounded z-score, so the wording must not round across a cut-off.
function formatCentile(c: number, z: number) {
  if (c < 0.5) return 'below the 0.5th'
  if (c > 99.5) return 'above the 99.5th'
  const n = Math.round(c)
  if (n === 2 && z > Z_2ND) return 'just above the 2nd'
  if (n === 91 && z < Z_91ST) return 'just below the 91st'
  if (n === 98 && z < Z_98TH) return 'just below the 98th'
  const suffix = n % 100 >= 11 && n % 100 <= 13 ? 'th' : n % 10 === 1 ? 'st' : n % 10 === 2 ? 'nd' : n % 10 === 3 ? 'rd' : 'th'
  return `${n}${suffix}`
}

// A BMI outside this span is far more likely a typing slip (height in metres, say) than a real reading.
const BMI_PLAUSIBLE_MIN = 10
const BMI_PLAUSIBLE_MAX = 60
const LAST_CHILD_MONTH = 215 // NHS: child calculator for ages 2 to 17, adult calculator from 18

export default function NICEFIQCalculator() {
  const [age, setAge] = useState('8')
  const [months, setMonths] = useState('0')
  const [gender, setGender] = useState<'boy' | 'girl'>('boy')
  const [height, setHeight] = useState('128')
  const [weight, setWeight] = useState('26')

  const h = parseFloat(height) || 0
  const w = parseFloat(weight) || 0
  // "7.5" years means 7 years 6 months, so read decimals before adding the months box.
  const ageMonths = Math.round((parseFloat(age) || 0) * 12) + Math.min(11, Math.max(0, parseInt(months) || 0))
  const noAge = !(parseFloat(age) >= 0)
  const a = Math.floor(ageMonths / 12)
  const m = ageMonths % 12
  const inRange = ageMonths >= 24 && ageMonths <= LAST_CHILD_MONTH
  const bmi = h > 0 ? w / Math.pow(h / 100, 2) : 0
  const plausible = bmi >= BMI_PLAUSIBLE_MIN && bmi <= BMI_PLAUSIBLE_MAX

  let category = ''
  let color = 'text-green-800 dark:text-green-400'
  let centile = ''
  let nextStep = ''
  if (inRange && plausible) {
    const z = bmiZ(gender, ageMonths, bmi)
    centile = formatCentile(normalCdf(z) * 100, z)
    if (z <= Z_2ND) {
      category = 'Underweight'; color = 'text-blue-800 dark:text-blue-400'
      nextStep = z <= Z_04TH
        ? 'This is on or below the 0.4th centile. School programme guidance says a child here should be referred for assessment and support. Check the measurements, then contact your GP soon.'
        : 'Check the measurements, then talk to your GP, health visitor or school nurse. Many underweight children are healthy, but some need help with growth or eating.'
    }
    else if (z < Z_91ST) {
      category = 'Healthy weight'; color = 'text-green-800 dark:text-green-400'
      nextStep = 'A healthy centile does not rule out a problem. If your child is losing weight, or you are worried about their eating or growth, see your GP whatever this shows.'
    }
    else if (z < Z_98TH) {
      category = 'Overweight'; color = 'text-orange-800 dark:text-orange-400'
      nextStep = 'Do not start a weight-loss diet without medical advice. A GP, school nurse or health visitor can say how this fits with their growth and what support is near you.'
    }
    else {
      category = 'Very overweight (obese)'; color = 'text-red-800 dark:text-red-400'
      nextStep = z >= Z_996TH
        ? 'This is on or above the 99.6th centile, which NICE calls severe obesity. Check the measurements, then see your GP, who can refer your child to a specialist service. Do not start a weight-loss diet without medical advice.'
        : 'Do not start a weight-loss diet without medical advice. See your GP or school nurse, who can check your child\'s health and refer you to a local service.'
    }
  }

  return (
    <div className="space-y-6">
      <div className="rounded-xl border-2 border-primary p-4 text-sm space-y-2">
        <p><strong>Do not use this calculator</strong> for a child who has, or may have, an eating disorder, who is pregnant, or who has a condition or medicine that affects growth, height or weight. Children with Down&apos;s syndrome have their own growth charts. Ask your GP instead. Aged 17 or under? Use this calculator with a parent or carer.</p>
        <p>Worried about eating? See a GP as soon as you can. The eating disorder charity Beat has free helplines: 0808 801 0677 (England), 0808 801 0432 (Scotland), 0808 801 0433 (Wales) and 0808 801 0434 (Northern Ireland).</p>
      </div>
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-4">
        <div><label className="block text-sm font-medium mb-2">Age, years (2-17)</label><input type="number" min="2" max="17" value={age} onChange={(e) => setAge(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Age in years (2-17)" /></div>
        <div><label className="block text-sm font-medium mb-2">and months</label><input type="number" min="0" max="11" value={months} onChange={(e) => setMonths(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Additional months of age (0-11)" /></div>
        <div><label className="block text-sm font-medium mb-2">Sex</label><select value={gender} onChange={(e) => setGender(e.target.value as 'boy' | 'girl')} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Sex"><option value="boy">Boy</option><option value="girl">Girl</option></select></div>
        <div><label className="block text-sm font-medium mb-2">Height (cm)</label><input type="number" min="50" max="200" value={height} onChange={(e) => setHeight(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Height (cm)" /></div>
        <div><label className="block text-sm font-medium mb-2">Weight (kg)</label><input type="number" min="5" max="150" step="0.1" value={weight} onChange={(e) => setWeight(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Weight (kg)" /></div>
      </div>
      {bmi > 0 && (
        <div className="space-y-4 animate-fade-in-up">
          <div className="rounded-2xl bg-primary/10 p-6 text-center">
            <p className="text-sm text-muted-foreground">{noAge ? 'BMI' : `BMI for a ${gender} aged ${a}${m > 0 ? ` ${a === 1 ? 'year' : 'years'} ${m} ${m === 1 ? 'month' : 'months'}` : ''}`}</p>
            <p className="text-4xl font-bold text-primary mt-1">{bmi.toFixed(1)}</p>
            {!inRange ? (
              <p className="text-sm text-muted-foreground mt-1">{noAge ? 'Enter an age from 2 to 17 to see the centile.' : ageMonths > LAST_CHILD_MONTH ? 'From age 18 the NHS uses adult BMI categories, so use the adult BMI calculator.' : 'This works for ages 2 to 17. To check the growth of a child under 2, speak to your GP or health visitor.'}</p>
            ) : !plausible ? (
              <p className="text-sm font-medium text-destructive mt-1">This BMI looks unlikely, so no centile is shown. Check the height is in centimetres and the weight in kilograms, then re-measure if it still looks wrong.</p>
            ) : (
              <>
                <p className={`text-lg font-semibold mt-1 ${color}`}>{category}</p>
                <p className="text-sm text-muted-foreground mt-1">{centile} centile on the UK growth reference</p>
                <p className="text-sm mt-3">{nextStep}</p>
              </>
            )}
          </div>
          <div className="rounded-xl border border-border p-4 text-sm text-muted-foreground space-y-2">
            <p>Centiles use the UK-WHO growth reference (WHO standard to age 4, UK90 from 4), with the NHS clinical cut-offs: on or below the 2nd centile underweight, 2nd to 91st healthy, 91st or above overweight, 98th or above very overweight.</p>
            <p>Letters home from the school measurement programme in England use these same clinical cut-offs. The lower 85th and 95th centiles are only for national statistics.</p>
            <p>BMI cannot tell muscle from fat and does not allow for ethnic background. This is a guide, not a diagnosis. A single reading is a snapshot; ask your GP or health visitor to plot measurements over time.</p>
          </div>
        </div>
      )}
    </div>
  )
}
