import { useState, useMemo } from 'react'
import { formatCurrency } from '@/utils'

// 2026/27. The first flexible pension withdrawal is usually taxed on an
// emergency Month-1 code (1257L M1): only 1/12 of the Personal Allowance and
// of each tax band is applied to the payment, so large one-off withdrawals are
// heavily over-taxed. HMRC gives the same code, 1257L, for all of the UK (P9X and
// "Rates and thresholds for employers 2026 to 2027"), and an S code only comes from HMRC
// or a P45, so a Scottish taxpayer's first payment is withheld on the rest-of-UK bands.
// Since April 2025 HMRC moves repeat withdrawals onto a
// cumulative code faster, but the FIRST payment still stings — reclaim with
// P50Z / P53Z / P55, or wait for the automatic P800 after the tax year ends.
const PERSONAL_ALLOWANCE = 12_570
// HMRC Specification for PAYE tax table routines, 4.3.1: codes over 500 are split into units of 500 (£416.67 a month
// each) and a remainder, each rounded up to the penny. 1257 = 257 (£214.92) + 2 × £416.67 = £1,048.26 for month 1.
const MONTH1_FREE_PAY = 1_048.26
const PA_TAPER = 100_000
// Lifetime limit on tax-free cash across all pensions (gov.uk/tax-on-pension).
const LUMP_SUM_ALLOWANCE = 268_275

// Widths are slices of TAXABLE income, so each gross threshold has the £12,570
// allowance stripped out — except £125,140, where the allowance is already
// tapered to zero and the gross figure is already the taxable one. Subtracting
// two gross thresholds (125,140 − 50,270) makes the 40% band 12,570 too narrow
// and starts the 45% rate that much early.
const RUK_BANDS = [
  { rate: 0.20, width: 37_700 },
  { rate: 0.40, width: 125_140 - 37_700 },
  { rate: 0.45, width: Infinity },
]
const SCOT_BANDS = [
  { rate: 0.19, width: 16_537 - 12_570 },
  { rate: 0.20, width: 29_526 - 16_537 },
  { rate: 0.21, width: 43_662 - 29_526 },
  { rate: 0.42, width: 75_000 - 43_662 },
  { rate: 0.45, width: 125_140 - (75_000 - 12_570) },
  { rate: 0.48, width: Infinity },
]

type Region = 'ruk' | 'scotland'

// Annual tax on `income` using tapered PA + banded rates
function annualTax(income: number, region: Region): number {
  let pa = PERSONAL_ALLOWANCE
  if (income > PA_TAPER) pa = Math.max(0, PERSONAL_ALLOWANCE - Math.floor((income - PA_TAPER) / 2))
  let taxable = Math.max(0, income - pa)
  let tax = 0
  for (const b of region === 'scotland' ? SCOT_BANDS : RUK_BANDS) {
    const slice = Math.min(taxable, b.width)
    tax += slice * b.rate
    taxable -= slice
    if (taxable <= 0) break
  }
  return tax
}

// Month-1 emergency code: 1/12 of PA and of every band applied to one payment.
// Payroll rounds taxable pay down to the whole pound and the tax down to the penny (same specification, 4.4.4 and 8).
function month1Tax(taxablePayment: number): number {
  let remaining = Math.max(0, Math.floor(Math.round((taxablePayment - MONTH1_FREE_PAY) * 100) / 100))
  let tax = 0
  for (const b of RUK_BANDS) {
    const slice = Math.min(remaining, b.width / 12)
    tax += slice * b.rate
    remaining -= slice
    if (remaining <= 0) break
  }
  return Math.floor(Math.round(tax * 10_000) / 100) / 100
}

function calculate(withdrawal: number, taxFreeIncluded: boolean, otherIncome: number, potEmptied: boolean, region: Region) {
  if (withdrawal <= 0) return null
  const taxFree = taxFreeIncluded ? Math.min(withdrawal * 0.25, LUMP_SUM_ALLOWANCE) : 0
  const taxablePart = withdrawal - taxFree

  // Round both to pence first, so the withheld tax, the amount received and the
  // refund shown on screen always add up to the withdrawal.
  const emergency = Math.round(month1Tax(taxablePart) * 100) / 100
  const actual = Math.round((annualTax(otherIncome + taxablePart, region) - annualTax(otherIncome, region)) * 100) / 100
  const overpaid = Math.max(0, emergency - actual)
  const underpaid = Math.max(0, actual - emergency)

  const form = potEmptied
    ? (otherIncome > 0 ? 'P53Z' : 'P50Z')
    : 'P55'

  return { taxFree, taxablePart, emergency, actual, overpaid, underpaid, form, youReceive: withdrawal - emergency }
}

export default function PensionEmergencyTaxCalculator() {
  const [amount, setAmount] = useState('20,000')
  const [taxFreeIncluded, setTaxFreeIncluded] = useState(true)
  const [otherIncome, setOtherIncome] = useState('12,000')
  const [potEmptied, setPotEmptied] = useState(false)
  const [region, setRegion] = useState<Region>('ruk')

  const w = parseFloat(amount.replace(/[£,\s]/g, '')) || 0
  const oi = Math.max(0, parseFloat(otherIncome.replace(/[£,\s]/g, '')) || 0)
  const result = useMemo(() => calculate(w, taxFreeIncluded, oi, potEmptied, region), [w, taxFreeIncluded, oi, potEmptied, region])
  // A blank box is not a 0: the other income decides the tax due and the form
  const needsOther = otherIncome.trim() === ''

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label className="block text-sm font-medium mb-2">Withdrawal Amount</label>
          <div className="relative">
            <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">£</span>
            <input type="text" inputMode="numeric" value={amount} onChange={(e) => setAmount(e.target.value)} className="w-full rounded-xl border border-input bg-background px-8 py-3 text-lg font-medium focus:outline-none focus:ring-2 focus:ring-ring" aria-label="Withdrawal Amount" />
          </div>
          <label className="flex items-center gap-2 mt-2 cursor-pointer text-sm">
            <input type="checkbox" checked={taxFreeIncluded} onChange={(e) => setTaxFreeIncluded(e.target.checked)} className="h-4 w-4 rounded border-border" />
            <span>Includes the 25% tax-free lump sum</span>
          </label>
        </div>
        <div>
          <label className="block text-sm font-medium mb-2">Other Taxable Income This Tax Year</label>
          <div className="relative">
            <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">£</span>
            <input type="text" inputMode="numeric" value={otherIncome} onChange={(e) => setOtherIncome(e.target.value)} className="w-full rounded-xl border border-input bg-background px-8 py-3 text-lg font-medium focus:outline-none focus:ring-2 focus:ring-ring" aria-label="Other Taxable Income This Tax Year" />
          </div>
          <p className="text-xs text-muted-foreground mt-1">State Pension, other pensions, earnings, rental income</p>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <button aria-pressed={region === 'ruk'} onClick={() => setRegion('ruk')} className={`px-4 py-2.5 rounded-xl text-sm font-medium border ${region === 'ruk' ? 'bg-primary text-primary-foreground border-primary' : 'bg-muted border-border'}`}>England, Wales &amp; NI</button>
        <button aria-pressed={region === 'scotland'} onClick={() => setRegion('scotland')} className={`px-4 py-2.5 rounded-xl text-sm font-medium border ${region === 'scotland' ? 'bg-primary text-primary-foreground border-primary' : 'bg-muted border-border'}`}>Scotland</button>
      </div>
      <label className="flex items-center gap-3 cursor-pointer">
        <input type="checkbox" checked={potEmptied} onChange={(e) => setPotEmptied(e.target.checked)} className="h-5 w-5 rounded border-border" />
        <span className="text-sm">This withdrawal empties the pension pot</span>
      </label>

      {result && (
        <div className="space-y-4 animate-fade-in-up">
          <div className="rounded-2xl bg-destructive/10 p-6 text-center">
            <p className="text-sm text-muted-foreground">Emergency Tax Withheld (Month-1 code)</p>
            <p className="text-3xl font-bold text-destructive mt-1">{formatCurrency(result.emergency)}</p>
            <p className="text-sm text-muted-foreground mt-1">
              You receive {formatCurrency(result.youReceive)} of your {formatCurrency(w)} withdrawal
              {result.taxFree > 0 ? ` (${formatCurrency(result.taxFree)} tax-free)` : ''}
            </p>
            {region === 'scotland' && (
              <p className="text-xs text-muted-foreground mt-2">The emergency code 1257L has no S prefix, so the rest-of-UK bands are used here.{!needsOther && ' Your Scottish rates are in the tax due below.'}</p>
            )}
          </div>

          {needsOther && <p className="text-sm text-muted-foreground" role="status">Enter your other taxable income this tax year to see the refund and the form to use. Type 0 if you have none.</p>}
          {!needsOther && <div className="grid grid-cols-2 gap-3">
            <div className="rounded-xl bg-muted/50 p-4 text-center">
              <p className="text-xs text-muted-foreground">Tax Actually Due</p>
              <p className="text-lg font-bold">{formatCurrency(result.actual)}</p>
            </div>
            <div className={`rounded-xl p-4 text-center ${result.overpaid > 0 ? 'bg-green-100/60 dark:bg-green-950/60' : 'bg-muted/50'}`}>
              <p className="text-xs text-muted-foreground">{result.overpaid > 0 ? 'Your Refund' : 'Further Tax Due'}</p>
              <p className={`text-lg font-bold ${result.overpaid > 0 ? 'text-green-700 dark:text-green-400' : ''}`}>
                {formatCurrency(result.overpaid > 0 ? result.overpaid : result.underpaid)}
              </p>
            </div>
          </div>}

          {!needsOther && result.overpaid > 0 && (
            <div className="rounded-xl border border-border p-4 text-sm text-muted-foreground">
              <p className="font-medium text-foreground">How to reclaim: form {result.form}</p>
              <p className="mt-1">
                {result.form === 'P55' && 'P55 — you took part of the pot and are not taking regular payments. '}
                {result.form === 'P53Z' && 'P53Z — you emptied the pot and have other taxable income. '}
                {result.form === 'P50Z' && 'P50Z — you emptied the pot and have no other taxable income this year. '}
                Claim through the pension tax refund tool on GOV.UK, which confirms the form, or by post; HMRC works out the repayment and pays it into your bank account. If you do nothing,
                HMRC checks after the tax year ends and sends a P800 letter if you are due a refund. Read it: either a cheque follows or you have to claim the money yourself.
              </p>
              <p className="mt-1">If you file a Self Assessment return, the tax is settled through the return instead. A second withdrawal in the same tax year may be taxed on a cumulative code, which corrects the overpayment through that payment.</p>
            </div>
          )}
          <div className="rounded-xl border border-border p-4 text-sm text-muted-foreground">
            <p className="font-medium text-foreground">Before you take it</p>
            <p className="mt-1">The first taxable cash from flexi-access drawdown, or a first UFPLS, cuts the amount that can go into your money purchase pensions without a tax charge from £60,000 to £10,000 a year, for good. Taking only the tax-free lump sum does not.</p>
            {result.taxFree === LUMP_SUM_ALLOWANCE && <p className="mt-1">Tax-free cash is limited to {formatCurrency(LUMP_SUM_ALLOWANCE)} across all your pensions, so the rest of this withdrawal is taxable. Anything you took before counts towards the limit.</p>}
            {potEmptied && w <= 10_000 && <p className="mt-1">Pots of £10,000 or less can often be paid as a small pot lump sum. Then a flat 20% is taken from the taxable part instead, the £10,000 cut does not apply, and the refund form is P53.</p>}
          </div>
        </div>
      )}
    </div>
  )
}
