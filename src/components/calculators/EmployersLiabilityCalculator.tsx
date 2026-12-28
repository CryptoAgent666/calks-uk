import { useState } from 'react'
import { formatCurrency, typedNumber } from '@/utils'

// Insurers rate employers' liability on the wage roll: a rate per £100 of wages, set by the work, plus
// Insurance Premium Tax. No insurer publishes its rates, so the rate box starts empty and the reader types the one
// on a quote or renewal. The two building trades are examples to pick, from the worked example of a construction
// software firm, archdesk.com/glossary/employers-liability-insurance (checked 27 Dec 2026).
const IPT = 0.12

type Work = 'own' | 'site' | 'roof'

const WORK: Record<Work, { label: string; rate: string }> = {
  own: { label: 'Any work: I have a rate', rate: '' },
  site: { label: 'Example: joiners, bricklayers', rate: '1.80' },
  roof: { label: 'Example: roofers', rate: '4.50' },
}

// Published example premiums by headcount, swoopfunding.com/uk/business-insurance (checked 27 Dec 2026)
const PUBLISHED = [
  ['One office worker', '£60'],
  ['One other worker', '£210'],
  ['Three workers', '£350'],
  ['Five workers', '£750'],
]

function calculate(employees: number, annualWages: number, ratePerHundred: number) {
  const beforeTax = (annualWages / 100) * ratePerHundred
  const ipt = beforeTax * IPT
  const total = beforeTax + ipt
  return { beforeTax, ipt, total, perEmployee: total / employees }
}

const inputClass = 'w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring'
const moneyClass = 'w-full rounded-xl border border-input bg-background px-8 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring'

export default function EmployersLiabilityCalculator() {
  const [employees, setEmployees] = useState('5')
  const [wages, setWages] = useState('150000')
  const [work, setWork] = useState<Work>('own')
  const [rate, setRate] = useState(WORK.own.rate)

  const changeWork = (next: Work) => {
    setWork(next)
    setRate(WORK[next].rate)
  }

  const e = Math.max(0, Math.floor(parseFloat(employees) || 0))
  const w = Math.max(0, typedNumber(wages))
  // "15p", as the page writes it, is £0.15
  const r = Math.max(0, typedNumber(rate, false) / (/p\s*$/i.test(rate) ? 100 : 1))
  const result = calculate(e, w, r)
  const isExampleRate = work !== 'own' && rate === WORK[work].rate

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div><label className="block text-sm font-medium mb-2">Number of Employees</label><input type="number" min="1" value={employees} onChange={(ev) => setEmployees(ev.target.value)} className={inputClass} aria-label="Number of Employees" /></div>
        <div><label className="block text-sm font-medium mb-2">Total Annual Wages</label><div className="relative"><span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">£</span><input type="text" inputMode="numeric" value={wages} onChange={(ev) => setWages(ev.target.value)} className={moneyClass} aria-label="Total Annual Wages" /></div><p className="text-xs text-muted-foreground mt-1">Include what you pay labour-only subcontractors, as insurers do</p></div>
        <div><label className="block text-sm font-medium mb-2">Type of Work</label><select value={work} onChange={(ev) => changeWork(ev.target.value as Work)} className={inputClass} aria-label="Type of Work">{Object.entries(WORK).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}</select></div>
        <div><label className="block text-sm font-medium mb-2">Rate per £100 of Wages</label><div className="relative"><span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">£</span><input type="text" inputMode="decimal" value={rate} onChange={(ev) => setRate(ev.target.value)} placeholder="From your quote" className={moneyClass} aria-label="Rate per £100 of Wages" /></div><p className="text-xs text-muted-foreground mt-1">From your quote or last renewal, before tax</p></div>
      </div>

      {(rate.trim() === '' || wages.trim() === '') && <p className="text-sm text-muted-foreground" role="status">{rate.trim() === '' ? 'Type the rate on your quote to see the premium with tax. Insurers do not publish their rates, so there is none to start from. No quote yet? See the example prices below.' : 'Type your total wages for the year to see the premium.'}</p>}

      {w > 0 && r > 0 && (
        <div className="space-y-4 animate-fade-in-up">
          <div className="rounded-2xl bg-primary/10 p-6 text-center">
            <p className="text-sm text-muted-foreground">Annual Premium at This Rate, Including 12% Tax</p>
            <p className="text-3xl font-bold text-primary mt-1">{formatCurrency(result.total)}</p>
            <p className="text-sm text-muted-foreground mt-1">{formatCurrency(result.total / 12)} a month</p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="rounded-xl bg-muted/50 p-3 text-center"><p className="text-xs text-muted-foreground">Before Tax</p><p className="text-lg font-bold">{formatCurrency(result.beforeTax)}</p></div>
            <div className="rounded-xl bg-muted/50 p-3 text-center"><p className="text-xs text-muted-foreground">Insurance Premium Tax</p><p className="text-lg font-bold">{formatCurrency(result.ipt)}</p></div>
            <div className="rounded-xl bg-muted/50 p-3 text-center"><p className="text-xs text-muted-foreground">Per Employee</p><p className="text-lg font-bold">{e > 0 ? formatCurrency(result.perEmployee) : 'Type the number'}</p></div>
          </div>
          {isExampleRate && <p className="rounded-xl border border-border p-4 text-sm">£{rate} per £100 is an example rate from a published worked example, not a quote. Insurers do not publish their rates, and yours depends on the exact work and your claims.{e > 0 && e <= 5 ? ' With up to about five manual workers, insurers often charge a price per head instead, so ask for both.' : ''}</p>}
        </div>
      )}

      <div className="rounded-xl border border-border p-4 text-sm">
        <p className="font-medium mb-2">Published example prices, a year</p>
        <table className="w-full"><tbody>{PUBLISHED.map(([who, price]) => <tr key={who} className="border-b border-border/50"><td className="py-2">{who}</td><td className="py-2 text-right tabular-nums">{price}</td></tr>)}</tbody></table>
        <p className="text-xs text-muted-foreground mt-2">Swoop example premiums, checked December 2026. If the sum from your rate comes out lower than the insurer's minimum premium, you pay the minimum.</p>
      </div>

      <div className="rounded-xl border border-border p-4 text-sm text-muted-foreground">
        <p>Cover is a legal requirement for most employers in Great Britain, and Northern Ireland has its own equivalent law. The minimum is £5 million for any one event, including costs. Without it you can be fined up to £2,500 a day, and up to £1,000 if you do not display the certificate or show it to an inspector.</p>
      </div>
    </div>
  )
}
