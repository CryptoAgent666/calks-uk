import { useState, useMemo } from 'react'
import { formatCurrency } from '@/utils'

type KitchenType = 'small' | 'average' | 'large'

// Checkatrade new kitchen cost guide, table last updated December 2026: low cost (small
// kitchen), average, and high cost (large kitchen). Plastering sits outside that table:
// Checkatrade gives about £1,100 for a small room and £1,900 for a large one, and the
// average here is the midpoint of the two.
const TYPES: Record<KitchenType, { name: string; units: number; worktop: number; appliances: number; labour: number; plumbing: number; electrical: number; flooring: number; plastering: number }> = {
  small: { name: 'Small, Budget', units: 1500, worktop: 200, appliances: 450, labour: 2000, plumbing: 200, electrical: 300, flooring: 750, plastering: 1100 },
  average: { name: 'Average', units: 3000, worktop: 700, appliances: 2000, labour: 3700, plumbing: 300, electrical: 500, flooring: 1800, plastering: 1500 },
  large: { name: 'Large, High Spec', units: 10000, worktop: 1150, appliances: 5200, labour: 5000, plumbing: 600, electrical: 1000, flooring: 2700, plastering: 1900 },
}
const PAINTING = 400 // Checkatrade: painting a medium-sized room, about £400

const pounds = (n: number) => `£${n.toLocaleString('en-GB')}`

type OwnKey = 'units' | 'worktop' | 'appliances' | 'labour'
const OWN_FIELDS: { key: OwnKey; label: string }[] = [
  { key: 'units', label: 'Units (£)' }, { key: 'worktop', label: 'Worktops (£)' }, { key: 'appliances', label: 'Appliances (£)' }, { key: 'labour', label: 'Fitting (£)' },
]
// A blank box keeps the guide figure, 0 leaves the item out
function ownPrice(text: string): number | null {
  const plain = text.replace(/[£,\s]/g, '')
  return /^(\d+\.?\d*|\.\d+)$/.test(plain) ? parseFloat(plain) : null
}

function calculate(type: KitchenType, own: Record<OwnKey, string>, needsPlumbing: boolean, needsElectrical: boolean, needsFlooring: boolean, needsPlastering: boolean, needsPainting: boolean) {
  const guide = TYPES[type]
  const info = { ...guide }
  for (const { key } of OWN_FIELDS) info[key] = ownPrice(own[key]) ?? guide[key]
  const plumbing = needsPlumbing ? info.plumbing : 0
  const electrical = needsElectrical ? info.electrical : 0
  const flooring = needsFlooring ? info.flooring : 0
  const plastering = needsPlastering ? info.plastering : 0
  const painting = needsPainting ? PAINTING : 0
  const total = info.units + info.worktop + info.appliances + info.labour + plumbing + electrical + flooring + plastering + painting

  return { ...info, plumbing, electrical, flooring, plastering, painting, total }
}

export default function KitchenCostCalculator() {
  const [type, setType] = useState<KitchenType>('average')
  const [plumbing, setPlumbing] = useState(true)
  const [electrical, setElectrical] = useState(true)
  const [flooring, setFlooring] = useState(true)
  const [plastering, setPlastering] = useState(false)
  const [painting, setPainting] = useState(false)
  const [contingency, setContingency] = useState('10')
  const [own, setOwn] = useState<Record<OwnKey, string>>({ units: '', worktop: '', appliances: '', labour: '' })

  const result = useMemo(() => calculate(type, own, plumbing, electrical, flooring, plastering, painting), [type, own, plumbing, electrical, flooring, plastering, painting])
  const info = TYPES[type]
  const contingencyPct = Math.min(100, Math.max(0, parseFloat(contingency.replace(/[%,\s]/g, '')) || 0))

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
        {(Object.entries(TYPES) as [KitchenType, typeof TYPES[KitchenType]][]).map(([k, v]) => (
          <button aria-pressed={type === k} key={k} onClick={() => setType(k)} className={`px-4 py-3 rounded-xl text-sm text-left border transition-colors ${type === k ? 'bg-primary text-primary-foreground border-primary' : 'bg-muted border-border hover:bg-accent'}`}>
            <div className="font-medium">{v.name}</div>
            <div className={`text-xs ${type === k ? 'text-primary-foreground' : 'text-muted-foreground'}`}>Units ~{formatCurrency(v.units)}</div>
          </button>
        ))}
      </div>
      <div className="grid grid-cols-2 gap-2">
        <label className="flex items-center gap-3 cursor-pointer"><input type="checkbox" checked={plumbing} onChange={(e) => setPlumbing(e.target.checked)} className="h-5 w-5 rounded border-border" /><span className="text-sm">Plumbing (+~{pounds(info.plumbing)})</span></label>
        <label className="flex items-center gap-3 cursor-pointer"><input type="checkbox" checked={electrical} onChange={(e) => setElectrical(e.target.checked)} className="h-5 w-5 rounded border-border" /><span className="text-sm">Electrics (+~{pounds(info.electrical)})</span></label>
        <label className="flex items-center gap-3 cursor-pointer"><input type="checkbox" checked={flooring} onChange={(e) => setFlooring(e.target.checked)} className="h-5 w-5 rounded border-border" /><span className="text-sm">New flooring (+~{pounds(info.flooring)})</span></label>
        <label className="flex items-center gap-3 cursor-pointer"><input type="checkbox" checked={plastering} onChange={(e) => setPlastering(e.target.checked)} className="h-5 w-5 rounded border-border" /><span className="text-sm">Plastering (+~{pounds(info.plastering)})</span></label>
        <label className="flex items-center gap-3 cursor-pointer"><input type="checkbox" checked={painting} onChange={(e) => setPainting(e.target.checked)} className="h-5 w-5 rounded border-border" /><span className="text-sm">Painting (+~{pounds(PAINTING)})</span></label>
      </div>
      <fieldset>
        <legend className="text-sm font-medium">Your own prices (optional)</legend>
        <p className="text-xs text-muted-foreground mt-1 mb-3">Leave a box blank for the guide price. Enter 0 for something you are keeping or doing yourself.</p>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {OWN_FIELDS.map((f) => (
            <div key={f.key}>
              <label htmlFor={`kitchen-own-${f.key}`} className="block text-sm mb-1">{f.label}</label>
              <input id={`kitchen-own-${f.key}`} type="text" inputMode="decimal" placeholder={info[f.key].toLocaleString('en-GB')} value={own[f.key]} onChange={(e) => setOwn({ ...own, [f.key]: e.target.value })} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring" />
            </div>
          ))}
        </div>
        {OWN_FIELDS.some((f) => own[f.key].trim() !== '' && ownPrice(own[f.key]) === null) && <p role="alert" className="text-sm text-destructive mt-2">Enter your own prices as plain amounts, such as 6500. The guide price is used until then.</p>}
      </fieldset>
      <div className="sm:w-1/2">
        <label htmlFor="kitchen-contingency" className="block text-sm font-medium mb-2">Contingency (%)</label>
        <input id="kitchen-contingency" type="text" inputMode="decimal" value={contingency} onChange={(e) => setContingency(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring" />
        <p className="text-xs text-muted-foreground mt-1">10% is our starting point, not a Checkatrade figure.</p>
      </div>

      <div className="space-y-4 animate-fade-in-up">
        <div className="rounded-2xl bg-primary/10 p-6 text-center">
          <p className="text-sm text-muted-foreground">Estimated Total ({result.name} Kitchen)</p>
          <p className="text-3xl font-bold text-primary mt-1">{formatCurrency(result.total)}</p>
          {contingencyPct > 0 && <p className="text-sm text-muted-foreground mt-1">{formatCurrency(Math.round(result.total * (1 + contingencyPct / 100)))} with a {contingencyPct}% contingency</p>}
        </div>
        <table className="w-full text-sm">
          <tbody>
            <tr className="border-b border-border/50"><td className="py-2">Kitchen Units</td><td className="text-right tabular-nums">{formatCurrency(result.units)}</td></tr>
            <tr className="border-b border-border/50"><td className="py-2">Worktops</td><td className="text-right tabular-nums">{formatCurrency(result.worktop)}</td></tr>
            <tr className="border-b border-border/50"><td className="py-2">Appliances</td><td className="text-right tabular-nums">{formatCurrency(result.appliances)}</td></tr>
            <tr className="border-b border-border/50"><td className="py-2">Installation Labour</td><td className="text-right tabular-nums">{formatCurrency(result.labour)}</td></tr>
            {result.plumbing > 0 && <tr className="border-b border-border/50"><td className="py-2">Plumbing</td><td className="text-right tabular-nums">{formatCurrency(result.plumbing)}</td></tr>}
            {result.electrical > 0 && <tr className="border-b border-border/50"><td className="py-2">Electrics</td><td className="text-right tabular-nums">{formatCurrency(result.electrical)}</td></tr>}
            {result.flooring > 0 && <tr className="border-b border-border/50"><td className="py-2">Flooring</td><td className="text-right tabular-nums">{formatCurrency(result.flooring)}</td></tr>}
            {result.plastering > 0 && <tr className="border-b border-border/50"><td className="py-2">Plastering</td><td className="text-right tabular-nums">{formatCurrency(result.plastering)}</td></tr>}
            {result.painting > 0 && <tr className="border-b border-border/50"><td className="py-2">Painting</td><td className="text-right tabular-nums">{formatCurrency(result.painting)}</td></tr>}
          </tbody>
        </table>
        <p className="text-sm text-muted-foreground">If the home was built or refurbished before 2000, have old floor tiles, textured ceilings and board behind the units checked for asbestos before anyone rips them out.</p>
        <p className="text-xs text-muted-foreground">Ballpark figures from Checkatrade's new kitchen cost guide, December 2026. Plastering and painting are extras outside its table. The guide tells readers to check whether quotes include VAT.</p>
      </div>
    </div>
  )
}
