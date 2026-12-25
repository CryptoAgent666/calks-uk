import { useState } from 'react'

type Gender = 'women' | 'men'
type Unit = 'cm' | 'in'
type Row = { size: string; ms: number[] | null; nx: number[] | null }

// Body measurements in cm from the M&S dress guide and the Next tops and dresses guide, read December 2026: [bust, waist, hips].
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
]

// Top of each range in cm from the M&S and Next men's guides, read December 2026: [chest, waist]. M&S lists chest only.
const MEN: (Row & { chestMs: string; chestNx: string; waistNx: string })[] = [
  { size: 'XS', ms: [86], nx: [89, 73.5], chestMs: '81-86', chestNx: '84-89', waistNx: '68.5-73.5' },
  { size: 'S', ms: [94], nx: [96.5, 81.5], chestMs: '87-94', chestNx: '91.5-96.5', waistNx: '76-81.5' },
  { size: 'M', ms: [102], nx: [104, 89], chestMs: '97-102', chestNx: '99-104', waistNx: '84-89' },
  { size: 'L', ms: [109], nx: [112, 96.5], chestMs: '104-109', chestNx: '106.5-112', waistNx: '91.5-96.5' },
  { size: 'XL', ms: [117], nx: [119.5, 104], chestMs: '112-117', chestNx: '114.5-119.5', waistNx: '99-104' },
  { size: '2XL', ms: [125], nx: [127, 112], chestMs: '119-125', chestNx: '122-127', waistNx: '106.5-112' },
  { size: '3XL', ms: [132], nx: [134.5, 119.5], chestMs: '126-132', chestNx: '129.5-134.5', waistNx: '114.5-119.5' },
  { size: '4XL', ms: [137], nx: [142, 127], chestMs: '132-137', chestNx: '137-142', waistNx: '122-127' },
  { size: '5XL', ms: null, nx: [150], chestMs: 'none', chestNx: '145-150', waistNx: 'none' },
]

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
const pair = (r: Row, i: number) => `${r.ms?.[i] ?? 'none'} / ${r.nx?.[i] ?? 'none'}`
const fieldClass = 'w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring'

export default function ClothingSizeConverter() {
  const [gender, setGender] = useState<Gender>('women')
  const [part, setPart] = useState(0)
  const [value, setValue] = useState('')
  const [unit, setUnit] = useState<Unit>('cm')

  const n = parseFloat(value.replace(/[,\s]/g, '')) || 0
  const cm = unit === 'in' ? n * 2.54 : n
  const rows = gender === 'women' ? WOMEN : MEN
  const results = cm > 0 ? (['ms', 'nx'] as const).map((shop) => ({ shop, size: findSize(rows, shop, part, cm) })) : null
  const evenInch = Math.max(gender === 'men' && part === 0 ? 34 : 26, Math.ceil((cm / 2.54 - 0.25) / 2) * 2)

  const chooseGender = (g: Gender) => { setGender(g); setPart(0) }

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-2">
        {(['women', 'men'] as Gender[]).map((g) => (
          <button key={g} type="button" aria-pressed={gender === g} onClick={() => chooseGender(g)} className={`px-4 py-2.5 rounded-xl text-sm font-medium border ${gender === g ? 'bg-primary text-primary-foreground border-primary' : 'bg-muted border-border hover:bg-accent'}`}>{g === 'women' ? "Women's" : "Men's"}</button>
        ))}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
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
      </div>

      {results && (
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
            <caption className="pb-2 text-left text-xs text-muted-foreground">Body measurements in cm</caption>
            <thead><tr className="border-b border-border">{['Size', 'M&S chest', 'Next chest', 'Next waist'].map((h, i) => <th key={h} scope="col" className={`py-2 font-medium text-muted-foreground ${i === 0 ? 'text-left' : 'text-center'}`}>{h}</th>)}</tr></thead>
            <tbody>{MEN.map((s) => (
              <tr key={s.size} className="border-b border-border/50 hover:bg-accent/50"><td className="py-2.5 font-bold">{s.size}</td><td className="py-2.5 text-center text-muted-foreground">{s.chestMs}</td><td className="py-2.5 text-center text-muted-foreground">{s.chestNx}</td><td className="py-2.5 text-center text-muted-foreground">{s.waistNx}</td></tr>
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
