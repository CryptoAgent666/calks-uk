import { useState, useMemo } from 'react'
import { formatCurrency } from '@/utils'

const money = (s: string) => Math.max(0, parseFloat(s.replace(/[£,\s]/g, '')) || 0)
/** A share from 0 to 100; blank means the 50% starting point, a typed 0 means 0. */
const share = (s: string) => {
  const n = parseFloat(s.replace(/[%,\s]/g, ''))
  return Number.isFinite(n) ? Math.min(100, Math.max(0, n)) / 100 : 0.5
}

export interface DivorceInput {
  property: number
  mortgage: number
  savings: number
  debts: number
  pensions1: number
  pensions2: number
  /** Pre-marriage property, gifts and inheritances that each person keeps, already counted above */
  own1: number
  own2: number
  /** Person 1's share of the matrimonial property, 0 to 1 */
  pct: number
  /** Person 1's share of the two pensions together, 0 to 1 */
  pensionPct: number
}

// No official formula exists for moving away from equal shares, so the percentages are the reader's own.
// Equal sharing covers matrimonial property only (Standish v Standish [2025] UKSC 26, paras 48 to 50).
export function calculate(i: DivorceInput) {
  const equity = i.property - i.mortgage
  // Pensions stay out of this total: a pound of pension is not worth a pound of cash
  const pot = equity + i.savings - i.debts
  const shared = pot - i.own1 - i.own2
  const canShare = shared > 0
  const share1 = i.own1 + shared * i.pct
  const share2 = i.own2 + shared * (1 - i.pct)
  const pensions = i.pensions1 + i.pensions2
  const pensionTarget1 = pensions * i.pensionPct
  // Positive: moves from Person 1 to Person 2
  const pensionMove = i.pensions1 - pensionTarget1
  return { equity, pot, shared, canShare, share1, share2, pensions, pensionTarget1, pensionTarget2: pensions - pensionTarget1, pensionMove }
}

/** One person keeps the home; the other takes the savings and pays the debts. What is still owed between them? */
export function keepHome(equity: number, mortgage: number, keeperShare: number) {
  const payment = Math.max(0, equity - keeperShare)
  return { payment, newMortgage: mortgage + payment, alsoGets: Math.max(0, keeperShare - equity) }
}

// Defined at module level: a component declared inside render is remounted on every
// keystroke, which drops focus after each digit.
const Input = ({ label, value, onChange, unit = '£' }: { label: string; value: string; onChange: (v: string) => void; unit?: '£' | '%' }) => (
  <div><label className="block text-sm font-medium mb-2">{label}</label><div className="relative"><span className={`absolute ${unit === '£' ? 'left-3' : 'right-3'} top-1/2 -translate-y-1/2 text-muted-foreground`}>{unit}</span><input type="text" inputMode="decimal" value={value} onChange={(e) => onChange(e.target.value)} aria-label={label} className={`w-full rounded-xl border border-input bg-background ${unit === '£' ? 'px-8' : 'pl-4 pr-8'} py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring`} /></div></div>
)

export default function DivorceSettlementCalculator() {
  const [property, setProperty] = useState('350000')
  const [mortgage, setMortgage] = useState('150000')
  const [pensions1, setPensions1] = useState('50000')
  const [pensions2, setPensions2] = useState('20000')
  const [savings, setSavings] = useState('30000')
  const [debts, setDebts] = useState('5000')
  const [own1, setOwn1] = useState('0')
  const [own2, setOwn2] = useState('0')
  const [pctStr, setPct] = useState('50')
  const [pensionPctStr, setPensionPct] = useState('50')
  const [keeper, setKeeper] = useState('none')

  const pct = share(pctStr)
  const pensionPct = share(pensionPctStr)
  const mortgageN = money(mortgage)
  const result = useMemo(
    () => calculate({ property: money(property), mortgage: money(mortgage), savings: money(savings), debts: money(debts), pensions1: money(pensions1), pensions2: money(pensions2), own1: money(own1), own2: money(own2), pct, pensionPct }),
    [property, mortgage, savings, debts, pensions1, pensions2, own1, own2, pct, pensionPct],
  )
  const keep = keeper === 'p1' ? keepHome(result.equity, mortgageN, result.share1) : keeper === 'p2' ? keepHome(result.equity, mortgageN, result.share2) : null
  const [stays, leaves] = keeper === 'p2' ? ['Person 2', 'Person 1'] : ['Person 1', 'Person 2']
  // The buy-out counts the keeper's own assets towards the home. If they are savings the keeper holds on to, more is owed.
  const ownSavings = Math.min(money(keeper === 'p2' ? own2 : own1), money(savings))
  const keepOwn = keep && ownSavings > 0 ? keepHome(result.equity, mortgageN, (keeper === 'p2' ? result.share2 : result.share1) - ownSavings) : null
  const pctText = (n: number) => `${Math.round(n * 1000) / 10}%`

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 items-end">
        <Input label="Property Value" value={property} onChange={setProperty} />
        <Input label="Mortgage" value={mortgage} onChange={setMortgage} />
        <Input label="Savings / Investments" value={savings} onChange={setSavings} />
        <Input label="Debts" value={debts} onChange={setDebts} />
        <Input label="Pension (Person 1)" value={pensions1} onChange={setPensions1} />
        <Input label="Pension (Person 2)" value={pensions2} onChange={setPensions2} />
        <Input label="Own assets (Person 1)" value={own1} onChange={setOwn1} />
        <Input label="Own assets (Person 2)" value={own2} onChange={setOwn2} />
      </div>
      <p className="text-xs text-muted-foreground">Own assets are the part of the savings or property above that came from before the marriage, an inheritance or a gift from someone else, and that you want to leave with that person. The family home is usually shared even if one of you brought it in.</p>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-end">
        <Input label="Person 1's share of the rest" value={pctStr} onChange={setPct} unit="%" />
        <Input label="Person 1's share of the pensions" value={pensionPctStr} onChange={setPensionPct} unit="%" />
        <div>
          <label htmlFor="div-home" className="block text-sm font-medium mb-2">Who keeps the home?</label>
          <select id="div-home" value={keeper} onChange={(e) => setKeeper(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring">
            <option value="none">Sell it, or not decided</option>
            <option value="p1">Person 1</option>
            <option value="p2">Person 2</option>
          </select>
        </div>
      </div>
      <p className="text-xs text-muted-foreground">50% is the starting point for what you built up together. No official formula says how far to move from it for children or needs, so enter the share you have been offered or want to test.</p>

      <div className="space-y-4 animate-fade-in-up">
        <div className="rounded-2xl bg-primary/10 p-6 text-center">
          <p className="text-sm text-muted-foreground">Home, savings and debts together</p>
          <p className="text-3xl font-bold text-primary mt-1">{formatCurrency(result.pot)}</p>
          {result.pensions > 0 && <p className="text-sm text-muted-foreground mt-1">Pensions of {formatCurrency(result.pensions)} are shown separately below</p>}
        </div>
        {result.canShare ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="rounded-xl bg-muted/50 p-5 text-center"><p className="text-sm font-medium">Person 1 ({pctText(pct)}{money(own1) > 0 ? ' plus own assets' : ''})</p><p className="text-2xl font-bold mt-1">{formatCurrency(result.share1)}</p></div>
            <div className="rounded-xl bg-muted/50 p-5 text-center"><p className="text-sm font-medium">Person 2 ({pctText(1 - pct)}{money(own2) > 0 ? ' plus own assets' : ''})</p><p className="text-2xl font-bold mt-1">{formatCurrency(result.share2)}</p></div>
          </div>
        ) : result.pot > 0 ? (
          <div className="rounded-xl bg-destructive/10 p-4 text-sm text-destructive">
            The own assets come to as much as everything left after the mortgage and debts, so there is nothing to share. Check that they are included in the savings or property above.
          </div>
        ) : (
          <div className="rounded-xl bg-destructive/10 p-4 text-sm text-destructive">
            Apart from pensions there is nothing to divide: the mortgage and debts are at least as large as everything else. The calculator does not split a net debt. Who pays which debt is for the two of you to agree or for the court to decide, and a lender can still pursue either of you for a joint debt.
          </div>
        )}
        <table className="w-full text-sm">
          <tbody>
            <tr className="border-b border-border/50"><td className="py-2">Property Equity</td><td className="text-right tabular-nums">{formatCurrency(result.equity)}</td></tr>
            <tr className="border-b border-border/50"><td className="py-2">Savings</td><td className="text-right tabular-nums">{formatCurrency(money(savings))}</td></tr>
            <tr className="border-b border-border/50"><td className="py-2">Debts</td><td className="text-right tabular-nums">{formatCurrency(-money(debts))}</td></tr>
            {money(own1) + money(own2) > 0 && <tr className="border-b border-border/50"><td className="py-2">Own assets left out of the sharing</td><td className="text-right tabular-nums">{formatCurrency(-(money(own1) + money(own2)))}</td></tr>}
            <tr className="border-b border-border/50 font-medium"><td className="py-2">To share</td><td className="text-right tabular-nums">{formatCurrency(Math.max(0, result.shared))}</td></tr>
          </tbody>
        </table>

        {result.pensions > 0 && (
          <div className="rounded-xl bg-muted/50 p-4 text-sm space-y-1">
            <p className="font-medium">Pensions: {formatCurrency(result.pensionTarget1)} for Person 1 and {formatCurrency(result.pensionTarget2)} for Person 2</p>
            {Math.abs(result.pensionMove) < 0.005 ? (
              <p>Nothing needs to move between the pensions.</p>
            ) : result.pensionMove > 0 ? (
              <p>That means moving {formatCurrency(result.pensionMove)}, or {pctText(result.pensionMove / money(pensions1))} of Person 1&apos;s pension, to Person 2.</p>
            ) : (
              <p>That means moving {formatCurrency(-result.pensionMove)}, or {pctText(-result.pensionMove / money(pensions2))} of Person 2&apos;s pension, to Person 1.</p>
            )}
            <p className="text-muted-foreground">This takes a court order or, in Scotland, a registered agreement. Equal transfer values do not always give equal incomes, so ask an expert before you share or trade a final salary or other defined benefit pension.</p>
          </div>
        )}

        {keep && result.canShare && money(property) > 0 && (
          <div className="rounded-xl border border-border p-4 text-sm space-y-1">
            <p className="font-medium">If {stays} keeps the home</p>
            {keep.payment > 0 ? (
              <>
                <p>{stays} would owe {leaves} {formatCurrency(keep.payment)}, with {leaves} also taking the savings and paying the debts.</p>
                {mortgageN > 0 ? (
                  <p>Borrowing all of it would take the mortgage from {formatCurrency(mortgageN)} to {formatCurrency(keep.newMortgage)}. A lender has to agree that on {stays}&apos;s own income, and has to agree before {leaves} comes off the current mortgage.</p>
                ) : (
                  <p>Borrowing all of it would mean a new mortgage of {formatCurrency(keep.newMortgage)}, which a lender has to agree on {stays}&apos;s own income.</p>
                )}
              </>
            ) : (
              <p>
                {result.equity < 0
                  ? `The home is worth ${formatCurrency(-result.equity)} less than the mortgage, so there is nothing to buy out. ${stays} would take on that shortfall and get ${formatCurrency(keep.alsoGets)} of the savings.`
                  : `${stays}'s share covers the equity, so nothing is owed for the home${keep.alsoGets > 0 ? `, and ${stays} would also get ${formatCurrency(keep.alsoGets)} of the savings` : ''}.`}
                {mortgageN > 0 && ` A lender still has to agree to the ${formatCurrency(mortgageN)} mortgage in one name.`}
              </p>
            )}
            {keepOwn && keepOwn.payment > keep.payment && (
              <p>This counts {stays}&apos;s own assets towards the home. If {stays} keeps {formatCurrency(ownSavings)} of them as savings, {stays} would owe {leaves} {formatCurrency(keepOwn.payment)} instead, and borrowing all of that would mean a mortgage of {formatCurrency(keepOwn.newMortgage)}.</p>
            )}
          </div>
        )}

        <div className="rounded-xl border border-border p-4 text-sm text-muted-foreground space-y-2">
          <p>England and Wales: what you built up together starts at 50/50, then the court looks at needs, earning capacity, contributions and the welfare of any children under 18. What one of you owned before, inherited or was given is not shared equally just because the marriage was long, but it can be used to meet needs. Northern Ireland weighs much the same factors.</p>
          <p>Scotland: only matrimonial property is shared, meaning what either of you acquired during the marriage up to the date you separated, plus a home bought before the marriage for the family. Gifts and inheritances are left out, and so is any part of a pension built up before the marriage or after separation. Leave those out, or enter them as own assets.</p>
          <p>In England and Wales an agreement between you is not binding until a court approves it. In Scotland a separation agreement you have both signed can bind you without a court, so take advice before you sign. This is a simplified guide, so take legal advice on your own circumstances.</p>
        </div>
      </div>
    </div>
  )
}
