import { useState, useMemo } from 'react'
import { formatCurrency } from '@/utils'

type PostType = 'timber100' | 'timber75' | 'concrete'
// What each post adds to the length of the run. Timber posts stand between the panels. A slotted post
// about 100 mm wide takes 25 mm of panel into each side, so between panels it adds only about 50 mm,
// and at each end of the run 75 mm. `extra` is what the two end posts add on top of one post between panels.
const POSTS: Record<PostType, { name: string; mm: number; extra: number }> = {
  timber100: { name: 'Timber, 100 mm', mm: 100, extra: 0 },
  timber75: { name: 'Timber, 75 mm', mm: 75, extra: 0 },
  concrete: { name: 'Slotted concrete', mm: 50, extra: 50 },
}

const PANEL_HEIGHTS: Record<string, string> = { '0.9': '0.9 m (3 ft)', '1.2': '1.2 m (4 ft)', '1.5': '1.5 m (5 ft)', '1.8': '1.8 m (6 ft)' }
const GRAVEL_BOARDS: Record<string, string> = { '0': 'None', '0.15': '150 mm high', '0.3': '300 mm high' }
const IN_GROUND_M = 0.6 // Jacksons Fencing and AVS Fencing: 600 mm or 2 ft
const metres = (value: number) => String(Math.round(value * 100) / 100)

function calculate(totalLength: number, panelWidth: number, postWidth: number, endExtra: number, pricePanel: number, pricePost: number) {
  // A straight run starts and ends with a post, so n panels take n x panel + (n + 1) x post
  const runMm = Math.round(totalLength * 1000)
  const panels = Math.max(1, Math.ceil((runMm - postWidth - endExtra) / (panelWidth + postWidth)))
  const posts = panels + 1
  const costPanels = panels * pricePanel
  const costPosts = posts * pricePost
  const totalCost = costPanels + costPosts
  // What the full panels leave over, and the width of the last panel once one more post has gone in
  const overMm = Math.round(runMm - ((panels - 1) * (panelWidth + postWidth) + postWidth + endExtra))
  const lastPanelMm = overMm - postWidth

  return { panels, posts, costPanels, costPosts, totalCost, overMm, lastPanelMm }
}

const inputClass = 'w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring'
const toNumber = (v: string) => Math.max(0, parseFloat(v.replace(/[£,\s]/g, '')) || 0)

export default function FencingCalculator() {
  const [length, setLength] = useState('15')
  const [panelW, setPanelW] = useState('1830')
  const [postType, setPostType] = useState<PostType>('timber100')
  const [panelHeight, setPanelHeight] = useState('1.8')
  const [gravel, setGravel] = useState('0')
  // Checkatrade average prices. Merchant prices including VAT were close to them in December 2026.
  const [priceP, setPriceP] = useState('45')
  const [pricePost, setPricePost] = useState('25.50')

  const l = toNumber(length)
  const fenceHeight = Number(panelHeight) + Number(gravel)
  const priced = toNumber(priceP) > 0 && toNumber(pricePost) > 0
  const panel = toNumber(panelW)
  // Two slots hide 50 mm of the panel, so a narrower piece between concrete posts would hardly show
  const minCut = postType === 'concrete' ? 100 : 50
  const problem = !(l > 0 && l <= 1000) ? 'Enter the fence length in metres, up to 1,000 m.'
    : !(panel >= 500 && panel <= 3000) ? 'Enter a panel width between 500 and 3,000 mm. A 6 ft panel is 1,830 mm.' : ''
  const result = useMemo(() => (problem ? null : calculate(l, panel, POSTS[postType].mm, POSTS[postType].extra, toNumber(priceP), toNumber(pricePost))), [problem, l, panel, postType, priceP, pricePost])

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-4">
        <div><label className="block text-sm font-medium mb-2">Total Length (m)</label><input type="text" inputMode="decimal" value={length} onChange={(e) => setLength(e.target.value)} className={inputClass} aria-label="Total Length (m)" /></div>
        <div><label className="block text-sm font-medium mb-2">Panel Width (mm)</label><input type="text" inputMode="decimal" value={panelW} onChange={(e) => setPanelW(e.target.value)} className={inputClass} aria-label="Panel Width (mm)" /></div>
        <div className="col-span-2 sm:col-span-2"><label className="block text-sm font-medium mb-2">Post Type</label><select value={postType} onChange={(e) => setPostType(e.target.value as PostType)} className={inputClass} aria-label="Post Type">{(Object.entries(POSTS) as [PostType, typeof POSTS[PostType]][]).map(([k, v]) => <option key={k} value={k}>{v.name}</option>)}</select></div>
        <div><label className="block text-sm font-medium mb-2">Panel Height</label><select value={panelHeight} onChange={(e) => setPanelHeight(e.target.value)} className={inputClass} aria-label="Panel Height">{Object.entries(PANEL_HEIGHTS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></div>
        <div><label className="block text-sm font-medium mb-2">Gravel Boards</label><select value={gravel} onChange={(e) => setGravel(e.target.value)} className={inputClass} aria-label="Gravel Boards">{['0', '0.15', '0.3'].map((k) => <option key={k} value={k}>{GRAVEL_BOARDS[k]}</option>)}</select></div>
        <div><label className="block text-sm font-medium mb-2">Price/Panel (£)</label><input type="text" inputMode="decimal" value={priceP} onChange={(e) => setPriceP(e.target.value)} className={inputClass} aria-label="Price/Panel (£)" /></div>
        <div><label className="block text-sm font-medium mb-2">Price/Post (£)</label><input type="text" inputMode="decimal" value={pricePost} onChange={(e) => setPricePost(e.target.value)} className={inputClass} aria-label="Price/Post (£)" /></div>
      </div>

      {problem && <p className="text-sm text-destructive" role="alert">{problem}</p>}

      {result && (
        <div className="space-y-4 animate-fade-in-up">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="rounded-xl bg-primary/10 p-4 text-center"><p className="text-xs text-muted-foreground">Panels</p><p className="text-xl font-bold text-primary">{result.panels}</p></div>
            <div className="rounded-xl bg-muted/50 p-4 text-center"><p className="text-xs text-muted-foreground">Posts</p><p className="text-lg font-bold">{result.posts}</p></div>
            <div className="rounded-xl bg-muted/50 p-4 text-center"><p className="text-xs text-muted-foreground">Material Cost</p><p className="text-lg font-bold">{priced ? formatCurrency(result.totalCost) : 'Enter both prices'}</p></div>
            <div className="rounded-xl bg-muted/50 p-4 text-center"><p className="text-xs text-muted-foreground">Length</p><p className="text-lg font-bold">{l} m</p></div>
          </div>
          <div className="rounded-xl border border-border p-4 text-sm text-muted-foreground">
            <p>Panels: {result.panels} x {formatCurrency(toNumber(priceP))} = {formatCurrency(result.costPanels)}</p>
            <p>Posts: {result.posts} x {formatCurrency(toNumber(pricePost))} = {formatCurrency(result.costPosts)}</p>
            <p>Post length: at least {metres(fenceHeight + IN_GROUND_M)} m, for {metres(fenceHeight)} m of fence and 0.6 m in the ground. Check that your prices are for this height and length.</p>
            {gravel !== '0' && <p>Gravel boards: {result.panels}, one under each panel (not in the cost)</p>}
            <p>Postcrete: {result.posts * 2} to {result.posts * 3} bags of 20 kg, at 2 to 3 a post (not in the cost)</p>
            {(result.panels > 1 || result.lastPanelMm >= minCut) && result.lastPanelMm < panel - 5 && <p className="text-xs mt-2">{result.lastPanelMm >= minCut
              ? `The ${result.panels > 1 ? 'last ' : ''}panel has to be cut to about ${result.lastPanelMm.toLocaleString('en-GB')} mm wide.`
              : `${result.panels - 1} full panels leave only ${result.overMm} mm over, too little for another post and panel. If a batten or a wider post can close that gap, buy one panel and one post fewer.`}</p>}
            <p className="text-xs mt-2">For a garden with corners, work out each side on its own, add them up and take off one post for each corner, because two sides share it. Slotted concrete posts for corners are a separate type.</p>
            <p className="text-xs mt-2">For a straight run with no gates. Material cost covers panels and posts only: postcrete, gravel boards and post caps are extra.</p>
            {fenceHeight > 1.001 && <p className="text-xs mt-2">{fenceHeight > 2.001 ? `At ${metres(fenceHeight)} m this fence is over 2 m, so a new one needs planning permission. ` : ''}Next to a road used by vehicles the limit without permission is 1 m.</p>}
            <p className="text-xs mt-2">Check for buried cables and pipes before you dig. The free LSBUD search covers the main networks, but not the cables and pipes on your own land.</p>
          </div>
        </div>
      )}
    </div>
  )
}
