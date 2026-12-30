import { useState } from 'react'

type Gender = 'women' | 'men'
type Unit = 'cm' | 'in'
type Mode = 'size' | 'measure'
type From = 'eu' | 'us' | 'uk' | 'it' | 'waist' | 'letter'
type Row = { size: string; ms: number[] | null; nx: number[] | null }

// Body measurements in cm from the M&S dress and plus size guides and the Next tops and dresses guide, read December 2026: [bust, waist, hips].
// EU is the UK size plus 28 and US is the UK size minus 4.
const WOMEN: Row[] = [
  { size: '4', ms: null, nx: [76, 62.5, 83.5] },
  { size: '6', ms: [78, 61, 86], nx: [80, 65, 87.5] },
  { size: '8', ms: [82, 65, 90], nx: [84, 67.5, 91.5] },
  { size: '10', ms: [87, 70, 95], nx: [86.5, 71, 95] },
  { size: '12', ms: [92, 75, 100], nx: [90, 74, 99] },
  { size: '14', ms: [97, 80.5, 105], nx: [94, 79, 105.5] },
  { size: '16', ms: [102.5, 86, 110], nx: [99, 84, 110.5] },
  { size: '18', ms: [108, 92, 115], nx: [104, 91.5, 117] },
  { size: '20', ms: [114, 98, 121], nx: [109, 99, 123] },
  { size: '22', ms: [120, 104, 127], nx: [114, 103, 127] },
  { size: '24', ms: [126, 110, 133], nx: [123, 109, 131] },
  { size: '26', ms: [132, 116, 139], nx: [128, 116, 137] },
  { size: '28', ms: [138, 122, 145], nx: null },
  { size: '30', ms: [144, 128, 151], nx: null },
  { size: '32', ms: [150, 134, 157], nx: null },
]

// Top of each range in cm, read December 2026: [chest, waist]. M&S chest is from its casual shirts guide and waist from its casual trousers guide.
const MEN: (Row & { chestMs: string; waistMs: string; chestNx: string; waistNx: string })[] = [
  { size: 'XS', ms: [86, 71], nx: [89, 73.5], chestMs: '81-86', waistMs: '66-71', chestNx: '84-89', waistNx: '68.5-73.5' },
  { size: 'S', ms: [94, 82], nx: [96.5, 81.5], chestMs: '87-94', waistMs: '76-82', chestNx: '91.5-96.5', waistNx: '76-81.5' },
  { size: 'M', ms: [102, 89], nx: [104, 89], chestMs: '97-102', waistMs: '84-89', chestNx: '99-104', waistNx: '84-89' },
  { size: 'L', ms: [109, 97], nx: [112, 96.5], chestMs: '104-109', waistMs: '92-97', chestNx: '106.5-112', waistNx: '91.5-96.5' },
  { size: 'XL', ms: [117, 104], nx: [119.5, 104], chestMs: '112-117', waistMs: '99-104', chestNx: '114.5-119.5', waistNx: '99-104' },
  { size: '2XL', ms: [125, 112], nx: [127, 112], chestMs: '119-125', waistMs: '107-112', chestNx: '122-127', waistNx: '106.5-112' },
  { size: '3XL', ms: [132, 119], nx: [134.5, 119.5], chestMs: '126-132', waistMs: '114-119', chestNx: '129.5-134.5', waistNx: '114.5-119.5' },
  { size: '4XL', ms: [137, 127], nx: [142, 127], chestMs: '132-137', waistMs: '122-127', chestNx: '137-142', waistNx: '122-127' },
  { size: '5XL', ms: [147, 135], nx: [150], chestMs: '142-147', waistMs: '130-135', chestNx: '145-150', waistNx: '–' },
]

// What each letter means, read December 2026. Women's: UK sizes at Next (M&S is the same from S to XXL), at Nike,
// a US brand, and at Hugo Boss, a European one. Men's: chest in cm at Nike, and Hugo Boss's EU jacket number.
const LETTERS: { l: string; uk?: string; us?: string; eu: string; menUs?: string; menEu?: string }[] = [
  { l: 'XXS', us: '2', eu: '4' },
  { l: 'XS', uk: '6 (Next)', us: '4 to 6', eu: '6', menUs: '80-89', menEu: '44' },
  { l: 'S', uk: '8 to 10', us: '8 to 10', eu: '8', menUs: '89-95', menEu: '46' },
  { l: 'M', uk: '12 to 14', us: '12 to 14', eu: '10', menUs: '95-104', menEu: '48' },
  { l: 'L', uk: '16 to 18', us: '16 to 18', eu: '12', menUs: '104-112', menEu: '50' },
  { l: 'XL', uk: '20 to 22', us: '20 to 22', eu: '14', menUs: '112-123', menEu: '52' },
  { l: 'XXL', uk: '24 to 26', us: '24 to 26', eu: '16', menUs: '123-136', menEu: '54' },
  { l: 'XXXL', uk: '28 to 30 (M&S)', eu: '18', menUs: '136-147', menEu: '56 or 58' },
]

const SYSTEMS: Record<Gender, { v: From; l: string }[]> = {
  women: [{ v: 'eu', l: 'EU size' }, { v: 'us', l: 'US size' }, { v: 'uk', l: 'UK size' }, { v: 'it', l: 'Italian size' }, { v: 'letter', l: 'Letter (S, M, L)' }],
  men: [{ v: 'eu', l: 'EU or Italian size' }, { v: 'us', l: 'UK or US chest (inches)' }, { v: 'waist', l: 'UK or US waist (inches)' }, { v: 'letter', l: 'Letter (S, M, L)' }],
}
// Women's EU is UK + 28, US is UK - 4 and Italian is UK + 32. Men's EU jackets are the chest in inches + 10,
// and EU trousers the waist in inches + 16.
const OFFSET: Record<Gender, Partial<Record<From, number>>> = { women: { eu: 28, us: -4, uk: 0, it: 32 }, men: { eu: 10, us: 0, waist: -6 } }

/** Sizes to choose from in each system */
function sizesFor(g: Gender, from: From): string[] {
  if (from === 'letter') return LETTERS.filter((x) => g === 'women' || x.menEu).map((x) => x.l)
  const base = g === 'women' ? WOMEN.map((r) => Number(r.size)).filter((n) => from !== 'it' || n <= 26) : [34, 36, 38, 40, 42, 44, 46, 48, 50]
  return base.map((n) => String(n + (OFFSET[g][from] ?? 0)))
}

const msJacket = (chest: number) => (chest <= 34 ? 'XS' : chest <= 36 ? 'S' : chest <= 40 ? 'M' : chest <= 42 ? 'L' : chest <= 46 ? 'XL' : '2XL')

type Tile = { title: string; main: string; sub?: string }
function convert(g: Gender, from: From, size: string): { tiles: Tile[]; note: string } {
  if (from === 'letter') {
    const x = LETTERS.find((e) => e.l === size)!
    if (g === 'women') return {
      tiles: [
        { title: 'UK shops (M&S, Next)', main: x.uk ? `UK ${x.uk}` : 'Not listed' },
        { title: 'US brand (Nike)', main: x.us ? `UK ${x.us}` : 'Not listed' },
        { title: 'European brand (Hugo Boss)', main: `UK ${x.eu}`, sub: `EU ${Number(x.eu) + 28}` },
      ],
      note: 'Letters have no fixed meaning, so check the size guide of the brand on the label.',
    }
    const m = MEN.find((e) => e.size === size.replace('XXXL', '3XL').replace('XXL', '2XL'))!
    return {
      tiles: [
        { title: 'UK shops (M&S, Next)', main: `${m.chestMs} cm`, sub: `Chest at M&S. Next: ${m.chestNx} cm` },
        { title: 'US brand (Nike)', main: x.menUs ? `${x.menUs} cm` : 'Not listed', sub: x.menUs && 'Chest' },
        { title: 'European brand (Hugo Boss)', main: `EU ${x.menEu}`, sub: `UK jacket ${x.menEu!.split(' or ').map((n) => Number(n) - 10).join(' or ')}` },
      ],
      note: 'Letters have no fixed meaning. Compare your chest with the figures for the brand on the label.',
    }
  }
  const base = Number(size) - (OFFSET[g][from] ?? 0)
  if (g === 'women') {
    const row = WOMEN.find((x) => Number(x.size) === base)!
    const body = ([['M&S', row.ms], ['Next', row.nx]] as const).filter(([, m]) => m).map(([s, m]) => `${s}: bust ${m![0]}, waist ${m![1]}, hips ${m![2]} cm.`).join(' ')
    const others = [from !== 'eu' && `EU ${base + 28}`, from !== 'us' && `US ${base - 4}`, from !== 'it' && base <= 26 && `Italy ${base + 32}`].filter(Boolean) as string[]
    return {
      tiles: from === 'uk' ? others.map((o) => ({ title: o.split(' ')[0] === 'Italy' ? 'Italian size' : `${o.split(' ')[0]} size`, main: o })) : [{ title: 'UK size', main: `UK ${base}`, sub: others.join(', ') }],
      note: base <= 18 ? `${body} French labels can run one size higher: Hugo Boss sells its EU ${base + 28} as a French ${base + 30}.${from === 'eu' ? ` A German DE size can differ too: PUMA sells its DE ${base + 28} as a UK ${base + 2}.` : ''}` : body,
    }
  }
  const jacket: Tile = { title: 'Jackets and coats', main: from === 'us' ? `EU ${base + 10}` : `UK ${base}`, sub: `${base} in chest, ${Math.round(base * 2.54)} cm. M&S size ${msJacket(base)}` }
  const waist = base - 6
  const trousers: Tile = { title: 'Trousers and jeans', main: from === 'waist' ? `EU ${waist + 16}` : `W${waist}`, sub: `${waist} in waist, ${Math.round(waist * 2.54)} cm` }
  return {
    tiles: from === 'us' ? [jacket] : from === 'waist' ? [trousers] : [jacket, trousers],
    note: from === 'waist'
      ? `The W number is the same in the UK and the US. Nike labels its W${waist} as EU ${waist + 18}, one size higher than Hugo Boss and Lands’ End do.`
      : from === 'us' ? 'The jacket number is the chest in inches and is the same in the UK and the US.'
        : `These are the Hugo Boss conversions, and Lands’ End uses the same ones for trousers. Nike trousers in EU ${size} are W${waist - 2}.`,
  }
}

const PARTS: Record<Gender, string[]> = { women: ['Bust', 'Waist', 'Hips'], men: ['Chest', 'Waist'] }

/** Smallest size whose chart figure covers the measurement, allowing half a centimetre for rounding. */
function findSize(rows: Row[], shop: 'ms' | 'nx', part: number, cm: number): string {
  const sized = rows.filter((r) => r[shop]?.[part] !== undefined)
  if (sized.length === 0) return 'not listed'
  if (cm < (sized[0][shop]![part]) * 0.9) return `below ${sized[0].size}`
  const hit = sized.find((r) => r[shop]![part] >= cm - 0.5)
  return hit ? hit.size : `above ${sized[sized.length - 1].size}`
}

const womensLabel = (s: string) => (/^\d+$/.test(s) ? `UK ${s} (EU ${Number(s) + 28}, US ${Number(s) - 4})` : `UK ${s}`)
const pair = (r: Row, i: number) => `${r.ms?.[i] ?? '–'} / ${r.nx?.[i] ?? '–'}`
const fieldClass = 'w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring'

export default function ClothingSizeConverter() {
  const [gender, setGender] = useState<Gender>('women')
  const [mode, setMode] = useState<Mode>('size')
  const [from, setFrom] = useState<From>('eu')
  const [size, setSize] = useState('40')
  const [part, setPart] = useState(0)
  const [value, setValue] = useState('')
  const [unit, setUnit] = useState<Unit>('cm')

  // A comma is a decimal point here, as on European labels: 38,5 is 38.5
  const n = parseFloat(value.replace(/\s/g, '').replace(',', '.')) || 0
  const cm = unit === 'in' ? n * 2.54 : n
  const rows = gender === 'women' ? WOMEN : MEN
  const results = cm > 0 ? (['ms', 'nx'] as const).map((shop) => ({ shop, size: findSize(rows, shop, part, cm) })) : null
  // Below 55 cm or above 70 in no adult size fits: the number is nearly always in the other unit
  const wrongUnit = unit === 'cm' ? n < 55 : n > 70
  const evenInch = Math.max(gender === 'men' && part === 0 ? 34 : 26, Math.ceil((cm / 2.54 - 0.25) / 2) * 2)

  const result = convert(gender, from, size)
  const chooseFrom = (g: Gender, f: From) => {
    const all = sizesFor(g, f)
    // The same garment in the new system: EU 44 becomes US 12, and back again
    const same = g === gender && from !== 'letter' && f !== 'letter' ? String(Number(size) - (OFFSET[g][from] ?? 0) + (OFFSET[g][f] ?? 0)) : ''
    setFrom(f)
    setSize(all.includes(same) ? same : f === 'letter' ? 'M' : all[4])
  }
  const chooseGender = (g: Gender) => { if (g === gender) return; setGender(g); setPart(0); chooseFrom(g, 'eu') }

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-2">
        {(['women', 'men'] as Gender[]).map((g) => (
          <button key={g} type="button" aria-pressed={gender === g} onClick={() => chooseGender(g)} className={`px-4 py-2.5 rounded-xl text-sm font-medium border ${gender === g ? 'bg-primary text-primary-foreground border-primary' : 'bg-muted border-border hover:bg-accent'}`}>{g === 'women' ? "Women's" : "Men's"}</button>
        ))}
      </div>
      <div className="grid grid-cols-2 gap-2">
        {(['size', 'measure'] as Mode[]).map((m) => (
          <button key={m} type="button" aria-pressed={mode === m} onClick={() => setMode(m)} className={`px-4 py-2.5 rounded-xl text-sm font-medium border ${mode === m ? 'bg-primary text-primary-foreground border-primary' : 'bg-muted border-border hover:bg-accent'}`}>{m === 'size' ? 'Convert a size' : 'Use my measurements'}</button>
        ))}
      </div>

      {mode === 'size' && (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="size-from" className="block text-sm font-medium mb-2">The label shows</label>
              <select id="size-from" value={from} onChange={(e) => chooseFrom(gender, e.target.value as From)} className={fieldClass}>{SYSTEMS[gender].map((s) => <option key={s.v} value={s.v}>{s.l}</option>)}</select>
            </div>
            <div>
              <label htmlFor="size-label" className="block text-sm font-medium mb-2">Size</label>
              <select id="size-label" value={size} onChange={(e) => setSize(e.target.value)} className={fieldClass}>{sizesFor(gender, from).map((s) => <option key={s} value={s}>{s}</option>)}</select>
            </div>
          </div>
          <div className="space-y-2" aria-live="polite">
            <div className={`grid grid-cols-1 gap-3 ${result.tiles.length === 3 ? 'sm:grid-cols-3' : result.tiles.length === 2 ? 'sm:grid-cols-2' : ''}`}>
              {result.tiles.map((x) => (
                <div key={x.title} className="rounded-xl bg-primary/10 p-4 text-center"><p className="text-xs text-muted-foreground">{x.title}</p><p className="text-xl font-bold text-primary">{x.main}</p>{x.sub && <p className="text-xs text-muted-foreground">{x.sub}</p>}</div>
              ))}
            </div>
            <p className="text-xs text-muted-foreground">{result.note}</p>
          </div>
        </>
      )}

      {mode === 'measure' && <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div>
          <label htmlFor="size-part" className="block text-sm font-medium mb-2">Measurement</label>
          <select id="size-part" value={part} onChange={(e) => setPart(Number(e.target.value))} className={fieldClass}>{PARTS[gender].map((p, i) => <option key={p} value={i}>{p}</option>)}</select>
        </div>
        <div>
          <label htmlFor="size-value" className="block text-sm font-medium mb-2">Your measurement</label>
          <input id="size-value" type="text" inputMode="decimal" value={value} onChange={(e) => setValue(e.target.value)} placeholder={unit === 'cm' ? 'e.g. 110' : 'e.g. 36'} className={fieldClass} />
        </div>
        <div>
          <label htmlFor="size-unit" className="block text-sm font-medium mb-2">Unit</label>
          <select id="size-unit" value={unit} onChange={(e) => setUnit(e.target.value as Unit)} className={fieldClass}><option value="cm">Centimetres</option><option value="in">Inches</option></select>
        </div>
      </div>}

      {mode === 'measure' && results && wrongUnit && <p className="text-sm text-destructive" aria-live="polite">{n} {unit} is too {unit === 'cm' ? 'small' : 'big'} for an adult. If you measured in {unit === 'cm' ? 'inches' : 'centimetres'}, change the unit.{unit === 'cm' && ' Children’s European sizes are the child’s height in centimetres.'}</p>}
      {mode === 'measure' && results && !wrongUnit && (
        <div className="space-y-2" aria-live="polite">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {results.map(({ shop, size }) => (
              <div key={shop} className="rounded-xl bg-primary/10 p-4 text-center"><p className="text-xs text-muted-foreground">{shop === 'ms' ? 'M&S' : 'Next'}</p><p className="text-lg font-bold text-primary">{gender === 'women' ? womensLabel(size) : size}</p></div>
            ))}
          </div>
          <p className="text-xs text-muted-foreground">
            {cm.toFixed(1)} cm is {(cm / 2.54).toFixed(1)} in.{results.some((r) => /^(\d|[2-5]?X|S$|M$|L$)/.test(r.size)) && ' A size here is the smallest on that chart that covers it.'}
            {gender === 'men' && part === 0 && evenInch <= 52 && ` Suit jacket: ${evenInch} in the UK and US, EU ${evenInch + 10}.`}
            {gender === 'men' && part === 1 && evenInch <= 46 && ` Trousers and jeans: W${evenInch}, the same number in the UK and US.`}
          </p>
        </div>
      )}

      <div className="overflow-x-auto">
        {gender === 'women' ? (
          <table className="w-full text-sm">
            <caption className="pb-2 text-left text-xs text-muted-foreground">Body measurements in cm, M&S first, then Next</caption>
            <thead><tr className="border-b border-border">{['UK', 'EU', 'US', 'Bust', 'Waist', 'Hips'].map((h, i) => <th key={h} scope="col" className={`py-2 font-medium text-muted-foreground ${i === 0 ? 'text-left' : 'text-center'}`}>{h}</th>)}</tr></thead>
            <tbody>{WOMEN.map((s) => (
              <tr key={s.size} className="border-b border-border/50 hover:bg-accent/50"><td className="py-2.5 font-bold">{s.size}</td><td className="py-2.5 text-center">{Number(s.size) + 28}</td><td className="py-2.5 text-center">{Number(s.size) - 4}</td>{[0, 1, 2].map((i) => <td key={i} className="py-2.5 text-center text-muted-foreground">{pair(s, i)}</td>)}</tr>
            ))}</tbody>
          </table>
        ) : (
          <table className="w-full text-sm">
            <caption className="pb-2 text-left text-xs text-muted-foreground">Body measurements in cm, M&S first, then Next</caption>
            <thead><tr className="border-b border-border">{['Size', 'Chest', 'Waist'].map((h, i) => <th key={h} scope="col" className={`py-2 font-medium text-muted-foreground ${i === 0 ? 'text-left' : 'text-center'}`}>{h}</th>)}</tr></thead>
            <tbody>{MEN.map((s) => (
              <tr key={s.size} className="border-b border-border/50 hover:bg-accent/50"><td className="py-2.5 font-bold">{s.size}</td><td className="py-2.5 text-center text-muted-foreground">{s.chestMs} / {s.chestNx}</td><td className="py-2.5 text-center text-muted-foreground">{s.waistMs} / {s.waistNx}</td></tr>
            ))}</tbody>
          </table>
        )}
      </div>
      <div className="rounded-xl border border-border p-4 text-sm text-muted-foreground">
        <p>Shops do not have to follow one size chart, so these two differ and other brands will too. Check the size guide of the shop you are buying from. Charts read in December 2026.</p>
      </div>
    </div>
  )
}
