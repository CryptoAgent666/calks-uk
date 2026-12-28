import { useState, useMemo } from 'react'
import { formatCurrency } from '@/utils'
import CalcTabs from '@/components/CalcTabs'
import HelpWithFees, { HELP_WITH_FEES_START } from './HelpWithFees'

// Civil court fees England & Wales (EX50; issue fees checked against gov.uk/make-court-claim-for-money/court-fees, 27 Sep 2026)
const MONEY_CLAIM_FEES: ({ upTo: number; fee: number } | { upTo: number; feePct: number })[] = [
  { upTo: 300, fee: 35 },
  { upTo: 500, fee: 50 },
  { upTo: 1_000, fee: 70 },
  { upTo: 1_500, fee: 80 },
  { upTo: 3_000, fee: 115 },
  { upTo: 5_000, fee: 205 },
  { upTo: 10_000, fee: 455 },
  { upTo: 200_000, feePct: 5 },
  { upTo: Infinity, fee: 10_000 },
]

// Hearing fees (EX50, current from Nov 2025). Small-claims track scaled by
// claim value up to £10k; then the fast-track (£619) and multi/intermediate
// (£1,334) hearing fees.
const HEARING_FEES = [
  { upTo: 300, fee: 27 },
  { upTo: 500, fee: 59 },
  { upTo: 1_000, fee: 85 },
  { upTo: 1_500, fee: 123 },
  { upTo: 3_000, fee: 181 },
  { upTo: 10_000, fee: 346 },
  { upTo: 25_000, fee: 619 },
  { upTo: Infinity, fee: 1_334 },
]

// The issue fee is worked out on the claim plus any interest asked for (Civil Proceedings Fees Order 2008,
// note to fee 1.1). The track ignores interest (CPR 26.13(2)(b)), so a debt of up to £10,000 stays on the
// small claims track whatever interest is added.
const SMALL_CLAIMS_LIMIT = 10_000
const INTEREST_RATE = 0.08

function calculate(debt: number, daysOverdue: number) {
  const interest = Math.round(((debt * INTEREST_RATE * daysOverdue) / 365) * 100) / 100
  const claimAmount = Math.round((debt + interest) * 100) / 100
  const hearingValue = debt <= SMALL_CLAIMS_LIMIT ? Math.min(claimAmount, SMALL_CLAIMS_LIMIT) : debt

  let issueFee = 0
  for (const band of MONEY_CLAIM_FEES) {
    if (claimAmount <= band.upTo) {
      // GOV.UK: 5% of the claim, rounded down to the nearest penny
      issueFee = 'feePct' in band ? Math.floor(claimAmount * band.feePct + 1e-6) / 100 : band.fee
      break
    }
  }

  let hearingFee = 0
  for (const band of HEARING_FEES) {
    if (hearingValue <= band.upTo) {
      hearingFee = band.fee
      break
    }
  }

  return { claimAmount, interest, issueFee, hearingFee, totalFees: issueFee + hearingFee }
}

export default function CourtFeeCalculator() {
  const [amount, setAmount] = useState('5,000')
  const val = parseFloat(amount.replace(/[£,\s]/g, '')) || 0
  const [days, setDays] = useState('')
  const overdue = Math.max(parseInt(days.replace(/[,\s]/g, '')) || 0, 0)
  const result = useMemo(() => calculate(val, overdue), [val, overdue])
  const [help, setHelp] = useState(HELP_WITH_FEES_START)

  const fees = (
    <div className="space-y-6">
      <div>
        <label className="block text-sm font-medium mb-2">Claim Amount</label>
        <div className="relative"><span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">£</span>
          <input type="text" inputMode="numeric" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="5,000" className="w-full rounded-xl border border-input bg-background px-8 py-3 text-lg font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Claim Amount" /></div>
        <div className="flex flex-wrap gap-2 mt-3">
          {[1_000, 5_000, 10_000, 25_000, 50_000, 100_000].map(a => (
            <button key={a} onClick={() => setAmount(a.toLocaleString('en-GB'))} className="px-3 py-1.5 rounded-lg bg-muted text-sm font-medium hover:bg-accent transition-colors">£{a >= 1000 ? `${a/1000}K` : a}</button>
          ))}
        </div>
        <p className="text-xs text-muted-foreground mt-2">Money Claim Online takes claims up to £99,999.99. A claim of £100,000 or more is issued on paper form N1, at the same fee.</p>
      </div>
      <div>
        <label htmlFor="cf-days" className="block text-sm font-medium mb-2">Days overdue, to add interest (optional)</label>
        <input id="cf-days" type="text" inputMode="numeric" value={days} onChange={(e) => setDays(e.target.value)} placeholder="0" className="w-full rounded-xl border border-input bg-background px-4 py-3 text-lg font-medium focus:outline-none focus:ring-2 focus:ring-ring" />
        <p className="text-xs text-muted-foreground mt-2">Interest you claim counts towards the issue fee. This adds it at 8% a year, the usual rate. Late commercial payments between businesses have a different rate.</p>
      </div>

      {val > 0 && (
        <div className="space-y-4 animate-fade-in-up">
          <div className="grid grid-cols-3 gap-3">
            <div className="rounded-xl bg-destructive/10 p-4 text-center"><p className="text-xs text-muted-foreground">Issue Fee</p><p className="text-xl font-bold text-destructive">{formatCurrency(result.issueFee)}</p></div>
            <div className="rounded-xl bg-muted/50 p-4 text-center"><p className="text-xs text-muted-foreground">Hearing Fee, If Defended</p><p className="text-lg font-bold">{formatCurrency(result.hearingFee)}</p></div>
            <div className="rounded-xl bg-primary/10 p-4 text-center"><p className="text-xs text-muted-foreground">Total Fees</p><p className="text-xl font-bold text-primary">{formatCurrency(result.totalFees)}</p></div>
          </div>
          <div className="rounded-xl border border-border p-4 text-sm text-muted-foreground">
            {result.interest > 0 && <p className="mb-1">Interest at 8% for {overdue.toLocaleString('en-GB')} {overdue === 1 ? 'day' : 'days'}: {formatCurrency(result.interest)}. The issue fee is worked out on {formatCurrency(result.claimAmount)}, the debt plus the interest.</p>}
            <p className="mb-1">The hearing fee is due only if the claim is defended and gets a hearing date. An injury claim can leave the small claims track below £10,000, and its hearing fee is then £619.</p>
            <p>Court fees for money claims in England & Wales. The same fees apply online (Money Claim Online) and on paper. Fees differ for other claim types.</p>
            <p className="mt-1">On a low income or certain benefits you may pay less or nothing: <a href="#help-with-fees" className="text-primary underline">check Help with Fees</a>. If you win, the court can order the other side to repay your fees.</p>
          </div>
        </div>
      )}
    </div>
  )

  return (
    <CalcTabs
      label="Court fee calculators"
      tabs={[
        { id: 'court-fee', label: 'Court Fee', render: () => fees },
        { id: 'help-with-fees', label: 'Help with Fees', render: () => <HelpWithFees value={help} onChange={setHelp} issueFee={val > 0 ? result.issueFee : 0} /> },
      ]}
    />
  )
}
