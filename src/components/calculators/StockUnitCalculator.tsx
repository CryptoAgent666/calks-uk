import { useState } from 'react'

// Livestock units by scheme. England: grazing livestock units (GLU) in the GOV.UK SFI26 action
// guidance (e.g. UPL3, updated 17 June 2026). Cattle ages are at the start of the agreement year;
// lambs at foot have no separate value; calves of 6 months or under, pigs and poultry are not in the
// table. Wales: Sustainable Farming Scheme 2027 universal layer general guidance, Table 4 (gov.wales,
// 17 December 2026; same values as 2026). Scotland: Rural Payments, agri-environment climate scheme
// management diaries, "How to calculate stocking density".
type Scheme = 'england' | 'wales' | 'scotland'

const SCHEMES: Record<Scheme, { label: string; area: string; note: string; stock: { name: string; glu: number }[] }> = {
  england: {
    label: 'England (SFI26, Stewardship)',
    area: 'Only the land entered into the action, not the whole farm. Count only the stock on that land.',
    note: 'Compare the stocking rate with the limit in your scheme agreement. For example, the SFI26 action UPL3 (limited livestock grazing on moorland) allows no more than 0.04 GLU/ha at any time, UPL2 0.08 and UPL1 0.16. Lowland and hill mean the breed or its crosses, not where the animals graze.',
    stock: [
      { name: 'Dairy cow (over 2 years)', glu: 1.0 },
      { name: 'Suckler cow (over 2 years)', glu: 1.0 },
      { name: 'Bull (over 2 years)', glu: 1.0 },
      { name: 'Other cattle over 2 years', glu: 1.0 },
      { name: 'Cattle over 6 months to 2 years', glu: 0.6 },
      { name: 'Calf, 6 months or under (not counted)', glu: 0 },
      { name: 'Lowland ewe with lambs at foot', glu: 0.12 },
      { name: 'Ram', glu: 0.12 },
      { name: 'Hill ewe with lambs at foot', glu: 0.08 },
      { name: 'Hogg or teg', glu: 0.08 },
      { name: 'Store lamb', glu: 0.08 },
      { name: 'Goat', glu: 0.12 },
      { name: 'Horse', glu: 1.0 },
      { name: 'Pony or donkey', glu: 0.8 },
    ],
  },
  wales: {
    label: 'Wales (Sustainable Farming)',
    area: 'The area of the habitat type, as each has its own range. Count only the stock on that land.',
    note: 'Values from Table 4 of the Welsh scheme guidance for 2027, the same as for 2026. On open upland habitat the scheme asks for an average of at least 0.04 LU/ha from 1 April to 30 September and no more than 0.2 LU/ha from 1 October to 31 March. Other habitats have their own ranges.',
    stock: [
      { name: 'Cattle over 24 months', glu: 1.0 },
      { name: 'Cattle 6 to 24 months', glu: 0.6 },
      { name: 'Cattle up to 6 months (counts as 0)', glu: 0 },
      { name: 'Ewe with lamb at foot', glu: 0.15 },
      { name: 'Dry ewe, including in-lamb', glu: 0.12 },
      { name: 'Ram', glu: 0.12 },
      { name: 'Yearling sheep', glu: 0.09 },
      { name: 'Ewe or ram lamb', glu: 0.09 },
      { name: 'Goat', glu: 0.12 },
      { name: 'Horse', glu: 1.0 },
      { name: 'Pony', glu: 0.5 },
      { name: 'Foal (counts as 0)', glu: 0 },
    ],
  },
  scotland: {
    label: 'Scotland (Agri-Environment)',
    area: 'The eligible area of the land under the grazing plan. Count only the stock on that land.',
    note: 'Values from the Rural Payments guidance on stocking density, which gives one figure for all sheep and does not say how to treat lambs at foot. Follow the grazing plan in your contract, and ask your area office if it is not clear.',
    stock: [
      { name: 'Bull, cow or other cattle over 2 years', glu: 1.0 },
      { name: 'Cattle 6 months to 2 years', glu: 0.6 },
      { name: 'Cattle below 6 months', glu: 0.4 },
      { name: 'Sheep', glu: 0.15 },
      { name: 'Goat', glu: 0.15 },
      { name: 'Horse or pony over 6 months', glu: 1.0 },
      { name: 'Breeding sow over 50 kg', glu: 0.5 },
      { name: 'Other pig', glu: 0.3 },
      { name: 'Laying hen', glu: 0.014 },
      { name: 'Other poultry', glu: 0.03 },
    ],
  },
}

const MAX_HEAD = 100000

export default function StockUnitCalculator() {
  const [scheme, setScheme] = useState<Scheme>('england')
  const [counts, setCounts] = useState<Record<number, number>>({})
  const STOCK_TYPES = SCHEMES[scheme].stock
  const [hectares, setHectares] = useState('')
  const [limit, setLimit] = useState('')

  const updateCount = (idx: number, raw: string) => {
    const count = Math.min(MAX_HEAD, Math.max(0, parseInt(raw, 10) || 0))
    setCounts(prev => {
      const next = { ...prev }
      if (count > 0) next[idx] = count
      else delete next[idx]
      return next
    })
  }

  const totalGLU = Object.entries(counts).reduce((sum, [idx, count]) => sum + STOCK_TYPES[parseInt(idx, 10)].glu * count, 0)
  const totalHead = Object.values(counts).reduce((sum, count) => sum + count, 0)
  const ha = Math.max(0, parseFloat(hectares) || 0)
  const gluPerHa = ha > 0 ? totalGLU / ha : 0
  const fmtGlu = (n: number) => n.toLocaleString('en-GB', { minimumFractionDigits: 1, maximumFractionDigits: 2 })
  // Scheme limits run as low as 0.04 a hectare, so small rates need a third decimal.
  const rateText = gluPerHa < 1 ? gluPerHa.toFixed(3) : gluPerHa.toFixed(2)
  const lim = Math.max(0, parseFloat(limit) || 0)
  const allowed = lim * ha
  const over = totalGLU - allowed > 1e-9

  return (
    <div className="space-y-6">
      <div><label className="block text-sm font-medium mb-2">Scheme</label><select value={scheme} onChange={(e) => { setScheme(e.target.value as Scheme); setCounts({}); setLimit('') }} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring" aria-label="Scheme">{(Object.entries(SCHEMES) as [Scheme, typeof SCHEMES[Scheme]][]).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}</select></div>
      <div className="space-y-2">
        {STOCK_TYPES.map((stock, i) => (
          <div key={stock.name} className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-xl border border-border p-3">
            <span className="min-w-0 flex-1 basis-40 text-sm font-medium">{stock.name}</span>
            <span className="text-xs text-muted-foreground w-16 shrink-0">{stock.glu} GLU</span>
            <input type="number" min="0" max={MAX_HEAD} step="1" inputMode="numeric" value={counts[i] || ''} onChange={(e) => updateCount(i, e.target.value)} placeholder="0" aria-label={`Number of ${stock.name}`} className="w-20 shrink-0 rounded-lg border border-input bg-background px-2 py-1.5 text-sm text-center font-medium focus:outline-none focus:ring-2 focus:ring-ring" />
            {counts[i] > 0 && <span className="ml-auto min-w-0 text-sm font-medium text-primary tabular-nums">{fmtGlu(stock.glu * counts[i])} GLU</span>}
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div><label className="block text-sm font-medium mb-2">Area the Limit Covers (ha)</label>
        <input type="number" min="0" step="0.1" value={hectares} onChange={(e) => setHectares(e.target.value)} placeholder="e.g. 65" aria-label="Area the limit covers, in hectares" className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring" />
        <p className="text-xs text-muted-foreground mt-1">{SCHEMES[scheme].area}</p></div>
        <div><label className="block text-sm font-medium mb-2">Maximum per ha in Your Agreement (optional)</label>
        <input type="number" min="0" step="0.01" value={limit} onChange={(e) => setLimit(e.target.value)} placeholder={scheme === 'wales' ? 'e.g. 0.2' : 'e.g. 0.04'} aria-label="Maximum in your agreement, units per hectare" className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring" /></div>
      </div>

      {totalHead > 0 && (
        <div className="space-y-4 animate-fade-in-up">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="rounded-xl bg-primary/10 p-4 text-center"><p className="text-xs text-muted-foreground">Total GLU</p><p className="text-2xl font-bold text-primary tabular-nums break-words">{fmtGlu(totalGLU)}</p></div>
            <div className="rounded-xl bg-muted/50 p-4 text-center"><p className="text-xs text-muted-foreground">Total Head</p><p className="text-lg font-bold tabular-nums break-words">{totalHead}</p></div>
            <div className="rounded-xl bg-muted/50 p-4 text-center"><p className="text-xs text-muted-foreground">Area</p><p className="text-lg font-bold tabular-nums break-words">{ha > 0 ? `${ha} ha` : '—'}</p></div>
            <div className="rounded-xl bg-muted/50 p-4 text-center"><p className="text-xs text-muted-foreground">Stocking Rate</p><p className="text-lg font-bold tabular-nums break-words">{ha > 0 ? `${rateText} GLU/ha` : 'Enter area'}</p></div>
          </div>
          {ha > 0 && lim > 0 && (
            <p className={`text-sm font-medium text-center ${over ? 'text-destructive' : 'text-green-700 dark:text-green-400'}`}>
              {over
                ? `Over the limit by ${fmtGlu(totalGLU - allowed)} GLU: ${ha} ha at ${lim} allows ${fmtGlu(allowed)} GLU.`
                : `Within the limit: ${ha} ha at ${lim} allows ${fmtGlu(allowed)} GLU, so there is room for ${fmtGlu(allowed - totalGLU)} more.`}
            </p>
          )}
          <p className="text-xs text-muted-foreground">{SCHEMES[scheme].note}</p>
        </div>
      )}
    </div>
  )
}
