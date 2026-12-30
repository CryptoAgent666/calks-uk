import { useState } from 'react'
import { formatCurrency } from '@/utils'
import { DEFAULT_AGENT_PCT, DEFAULT_BEDROOMS, NATION_LABEL, REMOVALS, SDLT_FTB_MAX_PRICE, TAX_NAME, defaultCosts, moveCost } from '@/data/moving-costs'
import type { CostKey, Nation } from '@/data/moving-costs'

type Mode = 'buy' | 'both' | 'sell'

const COST_ITEMS: { key: CostKey; label: string; side?: 'buy' | 'sell' }[] = [
  { key: 'conveyancing', label: 'Solicitor / conveyancer (buying)', side: 'buy' },
  { key: 'searches', label: 'Searches', side: 'buy' },
  { key: 'survey', label: 'Survey', side: 'buy' },
  { key: 'mortgageFee', label: 'Mortgage arrangement fee', side: 'buy' },
  { key: 'saleConveyancing', label: 'Solicitor / conveyancer (selling)', side: 'sell' },
  { key: 'saleReport', label: 'EPC', side: 'sell' },
  { key: 'saleSearches', label: 'Searches (selling)', side: 'sell' },
  { key: 'removals', label: 'Removals' },
  { key: 'redirection', label: 'Royal Mail redirection (12 months)' },
  { key: 'other', label: 'Other costs' },
]

const ADDITIONAL_LABEL: Record<Nation, string> = {
  england: 'Additional property (+5% Stamp Duty)',
  ni: 'Additional property (+5% Stamp Duty)',
  scotland: 'Additional property (+8% ADS)',
  wales: 'Additional property (higher LTT rates)',
}

const NOTES: Record<Nation, string> = {
  england: 'Stamp Duty uses the England and Northern Ireland rates. The Land Registry fee is the HM Land Registry portal fee for a whole registered title; a new lease or a newly built plot pays the higher postal rate.',
  wales: 'LTT uses the Welsh Government rates; Wales has no first-time buyer relief. The Land Registry fee is the HM Land Registry portal fee for a whole registered title; a new lease or a newly built plot pays the higher postal rate.',
  scotland: 'LBTT uses the Scottish rates; first-time buyers pay nothing up to £175,000. The registration fee is the standard Registers of Scotland fee, with £80 for the lender\'s security if you have a mortgage. The buyer\'s survey and searches start at £0 because the seller provides a Home Report and the searches.',
  ni: 'Stamp Duty uses the England and Northern Ireland rates. The registration fee is the Land Registry fee for Northern Ireland, with £110 for the lender\'s charge if you have a mortgage; lodging online costs less. The buyer\'s searches start at £0 because the seller\'s solicitor orders them.',
}

const num = (v: string) => Math.max(0, parseFloat(v.replace(/[£,\s]/g, '')) || 0)

export default function MovingCostCalculator() {
  const [nation, setNation] = useState<Nation>('england')
  const [mode, setMode] = useState<Mode>('buy')
  const [price, setPrice] = useState('300000')
  const [bedrooms, setBedrooms] = useState(DEFAULT_BEDROOMS)
  const [ftb, setFtb] = useState(false)
  const [additional, setAdditional] = useState(false)
  const [nonResident, setNonResident] = useState(false)
  const [mortgaged, setMortgaged] = useState(true)
  const [salePrice, setSalePrice] = useState('300000')
  const [agentPct, setAgentPct] = useState(String(DEFAULT_AGENT_PCT))
  const [overrides, setOverrides] = useState<Record<string, string>>({})

  const buying = mode !== 'sell'
  const selling = mode !== 'buy'
  const isSdlt = nation === 'england' || nation === 'ni'
  const p = buying ? num(price) : 0
  const sp = selling ? num(salePrice) : 0
  const ap = Math.min(100, num(agentPct))
  const isFtb = ftb && mode === 'buy' // someone selling a home is not a first-time buyer
  const defaults = defaultCosts(nation, p, mortgaged, sp, bedrooms)
  const visibleItems = COST_ITEMS.filter(({ key, side }) => (side !== 'buy' || p > 0) && (side !== 'sell' || sp > 0) && (key !== 'mortgageFee' || mortgaged) && (key !== 'saleSearches' || nation === 'scotland' || nation === 'ni'))
  // Some lines mean something else in another nation (an EPC becomes a Home Report), and each size of home has its own
  // removals estimate. A figure typed there belongs to that nation or size, and is back when the reader is.
  const slot = (key: CostKey) => (key === 'removals' ? `${key} ${bedrooms}` : /^(survey|searches|saleReport|saleSearches)$/.test(key) ? `${key} ${nation}` : key)
  const typedHere = visibleItems.map(({ key }) => slot(key)).filter((k) => overrides[k] !== undefined)
  const costs = { ...defaults }
  for (const { key } of visibleItems) if (overrides[slot(key)] !== undefined) costs[key] = num(overrides[slot(key)])
  const result = moveCost({ nation, price: p, buyer: { ftb: isFtb, additional, nonResident: nonResident && isSdlt }, mortgaged, costs, salePrice: sp, agentPct: ap })

  const toggleFtb = (checked: boolean) => { setFtb(checked); if (checked) setAdditional(false) }
  const toggleAdditional = (checked: boolean) => { setAdditional(checked); if (checked) setFtb(false) }

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div><label className="block text-sm font-medium mb-2">What You Are Doing</label><select value={mode} onChange={(e) => setMode(e.target.value as Mode)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring" aria-label="What You Are Doing"><option value="buy">Buying only</option><option value="both">Selling and buying</option><option value="sell">Selling only</option></select></div>
        <div><label className="block text-sm font-medium mb-2">Where</label><select value={nation} onChange={(e) => setNation(e.target.value as Nation)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring" aria-label="Where">{(Object.keys(NATION_LABEL) as Nation[]).map(n => <option key={n} value={n}>{NATION_LABEL[n]}</option>)}</select></div>
        <div><label className="block text-sm font-medium mb-2">Bedrooms to Move</label><select value={bedrooms} onChange={(e) => setBedrooms(parseInt(e.target.value))} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring" aria-label="Bedrooms to Move">{REMOVALS.map((_, i) => <option key={i} value={i + 1}>{i + 1}</option>)}</select></div>
      </div>

      {buying && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div><label className="block text-sm font-medium mb-2">Price of the Home You Are Buying</label><div className="relative"><span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">£</span><input type="text" inputMode="numeric" value={price} onChange={(e) => setPrice(e.target.value)} className="w-full rounded-xl border border-input bg-background px-8 py-3 text-lg font-medium focus:outline-none focus:ring-2 focus:ring-ring" aria-label="Price of the Home You Are Buying" /></div></div>
          <div className="space-y-2 sm:pt-8">
            {mode === 'buy' && <label className="flex items-center gap-3 cursor-pointer"><input type="checkbox" checked={ftb} onChange={(e) => toggleFtb(e.target.checked)} className="h-5 w-5 rounded border-border" /><span className="text-sm">First-time buyer{nation === 'wales' ? ' (no relief in Wales)' : ''}</span></label>}
            <label className="flex items-center gap-3 cursor-pointer"><input type="checkbox" checked={additional} onChange={(e) => toggleAdditional(e.target.checked)} className="h-5 w-5 rounded border-border" /><span className="text-sm">{ADDITIONAL_LABEL[nation]}</span></label>
            {isSdlt && <label className="flex items-center gap-3 cursor-pointer"><input type="checkbox" checked={nonResident} onChange={(e) => setNonResident(e.target.checked)} className="h-5 w-5 rounded border-border" /><span className="text-sm">Non-UK resident (+2% Stamp Duty)</span></label>}
            <label className="flex items-center gap-3 cursor-pointer"><input type="checkbox" checked={mortgaged} onChange={(e) => setMortgaged(e.target.checked)} className="h-5 w-5 rounded border-border" /><span className="text-sm">Using a mortgage</span></label>
          </div>
        </div>
      )}

      {selling && (
        <div className="grid grid-cols-2 gap-4">
          <div><label className="block text-sm font-medium mb-2">Sale Price</label><div className="relative"><span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">£</span><input type="text" inputMode="numeric" value={salePrice} onChange={(e) => setSalePrice(e.target.value)} className="w-full rounded-xl border border-input bg-background px-8 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring" aria-label="Sale Price" /></div></div>
          <div><label className="block text-sm font-medium mb-2">Agent Fee (% + VAT)</label><input type="number" min="0" max="5" step="0.05" value={agentPct} onChange={(e) => setAgentPct(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring" aria-label="Agent Fee (% + VAT)" /></div>
        </div>
      )}

      {(p > 0 || sp > 0) && (
        <div className="space-y-4 animate-fade-in-up">
          <div className="rounded-2xl bg-destructive/10 p-6 text-center">
            <p className="text-sm text-muted-foreground">Estimated Total Moving Costs</p>
            <p className="text-3xl font-bold text-destructive mt-1">{formatCurrency(result.total)}</p>
          </div>
          {isFtb && isSdlt && p > SDLT_FTB_MAX_PRICE && <p className="text-sm text-destructive">First-time buyer relief stops at £500,000, so the standard Stamp Duty rates apply at this price.</p>}
          <div className="flex items-center justify-between">
            <p className="text-xs text-muted-foreground">Estimates are typical figures with VAT. Replace any of them with a real quote.</p>
            {typedHere.length > 0 && <button onClick={() => setOverrides(Object.fromEntries(Object.entries(overrides).filter(([k]) => !typedHere.includes(k))))} className="px-3 py-1.5 rounded-lg bg-muted hover:bg-accent text-xs font-medium">Reset estimates</button>}
          </div>
          <table className="w-full text-sm">
            <tbody>
              {visibleItems.map(item => (
                <tr key={item.key} className="border-b border-border/50">
                  <td className="py-2"><label htmlFor={`moving-${item.key}`}>{item.key === 'saleReport' && nation === 'scotland' ? 'Home Report' : item.label}</label></td>
                  <td className="py-1.5 text-right"><div className="relative inline-block w-32"><span className="absolute left-2 top-1/2 -translate-y-1/2 text-muted-foreground text-xs">£</span><input id={`moving-${item.key}`} type="text" inputMode="decimal" value={overrides[slot(item.key)] ?? String(defaults[item.key])} onChange={(e) => setOverrides({ ...overrides, [slot(item.key)]: e.target.value })} className="w-full rounded-lg border border-input bg-background pl-6 pr-2 py-2 text-sm text-right tabular-nums font-medium focus:outline-none focus:ring-2 focus:ring-ring" /></div></td>
                </tr>
              ))}
              {p > 0 && <tr className="border-b border-border/50"><td className="py-2.5">{nation === 'scotland' || nation === 'ni' ? 'Registration fee' : 'Land Registry fee (portal)'}</td><td className="text-right tabular-nums pr-2">{formatCurrency(result.registration)}</td></tr>}
              {p > 0 && <tr className="border-b border-border/50"><td className="py-2.5">{TAX_NAME[nation]}</td><td className="text-right tabular-nums pr-2">{formatCurrency(result.tax)}</td></tr>}
              {result.estateAgent > 0 && <tr className="border-b border-border/50"><td className="py-2.5">Estate agent ({ap}% + VAT on {formatCurrency(sp)})</td><td className="text-right tabular-nums pr-2">{formatCurrency(result.estateAgent)}</td></tr>}
              <tr className="font-semibold"><td className="py-2.5">Total</td><td className="text-right tabular-nums text-destructive pr-2">{formatCurrency(result.total)}</td></tr>
            </tbody>
          </table>
          <p className="text-xs text-muted-foreground">{p > 0 && `${NOTES[nation]} No surcharge or higher rate applies below £40,000. `}Redirection is the Royal Mail price for one person from April 2026. Your deposit is not included.</p>
        </div>
      )}
    </div>
  )
}
