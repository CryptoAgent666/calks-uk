import { useState, useMemo } from 'react'
import { formatCurrency } from '@/utils'

type PetType = 'dog' | 'cat'
type CoverLevel = 'accident' | 'time_limited' | 'max_benefit' | 'lifetime'

// Middle quote a month (51st percentile) at MoneySuperMarket, September to November 2026, one pet per quote:
// moneysupermarket.com/pet-insurance/how-much-pet-insurance. Update both tables together.
const QUOTES: Record<PetType, Record<CoverLevel, number>> = {
  dog: { accident: 3.75, time_limited: 13.15, max_benefit: 14.92, lifetime: 11.9 },
  cat: { accident: 3.49, time_limited: 6.79, max_benefit: 7.88, lifetime: 6.75 },
}
const BY_AGE: Record<PetType, { under1: number; three: number; over7: number }> = {
  dog: { under1: 9.28, three: 8.69, over7: 18.7 },
  cat: { under1: 5.6, three: 4.49, over7: 10.34 },
}

const COVER_INFO: Record<CoverLevel, { name: string; description: string }> = {
  accident: { name: 'Accident Only', description: 'Pays for injuries, not illness.' },
  time_limited: { name: 'Time-Limited', description: 'Pays for each condition for 12 months or up to the limit, whichever comes first.' },
  max_benefit: { name: 'Maximum Benefit', description: 'Pays for each condition up to the limit, with no time limit.' },
  lifetime: { name: 'Lifetime', description: 'The limit starts again each year you renew, so long illnesses stay covered.' },
}

const money = (text: string) => Math.max(0, parseFloat(text.replace(/[£,\s]/g, '')) || 0)

// The fixed excess comes off the bill first, then the co-payment is a share of what is left, then the limit applies.
function claim(bill: number, excess: number, coPay: number, limit: number) {
  const insurerPays = Math.min(limit, Math.max(0, bill - excess) * (1 - coPay / 100))
  return { insurerPays, youPay: bill - insurerPays, coveredUpTo: limit / (1 - coPay / 100) + excess }
}

export default function PetInsuranceCalculator() {
  const [pet, setPet] = useState<PetType>('dog')
  const [cover, setCover] = useState<CoverLevel>('lifetime')
  const [quote, setQuote] = useState('')
  const [excess, setExcess] = useState('99')
  const [coPay, setCoPay] = useState('0')
  const [limit, setLimit] = useState('5000')
  const [bill, setBill] = useState('4000')

  const average = QUOTES[pet][cover]
  const ownQuote = quote.trim() !== ''
  const monthly = ownQuote ? money(quote) : average
  const annual = monthly * 12
  const b = money(bill)
  const noLimit = limit.trim() === ''
  const result = useMemo(() => claim(b, money(excess), Number(coPay), noLimit ? Infinity : money(limit)), [b, excess, coPay, limit, noLimit])
  const withCover = annual + result.youPay
  const age = BY_AGE[pet]
  const field = 'w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring'
  const pound = 'w-full rounded-xl border border-input bg-background px-8 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring'
  const sign = <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">£</span>

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div><label className="block text-sm font-medium mb-2">Pet Type</label><select value={pet} onChange={(e) => setPet(e.target.value as PetType)} className={field} aria-label="Pet Type"><option value="dog">Dog</option><option value="cat">Cat</option></select></div>
        <div><label className="block text-sm font-medium mb-2">Cover Level</label><select value={cover} onChange={(e) => setCover(e.target.value as CoverLevel)} className={field} aria-label="Cover Level">{Object.entries(COVER_INFO).map(([k, v]) => <option key={k} value={k}>{v.name}</option>)}</select></div>
        <div><label className="block text-sm font-medium mb-2">Your Quote a Month (optional)</label><div className="relative">{sign}<input type="text" inputMode="decimal" value={quote} onChange={(e) => setQuote(e.target.value)} placeholder={average.toFixed(2)} className={pound} aria-label="Your Quote a Month (optional)" /></div><p className="text-xs text-muted-foreground mt-1">Blank uses the middle quote for this cover</p></div>
        <div><label className="block text-sm font-medium mb-2">Vet Fee Limit</label><div className="relative">{sign}<input type="text" inputMode="numeric" value={limit} onChange={(e) => setLimit(e.target.value)} className={pound} aria-label="Vet Fee Limit" /></div><p className="text-xs text-muted-foreground mt-1">For the year or the condition, as your policy says. Blank means no limit</p></div>
        <div><label className="block text-sm font-medium mb-2">Fixed Excess</label><div className="relative">{sign}<input type="text" inputMode="numeric" value={excess} onChange={(e) => setExcess(e.target.value)} className={pound} aria-label="Fixed Excess" /></div></div>
        <div><label className="block text-sm font-medium mb-2">Co-payment</label><select value={coPay} onChange={(e) => setCoPay(e.target.value)} className={field} aria-label="Co-payment"><option value="0">None</option><option value="10">10%</option><option value="15">15%</option><option value="20">20%</option><option value="25">25%</option><option value="30">30%</option></select><p className="text-xs text-muted-foreground mt-1">Your share of the bill after the excess, common for older pets</p></div>
        <div><label className="block text-sm font-medium mb-2">Vet Bill to Test</label><div className="relative">{sign}<input type="text" inputMode="numeric" value={bill} onChange={(e) => setBill(e.target.value)} className={pound} aria-label="Vet Bill to Test" /></div></div>
      </div>

      <div className="space-y-4 animate-fade-in-up">
        <div className="rounded-2xl bg-primary/10 p-6 text-center">
          <p className="text-sm text-muted-foreground">{ownQuote ? 'Your quote' : `Middle quote for a ${pet}, ${COVER_INFO[cover].name.toLowerCase()} cover`}</p>
          <p className="text-3xl font-bold text-primary mt-1">{formatCurrency(monthly)} a month</p>
          <p className="text-sm text-muted-foreground mt-1">{formatCurrency(annual)} a year</p>
          {!ownQuote && <p className="text-xs text-muted-foreground mt-2">Half of the quotes were lower. They cover policies with any vet fee limit, so enter your own quote and its limit for a fair result.</p>}
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div className="min-w-0 rounded-xl bg-muted/50 p-4 text-center break-words"><p className="text-xs text-muted-foreground">Policy pays on a {formatCurrency(b)} bill</p><p className="text-lg font-bold break-words">{formatCurrency(result.insurerPays)}</p></div>
          <div className="min-w-0 rounded-xl bg-muted/50 p-4 text-center break-words"><p className="text-xs text-muted-foreground">You pay</p><p className="text-lg font-bold break-words">{formatCurrency(result.youPay)}</p></div>
        </div>
        <p className="text-sm">In a year with this one bill you would spend {formatCurrency(withCover)} with the policy, premiums included, and {formatCurrency(b)} without it. In a year with no claim the policy costs you {formatCurrency(annual)}.{noLimit ? '' : ` Above a bill of ${formatCurrency(result.coveredUpTo)} the limit is used up and the rest is yours.`}</p>
        <div className="rounded-xl border border-border p-4">
          <p className="font-medium text-sm">{COVER_INFO[cover].name}</p>
          <p className="text-sm text-muted-foreground mt-1">{COVER_INFO[cover].description}</p>
        </div>
        <p className="text-xs text-muted-foreground">Middle quotes: MoneySuperMarket, September to November 2026, for one pet. Across all cover levels its middle quote for a {pet} was {formatCurrency(age.under1)} a month under 1 year old, {formatCurrency(age.three)} at 3 to 4 and {formatCurrency(age.over7)} over 7. Breed and postcode change the price, and so does the limit: its average premium with a £10,000 limit was over three times the one with a £1,000 limit (April to June 2026). Owners paid £389 a year on average in ABI figures reported in May 2025. The excess, limit and bill are examples to overwrite. Assumes the bill is for something the policy covers; insurers can apply the limit and the excess in a different order.</p>
      </div>
    </div>
  )
}
