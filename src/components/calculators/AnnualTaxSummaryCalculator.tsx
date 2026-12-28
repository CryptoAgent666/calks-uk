import { useState, useMemo } from 'react'
import { formatCurrency, formatPercent, ukPersonalAllowance, UK_BASIC_BAND, UK_ADDITIONAL_THRESHOLD } from '@/utils'
import { class4WithAnnualMaximum } from '@/utils/class4'

// Scottish income tax 2026/27 on non-savings, non-dividend income (salary,
// self-employment, rental). Band tops in TAXABLE income: starter 19% to £3,967,
// basic 20% to £16,956, intermediate 21% to £31,092, higher 42% to £62,430,
// advanced 45% to £125,140, top 48% above. Relief-at-source pension
// contributions and Gift Aid extend every limit from the basic-rate limit up
// (not the starter limit), which is how an intermediate or higher rate
// taxpayer gets the extra relief. Dividends, savings and gains keep the UK rates
// and are placed using the UK £37,700 basic rate band.
const SCOT_LIMITS = [3_967, 16_956, 31_092, 62_430, 125_140]
const SCOT_RATES = [0.19, 0.20, 0.21, 0.42, 0.45, 0.48]

function scottishTax(taxable: number, extension: number) {
  const tops = [...SCOT_LIMITS.map((l, i) => (i === 0 ? l : l + extension)), Infinity]
  let tax = 0
  let from = 0
  tops.forEach((to, i) => {
    if (taxable > from) tax += (Math.min(taxable, to) - from) * SCOT_RATES[i]
    from = to
  })
  return tax
}

function calculate(salary: number, dividends: number, selfEmployment: number, rentalIncome: number, capitalGains: number, pensionContrib: number, giftAid: number, scottish = false) {
  const totalIncome = salary + dividends + selfEmployment + rentalIncome

  // Relief-at-source pension contributions (gross) and grossed-up Gift Aid extend the
  // basic and higher rate bands, and reduce adjusted net income for the £100k taper.
  const extension = pensionContrib + giftAid * 1.25
  const pa = ukPersonalAllowance(Math.max(0, totalIncome - extension))

  // Band limits measured in TAXABLE income, so the 20% band is always £37,700 wide
  // (plus any extension) even when the personal allowance tapers away above £100k.
  const basicLimit = UK_BASIC_BAND + extension
  const higherLimit = UK_ADDITIONAL_THRESHOLD + extension
  const slice = (from: number, amount: number, rates: [number, number, number]) => {
    const to = from + amount
    const inBasic = Math.max(0, Math.min(to, basicLimit) - from)
    const inHigher = Math.max(0, Math.min(to, higherLimit) - Math.max(from, basicLimit))
    const inAdditional = Math.max(0, to - Math.max(from, higherLimit))
    return inBasic * rates[0] + inHigher * rates[1] + inAdditional * rates[2]
  }

  // Income Tax on non-dividend income (uses the personal allowance first)
  const nonDivIncome = salary + selfEmployment + rentalIncome
  const nonDivTaxable = Math.max(0, nonDivIncome - pa)
  const nonDivTax = (taxable: number) => scottish ? scottishTax(taxable, extension) : slice(0, taxable, [0.20, 0.40, 0.45])

  // Dividends sit on top: any unused allowance covers them first, then the £500
  // dividend allowance (taxed at 0% but still using band room)
  const divTaxable = Math.max(0, dividends - Math.max(0, pa - nonDivIncome))
  // `moved` is allowance taken from other income and set against dividends
  const taxWith = (moved: number) => {
    const divAllowance = Math.min(500, divTaxable - moved)
    return [nonDivTax(nonDivTaxable + moved), slice(nonDivTaxable + moved + divAllowance, divTaxable - moved - divAllowance, [0.1075, 0.3575, 0.3935])]
  }
  // The allowance is used in the way that cuts the whole bill most (ITA 2007 s25(2)): moving just enough of it to
  // dividends to fill the basic-rate band with other income can be cheaper
  const toMove = Math.min(basicLimit - nonDivTaxable, divTaxable - 500)
  const [incomeTax, dividendTax] = [taxWith(0), ...(toMove > 0 && toMove <= Math.min(pa, nonDivIncome) ? [taxWith(toMove)] : [])].reduce((a, b) => (b[0] + b[1] < a[0] + a[1] ? b : a))
  const allowanceMoved = incomeTax > taxWith(0)[0] ? toMove : 0

  // NI
  let employeeNI = 0
  if (salary > 12_570) { if (salary <= 50_270) employeeNI = (salary - 12_570) * 0.08; else employeeNI = (50_270 - 12_570) * 0.08 + (salary - 50_270) * 0.02 }

  // Class 4 on self-employed profit, limited by the annual maximum for Class 1 paid on the salary
  const { class4: class4NI, capped: class4Capped } = class4WithAnnualMaximum(selfEmployment, salary)
  // Class 2 NI abolished from 6 April 2024 — removed

  // CGT (18%/24% for all assets since 30 Oct 2024): gains above the £3,000 exempt
  // amount use whatever basic-rate band is left after all taxable income
  const cgtAllowance = 3_000
  const taxableCGT = Math.max(0, capitalGains - cgtAllowance)
  const basicLeft = Math.max(0, basicLimit - nonDivTaxable - divTaxable)
  const cgt = Math.min(taxableCGT, basicLeft) * 0.18 + Math.max(0, taxableCGT - basicLeft) * 0.24

  const totalTax = incomeTax + dividendTax + employeeNI + class4NI + cgt
  const totalGross = totalIncome + capitalGains
  // The gross pension figure includes the 20% top-up, so 80% of it left the reader's own account
  const paidOut = pensionContrib * 0.8 + giftAid
  const takeHome = totalGross - totalTax - paidOut

  return { totalIncome, pa, allowanceMoved, incomeTax, dividendTax, employeeNI, class4NI, class4Capped, cgt, totalTax, takeHome, paidOut, taxAndNI: totalTax - cgt, effectiveRate: totalGross > 0 ? (totalTax / totalGross) * 100 : 0 }
}

// HMRC's split of public spending for the Annual Tax Summary, 2024/25 (the latest; gov.uk page checked 27 December 2026), in %.
const SPENDING: [string, number][] = [
  ['Welfare', 21.3], ['Health', 20.9], ['State Pensions', 11.9], ['National debt interest', 10.8], ['Education', 10.3],
  ['Defence', 5.5], ['Public order and safety', 4.4], ['Transport', 4.0], ['Business and industry', 3.5],
  ['Government administration', 2.0], ['Housing and utilities', 1.9], ['Environment', 1.5], ['Culture', 1.3],
  ['Overseas aid', 0.7], ['Outstanding payments to the EU', 0.1],
]

// Defined at module level: a component declared inside render is remounted on every
// keystroke, which drops focus after each digit.
const Input = ({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) => (
  <div><label className="block text-sm font-medium mb-2">{label}</label><div className="relative"><span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">£</span><input type="text" inputMode="numeric" value={value} onChange={(e) => onChange(e.target.value)} aria-label={label} placeholder="0" className="w-full rounded-xl border border-input bg-background px-8 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring" /></div></div>
)

export default function AnnualTaxSummaryCalculator() {
  const [salary, setSalary] = useState('40000')
  const [dividends, setDividends] = useState('0')
  const [selfEmp, setSelfEmp] = useState('0')
  const [rental, setRental] = useState('0')
  const [cg, setCg] = useState('0')
  const [pension, setPension] = useState('0')
  const [giftAid, setGiftAid] = useState('0')
  const [scottish, setScottish] = useState(false)

  const result = useMemo(() => calculate(parseFloat(salary.replace(/[£,\s]/g, ''))||0, parseFloat(dividends.replace(/[£,\s]/g, ''))||0, parseFloat(selfEmp.replace(/[£,\s]/g, ''))||0, parseFloat(rental.replace(/[£,\s]/g, ''))||0, parseFloat(cg.replace(/[£,\s]/g, ''))||0, parseFloat(pension.replace(/[£,\s]/g, ''))||0, parseFloat(giftAid.replace(/[£,\s]/g, ''))||0, scottish), [salary, dividends, selfEmp, rental, cg, pension, giftAid, scottish])


  return (
    <div className="space-y-6">
      <div className="space-y-3">
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 items-end">
          <Input label="Employment Salary" value={salary} onChange={setSalary} />
          <Input label="Dividends" value={dividends} onChange={setDividends} />
          <Input label="Self-Employment Profit" value={selfEmp} onChange={setSelfEmp} />
          <Input label="Rental Profit" value={rental} onChange={setRental} />
          <Input label="Capital Gains" value={cg} onChange={setCg} />
          <Input label="Pension (gross, relief at source)" value={pension} onChange={setPension} />
          <Input label="Gift Aid Donations" value={giftAid} onChange={setGiftAid} />
        </div>
        <p className="text-xs text-muted-foreground">Pension: the gross amount paid into a relief-at-source pension (what you paid plus the 20% top-up). Workplace contributions taken from pay before tax (net pay or salary sacrifice) do not go here: enter your salary after them instead. Gift Aid: the amount you gave. Rental profit: the rent less your costs, but not mortgage interest, which gives a 20% tax credit that is not included here. Savings interest is not included either.</p>
        <label className="flex items-center gap-3 cursor-pointer">
          <input type="checkbox" checked={scottish} onChange={(e) => setScottish(e.target.checked)} className="h-5 w-5 rounded border-border" />
          <span className="text-sm">Scottish taxpayer (Scottish bands on salary, self-employment and rental income; dividends and gains stay at UK rates)</span>
        </label>
      </div>

      <div className="space-y-4 animate-fade-in-up">
        <div className="rounded-2xl bg-primary/10 p-6 text-center">
          <p className="text-sm text-muted-foreground">Total Take Home</p>
          <p className="text-3xl font-bold text-primary mt-1">{formatCurrency(result.takeHome)}</p>
          <p className="text-sm text-muted-foreground mt-1">Effective rate: {formatPercent(result.effectiveRate)}</p>
        </div>
        <table className="w-full text-sm">
          <tbody>
            {result.incomeTax > 0 && <tr className="border-b border-border/50"><td className="py-2 text-destructive">Income Tax</td><td className="text-right tabular-nums text-destructive">{formatCurrency(result.incomeTax)}</td></tr>}
            {result.dividendTax > 0 && <tr className="border-b border-border/50"><td className="py-2 text-destructive">Dividend Tax</td><td className="text-right tabular-nums text-destructive">{formatCurrency(result.dividendTax)}</td></tr>}
            {result.employeeNI > 0 && <tr className="border-b border-border/50"><td className="py-2 text-destructive">Employee NI (Class 1)</td><td className="text-right tabular-nums text-destructive">{formatCurrency(result.employeeNI)}</td></tr>}
            {result.class4NI > 0 && <tr className="border-b border-border/50"><td className="py-2 text-destructive">Class 4 NI (6%/2%)</td><td className="text-right tabular-nums text-destructive">{formatCurrency(result.class4NI)}</td></tr>}
            {result.cgt > 0 && <tr className="border-b border-border/50"><td className="py-2 text-destructive">Capital Gains Tax</td><td className="text-right tabular-nums text-destructive">{formatCurrency(result.cgt)}</td></tr>}
            <tr className="font-semibold"><td className="py-2 text-destructive">Total Tax</td><td className="text-right tabular-nums text-destructive">{formatCurrency(result.totalTax)}</td></tr>
            {result.paidOut > 0 && <tr className="border-t border-border/50"><td className="py-2 text-muted-foreground">Your pension payment and gifts</td><td className="text-right tabular-nums text-muted-foreground">{formatCurrency(result.paidOut)}</td></tr>}
          </tbody>
        </table>
        {result.allowanceMoved > 0 && <p className="text-xs text-muted-foreground">{formatCurrency(result.allowanceMoved)} of your Personal Allowance is set against dividends, because that makes the whole bill smaller. It raises the Income Tax line a little and lowers the Dividend Tax by more.</p>}
        {result.class4Capped && <p className="text-xs text-muted-foreground">Class 4 is shown after the annual maximum, because you also pay Class 1 NI on your salary (assumed to be one job for the whole year). HMRC's manual says any Class 4 paid above the maximum is due back as a refund.</p>}
        {result.taxAndNI > 0 && (
          <details className="rounded-xl border border-border p-4 text-sm">
            <summary className="cursor-pointer font-medium">Where your {formatCurrency(result.taxAndNI)} of Income Tax and NI goes</summary>
            <table className="w-full mt-3">
              <tbody>
                {SPENDING.map(([name, share]) => (
                  <tr key={name} className="border-b border-border/50"><td className="py-1.5">{name}</td><td className="text-right tabular-nums text-muted-foreground">{share.toFixed(1)}%</td><td className="text-right tabular-nums">{formatCurrency(result.taxAndNI * share / 100)}</td></tr>
                ))}
              </tbody>
            </table>
            <p className="text-xs text-muted-foreground mt-2">HMRC&apos;s split of public spending in 2024/25, the latest used in its Annual Tax Summary. HMRC rounds each share, so they add up to 100.1%.</p>
          </details>
        )}
      </div>
    </div>
  )
}
