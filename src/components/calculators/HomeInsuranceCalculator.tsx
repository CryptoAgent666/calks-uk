import { useState } from 'react'
import { formatCurrency } from '@/utils'

type Cover = 'combined' | 'buildings' | 'contents'
type Home = 'detached' | 'semi' | 'terrace' | 'flat' | 'bungalow' | 'maisonette'

// Average premium paid across the UK, July to September 2026, including Insurance Premium Tax:
// ABI property insurance premium tracker.
const UK_AVERAGE: Record<Cover, number> = { combined: 389, buildings: 310, contents: 118 }

// Middle (median) prices paid by Confused.com customers, as published on its home, buildings and
// contents insurance pages. Combined: September to November 2026. Buildings by bedrooms: April to
// June 2026. Contents by property type: July to September 2026. Nothing here is scaled or estimated:
// a home the site does not publish a figure for shows none.
const PERIOD: Record<Cover, string> = { combined: 'September to November 2026', buildings: 'April to June 2026', contents: 'July to September 2026' }
const ALL_HOMES: Record<Cover, number> = { combined: 165, buildings: 159, contents: 47 }
const BY_BEDROOMS: Record<Cover, Record<string, number>> = {
  combined: { '2': 126, '3': 144, '4': 211, '5': 319 },
  buildings: { '2': 128, '3': 146, '4': 197, '5': 289 },
  contents: {},
}
const BY_HOME: Record<Cover, Partial<Record<Home, number>>> = {
  combined: { detached: 204, semi: 147, terrace: 141, flat: 174, bungalow: 179, maisonette: 190 },
  buildings: {},
  contents: { detached: 59, semi: 49, terrace: 48, flat: 45, bungalow: 46, maisonette: 48 },
}
const HOME_LABEL: Record<Home, string> = {
  detached: 'Detached house', semi: 'Semi-detached house', terrace: 'Terraced house', flat: 'Flat', bungalow: 'Detached bungalow', maisonette: 'Maisonette',
}
const COVER_LABEL: Record<Cover, string> = { combined: 'buildings and contents', buildings: 'buildings only', contents: 'contents only' }

/** NaN for a blank box, so that blank and a typed 0 stay different. */
const money = (v: string) => {
  const n = parseFloat(v.replace(/[£,\s]/g, ''))
  return Number.isFinite(n) ? Math.max(0, n) : NaN
}

/** What a claim pays where the insurer scales it down for underinsurance, before and after the excess. */
function claimPayout(sum: number, full: number, claim: number, excess: number) {
  const share = Math.min(1, sum / full)
  const scaled = Math.min(claim * share, sum)
  const paid = Math.max(0, scaled - excess)
  return { share, paid, short: Math.max(0, claim - paid) }
}

const selectClass = 'w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring'
const moneyClass = 'w-full rounded-xl border border-input bg-background px-8 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring'

function Money({ id, label, value, onChange, placeholder }: { id: string; label: string; value: string; onChange: (v: string) => void; placeholder?: string }) {
  return (
    <div>
      <label htmlFor={id} className="block text-sm font-medium mb-2">{label}</label>
      <div className="relative"><span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">£</span><input id={id} type="text" inputMode="decimal" value={value} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} className={moneyClass} /></div>
    </div>
  )
}

export default function HomeInsuranceCalculator() {
  const [cover, setCover] = useState<Cover>('combined')
  const [home, setHome] = useState<Home>('semi')
  const [beds, setBeds] = useState('3')
  const [quote, setQuote] = useState('')
  const [sum, setSum] = useState('200000')
  const [full, setFull] = useState('250000')
  const [claim, setClaim] = useState('20000')
  const [excess, setExcess] = useState('250')

  const average = UK_AVERAGE[cover]
  const rows = [
    { label: 'All homes', price: ALL_HOMES[cover] as number | undefined },
    ...(cover === 'buildings' ? [] : [{ label: HOME_LABEL[home], price: BY_HOME[cover][home] }]),
    ...(cover === 'contents' ? [] : [{ label: `${beds} bedrooms`, price: BY_BEDROOMS[cover][beds] }]),
  ]
  const q = money(quote)
  const against = (other: number) => {
    const d = q - other
    return Math.abs(d) < 0.5 ? 'the same as' : `${formatCurrency(Math.abs(d))} ${d > 0 ? 'above' : 'below'}`
  }

  const s = money(sum), f = money(full), c = money(claim)
  const x = Number.isNaN(money(excess)) ? 0 : money(excess)
  const ready = s >= 0 && f > 0 && c >= 0
  const pay = ready ? claimPayout(s, f, c, x) : null

  return (
    <div className="space-y-8">
      <div className="space-y-4">
        <p className="text-sm font-semibold">What home insurance costs</p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div><label htmlFor="hi-cover" className="block text-sm font-medium mb-2">Cover</label><select id="hi-cover" value={cover} onChange={(e) => setCover(e.target.value as Cover)} className={selectClass}><option value="combined">Buildings and contents</option><option value="buildings">Buildings only</option><option value="contents">Contents only</option></select></div>
          {cover !== 'buildings' && <div><label htmlFor="hi-home" className="block text-sm font-medium mb-2">Property Type</label><select id="hi-home" value={home} onChange={(e) => setHome(e.target.value as Home)} className={selectClass}>{(Object.keys(HOME_LABEL) as Home[]).map((h) => <option key={h} value={h}>{HOME_LABEL[h]}</option>)}</select></div>}
          {cover !== 'contents' && <div><label htmlFor="hi-beds" className="block text-sm font-medium mb-2">Bedrooms</label><select id="hi-beds" value={beds} onChange={(e) => setBeds(e.target.value)} className={selectClass}>{['2', '3', '4', '5'].map((n) => <option key={n} value={n}>{n}</option>)}</select></div>}
          <Money id="hi-quote" label="Your quote or renewal, a year (optional)" value={quote} onChange={setQuote} placeholder="e.g. 240" />
        </div>
        {home === 'flat' && cover === 'combined' && (
          <p className="text-sm text-muted-foreground">Leasehold flat? Your landlord usually insures the building and charges you through the service charge. If so, choose Contents only.</p>
        )}

        <div className="rounded-2xl bg-primary/10 p-6 text-center animate-fade-in-up">
          <p className="text-sm text-muted-foreground">Average UK premium, {COVER_LABEL[cover]}</p>
          <p className="text-3xl font-bold text-primary mt-1">{formatCurrency(average)} a year</p>
          <p className="text-sm text-muted-foreground mt-1">{formatCurrency(average / 12)} a month. Average paid in July to September 2026 (ABI)</p>
        </div>
        <table className="w-full text-sm">
          <caption className="text-left text-sm text-muted-foreground pb-2">Middle price paid by Confused.com customers, {PERIOD[cover]}</caption>
          <thead><tr className="border-b border-border"><th className="text-left py-2 font-medium text-muted-foreground">Home</th><th className="text-right py-2 font-medium text-muted-foreground">A year</th><th className="text-right py-2 font-medium text-muted-foreground">A month</th></tr></thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.label} className="border-b border-border/50"><td className="py-2">{r.label}</td><td className="text-right tabular-nums font-medium">{r.price ? formatCurrency(r.price) : 'not published'}</td><td className="text-right tabular-nums">{r.price ? `£${(r.price / 12).toFixed(2)}` : ''}</td></tr>
            ))}
          </tbody>
        </table>
        {q > 0 && (
          <div className="rounded-xl bg-muted/50 p-4 text-sm">
            <p className="font-medium">Your quote of {formatCurrency(q)} is {against(average)} the UK average.</p>
            {rows.filter((r) => r.price).map((r) => <p key={r.label} className="text-muted-foreground mt-1">It is {against(r.price!)} the Confused.com middle price of {formatCurrency(r.price!)} ({r.label.toLowerCase()}).</p>)}
          </div>
        )}
        <p className="text-xs text-muted-foreground">These are published prices, not a quote. The ABI figure covers all policies, renewals included. The Confused.com figures are for people who compared quotes, so they are lower. Your own price depends on postcode, flood and subsidence risk, the age of the home, past claims and the excess. The monthly figures are the yearly price divided by 12; paying monthly usually costs more.</p>
      </div>

      <div className="space-y-4">
        <p className="text-sm font-semibold">Would your cover pay in full?</p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Money id="hi-sum" label="Sum insured on your policy" value={sum} onChange={setSum} />
          <Money id="hi-full" label="Full cost to rebuild (or replace contents)" value={full} onChange={setFull} />
          <Money id="hi-claim" label="Claim" value={claim} onChange={setClaim} />
          <Money id="hi-excess" label="Excess" value={excess} onChange={setExcess} />
        </div>
        {pay ? (
          <div className="rounded-xl bg-muted/50 p-4 text-center">
            <p className="text-sm text-muted-foreground">{pay.share < 1 ? `You are insured for ${(Math.floor(pay.share * 1000 + 1e-6) / 10).toLocaleString('en-GB')}% of the full cost. Under an average clause the insurer could pay` : 'Your sum insured covers the full cost, so the insurer would pay'}</p>
            <p className="text-2xl font-bold mt-1">{formatCurrency(pay.paid)}</p>
            <p className="text-sm text-muted-foreground mt-1">You would pay {formatCurrency(pay.short)} of the {formatCurrency(c)} claim yourself</p>
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">Enter the sum insured, the full cost and a claim to see what would be paid.</p>
        )}
        <p className="text-xs text-muted-foreground">The figures above are examples, so type your own. The sum is the usual average clause: claim × sum insured ÷ full cost, less the excess. Insurers use it on any claim, not only a total loss. You can challenge it. The <a href="https://www.financial-ombudsman.org.uk/businesses/complaints-deal/insurance/home-buildings-insurance/underinsurance-home-insurance-complaints" target="_blank" rel="noopener noreferrer" className="text-primary underline">Financial Ombudsman Service</a> says it rarely agrees to its use. It usually expects full payment if your figure was a reasonable answer to the insurer's question, or if the premium would have been the same. If the premium would have been higher, it accepts a cut in line with the premium: pay £400 where £500 was right and you get 80%. The rebuild cost is not the sale price. Get yours free from the <a href="https://abi.bcis.co.uk/" target="_blank" rel="noopener noreferrer" className="text-primary underline">ABI and BCIS rebuild calculator</a>.</p>
      </div>
    </div>
  )
}
