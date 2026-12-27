import { useState, useMemo } from 'react'
import { formatCurrency } from '@/utils'

const WEEKLY_RATIO = 3.6 // only used when the 7-day price is left blank

function calculate(dayReturn: number, daysPerWeek: number, weeksPerYear: number, typedWeekly: number, flexiPrice: number) {
  // There is no national daily-to-weekly formula. On 35 routes priced by MoneySavingExpert (page updated 15 Dec 2026)
  // the 7-day season works out from under 2 to over 4 times a day ticket, so the reader's own price comes first.
  // TfL Zones 1-6 2026: £81.60 / £23.60 = 3.46; London Terminals-Brighton Oct 2026: £154.10 / £42.70 = 3.61
  const weeklyTicket = typedWeekly > 0 ? typedWeekly : dayReturn * WEEKLY_RATIO
  const monthlyTicket = weeklyTicket * 3.84 // industry convention: monthly = 3.84 x weekly (TfL 2026: £313.40 / £81.60)
  const annualTicket = weeklyTicket * 40 // annual = 40 x weekly (TfL 2026: £81.60 x 40 = £3,264)

  const travelDays = daysPerWeek * weeksPerYear
  // A Flexi Season is 8 days of travel within 28 days. Below two days a week the 28 days end before the 8 days are used
  const flexiTickets = Math.ceil(Math.max(travelDays / 8, weeksPerYear / 4) - 1e-9)

  const dayReturns = dayReturn * travelDays
  const options = [
    { name: 'Day returns', detail: `${formatCurrency(dayReturn)} each`, cost: dayReturns },
    { name: 'Weekly season', detail: `${formatCurrency(weeklyTicket)} for 7 days`, cost: weeklyTicket * weeksPerYear },
    { name: 'Monthly season', detail: `12 tickets at ${formatCurrency(monthlyTicket)}`, cost: monthlyTicket * 12 },
    { name: 'Annual season', detail: 'one ticket', cost: annualTicket },
    ...(flexiPrice > 0 ? [{ name: 'Flexi Season', detail: `${flexiTickets} ${flexiTickets === 1 ? 'ticket' : 'tickets'} at ${formatCurrency(flexiPrice)}`, cost: flexiPrice * flexiTickets }] : []),
  ]
    .map((o) => ({ ...o, daily: o.cost / travelDays }))
    .sort((a, b) => a.cost - b.cost)

  return { options, cheapest: options[0], next: options[1], dayReturns }
}

export default function TrainSeasonTicketCalculator() {
  const [fare, setFare] = useState('30')
  const [days, setDays] = useState('5')
  const [weeks, setWeeks] = useState('48')
  const [weekly, setWeekly] = useState('')
  const [flexi, setFlexi] = useState('')

  const f = parseFloat(fare) || 0
  const d = Math.min(7, Math.max(0, parseFloat(days) || 0))
  const w = Math.min(52, Math.max(0, parseFloat(weeks) || 0))
  const wk = parseFloat(weekly) || 0
  const fx = parseFloat(flexi) || 0
  const result = useMemo(() => calculate(f, d, w, wk, fx), [f, d, w, wk, fx])
  // The ticket that day returns are compared with. At 3.6 times the day return, an annual ticket is exactly 144 day returns, as is 3 days x 48 weeks
  const rival = result.cheapest.name === 'Day returns' ? result.next : result.cheapest
  const level = Math.abs(rival.cost - result.dayReturns) < 0.5
  const isBest = (cost: number) => cost - result.cheapest.cost < 0.5

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div><label className="block text-sm font-medium mb-2">Anytime Day Return</label><div className="relative"><span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">£</span><input type="number" min="0" step="0.10" value={fare} onChange={(e) => setFare(e.target.value)} className="w-full rounded-xl border border-input bg-background px-8 py-3 text-lg font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Anytime Day Return" /></div></div>
        <div><label className="block text-sm font-medium mb-2">Days per Week</label><input type="number" min="1" max="7" value={days} onChange={(e) => setDays(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 text-lg font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Days per Week" /></div>
        <div><label className="block text-sm font-medium mb-2">Weeks per Year</label><input type="number" min="1" max="52" value={weeks} onChange={(e) => setWeeks(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 text-lg font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Weeks per Year" /></div>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div><label className="block text-sm font-medium mb-2">7-Day Season Ticket (optional)</label><div className="relative"><span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">£</span><input type="number" min="0" step="0.10" value={weekly} onChange={(e) => setWeekly(e.target.value)} placeholder="Estimated" className="w-full rounded-xl border border-input bg-background px-8 py-3 text-lg font-medium focus:outline-none focus:ring-2 focus:ring-ring" aria-label="7-Day Season Ticket (optional)" /></div></div>
        <div><label className="block text-sm font-medium mb-2">Flexi Season Ticket (optional)</label><div className="relative"><span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">£</span><input type="number" min="0" step="0.10" value={flexi} onChange={(e) => setFlexi(e.target.value)} placeholder="8 days in 28" className="w-full rounded-xl border border-input bg-background px-8 py-3 text-lg font-medium focus:outline-none focus:ring-2 focus:ring-ring" aria-label="Flexi Season Ticket (optional)" /></div></div>
      </div>
      <p className="text-sm text-muted-foreground">Both prices for your route are in the <a href="https://www.nationalrail.co.uk/tickets-railcards-and-offers/ticket-types/season-ticket-calculator/" target="_blank" rel="noopener" className="text-primary underline">National Rail season ticket calculator</a>. Type them here for an exact answer.</p>

      {f > 0 && d > 0 && w > 0 && (
        <div className="space-y-4 animate-fade-in-up">
          <div className="space-y-2">
            {result.options.map((opt) => (
              <div key={opt.name} className={`rounded-xl p-4 flex items-center justify-between gap-3 ${isBest(opt.cost) ? 'bg-green-100 dark:bg-green-950 border-2 border-green-300 dark:border-green-800' : 'border border-border'}`}>
                <div>
                  <p className="font-semibold text-sm">{opt.name}</p>
                  <p className="text-xs text-muted-foreground">{opt.detail}, {formatCurrency(opt.daily)} a day travelled</p>
                </div>
                <div className="text-right">
                  <p className={`text-xl font-bold ${isBest(opt.cost) ? 'text-green-700 dark:text-green-400' : ''}`}>{formatCurrency(opt.cost)}/yr</p>
                  {isBest(opt.cost) && <span className="inline-block text-xs bg-green-700 text-white px-2 py-0.5 rounded-full">{wk > 0 ? 'Best value' : 'Lowest estimate'}</span>}
                </div>
              </div>
            ))}
          </div>
          <div className="rounded-xl bg-primary/10 p-4 text-center text-sm">
            {level
              ? <p>{wk > 0 ? 'Day' : 'On the estimated prices, day'} returns and the {rival.name.toLowerCase()} ticket cost the same.</p>
              : result.cheapest.name === 'Day returns'
                ? <p>{wk > 0 ? 'Day' : 'On the estimated prices, day'} returns are the cheapest of these. The next cheapest, the {rival.name.toLowerCase()} ticket, costs <span className="font-bold text-primary">{formatCurrency(rival.cost - result.dayReturns)}</span> a year more.</p>
                : <p>{wk > 0 ? 'The' : 'On the estimated prices, the'} {rival.name.toLowerCase()} ticket costs <span className="font-bold text-primary">{formatCurrency(result.dayReturns - rival.cost)}</span> a year less than day returns.</p>}
          </div>
          {!(wk > 0) && <p className="rounded-xl border border-border p-4 text-sm">The season ticket prices here are estimates: the 7-day ticket is taken as {WEEKLY_RATIO} times the day return. On real routes it is anywhere from under 2 to over 4 times, which can change the winner, so type the 7-day price for your route before you buy.</p>}
          {!(fx > 0) && d <= 3 && <p className="rounded-xl border border-border p-4 text-sm">At {d === 1 ? '1 day' : `${d} days`} a week, look up the Flexi Season price too and type it above. It gives 8 days of travel in 28 days{d >= 2 ? ' and is often the cheapest ticket for two or three days a week' : ', so at less than two days a week part of it goes unused'}.</p>}
          <p className="text-xs text-muted-foreground text-center">A monthly ticket is 3.84 × the 7-day price and an annual 40 ×. A year of monthly tickets is counted as 12. Flexi Season tickets are not sold for journeys wholly inside London Zones 1 to 6.</p>
        </div>
      )}
    </div>
  )
}
