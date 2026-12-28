import { useState } from 'react'

/** Reads what people paste: "1,250", "£1,250", "12.5%". Blank or unreadable gives NaN. */
const num = (s: string) => {
  const clean = s.replace(/[£%,\s]/g, '')
  return clean === '' ? NaN : Number(clean)
}
/** Up to 4 decimals, or 3 significant figures when the answer is smaller than that would show. */
const fmt = (n: number) => {
  if (!Number.isFinite(n)) return ''
  const small = n !== 0 && Math.abs(n) < 0.01
  return n.toLocaleString('en-GB', small ? { maximumSignificantDigits: 3 } : { maximumFractionDigits: 4 })
}
const pct = (n: number) => (fmt(n) ? `${fmt(n)}%` : '')

const FIELD = 'rounded-lg border border-input bg-background px-3 py-2 text-center font-medium focus:outline-none focus:ring-2 focus:ring-ring'
const TEXT = 'text-sm text-muted-foreground'

function Field({ value, set, label, wide }: { value: string; set: (v: string) => void; label: string; wide?: boolean }) {
  return <input type="text" inputMode="decimal" value={value} onChange={(e) => set(e.target.value)} aria-label={label} className={`${wide ? 'w-28' : 'w-24'} ${FIELD}`} />
}

export default function PercentageCalculator() {
  const [ofPct, setOfPct] = useState('15')
  const [ofNum, setOfNum] = useState('240')
  const [part, setPart] = useState('36')
  const [whole, setWhole] = useState('240')
  const [from, setFrom] = useState('200')
  const [to, setTo] = useState('240')
  const [dir, setDir] = useState<'up' | 'down'>('up')
  const [byPct, setByPct] = useState('20')
  const [byNum, setByNum] = useState('200')
  const [revNum, setRevNum] = useState('240')
  const [revDir, setRevDir] = useState<'up' | 'down'>('up')
  const [revPct, setRevPct] = useState('20')
  const [top, setTop] = useState('1')
  const [bottom, setBottom] = useState('13750')
  const [ofTop, setOfTop] = useState('2')
  const [ofBottom, setOfBottom] = useState('3')
  const [ofWhole, setOfWhole] = useState('10')

  const ofResult = (num(ofPct) / 100) * num(ofNum)
  const whatResult = (num(part) / num(whole)) * 100
  // Divide by the size of the starting number, so that -100 to -50 reads as a rise.
  const change = ((num(to) - num(from)) / Math.abs(num(from))) * 100
  const byResult = num(byNum) * (1 + ((dir === 'up' ? 1 : -1) * num(byPct)) / 100)
  const revFactor = 1 + ((revDir === 'up' ? 1 : -1) * num(revPct)) / 100
  const original = revFactor > 0 ? num(revNum) / revFactor : NaN
  const fraction = (num(top) / num(bottom)) * 100
  // "1 in 13750", "1/13750" or "1:137,500" typed into one box
  const wholeRatio = [top, bottom].some((s) => /[a-z/:]/i.test(s) && Number.isNaN(num(s)))
  const share = (num(ofTop) / num(ofBottom)) * num(ofWhole)

  const card = 'rounded-xl border border-border p-5 space-y-3'
  const row = 'flex items-center gap-2 flex-wrap'
  const answer = 'text-lg font-bold text-primary min-w-[60px]'
  const dirSelect = (value: 'up' | 'down', set: (v: 'up' | 'down') => void, up: string, down: string, label: string) => (
    <select value={value} onChange={(e) => set(e.target.value as 'up' | 'down')} aria-label={label} className="rounded-lg border border-input bg-background px-3 py-2 font-medium focus:outline-none focus:ring-2 focus:ring-ring">
      <option value="up">{up}</option>
      <option value="down">{down}</option>
    </select>
  )

  return (
    <div className="space-y-4">
      <div className={card}>
        <h3 className="font-semibold">What is X% of Y?</h3>
        <div className={row}>
          <Field value={ofPct} set={setOfPct} label="Percentage" />
          <span className={TEXT}>% of</span>
          <Field value={ofNum} set={setOfNum} label="Number" wide />
          <span className={TEXT}>=</span>
          <span className={answer} aria-live="polite">{fmt(ofResult)}</span>
        </div>
      </div>

      <div className={card}>
        <h3 className="font-semibold">X is what % of Y?</h3>
        <div className={row}>
          <Field value={part} set={setPart} label="Part" />
          <span className={TEXT}>is what % of</span>
          <Field value={whole} set={setWhole} label="Whole" wide />
          <span className={TEXT}>=</span>
          <span className={answer} aria-live="polite">{pct(whatResult)}</span>
        </div>
      </div>

      <div className={card}>
        <h3 className="font-semibold">Percentage change</h3>
        <div className={row}>
          <span className={TEXT}>From</span>
          <Field value={from} set={setFrom} label="Old value" wide />
          <span className={TEXT}>to</span>
          <Field value={to} set={setTo} label="New value" wide />
          <span className={TEXT}>=</span>
          <span className={`text-lg font-bold min-w-[60px] ${change < 0 ? 'text-destructive' : 'text-green-600'}`} aria-live="polite">{pct(change) && `${change > 0 ? '+' : ''}${pct(change)}`}</span>
        </div>
        {num(from) === 0 && <p className={TEXT}>A change from zero has no percentage, because there is nothing to divide by. Quote the change in the number itself.</p>}
        {num(from) < 0 && <p className={TEXT}>The starting number is negative, so the change is measured against its size. Many reports leave such a percentage out because it is easy to misread.</p>}
      </div>

      <div className={card}>
        <h3 className="font-semibold">Increase or decrease a number by a percentage</h3>
        <div className={row}>
          {dirSelect(dir, setDir, 'Increase', 'Decrease', 'Increase or decrease')}
          <Field value={byNum} set={setByNum} label="Number to change" wide />
          <span className={TEXT}>by</span>
          <Field value={byPct} set={setByPct} label="Percentage to change it by" />
          <span className={TEXT}>% =</span>
          <span className={answer} aria-live="polite">{fmt(byResult)}</span>
        </div>
      </div>

      <div className={card}>
        <h3 className="font-semibold">Reverse percentage: find the original</h3>
        <div className={row}>
          <Field value={revNum} set={setRevNum} label="Final number" wide />
          <span className={TEXT}>is after</span>
          {dirSelect(revDir, setRevDir, 'an increase of', 'a decrease of', 'Was it an increase or a decrease')}
          <Field value={revPct} set={setRevPct} label="Percentage already applied" />
          <span className={TEXT}>%, so it was</span>
          <span className={answer} aria-live="polite">{fmt(original)}</span>
        </div>
      </div>

      <div className={card}>
        <h3 className="font-semibold">Fraction or &ldquo;1 in X&rdquo; as a percentage</h3>
        <div className={row}>
          <Field value={top} set={setTop} label="Top of the fraction" />
          <span className={TEXT}>in</span>
          <Field value={bottom} set={setBottom} label="Bottom of the fraction" wide />
          <span className={TEXT}>=</span>
          <span className={answer} aria-live="polite">{pct(fraction)}</span>
        </div>
        {wholeRatio && <p className={TEXT}>Put one number in each box: for 1 in 13,750 that is 1 and 13750.</p>}
      </div>

      <div className={card}>
        <h3 className="font-semibold">Fraction of a number</h3>
        <div className={row}>
          <Field value={ofTop} set={setOfTop} label="Top of the fraction to take" />
          <span className={TEXT}>/</span>
          <Field value={ofBottom} set={setOfBottom} label="Bottom of the fraction to take" />
          <span className={TEXT}>of</span>
          <Field value={ofWhole} set={setOfWhole} label="Number to take the fraction of" wide />
          <span className={TEXT}>=</span>
          <span className={answer} aria-live="polite">{fmt(share)}</span>
        </div>
      </div>
    </div>
  )
}
