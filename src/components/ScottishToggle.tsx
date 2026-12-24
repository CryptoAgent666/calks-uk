import type { TaxRegion } from '@/data/scottish-income-tax'

/** Scottish rates apply to pay, pensions and profits, so any take-home figure needs this choice. */
export default function ScottishToggle({ region, onChange, note }: { region: TaxRegion; onChange: (r: TaxRegion) => void; note?: string }) {
  return (
    <label className="flex items-center gap-3 cursor-pointer">
      <input type="checkbox" checked={region === 'scotland'} onChange={(e) => onChange(e.target.checked ? 'scotland' : 'ruk')} className="h-5 w-5 rounded border-border" />
      <span className="text-sm">Scottish taxpayer{note ? ` (${note})` : ''}</span>
    </label>
  )
}
