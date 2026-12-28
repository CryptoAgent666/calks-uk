import { useState, useMemo } from 'react'
import { formatCurrency, formatPercent, ukPersonalAllowance, UK_BASIC_BAND } from '@/utils'

const CGT_ALLOWANCE = 3_000
const RESIDENTIAL_BASIC = 0.18
const RESIDENTIAL_HIGHER = 0.24
/** Final period of ownership that always qualifies once the home was your main residence. */
const FINAL_PERIOD_MONTHS = 9
/** The final period if it is your only home and you are disabled or in long-term residential care (gov.uk/tax-sell-home). */
const FINAL_PERIOD_CARE_MONTHS = 36

function calculate(purchasePrice: number, salePrice: number, costs: number, improvements: number, otherIncome: number, isMainHome: boolean, yearsOwned: number, yearsLived: number, livedUntilSale: boolean, finalMonths: number, losses: number) {
  const lived = isMainHome ? Math.min(Math.max(0, yearsLived), Math.max(0, yearsOwned)) : 0
  if (isMainHome && yearsOwned > 0 && yearsLived >= yearsOwned) return { exempt: true as const, reason: 'Private Residence Relief: fully exempt' }

  const gain = salePrice - purchasePrice - costs - improvements
  if (gain <= 0) return { exempt: true as const, reason: gain === 0 ? 'No gain, so no tax' : `No gain, so no tax: a loss of ${formatCurrency(-gain)}${isMainHome ? '' : '. Report it to HMRC within 4 years of the end of the tax year and you can set it against other gains'}` }

  // Partial Private Residence Relief. The final period (9 or 36 months) always counts once the
  // property has been your main home. If you lived there up to the sale they
  // already fall inside the occupation period, so they are not added twice.
  // Years can be entered with decimals (2.5 = 2 years 6 months); relief is worked in whole months.
  let pprRelief = 0
  let pprMonths = 0
  const totalMonths = Math.round(yearsOwned * 12)
  if (totalMonths > 0 && lived > 0) {
    const occupied = Math.round(lived * 12)
    pprMonths = livedUntilSale ? Math.max(occupied, finalMonths) : occupied + finalMonths
    pprMonths = Math.min(pprMonths, totalMonths)
    pprRelief = gain * (pprMonths / totalMonths)
  }

  const gainAfterRelief = gain - pprRelief
  // Losses come off before the annual exemption. Losses brought forward only have to bring the gain down
  // to the exemption, which leaves the same taxable gain.
  const lossesUsed = Math.min(Math.max(0, losses), gainAfterRelief)
  const gainAfterLosses = gainAfterRelief - lossesUsed
  const allowanceUsed = Math.min(CGT_ALLOWANCE, gainAfterLosses)
  const taxableGain = Math.max(0, gainAfterLosses - CGT_ALLOWANCE)

  // Gains sit on top of taxable income. The basic rate band is £37,700 of
  // taxable income, so the room left is £37,700 minus income after the
  // (tapered) Personal Allowance. Unused allowance cannot be set against gains.
  const taxableIncome = Math.max(0, otherIncome - ukPersonalAllowance(otherIncome))
  const remainingBasic = Math.max(0, UK_BASIC_BAND - taxableIncome)
  const gainAtBasic = Math.min(taxableGain, remainingBasic)
  const gainAtHigher = taxableGain - gainAtBasic
  const cgt = gainAtBasic * RESIDENTIAL_BASIC + gainAtHigher * RESIDENTIAL_HIGHER

  return { exempt: false as const, gain, pprRelief, pprMonths, totalMonths, lossesUsed, allowanceUsed, taxableGain, gainAtBasic, gainAtHigher, cgt, effectiveRate: gain > 0 ? (cgt / gain) * 100 : 0 }
}

export default function PropertyCGTCalculator() {
  const [purchase, setPurchase] = useState('')
  const [sale, setSale] = useState('')
  const [costs, setCosts] = useState('5000')
  const [improvements, setImprovements] = useState('0')
  const [losses, setLosses] = useState('0')
  const [income, setIncome] = useState('40000')
  const [mainHome, setMainHome] = useState(false)
  const [yearsOwned, setYearsOwned] = useState('10')
  const [yearsLived, setYearsLived] = useState('0')
  const [livedUntilSale, setLivedUntilSale] = useState('no')

  const p = parseFloat(purchase.replace(/[£,\s]/g, '')) || 0
  const s = parseFloat(sale.replace(/[£,\s]/g, '')) || 0
  const c = parseFloat(costs.replace(/[£,\s]/g, '')) || 0
  const imp = parseFloat(improvements.replace(/[£,\s]/g, '')) || 0
  const loss = parseFloat(losses.replace(/[£,\s]/g, '')) || 0
  const inc = parseFloat(income.replace(/[£,\s]/g, '')) || 0
  const yo = Math.max(0, parseFloat(yearsOwned) || 0)
  const yl = Math.max(0, parseFloat(yearsLived) || 0)
  // The years decide the relief, but only when there is a gain to relieve
  const needsYears = mainHome && (yo === 0 || yl === 0) && s - p - c - imp > 0
  const untilSale = livedUntilSale === 'yes'
  const noIncome = income.trim() === ''
  const finalMonths = livedUntilSale === 'care' ? FINAL_PERIOD_CARE_MONTHS : FINAL_PERIOD_MONTHS
  const result = useMemo(() => calculate(p, s, c, imp, inc, mainHome, yo, yl, untilSale, finalMonths, loss), [p, s, c, imp, inc, mainHome, yo, yl, untilSale, finalMonths, loss])

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <div><label className="block text-sm font-medium mb-2">Purchase Price</label><div className="relative"><span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">£</span><input type="text" inputMode="numeric" value={purchase} onChange={(e) => setPurchase(e.target.value)} placeholder="200,000" className="w-full rounded-xl border border-input bg-background px-8 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Purchase Price" /></div></div>
        <div><label className="block text-sm font-medium mb-2">Sale Price</label><div className="relative"><span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">£</span><input type="text" inputMode="numeric" value={sale} onChange={(e) => setSale(e.target.value)} placeholder="350,000" className="w-full rounded-xl border border-input bg-background px-8 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Sale Price" /></div></div>
        <div><label className="block text-sm font-medium mb-2">Buying/Selling Costs</label><div className="relative"><span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">£</span><input type="text" inputMode="numeric" value={costs} onChange={(e) => setCosts(e.target.value)} className="w-full rounded-xl border border-input bg-background px-8 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Buying/Selling Costs" /></div></div>
        <div><label className="block text-sm font-medium mb-2">Improvements</label><div className="relative"><span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">£</span><input type="text" inputMode="numeric" value={improvements} onChange={(e) => setImprovements(e.target.value)} className="w-full rounded-xl border border-input bg-background px-8 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Improvements" /></div></div>
        <div><label className="block text-sm font-medium mb-2">Capital Losses</label><div className="relative"><span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">£</span><input type="text" inputMode="numeric" value={losses} onChange={(e) => setLosses(e.target.value)} className="w-full rounded-xl border border-input bg-background px-8 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Capital Losses" /></div></div>
        <div><label className="block text-sm font-medium mb-2">Other Income</label><div className="relative"><span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">£</span><input type="text" inputMode="numeric" value={income} onChange={(e) => setIncome(e.target.value)} className="w-full rounded-xl border border-input bg-background px-8 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Other Income" /></div></div>
        <div><label className="block text-sm font-medium mb-2">Years Owned</label><input type="number" min="0" max="50" step="any" value={yearsOwned} onChange={(e) => setYearsOwned(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Years Owned" /></div>
      </div>
      <label className="flex items-center gap-3 cursor-pointer"><input type="checkbox" checked={mainHome} onChange={(e) => setMainHome(e.target.checked)} className="h-5 w-5 rounded border-border" /><span className="text-sm">I lived in it as my main home at some point (Private Residence Relief)</span></label>
      <p className="text-xs text-muted-foreground">Did not buy it? As the purchase price enter the value for Inheritance Tax (or the market value at the date of death) if you inherited it, also from a husband, wife or civil partner. Enter the market value on the day if it was a gift, or what your husband, wife or civil partner paid if they gave it to you in their lifetime. A non-UK resident who owned it at 5 April 2015 can enter its value on that date and count the years from then. Other income is this year&apos;s income before tax and before the Personal Allowance. Capital losses are losses on other assets this year, or earlier ones you have reported to HMRC.</p>
      <p className="text-xs text-muted-foreground">Own it jointly? Enter your own share of the prices, costs and improvements: each owner works out the tax on their share, with their own £3,000 exemption and their own income. Years can include months as decimals (2.5 = 2 years 6 months).</p>
      {mainHome && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div><label className="block text-sm font-medium mb-2">Years Lived In as Main Home</label><input type="number" min="0" max="50" step="any" value={yearsLived} onChange={(e) => setYearsLived(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Years Lived In as Main Home" /></div>
          <div><label className="block text-sm font-medium mb-2">Did You Live There Until the Sale?</label><select value={livedUntilSale} onChange={(e) => setLivedUntilSale(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring" aria-label="Did You Live There Until the Sale?"><option value="no">No, I moved out before selling</option><option value="care">No: I am disabled or in long-term care, and it is my only home</option><option value="yes">Yes, it was my home up to the sale</option></select></div>
        </div>
      )}

      {/* A blank box is not a 0: the income decides how much of the gain is taxed at 24% */}
      {p > 0 && s > 0 && needsYears && <p className="text-sm text-muted-foreground" role="status">{yo === 0 ? 'Enter the years you owned it to work out the relief.' : 'Enter the years you lived in it as your main home to work out the relief. Months can be decimals: 0.5 is 6 months.'}</p>}
      {p > 0 && s > 0 && !needsYears && (
        <div className="space-y-4 animate-fade-in-up">
          {result.exempt ? (
            <div className="rounded-2xl bg-green-100 dark:bg-green-950 p-6 text-center"><p className="text-lg font-bold text-green-700 dark:text-green-400">{result.reason}</p></div>
          ) : (
            <>
              {noIncome && result.taxableGain > 0 ? <p className="text-sm text-muted-foreground" role="status">Enter your other income for the tax year to see the tax. Type 0 if you have none.</p> : <div className="rounded-2xl bg-destructive/10 p-6 text-center">
                <p className="text-sm text-muted-foreground">Capital Gains Tax on Property</p>
                <p className="text-3xl font-bold text-destructive mt-1">{formatCurrency(result.cgt)}</p>
                <p className="text-sm text-muted-foreground mt-1">Effective rate: {formatPercent(result.effectiveRate)}</p>
              </div>}
              <table className="w-full text-sm">
                <tbody>
                  <tr className="border-b border-border/50"><td className="py-2">Total Gain</td><td className="text-right tabular-nums">{formatCurrency(result.gain)}</td></tr>
                  {result.pprRelief > 0 && <tr className="border-b border-border/50"><td className="py-2 text-green-600">Private Residence Relief ({result.pprMonths} of {result.totalMonths} months)</td><td className="text-right tabular-nums text-green-600">-{formatCurrency(result.pprRelief)}</td></tr>}
                  {result.lossesUsed > 0 && <tr className="border-b border-border/50"><td className="py-2 text-green-600">Capital losses</td><td className="text-right tabular-nums text-green-600">-{formatCurrency(result.lossesUsed)}</td></tr>}
                  <tr className="border-b border-border/50"><td className="py-2 text-green-600">Annual Exempt (£{CGT_ALLOWANCE.toLocaleString('en-GB')})</td><td className="text-right tabular-nums text-green-600">-{formatCurrency(result.allowanceUsed)}</td></tr>
                  <tr className="border-b border-border/50"><td className="py-2">Taxable Gain</td><td className="text-right tabular-nums">{formatCurrency(result.taxableGain)}</td></tr>
                  {!noIncome && result.gainAtBasic > 0 && <tr className="border-b border-border/50"><td className="py-2">At 18% ({formatCurrency(result.gainAtBasic)})</td><td className="text-right tabular-nums">{formatCurrency(result.gainAtBasic * RESIDENTIAL_BASIC)}</td></tr>}
                  {!noIncome && result.gainAtHigher > 0 && <tr className="border-b border-border/50"><td className="py-2">At 24% ({formatCurrency(result.gainAtHigher)})</td><td className="text-right tabular-nums">{formatCurrency(result.gainAtHigher * RESIDENTIAL_HIGHER)}</td></tr>}
                  {!(noIncome && result.taxableGain > 0) && <tr className="font-semibold"><td className="py-2 text-destructive">CGT (18%/24%)</td><td className="text-right tabular-nums text-destructive">{formatCurrency(result.cgt)}</td></tr>}
                </tbody>
              </table>
              <div className="rounded-xl border border-border p-4 text-sm text-muted-foreground">
                <p>CGT on property: 18% on the part of the gain inside your unused basic rate band, 24% above it. If there is tax to pay, report and pay within 60 days of completion; a non-UK resident must report even if there is none. The last 9 months of ownership always count for relief if the property was your main home at some point (36 months if it is your only home and you are disabled or in long-term residential care). Letting Relief, which now applies only where you shared the home with a tenant, is not included, and nor are absences that still qualify for relief: up to 3 years for any reason, up to 4 years living away for work in the UK and any period working abroad, provided you lived there before and afterwards unless your work prevented it. Gift Aid donations and pension contributions paid net of basic-rate relief widen your basic rate band, so more of the gain can fall at 18% than shown here. Losses from earlier years only need to bring the gain down to £3,000, so any left over can be carried forward.</p>
              </div>
            </>
          )}
        </div>
      )}
    </div>
  )
}
