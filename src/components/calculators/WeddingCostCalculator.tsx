import { useState } from 'react'
import { formatCurrency } from '@/utils'

// Starting figures only: every line is meant to be overwritten with your own quotes. They are Bridebook's 2026 averages
// (bridebook.com/uk/article/how-much-does-a-wedding-cost-the-uk-average and /the-ultimate-wedding-budget-breakdown,
// both updated 17 December 2026), except drinks, which is an example, and the legal fees.
const ITEMS = [
  { id: 'venue', label: 'Venue Hire', avg: 6040 },
  { id: 'catering', label: 'Catering (per head)', avg: 85, perGuest: true }, // £7,408 for 80 to 90 guests
  { id: 'drinks', label: 'Drinks (per head)', avg: 30, perGuest: true }, // example, no published average found
  { id: 'photo', label: 'Photographer', avg: 1484 },
  { id: 'video', label: 'Videographer', avg: 1514 },
  { id: 'flowers', label: 'Flowers', avg: 1187 },
  { id: 'cake', label: 'Cake', avg: 360 },
  { id: 'dress', label: 'Wedding Dress', avg: 1532 },
  { id: 'suits', label: 'Suits / Groom', avg: 859 },
  { id: 'rings', label: 'Wedding rings', avg: 1057 },
  { id: 'music', label: 'Band / DJ', avg: 1061 },
  { id: 'stationery', label: 'Invitations / Stationery', avg: 378 },
  { id: 'transport', label: 'Transport', avg: 593 },
  { id: 'hair', label: 'Hair & Makeup', avg: 811 }, // £417 hair + £394 make-up
  { id: 'favours', label: 'Favours', avg: 144 },
  { id: 'decor', label: 'Decorations', avg: 1404 },
  { id: 'legal', label: 'Notice & ceremony fees', avg: 168 }, // register office minimum, England and Wales, from 6 April 2026: 2 x £46.50 notice + £62 + £12.50
  { id: 'honeymoon', label: 'Honeymoon', avg: 5833 },
]

// Bridebook's published UK average leaves out the honeymoon and engagement ring
const EXCLUDED_FROM_AVERAGES = ['honeymoon']

const DEFAULT_GUESTS = 80
const MIN_GUESTS = 1
const MAX_GUESTS = 500

export default function WeddingCostCalculator() {
  const [guests, setGuests] = useState(String(DEFAULT_GUESTS))
  const [costs, setCosts] = useState<Record<string, string>>(() => {
    const init: Record<string, string> = {}
    ITEMS.forEach(i => { init[i.id] = String(i.avg) })
    return init
  })

  const parsed = parseInt(guests, 10)
  const g = Number.isFinite(parsed) ? Math.min(MAX_GUESTS, Math.max(MIN_GUESTS, parsed)) : DEFAULT_GUESTS
  const guestsAdjusted = parsed !== g

  const lineCost = (item: typeof ITEMS[number]) => {
    const cost = Math.max(0, parseFloat((costs[item.id] ?? '').replace(/[£,\s]/g, '')) || 0)
    return 'perGuest' in item && item.perGuest ? cost * g : cost
  }
  const total = ITEMS.reduce((sum, item) => sum + lineCost(item), 0)
  const excluded = ITEMS.filter(i => EXCLUDED_FROM_AVERAGES.includes(i.id)).reduce((sum, item) => sum + lineCost(item), 0)
  const dayTotal = total - excluded
  const perGuest = total / g

  return (
    <div className="space-y-6">
      <div>
        <label htmlFor="wedding-guests" className="block text-sm font-medium mb-2">Number of guests</label>
        <input id="wedding-guests" type="number" inputMode="numeric" min={MIN_GUESTS} max={MAX_GUESTS} step={1} value={guests} onChange={(e) => setGuests(e.target.value)} className="w-48 rounded-xl border border-input bg-background px-4 py-3 text-lg font-medium focus:outline-none focus:ring-2 focus:ring-ring" />
        {guestsAdjusted && <p className="text-xs text-muted-foreground mt-1">Using {g} guests (the calculator takes {MIN_GUESTS} to {MAX_GUESTS}).</p>}
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-2">
        {ITEMS.map(item => (
          <div key={item.id} className="flex items-center gap-2">
            <label htmlFor={`wedding-${item.id}`} className="text-xs text-muted-foreground w-28 shrink-0">{item.label}{'perGuest' in item && item.perGuest ? '/pp' : ''}</label>
            <div className="relative flex-1"><span className="absolute left-2 top-1/2 -translate-y-1/2 text-muted-foreground text-xs">£</span><input id={`wedding-${item.id}`} type="text" inputMode="decimal" value={costs[item.id] ?? ''} onChange={(e) => setCosts(prev => ({ ...prev, [item.id]: e.target.value }))} className="w-full rounded-lg border border-input bg-background pl-6 pr-2 py-1.5 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-ring" /></div>
          </div>
        ))}
      </div>
      <div className="rounded-2xl bg-primary/10 p-6 text-center animate-fade-in-up" aria-live="polite">
        <p className="text-sm text-muted-foreground">Total wedding cost</p>
        <p className="text-3xl font-bold text-primary mt-1">{formatCurrency(total)}</p>
        <p className="text-sm text-muted-foreground mt-1">{formatCurrency(perGuest)} per guest &middot; {g} guests</p>
        <p className="text-sm text-muted-foreground mt-1">Without the honeymoon: {formatCurrency(dayTotal)} ({formatCurrency(dayTotal / g)} per guest)</p>
      </div>
      <p className="text-xs text-muted-foreground">Catering and drinks are multiplied by the number of guests; every other line is a flat amount. The starting figures are Bridebook's 2026 averages for each supplier, except drinks, which is only an example. Together they come to more than an average wedding, because few couples pay for every line. Set the ones you do not need to 0 and replace the rest with your own quotes. Notice and ceremony fees start at the £167.50 register office minimum for England and Wales (£155 in Scotland, due to rise to £219.50 on 1 April 2027); a registrar at a hotel or other approved venue costs several hundred pounds more, so check your council's price list. Bridebook's UK average of £20,604 leaves out the honeymoon and engagement ring, so compare it with the second figure and do not add an engagement ring to the rings line.</p>
    </div>
  )
}
