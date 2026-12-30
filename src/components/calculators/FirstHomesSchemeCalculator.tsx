import { useState, useMemo } from 'react'
import { formatCurrency, yearsInput } from '@/utils'
import CalcTabs from '@/components/CalcTabs'
import { MORTGAGE_AVG } from '@/data/mortgage-rates'

// First Homes national criteria (gov.uk/first-homes-scheme)
const PRICE_CAP = 250_000
const PRICE_CAP_LONDON = 420_000
const INCOME_CAP = 80_000
const INCOME_CAP_LONDON = 90_000
const MIN_MORTGAGE_SHARE = 0.5 // mortgage must cover at least half of the discounted price
const INCOME_MULTIPLE = 4.5 // typical lender limit, not a scheme rule

// SDLT (England and Northern Ireland) from 1 April 2025, charged on the price after the discount
const FTB_NIL_BAND = 300_000
const FTB_MAX_PRICE = 500_000
const STANDARD_BANDS: [number, number][] = [[125_000, 0], [250_000, 0.02], [925_000, 0.05], [1_500_000, 0.1], [Infinity, 0.12]]

function stampDuty(price: number) {
  // First-time buyer relief: 0% to £300,000 and 5% to £500,000; no relief above £500,000
  if (price <= FTB_MAX_PRICE) return Math.max(0, price - FTB_NIL_BAND) * 0.05
  let tax = 0
  let lower = 0
  for (const [upper, rate] of STANDARD_BANDS) {
    if (price > lower) tax += (Math.min(price, upper) - lower) * rate
    lower = upper
  }
  return tax
}

function monthlyPayment(loan: number, ratePct: number, termYears: number) {
  const n = termYears * 12
  const r = ratePct / 100 / 12
  if (loan <= 0 || n <= 0) return 0
  return r > 0 ? loan * r / (1 - Math.pow(1 + r, -n)) : loan / n
}

function balanceAfter(loan: number, ratePct: number, termYears: number, years: number) {
  const k = Math.min(years, termYears) * 12
  const r = ratePct / 100 / 12
  const pmt = monthlyPayment(loan, ratePct, termYears)
  if (loan <= 0) return 0
  return r > 0 ? loan * Math.pow(1 + r, k) - pmt * (Math.pow(1 + r, k) - 1) / r : loan - pmt * k
}

function calculate(
  marketValue: number,
  discount: number,
  london: boolean,
  isResale: boolean,
  deposit: number,
  salary: number,
  partnerSalary: number,
  ratePct: number,
  termYears: number,
  growthPct: number,
  resaleYears: number,
) {
  const discountedPrice = marketValue * (1 - discount / 100)
  const saving = marketValue - discountedPrice
  const mortgage = Math.max(0, discountedPrice - deposit)
  const householdIncome = salary + partnerSalary
  const priceCap = london ? PRICE_CAP_LONDON : PRICE_CAP
  const incomeCap = london ? INCOME_CAP_LONDON : INCOME_CAP

  const reasons: string[] = []
  // The national price cap applies only to the first sale of a First Home (gov.uk/guidance/first-homes)
  if (!isResale && Math.round(discountedPrice) > priceCap) reasons.push(`The price after the discount, ${formatCurrency(discountedPrice)}, is over the ${formatCurrency(priceCap)} cap${london ? ' for London' : ' (£420,000 in London)'}.`)
  if (householdIncome > incomeCap) reasons.push(`Household income of ${formatCurrency(householdIncome)} is over the ${formatCurrency(incomeCap)} limit${london ? ' for London' : ' (£90,000 in London)'}.`)
  if (mortgage < discountedPrice * MIN_MORTGAGE_SHARE) reasons.push(`The mortgage must cover at least half the price, ${formatCurrency(discountedPrice * MIN_MORTGAGE_SHARE)}, so the deposit can be no more than ${formatCurrency(discountedPrice * (1 - MIN_MORTGAGE_SHARE))}.`)
  const eligible = reasons.length === 0

  const maxBorrow = householdIncome * INCOME_MULTIPLE
  const canAfford = mortgage <= maxBorrow
  const monthly = monthlyPayment(mortgage, ratePct, termYears)
  const sdlt = stampDuty(discountedPrice)

  // Resale: the same percentage discount normally applies to the market value at the time of sale
  const futureMarketValue = marketValue * Math.pow(1 + growthPct / 100, resaleYears)
  const resalePrice = futureMarketValue * (1 - discount / 100)
  const gain = resalePrice - discountedPrice
  const balance = Math.max(0, balanceAfter(mortgage, ratePct, termYears, resaleYears))
  const equityAtResale = resalePrice - balance

  return { discountedPrice, saving, mortgage, householdIncome, priceCap, incomeCap, reasons, eligible, maxBorrow, canAfford, monthly, sdlt, futureMarketValue, resalePrice, gain, balance, equityAtResale }
}

const inputClass = 'w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring'
const moneyInputClass = 'w-full rounded-xl border border-input bg-background px-8 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring'

const money = (text: string) => Math.max(0, parseFloat(text.replace(/[£,\s]/g, '')) || 0)
/** Years within bounds, to the nearest month; a blank box falls back to the default. */
const boundedYears = (text: string, fallback: number, min: number, max: number) => {
  const n = yearsInput(text)
  return Number.isNaN(n) ? fallback : Math.min(Math.max(n, min), max)
}

function FirstHomes() {
  const [value, setValue] = useState('300000')
  const [discount, setDiscount] = useState('30')
  const [london, setLondon] = useState(false)
  const [saleType, setSaleType] = useState('new-build')
  const [deposit, setDeposit] = useState('21000')
  const [salary, setSalary] = useState('30000')
  const [partner, setPartner] = useState('25000')
  const [rate, setRate] = useState('6')
  const [term, setTerm] = useState('30')
  const [growth, setGrowth] = useState('3')
  const [resaleYears, setResaleYears] = useState('5')

  const v = parseFloat(value.replace(/[£,\s]/g, '')) || 0
  const d = parseFloat(discount) || 30
  const dp = parseFloat(deposit.replace(/[£,\s]/g, '')) || 0
  const s = parseFloat(salary.replace(/[£,\s]/g, '')) || 0
  const ps = parseFloat(partner.replace(/[£,\s]/g, '')) || 0
  const rt = parseFloat(rate) || 0
  const tm = boundedYears(term, 30, 5, 40)
  const g = parseFloat(growth) || 0
  const ry = Math.min(Math.max(yearsInput(resaleYears) || 0, 0), 40)
  const isResale = saleType === 'resale'
  const result = useMemo(() => calculate(v, d, london, isResale, dp, s, ps, rt, tm, g, ry), [v, d, london, isResale, dp, s, ps, rt, tm, g, ry])
  const ask = salary.trim() === '' && partner.trim() === ''
    ? 'Enter your income to check it against the limits.'
    : result.mortgage > 0 && rate.trim() === '' ? 'Enter the mortgage rate to see the monthly payment and your equity.' : ''

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div><label className="block text-sm font-medium mb-2">Type of sale</label><select value={saleType} onChange={(e) => setSaleType(e.target.value)} className={inputClass} aria-label="Type of sale"><option value="new-build">New-build (first sale)</option><option value="resale">Resale of an existing First Home</option></select></div>
        <div><label className="block text-sm font-medium mb-2">Market value</label><div className="relative"><span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">£</span><input type="text" inputMode="numeric" value={value} onChange={(e) => setValue(e.target.value)} className={moneyInputClass} aria-label="Market value" /></div></div>
        <div><label className="block text-sm font-medium mb-2">Discount (%)</label><select value={discount} onChange={(e) => setDiscount(e.target.value)} className={inputClass} aria-label="Discount (%)"><option value="30">30% (minimum)</option><option value="40">40%</option><option value="50">50% (maximum)</option></select></div>
        <div><label className="block text-sm font-medium mb-2">Deposit</label><div className="relative"><span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">£</span><input type="text" inputMode="numeric" value={deposit} onChange={(e) => setDeposit(e.target.value)} className={moneyInputClass} aria-label="Deposit" /></div></div>
        <div><label className="block text-sm font-medium mb-2">Your income (before tax)</label><div className="relative"><span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">£</span><input type="text" inputMode="numeric" value={salary} onChange={(e) => setSalary(e.target.value)} className={moneyInputClass} aria-label="Your income before tax" /></div></div>
        <div><label className="block text-sm font-medium mb-2">Joint buyer's income (before tax)</label><div className="relative"><span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">£</span><input type="text" inputMode="numeric" value={partner} onChange={(e) => setPartner(e.target.value)} className={moneyInputClass} aria-label="Joint buyer's income before tax" /></div></div>
        <div><label className="block text-sm font-medium mb-2">Mortgage rate (%)</label><input type="number" min="0" max="15" step="0.05" value={rate} onChange={(e) => setRate(e.target.value)} className={inputClass} aria-label="Mortgage rate (%)" /><p className="text-xs text-muted-foreground mt-1">Average at 90% loan to value: {MORTGAGE_AVG.ltv[90].two.toFixed(2)}% fixed for 2 years, {MORTGAGE_AVG.ltv[90].five.toFixed(2)}% for 5 (Moneyfacts, {MORTGAGE_AVG.month}).</p></div>
        <div><label className="block text-sm font-medium mb-2">Mortgage term (years)</label><input type="number" min="5" max="40" value={term} onChange={(e) => setTerm(e.target.value)} className={inputClass} aria-label="Mortgage term (years)" /></div>
        <div><label className="block text-sm font-medium mb-2">House price growth (% a year)</label><input type="number" min="-10" max="15" step="0.5" value={growth} onChange={(e) => setGrowth(e.target.value)} className={inputClass} aria-label="House price growth (% a year)" /></div>
        <div><label className="block text-sm font-medium mb-2">Sell after (years)</label><input type="number" min="1" max="40" value={resaleYears} onChange={(e) => setResaleYears(e.target.value)} className={inputClass} aria-label="Sell after (years)" /></div>
      </div>
      <label className="flex items-center gap-3 cursor-pointer"><input type="checkbox" checked={london} onChange={(e) => setLondon(e.target.checked)} className="h-5 w-5 rounded border-border" aria-label="Home is in London" /><span className="text-sm">Home is in London (£420,000 price cap on a first sale and £90,000 income limit)</span></label>

      {v > 0 && ask && <p className="text-sm text-muted-foreground" role="status">The price after the {d}% discount is {formatCurrency(result.discountedPrice)}. {ask}</p>}
      {v > 0 && !ask && (
        <div className="space-y-4 animate-fade-in-up">
          {result.eligible ? (
            <div className="rounded-xl bg-green-100 dark:bg-green-950 p-3 text-sm text-green-800 dark:text-green-300">{isResale ? 'Meets the national First Homes income and mortgage criteria. The price cap applies only to the first sale, and the seller must pass on the percentage discount they got. Local criteria can apply for the first 3 months on the market.' : 'Meets the national First Homes price, income and mortgage criteria. Councils can set lower price caps and local criteria.'}</div>
          ) : (
            <div className="rounded-xl bg-destructive/10 p-4 text-sm">
              <p className="font-semibold text-destructive">Not eligible for First Homes</p>
              <ul className="list-disc pl-5 mt-1 space-y-1 text-muted-foreground">{result.reasons.map(reason => <li key={reason}>{reason}</li>)}</ul>
            </div>
          )}
          <div className="rounded-2xl bg-green-100 dark:bg-green-950 p-6 text-center">
            <p className="text-sm text-muted-foreground">Your price ({d}% off)</p>
            <p className="text-3xl font-bold text-green-700 dark:text-green-400 mt-1">{formatCurrency(result.discountedPrice)}</p>
            <p className="text-sm text-muted-foreground mt-1">Saving: {formatCurrency(result.saving)} vs market value</p>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="rounded-xl bg-muted/50 p-3 text-center"><p className="text-xs text-muted-foreground">Mortgage needed</p><p className="text-lg font-bold">{formatCurrency(result.mortgage)}</p></div>
            <div className="rounded-xl bg-primary/10 p-3 text-center"><p className="text-xs text-muted-foreground">Monthly payment ({+tm.toFixed(2)} years)</p><p className="text-lg font-bold text-primary">{formatCurrency(Math.round(result.monthly * 100) / 100)}</p></div>
            <div className="rounded-xl bg-muted/50 p-3 text-center"><p className="text-xs text-muted-foreground">{result.discountedPrice > FTB_MAX_PRICE ? 'Stamp duty (no first-time relief over £500,000)' : 'Stamp duty (first-time buyer)'}</p><p className="text-lg font-bold">{formatCurrency(result.sdlt)}</p></div>
            <div className={`rounded-xl p-3 text-center ${result.canAfford ? 'bg-green-100 dark:bg-green-950' : 'bg-destructive/10'}`}><p className="text-xs text-muted-foreground">{result.canAfford ? 'Within 4.5× income' : 'Over 4.5× income'}</p><p className="text-sm font-bold">Max: {formatCurrency(result.maxBorrow)}</p></div>
          </div>
          <div className="rounded-xl border border-border p-4 text-sm">
            <p className="font-medium mb-2">If you sell after {+ry.toFixed(2)} {ry === 1 ? 'year' : 'years'} at {g}% a year growth</p>
            <table className="w-full text-sm">
              <tbody>
                <tr className="border-b border-border/50"><td className="py-1.5 text-muted-foreground">Market value then</td><td className="text-right tabular-nums">{formatCurrency(Math.round(result.futureMarketValue))}</td></tr>
                <tr className="border-b border-border/50"><td className="py-1.5 text-muted-foreground">First Homes sale price ({d}% off)</td><td className="text-right tabular-nums">{formatCurrency(Math.round(result.resalePrice))}</td></tr>
                <tr className="border-b border-border/50"><td className="py-1.5 text-muted-foreground">Gain on your purchase price</td><td className="text-right tabular-nums">{formatCurrency(Math.round(result.gain))}</td></tr>
                <tr className="border-b border-border/50"><td className="py-1.5 text-muted-foreground">Mortgage still owed</td><td className="text-right tabular-nums">{formatCurrency(Math.round(result.balance))}</td></tr>
                <tr className="font-medium"><td className="py-1.5">Your equity before selling costs</td><td className="text-right tabular-nums">{formatCurrency(Math.round(result.equityAtResale))}</td></tr>
              </tbody>
            </table>
          </div>
          <div className="rounded-xl border border-border p-4 text-sm text-muted-foreground space-y-2">
            <p>First Homes: 30-50% off homes in England for first-time buyers. On the first sale of a new-build, the price after the discount must be no more than £250,000 (£420,000 in London); the cap does not apply to later resales. Household income must be no more than £80,000 (£90,000 in London), and a mortgage must cover at least half the price. Stamp duty is charged on the discounted price. When you sell, you normally have to sell to another eligible buyer at the same percentage discount; a council can allow an open-market sale after 6 months of unsuccessful marketing, in which case you repay the discount percentage of the sale price.</p>
            <p>The National Planning Policy Framework that applies from 17 August 2026 no longer provides for First Homes and treats the 2021 statement that created them as superseded. New First Homes come from planning agreements already in place or from local policy, and resales of existing First Homes continue. Your First Home is a separate equity loan scheme for first-time buyers of new-build homes in England, with applications from February 2027 and first sales from April 2027. Use the second tab above for that one.</p>
          </div>
        </div>
      )}
    </div>
  )
}

// Your First Home (England), gov.uk/government/publications/your-first-home, updated 22 December 2026.
// Applications open in February 2027 and first sales are in April 2027; full rules are still to come.
const YFH = { minDeposit: 0.025, maxDeposit: 0.15, incomeCap: 110_000, incomeCapLondon: 140_000, freeYears: 5, year6: 0.015, year7: 0.03 }
// Price caps by council, same source and date. "215:A|B" means a £215,000 cap in A and B; L marks a London borough.
const YFH_CAPS = [
  "215:North Lincolnshire;220:County Durham|Cumberland|Hartlepool|Middlesbrough|Redcar and Cleveland;225:Gosport|Northumberland;",
  "230:Burnley|East Lindsey|Kingston upon Hull, City of|North East Lincolnshire|South Tyneside;235:Blackpool|Boston|Liverpool|Stockton-on-Tees|Sunderland;",
  "240:Bolsover|Darlington|Doncaster|Gateshead|Hyndburn;245:Barnsley|Bassetlaw|Erewash|Southampton|Stoke-on-Trent;",
  "250:Pendle|Staffordshire Moorlands|West Lindsey;255:Chesterfield|South Holland|Wirral|Wyre;",
  "260:East Staffordshire|Isle of Wight|Norwich|Sheffield|Wakefield;",
  "265:Bradford|East Riding of Yorkshire|Newcastle upon Tyne|Newcastle-under-Lyme|Plymouth|South Ribble;",
  "270:Lincoln|Mansfield|North Kesteven|North Tyneside|Rossendale|St Helens|Wigan;",
  "275:Ashfield|Blackburn with Darwen|Calderdale|Fylde|Newark and Sherwood|Rochdale|West Lancashire|Westmorland and Furness;",
  "280:Fenland|Great Yarmouth|Preston|Ribble Valley|Sandwell;",
  "285:Broxtowe|High Peak|Kirklees|Knowsley|Lancaster|North East Derbyshire|North Norfolk|Rotherham|Telford and Wrekin|Trafford;",
  "290:Amber Valley|Cannock Chase|Derby|North Yorkshire|Sefton|South Kesteven|Torridge|Walsall|Wolverhampton;",
  "295:Cheshire West and Chester|Derbyshire Dales|Dudley|Gedling|South Derbyshire|Stafford|Wychavon|Wyre Forest;",
  "300:Bolton|Chorley|Forest of Dean|Melton|Nottingham|Oldham|South Staffordshire|Tamworth|Worthing;",
  "305:Coventry|Halton|Hinckley and Bosworth|Leeds|Salford|Shropshire|Stockport|Worcester;",
  "310:Breckland|Cheshire East|Cornwall|Eastbourne|Herefordshire, County of|Isles of Scilly|Lichfield|Rutland|Solihull|Tameside;",
  "315:Birmingham|Bournemouth, Christchurch and Poole|East Suffolk|Ipswich|North Warwickshire|Nuneaton and Bedworth|Peterborough|Somerset|West Devon;",
  "320:King's Lynn and West Norfolk|Mid Devon|North Devon|North West Leicestershire|Southend-on-Sea;",
  "325:Bristol, City of|Charnwood|Cheltenham|East Devon|Gloucester|Harborough|North Northamptonshire|Torbay;",
  "330:Crawley|Malvern Hills|Mole Valley|New Forest|Redditch;335:Blaby;340:Bury|Folkestone and Hythe|Leicester|Portsmouth|Stratford-on-Avon|Teignbridge;",
  "345:Broadland|South Hams|Woking;350:Dover|Mid Suffolk|North Somerset|South Norfolk|Tewkesbury|Thanet|Thurrock|Wiltshire;",
  "355:Babergh|Dorset|Manchester|Rushcliffe|Stroud|West Northamptonshire;360:Warrington;",
  "365:Bromsgrove|Castle Point|Dartford|Luton|Rushmoor|Tendring|Test Valley;370:East Cambridgeshire|Exeter|Harlow|Rugby|York;",
  "375:Hastings|Reading|Spelthorne|Swindon;380:Dacorum|Havant|West Suffolk;385:Brentwood|Colchester|South Gloucestershire|Surrey Heath|Welwyn Hatfield;",
  "390:Maldon|Rother|Warwick|West Oxfordshire;395:Cotswold|Slough;400:Bath and North East Somerset|Oadby and Wigston|Wealden;",
  "405:Arun|Canterbury|Chichester|Lewes;410:Bedford|Chelmsford|Huntingdonshire|Swale;",
  "415:Brighton and Hove|Fareham|Maidstone|Oxford|Vale of White Horse|Windsor and Maidenhead;420:Adur|Cherwell|Gravesham|Medway|Watford|Winchester;",
  "425:Basingstoke and Deane|East Hampshire|Eastleigh;430:Buckinghamshire|Runnymede|West Berkshire;435:Ashford|Braintree|Rochford|Tonbridge and Malling;",
  "440:Central Bedfordshire|Milton Keynes|Three Rivers;445:Hart|Reigate and Banstead|Tunbridge Wells;450:Horsham|South Oxfordshire|Stevenage;",
  "455:South Cambridgeshire;460:Basildon|Hertsmere|Mid Sussex|Waverley;465:North Hertfordshire|Sevenoaks;470:East Hertfordshire|Epping Forest|Tandridge;",
  "475:Uttlesford;480:Epsom and Ewell;485:Wokingham;490:Elmbridge;",
  "L500:Barking and Dagenham|Barnet|Bexley|Brent|Bromley|Croydon|Ealing|Enfield|Haringey|Harrow|Havering|Hillingdon|Hounslow|Kingston upon Thames|Merton|Redbridge|Richmond upon Thames|Sutton|Waltham Forest;",
  "500:Bracknell Forest;505:Cambridge|Guildford;515:St Albans;530:Broxbourne;",
  "L650:Camden|City of London|Greenwich|Hackney|Hammersmith and Fulham|Islington|Kensington and Chelsea|Lambeth|Lewisham|Newham|Southwark|Tower Hamlets|Wandsworth|Westminster",
].join('')
type Council = { cap: number; london: boolean }
const YFH_COUNCILS: Record<string, Council> = {}
for (const group of YFH_CAPS.split(';')) {
  const [head, names] = group.split(':')
  for (const name of names.split('|')) YFH_COUNCILS[name] = { cap: Number(head.replace('L', '')) * 1000, london: head.startsWith('L') }
}
const YFH_NAMES = Object.keys(YFH_COUNCILS).sort((a, b) => a.localeCompare(b, 'en-GB'))

function yourFirstHome(council: Council, price: number, deposit: number, loanPct: number, income: number, ratePct: number, termYears: number, growthPct: number, years: number) {
  const loan = price * loanPct / 100
  const mortgage = Math.max(0, price - loan - deposit)
  const incomeCap = council.london ? YFH.incomeCapLondon : YFH.incomeCap
  const reasons: string[] = []
  if (price > council.cap) reasons.push(`The price is over the ${formatCurrency(council.cap)} cap for this council area.`)
  if (income > incomeCap) reasons.push(`Household income is over the ${formatCurrency(incomeCap)} limit.`)
  if (deposit < price * YFH.minDeposit) reasons.push(`The deposit must be at least 2.5% of the price, ${formatCurrency(price * YFH.minDeposit)}.`)
  if (deposit > price * YFH.maxDeposit) reasons.push(`The deposit can be no more than 15% of the price, ${formatCurrency(price * YFH.maxDeposit)}.`)
  const monthly = monthlyPayment(mortgage, ratePct, termYears)
  const standardMonthly = monthlyPayment(price * 0.95, ratePct, termYears)
  // The loan is a share of the value, so what is repaid moves with the price of the home
  const futureValue = price * Math.pow(1 + growthPct / 100, years)
  const loanRepaid = futureValue * loanPct / 100
  const balance = Math.max(0, balanceAfter(mortgage, ratePct, termYears, years))
  const interestPaid = loan * YFH.year6 * Math.min(1, Math.max(0, years - YFH.freeYears)) + loan * YFH.year7 * Math.max(0, years - 6)
  return { loan, mortgage, incomeCap, reasons, monthly, standardMonthly, interest6: loan * YFH.year6 / 12, interest7: loan * YFH.year7 / 12, sdlt: stampDuty(price), futureValue, loanRepaid, balance, interestPaid, equity: futureValue - loanRepaid - balance }
}

function YourFirstHome() {
  const [area, setArea] = useState('Birmingham')
  const [price, setPrice] = useState('300000')
  const [deposit, setDeposit] = useState('7500')
  const [loanPct, setLoanPct] = useState('20')
  const [income, setIncome] = useState('55000')
  const [rate, setRate] = useState('5')
  const [term, setTerm] = useState('30')
  const [growth, setGrowth] = useState('3')
  const [years, setYears] = useState('7')

  const p = money(price)
  const dp = money(deposit)
  const inc = money(income)
  const rt = Math.min(Math.max(parseFloat(rate) || 0, 0), 15)
  const tm = boundedYears(term, 30, 5, 40)
  const g = Math.min(Math.max(parseFloat(growth) || 0, -10), 15)
  const yr = boundedYears(years, 7, 1, 40)
  const council = YFH_COUNCILS[area]
  const r = yourFirstHome(council, p, dp, Number(loanPct), inc, rt, tm, g, yr)
  const gbp = (n: number) => formatCurrency(Math.round(n))
  const ask = income.trim() === ''
    ? 'Enter the household income to check it against the limits.'
    : r.mortgage > 0 && rate.trim() === '' ? 'Enter the mortgage rate to see the monthly cost and your equity.' : ''

  return (
    <div className="space-y-6">
      <p className="text-sm text-muted-foreground">Your First Home is an equity loan for first-time buyers of new-build homes in England. Applications open in February 2027 and the first sales are due in April 2027. You can <a href="https://www.gov.uk/guidance/pre-register-your-interest-in-your-first-home" target="_blank" rel="noopener noreferrer" className="text-primary underline">pre-register on GOV.UK</a> now.</p>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div><label className="block text-sm font-medium mb-2">Council area of the home</label><select value={area} onChange={(e) => setArea(e.target.value)} className={inputClass} aria-label="Council area of the home">{YFH_NAMES.map((name) => <option key={name} value={name}>{name}</option>)}</select><p className="text-xs text-muted-foreground mt-1">Price cap here: {formatCurrency(council.cap)}</p></div>
        <div><label className="block text-sm font-medium mb-2">Price of the new-build</label><div className="relative"><span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">£</span><input type="text" inputMode="numeric" value={price} onChange={(e) => setPrice(e.target.value)} className={moneyInputClass} aria-label="Price of the new-build" /></div></div>
        <div><label className="block text-sm font-medium mb-2">Your deposit</label><div className="relative"><span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">£</span><input type="text" inputMode="numeric" value={deposit} onChange={(e) => setDeposit(e.target.value)} className={moneyInputClass} aria-label="Your deposit" /></div>{p > 0 && <p className="text-xs text-muted-foreground mt-1">Allowed here: {gbp(p * YFH.minDeposit)} to {gbp(p * YFH.maxDeposit)}</p>}</div>
        <div><label className="block text-sm font-medium mb-2">Government equity loan</label><select value={loanPct} onChange={(e) => setLoanPct(e.target.value)} className={inputClass} aria-label="Government equity loan"><option value="10">10% of the price</option><option value="15">15% of the price</option><option value="20">20% of the price</option></select></div>
        <div><label className="block text-sm font-medium mb-2">Household income (before tax)</label><div className="relative"><span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">£</span><input type="text" inputMode="numeric" value={income} onChange={(e) => setIncome(e.target.value)} className={moneyInputClass} aria-label="Household income before tax" /></div></div>
        <div><label className="block text-sm font-medium mb-2">Mortgage rate (%)</label><input type="number" min="0" max="15" step="0.05" value={rate} onChange={(e) => setRate(e.target.value)} className={inputClass} aria-label="Mortgage rate (%)" /><p className="text-xs text-muted-foreground mt-1">The official example uses 5%. Average two-year fixes were near 6% in December 2026.</p></div>
        <div><label className="block text-sm font-medium mb-2">Mortgage term (years)</label><input type="number" min="5" max="40" value={term} onChange={(e) => setTerm(e.target.value)} className={inputClass} aria-label="Mortgage term (years)" /></div>
        <div><label className="block text-sm font-medium mb-2">House price growth (% a year)</label><input type="number" min="-10" max="15" step="0.5" value={growth} onChange={(e) => setGrowth(e.target.value)} className={inputClass} aria-label="House price growth (% a year)" /></div>
        <div><label className="block text-sm font-medium mb-2">Sell after (years)</label><input type="number" min="1" max="40" value={years} onChange={(e) => setYears(e.target.value)} className={inputClass} aria-label="Sell after (years)" /></div>
      </div>

      {p > 0 && ask && <p className="text-sm text-muted-foreground" role="status">{ask}</p>}
      {p > 0 && !ask && (
        <div className="space-y-4 animate-fade-in-up">
          {r.reasons.length === 0 ? (
            <div className="rounded-xl bg-green-100 dark:bg-green-950 p-3 text-sm text-green-800 dark:text-green-300">Within the published price, income and deposit limits. Full rules come out before applications open, and the lender must still approve the mortgage.</div>
          ) : (
            <div className="rounded-xl bg-destructive/10 p-4 text-sm">
              <p className="font-semibold text-destructive">Outside the published Your First Home limits</p>
              <ul className="list-disc pl-5 mt-1 space-y-1 text-muted-foreground">{r.reasons.map((reason) => <li key={reason}>{reason}</li>)}</ul>
            </div>
          )}
          <div className="rounded-2xl bg-green-100 dark:bg-green-950 p-6 text-center">
            <p className="text-sm text-muted-foreground">Monthly cost in years 1 to 5</p>
            <p className="text-3xl font-bold text-green-700 dark:text-green-400 mt-1">{gbp(r.monthly)}</p>
            <p className="text-sm text-muted-foreground mt-1">A standard 95% mortgage at the same rate: {gbp(r.standardMonthly)}</p>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="rounded-xl bg-muted/50 p-3 text-center"><p className="text-xs text-muted-foreground">Mortgage needed</p><p className="text-lg font-bold">{gbp(r.mortgage)}</p></div>
            <div className="rounded-xl bg-primary/10 p-3 text-center"><p className="text-xs text-muted-foreground">Equity loan ({loanPct}%)</p><p className="text-lg font-bold text-primary">{gbp(r.loan)}</p></div>
            <div className="rounded-xl bg-muted/50 p-3 text-center"><p className="text-xs text-muted-foreground">{p > FTB_MAX_PRICE ? 'Stamp duty (no first-time relief over £500,000)' : 'Stamp duty (first-time buyer)'}</p><p className="text-lg font-bold">{gbp(r.sdlt)}</p></div>
            <div className={`rounded-xl p-3 text-center ${r.mortgage <= inc * INCOME_MULTIPLE ? 'bg-green-100 dark:bg-green-950' : 'bg-destructive/10'}`}><p className="text-xs text-muted-foreground">{r.mortgage <= inc * INCOME_MULTIPLE ? 'Within 4.5× income' : 'Over 4.5× income'}</p><p className="text-sm font-bold">Max: {gbp(inc * INCOME_MULTIPLE)}</p></div>
          </div>
          <table className="w-full text-sm">
            <tbody>
              <tr className="border-b border-border/50"><td className="py-1.5 text-muted-foreground">Year 6: mortgage plus 1.5% loan interest</td><td className="text-right tabular-nums">{gbp(r.monthly + r.interest6)} a month</td></tr>
              <tr className="border-b border-border/50"><td className="py-1.5 text-muted-foreground">Year 7 on: mortgage plus 3% loan interest</td><td className="text-right tabular-nums">{gbp(r.monthly + r.interest7)} a month</td></tr>
              <tr className="border-b border-border/50"><td className="py-1.5 text-muted-foreground">Value after {+yr.toFixed(2)} {yr === 1 ? 'year' : 'years'} at {g}% a year</td><td className="text-right tabular-nums">{gbp(r.futureValue)}</td></tr>
              <tr className="border-b border-border/50"><td className="py-1.5 text-muted-foreground">Equity loan repaid ({loanPct}% of that value)</td><td className="text-right tabular-nums">{gbp(r.loanRepaid)}</td></tr>
              <tr className="border-b border-border/50"><td className="py-1.5 text-muted-foreground">Mortgage still owed</td><td className="text-right tabular-nums">{gbp(r.balance)}</td></tr>
              <tr className="border-b border-border/50"><td className="py-1.5 text-muted-foreground">Loan interest paid by then</td><td className="text-right tabular-nums">{gbp(r.interestPaid)}</td></tr>
              <tr className="font-medium"><td className="py-1.5">Your equity before selling costs</td><td className="text-right tabular-nums">{gbp(r.equity)}</td></tr>
            </tbody>
          </table>
          <p className="rounded-xl border border-border p-4 text-sm text-muted-foreground">Limits are those on GOV.UK on 22 December 2026. The equity loan is a share of the home's value: if the price rises you repay more than you borrowed, and if it falls you repay less. Loan interest does not reduce what you owe. The sums assume no early repayment and the same mortgage rate throughout.</p>
        </div>
      )}
    </div>
  )
}

export default function FirstHomesSchemeCalculator() {
  return (
    <CalcTabs
      label="First-time buyer schemes in England"
      tabs={[
        { id: 'first-homes', label: 'First Homes (30-50% off)', render: () => <FirstHomes /> },
        { id: 'your-first-home', label: 'Your First Home (equity loan)', render: () => <YourFirstHome /> },
      ]}
    />
  )
}
