import { useState, useMemo } from 'react'
import { formatCurrency } from '@/utils'

// Checkatrade's fence painting guide, updated June 2026: about £20 of labour and £6 of paint a panel
const PAINTER_PER_PANEL = 26

const num = (s: string) => parseFloat(s.replace(/[£,\s]/g, '')) || 0

// The cheapest mix of 9 L and 5 L tins that covers the job. A size with no price is treated as not sold.
function cheapestTins(litres: number, price5: number, price9: number) {
  let best: { nines: number; fives: number; cost: number } | null = null
  const maxNines = price9 > 0 ? Math.ceil(litres / 9 - 1e-9) : 0
  // Nine 5 L tins hold as much as five 9 L tins, so the cheapest mix has under 5 of one size or under 9 of the other.
  // Only counts near the two ends can win: trying every count froze the page on a very large entry.
  const counts = new Set([0, 1, 2, 3, 4, 5].flatMap((k) => [k, maxNines - k]).filter((k) => k >= 0 && k <= maxNines))
  for (const nines of counts) {
    const left = litres - nines * 9
    const fives = left > 1e-9 ? Math.ceil(left / 5 - 1e-9) : 0
    if (fives > 0 && price5 <= 0) continue
    const cost = nines * price9 + fives * price5
    if (!best || cost < best.cost) best = { nines, fives, cost }
  }
  return best
}

function calculate(panels: number, panelHeight: number, panelWidth: number, coats: number, coveragePerLitre: number, price5: number, price9: number, paintBothSides: boolean, extraArea: number) {
  const sidesMultiplier = paintBothSides ? 2 : 1
  const areaPerPanel = (panelHeight / 1000) * (panelWidth / 1000)
  const totalArea = panels * areaPerPanel * sidesMultiplier + extraArea
  const litresNeeded = totalArea * coats / coveragePerLitre
  const tins5L = Math.ceil(litresNeeded / 5 - 1e-9)
  const tins9L = Math.ceil(litresNeeded / 9 - 1e-9)

  return { totalArea, litresNeeded, tins5L, tins9L, best: cheapestTins(litresNeeded, price5, price9) }
}

export default function FencePaintCalculator() {
  const [panels, setPanels] = useState('8')
  const [height, setHeight] = useState('1830')
  const [width, setWidth] = useState('1830')
  const [coats, setCoats] = useState('2')
  const [coverage, setCoverage] = useState('4.8')
  const [price5, setPrice5] = useState('19')
  const [price9, setPrice9] = useState('25')
  const [extra, setExtra] = useState('0')
  const [both, setBoth] = useState(false)

  const n = num(panels)
  const h = num(height)
  const w = num(width)
  const c = Math.floor(num(coats))
  const cv = num(coverage)
  const p5 = Math.max(0, num(price5))
  const p9 = Math.max(0, num(price9))
  const ex = num(extra)

  // A blank or zero entry gets a message, never a silent default.
  let message = ''
  if (h <= 0 || w <= 0 || c <= 0 || cv <= 0) message = 'Enter height, width, coats and coverage, all above zero.'
  else if (n < 0 || (n === 0 && ex <= 0)) message = 'Enter the number of panels. For a shed, enter 0 panels and put its wall area in the extra area box.'
  else if (h < 200 || w < 200) message = 'Panel sizes are in millimetres: a 6 ft panel is 1830 and 1.8 m is 1800.'
  else if (ex < 0) message = 'The extra area cannot be below zero.'
  else if (!(((n * h * w) / 1e6 + ex) * c / cv < 1e7)) message = 'That comes to over 10 million litres. Check the number of panels, their size and the coats.'
  else if (cv > 15) message = 'Coverage is for one litre. If the tin gives an area for the whole tin, divide it by the litres: 24 m² from 5 L is 4.8.'

  const result = useMemo(() => (message ? null : calculate(n, h, w, c, cv, p5, p9, both, ex)), [message, n, h, w, c, cv, p5, p9, both, ex])
  const tins = result?.best ? [result.best.nines > 0 ? `${result.best.nines}\u00A0×\u00A09\u00A0L` : '', result.best.fives > 0 ? `${result.best.fives}\u00A0×\u00A05\u00A0L` : ''].filter(Boolean).join(' + ') : '-'

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
        <div><label className="block text-sm font-medium mb-2">Fence Panels</label><input type="number" min="0" step="0.5" value={panels} onChange={(e) => setPanels(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring" aria-label="Fence Panels" /></div>
        <div><label className="block text-sm font-medium mb-2">Panel Height (mm)</label><input type="number" min="200" max="2400" value={height} onChange={(e) => setHeight(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring" aria-label="Panel Height (mm)" /></div>
        <div><label className="block text-sm font-medium mb-2">Panel Width (mm)</label><input type="number" min="200" max="2400" value={width} onChange={(e) => setWidth(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring" aria-label="Panel Width (mm)" /></div>
        <div><label className="block text-sm font-medium mb-2">Coats</label><input type="number" min="1" max="3" value={coats} onChange={(e) => setCoats(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring" aria-label="Coats" /></div>
        <div><label className="block text-sm font-medium mb-2">Coverage (m²/litre)</label><input type="number" min="2" max="12" step="0.1" value={coverage} onChange={(e) => setCoverage(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring" aria-label="Coverage (m²/litre)" /></div>
        <div><label className="block text-sm font-medium mb-2">Price of a 5 L Tin (£)</label><input type="number" min="0" step="0.5" value={price5} onChange={(e) => setPrice5(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring" aria-label="Price of a 5 L Tin (£)" /><p className="text-xs text-muted-foreground mt-1">Ducksback, Nov 2026</p></div>
        <div><label className="block text-sm font-medium mb-2">Price of a 9 L Tin (£)</label><input type="number" min="0" step="0.5" value={price9} onChange={(e) => setPrice9(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring" aria-label="Price of a 9 L Tin (£)" /><p className="text-xs text-muted-foreground mt-1">0 = not sold in 9 L</p></div>
        <div><label className="block text-sm font-medium mb-2">Extra Area: Posts, Boards, Shed (m²)</label><input type="number" min="0" step="0.5" value={extra} onChange={(e) => setExtra(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring" aria-label="Extra area for posts, gravel boards or a shed (m²)" /></div>
      </div>
      <label className="flex items-center gap-3 cursor-pointer"><input type="checkbox" checked={both} onChange={(e) => setBoth(e.target.checked)} className="h-5 w-5 rounded border-border" /><span className="text-sm">Paint both sides</span></label>

      {message && <p className="text-sm text-destructive" role="alert">{message}</p>}
      {result && (
        <div className="space-y-3 animate-fade-in-up">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="rounded-xl bg-primary/10 p-4 text-center"><p className="text-xs text-muted-foreground">Paint Needed</p><p className="text-xl font-bold text-primary">{result.litresNeeded.toFixed(1)} L</p></div>
            <div className="rounded-xl bg-muted/50 p-4 text-center"><p className="text-xs text-muted-foreground">Fence Area</p><p className="text-lg font-bold">{result.totalArea.toFixed(1)} m²</p></div>
            <div className="rounded-xl bg-muted/50 p-4 text-center"><p className="text-xs text-muted-foreground">Cheapest Tins</p><p className="text-lg font-bold">{tins}</p></div>
            <div className="rounded-xl bg-muted/50 p-4 text-center"><p className="text-xs text-muted-foreground">Paint Cost</p><p className="text-lg font-bold">{result.best ? formatCurrency(result.best.cost) : '-'}</p></div>
          </div>
          <p className="text-xs text-muted-foreground">In one size, that is {result.tins5L} × 5 L or {result.tins9L} × 9 L. Spraying uses more paint: Cuprinol gives 2 to 3 m² a litre for spraying Garden Shades on rough sawn wood, so lower the coverage if you spray.</p>
          {n > 0 && w <= 2400 && <p className="text-xs text-muted-foreground">Paying someone instead? Checkatrade's June 2026 guide averages £{PAINTER_PER_PANEL} a panel with paint, about {formatCurrency(Math.round(n * PAINTER_PER_PANEL))} for {n} {n === 1 ? 'panel' : 'panels'}. Ask whether the quote covers one side or both.</p>}
        </div>
      )}
    </div>
  )
}
