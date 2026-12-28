import { formatCurrency } from '@/utils'

// Help with Fees (form EX160), England and Wales. Civil Proceedings Fees Order 2008, Schedule 2, as replaced on
// 27 November 2023 by SI 2023/1094: paragraph 3 (savings), 4 (age 66), 11 (income), 11A (benefits), 12 (cap).
// https://www.legislation.gov.uk/uksi/2008/1053/schedule/2 read 28 Dec 2026, with the EX160A guide of 3 Dec 2026.
const SINGLE = 1_420
const COUPLE = 2_130
const CHILD_UNDER_14 = 425
const CHILD_14_PLUS = 710
const INCOME_CAP = 3_000 // no help once income passes the threshold by more than this
const BANDS = [
  { upTo: 1_000, rate: 0.5 },
  { upTo: 2_000, rate: 0.7 },
  { upTo: 3_000, rate: 0.9 },
]

export function savingsLimit(fee: number, aged66: boolean) {
  if (aged66 || fee > 5_000) return 16_000
  return fee <= 1_420 ? 4_250 : fee * 3
}

export interface HelpWithFeesInputs {
  fee: string
  couple: boolean
  aged66: boolean
  benefits: boolean
  savings: string
  income: string
  younger: string
  older: string
}

export const HELP_WITH_FEES_START: HelpWithFeesInputs = { fee: '', couple: false, aged66: false, benefits: false, savings: '', income: '', younger: '0', older: '0' }

const money = (s: string) => {
  const n = parseFloat(s.replace(/[£,\s]/g, ''))
  return Number.isFinite(n) && n >= 0 ? n : null
}
const count = (s: string) => Math.min(Math.max(Math.floor(money(s) ?? 0), 0), 20)

export function helpWithFees(fee: number, i: { couple: boolean; aged66: boolean; benefits: boolean; savings: number; income: number; younger: number; older: number }) {
  const limit = savingsLimit(fee, i.aged66)
  const threshold = (i.couple ? COUPLE : SINGLE) + i.younger * CHILD_UNDER_14 + i.older * CHILD_14_PLUS
  const excess = Math.max(Math.round((i.income - threshold) * 100) / 100, 0)
  let contribution = 0
  let from = 0
  for (const b of BANDS) {
    contribution += Math.max(Math.min(excess, b.upTo) - from, 0) * b.rate
    from = b.upTo
  }
  contribution = Math.round(contribution * 100) / 100
  if (i.savings >= limit) return { limit, threshold, excess, contribution, pay: fee, why: 'savings' as const }
  if (i.benefits) return { limit, threshold, excess: 0, contribution: 0, pay: 0, why: 'benefits' as const }
  if (excess > INCOME_CAP) return { limit, threshold, excess, contribution, pay: fee, why: 'income' as const }
  return { limit, threshold, excess, contribution, pay: Math.min(contribution, fee), why: 'means' as const }
}

const box = 'w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring'

export default function HelpWithFees({ value, onChange, issueFee }: { value: HelpWithFeesInputs; onChange: (v: HelpWithFeesInputs) => void; issueFee: number }) {
  const v = value
  const set = (part: Partial<HelpWithFeesInputs>) => onChange({ ...v, ...part })
  const fee = v.fee.trim() ? money(v.fee) : issueFee > 0 ? issueFee : null
  const savings = money(v.savings)
  const income = money(v.income)
  // Savings at or over the limit rule out help whatever the income, so do not ask for it then
  const r = fee && savings !== null && (v.benefits || income !== null || savings >= savingsLimit(fee, v.aged66))
    ? helpWithFees(fee, { couple: v.couple, aged66: v.aged66, benefits: v.benefits, savings, income: income ?? 0, younger: count(v.younger), older: count(v.older) })
    : null
  const missing = [!fee && 'the fee', savings === null && 'your savings', !v.benefits && income === null && 'your monthly income'].filter(Boolean) as string[]

  return (
    <div className="space-y-6">
      <div>
        <label htmlFor="hwf-fee" className="block text-sm font-medium mb-2">Fee to Pay (£)</label>
        <input id="hwf-fee" type="text" inputMode="decimal" value={v.fee} onChange={(e) => set({ fee: e.target.value })} placeholder={issueFee > 0 ? issueFee.toLocaleString('en-GB') : '628'} className={box} />
        <p className="text-xs text-muted-foreground mt-2">{issueFee > 0 ? `Blank counts as ${formatCurrency(issueFee)}, the issue fee from the first tab. ` : ''}Type any other court or tribunal fee, such as £628 for a divorce application. Each fee needs its own application. Fees for copies of documents and for searches are not covered.</p>
      </div>
      <div>
        <p className="block text-sm font-medium mb-2">You Are</p>
        <div className="grid grid-cols-2 gap-2">
          {[false, true].map((c) => (
            <button key={String(c)} type="button" aria-pressed={v.couple === c} onClick={() => set({ couple: c })} className={`px-3 py-2.5 rounded-xl text-sm font-medium border transition-colors ${v.couple === c ? 'bg-primary text-primary-foreground border-primary' : 'bg-muted border-border hover:bg-accent'}`}>{c ? 'Living with a partner' : 'Single'}</button>
          ))}
        </div>
        <p className="text-xs text-muted-foreground mt-2">Choose Single if you have separated for good, or if your partner is on the other side of the case. Otherwise add your partner&apos;s savings and income to yours.</p>
      </div>
      <label className="flex items-start gap-3 text-sm"><input type="checkbox" checked={v.aged66} onChange={(e) => set({ aged66: e.target.checked })} className="mt-1" /><span>I am 66 or over{v.couple ? ', or my partner is' : ''}</span></label>
      <label className="flex items-start gap-3 text-sm"><input type="checkbox" checked={v.benefits} onChange={(e) => set({ benefits: e.target.checked })} className="mt-1" /><span>I get Income Support, income-based JSA, income-related ESA, Pension Credit (guarantee credit), or Universal Credit with earnings under £6,000 a year</span></label>
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="hwf-savings" className="block text-sm font-medium mb-2">Savings and Investments (£)</label>
          <input id="hwf-savings" type="text" inputMode="decimal" value={v.savings} onChange={(e) => set({ savings: e.target.value })} placeholder="0 if none" className={box} />
          <p className="text-xs text-muted-foreground mt-1">ISAs, shares, crypto and equity in a second home count. Your home and your pension do not.</p>
        </div>
        {!v.benefits && (
          <div>
            <label htmlFor="hwf-income" className="block text-sm font-medium mb-2">Monthly Income Before Tax (£)</label>
            <input id="hwf-income" type="text" inputMode="decimal" value={v.income} onChange={(e) => set({ income: e.target.value })} placeholder="1,800" className={box} />
            <p className="text-xs text-muted-foreground mt-1">Last month, or the average of the last three if lower. Child Benefit, pensions, rent, Universal Credit and self-employed profit after costs count. PIP, DLA, Carer&apos;s Allowance and Housing Benefit do not, nor do the parts of Universal Credit for housing, childcare, caring, a disabled child or limited capability for work.</p>
          </div>
        )}
      </div>
      {!v.benefits && (
        <div className="grid grid-cols-2 gap-4">
          <div><label htmlFor="hwf-younger" className="block text-sm font-medium mb-2">Children Aged 0 to 13</label><input id="hwf-younger" type="text" inputMode="numeric" value={v.younger} onChange={(e) => set({ younger: e.target.value })} className={box} /></div>
          <div><label htmlFor="hwf-older" className="block text-sm font-medium mb-2">Children 14 or Over</label><input id="hwf-older" type="text" inputMode="numeric" value={v.older} onChange={(e) => set({ older: e.target.value })} className={box} /></div>
          <p className="col-span-2 text-xs text-muted-foreground">Count children under 16 who live with you, those aged 16 to 19 still in school, college or approved training (not a degree), and any child you pay regular maintenance for. Other grown-up children do not count.</p>
        </div>
      )}

      {!r || !fee ? (
        <p className="rounded-xl bg-muted/50 p-4 text-sm text-muted-foreground">Enter {missing.length > 1 ? `${missing.slice(0, -1).join(', ')} and ${missing[missing.length - 1]}` : missing[0]} to see what you would pay.</p>
      ) : (
        <div className="space-y-4 animate-fade-in-up">
          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-xl bg-primary/10 p-4 text-center"><p className="text-xs text-muted-foreground">You Would Pay</p><p className="text-xl font-bold text-primary">{formatCurrency(r.pay)}</p></div>
            <div className="rounded-xl bg-muted/50 p-4 text-center"><p className="text-xs text-muted-foreground">Taken Off the {formatCurrency(fee)} Fee</p><p className="text-xl font-bold">{formatCurrency(fee - r.pay)}</p></div>
          </div>
          <div className="rounded-xl border border-border p-4 text-sm text-muted-foreground space-y-1">
            {r.why === 'savings' && <p>No help: savings must be under {formatCurrency(r.limit)} for {v.aged66 ? 'anyone aged 66 or over' : `a fee of ${formatCurrency(fee)}`}.</p>}
            {r.why === 'benefits' && <p>The whole fee is waived: you get a qualifying benefit and your savings are under {formatCurrency(r.limit)}.</p>}
            {r.why === 'income' && <p>No help: your income is {formatCurrency(r.excess)} over the {formatCurrency(r.threshold)} limit for full help, and help stops at {formatCurrency(INCOME_CAP)} over it.</p>}
            {r.why === 'means' && r.excess === 0 && <p>The whole fee is waived: your income is within the {formatCurrency(r.threshold)} limit for your household, and your savings are under {formatCurrency(r.limit)}.</p>}
            {r.why === 'means' && r.excess > 0 && <p>Your income is {formatCurrency(r.excess)} over the {formatCurrency(r.threshold)} limit for full help. You pay 50% of the first £1,000 over it, 70% of the next £1,000 and 90% of the last £1,000: {formatCurrency(r.contribution)}{r.contribution >= fee ? `, which is ${r.contribution > fee ? 'more than' : 'the same as'} the fee, so there is nothing to take off` : ''}.</p>}
            <p>England and Wales. Apply on GOV.UK or on form EX160 at the same time as your court application. If you have already paid and you qualified at the time, you can claim the money back up to 3 months after paying: enter your savings and income from then. The court makes the decision, and in exceptional hardship it can reduce a fee outside these limits.</p>
          </div>
        </div>
      )}
    </div>
  )
}
