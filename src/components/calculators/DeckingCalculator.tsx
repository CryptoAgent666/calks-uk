import { useState, useMemo } from 'react'
import { formatCurrency } from '@/utils'

// The Timber Decking and Cladding Association's Builder's Guide asks for 5 to 8 mm between boards
const GAP_MM = 5
// AVS Fencing, December 2026: £14.60 for a board 3.6 m long and 145 mm wide. Until the reader types a price it follows the board size.
const startPrice = (boardWidth: number, boardLength: number) => (14.6 * (boardLength / 3.6) * (boardWidth / 145)).toFixed(2)
const JOIST_CENTRES = ['300', '400', '500', '600']
// The same guide, C16 timber, domestic decks: longest joist span in metres, 150 x 50 mm then 100 x 50 mm. Its table starts at 400 mm.
const SPANS: Record<string, [string, string]> = { '300': ['2.97', '1.79'], '400': ['2.97', '1.79'], '500': ['2.76', '1.77'], '600': ['2.59', '1.71'] }

function calculate(length: number, width: number, boardWidth: number, boardLength: number, centres: number, wastePct: number, pricePerBoard: number) {
  const area = length * width
  const lengthMm = Math.round(length * 1000)
  const boardMm = Math.round(boardLength * 1000)
  // Boards run along the deck length in rows. A strip of up to 10 mm at the edge does not earn another row.
  const rows = Math.max(1, Math.ceil((Math.round(width * 1000) + GAP_MM - 10) / (boardWidth + GAP_MM)))
  // Each row takes whole boards and one short piece. As many short pieces as fit are cut from one board.
  const wholePerRow = Math.floor(lengthMm / boardMm)
  const shortMm = lengthMm - wholePerRow * boardMm
  const boardsLaid = rows * wholePerRow + (shortMm > 0 ? Math.ceil(rows / Math.floor(boardMm / shortMm)) : 0)
  const boardsNeeded = Math.ceil(boardsLaid * (1 + wastePct / 100) - 1e-9)
  // Joists cross the boards, so they are spaced along the deck length and cut to the deck width
  const joists = Math.ceil(lengthMm / centres) + 1
  const screwsNeeded = rows * joists * 2 // the same guide: two fixings every time a board crosses a joist
  const cost = boardsNeeded * pricePerBoard

  return { area, rows, boardsLaid, boardsNeeded, screwsNeeded, joists, cost, hasJoins: lengthMm > boardMm }
}

const inputClass = 'w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring'
const toNumber = (v: string) => Math.max(0, parseFloat(v.replace(/[£,\s]/g, '')) || 0)

export default function DeckingCalculator() {
  const [length, setLength] = useState('4')
  const [width, setWidth] = useState('3')
  const [bw, setBw] = useState('145')
  const [bl, setBl] = useState('3.6')
  const [centres, setCentres] = useState('400')
  const [waste, setWaste] = useState('10')
  const [typedPrice, setPrice] = useState<string | null>(null)

  const l = toNumber(length)
  const w = toNumber(width)
  const boardW = toNumber(bw)
  const boardL = toNumber(bl)
  const wastePct = toNumber(waste)
  const boardOk = boardW >= 50 && boardW <= 300 && boardL >= 0.5 && boardL <= 6
  const price = typedPrice ?? (boardOk ? startPrice(boardW, boardL) : '')
  const problem = !(l >= 0.1 && l <= 50 && w >= 0.1 && w <= 50) ? 'Enter the deck length and width in metres, up to 50 m each.'
    : !(boardW >= 50 && boardW <= 300) ? 'Enter a board width between 50 and 300 mm.'
    : !(boardL >= 0.5 && boardL <= 6) ? 'Enter a board length between 0.5 and 6 metres.'
    : wastePct > 50 ? 'Enter wastage between 0% and 50%.' : ''
  const result = useMemo(() => (problem ? null : calculate(l, w, boardW, boardL, Number(centres), wastePct, toNumber(price))), [problem, l, w, boardW, boardL, centres, wastePct, price])

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
        {([['Deck Length (m)', length, setLength], ['Deck Width (m)', width, setWidth], ['Board Width (mm)', bw, setBw], ['Board Length (m)', bl, setBl], ['Wastage (%)', waste, setWaste], ['Price per Board (£)', price, setPrice]] as [string, string, (v: string) => void][]).map(([label, value, set]) => (
          <div key={label}><label className="block text-sm font-medium mb-2">{label}</label><input type="text" inputMode="decimal" value={value} onChange={(e) => set(e.target.value)} className={inputClass} aria-label={label} /></div>
        ))}
        <div><label className="block text-sm font-medium mb-2">Joist Centres</label><select value={centres} onChange={(e) => setCentres(e.target.value)} className={inputClass} aria-label="Joist Centres">{JOIST_CENTRES.map((c) => <option key={c} value={c}>{c} mm{c === '400' ? ' (usual)' : ''}</option>)}</select></div>
      </div>

      {problem && <p className="text-sm text-destructive" role="alert">{problem}</p>}

      {result && (
        <div className="space-y-3 animate-fade-in-up">
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
          <div className="rounded-xl bg-primary/10 p-4 text-center"><p className="text-xs text-muted-foreground">Boards</p><p className="text-xl font-bold text-primary">{result.boardsNeeded.toLocaleString('en-GB')}</p></div>
          <div className="rounded-xl bg-muted/50 p-4 text-center"><p className="text-xs text-muted-foreground">Joists ({w} m long)</p><p className="text-lg font-bold">{result.joists}</p></div>
          <div className="rounded-xl bg-muted/50 p-4 text-center"><p className="text-xs text-muted-foreground">Screws</p><p className="text-lg font-bold">{result.screwsNeeded.toLocaleString('en-GB')}</p></div>
          <div className="rounded-xl bg-muted/50 p-4 text-center"><p className="text-xs text-muted-foreground">Area</p><p className="text-lg font-bold">{result.area.toFixed(1)} m²</p></div>
          <div className="rounded-xl bg-muted/50 p-4 text-center"><p className="text-xs text-muted-foreground">Board Cost</p><p className="text-lg font-bold">{toNumber(price) > 0 ? formatCurrency(result.cost) : 'Enter a price'}</p></div>
        </div>
        <p className="text-xs text-muted-foreground">Rows of boards along the deck length: {result.rows}, with 5 mm gaps. Boards before wastage: {result.boardsLaid.toLocaleString('en-GB')}, with short pieces cut from whole boards. Try other board lengths, because one that fits the deck wastes less. {result.hasJoins ? 'Where two boards meet end to end, fix an extra joist or batten under the join, and stagger the joins so that no more than one board in three is joined on the same joist. The extra timbers are not counted, and nor are the 2 extra screws at each join. ' : ''}Screws are 2 at every joist crossing. The cost covers boards only: joists, bearers, fixings and footings are extra. {typedPrice === null ? 'The starting price is £14.60 for a softwood board 3.6 m long and 145 mm wide (AVS Fencing, December 2026), scaled to your board size. Type the price you are quoted.' : `Check that your price is for a board ${boardL} m long.`}</p>
        <p className="text-xs text-muted-foreground">Set the bearers under the joists no more than {SPANS[centres][0]} m apart for 150 × 50 mm joists, or {SPANS[centres][1]} m for 100 × 50 mm. That is the limit for C16 timber at {centres === '300' ? '400 mm centres, the closest listed,' : 'these centres'} in the Timber Decking and Cladding Association&rsquo;s guide for garden decks. {Number(centres) > 400 ? 'Check the boards too: for raised decks the Association allows softwood boards 27 mm thick only 400 mm between joists, and 34 mm ones 500 mm, or 600 mm in the stronger C24 grade. ' : ''}Composite boards follow their maker&rsquo;s instructions.</p>
        <p className="text-xs text-muted-foreground">Brush end-grain preservative on every cut end of treated timber, and never burn the offcuts. Wear an FFP3 mask when sawing. Planning permission can be needed once a deck is more than 30 cm above the ground (50 cm in Scotland), and a deck more than 60 cm up needs guarding 1.1 m high.</p>
        </div>
      )}
    </div>
  )
}
