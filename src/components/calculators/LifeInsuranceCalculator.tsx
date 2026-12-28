import { useState, useMemo } from 'react'
import { formatCurrency, yearsInput } from '@/utils'

function calculate(annualIncome: number, yearsToReplace: number, mortgage: number, otherDebts: number, childrenCosts: number, funeralCosts: number, savings: number, existingCover: number) {
  const incomeReplacement = annualIncome * yearsToReplace
  const totalNeeds = incomeReplacement + mortgage + otherDebts + childrenCosts + funeralCosts
  const totalResources = savings + existingCover
  const coverNeeded = Math.max(0, totalNeeds - totalResources)

  return { incomeReplacement, totalNeeds, totalResources, coverNeeded, mortgage, otherDebts, childrenCosts, funeralCosts }
}

// Defined at module level: a component declared inside render is remounted on every
// keystroke, which drops focus after each digit.
// Negative amounts are treated as zero.
const money = (v: string) => Math.max(0, parseFloat(v.replace(/[£,\s]/g, '')) || 0)

const Input = ({ label, value, onChange, placeholder, hint }: { label: string; value: string; onChange: (v: string) => void; placeholder?: string; hint?: string }) => (
  <div>
    <label className="block text-sm font-medium mb-2">{label}</label>
    <div className="relative"><span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">£</span>
      <input type="text" inputMode="numeric" value={value} onChange={(e) => onChange(e.target.value)} aria-label={label} placeholder={placeholder} className="w-full rounded-xl border border-input bg-background px-8 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring" /></div>
    {hint && <p className="text-xs text-muted-foreground mt-1">{hint}</p>}
  </div>
)

export default function LifeInsuranceCalculator() {
  const [income, setIncome] = useState('35000')
  const [years, setYears] = useState('15')
  const [mortgage, setMortgage] = useState('200000')
  const [debts, setDebts] = useState('0')
  const [children, setChildren] = useState('0')
  const [funeral, setFuneral] = useState('5000')
  const [savings, setSavings] = useState('10000')
  const [existing, setExisting] = useState('0')

  const y = Math.min(60, Math.max(0, yearsInput(years) || 0))
  // Without these two the cover comes out too low, so ask for them. A typed 0 is an answer.
  // With a 0 in one of them the other does not matter.
  const isZero = (v: string) => v.trim() !== '' && money(v) === 0
  const missing = !isZero(income) && !isZero(years) && (income.trim() === '' || years.trim() === '')
  const result = useMemo(() => calculate(
    money(income), y,
    money(mortgage), money(debts),
    money(children), money(funeral),
    money(savings), money(existing)
  ), [income, y, mortgage, debts, children, funeral, savings, existing])


  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Input label="Annual take-home income or living costs to replace" value={income} onChange={setIncome} hint="Leave out mortgage payments if you enter the mortgage here too, or they count twice." />
        <div><label className="block text-sm font-medium mb-2">Years to Replace Income</label><input type="number" min="1" max="40" value={years} onChange={(e) => setYears(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Years to Replace Income" /></div>
        <Input label="Outstanding Mortgage" value={mortgage} onChange={setMortgage} />
        <Input label="Other Debts" value={debts} onChange={setDebts} />
        <Input label="Children's Costs (education etc.)" value={children} onChange={setChildren} hint="Only costs on top of the yearly figure, such as university." />
        <Input label="Funeral Costs" value={funeral} onChange={setFuneral} />
        <Input label="Existing Savings" value={savings} onChange={setSavings} />
        <Input label="Existing Life Cover" value={existing} onChange={setExisting} />
      </div>

      {(missing || result.totalNeeds === 0) && <p className="rounded-xl border border-border p-4 text-sm text-muted-foreground">Enter the yearly income or living costs to replace and the number of years (0 if you only want to cover a mortgage or debts), then what else the money has to pay for.</p>}
      {!missing && result.totalNeeds > 0 && <div className="space-y-4 animate-fade-in-up">
        <div className="rounded-2xl bg-primary/10 p-6 text-center">
          <p className="text-sm text-muted-foreground">Estimated Life Cover Needed</p>
          <p className="text-3xl font-bold text-primary mt-1">{formatCurrency(result.coverNeeded)}</p>
          {result.coverNeeded === 0 && <p className="text-sm text-muted-foreground mt-1">Your savings and existing cover already meet the needs you entered.</p>}
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div className="rounded-xl bg-muted/50 p-4"><p className="text-xs text-muted-foreground">Total Needs</p><p className="text-lg font-bold">{formatCurrency(result.totalNeeds)}</p></div>
          <div className="rounded-xl bg-green-100 dark:bg-green-950 p-4"><p className="text-xs text-muted-foreground">Already Covered</p><p className="text-lg font-bold text-green-700 dark:text-green-400">{formatCurrency(result.totalResources)}</p></div>
        </div>
        <table className="w-full text-sm">
          <tbody>
            <tr className="border-b border-border/50"><td className="py-2">Income replacement ({+y.toFixed(2)} {y === 1 ? 'year' : 'years'}, not discounted)</td><td className="text-right tabular-nums">{formatCurrency(result.incomeReplacement)}</td></tr>
            <tr className="border-b border-border/50"><td className="py-2">Mortgage</td><td className="text-right tabular-nums">{formatCurrency(result.mortgage)}</td></tr>
            {result.otherDebts > 0 && <tr className="border-b border-border/50"><td className="py-2">Other debts</td><td className="text-right tabular-nums">{formatCurrency(result.otherDebts)}</td></tr>}
            {result.childrenCosts > 0 && <tr className="border-b border-border/50"><td className="py-2">Children's costs</td><td className="text-right tabular-nums">{formatCurrency(result.childrenCosts)}</td></tr>}
            <tr className="border-b border-border/50"><td className="py-2">Funeral costs</td><td className="text-right tabular-nums">{formatCurrency(result.funeralCosts)}</td></tr>
          </tbody>
        </table>
        <p className="text-xs text-muted-foreground">Income replacement is the yearly amount multiplied by the number of years. It is not discounted, so it ignores any interest or investment growth on the payout and any inflation in living costs over those years.</p>
      </div>}
    </div>
  )
}
