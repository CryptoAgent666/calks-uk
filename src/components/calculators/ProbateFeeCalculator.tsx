import { useState, useMemo } from 'react'
import { formatCurrency } from '@/utils'

// Court fees for a grant, by nation.
// England and Wales (HMCTS), from 13 July 2026: S.I. 2026/642, start date moved from 6 July by
//   S.I. 2026/665. £526 over £5,000. Copies £2 each with the application, £16 each later.
// Scotland (sheriff court, confirmation), from 1 April 2026: no fee up to £50,000, £351 up to
//   £250,000, £705 above. Certificates £10 each with the inventory; later £23 for the first, then £10.
// Northern Ireland, from 1 April 2026: S.R. 2026/35. No fee up to £10,000, then £326, plus £81 for a
//   personal applicant (no solicitor). Copies £17 each. From 1 April 2027: £333 and £83.
type Nation = 'ew' | 'scotland' | 'ni'

const NATIONS: Record<Nation, { label: string; feeName: string; copyName: string; freeUpTo: number; source: string }> = {
  ew: { label: 'England & Wales', feeName: 'Probate application fee', copyName: 'Extra copies of the grant', freeUpTo: 5_000, source: 'Fees for England and Wales from 13 July 2026. The fee can be reduced or waived on a low income or certain benefits (Help with Fees).' },
  scotland: { label: 'Scotland', feeName: 'Confirmation fee', copyName: 'Certificates of confirmation', freeUpTo: 50_000, source: 'Sheriff court fees for Scotland from 1 April 2026. The fee goes by the estate before debts such as a mortgage. You still pay it if you are on benefits or a low income. If the estate is worth £36,000 or less before debts, the sheriff clerk can help you fill in the forms.' },
  ni: { label: 'N. Ireland', feeName: 'Probate application fee', copyName: 'Extra copies of the grant', freeUpTo: 10_000, source: 'Fees for Northern Ireland from 1 April 2026. From 1 April 2027 they are £333, plus £83 if you apply yourself. Use form ER1 if you are on a low income or certain benefits.' },
}
const NI_PERSONAL_FEE = 81
const VAT = 0.2

function courtFee(nation: Nation, estate: number): number {
  if (estate <= NATIONS[nation].freeUpTo) return 0
  if (nation === 'scotland') return estate > 250_000 ? 705 : 351
  return nation === 'ni' ? 326 : 526
}

function copyFees(nation: Nation, n: number): { now: number; later: number } {
  if (nation === 'ew') return { now: n * 2, later: n * 16 }
  if (nation === 'ni') return { now: n * 17, later: n * 17 }
  return { now: n * 10, later: n > 0 ? 23 + (n - 1) * 10 : 0 }
}

function calculate(estateValue: number, copies: number, solicitorFeePct = 2, nation: Nation = 'ew') {
  const applicationFee = courtFee(nation, estateValue)
  const personalFee = nation === 'ni' && applicationFee > 0 ? NI_PERSONAL_FEE : 0
  const copiesCount = Math.min(100, Math.max(0, Math.floor(copies)))
  const { now: extraCopies, later: extraCopiesIfLater } = copyFees(nation, copiesCount)

  // Solicitor fees: an assumed percentage of the estate (quotes vary widely), plus 20% VAT
  const pct = Math.min(100, Math.max(0, solicitorFeePct))
  const solicitorFee = estateValue * (pct / 100)
  const solicitorVat = solicitorFee * VAT

  return {
    estateValue, needsFee: applicationFee > 0, applicationFee, personalFee, copies: copiesCount, extraCopies, extraCopiesIfLater,
    solicitorFeePct: pct, solicitorFee, solicitorVat,
    totalDIY: applicationFee + personalFee + extraCopies,
    totalWithSolicitor: applicationFee + extraCopies + solicitorFee + solicitorVat,
  }
}

export default function ProbateFeeCalculator() {
  const [nation, setNation] = useState<Nation>('ew')
  const [estate, setEstate] = useState('350,000') // matches the worked example on the page
  const [copies, setCopies] = useState('3')
  const [solicitorPct, setSolicitorPct] = useState('2')
  const val = parseFloat(estate.replace(/[£,\s]/g, '')) || 0
  const n = parseInt(copies) || 0
  const sp = parseFloat(solicitorPct) || 0
  const result = useMemo(() => calculate(val, n, sp, nation), [val, n, sp, nation])
  const info = NATIONS[nation]

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-3 gap-2" role="group" aria-label="Where the person lived">
        {(Object.keys(NATIONS) as Nation[]).map((k) => (
          <button key={k} type="button" aria-pressed={nation === k} onClick={() => setNation(k)} className={`px-2 py-2.5 rounded-xl text-sm font-medium border ${nation === k ? 'bg-primary text-primary-foreground border-primary' : 'bg-muted border-border'}`}>{NATIONS[k].label}</button>
        ))}
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
        <div className="sm:col-span-2">
          <label className="block text-sm font-medium mb-2">{nation === 'scotland' ? 'Total Estate Value (before debts)' : 'Total Estate Value (net)'}</label>
          <div className="relative"><span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">£</span>
            <input type="text" inputMode="numeric" value={estate} onChange={(e) => setEstate(e.target.value)} placeholder="300,000" className="w-full rounded-xl border border-input bg-background px-8 py-3 text-lg font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label={nation === 'scotland' ? 'Total Estate Value (before debts)' : 'Total Estate Value (net)'} /></div>
        </div>
        <div>
          <label className="block text-sm font-medium mb-2">{info.copyName}</label>
          <input type="number" min="0" max="100" value={copies} onChange={(e) => setCopies(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 text-lg font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label={info.copyName} />
        </div>
        <div>
          <label className="block text-sm font-medium mb-2">Solicitor Fee (% of estate)</label>
          <input type="number" min="0" max="100" step="0.5" value={solicitorPct} onChange={(e) => setSolicitorPct(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 text-lg font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Solicitor Fee (% of estate)" />
        </div>
      </div>

      {val > 0 && (
        <div className="space-y-4 animate-fade-in-up">
          {!result.needsFee && (
            <div className="rounded-xl bg-green-100 dark:bg-green-950 p-4 text-center">
              <p className="text-lg font-bold text-green-700 dark:text-green-400">No court fee for the application</p>
              <p className="text-sm text-muted-foreground mt-1">There is no fee in {nation === 'ew' ? 'England and Wales' : nation === 'ni' ? 'Northern Ireland' : 'Scotland'} for an estate of {formatCurrency(info.freeUpTo)} or less. Copies are still charged. Ask the bank first, because you may not need a grant.</p>
            </div>
          )}
          <div className="grid grid-cols-2 gap-4">
            <div className="rounded-xl bg-primary/10 p-4 text-center">
              <p className="text-sm font-medium">Doing it yourself</p>
              <p className="text-2xl font-bold text-primary mt-1">{formatCurrency(result.totalDIY)}</p>
              <p className="text-xs text-muted-foreground mt-1">Court fee + copies</p>
            </div>
            <div className="rounded-xl border border-border p-4 text-center">
              <p className="text-sm font-medium">With a solicitor (est.)</p>
              <p className="text-2xl font-bold mt-1">{formatCurrency(result.totalWithSolicitor)}</p>
              <p className="text-xs text-muted-foreground mt-1">With a {result.solicitorFeePct}% fee and VAT</p>
            </div>
          </div>

          <table className="w-full text-sm">
            <tbody>
              <tr className="border-b border-border/50"><td className="py-2.5">{info.feeName}</td><td className="text-right tabular-nums font-medium">{formatCurrency(result.applicationFee)}</td></tr>
              {result.personalFee > 0 && <tr className="border-b border-border/50"><td className="py-2.5">Extra fee if you apply without a solicitor</td><td className="text-right tabular-nums">{formatCurrency(result.personalFee)}</td></tr>}
              <tr className="border-b border-border/50"><td className="py-2.5">{info.copyName} ({result.copies})</td><td className="text-right tabular-nums">{formatCurrency(result.extraCopies)}</td></tr>
              <tr className="border-b border-border/50"><td className="py-2.5 text-muted-foreground">Solicitor fee (assumed {result.solicitorFeePct}%)</td><td className="text-right tabular-nums text-muted-foreground">{formatCurrency(result.solicitorFee)}</td></tr>
              <tr className="border-b border-border/50"><td className="py-2.5 text-muted-foreground">VAT on the solicitor fee (20%)</td><td className="text-right tabular-nums text-muted-foreground">{formatCurrency(result.solicitorVat)}</td></tr>
            </tbody>
          </table>
          {result.extraCopiesIfLater > result.extraCopies && (
            <p className="text-xs text-muted-foreground">Order them with the application. The same {result.copies} would cost {formatCurrency(result.extraCopiesIfLater)} afterwards.</p>
          )}
          <p className="text-xs text-muted-foreground">{info.source} Solicitors may charge by the hour, a fixed sum or a percentage, so put in the figure from your quote.</p>
        </div>
      )}
    </div>
  )
}
