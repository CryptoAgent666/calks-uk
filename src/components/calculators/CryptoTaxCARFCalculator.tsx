import { useState, useMemo } from 'react'
import { formatCurrency, ukPersonalAllowance, UK_BASIC_BAND } from '@/utils'

const CGT_ALLOWANCE = 3_000
const CGT_BASIC = 0.18
const CGT_HIGHER = 0.24
const PROCEEDS_LIMIT = 50_000 // disposals above this go on a return even with no tax due (SA108 notes)

// Kept as text so that amounts such as 0.005 can be typed
interface Trade { buyPrice: string; sellPrice: string; quantity: string }

const num = (s: string) => Math.max(0, parseFloat(s.replace(/[£,\s]/g, '')) || 0)
// A row counts only once all three boxes are filled: a blank sale price would read as a total loss
const isBlank = (t: Trade) => !t.buyPrice.trim() && !t.sellPrice.trim() && !t.quantity.trim()
const isFull = (t: Trade) => Boolean(t.buyPrice.trim() && t.sellPrice.trim() && t.quantity.trim())
const gainOf = (t: Trade) => (num(t.sellPrice) - num(t.buyPrice)) * num(t.quantity)

function calculate(trades: Trade[], income: number) {
  let totalGains = 0
  let totalLosses = 0
  let proceeds = 0

  trades.filter(isFull).forEach(t => {
    const gain = gainOf(t)
    proceeds += num(t.sellPrice) * num(t.quantity)
    if (gain > 0) totalGains += gain
    else totalLosses += Math.abs(gain)
  })

  const netGain = totalGains - totalLosses
  const taxableGain = Math.max(0, netGain - CGT_ALLOWANCE)
  // Gains sit on top of taxable income. The UK basic-rate band sets the CGT rate, in Scotland too.
  const basicRoom = Math.max(0, UK_BASIC_BAND - Math.max(0, income - ukPersonalAllowance(income)))
  const atBasic = Math.min(taxableGain, basicRoom)
  const atHigher = taxableGain - atBasic
  const cgt = atBasic * CGT_BASIC + atHigher * CGT_HIGHER

  return { totalGains, totalLosses, proceeds, netGain, taxableGain, atBasic, atHigher, cgt, mustReport: totalGains > CGT_ALLOWANCE || proceeds > PROCEEDS_LIMIT }
}

export default function CryptoTaxCARFCalculator() {
  const [trades, setTrades] = useState<Trade[]>([
    { buyPrice: '20000', sellPrice: '35000', quantity: '0.5' },
    { buyPrice: '1500', sellPrice: '2200', quantity: '3' },
  ])
  const [income, setIncome] = useState('35000')

  const addTrade = () => setTrades([...trades, { buyPrice: '', sellPrice: '', quantity: '' }])
  const removeTrade = (i: number) => setTrades(trades.filter((_, idx) => idx !== i))
  const updateTrade = (i: number, field: keyof Trade, value: string) => setTrades(trades.map((t, idx) => idx === i ? { ...t, [field]: value } : t))

  const result = useMemo(() => calculate(trades, num(income)), [trades, income])
  // A blank box is not a 0: the income decides how much of the gain is taxed at 24%
  const needsIncome = income.trim() === '' && result.taxableGain > 0

  const none = !trades.some(isFull)
  const partRows = trades.flatMap((t, i) => (!isFull(t) && !isBlank(t) ? [i + 1] : []))

  const field = (i: number, key: keyof Trade, label: string, width: string) => (
    <label className="flex items-center gap-1"><span className="text-xs text-muted-foreground">{label}</span><input type="text" inputMode="decimal" value={trades[i][key]} onChange={(e) => updateTrade(i, key, e.target.value)} aria-label={`${label}, disposal ${i + 1}`} className={`${width} rounded-lg border border-input bg-background px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring`} /></label>
  )

  return (
    <div className="space-y-6">
      <div><label className="block text-sm font-medium mb-2">Your Income This Tax Year, Before Tax and Without the Gains</label><div className="relative"><span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">£</span><input type="text" inputMode="numeric" value={income} onChange={(e) => setIncome(e.target.value)} className="w-full rounded-xl border border-input bg-background px-8 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring" aria-label="Your Income This Tax Year" /></div></div>
      <div className="flex items-center justify-between gap-3"><h3 className="text-sm font-semibold">Disposals: sales, swaps, spending and gifts</h3><button type="button" onClick={addTrade} className="shrink-0 whitespace-nowrap px-3 py-1.5 rounded-lg bg-primary text-primary-foreground text-sm font-medium">+ Add</button></div>
      <div className="space-y-2">
        {trades.map((t, i) => {
          const gain = gainOf(t)
          return (
            <div key={i} className="flex items-center gap-2 flex-wrap">
              {field(i, 'buyPrice', 'Cost £', 'w-24')}
              {field(i, 'sellPrice', 'Sold £', 'w-24')}
              {field(i, 'quantity', 'Coins', 'w-24')}
              <span className={`text-sm font-medium w-24 text-right ${!isFull(t) ? 'text-muted-foreground' : gain >= 0 ? 'text-green-600' : 'text-destructive'}`}>{isFull(t) ? formatCurrency(gain) : 'Not counted'}</span>
              <button type="button" onClick={() => removeTrade(i)} aria-label={`Remove disposal ${i + 1}`} className="px-2 py-1.5 rounded-lg bg-muted hover:bg-destructive/10 text-xs">x</button>
            </div>
          )
        })}
        {partRows.length > 0 && <p className="text-sm text-muted-foreground" role="status">Disposal {partRows.join(', ')}: fill in the cost, the price and the number of coins. A row counts once all three are there. Type 0 if the coins cost you nothing.</p>}
        <p className="text-xs text-muted-foreground">Prices are per coin, in pounds. For the cost, use the average cost of your pool of that coin, or the price you paid for coins bought the same day or in the 30 days after the sale. Add buying fees to the cost and take selling fees off the price. For a swap, a payment or a gift, the price is what the coin was worth that day. Leave out gifts to your husband, wife, civil partner or a charity, and moves between your own wallets.</p>
      </div>

      <div className="space-y-4 animate-fade-in-up">
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="rounded-xl bg-green-100 dark:bg-green-950 p-3 text-center"><p className="text-xs text-muted-foreground">Total Gains</p><p className="text-lg font-bold text-green-700 dark:text-green-400">{formatCurrency(result.totalGains)}</p></div>
          <div className="rounded-xl bg-destructive/10 p-3 text-center"><p className="text-xs text-muted-foreground">Total Losses</p><p className="text-lg font-bold text-destructive">{formatCurrency(result.totalLosses)}</p></div>
          <div className="rounded-xl bg-muted/50 p-3 text-center"><p className="text-xs text-muted-foreground">Total Proceeds</p><p className="text-lg font-bold">{formatCurrency(result.proceeds)}</p></div>
          <div className="rounded-xl bg-muted/50 p-3 text-center"><p className="text-xs text-muted-foreground">Taxable (after £{CGT_ALLOWANCE.toLocaleString('en-GB')})</p><p className="text-lg font-bold">{formatCurrency(result.taxableGain)}</p></div>
        </div>
        <div className="rounded-2xl bg-primary/10 p-6 text-center">
          <p className="text-sm text-muted-foreground">Capital Gains Tax for 2026/27</p>
          {none
            ? <p className="text-sm text-muted-foreground mt-1">Fill in at least one disposal to see the tax.</p>
            : needsIncome
            ? <p className="text-sm text-muted-foreground mt-1" role="status">Enter your income to see the tax. Type 0 if you have none.</p>
            : <p className="text-3xl font-bold text-primary mt-1">{formatCurrency(result.cgt)}</p>}
          {result.taxableGain > 0 && !needsIncome && <p className="text-sm text-muted-foreground mt-1">{formatCurrency(result.atBasic)} at 18% and {formatCurrency(result.atHigher)} at 24%</p>}
          <p className="text-xs text-muted-foreground mt-1">The rates, the allowance and the income bands were the same in 2025/26.</p>
        </div>
        <div className="rounded-xl border border-border p-4 text-sm text-muted-foreground">
          <p>{none
            ? 'Once a disposal is filled in, this box says whether you have to report it to HMRC.'
            : result.taxableGain > 0
            ? 'You have tax to pay, so these disposals need to be reported to HMRC.'
            : result.totalGains > CGT_ALLOWANCE
            ? 'No tax is due, but only because of your losses, and a loss counts only once you have claimed it. Put the gains and the losses on your tax return or, if you do not file one, write to HMRC, within 4 years of the end of the tax year.'
            : result.mustReport
            ? 'No tax is due. If you are registered for Self Assessment you still report these disposals, because your proceeds are over £50,000. If you are not registered, you report only to claim a loss.'
            : 'On these figures alone you do not have to report, unless you want to claim a loss or have other gains this tax year.'}</p>
          {!none && result.netGain > 0 && <p className="mt-2">This counts only the disposals above. The £3,000 allowance covers all your gains in the year, so if shares or other assets have used it, up to {formatCurrency(Math.min(result.netGain, CGT_ALLOWANCE))} more of this gain is taxed: {formatCurrency(Math.min(result.netGain, CGT_ALLOWANCE) * CGT_BASIC)} at 18% or {formatCurrency(Math.min(result.netGain, CGT_ALLOWANCE) * CGT_HIGHER)} at 24%. Other gains can also use up your 18% band.{result.netGain > CGT_ALLOWANCE ? ' Unused losses from earlier years, if you have claimed them, can bring the gain down to £3,000.' : ''}</p>}
        </div>
        <div className="rounded-xl bg-orange-100 dark:bg-orange-950 p-4 text-sm text-orange-800 dark:text-orange-300">
          <p className="font-medium">CARF reporting</p>
          <p>UK platforms have collected your details and transaction totals since 1 January 2026 and send HMRC the first report by 31 May 2027. They report values and numbers of coins, not your gain, so you still work out and declare the tax yourself.</p>
        </div>
      </div>
    </div>
  )
}
