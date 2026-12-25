import ShareRow, { useUrlParam } from '@/components/ShareRow'
import { LENGTH_UNITS, M_PER_FT, M_PER_IN, fmtFtIn, parseFtIn, splitUnit } from '@/data/length-units'
import { formatConverted, parseMath } from '@/utils'

const QUICK: [string, string][] = [['2.4', 'm'], ['3.66', 'm'], ['178', 'cm'], ['1981', 'mm'], ['5\' 10"', 'ft'], ['10', 'km']]
const box = 'w-full rounded-xl border border-input bg-background px-4 py-3 text-lg font-medium focus:outline-none focus:ring-2 focus:ring-ring'

export default function LengthConverter() {
  const [value, setValue] = useUrlParam('v', '178')
  const [from, setFrom] = useUrlParam('from', 'cm')

  // 5'10" is feet and inches whatever the unit box says, and a unit typed after the number ("2.4 m") wins too
  const ftIn = parseFtIn(value)
  const written = ftIn === null ? splitUnit(value) : null
  const unit = LENGTH_UNITS.find((u) => u.id === (written?.id ?? from)) ?? LENGTH_UNITS[1]
  const typed = ftIn === null ? parseMath(written?.number ?? value) : null
  const metres = ftIn ?? (typed === null ? null : typed * unit.toM)
  const ok = metres !== null && Number.isFinite(metres) && metres >= 0
  const shown = ftIn === null ? `${formatConverted(typed ?? 0)} ${typed === 1 ? unit.short.replace(/miles$/, 'mile') : unit.short}` : fmtFtIn(ftIn)

  // The answer most people want from each unit. Feet and inches say nothing for 1 mm or 10 km
  const headline = (m: number): string => {
    const { id } = unit
    if (ftIn !== null) return `${formatConverted(m)} m`
    if (id === 'km') return `${formatConverted(m / 1609.344)} miles`
    if (id === 'mi' || id === 'nmi') return `${formatConverted(m / 1000)} km`
    const metric = id === 'ft' ? `${formatConverted(m)} m` : id === 'in' ? `${formatConverted(m * 100)} cm` : ''
    if (metric && (m < M_PER_FT || (id === 'ft' && Number.isInteger(typed)))) return metric
    if (m > 0 && m < M_PER_FT) return `${formatConverted(m / M_PER_IN)} in`
    return metric ? `${fmtFtIn(m)} or ${metric}` : fmtFtIn(m)
  }

  return (
    <div className="space-y-6">
      <div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="length-value" className="block text-sm font-medium mb-2">Length</label>
            <input id="length-value" type="text" value={value} maxLength={40} onChange={(e) => setValue(e.target.value)} className={box} />
          </div>
          <div>
            <label htmlFor="length-from" className="block text-sm font-medium mb-2">Unit</label>
            <select id="length-from" value={unit.id} onChange={(e) => { setFrom(e.target.value); if (written) setValue(written.number) }} className={box}>
              {LENGTH_UNITS.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}
            </select>
          </div>
        </div>
        <p className="mt-2 text-xs text-muted-foreground">For feet and inches together, type 5&apos;10&quot; or 5 ft 10 in.</p>
        <div className="flex flex-wrap gap-2 mt-3">
          {QUICK.map(([v, u]) => (
            <button key={v + u} type="button" onClick={() => { setValue(v); setFrom(u) }} className="px-3 py-1.5 rounded-lg bg-muted text-sm font-medium hover:bg-accent transition-colors">
              {v.includes("'") ? v : `${v} ${u}`}
            </button>
          ))}
        </div>
      </div>

      {!ok && value.trim() !== '' && (
        <p role="alert" className="text-sm text-destructive">Enter a length of 0 or more, such as 2.4, 1,000, 1/2 or 5&apos;10&quot;.</p>
      )}

      {ok && (
        <div className="space-y-3 animate-fade-in-up">
          <div className="rounded-xl bg-primary/10 p-4 text-center">
            <p className="text-sm text-muted-foreground">{`${shown} =`}</p>
            <p className="text-2xl font-bold text-primary break-words">{headline(metres)}</p>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            {LENGTH_UNITS.filter((u) => ftIn !== null || u.id !== unit.id).map((u) => (
              <div key={u.id} className="min-w-0 rounded-xl border border-border p-3 text-center">
                <p className="text-xs text-muted-foreground">{u.name}</p>
                <p className="text-sm font-bold break-all">{formatConverted(metres / u.toM)}</p>
              </div>
            ))}
          </div>
          <ShareRow params={{ v: value, from: unit.id }} />
        </div>
      )}
    </div>
  )
}
