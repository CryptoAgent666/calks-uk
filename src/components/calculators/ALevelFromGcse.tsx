import { useEffect, useState } from 'react'
import { AL_GRADES, AL_POINTS, AL_SUBJECTS, ALL_SUBJECTS, GCSE_BANDS, bandOf, gradeSpread, readGcse } from '@/data/a-level-from-gcse'

const inputClass = 'w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring'
const pc = (v: number) => (v > 0 && v < 1 ? 'under 1%' : `${Math.round(v)}%`)

/** What students with the same GCSE average got at A-level (DfE transition matrices, England). */
export default function ALevelFromGcse() {
  const [gcse, setGcse] = useState('7 7 6 6 6 5 5 7')
  const [subjects, setSubjects] = useState(['Maths', 'Biology', 'Psychology'])
  // The GCSE calculator links here with the average filled in. Read after mount, as in CalcTabs.
  useEffect(() => {
    const v = new URLSearchParams(window.location.search).get('gcse')
    if (v && v.length <= 60 && readGcse(v)) setGcse(v)
  }, [])
  const read = readGcse(gcse)
  const band = read ? bandOf(read.average) : 0
  const results = subjects.map((name) => ({ name, spread: gradeSpread(name, band) }))
  const middles = results.flatMap((r) => (r.spread ? [r.spread.middle] : []))
  const complete = middles.length === subjects.length
  const points = middles.reduce((s, g) => s + AL_POINTS[g], 0)

  return (
    <div className="space-y-6">
      <div>
        <label htmlFor="alg-gcse" className="block text-sm font-medium mb-2">Your GCSE grades, or their average</label>
        <input id="alg-gcse" type="text" value={gcse} onChange={(e) => setGcse(e.target.value)} placeholder="e.g. 7 6 6 5 8 or 6.4" className={inputClass} />
        <p className="text-xs text-muted-foreground mt-1">Put a space between grades. Enter combined science as two grades, such as 6 5.</p>
      </div>
      <div className="space-y-2">
        <p className="text-sm font-medium">A-level subjects</p>
        {subjects.map((name, i) => (
          <div key={i} className="flex items-center gap-2">
            <select value={name} onChange={(e) => setSubjects(subjects.map((v, j) => (j === i ? e.target.value : v)))} aria-label={`A-level subject ${i + 1}`} className={inputClass}>
              {[ALL_SUBJECTS, ...AL_SUBJECTS].map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
            {subjects.length > 1 && <button type="button" onClick={() => setSubjects(subjects.filter((_, j) => j !== i))} aria-label={`Remove subject ${i + 1}`} className="min-w-11 min-h-11 rounded-xl bg-muted hover:bg-destructive/10 text-sm">x</button>}
          </div>
        ))}
        {subjects.length < 5 && <button type="button" onClick={() => setSubjects([...subjects, AL_SUBJECTS.find((s) => !subjects.includes(s)) ?? ALL_SUBJECTS])} className="px-4 py-2.5 rounded-xl bg-muted border border-border text-sm font-medium hover:bg-accent">+ Add subject</button>}
      </div>

      {!read ? (
        <p className="rounded-xl bg-muted/50 p-4 text-sm text-muted-foreground" role="status">Enter GCSE grades from 0 to 9, for example 7 6 6 5 8, or one average such as 6.4.</p>
      ) : (
        <div className="space-y-4 animate-fade-in-up" aria-live="polite">
          <div className="rounded-2xl bg-primary/10 p-6 text-center">
            <p className="text-sm text-muted-foreground">{read.count > 1 ? `Average of ${read.count} grades: ${read.average.toFixed(2)}` : `GCSE average ${read.average}`}</p>
            <p className="text-sm text-muted-foreground mt-3">Middle grade{subjects.length > 1 ? 's' : ''} for students with an average of {GCSE_BANDS[band]}</p>
            <p className="text-4xl font-bold text-primary mt-1">{complete ? middles.join(' ') : 'See below'}</p>
            {complete && subjects.length > 1 && <p className="text-lg font-semibold mt-1">{points} UCAS points together</p>}
          </div>
          {results.map(({ name, spread }, i) => (
            <div key={i} className="rounded-xl border border-border p-4">
              <div className="sm:flex sm:items-baseline sm:justify-between sm:gap-3">
                <p className="font-medium">{name}</p>
                {spread && <p className="text-sm text-muted-foreground">A or A*: {pc(spread.atLeast('A'))}, B or above: {pc(spread.atLeast('B'))}</p>}
              </div>
              {spread ? (
                <>
                  <div className="grid grid-cols-7 gap-1 mt-3">
                    {AL_GRADES.map((g, j) => (
                      <div key={g} className="text-center">
                        <div className="h-16 flex items-end"><div className={`w-full rounded-t ${g === spread.middle ? 'bg-primary' : 'bg-primary/30'}`} style={{ height: `${Math.max(2, (spread.pct[j] / Math.max(...spread.pct)) * 100)}%` }} /></div>
                        <p className="text-sm font-medium mt-1">{g}</p>
                        <p className="text-xs text-muted-foreground">{spread.pct[j] > 0 && spread.pct[j] < 1 ? '<1%' : `${Math.round(spread.pct[j])}%`}</p>
                      </div>
                    ))}
                  </div>
                  <p className="text-xs text-muted-foreground mt-2">{spread.n.toLocaleString('en-GB')} results in England, summer 2026</p>
                </>
              ) : <p className="text-sm text-muted-foreground mt-2">Too few students with this GCSE average took the subject to show a pattern.</p>}
            </div>
          ))}
          <p className="text-xs text-muted-foreground">These are the results of other students, not a prediction for you. At least half got the middle grade or better, but many did worse, so use the spread and ask your teachers. Universities use the predicted grades your school sends, not this table. Source: Department for Education, provisional 2026 results for schools and colleges in England.</p>
        </div>
      )}
    </div>
  )
}
