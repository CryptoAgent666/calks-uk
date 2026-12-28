import { useState } from 'react'
import { formatCurrency, formatPercent } from '@/utils'

const VAT_RATE = 0.2 // standard rate

export default function MarginCalculator() {
  const [cost, setCost] = useState('27')
  const [revenue, setRevenue] = useState('45')
  const [markupCost, setMarkupCost] = useState('30')
  const [markupPct, setMarkupPct] = useState('50')
  const [marginCost, setMarginCost] = useState('30')
  const [marginPct, setMarginPct] = useState('40')
  const [incVat, setIncVat] = useState(false)

  const num = (v: string) => parseFloat(v.replace(/[£,\s]/g, '')) || 0
  const c = num(cost)
  const r = incVat ? num(revenue) / (1 + VAT_RATE) : num(revenue)
  const mc = num(markupCost)
  const mp = parseFloat(markupPct) || 0
  const tc = num(marginCost)
  const tm = parseFloat(marginPct) || 0

  const profit = r - c
  const margin = r > 0 ? (profit / r) * 100 : 0
  const markup = c > 0 ? (profit / c) * 100 : null

  const markupPrice = mc * (1 + mp / 100)
  const markupProfit = markupPrice - mc
  const markupMargin = markupPrice > 0 ? (markupProfit / markupPrice) * 100 : 0

  const targetPrice = tm < 100 ? tc / (1 - tm / 100) : 0
  const targetProfit = targetPrice - tc

  return (
    <div className="space-y-8">
      <div className="rounded-xl border border-border p-5 space-y-4">
        <h3 className="font-semibold">Profit Margin Calculator</h3>
        <div className="grid grid-cols-2 gap-4">
          <div><label className="block text-sm font-medium mb-2">Cost</label><div className="relative"><span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">£</span><input type="text" inputMode="decimal" value={cost} onChange={(e) => setCost(e.target.value)} placeholder="10" className="w-full rounded-xl border border-input bg-background px-8 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Cost" /></div></div>
          <div><label className="block text-sm font-medium mb-2">Revenue / Selling Price</label><div className="relative"><span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">£</span><input type="text" inputMode="decimal" value={revenue} onChange={(e) => setRevenue(e.target.value)} placeholder="25" className="w-full rounded-xl border border-input bg-background px-8 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Revenue / Selling Price" /></div></div>
        </div>
        <label className="flex items-center gap-3 cursor-pointer">
          <input type="checkbox" checked={incVat} onChange={(e) => setIncVat(e.target.checked)} className="h-5 w-5 rounded border-border" />
          <span className="text-sm">I am VAT-registered and this price includes 20% VAT</span>
        </label>
        {incVat && r > 0 && <p className="text-sm text-muted-foreground">Price without VAT: {formatCurrency(r)}. Enter your cost without the VAT you reclaim.</p>}
        {r > 0 && !/\d/.test(cost) && <p className="text-sm text-muted-foreground">Enter the cost to see the margin. Type 0 if there is none.</p>}
        {r > 0 && /\d/.test(cost) && (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 animate-fade-in-up">
            <div className={`rounded-xl p-4 text-center ${profit < 0 ? 'bg-destructive/10' : 'bg-green-100 dark:bg-green-950'}`}><p className="text-xs text-muted-foreground">{profit < 0 ? 'Loss' : 'Profit'}</p><p className={`text-xl font-bold ${profit < 0 ? 'text-destructive' : 'text-green-700 dark:text-green-400'}`}>{formatCurrency(Math.abs(profit))}</p></div>
            <div className="rounded-xl bg-primary/10 p-4 text-center"><p className="text-xs text-muted-foreground">Margin</p><p className="text-xl font-bold text-primary">{formatPercent(margin)}</p></div>
            <div className="rounded-xl bg-muted/50 p-4 text-center"><p className="text-xs text-muted-foreground">Markup</p><p className="text-xl font-bold">{markup === null ? 'n/a' : formatPercent(markup)}</p></div>
          </div>
        )}
      </div>

      <div className="rounded-xl border border-border p-5 space-y-4">
        <h3 className="font-semibold">Markup Calculator</h3>
        <div className="grid grid-cols-2 gap-4">
          <div><label className="block text-sm font-medium mb-2">Cost</label><div className="relative"><span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">£</span><input type="text" inputMode="decimal" value={markupCost} onChange={(e) => setMarkupCost(e.target.value)} placeholder="10" className="w-full rounded-xl border border-input bg-background px-8 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Cost" /></div></div>
          <div><label className="block text-sm font-medium mb-2">Markup (%)</label><input type="number" min="0" step="1" value={markupPct} onChange={(e) => setMarkupPct(e.target.value)} placeholder="50" className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Markup (%)" /></div>
        </div>
        {mc > 0 && markupPct.trim() === '' && <p className="text-sm text-muted-foreground">Enter a markup to see the selling price.</p>}
        {mc > 0 && markupPct.trim() !== '' && (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 animate-fade-in-up">
            <div className="rounded-xl bg-primary/10 p-4 text-center"><p className="text-xs text-muted-foreground">Selling Price</p><p className="text-xl font-bold text-primary">{formatCurrency(markupPrice)}</p></div>
            <div className={`rounded-xl p-4 text-center ${markupProfit < 0 ? 'bg-destructive/10' : 'bg-green-100 dark:bg-green-950'}`}><p className="text-xs text-muted-foreground">{markupProfit < 0 ? 'Loss' : 'Profit'}</p><p className={`text-xl font-bold ${markupProfit < 0 ? 'text-destructive' : 'text-green-700 dark:text-green-400'}`}>{formatCurrency(Math.abs(markupProfit))}</p></div>
            <div className="rounded-xl bg-muted/50 p-4 text-center"><p className="text-xs text-muted-foreground">Margin</p><p className="text-xl font-bold">{formatPercent(markupMargin)}</p></div>
          </div>
        )}
      </div>

      <div className="rounded-xl border border-border p-5 space-y-4">
        <h3 className="font-semibold">Price From a Target Margin</h3>
        <div className="grid grid-cols-2 gap-4">
          <div><label className="block text-sm font-medium mb-2">Cost</label><div className="relative"><span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">£</span><input type="text" inputMode="decimal" value={marginCost} onChange={(e) => setMarginCost(e.target.value)} placeholder="30" className="w-full rounded-xl border border-input bg-background px-8 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring" aria-label="Cost for target margin" /></div></div>
          <div><label className="block text-sm font-medium mb-2">Target Margin (%)</label><input type="number" min="0" max="99" step="1" value={marginPct} onChange={(e) => setMarginPct(e.target.value)} placeholder="40" className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring" aria-label="Target Margin (%)" /></div>
        </div>
        {tm >= 100 && <p className="text-sm text-muted-foreground">A margin of 100% or more is not possible while the item costs you anything.</p>}
        {tc > 0 && marginPct.trim() === '' && <p className="text-sm text-muted-foreground">Enter a target margin to see the selling price.</p>}
        {tc > 0 && marginPct.trim() !== '' && tm < 100 && (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 animate-fade-in-up">
            <div className="rounded-xl bg-primary/10 p-4 text-center"><p className="text-xs text-muted-foreground">Selling Price</p><p className="text-xl font-bold text-primary">{formatCurrency(targetPrice)}</p></div>
            <div className={`rounded-xl p-4 text-center ${targetProfit < 0 ? 'bg-destructive/10' : 'bg-green-100 dark:bg-green-950'}`}><p className="text-xs text-muted-foreground">{targetProfit < 0 ? 'Loss' : 'Profit'}</p><p className={`text-xl font-bold ${targetProfit < 0 ? 'text-destructive' : 'text-green-700 dark:text-green-400'}`}>{formatCurrency(Math.abs(targetProfit))}</p></div>
            <div className="rounded-xl bg-muted/50 p-4 text-center"><p className="text-xs text-muted-foreground">With 20% VAT Added</p><p className="text-xl font-bold">{formatCurrency(targetPrice * (1 + VAT_RATE))}</p></div>
          </div>
        )}
      </div>
    </div>
  )
}
