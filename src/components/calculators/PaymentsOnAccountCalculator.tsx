import { useMemo } from 'react'
import { formatCurrency } from '@/utils'
import ShareRow, { useUrlParam } from '@/components/ShareRow'
import {
  SA_YEARS,
  SA_YEAR_IDS,
  DEFAULT_SA_YEAR,
  paymentsOnAccount,
  lateInterest,
  CURRENT_LATE_INTEREST,
  POA_THRESHOLD,
  POA_DEDUCTED_SHARE,
  type SaYearId,
} from '@/data/self-assessment'

const inputCls = 'w-full rounded-xl border border-input bg-background px-4 py-3 text-lg font-medium focus:outline-none focus:ring-2 focus:ring-ring pl-8'
const selectCls = 'w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring'

const num = (s: string) => {
  const n = parseFloat(String(s).replace(/[,£\s]/g, ''))
  return Number.isFinite(n) ? n : 0
}

// ISO dates for the interest example on a reduced payment
const ISO: Record<SaYearId, { jan: string; jul: string; next: string }> = {
  '2025-26': { jan: '2027-01-31', jul: '2027-07-31', next: '2028-01-31' },
  '2026-27': { jan: '2028-01-31', jul: '2028-07-31', next: '2029-01-31' },
}

function Money({ id, label, value, onChange, help }: { id: string; label: string; value: string; onChange: (v: string) => void; help: string }) {
  return (
    <div>
      <label htmlFor={id} className="block text-sm font-medium mb-2">{label}</label>
      <div className="relative">
        <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground font-medium">£</span>
        <input id={id} type="text" inputMode="decimal" value={value} onChange={(e) => onChange(e.target.value)} className={inputCls} aria-label={label} />
      </div>
      <p className="text-xs text-muted-foreground mt-1">{help}</p>
    </div>
  )
}

export default function PaymentsOnAccountCalculator() {
  const [yearParam, setYear] = useUrlParam('year', DEFAULT_SA_YEAR)
  const [assessedStr, setAssessed] = useUrlParam('tax', '6,000')
  const [deductedStr, setDeducted] = useUrlParam('paye', '0')
  const [otherStr, setOther] = useUrlParam('cgt', '0')
  const [poaPaidStr, setPoaPaid] = useUrlParam('paid', '0')
  const [expectedStr, setExpected] = useUrlParam('next', '')

  const yearId: SaYearId = (SA_YEAR_IDS as string[]).includes(yearParam) ? (yearParam as SaYearId) : DEFAULT_SA_YEAR
  const y = SA_YEARS[yearId]
  const assessed = Math.max(0, num(assessedStr))
  const deducted = Math.max(0, num(deductedStr))
  const other = Math.max(0, num(otherStr))
  const poaPaid = Math.max(0, num(poaPaidStr))
  const expected = expectedStr.trim() === '' ? null : Math.max(0, num(expectedStr))

  const r = useMemo(() => {
    const poa = paymentsOnAccount(assessed, deducted)
    const balancing = assessed + other - deducted - poaPaid
    // An overpayment pays off tax due in the next 45 days first (gov.uk/self-assessment-tax-returns/getting-tax-refund)
    const january = Math.round((balancing + poa.each) * 100) / 100
    const dueJan = Math.max(0, january)
    const refundLeft = Math.max(0, -january)
    let reduce: null | { each: number; cut: number; cancel: boolean; interest: number } = null
    if (poa.required && expected !== null && expected < poa.relevant) {
      // TMA s59A(3): nil only if you expect no tax beyond what is deducted at source;
      // s59A(4): otherwise each payment becomes half of the amount you expect, however small
      const cancel = expected === 0
      const each = expected / 2
      const cut = poa.each - each
      const dates = ISO[yearId]
      // if the bill comes out as high as this year's, interest runs on each shortfall to the next 31 January
      const interest = lateInterest(cut, dates.jan, dates.next).total + lateInterest(cut, dates.jul, dates.next).total
      reduce = { each, cut, cancel, interest }
    }
    return { poa, balancing, dueJan, refundLeft, reduce }
  }, [assessed, deducted, other, poaPaid, expected, yearId])

  const { poa } = r
  const pct = (n: number) => `${(n * 100).toFixed(1)}%`

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="sm:col-span-2">
          <label htmlFor="poa-year" className="block text-sm font-medium mb-2">Tax return you are filing</label>
          <select id="poa-year" value={yearId} onChange={(e) => setYear(e.target.value)} className={selectCls} aria-label="Tax return you are filing">
            {SA_YEAR_IDS.map((id) => (
              <option key={id} value={id}>{SA_YEARS[id].label} (due {SA_YEARS[id].deadline})</option>
            ))}
          </select>
        </div>
        <Money id="poa-tax" label={`Income tax and Class 4 NI for ${y.label}`} value={assessedStr} onChange={setAssessed} help="The total on your tax calculation, before tax already deducted. Leave out Capital Gains Tax and student loan." />
        <Money id="poa-paye" label="Tax already deducted at source" value={deductedStr} onChange={setDeducted} help="PAYE on a salary or pension, and any tax taken off other income before you got it." />
        <Money id="poa-cgt" label="Capital Gains Tax and student loan due" value={otherStr} onChange={setOther} help="Paid with the January balancing payment, never through payments on account." />
        <Money id="poa-paid" label={`Payments on account already made for ${y.label}`} value={poaPaidStr} onChange={setPoaPaid} help="Your two earlier payments towards this year, if you made any. 0 for a first return." />
        <div className="sm:col-span-2">
          <Money id="poa-next" label={`Optional: tax you expect for ${y.nextLabel}, after tax deducted at source`} value={expectedStr} onChange={setExpected} help="Fill this in only if next year's bill will be lower, to see reduced payments and the interest risk." />
        </div>
      </div>

      <div className="space-y-4 animate-fade-in-up">
        <div className={`rounded-2xl p-6 text-center ${poa.required ? 'bg-primary/10' : 'bg-muted/50'}`}>
          <p className="text-sm text-muted-foreground">Payments on account for {y.nextLabel}</p>
          {poa.required ? (
            <>
              <p className="text-3xl font-bold text-primary mt-1">2 × {formatCurrency(poa.each)}</p>
              <p className="text-sm text-muted-foreground mt-1">due {y.deadline} and {y.julyPayment}</p>
            </>
          ) : (
            <>
              <p className="text-3xl font-bold mt-1">None</p>
              <p className="text-sm text-muted-foreground mt-1">
                {assessed === 0 ? 'Enter the tax for the year' : poa.belowThreshold ? `Self Assessment tax is under ${formatCurrency(POA_THRESHOLD)}` : `More than ${POA_DEDUCTED_SHARE * 100}% of your tax was deducted at source`}
              </p>
            </>
          )}
        </div>

        <table className="w-full text-sm">
          <tbody>
            <tr className="border-b border-border/50">
              <td className="py-2.5">Tax left for Self Assessment ({formatCurrency(assessed)} − {formatCurrency(deducted)})</td>
              <td className="text-right tabular-nums font-medium">{formatCurrency(poa.relevant)}</td>
            </tr>
            <tr className="border-b border-border/50">
              <td className="py-2.5">Test 1: is it {formatCurrency(POA_THRESHOLD)} or more?</td>
              <td className={`text-right font-medium ${poa.belowThreshold ? 'text-muted-foreground' : 'text-primary'}`}>{poa.belowThreshold ? 'No' : 'Yes'}</td>
            </tr>
            <tr className="border-b border-border/50">
              <td className="py-2.5">Test 2: was {POA_DEDUCTED_SHARE * 100}% or less deducted at source? ({assessed > 0 ? pct(poa.deductedShare) : '0%'})</td>
              <td className={`text-right font-medium ${poa.mostlyDeducted ? 'text-muted-foreground' : 'text-primary'}`}>{poa.mostlyDeducted ? 'No' : 'Yes'}</td>
            </tr>
            <tr>
              <td className="py-2.5 text-muted-foreground" colSpan={2}>Payments on account are due only when both answers are yes. Each is half of the tax left for Self Assessment.</td>
            </tr>
          </tbody>
        </table>

        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border">
                <th className="text-left py-2 pr-2 font-medium text-muted-foreground">Date</th>
                <th className="text-left py-2 pr-2 font-medium text-muted-foreground">Payment</th>
                <th className="text-right py-2 font-medium text-muted-foreground">Amount</th>
              </tr>
            </thead>
            <tbody>
              <tr className="border-b border-border/50">
                <td className="py-2 pr-2 whitespace-nowrap" rowSpan={poa.required ? 3 : 1}>{y.deadline}</td>
                <td className="py-2 pr-2">{r.balancing >= 0 ? `Balancing payment for ${y.label}` : `Overpaid for ${y.label}`}</td>
                <td className="py-2 text-right tabular-nums">{r.balancing >= 0 ? formatCurrency(r.balancing) : `−${formatCurrency(-r.balancing)}`}</td>
              </tr>
              {poa.required && (
                <>
                  <tr className="border-b border-border/50">
                    <td className="py-2 pr-2">First payment on account for {y.nextLabel}</td>
                    <td className="py-2 text-right tabular-nums">{formatCurrency(poa.each)}</td>
                  </tr>
                  <tr className="border-b border-border/50 font-semibold">
                    <td className="py-2 pr-2">Total due</td>
                    <td className="py-2 text-right tabular-nums">{formatCurrency(r.dueJan)}</td>
                  </tr>
                  <tr className="border-b border-border/50">
                    <td className="py-2 pr-2 whitespace-nowrap">{y.julyPayment}</td>
                    <td className="py-2 pr-2">Second payment on account for {y.nextLabel}</td>
                    <td className="py-2 text-right tabular-nums">{formatCurrency(poa.each)}</td>
                  </tr>
                  <tr>
                    <td className="py-2 pr-2 whitespace-nowrap">{y.nextDeadline}</td>
                    <td className="py-2 pr-2" colSpan={2}>Balancing payment for {y.nextLabel}: whatever the {y.nextLabel} bill comes to above {formatCurrency(poa.each * 2)}, plus the first payment towards the year after. If the bill is lower, the difference is refunded.</td>
                  </tr>
                </>
              )}
            </tbody>
          </table>
        </div>

        {poa.required && r.balancing < 0 && (
          <p className="text-sm rounded-xl border border-border p-4">
            You have paid {formatCurrency(-r.balancing)} too much for {y.label}. HMRC pays off tax due in the next 45 days before it refunds anything, so for a return sent from mid-December the overpayment goes towards the payment on account due {y.deadline}{r.refundLeft > 0 ? `, and ${formatCurrency(r.refundLeft)} is left to refund` : ''}. If HMRC refunds you before then, the full {formatCurrency(poa.each)} is due in January.
          </p>
        )}

        {!poa.required && r.balancing < 0 && (
          <p className="text-sm rounded-xl border border-border p-4">
            You have paid {formatCurrency(-r.balancing)} too much for {y.label}. Ask for the refund on the return, or claim it in your HMRC online account afterwards.
          </p>
        )}

        {poa.required && poaPaid === 0 && r.balancing > 0 && (
          <p className="text-sm rounded-xl border border-border p-4">
            With no payments on account made towards {y.label}, January carries {y.label}&apos;s whole bill plus half of it again: {formatCurrency(r.dueJan)}, which is {(r.dueJan / Math.max(poa.relevant, 1)).toFixed(1)} times the tax for the year. This is the usual shock in the first year of self-employment.
          </p>
        )}

        {r.reduce && (
          <div className="rounded-xl border border-border p-4 text-sm space-y-1">
            <p className="font-medium">
              {r.reduce.cancel
                ? `Claim to reduce both payments to nil: you expect no ${y.nextLabel} tax beyond what is deducted at source.`
                : `Reduced payments on account: 2 × ${formatCurrency(r.reduce.each)} instead of 2 × ${formatCurrency(poa.each)}, half of the ${formatCurrency(expected ?? 0)} you expect.`}
            </p>
            <p className="text-muted-foreground">That keeps {formatCurrency(r.reduce.cut * 2)} in your account until {y.nextDeadline}. Claim online or with form SA303.</p>
            {!r.reduce.cancel && expected !== null && expected < POA_THRESHOLD && (
              <p className="text-muted-foreground">The {formatCurrency(POA_THRESHOLD)} test only decides whether payments on account are set from last year&apos;s bill. A claim to reduce them makes each one half of what you expect, even below {formatCurrency(POA_THRESHOLD)}; only a claim that no tax will be due beyond tax deducted at source takes them to nil.</p>
            )}
            <p className="text-muted-foreground">If the {y.nextLabel} bill turns out as high as {y.label}&apos;s, HMRC charges interest on each shortfall from its original due date: about {formatCurrency(r.reduce.interest)} at {CURRENT_LATE_INTEREST.rate.toFixed(2)}%. A claim made negligently or fraudulently can also bring a penalty of up to the amount underpaid.</p>
          </div>
        )}
        {poa.required && expected !== null && expected >= poa.relevant && (
          <p className="text-sm text-muted-foreground">Payments on account never rise above half of last year&apos;s figure. If {y.nextLabel} is higher, the extra is paid with the balancing payment on {y.nextDeadline}.</p>
        )}

        <ShareRow params={{ year: yearId, tax: String(assessed), paye: String(deducted), cgt: String(other), paid: String(poaPaid), next: expected === null ? '' : String(expected) }} />
      </div>
    </div>
  )
}
