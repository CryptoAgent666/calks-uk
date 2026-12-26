import { useState, useMemo } from 'react'
import { formatCurrency } from '@/utils'

// High Value Council Tax Surcharge (HVCTS) — announced Budget 2025, from April
// 2028. An annual charge ON THE OWNER of a residential property in England worth
// £2m+ in 2026, ON TOP of normal Council Tax. Four bands
// (£2,500 / £3,500 / £5,000 / £7,500), CPI-uprated from 2029/30, set out in the
// HMRC note of 28 Oct 2026; legislation in Finance Bill 2026-27. Budget 2026 also
// confirmed deferral, discounts and exemptions, and a 100% premium on homes empty
// and unoccupied for 12 months or more (not modelled here).
// Values at the April 2026 valuation date, then VOA revaluation every 5 years (first 2033).
const SURCHARGE_BANDS = [
  { from: 2_000_000, to: 2_500_000, label: '£2m – £2.5m', charge: 2_500 },
  { from: 2_500_000, to: 3_500_000, label: '£2.5m – £3.5m', charge: 3_500 },
  { from: 3_500_000, to: 5_000_000, label: '£3.5m – £5m', charge: 5_000 },
  { from: 5_000_000, to: Infinity, label: '£5m or more', charge: 7_500 },
]

// Accepts 2750000, 2,750,000, £2.75m, 2.75 million or 2750k. Anything else is flagged, not guessed.
function parseAmount(text: string): { value: number; invalid: boolean } {
  const cleaned = text.trim().toLowerCase().replace(/[£,\s]/g, '')
  if (cleaned === '') return { value: 0, invalid: false }
  const match = cleaned.match(/^(\d*\.?\d+)(k|m|mn|million)?$/)
  if (!match) return { value: 0, invalid: true }
  const multiplier = match[2] === 'k' ? 1_000 : match[2] ? 1_000_000 : 1
  return { value: parseFloat(match[1]) * multiplier, invalid: false }
}

function surchargeFor(marketValue: number): number {
  if (marketValue < 2_000_000) return 0
  const band = SURCHARGE_BANDS.find(b => marketValue >= b.from && marketValue < b.to)
  return band ? band.charge : SURCHARGE_BANDS[SURCHARGE_BANDS.length - 1].charge
}

function calculate(marketValue: number, baseCouncilTax: number) {
  const surcharge = surchargeFor(marketValue)
  const inScope = marketValue >= 2_000_000
  const total = baseCouncilTax + surcharge
  return { surcharge, inScope, baseCouncilTax, total, monthly: total / 12 }
}

export default function HighCouncilTaxCalculator() {
  const [value, setValue] = useState('2750000')
  const [baseTax, setBaseTax] = useState('4000')
  const readValue = parseAmount(value)
  // A home value under £10,000 is almost always a missing "m" or "k", so ask instead of saying no surcharge.
  const parsedValue = readValue.value > 0 && readValue.value < 10_000 ? { value: 0, invalid: true } : readValue
  const parsedBase = parseAmount(baseTax)
  const v = parsedValue.value
  const b = parsedBase.value
  const result = useMemo(() => calculate(v, b), [v, b])

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div><label className="block text-sm font-medium mb-2">Value at April 2026</label><div className="relative"><span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">£</span><input type="text" inputMode="decimal" value={value} onChange={(e) => setValue(e.target.value)} className="w-full rounded-xl border border-input bg-background px-8 py-3 text-lg font-medium focus:outline-none focus:ring-2 focus:ring-ring" aria-label="Value at April 2026" /></div>{parsedValue.invalid && <p className="text-xs text-destructive mt-1">Enter an amount such as 2750000 or 2.75m.</p>}</div>
        <div><label className="block text-sm font-medium mb-2">Your Current Council Tax (£/yr)</label><div className="relative"><span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">£</span><input type="text" inputMode="decimal" value={baseTax} onChange={(e) => setBaseTax(e.target.value)} className="w-full rounded-xl border border-input bg-background px-8 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring" aria-label="Current Council Tax" /></div>{parsedBase.invalid && <p className="text-xs text-destructive mt-1">Enter an amount such as 4000. Counted as £0 until then.</p>}</div>
      </div>

      <div className="rounded-xl bg-orange-100 dark:bg-orange-950 p-3 text-sm text-orange-800 dark:text-orange-300"><strong>High Value Council Tax Surcharge</strong>: an annual charge on the owner of an England home worth £2m or more in 2026, on top of normal Council Tax, from <strong>April 2028</strong>. For a flat held on a lease first granted for more than 21 years, the leaseholder pays. Charges run from £2,500 (£2m or more) to £7,500 (£5m or more) and rise with CPI from 2029/30.</div>

      {v > 0 && (
        <div className="space-y-4 animate-fade-in-up">
          <div className="rounded-2xl bg-primary/10 p-6 text-center">
            <p className="text-sm text-muted-foreground">{result.inScope ? 'Estimated Annual Cost (Council Tax + Surcharge)' : 'Estimated Annual Council Tax'}</p>
            <p className="text-3xl font-bold text-primary mt-1">{formatCurrency(result.total)}</p>
            <p className="text-sm text-muted-foreground mt-1">{formatCurrency(result.monthly)}/month</p>
          </div>
          {result.inScope ? (
            <div className="rounded-xl bg-orange-100 dark:bg-orange-950 p-3 text-center text-sm text-orange-800 dark:text-orange-300">Includes {formatCurrency(result.surcharge)}/year high-value surcharge (from April 2028)</div>
          ) : (
            <div className="rounded-xl bg-green-100 dark:bg-green-950 p-3 text-center text-sm text-green-800 dark:text-green-300">Below the £2m threshold — no high-value surcharge would apply.</div>
          )}
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead><tr className="border-b border-border"><th className="text-left py-2 font-medium text-muted-foreground">Property Value</th><th className="text-right py-2 font-medium text-muted-foreground">Annual Surcharge</th></tr></thead>
              <tbody>{SURCHARGE_BANDS.map(band => (
                <tr key={band.label} className={`border-b border-border/50 ${result.inScope && result.surcharge === band.charge ? 'bg-primary/5 font-medium' : ''}`}><td className="py-1.5">{band.label}</td><td className="py-1.5 text-right tabular-nums">{formatCurrency(band.charge)}</td></tr>
              ))}</tbody>
            </table>
          </div>
          <div className="rounded-xl border border-border p-4 text-sm text-muted-foreground">
            <p>The surcharge is separate from your Council Tax band (which is based on 1991 values). It is planned, not yet law, and covers England only. Homes will be valued as at April 2026, then revalued every five years from 2033. Draft bands are due in autumn 2027 and first bills in March 2028, and the government has proposed 8 months to challenge a band. Budget 2026 confirmed a deferral scheme for people living in their only or main home, plus discounts and exemptions for certain properties. A 100% premium will apply to homes left substantially unfurnished and unoccupied for 12 months or more. This calculator does not include deferral, discounts or the premium, and it adds today's Council Tax to the surcharge.</p>
          </div>
        </div>
      )}
    </div>
  )
}
