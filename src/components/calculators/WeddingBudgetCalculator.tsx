import { useState, useMemo } from 'react'
import { formatCurrency } from '@/utils'
import CalcTabs from '@/components/CalcTabs'
import WeddingCostCalculator from './WeddingCostCalculator'

// Two ways into a wedding budget since December 2026: split a total across the usual categories,
// or add up your own quotes line by line (formerly the separate wedding-cost-calculator page).

// How couples' budgets divided in Bridebook's 2026 UK Wedding Report (about 7,000 couples), honeymoon and engagement
// ring left out: bridebook.com/uk/article/how-much-does-a-wedding-cost-the-uk-average, updated 17 December 2026
const CATEGORIES = [
  { id: 'venue', label: 'Venue Hire & Catering', defaultPct: 51 },
  { id: 'attire', label: 'Wedding Attire', defaultPct: 19 },
  { id: 'photo', label: 'Photography & Video', defaultPct: 10 },
  { id: 'flowers', label: 'Flowers & Décor', defaultPct: 7 },
  { id: 'music', label: 'Entertainment', defaultPct: 7 },
  { id: 'other', label: 'Everything Else', defaultPct: 6 },
]

function calculate(budget: number) {
  return CATEGORIES.map(cat => ({
    ...cat,
    amount: budget * (cat.defaultPct / 100),
  }))
}

function SplitBudget() {
  const [budget, setBudget] = useState('22000')
  const [guests, setGuests] = useState('80')

  const b = parseFloat(budget.replace(/[£,\s]/g, '')) || 0
  const g = parseInt(guests) || 0
  const breakdown = useMemo(() => calculate(b), [b])
  const perGuest = b > 0 && g > 0 ? b / g : 0

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label className="block text-sm font-medium mb-2">Total Budget</label>
          <div className="relative"><span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">£</span>
            <input type="text" inputMode="numeric" value={budget} onChange={(e) => setBudget(e.target.value)} placeholder="20,000" className="w-full rounded-xl border border-input bg-background px-8 py-3 text-lg font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Total Budget" /></div>
          <div className="flex flex-wrap gap-2 mt-2">
            {[10_000, 15_000, 20_000, 30_000, 50_000].map(a => (
              <button key={a} onClick={() => setBudget(a.toLocaleString('en-GB'))} className="px-3 py-1.5 rounded-lg bg-muted text-sm font-medium hover:bg-accent transition-colors">£{a/1000}K</button>
            ))}
          </div>
        </div>
        <div>
          <label className="block text-sm font-medium mb-2">Number of Guests</label>
          <input type="number" min="1" max="500" value={guests} onChange={(e) => setGuests(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 text-lg font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Number of Guests" />
        </div>
      </div>

      {b > 0 && (
        <div className="space-y-4 animate-fade-in-up">
          {perGuest > 0 && (
            <div className="rounded-xl bg-primary/10 p-4 text-center">
              <p className="text-sm text-muted-foreground">Cost Per Guest</p>
              <p className="text-2xl font-bold text-primary">{formatCurrency(perGuest)}</p>
            </div>
          )}

          <div className="space-y-2">
            {breakdown.map(item => (
              <div key={item.id} className="flex items-center justify-between gap-2 rounded-xl border border-border p-3">
                <div className="flex items-center gap-3">
                  <div className="w-12 text-right text-xs font-medium text-muted-foreground">{item.defaultPct}%</div>
                  <span className="text-sm font-medium">{item.label}</span>
                </div>
                <span className="text-sm font-bold">{formatCurrency(item.amount)}</span>
              </div>
            ))}
          </div>

          <p className="text-xs text-center text-muted-foreground">Recent UK averages: £21,990 (Hitched, 2025 weddings) and £20,604 without the honeymoon and engagement ring (Bridebook, 2026). The percentages are how couples' budgets divided in the Bridebook report. They leave out the honeymoon and set nothing aside for surprises, so take both off your total first. The report does not say what each share covers. A dress and menswear average £2,391 in it, about 12% of the total, so the 19% for attire probably also has to pay for things like hair, make-up and rings. Bridebook's separate planning guide suggests 8 to 10% for outfits, hair and make-up. Use the "Add up my costs" tab to put in your own figures.</p>
        </div>
      )}
    </div>
  )
}

export default function WeddingBudgetCalculator() {
  return (
    <CalcTabs
      label="Wedding budget calculators"
      tabs={[
        { id: 'split-budget', label: 'Split my budget', render: () => <SplitBudget /> },
        { id: 'add-up-costs', label: 'Add up my costs', render: () => <WeddingCostCalculator /> },
      ]}
    />
  )
}
