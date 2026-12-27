import { useState } from 'react'
import { formatCurrency, typedNumber, ukCorporationTax, ukPersonalAllowance } from '@/utils'
import { class4WithAnnualMaximum } from '@/utils/class4'
import { incomeTaxFor, type TaxRegion } from '@/data/scottish-income-tax'

const AIA_LIMIT = 1_000_000 // for a 12-month accounting period; scaled by length for a shorter one
const WDA_MAIN = 0.14 // main pool from April 2026
const WDA_SPECIAL = 0.06

type BusinessType = 'company' | 'unincorporated'
type AssetType = 'main' | 'special'
type Bought = '2026' | '2027'

/**
 * Year-one relief on plant and machinery (2026/27).
 * The first £1M gets the AIA at 100%. Spend above that gets, if new and unused:
 * companies, full expensing (100%) on main-rate assets or the 50% FYA on
 * special-rate assets; sole traders and partnerships, the FYA on main-rate
 * assets (40% from 1 January 2026, 50% from 1 January 2027 in Finance Bill 2026-27).
 * Where an FYA is claimed the balance goes into the pool and earns writing down
 * allowances from the next period. Anything else goes straight into the pool at
 * 14% (main) or 6% (special). The AIA limit and the writing down rates are scaled
 * for a period shorter than 12 months; first-year allowances are not.
 */
function calculateRelief(spending: number, businessType: BusinessType, assetType: AssetType, isNew: boolean, months: number, bought: Bought) {
  const limit = AIA_LIMIT * months / 12
  const aiaClaimable = Math.min(spending, limit)
  const remainder = spending - aiaClaimable
  const mainFya = bought === '2027' ? 50 : 40

  let remainderRate = (assetType === 'main' ? WDA_MAIN : WDA_SPECIAL) * months / 12
  let remainderLabel = `Writing down allowance (${assetType === 'main' ? 14 : 6}% a year)`
  if (isNew && businessType === 'company' && assetType === 'main') {
    remainderRate = 1
    remainderLabel = 'Full expensing (100%)'
  } else if (isNew && businessType === 'company') {
    remainderRate = 0.5
    remainderLabel = 'First-year allowance (50%)'
  } else if (isNew && assetType === 'main') {
    remainderRate = mainFya / 100
    remainderLabel = `First-year allowance (${mainFya}%)`
  }

  const reliefOnRemainder = remainder * remainderRate
  const totalRelief = aiaClaimable + reliefOnRemainder
  return { limit, aiaClaimable, remainder, remainderLabel, reliefOnRemainder, totalRelief, leftInPool: spending - totalRelief }
}

// Tax on the profit, so the saving is the difference between two bills and crosses every band correctly.
// Company: the £50,000 and £250,000 limits shrink with the period. Sole trader or partner: Income Tax
// on profit plus other income, and Class 4 National Insurance on the profit, held to the yearly maximum
// if the reader also pays National Insurance on a salary.
const companyTax = (profit: number, months: number) => ukCorporationTax(profit * 12 / months) * months / 12
const personalTax = (profit: number, salary: number, other: number, region: TaxRegion) => incomeTaxFor(region, profit + salary + other) + class4WithAnnualMaximum(profit, salary).class4

const moneyClass = 'w-full rounded-xl border border-input bg-background px-8 py-3 text-lg font-medium focus:outline-none focus:ring-2 focus:ring-ring'
const selectClass = 'w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring'

const Money = ({ label, value, onChange, hint }: { label: string; value: string; onChange: (v: string) => void; hint?: string }) => (
  <div><label className="block text-sm font-medium mb-2">{label}</label><div className="relative"><span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">£</span><input type="text" inputMode="numeric" value={value} onChange={(e) => onChange(e.target.value)} className={moneyClass} aria-label={label} /></div>{hint && <p className="text-xs text-muted-foreground mt-1">{hint}</p>}</div>
)

export default function AnnualInvestmentAllowanceCalculator() {
  const [spending, setSpending] = useState('80000')
  const [profitText, setProfitText] = useState('150000')
  const [salaryText, setSalaryText] = useState('0')
  const [otherText, setOtherText] = useState('0')
  const [businessType, setBusinessType] = useState<BusinessType>('company')
  const [region, setRegion] = useState<TaxRegion>('ruk')
  const [assetType, setAssetType] = useState<AssetType>('main')
  const [isNew, setIsNew] = useState(true)
  const [monthsText, setMonthsText] = useState('12')
  const [bought, setBought] = useState<Bought>('2026')

  const isCompany = businessType === 'company'
  const s = Math.max(0, typedNumber(spending))
  const profit = Math.max(0, typedNumber(profitText))
  const salary = isCompany ? 0 : Math.max(0, typedNumber(salaryText))
  const other = isCompany ? 0 : Math.max(0, typedNumber(otherText))
  const months = Math.min(12, Math.max(1, Math.round(parseFloat(monthsText) || 12)))
  const result = calculateRelief(s, businessType, assetType, isNew, months, bought)

  const used = Math.min(result.totalRelief, profit)
  const loss = result.totalRelief - used
  const tax = (p: number) => isCompany ? companyTax(p, months) : personalTax(p, salary, other, region)
  const taxBefore = tax(profit)
  const taxAfter = tax(profit - used)
  const taxSaving = taxBefore - taxAfter
  // The part of the claim that only removes profit already covered by the Personal Allowance
  const incomeAfter = profit - used + salary + other
  const insideAllowance = isCompany ? 0 : Math.min(used, Math.max(0, ukPersonalAllowance(incomeAfter) - incomeAfter))
  const datesMatter = !isCompany && assetType === 'main' && isNew && result.remainder > 0

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <Money label="Capital Spending (plant & machinery)" value={spending} onChange={setSpending} />
        <div><label className="block text-sm font-medium mb-2">Business Type</label><select value={businessType} onChange={(e) => setBusinessType(e.target.value as BusinessType)} className={selectClass} aria-label="Business Type"><option value="company">Limited company</option><option value="unincorporated">Sole trader or partner</option></select></div>
        <Money label="Taxable Profit Before This Claim" value={profitText} onChange={setProfitText} hint={isCompany ? 'For the accounting period' : 'For the tax year. In a partnership, type your share of the profit and of the spending'} />
        {!isCompany && <Money label="Salary From a Job" value={salaryText} onChange={setSalaryText} hint="Before tax. It can cap your Class 4 National Insurance" />}
        {!isCompany && <Money label="Other Income (pension, rent)" value={otherText} onChange={setOtherText} />}
        {!isCompany && <div><label className="block text-sm font-medium mb-2">Where You Pay Income Tax</label><select value={region} onChange={(e) => setRegion(e.target.value as TaxRegion)} className={selectClass} aria-label="Where You Pay Income Tax"><option value="ruk">England, Wales or Northern Ireland</option><option value="scotland">Scotland</option></select></div>}
        <div><label className="block text-sm font-medium mb-2">Asset Type</label><select value={assetType} onChange={(e) => setAssetType(e.target.value as AssetType)} className={selectClass} aria-label="Asset Type"><option value="main">Main rate (machinery, vans, IT)</option><option value="special">Special rate (integral features)</option></select></div>
        <div><label className="block text-sm font-medium mb-2">Accounting Period (months)</label><input type="number" min="1" max="12" value={monthsText} onChange={(e) => setMonthsText(e.target.value)} className={selectClass} aria-label="Accounting Period (months)" /></div>
        {datesMatter && <div><label className="block text-sm font-medium mb-2">When You Bought It</label><select value={bought} onChange={(e) => setBought(e.target.value as Bought)} className={selectClass} aria-label="When You Bought It"><option value="2026">In 2026 (40%)</option><option value="2027">From January 2027 (50%)</option></select><p className="text-xs text-muted-foreground mt-1">The 50% rate is for spending from 1 January 2027. It is in the Finance Bill and not yet law</p></div>}
      </div>
      <label className="flex items-center gap-3 cursor-pointer"><input type="checkbox" checked={isNew} onChange={(e) => setIsNew(e.target.checked)} className="h-5 w-5 rounded border-border" /><span className="text-sm">Assets are new and unused (needed for full expensing and first-year allowances, not for the AIA)</span></label>

      {s > 0 && profitText.trim() !== '' && (
        <div className="space-y-4 animate-fade-in-up">
          <div className="rounded-2xl bg-green-100 dark:bg-green-950 p-6 text-center">
            <p className="text-sm text-muted-foreground">Tax Saving (year 1)</p>
            <p className="text-3xl font-bold text-green-700 dark:text-green-400 mt-1">{formatCurrency(taxSaving)}</p>
            <p className="text-sm text-muted-foreground mt-1">{(taxSaving / s * 100).toFixed(1)}% of the cost. {isCompany ? 'Corporation Tax falls' : 'Income Tax and Class 4 NI fall'} from {formatCurrency(taxBefore)} to {formatCurrency(taxAfter)}</p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="rounded-xl bg-muted/50 p-3 text-center"><p className="text-xs text-muted-foreground">AIA Claimed (100%)</p><p className="text-lg font-bold">{formatCurrency(result.aiaClaimable)}</p></div>
            <div className="rounded-xl bg-muted/50 p-3 text-center"><p className="text-xs text-muted-foreground">Above {formatCurrency(result.limit)}: {result.remainderLabel}</p><p className="text-lg font-bold">{formatCurrency(result.reliefOnRemainder)}</p></div>
            <div className="rounded-xl bg-muted/50 p-3 text-center"><p className="text-xs text-muted-foreground">Total Relief (year 1)</p><p className="text-lg font-bold">{formatCurrency(result.totalRelief)}</p></div>
          </div>
          {loss > 0 && <p className="rounded-xl border border-border p-3 text-sm">The allowances are {formatCurrency(loss)} more than the profit. That part becomes a loss, and is not in the saving above. {isCompany ? 'You can carry it forward or back.' : 'You can set it against your other income of the same tax year or the year before, within limits, or carry it forward.'}</p>}
          {insideAllowance > 0 && <p className="rounded-xl border border-border p-3 text-sm">{formatCurrency(insideAllowance)} of the claim only removes profit your Personal Allowance already covers, so it saves no Income Tax. You can claim less AIA and put the rest in the pool for later years.</p>}
          {result.leftInPool > 0 && <p className="text-sm text-muted-foreground">{formatCurrency(result.leftInPool)} goes into the {assetType === 'main' ? 'main pool (14% a year on the reducing balance, planned to be 12% for periods beginning on or after 1 April 2027 for Corporation Tax or 6 April 2027 for Income Tax)' : 'special rate pool (6% a year on the reducing balance)'} for later years.</p>}
        </div>
      )}
      <div className="rounded-xl border border-border p-4 text-sm text-muted-foreground space-y-2">
        <p>The AIA gives 100% relief on the first £1,000,000 of qualifying plant and machinery in a 12-month period, for companies, sole traders and partnerships whose members are all individuals (a partnership with a company as a member gets none). In a partnership the limit covers all the partners together. Companies controlled by the same person share one AIA, as do unincorporated businesses controlled by the same person that share premises or carry on similar activities. No AIA is given in the period a business closes. Cars are excluded.</p>
        {isCompany
          ? <p>If your company has associated companies, the £50,000 and £250,000 Corporation Tax limits are divided between them and the saving will differ from this.</p>
          : <p>If you use the cash basis, the default since 6 April 2024, you do not claim the AIA: equipment other than a car is an ordinary business expense when you pay for it.</p>}
        <p>For later years, cars and purchase dates, use the <a href="/calculator/capital-allowances-calculator/" className="text-primary underline">capital allowances calculator</a>.</p>
      </div>
    </div>
  )
}
