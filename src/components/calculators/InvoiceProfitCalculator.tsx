import { useState, useMemo } from 'react'
import { formatCurrency, formatPercent } from '@/utils'

// VAT rate on the invoice: standard 20%, reduced 5%, zero-rated 0%, no VAT added because the customer
// accounts for it (domestic reverse charge, B2B services abroad) or the supply is outside the scope,
// or no VAT if not registered
const VAT_OPTIONS = [
  { value: '20', label: '20% (standard rate)' },
  { value: '5', label: '5% (reduced rate)' },
  { value: '0', label: '0% (zero-rated)' },
  { value: 'rc', label: 'Reverse charge or outside the scope' },
  { value: 'none', label: 'Not VAT registered' },
]

function calculate(revenue: number, materials: number, labour: number, overhead: number, vatRate: number) {
  const totalCosts = materials + labour + overhead
  const profit = revenue - totalCosts
  const margin = revenue > 0 ? (profit / revenue) * 100 : 0
  // Markup has no meaning without a cost to mark up
  const markup = totalCosts > 0 ? (profit / totalCosts) * 100 : null

  const vat = revenue * vatRate / 100
  const invoiceTotal = revenue + vat

  return { totalCosts, profit, margin, markup, vat, invoiceTotal }
}

export default function InvoiceProfitCalculator() {
  const [revenue, setRevenue] = useState('4800')
  const [materials, setMaterials] = useState('1650')
  const [labour, setLabour] = useState('540')
  const [overhead, setOverhead] = useState('480')
  const [vat, setVat] = useState('20')
  const [targetMargin, setTargetMargin] = useState('')

  const r = Math.max(0, parseFloat(revenue.replace(/[£,\s]/g, '')) || 0)
  const m = Math.max(0, parseFloat(materials.replace(/[£,\s]/g, '')) || 0)
  const l = Math.max(0, parseFloat(labour.replace(/[£,\s]/g, '')) || 0)
  const o = Math.max(0, parseFloat(overhead.replace(/[£,\s]/g, '')) || 0)
  // Price that gives the target margin: costs divided by (1 - margin)
  const target = Math.min(95, Math.max(0, parseFloat(targetMargin) || 0))
  const targetPrice = target > 0 ? (m + l + o) / (1 - target / 100) : 0
  const vatRate = vat === 'none' || vat === 'rc' ? 0 : parseFloat(vat)
  const result = useMemo(() => calculate(r, m, l, o, vatRate), [r, m, l, o, vatRate])

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <div><label className="block text-sm font-medium mb-2">Job Revenue (net)</label><div className="relative"><span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">£</span><input type="text" inputMode="numeric" value={revenue} onChange={(e) => setRevenue(e.target.value)} className="w-full rounded-xl border border-input bg-background px-8 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Job Revenue (net)" /></div></div>
        <div><label className="block text-sm font-medium mb-2">Materials</label><div className="relative"><span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">£</span><input type="text" inputMode="numeric" value={materials} onChange={(e) => setMaterials(e.target.value)} className="w-full rounded-xl border border-input bg-background px-8 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Materials" /></div></div>
        <div><label className="block text-sm font-medium mb-2">Labour</label><div className="relative"><span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">£</span><input type="text" inputMode="numeric" value={labour} onChange={(e) => setLabour(e.target.value)} className="w-full rounded-xl border border-input bg-background px-8 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Labour" /></div></div>
        <div><label className="block text-sm font-medium mb-2">Overheads</label><div className="relative"><span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">£</span><input type="text" inputMode="numeric" value={overhead} onChange={(e) => setOverhead(e.target.value)} className="w-full rounded-xl border border-input bg-background px-8 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Overheads" /></div></div>
      </div>
      <p className="text-xs text-muted-foreground">VAT registered: enter costs without the VAT you reclaim. Not registered: include the VAT you paid, as it is a real cost to you.</p>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4"><div><label className="block text-sm font-medium mb-2">VAT on this invoice</label><select value={vat} onChange={(e) => setVat(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring" aria-label="VAT on this invoice">{VAT_OPTIONS.map((v) => <option key={v.value} value={v.value}>{v.label}</option>)}</select></div>
        <div><label className="block text-sm font-medium mb-2">Target Margin % (optional)</label><input type="number" min="0" max="95" step="1" value={targetMargin} onChange={(e) => setTargetMargin(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring" aria-label="Target Margin % (optional)" /><p className="text-xs text-muted-foreground mt-1">Shows the price to quote for that margin</p></div>
      </div>
      {targetPrice > 0 && (
        <p className="rounded-xl border border-border p-4 text-sm">For a {target}% margin on costs of {formatCurrency(m + l + o)}, quote <strong>{formatCurrency(targetPrice)}</strong>{vatRate > 0 ? ` plus VAT (${formatCurrency(targetPrice * (1 + vatRate / 100))} including it)` : ''}.</p>
      )}

      {r > 0 && (
        <div className="space-y-4 animate-fade-in-up">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className={`rounded-xl p-4 text-center ${result.profit > 0 ? 'bg-green-100 dark:bg-green-950' : 'bg-destructive/10'}`}><p className="text-xs text-muted-foreground">Profit</p><p className={`text-xl font-bold ${result.profit > 0 ? 'text-green-700 dark:text-green-400' : 'text-destructive'}`}>{formatCurrency(result.profit)}</p></div>
            <div className="rounded-xl bg-muted/50 p-4 text-center"><p className="text-xs text-muted-foreground">Margin</p><p className="text-xl font-bold">{formatPercent(result.margin)}</p></div>
            <div className="rounded-xl bg-muted/50 p-4 text-center"><p className="text-xs text-muted-foreground">Markup</p><p className="text-xl font-bold">{result.markup === null ? 'n/a' : formatPercent(result.markup)}</p></div>
            <div className="rounded-xl bg-primary/10 p-4 text-center"><p className="text-xs text-muted-foreground">Invoice Total</p><p className="text-xl font-bold text-primary">{formatCurrency(result.invoiceTotal)}</p><p className="text-xs text-muted-foreground mt-1">{vat === 'none' ? 'No VAT charged' : vat === 'rc' ? 'No VAT added: the customer accounts for any VAT' : `incl. ${formatCurrency(result.vat)} VAT at ${vat}%`}</p></div>
          </div>
          <p className="text-xs text-muted-foreground">Profit is before Income Tax and National Insurance, or Corporation Tax for a company. If you are a sole trader and do the work yourself, it also has to pay for your own time unless you put that under labour.</p>
        </div>
      )}
    </div>
  )
}
