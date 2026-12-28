import { useState, useMemo } from 'react'

type Op = '+' | '-' | '*' | '/'

function gcd(a: number, b: number): number { return b === 0 ? Math.abs(a) : gcd(b, a % b) }

function calculate(n1: number, d1: number, op: Op, n2: number, d2: number) {
  if (d1 === 0 || d2 === 0) return null
  if (op === '/' && n2 === 0) return null

  let rn: number, rd: number
  switch (op) {
    case '+': rn = n1 * d2 + n2 * d1; rd = d1 * d2; break
    case '-': rn = n1 * d2 - n2 * d1; rd = d1 * d2; break
    case '*': rn = n1 * n2; rd = d1 * d2; break
    case '/': rn = n1 * d2; rd = d1 * n2; break
  }

  if (rd < 0) { rn = -rn; rd = -rd }
  const g = gcd(rn, rd)
  const sn = rn / g
  const sd = rd / g
  const decimal = sn / sd

  // Mixed number
  const whole = Math.trunc(decimal)
  const remN = Math.abs(sn) - Math.abs(whole) * sd
  const mixed = whole !== 0 && remN > 0 ? `${whole} ${remN}/${sd}` : whole !== 0 && remN === 0 ? `${whole}` : `${sn}/${sd}`

  return { numerator: sn, denominator: sd, decimal, mixed }
}

/** Numerator of a mixed number: 2 and 3/4 is 11/4, and -1 and 1/2 is -3/2. */
function withWhole(whole: string, n: number, d: number) {
  const w = parseInt(whole) || 0
  return w < 0 ? w * d - n : w * d + n
}

export default function FractionCalculator() {
  const [w1, setW1] = useState('')
  const [w2, setW2] = useState('')
  const [n1, setN1] = useState('1')
  const [d1, setD1] = useState('2')
  const [op, setOp] = useState<Op>('+')
  const [n2, setN2] = useState('1')
  const [d2, setD2] = useState('3')

  const typed = [w1, n1, d1, w2, n2, d2].filter((t) => t.trim() !== '').map(Number)
  const zeroBelow = [d1, d2].some((t) => t.trim() !== '' && Number(t) === 0)
  const problem = typed.some((t) => !Number.isInteger(t))
    ? 'Use whole numbers in the boxes. For 1.5, enter 1 and 1/2.'
    : zeroBelow ? 'The bottom number of a fraction cannot be 0.' : ''

  const result = useMemo(() => {
    const b1 = parseInt(d1) || 1
    const b2 = parseInt(d2) || 1
    return calculate(withWhole(w1, parseInt(n1) || 0, b1), b1, op, withWhole(w2, parseInt(n2) || 0, b2), b2)
  }, [w1, n1, d1, op, w2, n2, d2])

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3 flex-wrap justify-center">
        <div className="flex items-center gap-1">
        <input type="number" aria-label="First whole number (optional)" value={w1} onChange={(e) => setW1(e.target.value)} className="w-12 rounded-lg border border-input bg-background px-1 py-2 text-center text-lg font-medium focus:outline-none focus:ring-2 focus:ring-ring" />
        <div className="text-center">
          <input type="number" aria-label="First numerator" value={n1} onChange={(e) => setN1(e.target.value)} className="w-16 rounded-lg border border-input bg-background px-2 py-2 text-center text-lg font-medium focus:outline-none focus:ring-2 focus:ring-ring" />
          <div className="border-t-2 border-foreground my-1 mx-2" />
          <input type="number" aria-label="First denominator" value={d1} onChange={(e) => setD1(e.target.value)} className="w-16 rounded-lg border border-input bg-background px-2 py-2 text-center text-lg font-medium focus:outline-none focus:ring-2 focus:ring-ring" />
        </div>
        </div>

        <div className="flex gap-1">
          {(['+', '-', '*', '/'] as Op[]).map(o => (
            <button aria-pressed={op === o} key={o} onClick={() => setOp(o)} className={`w-10 h-10 rounded-lg text-lg font-bold transition-colors ${op === o ? 'bg-primary text-primary-foreground' : 'bg-muted hover:bg-accent'}`}>{o === '*' ? '\u00d7' : o === '/' ? '\u00f7' : o}</button>
          ))}
        </div>

        <div className="flex items-center gap-1">
        <input type="number" aria-label="Second whole number (optional)" value={w2} onChange={(e) => setW2(e.target.value)} className="w-12 rounded-lg border border-input bg-background px-1 py-2 text-center text-lg font-medium focus:outline-none focus:ring-2 focus:ring-ring" />
        <div className="text-center">
          <input type="number" aria-label="Second numerator" value={n2} onChange={(e) => setN2(e.target.value)} className="w-16 rounded-lg border border-input bg-background px-2 py-2 text-center text-lg font-medium focus:outline-none focus:ring-2 focus:ring-ring" />
          <div className="border-t-2 border-foreground my-1 mx-2" />
          <input type="number" aria-label="Second denominator" value={d2} onChange={(e) => setD2(e.target.value)} className="w-16 rounded-lg border border-input bg-background px-2 py-2 text-center text-lg font-medium focus:outline-none focus:ring-2 focus:ring-ring" />
        </div>
        </div>

        <span className="text-2xl font-bold">=</span>

        {!problem && result && (
          <div className="text-center">
            <p className="text-2xl font-bold text-primary">{result.numerator}/{result.denominator}</p>
            <p className="text-sm text-muted-foreground">{result.mixed} = {Number(result.decimal.toFixed(6)).toString()}</p>
          </div>
        )}
      </div>
      {(problem || !result) && <p role="status" className="text-sm text-center">{problem || 'Enter a number to divide by. It cannot be 0.'}</p>}
      <p className="text-xs text-center text-muted-foreground">For a mixed number such as 2 3/4, put the 2 in the box before the fraction. Leave that box empty for a plain fraction.</p>
    </div>
  )
}
