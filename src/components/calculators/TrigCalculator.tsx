import { useState } from 'react'
import { parseMath } from '@/utils'

type AngleUnit = 'degrees' | 'radians'

function toRad(deg: number) { return deg * Math.PI / 180 }
function toDeg(rad: number) { return rad * 180 / Math.PI }

// sin at the first-quadrant special angles. Other multiples of 30° and 45° reduce to these,
// so sin(180°) is exactly 0 and not the 1.2e-16 that floating point gives.
const SPECIAL_SIN: Record<number, number> = { 0: 0, 30: 0.5, 45: Math.SQRT1_2, 60: Math.sqrt(3) / 2, 90: 1 }

function specialSin(deg: number): number | null {
  const r = ((deg % 360) + 360) % 360
  const reduced = r <= 90 ? r : r <= 180 ? 180 - r : r <= 270 ? r - 180 : 360 - r
  const value = SPECIAL_SIN[reduced]
  if (value === undefined) return null
  return r > 180 ? -value : value
}

function trigValues(angle: number, unit: AngleUnit) {
  const rawDeg = unit === 'radians' ? toDeg(angle) : angle
  // A radian entry of pi to full precision lands within rounding error of a whole degree
  const nearest = Math.round(rawDeg)
  const deg = nearest !== 0 && Math.abs(rawDeg - nearest) < 1e-9 ? nearest : rawDeg
  const exactSin = specialSin(deg)
  const exactCos = specialSin(deg + 90)
  if (exactSin !== null && exactCos !== null) {
    return { sin: exactSin, cos: exactCos, tan: exactSin / exactCos, sec: 1 / exactCos, csc: 1 / exactSin, cot: exactCos / exactSin }
  }
  const rad = toRad(rawDeg)
  const tan = Math.tan(rad)
  return { sin: Math.sin(rad), cos: Math.cos(rad), tan, sec: 1 / Math.cos(rad), csc: 1 / Math.sin(rad), cot: 1 / tan }
}

// Inverse sine and cosine only exist from -1 to 1, so NaN (shown as undefined) outside that
function inverseValues(value: number, unit: AngleUnit) {
  const convert = (rad: number) => unit === 'degrees' ? toDeg(rad) : rad
  return { asin: convert(Math.asin(value)), acos: convert(Math.acos(value)), atan: convert(Math.atan(value)) }
}

// Eight significant figures with trailing zeros dropped from the decimals only,
// leaving the zeros of 10000000 and the exponent of 1e+10 alone
function fmt(n: number) {
  if (!Number.isFinite(n)) return 'undefined'
  const s = n.toPrecision(8)
  if (s.includes('e')) return s.replace(/\.?0+e/, 'e')
  return s.includes('.') ? s.replace(/\.?0+$/, '') : s
}

type Triangle = { sides: number[]; angles: number[] }
type Solved = { triangles: Triangle[]; method: string } | { error: string } | null

const sinDeg = (deg: number) => specialSin(deg) ?? Math.sin(toRad(deg))

// Half-angle form of the cosine rule: it stays exact for very flat triangles
function angleFacing(a: number, b: number, c: number) {
  const s = (a + b + c) / 2
  return toDeg(2 * Math.atan2(Math.sqrt(Math.max(0, (s - b) * (s - c))), Math.sqrt(Math.max(0, s * (s - a)))))
}

// Side n faces angle n. A blank box is null. Exactly three values, one of them a side, fix a triangle;
// two sides and an angle that is not between them can fit two.
function solveTriangle(sides: (number | null)[], angles: (number | null)[]): Solved {
  if (sides.some((v) => v !== null && !(v > 0)) || angles.some((v) => v !== null && !(v > 0 && v < 180))) {
    return { error: 'Sides must be above 0, typed as numbers such as 7, 2.5 or √3. Angles go in degrees, between 0 and 180.' }
  }
  const knownSides = [0, 1, 2].filter((i) => sides[i] !== null)
  const knownAngles = [0, 1, 2].filter((i) => angles[i] !== null)
  if (knownSides.length + knownAngles.length < 3) return null
  if (knownSides.length + knownAngles.length > 3) return { error: 'Fill in exactly three boxes, and clear the ones you want to find.' }
  if (knownSides.length === 0) return { error: 'Three angles fix the shape but not the size. Enter at least one side.' }

  const fromSides = (s: number[]) => [angleFacing(s[0], s[1], s[2]), angleFacing(s[1], s[2], s[0]), angleFacing(s[2], s[0], s[1])]

  if (knownSides.length === 3) {
    const s = sides as number[]
    const longest = Math.max(...s)
    // 0.1 + 0.2 + 0.3 comes out a hair above 0.6, so a flat triangle needs this allowance to be caught
    if (longest >= (s[0] + s[1] + s[2] - longest) * (1 - 1e-12)) return { error: 'No triangle has these sides: the longest must be shorter than the other two together.' }
    return { triangles: [{ sides: s, angles: fromSides(s) }], method: 'Three sides: the cosine rule gives each angle.' }
  }

  if (knownSides.length === 2) {
    const k = knownAngles[0]
    const A = angles[k] as number
    if (sides[k] === null) {
      const [i, j] = knownSides
      const [p, q] = [sides[i] as number, sides[j] as number]
      const s = [...sides] as number[]
      s[k] = Math.sqrt((p - q) ** 2 + 4 * p * q * sinDeg(A / 2) ** 2)
      const found = fromSides(s)
      found[k] = A
      return { triangles: [{ sides: s, angles: found }], method: A === 90 ? 'Two sides and the right angle between them: Pythagoras gives the third side.' : 'Two sides and the angle between them: the cosine rule gives the third side.' }
    }
    const j = knownSides.find((i) => i !== k) as number
    const m = 3 - k - j
    const facing = sides[k] as number
    const ratio = ((sides[j] as number) * sinDeg(A)) / facing
    const first = Math.abs(ratio - 1) < 1e-12 ? 90 : toDeg(Math.asin(ratio))
    const triangles = (first === 90 ? [90] : [first, 180 - first])
      .filter((B) => A + B < 180 - 1e-9)
      .map((B) => {
        const s = [...sides] as number[]
        const found = [...angles] as number[]
        found[j] = B
        found[m] = 180 - A - B
        s[m] = (facing * sinDeg(found[m])) / sinDeg(A)
        return { sides: s, angles: found }
      })
    if (triangles.length === 0) return { error: `No triangle fits: side ${'abc'[k]} is too short for that angle.` }
    return { triangles, method: `Two sides and an angle that is not between them: the sine rule gives the second angle.${triangles.length > 1 ? ' Two triangles fit, so check which one your question means.' : ''}` }
  }

  const missing = [0, 1, 2].find((i) => angles[i] === null) as number
  const found = [...angles] as number[]
  found[missing] = 180 - knownAngles.reduce((total, i) => total + (angles[i] as number), 0)
  if (found[missing] < 1e-9) return { error: 'Two angles of a triangle must add up to less than 180°.' }
  const known = knownSides[0]
  const size = (sides[known] as number) / sinDeg(found[known])
  return { triangles: [{ sides: found.map((x, i) => (i === known ? (sides[known] as number) : size * sinDeg(x))), angles: found }], method: 'Two angles and a side: the angles add up to 180°, then the sine rule gives the sides.' }
}

// Four decimals, or five significant figures below 1, so that a result fits its box on a phone
const short = (n: number) => Number(n < 1 ? n.toPrecision(5) : n.toFixed(4)).toString()

const NO_TRIANGLE = ['', '', '', '', '', '']

export default function TrigCalculator() {
  const [angle, setAngle] = useState('45')
  const [unit, setUnit] = useState<AngleUnit>('degrees')
  const [invValue, setInvValue] = useState('0.5')
  const [triangle, setTriangle] = useState(NO_TRIANGLE)

  // A blank box is null and an unreadable entry NaN, which the solver reports
  // The angles here are in degrees, so one typed with π is a radian value and gets the message too
  const boxes = triangle.map((v, i) => (v.trim() === '' ? null : i > 2 && /π|pi/i.test(v) ? NaN : parseMath(v.replace(/°\s*$/, '')) ?? NaN))
  const solved = solveTriangle(boxes.slice(0, 3), boxes.slice(3))

  // NaN marks a blank or unreadable entry, which gets a message and no results
  const typedAngle = (unit === 'degrees' ? angle.replace(/°\s*$/, '') : angle).trim()
  const a = parseMath(typedAngle) ?? NaN
  const label = unit === 'degrees' ? `${typedAngle}°` : `${typedAngle} rad`
  const { sin, cos, tan, sec, csc, cot } = trigValues(a, unit)

  const typedValue = invValue.trim()
  const iv = parseMath(typedValue) ?? NaN
  const { asin, acos, atan } = inverseValues(iv, unit)
  const presets = unit === 'degrees' ? ['0', '30', '45', '60', '90', '120', '180', '270', '360'] : ['0', 'π/6', 'π/4', 'π/3', 'π/2', '2π/3', 'π', '3π/2', '2π']
  const inverseUnit = unit === 'degrees' ? '°' : ' rad'
  const fmtAngle = (n: number) => Number.isFinite(n) ? `${fmt(n)}${inverseUnit}` : fmt(n)

  return (
    <div className="space-y-8">
      <div className="rounded-xl border border-border p-5 space-y-4">
        <h3 className="font-semibold">Trigonometric Functions</h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div><label className="block text-sm font-medium mb-2">Angle</label><input type="text" autoComplete="off" autoCapitalize="off" spellCheck={false} value={angle} onChange={(e) => setAngle(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 text-lg font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Angle" /></div>
          <div><label className="block text-sm font-medium mb-2">Unit</label><div className="grid grid-cols-2 gap-2"><button aria-pressed={unit === 'degrees'} onClick={() => setUnit('degrees')} className={`px-4 py-3 rounded-xl text-sm font-medium border ${unit === 'degrees' ? 'bg-primary text-primary-foreground border-primary' : 'bg-muted border-border hover:bg-accent'}`}>Degrees</button><button aria-pressed={unit === 'radians'} onClick={() => setUnit('radians')} className={`px-4 py-3 rounded-xl text-sm font-medium border ${unit === 'radians' ? 'bg-primary text-primary-foreground border-primary' : 'bg-muted border-border hover:bg-accent'}`}>Radians</button></div></div>
        </div>
        <div className="flex flex-wrap gap-2">{presets.map(v => <button key={v} onClick={() => setAngle(v)} className="px-3 py-1.5 rounded-lg bg-muted text-sm font-medium hover:bg-accent">{v}{unit === 'degrees' ? '°' : ''}</button>)}</div>
        <p className="text-xs text-muted-foreground">You can type fractions, roots and π, such as 1/2, √2 (or sqrt(2)) and pi/2.</p>
        {Number.isNaN(a) && (
          <div role="alert" className="rounded-xl border border-border p-4 text-sm text-muted-foreground">
            Enter the angle as a number, such as 45, −30, 1/2 or 3π/2.
          </div>
        )}

        {!Number.isNaN(a) && <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 break-words">
          <div className="rounded-xl bg-primary/10 px-1 py-3 text-center"><p className="text-xs text-muted-foreground">sin({label})</p><p className="text-base sm:text-lg font-bold text-primary">{fmt(sin)}</p></div>
          <div className="rounded-xl bg-primary/10 px-1 py-3 text-center"><p className="text-xs text-muted-foreground">cos({label})</p><p className="text-base sm:text-lg font-bold text-primary">{fmt(cos)}</p></div>
          <div className="rounded-xl bg-primary/10 px-1 py-3 text-center"><p className="text-xs text-muted-foreground">tan({label})</p><p className="text-base sm:text-lg font-bold text-primary">{fmt(tan)}</p></div>
          <div className="rounded-xl bg-muted/50 px-1 py-3 text-center"><p className="text-xs text-muted-foreground">sec</p><p className="text-base sm:text-lg font-bold">{fmt(sec)}</p></div>
          <div className="rounded-xl bg-muted/50 px-1 py-3 text-center"><p className="text-xs text-muted-foreground">cosec</p><p className="text-base sm:text-lg font-bold">{fmt(csc)}</p></div>
          <div className="rounded-xl bg-muted/50 px-1 py-3 text-center"><p className="text-xs text-muted-foreground">cot</p><p className="text-base sm:text-lg font-bold">{fmt(cot)}</p></div>
        </div>}
        {!Number.isNaN(a) && <p className="text-xs text-muted-foreground text-center">{unit === 'degrees' ? `${label} = ${fmt(toRad(a))} radians` : `${label} = ${fmt(toDeg(a))}°`}</p>}
      </div>

      <div className="rounded-xl border border-border p-5 space-y-4">
        <h3 className="font-semibold">Inverse Functions</h3>
        <div><label className="block text-sm font-medium mb-2">Value</label><input type="text" autoComplete="off" autoCapitalize="off" spellCheck={false} value={invValue} onChange={(e) => setInvValue(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Value" /></div>
        {Number.isNaN(iv) && (
          <div role="alert" className="rounded-xl border border-border p-4 text-sm text-muted-foreground">
            Enter the value as a number, such as 0.5, 1/2 or √3/2.
          </div>
        )}
        {Math.abs(iv) > 1 && (
          <div role="alert" className="rounded-xl border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950 p-4 text-sm">
            Inverse sine and cosine only accept values from −1 to 1, because no angle has a sine or cosine outside that range. Inverse tangent accepts any value.
          </div>
        )}
        {!Number.isNaN(iv) && <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="rounded-xl bg-primary/10 p-3 text-center"><p className="text-xs text-muted-foreground">asin({typedValue})</p><p className="text-lg font-bold text-primary">{fmtAngle(asin)}</p></div>
          <div className="rounded-xl bg-primary/10 p-3 text-center"><p className="text-xs text-muted-foreground">acos({typedValue})</p><p className="text-lg font-bold text-primary">{fmtAngle(acos)}</p></div>
          <div className="rounded-xl bg-primary/10 p-3 text-center"><p className="text-xs text-muted-foreground">atan({typedValue})</p><p className="text-lg font-bold text-primary">{fmtAngle(atan)}</p></div>
        </div>}
      </div>

      <div className="rounded-xl border border-border p-5 space-y-4">
        <h3 className="font-semibold">Solve a Triangle</h3>
        <p className="text-sm text-muted-foreground">Fill in any three boxes, at least one of them a side. Side a faces angle A, b faces B and c faces C. For a right-angled triangle, type 90 for angle C, and side c is the hypotenuse.</p>
        <div className="grid grid-cols-3 gap-3">
          {['Side a', 'Side b', 'Side c', 'Angle A (°)', 'Angle B (°)', 'Angle C (°)'].map((name, i) => (
            <div key={name}><label htmlFor={`trig-tri-${i}`} className="block text-sm font-medium mb-2">{name}</label><input id={`trig-tri-${i}`} type="text" autoComplete="off" autoCapitalize="off" spellCheck={false} value={triangle[i]} onChange={(e) => setTriangle(triangle.map((v, k) => (k === i ? e.target.value : v)))} className="w-full rounded-xl border border-input bg-background px-3 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring" /></div>
          ))}
        </div>
        {triangle.some((v) => v !== '') && <button type="button" onClick={() => setTriangle(NO_TRIANGLE)} className="px-3 py-1.5 rounded-lg bg-muted text-sm font-medium hover:bg-accent">Clear the triangle</button>}
        {solved && 'error' in solved && (
          <div role="alert" className="rounded-xl border border-border p-4 text-sm text-muted-foreground">{solved.error}</div>
        )}
        {solved && 'triangles' in solved && (
          <>
            <p className="text-sm text-muted-foreground">{solved.method}</p>
            {solved.triangles.map((t, n) => (
              <div key={n} className="space-y-2">
                {solved.triangles.length > 1 && <p className="text-sm font-medium">Triangle {n + 1}</p>}
                <div className="grid grid-cols-3 gap-2 text-center break-words">
                  {t.sides.map((v, i) => <div key={i} className="rounded-xl bg-primary/10 px-1 py-3"><p className="text-xs text-muted-foreground">Side {'abc'[i]}</p><p className="text-sm sm:text-base font-bold text-primary">{short(v)}</p></div>)}
                  {t.angles.map((v, i) => <div key={i} className="rounded-xl bg-muted/50 px-1 py-3"><p className="text-xs text-muted-foreground">Angle {'ABC'[i]}</p><p className="text-sm sm:text-base font-bold">{short(v)}°</p></div>)}
                </div>
                <p className="text-sm text-muted-foreground">Area: ½ × a × b × sin C = {short((t.sides[0] * t.sides[1] * sinDeg(t.angles[2])) / 2)}</p>
              </div>
            ))}
          </>
        )}
      </div>
    </div>
  )
}
