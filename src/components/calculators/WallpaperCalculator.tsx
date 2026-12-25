import { useState, useMemo } from 'react'
import { formatCurrency } from '@/utils'

const CUT_ALLOWANCE_CM = 10 // 5 cm at the top and bottom of each drop for trimming

const num = (s: string) => parseFloat(s.replace(/[£,\s]/g, '')) || 0

function calculate(wallRun: number, roomHeight: number, doorsWindows: number, rollLength: number, rollWidthCm: number, patternRepeatCm: number, halfDrop: boolean, spareRolls: number, pricePerRoll: number) {
  const wallArea = Math.max(0, wallRun * roomHeight - doorsWindows)
  const cutCm = roomHeight * 100 + CUT_ALLOWANCE_CM
  // The small tolerances stop float noise changing a whole count (2.1 / 0.7 is 3.0000000000000004, not 3).
  const wholeRepeatsCm = patternRepeatCm > 0 ? Math.ceil(cutCm / patternRepeatCm - 1e-9) * patternRepeatCm : cutCm
  // Half-drop: the next strip starts half a repeat further along the pattern. Never counted as less than a straight match.
  const halfDropCm = patternRepeatCm > 0 && halfDrop ? (Math.ceil(cutCm / patternRepeatCm - 0.5 - 1e-9) + 0.5) * patternRepeatCm : 0
  const usableDropCm = Math.max(wholeRepeatsCm, halfDropCm)
  const wholeDrops = Math.floor((rollLength * 100) / usableDropCm + 1e-9)
  // A new patterned roll can start anywhere in the repeat, so up to one repeat goes on matching it to the roll before. The last drop needs only its own cut length.
  const matchedDrops = Math.max(1, Math.floor((rollLength * 100 - patternRepeatCm - cutCm) / usableDropCm + 1e-9) + 1)
  const dropsPerRoll = patternRepeatCm > 0 ? Math.min(wholeDrops, matchedDrops) : wholeDrops
  const totalDrops = Math.ceil(wallRun / (rollWidthCm / 100) - 1e-9)
  // A cut longer than the roll gives 0 drops per roll: no roll count, not a division by zero.
  const rollsNeeded = dropsPerRoll > 0 ? Math.ceil(totalDrops / dropsPerRoll - 1e-9) : 0
  const rollsToBuy = rollsNeeded > 0 ? rollsNeeded + spareRolls : 0
  const cost = rollsToBuy * pricePerRoll

  return { wallArea, totalDrops, usableDropCm, dropsPerRoll, rollsNeeded, rollsToBuy, cost }
}

export default function WallpaperCalculator() {
  const [oneWall, setOneWall] = useState(false)
  const [length, setLength] = useState('5')
  const [width, setWidth] = useState('4')
  const [height, setHeight] = useState('2.4')
  const [dw, setDw] = useState('3.6')
  const [rollLen, setRollLen] = useState('10.05')
  const [rollW, setRollW] = useState('53')
  const [pattern, setPattern] = useState('0')
  const [match, setMatch] = useState<'straight' | 'half'>('straight')
  const [spares, setSpares] = useState('1')
  const [price, setPrice] = useState('25')

  const l = num(length)
  const w = num(width)
  const h = num(height)
  const rl = num(rollLen)
  // No roll is under 3 cm wide and no repeat worth counting is under 1 cm, so those entries are read as metres.
  const rwRaw = num(rollW)
  const rw = rwRaw > 0 && rwRaw < 3 ? Math.round(rwRaw * 10000) / 100 : rwRaw
  const patternRaw = Math.max(0, num(pattern))
  const patternCm = patternRaw > 0 && patternRaw < 1 ? Math.round(patternRaw * 10000) / 100 : patternRaw
  const run = oneWall ? l : 2 * (l + w)
  const doors = oneWall ? 0 : Math.max(0, num(dw))
  const spareCount = Math.max(0, Math.floor(num(spares)))
  const pricePerRoll = Math.max(0, num(price))
  const half = match === 'half'

  const result = useMemo(() => calculate(run, h, doors, rl, rw, patternCm, half, spareCount, pricePerRoll), [run, h, doors, rl, rw, patternCm, half, spareCount, pricePerRoll])

  let message = ''
  if (l <= 0 || h <= 0 || (!oneWall && w <= 0)) message = `Enter the ${oneWall ? 'wall width and height' : 'room length, room width and wall height'} in metres, all above zero.`
  else if (h > 12 || l > 60 || (!oneWall && w > 60)) message = 'Sizes are in metres: enter 2.4 for 2.4 m, not 240.'
  else if (rl <= 0 || rw <= 0) message = 'Enter the roll length in metres and the roll width in centimetres, from the label.'
  else if (rw > 300) message = 'Roll width is in centimetres: enter 53 for 530 mm.'
  else if (rl > 100) message = 'Roll length is in metres: enter 10.05 for 10.05 m, not 1005.'
  else if (patternCm > 300) message = 'Pattern repeat is in centimetres: enter 64 for 640 mm.'
  else if (result.dropsPerRoll < 1) message = `Each drop would be cut at ${(result.usableDropCm / 100).toFixed(2)} m, which is longer than the roll. Check the wall height, the roll length and that the pattern repeat is in centimetres.`

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <div className="col-span-2 sm:col-span-4"><label className="block text-sm font-medium mb-2">What are you papering?</label><select value={oneWall ? 'wall' : 'room'} onChange={(e) => setOneWall(e.target.value === 'wall')} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring" aria-label="What are you papering?"><option value="room">A whole room</option><option value="wall">One wall</option></select></div>
        <div><label className="block text-sm font-medium mb-2">{oneWall ? 'Wall Width (m)' : 'Room Length (m)'}</label><input type="number" min="0" step="0.1" value={length} onChange={(e) => setLength(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring" aria-label={oneWall ? 'Wall Width (m)' : 'Room Length (m)'} /></div>
        {!oneWall && <div><label className="block text-sm font-medium mb-2">Room Width (m)</label><input type="number" min="0" step="0.1" value={width} onChange={(e) => setWidth(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring" aria-label="Room Width (m)" /></div>}
        <div><label className="block text-sm font-medium mb-2">Wall Height (m)</label><input type="number" min="0" step="0.1" value={height} onChange={(e) => setHeight(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring" aria-label="Wall Height (m)" /></div>
        {!oneWall && <div><label className="block text-sm font-medium mb-2">Doors/Windows (m²)</label><input type="number" min="0" step="0.1" value={dw} onChange={(e) => setDw(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring" aria-label="Doors/Windows (m²)" /><p className="text-xs text-muted-foreground mt-1">Changes wall area only</p></div>}
        <div><label className="block text-sm font-medium mb-2">Roll Length (m)</label><input type="number" min="0" step="0.01" value={rollLen} onChange={(e) => setRollLen(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring" aria-label="Roll Length (m)" /></div>
        <div><label className="block text-sm font-medium mb-2">Roll Width (cm)</label><input type="number" min="0" step="0.1" value={rollW} onChange={(e) => setRollW(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring" aria-label="Roll Width (cm)" />{rw !== rwRaw && <p className="text-xs text-muted-foreground mt-1">Read as {rw} cm</p>}</div>
        <div><label className="block text-sm font-medium mb-2">Pattern Repeat (cm)</label><input type="number" min="0" step="0.1" value={pattern} onChange={(e) => setPattern(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring" aria-label="Pattern Repeat (cm)" /><p className="text-xs text-muted-foreground mt-1">{patternCm !== patternRaw ? `Read as ${patternCm} cm` : patternCm > 0 && patternCm < 5 ? 'In centimetres: enter 64 for 64 cm' : '0 = no pattern'}</p></div>
        <div><label className="block text-sm font-medium mb-2">Pattern Match</label><select value={match} onChange={(e) => setMatch(e.target.value as 'straight' | 'half')} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring" aria-label="Pattern Match"><option value="straight">Straight</option><option value="half">Half-drop</option></select></div>
        <div><label className="block text-sm font-medium mb-2">Spare Rolls</label><input type="number" min="0" step="1" value={spares} onChange={(e) => setSpares(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring" aria-label="Spare Rolls" /></div>
        <div><label className="block text-sm font-medium mb-2">Price per Roll (£)</label><input type="number" min="0" step="0.01" value={price} onChange={(e) => setPrice(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring" aria-label="Price per Roll (£)" /></div>
      </div>

      {message && <p className="text-sm text-destructive" role="alert">{message}</p>}

      {!message && (
        <div className="space-y-3 animate-fade-in-up">
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            <div className="rounded-xl bg-primary/10 p-4 text-center"><p className="text-xs text-muted-foreground">Rolls Needed</p><p className="text-xl font-bold text-primary">{result.rollsNeeded}</p></div>
            <div className="rounded-xl bg-muted/50 p-4 text-center"><p className="text-xs text-muted-foreground">Rolls with Spares</p><p className="text-lg font-bold">{result.rollsToBuy}</p></div>
            <div className="rounded-xl bg-muted/50 p-4 text-center"><p className="text-xs text-muted-foreground">Est. Cost</p><p className="text-lg font-bold">{formatCurrency(result.cost)}</p></div>
            <div className="rounded-xl bg-muted/50 p-4 text-center"><p className="text-xs text-muted-foreground">Total Drops</p><p className="text-lg font-bold">{result.totalDrops}</p></div>
            <div className="rounded-xl bg-muted/50 p-4 text-center"><p className="text-xs text-muted-foreground">Wall Area</p><p className="text-lg font-bold">{result.wallArea.toFixed(1)} m²</p></div>
            <div className="rounded-xl bg-muted/50 p-4 text-center"><p className="text-xs text-muted-foreground">{oneWall ? 'Wall Width' : 'Room Perimeter'}</p><p className="text-lg font-bold">{run.toFixed(1)} m</p></div>
          </div>
          <p className="text-xs text-muted-foreground">Each drop uses {(result.usableDropCm / 100).toFixed(2)} m: wall height plus 10 cm for trimming{patternCm > 0 ? (half ? ', rounded up so a half-drop pattern lines up' : ', rounded up to whole pattern repeats') : ''}, so {result.dropsPerRoll} per roll{patternCm > 0 ? ' once each roll is matched to the one before' : ''}.{patternCm >= 100 && result.dropsPerRoll > 2 ? " Farrow & Ball counts only 2 drops per roll for its largest repeats, so check the maker's figure before you order." : ''}{oneWall ? '' : ' Doors and windows are not taken off the roll count, because you still need paper above and below them.'}</p>
        </div>
      )}

      <p className="rounded-xl border border-border p-4 text-sm text-muted-foreground">Stripping first? In a home built or refurbished before 2000, never sand or scrape a textured coating such as Artex under the paper: it may contain asbestos. Turn the power off before you strip or paper around sockets and switches.</p>
    </div>
  )
}
