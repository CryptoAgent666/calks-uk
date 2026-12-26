import { useState, useMemo } from 'react'
import { formatCurrency } from '@/utils'

const LEVY_RATE = 0.005 // 0.5%
const ALLOWANCE = 15_000

// allowance: this employer's share of the one £15,000 allowance that connected companies split.
// englishShare: share of the pay bill paid to employees living in England (0 to 1).
export function calculate(payBill: number, allowance = ALLOWANCE, englishShare = 1) {
  const grossLevy = payBill * LEVY_RATE
  const netLevy = Math.max(0, grossLevy - allowance)
  const monthlyLevy = netLevy / 12
  const isLevyPayer = netLevy > 0
  // The automatic 10% government top-up was removed from 1 August 2026, so the training fund is the
  // levy paid times the English percentage that HMRC works out from employees' home addresses
  const totalFunding = netLevy * englishShare

  return { grossLevy, netLevy, monthlyLevy, isLevyPayer, totalFunding, payBill }
}

export default function ApprenticeshipLevyCalculator() {
  const [payBill, setPayBill] = useState('4000000')
  const [allowance, setAllowance] = useState('15000')
  const [english, setEnglish] = useState('100')

  const p = parseFloat(payBill.replace(/[£,\s]/g, '')) || 0
  // A blank box means the default: the full allowance, or all staff in England
  const typed = (v: string, blank: number, max: number) => {
    const n = parseFloat(v.replace(/[£,%\s]/g, ''))
    return Number.isFinite(n) ? Math.min(max, Math.max(0, n)) : blank
  }
  const a = typed(allowance, ALLOWANCE, ALLOWANCE)
  const e100 = typed(english, 100, 100)
  const result = useMemo(() => calculate(p, a, e100 / 100), [p, a, e100])
  const boxClass = 'w-full rounded-xl border border-input bg-background px-8 py-3 text-lg font-medium focus:outline-none focus:ring-2 focus:ring-ring'

  return (
    <div className="space-y-6">
      <div><label className="block text-sm font-medium mb-2">Annual Pay Bill</label><div className="relative"><span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">£</span><input type="text" inputMode="numeric" value={payBill} onChange={(e) => setPayBill(e.target.value)} placeholder="4,000,000" className="w-full rounded-xl border border-input bg-background px-8 py-3 text-lg font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Annual Pay Bill" /></div><p className="text-xs text-muted-foreground mt-1">All pay that counts for employer Class 1 NI, including pay below the £5,000 threshold and pay to under-21s and to apprentices under 25</p></div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label htmlFor="levy-allowance" className="block text-sm font-medium mb-2">Your Share of the Allowance</label>
          <div className="relative"><span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">£</span><input id="levy-allowance" type="text" inputMode="numeric" value={allowance} onChange={(e) => setAllowance(e.target.value)} placeholder="15,000" className={boxClass} /></div>
          <p className="text-xs text-muted-foreground mt-1">£15,000, unless connected companies or charities share it</p>
        </div>
        <div>
          <label htmlFor="levy-english" className="block text-sm font-medium mb-2">Pay Bill for Staff Living in England</label>
          <div className="relative"><input id="levy-english" type="text" inputMode="decimal" value={english} onChange={(e) => setEnglish(e.target.value)} placeholder="100" className={boxClass} /><span className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground">%</span></div>
          <p className="text-xs text-muted-foreground mt-1">Only this share of the levy goes into your account</p>
        </div>
      </div>

      {p > 0 && (
        <div className="space-y-4 animate-fade-in-up">
          <div className={`rounded-xl p-3 text-center text-sm font-medium ${result.isLevyPayer ? 'bg-orange-100 dark:bg-orange-950 text-orange-700 dark:text-orange-400' : 'bg-green-100 dark:bg-green-950 text-green-700 dark:text-green-400'}`}>
            {result.isLevyPayer ? 'You are an Apprenticeship Levy payer' : `No levy due: 0.5% of this pay bill is not more than your ${formatCurrency(a)} allowance`}
          </div>
          {result.isLevyPayer && (
            <>
              <div className="grid grid-cols-3 gap-3">
                <div className="rounded-xl bg-destructive/10 p-4 text-center"><p className="text-xs text-muted-foreground">Annual Levy</p><p className="text-xl font-bold text-destructive">{formatCurrency(result.netLevy)}</p></div>
                <div className="rounded-xl bg-muted/50 p-4 text-center"><p className="text-xs text-muted-foreground">Monthly Levy</p><p className="text-xl font-bold">{formatCurrency(result.monthlyLevy)}</p></div>
                <div className="rounded-xl bg-primary/10 p-4 text-center"><p className="text-xs text-muted-foreground">Training Fund</p><p className="text-xl font-bold text-primary">{formatCurrency(result.totalFunding)}</p></div>
              </div>
              <div className="rounded-xl border border-border p-4 text-sm text-muted-foreground">
                <p>Levy: 0.5% of pay bill minus {formatCurrency(a)} allowance; unused monthly allowance carries forward within the tax year. {e100}% of the levy goes into your apprenticeship service account, the share of your pay bill for staff living in England. Scotland, Wales and Northern Ireland have their own arrangements for supporting apprenticeships. There is no government top-up on funds from 1 August 2026, and funds entering the account from August 2026 expire after 12 months (older funds after 24). They pay for apprenticeship training and assessment, and apprenticeship units since 28 April 2026. You can transfer up to 50% of the previous year's levy, counting only the England share, to other employers, such as supply chain partners.</p>
              </div>
            </>
          )}
        </div>
      )}
    </div>
  )
}
