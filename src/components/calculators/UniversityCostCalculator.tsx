import { useState, useMemo } from 'react'
import { formatCurrency } from '@/utils'

// England undergraduate fee caps, SI 2026/329. The 2027/28 cap also applies to students already on a course.
// No cap is set for 2028/29 onwards, so the 2027/28 figure is held.
const FEE_2026_27 = 9_790
const FEE_2027_28 = 10_050
const PLACEMENT_FEE = 2_010 // sandwich placement year, 2027/28 cap (£1,955 in 2026/27)
// Maximum maintenance loan 2026/27 (England, household income £25,000 or less), by where the student lives in term.
const MAINTENANCE_LOANS: Record<string, number> = { london: 14_135, other: 10_830, parents: 9_118 }

// Reduced-rate loan for a final year on the NHS Bursary, 2026/27 (Education (Student Support) Regulations 2011, reg 80(2)(a)).
const NHS_FINAL_YEAR_LOANS: Record<string, number> = { london: 3_039, other: 2_204, parents: 1_609 }

// feeYears: years charged at the full cap. loanYears: years on the full maintenance loan. The NHS Bursary pays
// medicine and dentistry fees from year 5, when only a reduced maintenance loan is available. On a 5-year course
// that is the final year.
const COURSES: Record<string, { label: string; years: number; feeYears: number; loanYears: number; placement?: boolean; nhsFinalYear?: boolean }> = {
  y3: { label: '3 years', years: 3, feeYears: 3, loanYears: 3 },
  y4: { label: '4 years', years: 4, feeYears: 4, loanYears: 4 },
  y4p: { label: '4 years with a placement year', years: 4, feeYears: 3, loanYears: 4, placement: true },
  y5: { label: '5 years', years: 5, feeYears: 5, loanYears: 5 },
  y5m: { label: '5 years (medicine or dentistry)', years: 5, feeYears: 4, loanYears: 4, nhsFinalYear: true },
}

function calculate(course: string, location: string, monthlySpending: number) {
  const { years, feeYears, loanYears, placement = false, nhsFinalYear = false } = COURSES[course] ?? COURSES.y3
  const tuitionTotal = FEE_2026_27 + FEE_2027_28 * (feeYears - 1) + (placement ? PLACEMENT_FEE : 0)
  const maintenanceLoan = MAINTENANCE_LOANS[location] ?? MAINTENANCE_LOANS.other
  const nhsLoan = nhsFinalYear ? (NHS_FINAL_YEAR_LOANS[location] ?? NHS_FINAL_YEAR_LOANS.other) : 0
  const totalMaintenanceLoan = maintenanceLoan * loanYears + nhsLoan

  const monthlyLiving = monthlySpending * 9 // ~9 months per academic year
  const totalLiving = monthlyLiving * years
  const totalDebt = tuitionTotal + totalMaintenanceLoan
  // Living costs the maintenance loan does not cover, over the whole course
  const shortfall = Math.max(0, totalLiving - totalMaintenanceLoan)

  return { tuitionTotal, maintenanceLoan, totalMaintenanceLoan, totalLiving, totalDebt, shortfall, monthlyLiving, years, loanYears, placement, nhsLoan }
}

export default function UniversityCostCalculator() {
  const [course, setCourse] = useState('y3')
  const [location, setLocation] = useState('other')
  const [spending, setSpending] = useState('900')

  const s = Math.max(0, parseFloat(spending) || 0)
  const result = useMemo(() => calculate(course, location, s), [course, location, s])

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div><label className="block text-sm font-medium mb-2">Course Length</label><select value={course} onChange={(e) => setCourse(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring" aria-label="Course Length">{Object.entries(COURSES).map(([key, c]) => <option key={key} value={key}>{c.label}</option>)}</select></div>
        <div className="sm:col-span-2"><label className="block text-sm font-medium mb-2">Term-time accommodation</label><select value={location} onChange={(e) => setLocation(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring" aria-label="Term-time accommodation"><option value="london">Away from home, London</option><option value="other">Away from home, outside London</option><option value="parents">Living with parents</option></select></div>
        <div><label className="block text-sm font-medium mb-2">Monthly Spending</label><div className="relative"><span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">£</span><input type="number" min="0" value={spending} onChange={(e) => setSpending(e.target.value)} className="w-full rounded-xl border border-input bg-background px-8 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Monthly Spending" /></div></div>
      </div>

      <div className="space-y-4 animate-fade-in-up">
        <div className="rounded-2xl bg-destructive/10 p-6 text-center">
          <p className="text-sm text-muted-foreground">Total Student Debt</p>
          <p className="text-3xl font-bold text-destructive mt-1">{formatCurrency(result.totalDebt)}</p>
          <p className="text-sm text-muted-foreground mt-1">Tuition + maintenance loans over {result.years} years, starting in 2026/27</p>
        </div>
        <table className="w-full text-sm">
          <tbody>
            <tr className="border-b border-border/50"><td className="py-2">Tuition fees ({formatCurrency(FEE_2026_27)} in 2026/27, {formatCurrency(FEE_2027_28)} a year from 2027/28{result.placement ? `, placement year ${formatCurrency(PLACEMENT_FEE)}` : ''})</td><td className="text-right tabular-nums">{formatCurrency(result.tuitionTotal)}</td></tr>
            <tr className="border-b border-border/50"><td className="py-2">Maintenance loan ({result.loanYears} x {formatCurrency(result.maintenanceLoan)}{result.nhsLoan > 0 ? `, year 5 ${formatCurrency(result.nhsLoan)}` : ''})</td><td className="text-right tabular-nums">{formatCurrency(result.totalMaintenanceLoan)}</td></tr>
            <tr className="border-b border-border/50"><td className="py-2">Living costs ({result.years} x 9 months)</td><td className="text-right tabular-nums">{formatCurrency(result.totalLiving)}</td></tr>
            <tr className="border-b border-border/50"><td className="py-2">Living costs not covered by the maintenance loan</td><td className="text-right tabular-nums">{formatCurrency(result.shortfall)}</td></tr>
            <tr className="font-semibold"><td className="py-2">Total Debt (loans only)</td><td className="text-right tabular-nums text-destructive">{formatCurrency(result.totalDebt)}</td></tr>
          </tbody>
        </table>
        <div className="rounded-xl border border-border p-4 text-sm text-muted-foreground">
          <p>Plan 5 repayment: 9% of earnings above £25,000 (£26,025 from 6 April 2027). Interest: RPI only, currently 4.1%, with no income-based margin.</p>
          <p className="mt-1">Just over half of Plan 5 borrowers are forecast to repay in full (DfE, July 2026); the rest have the balance written off after 40 years.</p>
          <p className="mt-1">Maintenance loan shown at the maximum (household income £25,000 or less); use the maintenance loan calculator for your household income.{result.nhsLoan > 0 ? '' : ' The final-year loan is lower (at most £10,242 outside London, £13,096 in London and £8,579 at home), so the real total is a little less.'}</p>
          {result.placement && <p className="mt-1">A placement year on a sandwich course is charged at up to 20% of the full fee ({formatCurrency(PLACEMENT_FEE)} in 2027/28). If the placement is paid, the maintenance loan for that year is also reduced, which this total does not show.</p>}
          {result.nhsLoan > 0 && <p className="mt-1">In year 5 the NHS pays the tuition fee and a bursary of up to {location === 'london' ? '£4,528' : location === 'parents' ? '£3,465' : '£3,936'} a year, which you do not repay and which is not counted here. You can still take a reduced maintenance loan, and the total includes it. The <a href="/calculator/student-allowance-calculator/" className="text-primary underline">student allowance calculator</a> works out the bursary for your household income.</p>}
          <p className="mt-1">The fee cap for 2028/29 onwards has not been set, so the 2027/28 figure is used for every later year.</p>
        </div>
      </div>
    </div>
  )
}
