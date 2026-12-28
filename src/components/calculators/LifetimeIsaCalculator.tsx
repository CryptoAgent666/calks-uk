import { useState, useMemo } from 'react'
import { formatCurrency } from '@/utils'

const LISA_ANNUAL_LIMIT = 4_000
const LISA_BONUS_PCT = 0.25
const LISA_MAX_AGE = 50 // can contribute until 50
const LISA_OPEN_BEFORE_AGE = 40 // first payment must be made before 40
const LISA_ACCESS_AGE = 60 // charge-free withdrawal for any purpose
const LISA_PRICE_CAP = 450_000
const INFLATION = 0.02 // Bank of England target, for the balance in today's money
const CHARGE_ABOVE_CAP = 0.2 // first home above the cap, withdrawals from 29 October 2026
const CHARGE_OTHER = 0.25 // any other early withdrawal

function calculate(monthlyDeposit: number, currentAge: number, currentBalance: number, growthRate: number, purpose: string, yearsToBuy: number) {
  const deposit = Math.min(monthlyDeposit, LISA_ANNUAL_LIMIT / 12)
  const yearsHeld = purpose === 'property' ? yearsToBuy : Math.max(0, LISA_ACCESS_AGE - currentAge)
  const months = Math.round(yearsHeld * 12)
  const payingMonths = Math.min(months, Math.max(0, LISA_MAX_AGE - currentAge) * 12)
  const monthlyGrowth = Math.pow(1 + growthRate / 100, 1 / 12) - 1

  let balance = currentBalance
  let bonusDue = 0 // each month's bonus is claimed by the provider and arrives the month after
  for (let i = 0; i < months; i++) {
    const paid = i < payingMonths ? deposit : 0
    balance = balance * (1 + monthlyGrowth) + paid + bonusDue
    bonusDue = paid * LISA_BONUS_PCT
  }
  balance += bonusDue

  const newDeposits = deposit * payingMonths
  const totalBonus = newDeposits * LISA_BONUS_PCT
  const totalGrowth = balance - currentBalance - newDeposits - totalBonus

  return { balance, newDeposits, totalBonus, totalGrowth, months, payingMonths }
}

const years = (months: number) => `${Math.round((months / 12) * 10) / 10} ${months === 12 ? 'year' : 'years'}`

export default function LifetimeIsaCalculator() {
  const [monthly, setMonthly] = useState('333')
  const [age, setAge] = useState('25')
  const [current, setCurrent] = useState('0')
  const [growth, setGrowth] = useState('5')
  const [purpose, setPurpose] = useState('property')
  const [buyYears, setBuyYears] = useState('5')
  const [price, setPrice] = useState('300000')

  const m = Math.max(0, parseFloat(monthly.replace(/[£,\s]/g, '')) || 0)
  const a = parseInt(age) || 0
  const c = parseFloat(current.replace(/[£,\s]/g, '')) || 0
  const g = Math.min(50, Math.max(-50, parseFloat(growth) || 0))
  const by = Math.min(60, Math.max(0, parseFloat(buyYears) || 0))
  const pr = parseFloat(price.replace(/[£,\s]/g, '')) || 0
  const property = purpose === 'property'
  const result = useMemo(() => calculate(m, a, c, g, purpose, by), [m, a, c, g, purpose, by])
  const aboveCap = property && pr > LISA_PRICE_CAP
  const missing = growth.trim() === '' || (property && buyYears.trim() === '') // blank is not 0
  const tooSoon = property && by < 1 && c <= 0 // a new account: the first payment would be under 12 months old
  const canPay = a >= 18 && (a < LISA_OPEN_BEFORE_AGE || c > 0)

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-2">
        <button aria-pressed={purpose === 'property'} onClick={() => setPurpose('property')} className={`px-4 py-2.5 rounded-xl text-sm font-medium border transition-colors ${purpose === 'property' ? 'bg-primary text-primary-foreground border-primary' : 'bg-muted border-border hover:bg-accent'}`}>First Home</button>
        <button aria-pressed={purpose === 'retirement'} onClick={() => setPurpose('retirement')} className={`px-4 py-2.5 rounded-xl text-sm font-medium border transition-colors ${purpose === 'retirement' ? 'bg-primary text-primary-foreground border-primary' : 'bg-muted border-border hover:bg-accent'}`}>Retirement (60+)</button>
      </div>
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <div><label className="block text-sm font-medium mb-2">Monthly Deposit</label><div className="relative"><span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">£</span><input type="text" inputMode="numeric" value={monthly} onChange={(e) => setMonthly(e.target.value)} className="w-full rounded-xl border border-input bg-background px-8 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Monthly Deposit" /></div><p className="text-xs text-muted-foreground mt-1">Max £{(LISA_ANNUAL_LIMIT/12).toFixed(0)}/month</p></div>
        <div><label className="block text-sm font-medium mb-2">Your Age</label><input type="number" min="18" max="49" value={age} onChange={(e) => setAge(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Your Age" /></div>
        <div><label className="block text-sm font-medium mb-2">Current Balance</label><div className="relative"><span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">£</span><input type="text" inputMode="numeric" value={current} onChange={(e) => setCurrent(e.target.value)} className="w-full rounded-xl border border-input bg-background px-8 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Current Balance" /></div></div>
        <div><label className="block text-sm font-medium mb-2">Growth Rate (%)</label><input type="number" min="0" max="10" step="0.5" value={growth} onChange={(e) => setGrowth(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Growth Rate (%)" /><p className="text-xs text-muted-foreground mt-1">Cash: the AER. Shares: after charges</p></div>
        {property && <div><label className="block text-sm font-medium mb-2">Years Until You Buy</label><input type="number" min="1" max="32" step="0.5" value={buyYears} onChange={(e) => setBuyYears(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring" aria-label="Years Until You Buy" /></div>}
        {property && <div><label className="block text-sm font-medium mb-2">Price of the Home</label><div className="relative"><span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">£</span><input type="text" inputMode="numeric" value={price} onChange={(e) => setPrice(e.target.value)} className="w-full rounded-xl border border-input bg-background px-8 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring" aria-label="Price of the Home" /></div></div>}
      </div>

      {!canPay && (
        <p className="rounded-xl bg-orange-100 dark:bg-orange-950 p-4 text-sm text-orange-800 dark:text-orange-300">
          {a < 18 ? 'You must be 18 or over to open a Lifetime ISA. Enter your age to see a projection.' : 'The first payment into a Lifetime ISA must be made before you turn 40. If you already have one, enter its balance above.'}
        </p>
      )}

      {canPay && missing && <p className="text-sm text-muted-foreground" role="status">Enter a growth rate{property ? ' and the years until you buy' : ''} to see the balance. Growth can be 0.</p>}
      {canPay && !missing && (m > 0 || c > 0) && (
        <div className="space-y-4 animate-fade-in-up">
          <div className="rounded-2xl bg-primary/10 p-6 text-center">
            <p className="text-sm text-muted-foreground">{property ? `LISA balance when you buy, in ${years(result.months)}` : `Projected LISA balance at ${Math.max(a, LISA_ACCESS_AGE)}`}</p>
            <p className="text-3xl font-bold text-primary mt-1">{formatCurrency(result.balance)}</p>
            <p className="text-sm text-muted-foreground mt-1">{result.payingMonths === 0 ? 'No new payments' : `${years(result.payingMonths)} of contributions`}{result.months > result.payingMonths ? `, growth only from ${LISA_MAX_AGE}` : ''}</p>
            {!property && result.months >= 12 && <p className="text-sm text-muted-foreground mt-1">About {formatCurrency(Math.round(result.balance / Math.pow(1 + INFLATION, result.months / 12)))} in today's money, if prices rise 2% a year</p>}
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="rounded-xl bg-muted/50 p-4 text-center"><p className="text-xs text-muted-foreground">Your New Deposits</p><p className="text-lg font-bold">{formatCurrency(result.newDeposits)}</p></div>
            <div className="rounded-xl bg-green-100 dark:bg-green-950 p-4 text-center"><p className="text-xs text-muted-foreground">Government Bonus (25%)</p><p className="text-lg font-bold text-green-700 dark:text-green-400">{formatCurrency(result.totalBonus)}</p></div>
            <div className="rounded-xl bg-muted/50 p-4 text-center"><p className="text-xs text-muted-foreground">Investment Growth</p><p className="text-lg font-bold">{formatCurrency(result.totalGrowth)}</p></div>
          </div>
          <div className="rounded-xl bg-muted/50 p-4 text-sm space-y-1">
            {property && <p>{tooSoon ? <>You can use the money for a home only once 12 months have passed since your first payment. Before that the 25% charge applies and would leave <strong>{formatCurrency(result.balance * (1 - CHARGE_OTHER))}</strong>.</> : aboveCap ? <>For a home above £450,000 a 20% charge applies: <strong>{formatCurrency(result.balance * CHARGE_ABOVE_CAP)}</strong>, leaving <strong>{formatCurrency(result.balance * (1 - CHARGE_ABOVE_CAP))}</strong>.</> : <>For a first home at £450,000 or less, bought with a mortgage, all <strong>{formatCurrency(result.balance)}</strong> can go towards the purchase. Your provider pays it to your conveyancer, not to you.</>}</p>}
            {!tooSoon && (property || a < LISA_ACCESS_AGE) && <p>Taken out before 60 for any other reason, the 25% charge would leave <strong>{formatCurrency(result.balance * (1 - CHARGE_OTHER))}</strong>.</p>}
            {m > LISA_ANNUAL_LIMIT / 12 + 0.01 && <p>Only £4,000 can go in each tax year, so this uses £333.33 a month.</p>}
            {property && by < 1 && !tooSoon && <p>This assumes your first payment will be at least 12 months old when you buy. If not, the 25% charge applies.</p>}
          </div>
          <div className="rounded-xl border border-border p-4 text-sm text-muted-foreground">
            <p>LISA: 25% government bonus on up to £4,000/year. The first payment must be made between 18 and 39. Use it from age 60, or for a first home up to £450,000 bought with a mortgage at least 12 months after your first payment. A first home above £450,000 carries a 20% charge from 29 October 2026, which takes back the bonus and leaves your own contributions. Other early withdrawals incur a 25% charge. From April 2029 a First Time Buyer ISA replaces the LISA for new savers; existing holders carry on under the current rules and can use both accounts towards the same home.</p>
          </div>
        </div>
      )}
    </div>
  )
}
