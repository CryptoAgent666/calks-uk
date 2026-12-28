import { useState, useMemo } from 'react'
import { formatCurrency, ukPersonalAllowance, ukDividendTax, UK_BASIC_BAND, UK_ADDITIONAL_THRESHOLD } from '@/utils'
import { incomeTaxFor, type TaxRegion } from '@/data/scottish-income-tax'
import ScottishToggle from '@/components/ScottishToggle'

// 4-year foreign income and gains (FIG) regime, from 6 April 2025 (2026/27 income tax rates; Scottish rates
// apply to pay and rents of Scottish taxpayers, UK rates to interest and dividends everywhere)

type ForeignType = 'other' | 'interest' | 'dividends'

const FOREIGN_TYPES: Record<ForeignType, string> = {
  other: 'Rents / other income',
  interest: 'Interest',
  dividends: 'Dividends',
}

// Savings income 2026/27: Personal Savings Allowance by band, starting rate for savings £5,000
// (reduced £1 for £1 by non-savings taxable income), then 20% / 40% / 45%.
const PSA = { basic: 1_000, higher: 500, additional: 0 }
const STARTING_RATE_BAND = 5_000

function overlap(from: number, to: number, lo: number, hi: number) {
  return Math.max(0, Math.min(to, hi) - Math.max(from, lo))
}

// Tax on interest stacked on top of non-savings income (UK income here), 2026/27
function interestTax(interest: number, nonSavings: number) {
  if (interest <= 0) return 0
  const pa = ukPersonalAllowance(nonSavings + interest)
  const nonSavingsTaxable = Math.max(0, nonSavings - pa)
  const totalTaxable = Math.max(0, nonSavings + interest - pa)
  const psa = totalTaxable > UK_ADDITIONAL_THRESHOLD ? PSA.additional : totalTaxable > UK_BASIC_BAND ? PSA.higher : PSA.basic

  let remaining = interest - Math.min(interest, Math.max(0, pa - nonSavings))
  let position = nonSavingsTaxable
  const coveredByStarting = Math.min(remaining, Math.max(0, STARTING_RATE_BAND - nonSavingsTaxable))
  remaining -= coveredByStarting
  position += coveredByStarting
  const coveredByPsa = Math.min(remaining, psa)
  remaining -= coveredByPsa
  position += coveredByPsa

  const end = position + remaining
  return (
    overlap(position, end, 0, UK_BASIC_BAND) * 0.20 +
    overlap(position, end, UK_BASIC_BAND, UK_ADDITIONAL_THRESHOLD) * 0.40 +
    overlap(position, end, UK_ADDITIONAL_THRESHOLD, Infinity) * 0.45
  )
}

// Tax on the foreign income when it is not claimed, stacked on top of the UK income
function foreignIncomeTax(ukIncome: number, foreignIncome: number, type: ForeignType, region: TaxRegion) {
  const pa = ukPersonalAllowance(ukIncome + foreignIncome)
  if (type === 'dividends') return ukDividendTax(foreignIncome, ukIncome, 500, region === 'scotland')
  if (type === 'interest') return interestTax(foreignIncome, ukIncome)
  return incomeTaxFor(region, ukIncome + foreignIncome, pa) - incomeTaxFor(region, ukIncome, pa)
}

// yearOfResidence: which year of UK residence this is, after at least 10 years non-resident (1 = first year)
function calculate(ukIncome: number, foreignIncome: number, yearOfResidence: number, type: ForeignType = 'other', region: TaxRegion = 'ruk') {
  const year = Math.max(1, Math.floor(yearOfResidence))
  const eligible = year <= 4

  // Claiming FIG: foreign income and gains exempt, but no Personal Allowance (and no CGT annual exempt amount) for the year
  const taxIfClaim = incomeTaxFor(region, ukIncome, 0)

  // Not claiming: worldwide income taxed, Personal Allowance kept (tapered on total income over £100,000).
  // Foreign dividends and interest are taxed at their own rates with their own allowances.
  const totalIncome = ukIncome + foreignIncome
  const ukTaxNoClaim = incomeTaxFor(region, ukIncome, ukPersonalAllowance(totalIncome))
  const taxNoClaim = ukTaxNoClaim + foreignIncomeTax(ukIncome, foreignIncome, type, region)

  const claim = eligible && foreignIncome > 0 && taxIfClaim < taxNoClaim
  const totalTax = claim ? taxIfClaim : taxNoClaim
  const ukTax = claim ? taxIfClaim : ukTaxNoClaim
  const foreignTax = claim ? 0 : taxNoClaim - ukTaxNoClaim
  const afterIncomeTax = ukIncome + foreignIncome - totalTax

  return {
    eligible, claim, taxIfClaim, taxNoClaim, saving: taxNoClaim - taxIfClaim,
    ukTax, foreignTax, totalTax, afterIncomeTax,
    yearsRemaining: eligible ? 4 - year : 0, year,
  }
}

export default function NonDomTaxCalculator() {
  const [ukIncome, setUkIncome] = useState('60000')
  const [foreignIncome, setForeignIncome] = useState('40000')
  const [years, setYears] = useState('2')
  const [foreignType, setForeignType] = useState<ForeignType>('other')
  const [region, setRegion] = useState<TaxRegion>('ruk')

  const uk = parseFloat(ukIncome.replace(/[£,\s]/g, '')) || 0
  const fi = parseFloat(foreignIncome.replace(/[£,\s]/g, '')) || 0
  const y = parseInt(years) || 0
  // A blank box is not year 1 or a nil income: both decide whether a claim pays
  const needsFigures = y < 1 || ukIncome.trim() === '' || foreignIncome.trim() === ''
  const result = useMemo(() => calculate(uk, fi, y, foreignType, region), [uk, fi, y, foreignType, region])

  const status = !result.eligible
    ? 'FIG period ended: all worldwide income taxable'
    : `Year ${result.year} of 4 in the FIG regime${result.yearsRemaining > 0 ? `, ${result.yearsRemaining} more eligible year${result.yearsRemaining !== 1 ? 's' : ''} after this one` : ', the last eligible year'}`

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div><label className="block text-sm font-medium mb-2">UK Income</label><div className="relative"><span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">£</span><input type="text" inputMode="numeric" value={ukIncome} onChange={(e) => setUkIncome(e.target.value)} className="w-full rounded-xl border border-input bg-background px-8 py-3 text-lg font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="UK Income" /></div></div>
        <div><label className="block text-sm font-medium mb-2">Foreign Income</label><div className="relative"><span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">£</span><input type="text" inputMode="numeric" value={foreignIncome} onChange={(e) => setForeignIncome(e.target.value)} className="w-full rounded-xl border border-input bg-background px-8 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Foreign Income" /></div></div>
        <div><label className="block text-sm font-medium mb-2">Year of UK Residence</label><input type="number" min="1" max="20" value={years} onChange={(e) => setYears(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Year of UK Residence" /><p className="text-xs text-muted-foreground mt-1">After at least 10 years non-resident (1 = first year)</p></div>
      </div>
      <div>
        <label className="block text-sm font-medium mb-2">Type of foreign income</label>
        <select value={foreignType} onChange={(e) => setForeignType(e.target.value as ForeignType)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring" aria-label="Type of foreign income">
          {(Object.keys(FOREIGN_TYPES) as ForeignType[]).map(k => <option key={k} value={k}>{FOREIGN_TYPES[k]}</option>)}
        </select>
      </div>
      <ScottishToggle region={region} onChange={setRegion} note="changes the tax on pay and rents, not on interest or dividends" />

      {needsFigures && <p className="text-sm text-muted-foreground" role="status">{y < 1 ? 'Enter your year of UK residence, 1 for the first, to see the tax.' : ukIncome.trim() === '' ? 'Enter your UK income to see the tax. Type 0 if you have none.' : 'Enter your foreign income to see the tax. Type 0 if you have none.'}</p>}
      {!needsFigures && <div className="space-y-4 animate-fade-in-up">
        <div className={`rounded-xl p-3 text-center text-sm font-medium ${result.eligible ? 'bg-green-100 dark:bg-green-950 text-green-700 dark:text-green-400' : 'bg-orange-100 dark:bg-orange-950 text-orange-700 dark:text-orange-400'}`}>
          {status}
        </div>

        {result.eligible && fi > 0 && (
          <div className="grid grid-cols-2 gap-3">
            <div className={`rounded-xl p-4 text-center ${result.claim ? 'bg-green-100 dark:bg-green-950 border-2 border-green-300 dark:border-green-800' : 'border border-border'}`}><p className="text-xs text-muted-foreground">Tax if you claim FIG</p><p className="text-lg font-bold">{formatCurrency(result.taxIfClaim)}</p><p className="text-xs text-muted-foreground">No Personal Allowance</p></div>
            <div className={`rounded-xl p-4 text-center ${!result.claim ? 'bg-green-100 dark:bg-green-950 border-2 border-green-300 dark:border-green-800' : 'border border-border'}`}><p className="text-xs text-muted-foreground">Tax if you don't claim</p><p className="text-lg font-bold">{formatCurrency(result.taxNoClaim)}</p><p className="text-xs text-muted-foreground">Foreign income taxed</p></div>
          </div>
        )}
        {result.eligible && fi > 0 && (
          <p className="text-sm text-center font-medium">
            {result.claim
              ? `Claiming saves ${formatCurrency(result.saving)} this year`
              : Math.abs(result.saving) < 0.005
                ? 'Claiming makes no difference to your income tax this year, and it would still cost you the Capital Gains Tax annual exempt amount'
                : `Claiming would cost ${formatCurrency(-result.saving)} more, because you lose the Personal Allowance`}
          </p>
        )}

        <div className="rounded-2xl bg-primary/10 p-6 text-center">
          <p className="text-sm text-muted-foreground">Total Income Tax{result.eligible && fi > 0 ? (result.claim ? ' (claiming FIG)' : ' (not claiming)') : ''}</p>
          <p className="text-3xl font-bold text-primary mt-1">{formatCurrency(result.totalTax)}</p>
          <p className="text-sm text-muted-foreground mt-1">Income after income tax (before NI): {formatCurrency(result.afterIncomeTax)}</p>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div className="rounded-xl bg-muted/50 p-4 text-center"><p className="text-xs text-muted-foreground">Tax on UK Income</p><p className="text-lg font-bold">{formatCurrency(result.ukTax)}</p></div>
          <div className={`rounded-xl p-4 text-center ${result.foreignTax > 0 ? 'bg-destructive/10' : 'bg-green-100 dark:bg-green-950'}`}><p className="text-xs text-muted-foreground">Tax on Foreign Income</p><p className={`text-lg font-bold ${result.foreignTax > 0 ? 'text-destructive' : 'text-green-700 dark:text-green-400'}`}>{result.claim ? 'Exempt (FIG)' : formatCurrency(result.foreignTax)}</p></div>
        </div>
        <div className="rounded-xl border border-border p-4 text-sm text-muted-foreground">
          <p className="font-medium text-foreground">New rules from April 2025:</p>
          <p>The old remittance basis is abolished and domicile no longer matters. In your first 4 years of UK residence after at least 10 years abroad you can claim the Foreign Income and Gains (FIG) regime, year by year, on your Self Assessment return. A claim exempts the foreign income and gains you choose to claim on, but any claim costs you the Personal Allowance and the Capital Gains Tax annual exempt amount for that year, plus the Marriage Allowance, Married Couple&apos;s Allowance and Blind Person&apos;s Allowance if you would otherwise get them, and the claimed income still counts towards adjusted net income for the High Income Child Benefit Charge and childcare support. Foreign employment earnings are not covered, though Overseas Workday Relief can exempt pay for work done abroad in the same four years, up to the lower of £300,000 and 30% of employment income, at the cost of the same allowances. The time limit for a claim is 31 January 2028 for 2025/26 and 31 January 2029 for 2026/27. After 4 years, all worldwide income is taxable. No more £30K/£60K annual charges. Figures use 2026/27 rates, tax foreign dividends and interest at their own rates and allowances, and ignore foreign tax credit relief.</p>
        </div>
      </div>}
    </div>
  )
}
