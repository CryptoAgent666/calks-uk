import { useState, useMemo } from 'react'
import { formatCurrency } from '@/utils'

function calculate(property: number, mortgage: number, pensions1: number, pensions2: number, savings: number, debts: number, hasChildren: boolean) {
  const equity = property - mortgage
  const totalAssets = equity + pensions1 + pensions2 + savings - debts
  const halfShare = totalAssets / 2
  // With no net assets there is nothing to divide, and the carer adjustment must not hand the carer more debt
  const hasNetAssets = totalAssets > 0

  // Needs-based adjustment (simplified): 5% of the total moves to the primary carer, a 55/45 split
  const childAdjustment = hasChildren && hasNetAssets ? totalAssets * 0.05 : 0

  const share1 = halfShare + childAdjustment
  const share2 = halfShare - childAdjustment

  return { totalAssets, equity, halfShare, share1, share2, childAdjustment, hasNetAssets }
}

// Marriage length (years) from which courts more often share everything, pre-marriage assets included
const LONG_MARRIAGE_YEARS = 15

// Defined at module level: a component declared inside render is remounted on every
// keystroke, which drops focus after each digit.
const Input = ({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) => (
  <div><label className="block text-sm font-medium mb-2">{label}</label><div className="relative"><span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">£</span><input type="text" inputMode="numeric" value={value} onChange={(e) => onChange(e.target.value)} aria-label={label} className="w-full rounded-xl border border-input bg-background px-8 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring" /></div></div>
)

export default function DivorceSettlementCalculator() {
  const [property, setProperty] = useState('350000')
  const [mortgage, setMortgage] = useState('150000')
  const [pensions1, setPensions1] = useState('50000')
  const [pensions2, setPensions2] = useState('20000')
  const [savings, setSavings] = useState('30000')
  const [debts, setDebts] = useState('5000')
  const [years, setYears] = useState('12')
  const [children, setChildren] = useState(true)

  const result = useMemo(() => calculate(parseFloat(property.replace(/[£,\s]/g, ''))||0, parseFloat(mortgage.replace(/[£,\s]/g, ''))||0, parseFloat(pensions1.replace(/[£,\s]/g, ''))||0, parseFloat(pensions2.replace(/[£,\s]/g, ''))||0, parseFloat(savings.replace(/[£,\s]/g, ''))||0, parseFloat(debts.replace(/[£,\s]/g, ''))||0, children), [property,mortgage,pensions1,pensions2,savings,debts,children])
  // Years married drives the note below only; the illustrative split does not change with it
  const yearsNum = parseInt(years) || 0


  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <Input label="Property Value" value={property} onChange={setProperty} />
        <Input label="Mortgage" value={mortgage} onChange={setMortgage} />
        <Input label="Pension (Person 1)" value={pensions1} onChange={setPensions1} />
        <Input label="Pension (Person 2)" value={pensions2} onChange={setPensions2} />
        <Input label="Savings / Investments" value={savings} onChange={setSavings} />
        <Input label="Debts" value={debts} onChange={setDebts} />
        <div><label className="block text-sm font-medium mb-2">Years Married</label><input type="number" min="0" max="50" value={years} onChange={(e) => setYears(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Years Married" /></div>
      </div>
      <label className="flex items-center gap-3 cursor-pointer"><input type="checkbox" checked={children} onChange={(e) => setChildren(e.target.checked)} className="h-5 w-5 rounded border-border" /><span className="text-sm">Dependent children (primary carer adjustment)</span></label>

      <div className="space-y-4 animate-fade-in-up">
        <div className="rounded-2xl bg-primary/10 p-6 text-center">
          <p className="text-sm text-muted-foreground">Total Matrimonial Assets</p>
          <p className="text-3xl font-bold text-primary mt-1">{formatCurrency(result.totalAssets)}</p>
        </div>
        {result.hasNetAssets ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="rounded-xl bg-muted/50 p-5 text-center"><p className="text-sm font-medium">{children ? 'Person 1 (primary carer)' : 'Person 1'}</p><p className="text-2xl font-bold mt-1">{formatCurrency(result.share1)}</p></div>
            <div className="rounded-xl bg-muted/50 p-5 text-center"><p className="text-sm font-medium">Person 2</p><p className="text-2xl font-bold mt-1">{formatCurrency(result.share2)}</p></div>
          </div>
        ) : (
          <div className="rounded-xl bg-destructive/10 p-4 text-sm text-destructive">
            There are no net assets to divide: the mortgage and debts are at least as large as everything else. The calculator does not split a net debt. Who pays which debt is for the two of you to agree or for the court to decide, and a lender can still pursue either of you for a joint debt.
          </div>
        )}
        <table className="w-full text-sm">
          <tbody>
            <tr className="border-b border-border/50"><td className="py-2">Property Equity</td><td className="text-right tabular-nums">{formatCurrency(result.equity)}</td></tr>
            <tr className="border-b border-border/50"><td className="py-2">Pensions (combined)</td><td className="text-right tabular-nums">{formatCurrency((parseFloat(pensions1.replace(/[£,\s]/g, ''))||0) + (parseFloat(pensions2.replace(/[£,\s]/g, ''))||0))}</td></tr>
            <tr className="border-b border-border/50"><td className="py-2">Savings</td><td className="text-right tabular-nums">{formatCurrency(parseFloat(savings.replace(/[£,\s]/g, ''))||0)}</td></tr>
            <tr className="border-b border-border/50"><td className="py-2 text-destructive">Debts</td><td className="text-right tabular-nums text-destructive">-{formatCurrency(parseFloat(debts.replace(/[£,\s]/g, ''))||0)}</td></tr>
          </tbody>
        </table>
        <div className="rounded-xl bg-muted/30 p-4 text-sm text-muted-foreground space-y-1">
          {yearsNum < 5 && <p>Under 5 years of marriage the courts more often depart from equal sharing and give weight to what each party brought in, especially where there are no children.</p>}
          {yearsNum >= LONG_MARRIAGE_YEARS && <p>After {LONG_MARRIAGE_YEARS} years or more of marriage, equal sharing of everything, including assets that predate the marriage, is more likely.</p>}
          <p>The illustrative split above does not change with the number of years entered. Its only adjustment moves 5% of the total to the primary carer, a 55/45 split, when dependent children are ticked and there are net assets to divide.</p>
        </div>
        <div className="rounded-xl border border-border p-4 text-sm text-muted-foreground space-y-2">
          <p>England and Wales: the starting point is 50/50, but courts consider needs, contributions, earning capacity and the welfare of children. Pensions are entered at their transfer value, but a pound of pension is not worth a pound of cash, because it is taxed when drawn and cannot be reached until pension age.</p>
          <p>Scotland: only matrimonial property is shared, meaning what either of you acquired during the marriage up to the date you separated, plus a home bought before the marriage for the family. Gifts and inheritances are left out, and so is any part of a pension built up before the marriage or after separation. This calculator adds up everything you enter, so leave those out for a Scottish divorce.</p>
          <p>This is a simplified guide. Take legal advice on your own circumstances.</p>
        </div>
      </div>
    </div>
  )
}
