import { useState } from 'react'
import { parseMath } from '@/utils'

// Ten significant figures with trailing zeros dropped from the decimals only,
// leaving the zeros of 1000000000 and the exponent of 1e+10 alone
function fmt(v: number) {
  if (Number.isNaN(v)) return '—'
  if (!Number.isFinite(v)) return 'Too large to compute'
  const s = v.toPrecision(10)
  if (s.includes('e')) return s.replace(/\.?0+e/, 'e')
  return s.includes('.') ? s.replace(/\.?0+$/, '') : s
}

// A negative base only has a real power when the exponent reduces to an odd
// denominator, so (-32)^0.2 = -2 while (-8)^0.5 has no real result
function realPower(n: number, k: number) {
  if (n >= 0 || Number.isInteger(k)) return Math.pow(n, k)
  for (let q = 3; q <= 999; q += 2) {
    const top = Math.round(k * q)
    if (top !== 0 && Math.abs(k * q - top) < 1e-12) return (top % 2 ? -1 : 1) * Math.pow(-n, k)
  }
  return NaN
}

// Whole-number powers multiply exactly while the answer stays a safe integer
function power(n: number, k: number) {
  if (Number.isInteger(n) && Number.isInteger(k) && k > 0 && Math.abs(n) > 1) {
    let r = 1
    for (let i = 0; i < k && Number.isSafeInteger(r); i++) r *= n
    if (Number.isSafeInteger(r)) return r
  }
  return realPower(n, k)
}

function powerText(n: number, k: number) {
  if (n === 0 && k < 0) return 'Undefined'
  const v = power(n, k)
  if (Number.isNaN(v)) return 'No real result'
  if (v === 0 && n !== 0) return 'Too small to compute'
  if (Number.isInteger(n) && Number.isInteger(k) && k > 0 && Number.isSafeInteger(v)) return String(v)
  return fmt(v)
}

function rootText(x: number, k: number) {
  if (x < 0 && k % 2 === 0) return 'No real root'
  const r = Math.sign(x) * Math.pow(Math.abs(x), 1 / k)
  const whole = Math.round(r)
  if (power(whole, k) === x) return Number.isSafeInteger(whole) ? String(whole) : fmt(whole)
  return fmt(r)
}

function ordinal(k: number) {
  const tens = k % 100
  if (tens >= 11 && tens <= 13) return `${k}th`
  return `${k}${['th', 'st', 'nd', 'rd'][k % 10] ?? 'th'}`
}

// Long decimals such as 1/3 are shortened in the labels only
const short = (n: number) => (Number.isInteger(n) ? n : Number(n.toPrecision(10)))

const inBrackets = (n: number) => (n < 0 ? `(${short(n)})` : `${short(n)}`)

export default function SqrtCalculator() {
  const [number, setNumber] = useState('144')
  const [degree, setDegree] = useState('4')
  const [customPower, setPower] = useState('0.5')
  const [log, setLog] = useState('100')

  // An empty box is null, so a typed 0 still gets its answer
  const n = parseMath(number)
  const k = parseMath(degree)
  const p = parseMath(customPower)
  const lg = parseMath(log)
  const degreeOk = k !== null && Number.isInteger(k) && k >= 2

  const log10Result = lg !== null && lg > 0 ? Math.log10(lg) : NaN
  const lnResult = lg !== null && lg > 0 ? Math.log(lg) : NaN
  const log2Result = lg !== null && lg > 0 ? Math.log2(lg) : NaN

  return (
    <div className="space-y-8">
      <div className="rounded-xl border border-border p-5 space-y-4">
        <h3 className="font-semibold">Roots & Powers</h3>
        <div>
          <label className="block text-sm font-medium mb-2">Number</label>
          <input type="text" autoComplete="off" autoCapitalize="off" spellCheck={false} value={number} onChange={(e) => setNumber(e.target.value)} placeholder="144" className="w-full rounded-xl border border-input bg-background px-4 py-3 text-lg font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Number" />
        </div>
        {number.trim() !== '' && n === null && (
          <p role="alert" className="text-sm text-destructive">Enter a number, such as 144, 1,000, 0.25, 1/2 or √2.</p>
        )}
        {n !== null && (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 animate-fade-in-up">
            <div className="rounded-xl bg-primary/10 px-1 py-4 text-center"><p className="text-xs text-muted-foreground">&radic;{short(n)}</p><p className="text-base sm:text-lg font-bold text-primary break-all">{rootText(n, 2)}</p></div>
            <div className="rounded-xl bg-muted/50 px-1 py-4 text-center"><p className="text-xs text-muted-foreground">&#8731;{short(n)}</p><p className="text-base sm:text-lg font-bold break-all">{rootText(n, 3)}</p></div>
            <div className="rounded-xl bg-muted/50 px-1 py-4 text-center"><p className="text-xs text-muted-foreground">{inBrackets(n)}&sup2;</p><p className="text-base sm:text-lg font-bold break-all">{powerText(n, 2)}</p></div>
            <div className="rounded-xl bg-muted/50 px-1 py-4 text-center"><p className="text-xs text-muted-foreground">{inBrackets(n)}&sup3;</p><p className="text-base sm:text-lg font-bold break-all">{powerText(n, 3)}</p></div>
          </div>
        )}
        {n !== null && n < 0 && (
          <p className="text-sm text-muted-foreground">Negative numbers have no real square root. Odd roots, such as the cube root, still exist.</p>
        )}
        <div className="grid grid-cols-2 gap-4 items-end">
          <div>
            <label className="block text-sm font-medium mb-2">Root degree (n)</label>
            <input type="number" step="1" min="2" value={degree} onChange={(e) => setDegree(e.target.value)} placeholder="4" className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Root degree (n)" />
          </div>
          {n !== null && degreeOk && k !== null && <div className="rounded-xl bg-primary/10 px-1 py-3 text-center"><p className="text-xs text-muted-foreground">{ordinal(k)} root of {short(n)}</p><p className="text-base sm:text-lg font-bold text-primary break-all">{rootText(n, k)}</p></div>}
        </div>
        {degree.trim() !== '' && !degreeOk && (
          <p role="alert" className="text-sm text-destructive">The root degree must be a whole number of 2 or more.</p>
        )}
        <div className="grid grid-cols-2 gap-4 items-end">
          <div>
            <label className="block text-sm font-medium mb-2">Custom power (n^x)</label>
            <input type="text" autoComplete="off" autoCapitalize="off" spellCheck={false} value={customPower} onChange={(e) => setPower(e.target.value)} placeholder="0.5" className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Custom power (n^x)" />
          </div>
          {n !== null && p !== null && <div className="rounded-xl bg-primary/10 px-1 py-3 text-center"><p className="text-xs text-muted-foreground break-words">{inBrackets(n)}^{short(p)}</p><p className="text-base sm:text-lg font-bold text-primary break-all">{powerText(n, p)}</p></div>}
        </div>
        {customPower.trim() !== '' && p === null && (
          <p role="alert" className="text-sm text-destructive">Enter the power as a number, such as 0.5, 1/3 or -2.</p>
        )}
        {n === 0 && p === 0 && (
          <p className="text-sm text-muted-foreground">0^0 is undefined in some contexts and taken as 1 by convention in others.</p>
        )}
        {n === 0 && p !== null && p < 0 && (
          <p className="text-sm text-muted-foreground">Zero to a negative power would mean dividing by zero.</p>
        )}
        {n !== null && <p className="text-xs text-muted-foreground">Decimal results show 10 significant figures. Exact whole numbers are shown in full up to 9,007,199,254,740,991.</p>}
      </div>

      <div className="rounded-xl border border-border p-5 space-y-4">
        <h3 className="font-semibold">Logarithms</h3>
        <div>
          <label className="block text-sm font-medium mb-2">Number</label>
          <input type="text" autoComplete="off" autoCapitalize="off" spellCheck={false} value={log} onChange={(e) => setLog(e.target.value)} placeholder="100" className="w-full rounded-xl border border-input bg-background px-4 py-3 text-lg font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Number" />
        </div>
        {lg !== null && lg > 0 && (
          <div className="grid grid-cols-3 gap-3 animate-fade-in-up">
            <div className="rounded-xl bg-primary/10 px-1 py-4 text-center"><p className="text-xs text-muted-foreground">log&#x2081;&#x2080;({short(lg)})</p><p className="text-base sm:text-lg font-bold text-primary break-all">{fmt(log10Result)}</p></div>
            <div className="rounded-xl bg-muted/50 px-1 py-4 text-center"><p className="text-xs text-muted-foreground">ln({short(lg)})</p><p className="text-base sm:text-lg font-bold break-all">{fmt(lnResult)}</p></div>
            <div className="rounded-xl bg-muted/50 px-1 py-4 text-center"><p className="text-xs text-muted-foreground">log&#x2082;({short(lg)})</p><p className="text-base sm:text-lg font-bold break-all">{fmt(log2Result)}</p></div>
          </div>
        )}
        {lg !== null && lg <= 0 && (
          <p role="alert" className="text-sm text-destructive">Logarithms are only defined for numbers above 0.</p>
        )}
        {log.trim() !== '' && lg === null && (
          <p role="alert" className="text-sm text-destructive">Enter a number, such as 144, 1,000, 0.25, 1/2 or √2.</p>
        )}
      </div>
    </div>
  )
}
