import WholeYears from '@/components/WholeYears'
import { useState, useMemo } from 'react'
import { formatCurrency, yearsInput } from '@/utils'
import { MORTGAGE_AVG } from '@/data/mortgage-rates'
import { RENT_ANNUAL_CHANGE, RENTS_MONTH } from '@/data/ons-rents'

// Stamp Duty Land Tax, England and Northern Ireland, from 1 April 2025 (gov.uk/stamp-duty-land-tax).
// First-time buyers: nil to £300,000, 5% to £500,000, no relief if the price is over £500,000.
const SDLT_BANDS: [number, number][] = [[125_000, 0], [250_000, 0.02], [925_000, 0.05], [1_500_000, 0.10], [Infinity, 0.12]]
// Scotland, LBTT: first-time buyers pay nothing to £175,000 at any price. Wales, LTT from 10 October 2022: no first-time buyer relief.
const LBTT_BANDS: [number, number][] = [[145_000, 0], [250_000, 0.02], [325_000, 0.05], [750_000, 0.10], [Infinity, 0.12]]
const LTT_BANDS: [number, number][] = [[225_000, 0], [400_000, 0.06], [750_000, 0.075], [1_500_000, 0.10], [Infinity, 0.12]]

type Nation = 'eni' | 'scotland' | 'wales'
const FTB_LABEL: Record<Nation, string> = {
  eni: 'First-time buyer (stamp duty relief up to £500,000)',
  scotland: 'First-time buyer (no LBTT on the first £175,000)',
  wales: 'First-time buyer (Wales has no first-time buyer relief)',
}

function stampDuty(price: number, firstTimeBuyer: boolean, nation: Nation) {
  if (nation === 'eni' && firstTimeBuyer && price <= 500_000) return Math.max(0, price - 300_000) * 0.05
  const bands: [number, number][] = nation === 'wales' ? LTT_BANDS
    : nation === 'eni' ? SDLT_BANDS
      : firstTimeBuyer ? [[175_000, 0], ...LBTT_BANDS.slice(1)] : LBTT_BANDS
  let tax = 0
  let lower = 0
  for (const [upper, rate] of bands) {
    if (price > lower) tax += (Math.min(price, upper) - lower) * rate
    lower = upper
  }
  return tax
}

interface Inputs {
  price: number; deposit: number; rate: number; term: number; rent: number
  houseGrowth: number; rentGrowth: number; years: number; firstTimeBuyer: boolean; nation: Nation
  buyingCosts: number; maintenance: number; sellingCosts: number; investReturn: number
}

// Equal-budget comparison: each month the cheaper option invests the difference, and the renter
// invests the upfront cash (deposit, stamp duty, fees) that the buyer spends on day one.
function calculate(i: Inputs) {
  const deposit = Math.min(i.deposit, i.price)
  const loan = i.price - deposit
  const r = i.rate / 100 / 12
  const n = i.term * 12
  const monthlyMortgage = loan === 0 || n === 0 ? 0 : r > 0 ? loan * r / (1 - Math.pow(1 + r, -n)) : loan / n
  const sdlt = stampDuty(i.price, i.firstTimeBuyer, i.nation)
  const upfront = deposit + sdlt + i.buyingCosts
  const invR = Math.pow(1 + i.investReturn / 100, 1 / 12) - 1

  let balance = loan
  let value = i.price
  let rent = i.rent
  let renterPot = upfront
  let buyerPot = 0
  let mortgagePaid = 0
  let interestPaid = 0
  let maintenancePaid = 0
  let rentPaid = 0
  let renterContrib = 0
  let buyerContrib = 0
  const rows: { year: number; equity: number; buyerWealth: number; renterWealth: number }[] = []

  for (let y = 1; y <= i.years; y++) {
    const maintMonthly = value * (i.maintenance / 100) / 12
    for (let m = 0; m < 12; m++) {
      renterPot *= 1 + invR
      buyerPot *= 1 + invR
      let pay = 0
      if (balance > 0.005) {
        const interest = balance * r
        pay = Math.min(monthlyMortgage, balance + interest)
        balance = balance + interest - pay
        interestPaid += interest
      }
      mortgagePaid += pay
      maintenancePaid += maintMonthly
      rentPaid += rent
      const diff = pay + maintMonthly - rent
      if (diff > 0) { renterPot += diff; renterContrib += diff } else { buyerPot -= diff; buyerContrib -= diff }
    }
    value *= 1 + i.houseGrowth / 100
    rent *= 1 + i.rentGrowth / 100
    const equity = value - Math.max(0, balance) - value * (i.sellingCosts / 100)
    rows.push({ year: y, equity, buyerWealth: equity + buyerPot, renterWealth: renterPot })
  }

  const balanceLeft = Math.max(0, balance)
  const sellingCost = value * (i.sellingCosts / 100)
  const equity = value - balanceLeft - sellingCost
  const buyerWealth = equity + buyerPot
  const buyerPaidOut = upfront + mortgagePaid + maintenancePaid + buyerContrib
  const renterPaidOut = rentPaid + upfront + renterContrib
  const ahead = rows.filter((row) => row.buyerWealth >= row.renterWealth).map((row) => row.year)
  const lastBehind = rows.filter((row) => row.buyerWealth < row.renterWealth).pop()?.year ?? 0
  const outOf = `${i.years} ${i.years === 1 ? 'year' : 'years'}`
  // Buying can lead for a while and then lose the lead, for example when investments grow faster than house prices.
  const crossover = !ahead.length ? `buying does not pull ahead within ${outOf}`
    : lastBehind < i.years ? `buying pulls ahead in year ${lastBehind + 1}`
      : `buying is ahead ${ahead[0] === ahead[ahead.length - 1] ? `in year ${ahead[0]}` : `from year ${ahead[0]} to year ${ahead[ahead.length - 1]}`}, then renting pulls ahead`

  return {
    loan, monthlyMortgage, sdlt, upfront, mortgagePaid, interestPaid, maintenancePaid, buyerPot, buyerContrib,
    propertyValue: value, balanceLeft, sellingCost, equity, buyerWealth, buyerPaidOut,
    rentPaid, renterContrib, renterPot, renterPaidOut,
    buyingBetter: buyerWealth >= renterPot,
    difference: Math.abs(buyerWealth - renterPot),
    crossover, rows,
  }
}

const inputClass = 'w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring'
const moneyClass = 'w-full rounded-xl border border-input bg-background px-8 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring'

export default function RentVsBuyCalculator() {
  const [price, setPrice] = useState('300000')
  const [deposit, setDeposit] = useState('30000')
  const [rate, setRate] = useState(String(MORTGAGE_AVG.two))
  const [term, setTerm] = useState('25')
  const [rent, setRent] = useState('1200')
  const [hGrowth, setHGrowth] = useState('2')
  const [rGrowth, setRGrowth] = useState('3')
  const [years, setYears] = useState('10')
  const [ftb, setFtb] = useState(true)
  const [nation, setNation] = useState<Nation>('eni')
  const [buyCosts, setBuyCosts] = useState('2000')
  const [maint, setMaint] = useState('1')
  const [sell, setSell] = useState('1.8')
  const [invest, setInvest] = useState('4')

  const num = (v: string) => parseFloat(v.replace(/[£,\s]/g, '')) || 0
  const inputs: Inputs = {
    price: num(price), deposit: num(deposit), rate: num(rate), term: yearsInput(term) || 0, rent: num(rent),
    houseGrowth: num(hGrowth), rentGrowth: num(rGrowth), years: parseInt(years) || 0, firstTimeBuyer: ftb, nation,
    buyingCosts: num(buyCosts), maintenance: num(maint), sellingCosts: num(sell), investReturn: num(invest),
  }
  const y = inputs.years
  const key = JSON.stringify(inputs)
  const noTerm = inputs.price > inputs.deposit && !(inputs.term > 0)
  // Blank is not 0: each of these can change which side wins. A typed 0 still counts
  const aboveZero = ['property price', 'monthly rent', 'comparison period'] // there is nothing to compare without these
  const empty = ([[price, 'property price'], [deposit, 'deposit'], [rent, 'monthly rent'], [hGrowth, 'house price growth'], [rGrowth, 'rent growth'],
    [years, 'comparison period'], [buyCosts, 'legal and survey fees'], [maint, 'maintenance'], [sell, 'selling costs'], [invest, 'investment return']] as const)
    .filter(([v, name]) => v.trim() === '' || (aboveZero.includes(name) && Math.floor(num(v)) <= 0)).map(([, name]) => name)
  const ask = noTerm ? 'Enter a mortgage term to see the comparison.'
    : inputs.price > inputs.deposit && rate.trim() === '' ? 'Enter a mortgage rate to see the comparison.'
      : empty.length > 0 ? `Enter the ${empty.join(' and the ')} to see the comparison.${empty.some((name) => !aboveZero.includes(name)) ? ' Use 0 for no growth or no cost.' : ''}` : ''
  const result = useMemo(() => (!noTerm && inputs.price > 0 && inputs.rent > 0 && y > 0 && y <= 40) ? calculate(inputs) : null, [key])

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div><label className="block text-sm font-medium mb-2">Property Price</label><div className="relative"><span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">£</span><input type="text" inputMode="numeric" value={price} onChange={(e) => setPrice(e.target.value)} className={moneyClass} aria-label="Property Price" /></div></div>
        <div><label className="block text-sm font-medium mb-2">Deposit</label><div className="relative"><span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">£</span><input type="text" inputMode="numeric" value={deposit} onChange={(e) => setDeposit(e.target.value)} className={moneyClass} aria-label="Deposit" /></div></div>
        <div><label className="block text-sm font-medium mb-2">Mortgage Rate (%)</label><input type="number" min="0" max="15" step="0.01" value={rate} onChange={(e) => setRate(e.target.value)} className={inputClass} aria-label="Mortgage Rate (%)" /><p className="text-xs text-muted-foreground mt-1">{MORTGAGE_AVG.two}% = average 2-year fix, Moneyfacts, {MORTGAGE_AVG.month}</p></div>
        <div><label className="block text-sm font-medium mb-2">Mortgage Term (years)</label><input type="number" min="1" max="40" value={term} onChange={(e) => setTerm(e.target.value)} className={inputClass} aria-label="Mortgage Term (years)" /></div>
        <div><label className="block text-sm font-medium mb-2">Monthly Rent</label><div className="relative"><span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">£</span><input type="text" inputMode="numeric" value={rent} onChange={(e) => setRent(e.target.value)} className={moneyClass} aria-label="Monthly Rent" /></div></div>
        <div><label className="block text-sm font-medium mb-2">House Price Growth (%/yr)</label><input type="number" min="-5" max="15" step="0.5" value={hGrowth} onChange={(e) => setHGrowth(e.target.value)} className={inputClass} aria-label="House Price Growth (%/yr)" /><p className="text-xs text-muted-foreground mt-1">2% = long-run assumption. ONS: house prices +1.1% in the year to Oct 2026</p></div>
        <div><label className="block text-sm font-medium mb-2">Rent Growth (%/yr)</label><input type="number" min="0" max="15" step="0.5" value={rGrowth} onChange={(e) => setRGrowth(e.target.value)} className={inputClass} aria-label="Rent Growth (%/yr)" /><p className="text-xs text-muted-foreground mt-1">ONS: rents +{RENT_ANNUAL_CHANGE}% in the year to {RENTS_MONTH}</p></div>
        <div><label className="block text-sm font-medium mb-2">Comparison Period (years)</label><input type="number" min="1" max="40" value={years} onChange={(e) => setYears(e.target.value)} className={inputClass} aria-label="Comparison Period (years)" /><WholeYears value={years} /></div>
        <div><label className="block text-sm font-medium mb-2">Legal &amp; Survey Fees</label><div className="relative"><span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">£</span><input type="text" inputMode="numeric" value={buyCosts} onChange={(e) => setBuyCosts(e.target.value)} className={moneyClass} aria-label="Legal and Survey Fees" /></div></div>
        <div><label className="block text-sm font-medium mb-2">Maintenance (% of value/yr)</label><input type="number" min="0" max="5" step="0.1" value={maint} onChange={(e) => setMaint(e.target.value)} className={inputClass} aria-label="Maintenance (% of value per year)" /></div>
        <div><label className="block text-sm font-medium mb-2">Selling Costs (% of sale price)</label><input type="number" min="0" max="5" step="0.1" value={sell} onChange={(e) => setSell(e.target.value)} className={inputClass} aria-label="Selling Costs (% of sale price)" /><p className="text-xs text-muted-foreground mt-1">1.8% = 1.5% agent fee plus VAT. Raise it to cover the solicitor</p></div>
        <div><label className="block text-sm font-medium mb-2">Investment Return (%/yr)</label><input type="number" min="0" max="12" step="0.5" value={invest} onChange={(e) => setInvest(e.target.value)} className={inputClass} aria-label="Investment Return (%/yr)" /></div>
        <div className="sm:col-span-2"><label className="block text-sm font-medium mb-2">Where You Would Buy</label><select value={nation} onChange={(e) => setNation(e.target.value as Nation)} className={inputClass} aria-label="Where You Would Buy"><option value="eni">England or Northern Ireland</option><option value="scotland">Scotland</option><option value="wales">Wales</option></select></div>
      </div>
      <label className="flex items-center gap-3 cursor-pointer"><input type="checkbox" checked={ftb} onChange={(e) => setFtb(e.target.checked)} className="h-5 w-5 rounded border-border" /><span className="text-sm">{FTB_LABEL[nation]}</span></label>
      {(ask || y > 40) && <p className="text-sm text-muted-foreground" role="status">{ask || 'The comparison covers up to 40 years.'}</p>}

      {result && !ask && (
        <div className="space-y-4 animate-fade-in-up">
          <div className={`rounded-2xl p-6 text-center ${result.buyingBetter ? 'bg-green-100 dark:bg-green-950' : 'bg-primary/10'}`}>
            <p className="text-sm text-muted-foreground">Wealth after {y} {y === 1 ? 'year' : 'years'}</p>
            <p className="text-3xl font-bold mt-1">{result.buyingBetter ? <span className="text-green-700 dark:text-green-400">Buying ahead</span> : <span className="text-primary">Renting ahead</span>}</p>
            <p className="text-sm text-muted-foreground mt-1">by {formatCurrency(result.difference)} &middot; {result.crossover}</p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="rounded-xl border border-border p-4">
              <p className="font-semibold text-sm mb-2">Buying</p>
              <table className="w-full text-sm">
                <tbody>
                  <tr className="border-b border-border/50"><td className="py-1.5 text-muted-foreground">Monthly mortgage</td><td className="text-right tabular-nums">{formatCurrency(result.monthlyMortgage)}</td></tr>
                  <tr className="border-b border-border/50"><td className="py-1.5 text-muted-foreground">Deposit + stamp duty ({formatCurrency(result.sdlt)}) + fees</td><td className="text-right tabular-nums">{formatCurrency(result.upfront)}</td></tr>
                  <tr className="border-b border-border/50"><td className="py-1.5 text-muted-foreground">Mortgage payments (interest {formatCurrency(result.interestPaid)})</td><td className="text-right tabular-nums">{formatCurrency(result.mortgagePaid)}</td></tr>
                  <tr className="border-b border-border/50"><td className="py-1.5 text-muted-foreground">Maintenance</td><td className="text-right tabular-nums">{formatCurrency(result.maintenancePaid)}</td></tr>
                  {result.buyerContrib > 0 && <tr className="border-b border-border/50"><td className="py-1.5 text-muted-foreground">Invested when rent was dearer</td><td className="text-right tabular-nums">{formatCurrency(result.buyerContrib)}</td></tr>}
                  <tr className="border-b border-border font-medium"><td className="py-1.5">Total paid out</td><td className="text-right tabular-nums">{formatCurrency(result.buyerPaidOut)}</td></tr>
                  <tr className="border-b border-border/50"><td className="py-1.5 text-muted-foreground">Home value in year {y}</td><td className="text-right tabular-nums">{formatCurrency(result.propertyValue)}</td></tr>
                  <tr className="border-b border-border/50"><td className="py-1.5 text-muted-foreground">Mortgage still owed</td><td className="text-right tabular-nums">-{formatCurrency(result.balanceLeft)}</td></tr>
                  <tr className="border-b border-border/50"><td className="py-1.5 text-muted-foreground">Selling costs</td><td className="text-right tabular-nums">-{formatCurrency(result.sellingCost)}</td></tr>
                  {result.buyerPot > 0 && <tr className="border-b border-border/50"><td className="py-1.5 text-muted-foreground">Savings pot</td><td className="text-right tabular-nums">{formatCurrency(result.buyerPot)}</td></tr>}
                  <tr className="font-semibold"><td className="py-1.5">Wealth at the end</td><td className="text-right tabular-nums">{formatCurrency(result.buyerWealth)}</td></tr>
                </tbody>
              </table>
            </div>
            <div className="rounded-xl border border-border p-4">
              <p className="font-semibold text-sm mb-2">Renting and investing</p>
              <table className="w-full text-sm">
                <tbody>
                  <tr className="border-b border-border/50"><td className="py-1.5 text-muted-foreground">Rent paid</td><td className="text-right tabular-nums">{formatCurrency(result.rentPaid)}</td></tr>
                  <tr className="border-b border-border/50"><td className="py-1.5 text-muted-foreground">Invested on day one (buyer's upfront cash)</td><td className="text-right tabular-nums">{formatCurrency(result.upfront)}</td></tr>
                  <tr className="border-b border-border/50"><td className="py-1.5 text-muted-foreground">Invested when buying was dearer</td><td className="text-right tabular-nums">{formatCurrency(result.renterContrib)}</td></tr>
                  <tr className="border-b border-border font-medium"><td className="py-1.5">Total paid out</td><td className="text-right tabular-nums">{formatCurrency(result.renterPaidOut)}</td></tr>
                  <tr className="border-b border-border/50"><td className="py-1.5 text-muted-foreground">Investment growth at {inputs.investReturn}%</td><td className="text-right tabular-nums">{formatCurrency(result.renterPot - result.upfront - result.renterContrib)}</td></tr>
                  <tr className="font-semibold"><td className="py-1.5">Wealth at the end</td><td className="text-right tabular-nums">{formatCurrency(result.renterPot)}</td></tr>
                </tbody>
              </table>
            </div>
          </div>

          <div className="rounded-xl border border-border p-4 overflow-x-auto">
            <p className="font-semibold text-sm mb-2">Net wealth year by year (if you sold or stopped that year)</p>
            <table className="w-full text-sm">
              <thead><tr className="border-b border-border text-muted-foreground"><th className="py-1.5 text-left font-medium">Year</th><th className="text-right font-medium">Buying</th><th className="text-right font-medium">Renting</th><th className="text-right font-medium">Buying minus renting</th></tr></thead>
              <tbody>
                {result.rows.map((row) => (
                  <tr key={row.year} className="border-b border-border/50"><td className="py-1.5">{row.year}</td><td className="text-right tabular-nums">{formatCurrency(Math.round(row.buyerWealth))}</td><td className="text-right tabular-nums">{formatCurrency(Math.round(row.renterWealth))}</td><td className={`text-right tabular-nums ${row.buyerWealth >= row.renterWealth ? 'text-green-700 dark:text-green-400' : 'text-destructive'}`}>{formatCurrency(Math.round(row.buyerWealth - row.renterWealth))}</td></tr>
                ))}
              </tbody>
            </table>
          </div>

          <p className="text-xs text-muted-foreground">Both households spend the same each month: whichever option is cheaper that month invests the difference at your investment return, and the renter invests the deposit, stamp duty and fees the buyer pays on day one. The mortgage rate stays the same for the whole period. Stamp duty (LBTT in Scotland, LTT in Wales) assumes this will be the only home you own: a second home costs more. Buildings insurance and service charges are not included separately, so add them to the maintenance percentage. Investment returns are shown before any tax, as in an ISA.</p>
        </div>
      )}
    </div>
  )
}
