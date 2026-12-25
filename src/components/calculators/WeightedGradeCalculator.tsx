import { useState, useMemo } from 'react'
import CalcTabs from '@/components/CalcTabs'
import { summarise, markNeeded, classify, CLASS_TARGETS, pct, rawSummary, rawMarksNeeded, targetMarksFromPct, type Component, type Paper } from '@/data/weighted-grade'

// The weighted average, the mark-needed and the raw-marks maths live in src/data/weighted-grade.ts,
// shared with the page's worked examples.
//
// Two tabs since December 2026: weights and percentages (the page's own tool), and raw marks
// (formerly exam-score-calculator; /calculator/exam-score-calculator/ redirects to #raw-marks).

interface Row { name: string; weight: string; mark: string }

const DEFAULT_ROWS: Row[] = [
  { name: 'Coursework', weight: '40', mark: '68' },
  { name: 'Exam 1', weight: '30', mark: '72' },
  { name: 'Exam 2', weight: '30', mark: '' },
]

const toComponent = (r: Row): Component => {
  const w = parseFloat(r.weight)
  const m = parseFloat(r.mark)
  return { name: r.name, weight: Number.isFinite(w) && w > 0 ? w : 0, mark: r.mark.trim() === '' || !Number.isFinite(m) ? null : Math.min(100, Math.max(0, m)) }
}

const inputCls = 'rounded-lg border border-input bg-background px-2 py-2 text-sm text-center font-medium focus:outline-none focus:ring-2 focus:ring-ring'

function ByWeight() {
  const [rows, setRows] = useState<Row[]>(DEFAULT_ROWS)
  const [target, setTarget] = useState('70')

  const addRow = () => setRows([...rows, { name: `Component ${rows.length + 1}`, weight: '', mark: '' }])
  const removeRow = (i: number) => setRows(rows.filter((_, idx) => idx !== i))
  const update = (i: number, patch: Partial<Row>) => setRows(rows.map((r, idx) => (idx === i ? { ...r, ...patch } : r)))

  const items = useMemo(() => rows.map(toComponent), [rows])
  const s = useMemo(() => summarise(items), [items])
  const t = parseFloat(target)
  const need = Number.isFinite(t) ? markNeeded(items, t) : null
  const weightsOff = s.totalWeight > 0 && Math.abs(s.totalWeight - 100) > 0.01
  const pending = items.filter((c) => c.weight > 0 && c.mark === null)

  return (
    <div className="space-y-6">
      <div>
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-sm font-semibold">Assessment components</h3>
          <button onClick={addRow} className="px-3 py-1.5 rounded-lg bg-primary text-primary-foreground text-sm font-medium hover:bg-primary/90">+ Add</button>
        </div>
        <div className="grid grid-cols-[1fr_4rem_4rem_auto] gap-2 text-xs text-muted-foreground mb-1 px-0.5">
          <span>Component</span><span className="text-center">Weight %</span><span className="text-center">Mark %</span><span className="w-8" />
        </div>
        <div className="space-y-2">
          {rows.map((r, i) => (
            <div key={i} className="grid grid-cols-[1fr_4rem_4rem_auto] items-center gap-2">
              <input type="text" value={r.name} onChange={(e) => update(i, { name: e.target.value })} aria-label={`Component ${i + 1} name`} className="min-w-0 rounded-lg border border-input bg-background px-2 sm:px-3 py-2 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-ring" />
              <input type="number" inputMode="decimal" min="0" max="100" value={r.weight} onChange={(e) => update(i, { weight: e.target.value })} aria-label={`${r.name || `Component ${i + 1}`} weight in per cent`} className={inputCls} />
              <input type="number" inputMode="decimal" min="0" max="100" value={r.mark} placeholder="to sit" onChange={(e) => update(i, { mark: e.target.value })} aria-label={`${r.name || `Component ${i + 1}`} mark in per cent, blank if not yet sat`} className={`${inputCls} placeholder:text-xs`} />
              <button onClick={() => removeRow(i)} aria-label={`Remove ${r.name || `component ${i + 1}`}`} className="w-8 py-2 rounded-lg bg-muted hover:bg-destructive/10 text-sm">x</button>
            </div>
          ))}
        </div>
        <p className="mt-2 text-xs text-muted-foreground">Leave the mark blank for anything you have not sat or had back yet. Weights can be percentages or credits.</p>
      </div>

      {weightsOff && (
        <div className="rounded-xl bg-orange-100 dark:bg-orange-950 p-3 text-sm text-orange-800 dark:text-orange-300 text-center">
          Weights add up to {pct(s.totalWeight)}, not 100. Each counts as its share of {pct(s.totalWeight)}, which is right for credits but worth checking for percentages.
        </div>
      )}

      <div>
        <p className="text-sm font-medium mb-2">Target overall mark</p>
        <div className="flex flex-wrap items-center gap-2">
          {CLASS_TARGETS.map((c) => (
            <button
              key={c.label}
              onClick={() => setTarget(String(c.mark))}
              aria-pressed={t === c.mark}
              className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${t === c.mark ? 'bg-primary text-primary-foreground' : 'bg-muted hover:bg-accent'}`}
            >
              {c.label} {c.mark}%
            </button>
          ))}
          <label className="flex items-center gap-1 text-sm">
            <span className="sr-only">Custom target in per cent</span>
            <input type="number" inputMode="decimal" min="0" max="100" value={target} onChange={(e) => setTarget(e.target.value)} className={`w-20 ${inputCls}`} />
            <span className="text-muted-foreground">%</span>
          </label>
        </div>
      </div>

      <div className="space-y-4 animate-fade-in-up" aria-live="polite">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="rounded-2xl bg-primary/10 p-5 text-center">
            <p className="text-sm text-muted-foreground">{s.final !== null ? 'Weighted average' : `Average so far (${pct(s.doneWeight)} of ${pct(s.totalWeight)} done)`}</p>
            <p className="text-4xl font-bold text-primary mt-1">{s.final !== null ? `${pct(s.final)}%` : s.averageSoFar !== null ? `${pct(s.averageSoFar)}%` : '–'}</p>
            {s.final !== null && <p className="text-base font-semibold mt-1">{classify(s.final).label}</p>}
            {s.final === null && s.totalWeight > 0 && <p className="text-xs text-muted-foreground mt-1">Final mark will be between {pct(s.floor)}% and {pct(s.ceiling)}%</p>}
          </div>
          <div className={`rounded-2xl p-5 text-center ${!need || need.status === 'complete' ? 'bg-muted/50' : need.status === 'unreachable' ? 'bg-destructive/10' : 'bg-green-100 dark:bg-green-950'}`}>
            {s.totalWeight <= 0 ? (
              <p className="text-sm text-muted-foreground">Give each component a weight.</p>
            ) : !need ? (
              <p className="text-sm text-muted-foreground">Enter a target mark.</p>
            ) : need.status === 'complete' ? (
              <>
                <p className="text-sm text-muted-foreground">Target {pct(t)}%</p>
                <p className="text-2xl font-bold mt-1">{s.final !== null && s.final >= t ? 'Reached' : 'Missed'}</p>
                <p className="text-xs text-muted-foreground mt-1">Every component has a mark. Blank a mark to see what you need on it.</p>
              </>
            ) : (
              <>
                <p className="text-sm text-muted-foreground">Needed on {pending.length === 1 ? pending[0].name : `the remaining ${pct(s.remainingWeight)}`} for {pct(t)}%</p>
                <p className={`text-4xl font-bold mt-1 ${need.status === 'unreachable' ? 'text-destructive' : 'text-green-700 dark:text-green-400'}`}>
                  {need.status === 'secured' ? 'Secured' : need.status === 'unreachable' ? 'Out of reach' : `${pct(need.mark as number)}%`}
                </p>
                <p className="text-xs text-muted-foreground mt-1">
                  {need.status === 'secured' ? `You reach ${pct(t)}% even with 0 on what is left, though most courses still require you to pass each part.`
                    : need.status === 'unreachable' ? `It would take ${pct(need.mark as number)}%; the most you can finish on is ${pct(s.ceiling)}%.`
                    : pending.length > 1 ? 'An average across everything still to come.' : 'Your mark on that component.'}
                </p>
              </>
            )}
          </div>
        </div>

        {s.final === null && s.remainingWeight > 0 && s.totalWeight > 0 && (
          <div className="rounded-xl border border-border overflow-hidden">
            <table className="w-full text-sm">
              <thead><tr className="bg-muted/30 text-left"><th className="p-2.5 font-medium">To finish on</th><th className="p-2.5 font-medium text-right">You need on the remaining {pct(s.remainingWeight)}</th></tr></thead>
              <tbody>
                {CLASS_TARGETS.map((c) => {
                  const n = markNeeded(items, c.mark)
                  return (
                    <tr key={c.label} className="border-t border-border">
                      <td className="p-2.5">{c.label} ({c.mark}%)</td>
                      <td className="p-2.5 text-right tabular-nums font-medium">{n.status === 'secured' ? 'Already secured' : n.status === 'unreachable' ? `Out of reach (${pct(n.mark as number)}%)` : `${pct(n.mark as number)}%`}</td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}

        {s.totalWeight > 0 && (
          <div className="space-y-1">
            {items.map((c, i) => c.weight > 0 && (
              <div key={i} className="flex items-center justify-between gap-3 text-sm">
                <span className="text-muted-foreground">{c.name || `Component ${i + 1}`} ({pct((c.weight / s.totalWeight) * 100)}% of the total)</span>
                <span className="font-medium tabular-nums">{c.mark === null ? 'not yet' : `${pct(c.mark)} → ${pct((c.mark * c.weight) / s.totalWeight)} points`}</span>
              </div>
            ))}
          </div>
        )}

        <p className="text-xs text-muted-foreground">
          Boundaries shown are the usual UK honours classes: First 70%, 2:1 60%, 2:2 50%, Third 40%. For a whole degree with year weightings, use the <a href="/calculator/degree-classification-calculator/" className="text-primary underline">degree classification calculator</a>; for A-level papers, set your own target, and the <a href="/calculator/a-level-grade-calculator/" className="text-primary underline">A-level grade calculator</a> turns grades into a profile and <a href="/calculator/ucas-points-calculator/" className="text-primary underline">UCAS points</a>. Marks out of a paper&apos;s maximum rather than percentages? Use the raw marks tab.
        </p>
      </div>
    </div>
  )
}

interface PaperRow { name: string; scored: string; outOf: string }

// Paper maxima of AQA A-level Chemistry (7405): 105, 105 and 90, added unscaled to a total of 300.
const DEFAULT_PAPERS: PaperRow[] = [
  { name: 'Paper 1', scored: '78', outOf: '105' },
  { name: 'Paper 2', scored: '81', outOf: '105' },
  { name: 'Paper 3', scored: '', outOf: '90' },
]

const toPaper = (r: PaperRow): Paper => {
  const o = parseFloat(r.outOf)
  const m = parseFloat(r.scored)
  const outOf = Number.isFinite(o) && o > 0 ? o : 0
  return { name: r.name, outOf, scored: r.scored.trim() === '' || !Number.isFinite(m) ? null : Math.min(outOf, Math.max(0, m)) }
}

function RawMarks() {
  const [rows, setRows] = useState<PaperRow[]>(DEFAULT_PAPERS)
  const [unit, setUnit] = useState<'pct' | 'marks'>('pct')
  const [target, setTarget] = useState('70')

  const addRow = () => setRows([...rows, { name: `Paper ${rows.length + 1}`, scored: '', outOf: '' }])
  const removeRow = (i: number) => setRows(rows.filter((_, idx) => idx !== i))
  const update = (i: number, patch: Partial<PaperRow>) => setRows(rows.map((r, idx) => (idx === i ? { ...r, ...patch } : r)))

  const papers = useMemo(() => rows.map(toPaper), [rows])
  const s = useMemo(() => rawSummary(papers), [papers])
  const tv = parseFloat(target)
  const targetMarks = Number.isFinite(tv) ? (unit === 'pct' ? targetMarksFromPct(tv, s.totalOutOf) : tv) : null
  const need = targetMarks !== null ? rawMarksNeeded(papers, targetMarks) : null
  const pending = papers.filter((p) => p.outOf > 0 && p.scored === null)
  const over = rows.some((r) => {
    const m = parseFloat(r.scored)
    const o = parseFloat(r.outOf)
    return Number.isFinite(m) && Number.isFinite(o) && m > o
  })
  const targetLabel = targetMarks === null ? '' : unit === 'pct' ? `${pct(tv)}% (${pct(targetMarks)} of ${pct(s.totalOutOf)})` : `${pct(targetMarks)} of ${pct(s.totalOutOf)}`

  const switchUnit = (next: 'pct' | 'marks') => {
    if (next === unit) return
    // Keep the same target when switching: 70% of 300 becomes 210 marks, and back.
    if (Number.isFinite(tv) && s.totalOutOf > 0) setTarget(pct(next === 'marks' ? targetMarksFromPct(tv, s.totalOutOf) : (tv / s.totalOutOf) * 100))
    setUnit(next)
  }

  return (
    <div className="space-y-6">
      <div>
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-sm font-semibold">Papers</h3>
          <button onClick={addRow} className="px-3 py-1.5 rounded-lg bg-primary text-primary-foreground text-sm font-medium hover:bg-primary/90">+ Add</button>
        </div>
        <div className="grid grid-cols-[1fr_4.5rem_4.5rem_auto] gap-2 text-xs text-muted-foreground mb-1 px-0.5">
          <span>Paper</span><span className="text-center">Marks</span><span className="text-center">Out of</span><span className="w-8" />
        </div>
        <div className="space-y-2">
          {rows.map((r, i) => (
            <div key={i} className="grid grid-cols-[1fr_4.5rem_4.5rem_auto] items-center gap-2">
              <input type="text" value={r.name} onChange={(e) => update(i, { name: e.target.value })} aria-label={`Paper ${i + 1} name`} className="min-w-0 rounded-lg border border-input bg-background px-2 sm:px-3 py-2 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-ring" />
              <input type="number" inputMode="decimal" min="0" value={r.scored} placeholder="to sit" onChange={(e) => update(i, { scored: e.target.value })} aria-label={`${r.name || `Paper ${i + 1}`} marks scored, blank if not yet sat`} className={`${inputCls} placeholder:text-xs`} />
              <input type="number" inputMode="decimal" min="1" value={r.outOf} onChange={(e) => update(i, { outOf: e.target.value })} aria-label={`${r.name || `Paper ${i + 1}`} maximum marks`} className={inputCls} />
              <button onClick={() => removeRow(i)} aria-label={`Remove ${r.name || `paper ${i + 1}`}`} className="w-8 py-2 rounded-lg bg-muted hover:bg-destructive/10 text-sm">x</button>
            </div>
          ))}
        </div>
        <p className="mt-2 text-xs text-muted-foreground">Leave the marks blank for a paper you have not sat yet. Marks are added up as they stand, so where your board scales a component, enter the scaled mark.</p>
      </div>

      {over && (
        <div className="rounded-xl bg-orange-100 dark:bg-orange-950 p-3 text-sm text-orange-800 dark:text-orange-300 text-center">
          A paper has more marks than its maximum, so it is counted at full marks. Check the figures.
        </div>
      )}

      <div>
        <p className="text-sm font-medium mb-2">Target overall</p>
        <div className="flex flex-wrap items-center gap-2">
          <div role="group" aria-label="Target given as" className="flex gap-1">
            <button onClick={() => switchUnit('pct')} aria-pressed={unit === 'pct'} className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${unit === 'pct' ? 'bg-primary text-primary-foreground' : 'bg-muted hover:bg-accent'}`}>Per cent</button>
            <button onClick={() => switchUnit('marks')} aria-pressed={unit === 'marks'} className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${unit === 'marks' ? 'bg-primary text-primary-foreground' : 'bg-muted hover:bg-accent'}`}>Marks</button>
          </div>
          <label className="flex items-center gap-1 text-sm">
            <span className="sr-only">{unit === 'pct' ? 'Target in per cent of the total' : 'Target in marks out of the total'}</span>
            <input type="number" inputMode="decimal" min="0" value={target} onChange={(e) => setTarget(e.target.value)} className={`w-24 ${inputCls}`} />
            <span className="text-muted-foreground">{unit === 'pct' ? '% of the total' : `out of ${pct(s.totalOutOf)}`}</span>
          </label>
        </div>
        <p className="mt-2 text-xs text-muted-foreground">A-level grade boundaries are published as a mark out of the total, so a past boundary can go in as a target in marks.</p>
      </div>

      <div className="space-y-4 animate-fade-in-up" aria-live="polite">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="rounded-2xl bg-primary/10 p-5 text-center">
            <p className="text-sm text-muted-foreground">{s.finalPct !== null ? 'Total' : `Marks so far (${pct(s.doneOutOf)} of ${pct(s.totalOutOf)} marked)`}</p>
            <p className="text-4xl font-bold text-primary mt-1">{s.doneOutOf > 0 ? `${pct(s.scoredSoFar)} / ${pct(s.finalPct !== null ? s.totalOutOf : s.doneOutOf)}` : '–'}</p>
            {s.finalPct !== null && <p className="text-base font-semibold mt-1">{pct(s.finalPct)}%</p>}
            {s.finalPct === null && s.pctSoFar !== null && <p className="text-base font-semibold mt-1">{pct(s.pctSoFar)}% so far</p>}
            {s.finalPct === null && s.totalOutOf > 0 && <p className="text-xs text-muted-foreground mt-1">Final total will be between {pct(s.scoredSoFar)} and {pct(s.scoredSoFar + s.remainingOutOf)} out of {pct(s.totalOutOf)} ({pct((s.scoredSoFar / s.totalOutOf) * 100)}% to {pct(((s.scoredSoFar + s.remainingOutOf) / s.totalOutOf) * 100)}%)</p>}
          </div>
          <div className={`rounded-2xl p-5 text-center ${!need || need.status === 'complete' ? 'bg-muted/50' : need.status === 'unreachable' ? 'bg-destructive/10' : 'bg-green-100 dark:bg-green-950'}`}>
            {s.totalOutOf <= 0 ? (
              <p className="text-sm text-muted-foreground">Give each paper its maximum mark.</p>
            ) : !need ? (
              <p className="text-sm text-muted-foreground">Enter a target.</p>
            ) : need.status === 'complete' ? (
              <>
                <p className="text-sm text-muted-foreground">Target {targetLabel}</p>
                <p className="text-2xl font-bold mt-1">{s.scoredSoFar >= need.targetMarks - 1e-9 ? 'Reached' : 'Missed'}</p>
                <p className="text-xs text-muted-foreground mt-1">Every paper has a mark. Blank one to see what you need on it.</p>
              </>
            ) : (
              <>
                <p className="text-sm text-muted-foreground">Needed on {pending.length === 1 ? pending[0].name || 'the last paper' : `the remaining ${pct(s.remainingOutOf)} marks`} for {targetLabel}</p>
                <p className={`text-4xl font-bold mt-1 ${need.status === 'unreachable' ? 'text-destructive' : 'text-green-700 dark:text-green-400'}`}>
                  {need.status === 'secured' ? 'Secured' : need.status === 'unreachable' ? 'Out of reach' : `${need.marks} / ${pct(s.remainingOutOf)}`}
                </p>
                <p className="text-xs text-muted-foreground mt-1">
                  {need.status === 'secured' ? `You have ${pct(s.scoredSoFar)} already, enough even with 0 on what is left.`
                    : need.status === 'unreachable' ? `It would take ${need.marks} marks, and only ${pct(s.remainingOutOf)} are left.`
                    : `${pct(need.pctOfRemaining as number)}% of the marks left, rounded up to a whole mark${pending.length > 1 ? ', in total across the papers still to sit' : ''}.`}
                </p>
              </>
            )}
          </div>
        </div>

        {s.totalOutOf > 0 && (
          <div className="space-y-1">
            {papers.map((p, i) => p.outOf > 0 && (
              <div key={i} className="flex items-center justify-between gap-3 text-sm">
                <span className="text-muted-foreground">{p.name || `Paper ${i + 1}`} (out of {pct(p.outOf)}, {pct((p.outOf / s.totalOutOf) * 100)}% of the total)</span>
                <span className="font-medium tabular-nums">{p.scored === null ? 'not yet' : `${pct(p.scored)} = ${pct((p.scored / p.outOf) * 100)}%`}</span>
              </div>
            ))}
          </div>
        )}

        <p className="text-xs text-muted-foreground">
          A percentage is not a grade: exam boards set grade boundaries after each summer&apos;s marking, and they move from year to year. If papers count for more or less than their share of the marks, use the weights tab.
        </p>
      </div>
    </div>
  )
}

export default function WeightedGradeCalculator() {
  return (
    <CalcTabs
      label="Weighted grade calculators"
      tabs={[
        { id: 'by-weight', label: 'Weights and percentages', render: () => <ByWeight /> },
        { id: 'raw-marks', label: 'Raw marks', render: () => <RawMarks /> },
      ]}
    />
  )
}
