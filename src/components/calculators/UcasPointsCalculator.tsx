import { useState, useMemo } from 'react'
import {
  QUALS, qualById, pointsFor, tariffTotal, aLevelEquivalent, evenProfile, topUpFor,
  COMMON_OFFERS, ENTRY_YEAR, ACCESS_CREDITS, accessPoints, type Entry, type QualId, type TariffQual,
} from '@/data/ucas-tariff'

// Tariff values, grade profiles and the top-up maths live in src/data/ucas-tariff.ts, shared with
// the page copy and its tables (UCAS Tariff tables for 2027 entry).

const DEFAULT_ENTRIES: Entry[] = [
  { qual: 'alevel', grade: 'A' },
  { qual: 'alevel', grade: 'B' },
  { qual: 'alevel', grade: 'B' },
]
const GROUPS: TariffQual['group'][] = ['England, Wales and NI', 'Vocational', 'Scotland', 'International Baccalaureate', 'Music exams']

/** `was`: the grade this row had in other qualifications, for the way back */
type Row = Entry & { was?: Partial<Record<QualId, string>> }

/** A middle grade to start a new row on, so the total moves visibly but plausibly */
const startGrade = (id: QualId) => {
  const g = qualById(id).grades
  return g[Math.min(2, g.length - 1)][0]
}

function describe(total: number): string {
  if (total < 48) return 'below three A levels at E (48 points)'
  const exact = evenProfile(total)
  if (exact) return `the same as ${exact} at A level`
  const below = aLevelEquivalent(total)
  const above = aLevelEquivalent(total + 8)
  if (below && total >= 168) return `more than A*A*A* at A level (${below.points})`
  return below && above ? `between ${below.profile} (${below.points}) and ${above.profile} (${above.points}) at A level` : ''
}

export default function UcasPointsCalculator() {
  const [entries, setEntries] = useState<Row[]>(DEFAULT_ENTRIES)
  const [target, setTarget] = useState('136')

  const addEntry = () => {
    const qual = entries.length ? entries[entries.length - 1].qual : 'alevel'
    setEntries([...entries, { qual, grade: startGrade(qual) }])
  }
  const removeEntry = (i: number) => setEntries(entries.filter((_, idx) => idx !== i))
  const updateEntry = (i: number, patch: Partial<Entry>) =>
    setEntries(entries.map((e, idx) => {
      if (idx !== i) return e
      if (!patch.qual || patch.qual === e.qual) return { ...e, ...patch }
      // A new qualification has its own grade scale. A grade that is on both stays, but not between a BTEC and letter
      // grades: D is a Distinction in one and a low grade in the other
      const was = { ...e.was, [e.qual]: e.grade }
      const same = patch.qual.startsWith('btec') === e.qual.startsWith('btec') && qualById(patch.qual).grades.some(([g]) => g === e.grade)
      return { qual: patch.qual, grade: was[patch.qual] ?? (same ? e.grade : startGrade(patch.qual)), was }
    }))

  // Access to HE Diploma: only counted once a credit box is filled in
  const [accessD, setAccessD] = useState('')
  const [accessM, setAccessM] = useState('')
  const accessOn = accessD.trim() !== '' || accessM.trim() !== ''
  const d = Math.max(0, Math.floor(parseFloat(accessD) || 0))
  const m = Math.max(0, Math.floor(parseFloat(accessM) || 0))
  const accessOk = d + m <= ACCESS_CREDITS
  const accessP = accessOn && accessOk ? accessPoints(d, m, ACCESS_CREDITS - d - m) : 0

  const r = useMemo(() => { const t = tariffTotal(entries); return { ...t, total: t.total + accessP } }, [entries, accessP])
  const t = Math.max(0, Math.round(parseFloat(target) || 0))
  const gap = t - r.total
  const topUp = topUpFor(gap)
  const has = (id: QualId) => entries.some((e) => e.qual === id)

  return (
    <div className="space-y-6">
      <div>
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-sm font-semibold">Your qualifications and grades</h3>
          <button onClick={addEntry} className="px-3 py-1.5 rounded-lg bg-primary text-primary-foreground text-sm font-medium hover:bg-primary/90 transition-colors">+ Add</button>
        </div>
        <div className="space-y-2">
          {entries.map((e, i) => (
            <div key={i} className="flex flex-wrap items-center gap-2">
              <select
                value={e.qual}
                onChange={(ev) => updateEntry(i, { qual: ev.target.value as QualId })}
                aria-label={`Qualification ${i + 1}`}
                className="min-w-0 flex-1 basis-48 rounded-lg border border-input bg-background px-3 py-2 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-ring"
              >
                {GROUPS.map((g) => (
                  <optgroup key={g} label={g}>
                    {QUALS.filter((q) => q.group === g).map((q) => <option key={q.id} value={q.id}>{q.label}</option>)}
                  </optgroup>
                ))}
              </select>
              <select
                value={e.grade}
                onChange={(ev) => updateEntry(i, { grade: ev.target.value })}
                aria-label={`Grade for qualification ${i + 1}`}
                className="min-w-0 basis-36 flex-1 sm:flex-none rounded-lg border border-input bg-background px-3 py-2 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-ring"
              >
                {qualById(e.qual).grades.map(([g, p]) => <option key={g} value={g}>{g} ({p} points)</option>)}
              </select>
              <button onClick={() => removeEntry(i)} aria-label={`Remove qualification ${i + 1}`} className="px-2.5 py-2 rounded-lg bg-muted hover:bg-destructive/10 text-sm">x</button>
            </div>
          ))}
          {entries.length === 0 && !accessOn && <p className="text-sm text-muted-foreground">No qualifications yet. Press + Add to start.</p>}
        </div>
      </div>

      <fieldset className="rounded-xl border border-border p-4">
        <legend className="px-1 text-sm font-semibold">Access to HE Diploma</legend>
        <p className="text-xs text-muted-foreground">Leave blank if you are not taking one. Of the {ACCESS_CREDITS} graded credits, enter those at Distinction and Merit; the rest count as Pass.</p>
        <div className="mt-3 grid grid-cols-2 gap-3">
          <div><label htmlFor="ucas-access-d" className="block text-sm font-medium mb-1">At Distinction</label><input id="ucas-access-d" type="number" inputMode="numeric" min="0" max={ACCESS_CREDITS} value={accessD} onChange={(ev) => setAccessD(ev.target.value)} className="w-full rounded-lg border border-input bg-background px-3 py-2 font-medium focus:outline-none focus:ring-2 focus:ring-ring" /></div>
          <div><label htmlFor="ucas-access-m" className="block text-sm font-medium mb-1">At Merit</label><input id="ucas-access-m" type="number" inputMode="numeric" min="0" max={ACCESS_CREDITS} value={accessM} onChange={(ev) => setAccessM(ev.target.value)} className="w-full rounded-lg border border-input bg-background px-3 py-2 font-medium focus:outline-none focus:ring-2 focus:ring-ring" /></div>
        </div>
        {accessP > 0 && entries.length > 0 && <p className="mt-2 text-sm text-muted-foreground">The qualifications listed above are counted too. Remove any you are not taking.</p>}
        {!accessOk && <p className="mt-2 text-sm text-muted-foreground">The two boxes add up to more than {ACCESS_CREDITS} credits, so the diploma is not counted yet.</p>}
      </fieldset>

      <div className="max-w-xs">
        <label htmlFor="ucas-target" className="block text-sm font-medium mb-2">Offer you are aiming for (UCAS points)</label>
        <input
          id="ucas-target"
          type="number"
          inputMode="numeric"
          min="0"
          step="8"
          value={target}
          onChange={(ev) => setTarget(ev.target.value)}
          className="w-full rounded-lg border border-input bg-background px-3 py-2 font-medium focus:outline-none focus:ring-2 focus:ring-ring"
        />
      </div>

      <div className="space-y-4 animate-fade-in-up" aria-live="polite">
        <div className="rounded-2xl bg-primary/10 p-6 text-center">
          <p className="text-sm text-muted-foreground">Total UCAS Tariff points ({ENTRY_YEAR} entry)</p>
          <p className="text-4xl font-bold text-primary mt-1">{r.total}</p>
          {r.total > 0 && <p className="text-sm text-muted-foreground mt-2">That is {describe(r.total)}.</p>}
        </div>

        {t > 0 && (
          <div className={`rounded-xl p-4 text-sm ${gap <= 0 ? 'bg-green-100 dark:bg-green-950' : 'bg-orange-100 dark:bg-orange-950'}`}>
            {gap <= 0 ? (
              <p className="font-medium text-green-800 dark:text-green-300">You meet a {t}-point offer{gap < 0 ? ` with ${-gap} points to spare` : ' exactly'}.</p>
            ) : (
              <>
                <p className="font-medium text-orange-800 dark:text-orange-300">You are {gap} points short of {t}.</p>
                <p className="mt-1 text-muted-foreground">
                  {topUp.epq || topUp.as
                    ? <>On its own, {[topUp.epq && `an EPQ at ${topUp.epq[0]} (${topUp.epq[1]})`, topUp.as && `an AS at ${topUp.as[0]} (${topUp.as[1]})`].filter(Boolean).join(' or ')} would close the gap, if the course counts them.</>
                    : <>That is more than an EPQ at A* (28 points) can add, so it needs higher grades in your main qualifications.</>}
                </p>
              </>
            )}
            <p className="mt-2 text-xs text-muted-foreground">Many courses make offers in grades, not points, and some count only your best three A levels or name required subjects. Check the course page.</p>
          </div>
        )}

        {r.aLevelCount > 3 && (
          <div className="rounded-xl bg-muted/50 p-4 text-center text-sm">
            <p className="text-muted-foreground">Best three A levels only</p>
            <p className="text-xl font-bold">{r.bestThreeALevels} points</p>
            <p className="text-xs text-muted-foreground mt-1">UCAS notes that some universities accept Tariff points only from your highest-scoring three A levels.</p>
          </div>
        )}

        {r.total > 0 && (
          <div className="rounded-xl border border-border overflow-hidden">
            <table className="w-full text-sm">
              <tbody>
                {entries.map((e, i) => (
                  <tr key={i} className="border-b border-border last:border-0">
                    <td className="p-2.5 text-muted-foreground">{qualById(e.qual).short} {e.grade}</td>
                    <td className="p-2.5 text-right tabular-nums font-medium">{pointsFor(e.qual, e.grade)}</td>
                  </tr>
                ))}
                {accessP > 0 && <tr className="border-b border-border"><td className="p-2.5 text-muted-foreground">Access to HE ({d} Distinction, {m} Merit, {ACCESS_CREDITS - d - m} Pass)</td><td className="p-2.5 text-right tabular-nums font-medium">{accessP}</td></tr>}
                <tr className="bg-muted/30"><td className="p-2.5 font-semibold">Total</td><td className="p-2.5 text-right tabular-nums font-bold">{r.total}</td></tr>
              </tbody>
            </table>
          </div>
        )}

        <div className="rounded-xl border border-border p-4 text-sm text-muted-foreground">
          <p className="font-medium text-foreground">Typical offers in points</p>
          <div className="flex flex-wrap gap-2 mt-2">
            {COMMON_OFFERS.map((o) => (
              <span key={o} className={`px-2 py-1 rounded text-xs ${r.total >= o ? 'bg-green-100 text-green-800 dark:bg-green-950 dark:text-green-300' : 'bg-muted'}`}>
                {o} ({evenProfile(o)}) {r.total >= o ? 'met' : 'not met'}
              </span>
            ))}
          </div>
          {has('as') && has('alevel') && <p className="mt-3">An AS in the same subject as one of your A levels may not count as well: UCAS says some universities do not count a lower qualification in the same subject as a higher one.</p>}
          {has('higher') && has('adv-higher') && <p className="mt-3">If a Higher and an Advanced Higher are in the same subject, check whether the university counts both; some count only the higher one.</p>}
          <p className="mt-3">Working from predicted A-level grades? The <a href="/calculator/a-level-grade-calculator/" className="text-primary underline">A-level grade calculator</a> checks them against grade offers such as ABB, and the <a href="/calculator/gcse-grade-calculator/" className="text-primary underline">GCSE grade calculator</a> covers the year 11 results most sixth forms ask for.</p>
        </div>
      </div>
    </div>
  )
}
