import { useState, useMemo } from 'react'
import { formatCurrency, formatPercent, ukPersonalAllowance, UK_BASIC_BAND } from '@/utils'

// CGT 2026/27 — rates increased from 30 October 2024 Budget
const ANNUAL_EXEMPT = 3_000
const CGT_BASIC = 0.18      // 18% from Oct 2024 (was 10%)
const CGT_HIGHER = 0.24     // 24% from Oct 2024 (was 20%)
const CGT_PROPERTY_BASIC = 0.18
const CGT_PROPERTY_HIGHER = 0.24

// Business Asset Disposal Relief: 18% on up to £1m of qualifying gains in a lifetime (2026/27)
const BADR_RATE = 0.18
const BADR_LIFETIME_LIMIT = 1_000_000

type AssetType = 'shares' | 'property' | 'business'

function calculate(gain: number, income: number, assetType: AssetType) {
  const taxableGain = Math.max(0, gain - ANNUAL_EXEMPT)
  if (taxableGain <= 0) return { gain, taxableGain: 0, cgt: 0, effectiveRate: 0, basicRateTax: 0, higherRateTax: 0 }

  if (assetType === 'business') {
    // The relieved gain uses up the basic rate band first, so anything over the limit is taxed at 24%.
    // The exempt amount goes against that part first, where it saves most (gov.uk).
    const higherPart = Math.max(0, gain - BADR_LIFETIME_LIMIT - ANNUAL_EXEMPT)
    const basicRateTax = (taxableGain - higherPart) * BADR_RATE
    const higherRateTax = higherPart * CGT_HIGHER
    const cgt = basicRateTax + higherRateTax
    return { gain, taxableGain, cgt, effectiveRate: (cgt / gain) * 100, basicRateTax, higherRateTax }
  }

  const basicRate = assetType === 'property' ? CGT_PROPERTY_BASIC : CGT_BASIC
  const higherRate = assetType === 'property' ? CGT_PROPERTY_HIGHER : CGT_HIGHER

  // Remaining basic rate band, measured in TAXABLE income. Gains can only use
  // the part of the £37,700 band that taxable income (income less the Personal
  // Allowance, tapered above £100,000) has not filled. Unused Personal Allowance
  // cannot be set against gains, so "£50,270 minus income" over-widens the 18%
  // band for anyone earning under £12,570.
  const taxableIncome = Math.max(0, income - ukPersonalAllowance(income))
  const remainingBasic = Math.max(0, UK_BASIC_BAND - taxableIncome)
  const gainAtBasic = Math.min(taxableGain, remainingBasic)
  const gainAtHigher = taxableGain - gainAtBasic

  const basicRateTax = gainAtBasic * basicRate
  const higherRateTax = gainAtHigher * higherRate
  const cgt = basicRateTax + higherRateTax

  return { gain, taxableGain, cgt, effectiveRate: gain > 0 ? (cgt / gain) * 100 : 0, basicRateTax, higherRateTax }
}

export default function CapitalGainsTaxCalculator() {
  const [gain, setGain] = useState('20000')
  const [income, setIncome] = useState('35000')
  const [assetType, setAssetType] = useState<AssetType>('shares')

  const g = parseFloat(gain.replace(/[£,\s]/g, '')) || 0
  const inc = parseFloat(income.replace(/[£,\s]/g, '')) || 0
  const result = useMemo(() => calculate(g, inc, assetType), [g, inc, assetType])
  // A blank box is not a 0: the income decides how much of the gain is taxed at 24%
  const needsIncome = income.trim() === '' && assetType !== 'business' && result.taxableGain > 0

  return (
    <div className="space-y-6">
      <div>
        <label className="block text-sm font-medium mb-2">Asset Type</label>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
          {([{ v: 'shares' as AssetType, l: 'Shares & Investments', d: '18% / 24%' }, { v: 'property' as AssetType, l: 'Residential Property', d: '18% / 24%' }, { v: 'business' as AssetType, l: 'Business Sale with Relief', d: '18% on up to £1m' }]).map((o) => (
            <button aria-pressed={assetType === o.v} key={o.v} onClick={() => setAssetType(o.v)} className={`px-4 py-3 rounded-xl text-sm text-left transition-colors border ${assetType === o.v ? 'bg-primary text-primary-foreground border-primary' : 'bg-muted border-border hover:bg-accent'}`}>
              <div className="font-medium">{o.l}</div>
              <div className={`text-xs ${assetType === o.v ? 'text-primary-foreground' : 'text-muted-foreground'}`}>{o.d}</div>
            </button>
          ))}
        </div>
        {assetType === 'business' && <p className="text-xs text-muted-foreground mt-2">Business Asset Disposal Relief, if you have used none of the £1m lifetime limit. You must have owned the business for at least 2 years, and letting property does not count as one. For company shares, it must be a trading company where you worked and held at least 5% of the shares and votes for those 2 years. Shares from an EMI scheme have their own rules. If you do not qualify, choose Shares &amp; Investments.</p>}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label htmlFor="cgt-gain" className="block text-sm font-medium mb-2">Capital Gain</label>
          <div className="relative">
            <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">£</span>
            <input id="cgt-gain" type="text" inputMode="numeric" value={gain} onChange={(e) => setGain(e.target.value)} placeholder="20,000" className="w-full rounded-xl border border-input bg-background px-8 py-3 text-lg font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Capital Gain" aria-describedby="cgt-gain-hint" />
          </div>
          <p id="cgt-gain-hint" className="text-xs text-muted-foreground mt-1">Sale price less what you paid and the costs of buying, selling and improving, after losses. Leave out anything held in an ISA or a pension: those gains are tax-free. To work it out, use the <a href="/calculator/cgt-on-shares-calculator/" className="text-primary underline">shares</a> or <a href="/calculator/property-cgt-calculator/" className="text-primary underline">property</a> calculator.</p>
        </div>
        <div>
          <label htmlFor="cgt-income" className="block text-sm font-medium mb-2">Annual Income (for rate band)</label>
          <div className="relative">
            <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">£</span>
            <input id="cgt-income" type="text" inputMode="numeric" value={income} onChange={(e) => setIncome(e.target.value)} placeholder="35,000" className="w-full rounded-xl border border-input bg-background px-8 py-3 text-lg font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Annual Income (for rate band)" aria-describedby="cgt-income-hint" />
          </div>
          <p id="cgt-income-hint" className="text-xs text-muted-foreground mt-1">Total taxable income before the Personal Allowance. Personal pension contributions and Gift Aid widen your basic rate band, so deduct their gross amount. Scottish taxpayers use these UK bands for gains.</p>
        </div>
      </div>

      {g > 0 && (
        <div className="space-y-4 animate-fade-in-up">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="rounded-xl bg-muted/50 p-4"><p className="text-xs text-muted-foreground">Total Gain</p><p className="text-base sm:text-lg font-bold break-words">{formatCurrency(result.gain)}</p></div>
            <div className="rounded-xl bg-muted/50 p-4"><p className="text-xs text-muted-foreground">Annual Exempt (£{ANNUAL_EXEMPT.toLocaleString('en-GB')})</p><p className="text-lg font-bold text-green-600">-{formatCurrency(Math.min(g, ANNUAL_EXEMPT))}</p></div>
            {!needsIncome && <>
              <div className="rounded-xl bg-destructive/10 p-4"><p className="text-xs text-muted-foreground">CGT to Pay</p><p className="text-base sm:text-lg font-bold text-destructive break-words">{formatCurrency(result.cgt)}</p></div>
              <div className="rounded-xl bg-muted/50 p-4"><p className="text-xs text-muted-foreground">Effective Rate</p><p className="text-lg font-bold">{formatPercent(result.effectiveRate)}</p></div>
            </>}
          </div>
          {needsIncome && <p className="text-sm text-muted-foreground" role="status">Enter your annual income to see the tax. Type 0 if you have none.</p>}

          {result.taxableGain > 0 && !needsIncome && (
            <div className="rounded-xl border border-border p-4 text-sm space-y-1">
              <p><span className="font-medium">Taxable gain:</span> {formatCurrency(result.taxableGain)}</p>
              {result.basicRateTax > 0 && <p><span className="font-medium">At 18% ({assetType === 'business' ? 'Business Asset Disposal Relief' : 'basic rate'}):</span> {formatCurrency(result.basicRateTax)}</p>}
              {result.higherRateTax > 0 && <p><span className="font-medium">At 24% ({assetType === 'business' ? 'over the £1m limit' : 'higher rate'}):</span> {formatCurrency(result.higherRateTax)}</p>}
            </div>
          )}
        </div>
      )}
    </div>
  )
}
