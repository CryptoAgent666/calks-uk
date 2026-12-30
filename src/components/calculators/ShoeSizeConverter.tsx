import { useState, useMemo } from 'react'

// UK size, EU size and foot length in mm from the Clarks UK fit guide (EU and foot length columns).
// Clarks lists no UK 11.5 or 12.5, so those two rows are the midpoints of the sizes either side.
const ADULT: [number, number, number][] = [
  [3, 35.5, 221], [3.5, 36, 225], [4, 37, 229], [4.5, 37.5, 233], [5, 38, 237], [5.5, 39, 241], [6, 39.5, 246], [6.5, 40, 250],
  [7, 41, 254], [7.5, 41.5, 258], [8, 42, 263], [8.5, 42.5, 267], [9, 43, 272], [9.5, 44, 276], [10, 44.5, 280], [10.5, 45, 285],
  [11, 46, 289], [11.5, 46.5, 293], [12, 47, 298], [12.5, 47.5, 302], [13, 48, 306], [14, 49.5, 314],
]
// US men's = UK + 1 and US women's = UK + 2.5, as on Nike's UK charts
const SIZES = ADULT.map(([uk, eu, mm]) => ({ uk, eu, us_m: uk + 1, us_w: uk + 2.5, cm: mm / 10 }))

// Children's sizes from the same guide. They run to 13.5 and then start again at 1.
const CHILD: [string, number, number][] = [
  ['2', 17.5, 101], ['2.5', 18, 105], ['3', 18.5, 109], ['3.5', 19, 113], ['4', 20, 117], ['4.5', 20.5, 122], ['5', 21, 126], ['5.5', 22, 130],
  ['6', 22.5, 134], ['6.5', 23, 138], ['7', 24, 142], ['7.5', 25, 147], ['8', 25.5, 151], ['8.5', 26, 155], ['9', 27, 159], ['9.5', 27.5, 164],
  ['10', 28, 168], ['10.5', 28.5, 172], ['11', 29, 176], ['11.5', 29.5, 181], ['12', 30, 185], ['12.5', 31, 189], ['13', 32, 193], ['13.5', 32.5, 198],
  ["1 (older)", 33, 202], ["1.5 (older)", 33.5, 206], ["2 (older)", 34, 210], ["2.5 (older)", 35, 214],
]

type System = 'uk' | 'eu' | 'us_m' | 'us_w' | 'cm'

const SYSTEM_LABEL: Record<System, string> = { uk: 'UK', eu: 'EU', us_m: "US men's", us_w: "US women's", cm: 'foot length (cm)' }

function findSize(system: System, value: number) {
  // A foot longer than the listed length needs the next size up
  if (system === 'cm') return SIZES.find((s) => s.cm >= value - 1e-9) ?? SIZES[SIZES.length - 1]
  let closest = SIZES[0]
  let minDiff = Infinity
  for (const s of SIZES) {
    const diff = Math.abs(s[system] - value)
    // Halfway between two sizes, take the larger
    if (diff <= minDiff) { minDiff = diff; closest = s }
  }
  return closest
}

// Half a size of slack below the shortest foot length. None above the longest: that foot needs a bigger shoe
function rangeFor(system: System) {
  const slack = system === 'cm' ? 0.4 : 0
  return { min: SIZES[0][system], max: SIZES[SIZES.length - 1][system], slack }
}

function inRange(system: System, value: number) {
  const { min, max, slack } = rangeFor(system)
  return value >= min - slack && value <= max + 1e-9
}

// US children's sizes are half a size up on both the Clarks and the Nike chart, and start again at 1 after 13.5
function childUs(uk: string) {
  const us = parseFloat(uk) + 0.5
  return us > 13.5 ? us - 13 : us
}

function ChildSizes() {
  const [row, setRow] = useState(16) // UK 10
  const [uk, eu, mm] = CHILD[row]
  return (
    <div className="rounded-xl border border-border p-5 space-y-4">
      <h3 className="font-semibold">Children's Sizes</h3>
      <div>
        <label htmlFor="child-size" className="block text-sm font-medium mb-2">Children's UK or EU size</label>
        <select id="child-size" value={row} onChange={(e) => setRow(Number(e.target.value))} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring">
          {CHILD.map(([size, euSize, length], i) => <option key={size} value={i}>UK {size}, EU {euSize}, {(length / 10).toFixed(1)} cm</option>)}
        </select>
      </div>
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="rounded-xl bg-primary/10 px-2 py-4 text-center"><p className="text-xs text-muted-foreground">UK</p><p className="text-lg font-bold text-primary">{uk.replace(' (older)', '')}</p></div>
        <div className="rounded-xl bg-muted/50 px-2 py-4 text-center"><p className="text-xs text-muted-foreground">EU</p><p className="text-lg font-bold">{eu}</p></div>
        <div className="rounded-xl bg-muted/50 px-2 py-4 text-center"><p className="text-xs text-muted-foreground">US kids</p><p className="text-lg font-bold">{childUs(uk)}</p></div>
        <div className="rounded-xl bg-muted/50 px-2 py-4 text-center"><p className="text-xs text-muted-foreground">Foot (cm)</p><p className="text-lg font-bold">{(mm / 10).toFixed(1)}</p></div>
      </div>
      <p className="text-xs text-muted-foreground">From the Clarks children's chart, with US sizes half a size up, as Clarks and Nike list them. Foot length is heel to longest toe: measure both feet and use the longer one.</p>
    </div>
  )
}

export default function ShoeSizeConverter() {
  const [system, setSystem] = useState<System>('uk')
  const [value, setValue] = useState('8')

  const v = parseFloat(value) || 0
  const result = useMemo(() => findSize(system, v), [system, v])
  const covered = inRange(system, v)
  const { min, max } = rangeFor(system)
  const exact = Math.abs(result[system] - v) < 0.001
  const below = [...SIZES].reverse().find((s) => s[system] < v)
  const above = SIZES.find((s) => s[system] > v)

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label className="block text-sm font-medium mb-2">Size System</label>
          <select value={system} onChange={(e) => setSystem(e.target.value as System)} className="w-full rounded-xl border border-input bg-background px-4 py-3 text-lg font-medium focus:outline-none focus:ring-2 focus:ring-ring" aria-label="Size System">
            <option value="uk">UK</option>
            <option value="eu">EU</option>
            <option value="us_m">US (Men's)</option>
            <option value="us_w">US (Women's)</option>
            <option value="cm">Foot Length (cm, approx.)</option>
          </select>
        </div>
        <div>
          <label className="block text-sm font-medium mb-2">Size</label>
          <input type="number" min="0" max="50" step={system === 'cm' ? '0.1' : '0.5'} value={value} onChange={(e) => setValue(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 text-lg font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Size" />
        </div>
      </div>

      {v > 0 && !covered && (
        <p className="rounded-xl border border-destructive/40 bg-destructive/10 p-4 text-sm text-destructive" role="alert">That is outside the adult range this tool covers ({system === 'uk' ? 'UK 3 to 14' : `${SYSTEM_LABEL[system]} ${min} to ${max}, which is UK 3 to 14`}).{v < min && " For a child, use the children's sizes below."}</p>
      )}

      {v > 0 && covered && (
        <div className="space-y-3 animate-fade-in-up">
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
            <div className={`rounded-xl p-4 text-center ${system === 'uk' ? 'bg-primary/10 border-2 border-primary' : 'border border-border'}`}><p className="text-xs text-muted-foreground">UK</p><p className="text-xl font-bold">{result.uk}</p></div>
            <div className={`rounded-xl p-4 text-center ${system === 'eu' ? 'bg-primary/10 border-2 border-primary' : 'border border-border'}`}><p className="text-xs text-muted-foreground">EU</p><p className="text-xl font-bold">{result.eu}</p></div>
            <div className={`rounded-xl p-4 text-center ${system === 'us_m' ? 'bg-primary/10 border-2 border-primary' : 'border border-border'}`}><p className="text-xs text-muted-foreground">US Men's</p><p className="text-xl font-bold">{result.us_m}</p></div>
            <div className={`rounded-xl p-4 text-center ${system === 'us_w' ? 'bg-primary/10 border-2 border-primary' : 'border border-border'}`}><p className="text-xs text-muted-foreground">US Women's</p><p className="text-xl font-bold">{result.us_w}</p></div>
            <div className={`rounded-xl p-4 text-center ${system === 'cm' ? 'bg-primary/10 border-2 border-primary' : 'border border-border'}`}><p className="text-xs text-muted-foreground">Foot (cm, approx.)</p><p className="text-xl font-bold">{result.cm}</p></div>
          </div>
          {!exact && <p className="text-sm text-muted-foreground">{!below || !above
            ? `Nearest listed size to ${SYSTEM_LABEL[system]} ${v}.`
            : system === 'cm'
              ? `A ${v} cm foot is between UK ${below.uk} (${below.cm} cm) and UK ${above.uk} (${above.cm} cm), so this is the larger one.`
              : `${SYSTEM_LABEL[system]} ${v} is not on the Clarks chart. It falls between ${system === 'uk' ? `UK ${below.uk} and UK ${above.uk}` : `${below[system]} (UK ${below.uk}) and ${above[system]} (UK ${above.uk})`}. The ${result === above ? 'larger' : 'smaller'} one is shown.`}</p>}
          <p className="text-xs text-muted-foreground">An indicative guide based on the Clarks chart, and brands differ: Nike lists UK 8 as EU 42.5 and UK 9 as EU 44. Check the maker's own chart before buying.</p>
        </div>
      )}

      <ChildSizes />
    </div>
  )
}
