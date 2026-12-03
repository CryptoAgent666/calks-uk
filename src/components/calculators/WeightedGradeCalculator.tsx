import { useState, useMemo } from 'react'
import { summarise, markNeeded, classify, CLASS_TARGETS, pct, type Component } from '@/data/weighted-grade'

// The weighted average and the mark-needed maths live in src/data/weighted-grade.ts,
// shared with the page's worked example.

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

export default function WeightedGradeCalculator() {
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
              <input type="text" value={r.name} onChange={(e) => update(i, { name: e.target.value })} aria-label={`Component ${i + 1} name`} className="min-w-0 rounded-lg border border-input bg-background px-3 py-2 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-ring" />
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
          Boundaries shown are the usual UK honours classes: First 70%, 2:1 60%, 2:2 50%, Third 40%. For a whole degree with year weightings, use the <a href="/calculator/degree-classification-calculator/" className="text-primary underline">degree classification calculator</a>; for A-level papers, set your own target, and the <a href="/calculator/a-level-grade-calculator/" className="text-primary underline">A-level grade calculator</a> turns grades into a profile and <a href="/calculator/ucas-points-calculator/" className="text-primary underline">UCAS points</a>.
        </p>
      </div>
    </div>
  )
}
