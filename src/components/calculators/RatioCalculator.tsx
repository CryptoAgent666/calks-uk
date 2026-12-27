import { useState } from 'react'

function gcd(a: number, b: number): number { return b === 0 ? Math.abs(a) : gcd(b, a % b) }

// 0.0000001 is written as 1e-7, so the exponent counts as decimals too
const decimals = (n: number) => { const [m, e] = String(n).split('e-'); return (m.split('.')[1] ?? '').length + Number(e ?? 0) }
// Below 1, two decimals would turn 0.005 into 0.01, so small answers keep four significant figures
const show = (n: number) => n.toLocaleString('en-GB', Math.abs(n) < 1 ? { maximumSignificantDigits: 4 } : { maximumFractionDigits: 2 })

/** 12 and 8 give 3 : 2, and 0.5 and 1.5 give 1 : 3: decimals are cleared before the common divisor is taken */
function simplify(a: number, b: number) {
  const k = 10 ** Math.max(decimals(a), decimals(b))
  const x = Math.round(a * k)
  const y = Math.round(b * k)
  if (!x || !y || !Number.isSafeInteger(x) || !Number.isSafeInteger(y)) return `${a} : ${b}`
  const g = gcd(x, y) || 1
  return `${x / g} : ${y / g}`
}

export default function RatioCalculator() {
  const [a, setA] = useState('3')
  const [b, setB] = useState('4')
  const [total, setTotal] = useState('700')
  const [known, setKnown] = useState('')
  const [side, setSide] = useState<'first' | 'second'>('first')

  const av = parseFloat(a) || 0
  const bv = parseFloat(b) || 0
  const tv = parseFloat(total.replace(/[£,\s]/g, '')) || 0
  const sum = av + bv
  const partA = sum > 0 ? (av / sum) * tv : 0
  const partB = sum > 0 ? (bv / sum) * tv : 0
  const kv = parseFloat(known.replace(/[£,\s]/g, '')) || 0
  const otherPart = av > 0 && bv > 0 ? (side === 'first' ? (kv * bv) / av : (kv * av) / bv) : 0

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3 flex-wrap justify-center">
        <input type="number" min="0" step="any" aria-label="First number in the ratio" value={a} onChange={(e) => setA(e.target.value)} placeholder="3" className="w-24 rounded-xl border border-input bg-background px-4 py-3 text-center text-lg font-medium focus:outline-none focus:ring-2 focus:ring-ring" />
        <span className="text-2xl font-bold">:</span>
        <input type="number" min="0" step="any" aria-label="Second number in the ratio" value={b} onChange={(e) => setB(e.target.value)} placeholder="4" className="w-24 rounded-xl border border-input bg-background px-4 py-3 text-center text-lg font-medium focus:outline-none focus:ring-2 focus:ring-ring" />
      </div>

      <div>
        <label className="block text-sm font-medium mb-2">Total Amount to Divide</label>
        <input type="text" inputMode="numeric" value={total} onChange={(e) => setTotal(e.target.value)} placeholder="700" className="w-full rounded-xl border border-input bg-background px-4 py-3 text-lg font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Total Amount to Divide" />
      </div>

      {av > 0 && bv > 0 && (
        <div className="space-y-4 animate-fade-in-up">
          {tv > 0 && <div className="grid grid-cols-2 gap-3">
            <div className="rounded-xl bg-primary/10 p-4 text-center"><p className="text-xs text-muted-foreground">Part A ({av})</p><p className="text-2xl font-bold text-primary">{show(partA)}</p></div>
            <div className="rounded-xl bg-muted/50 p-4 text-center"><p className="text-xs text-muted-foreground">Part B ({bv})</p><p className="text-2xl font-bold">{show(partB)}</p></div>
          </div>}
          <div className="rounded-xl border border-border p-4 text-sm text-center">
            <p className="text-muted-foreground">Simplified ratio: <span className="font-bold text-foreground">{simplify(av, bv)}</span></p>
            <p className="text-muted-foreground">A is {((av / sum) * 100).toFixed(1)}% &middot; B is {((bv / sum) * 100).toFixed(1)}%</p>
          </div>
          <div className="rounded-xl border border-border p-4 space-y-3">
            <p className="text-sm font-medium">Find a missing value in the same ratio</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <select aria-label="Which value you know" value={side} onChange={(e) => setSide(e.target.value as 'first' | 'second')} className="w-full rounded-xl border border-input bg-background px-4 py-3 text-base focus:outline-none focus:ring-2 focus:ring-ring">
                <option value="first">I know the first value</option>
                <option value="second">I know the second value</option>
              </select>
              <input type="text" inputMode="decimal" aria-label="The value you know" value={known} onChange={(e) => setKnown(e.target.value)} placeholder="e.g. 200" className="w-full rounded-xl border border-input bg-background px-4 py-3 text-base focus:outline-none focus:ring-2 focus:ring-ring" />
            </div>
            {kv > 0 && <p className="text-sm text-center break-words">{av} : {bv} = {side === 'first' ? <>{show(kv)} : <span className="font-bold text-primary">{show(otherPart)}</span></> : <><span className="font-bold text-primary">{show(otherPart)}</span> : {show(kv)}</>}</p>}
          </div>
        </div>
      )}
    </div>
  )
}
