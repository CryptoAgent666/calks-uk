import { useState, useMemo } from 'react'
import { formatCurrency } from '@/utils'
import { maintenanceLoan as loanFor, type LivingSituation } from '@/data/maintenance-loan'

// England undergraduate fee caps, SI 2026/329. The 2027/28 cap also applies to students already on a course.
// No cap is set for 2028/29 onwards, so the 2027/28 figure is held.
const FEE_2026_27 = 9_790
const FEE_2027_28 = 10_050
const PLACEMENT_FEE = 2_010 // sandwich placement year, 2027/28 cap (£1,955 in 2026/27)
const FOUNDATION_FEE = 5_760 // classroom-based foundation year, same cap in 2026/27 and 2027/28
// Maintenance loans come from src/data/maintenance-loan.ts (England, 2026/27), by where the student lives in term.
const LIVING: Record<string, LivingSituation> = { london: 'london', other: 'home_away', parents: 'home_parents' }

// Reduced-rate loan for a final year on the NHS Bursary, 2026/27 (Education (Student Support) Regulations 2011, reg 80(2)(a)).
const NHS_FINAL_YEAR_LOANS: Record<string, number> = { london: 3_039, other: 2_204, parents: 1_609 }

// Reduced-rate loan for a placement year with under 10 weeks of study, 2026/27 (same regulations, reg 80(1)(b)). Not means-tested.
const PLACEMENT_YEAR_LOANS: Record<string, number> = { london: 4_607, other: 3_281, parents: 2_461 }

// feeYears: years charged at the full cap. loanYears: years on the maintenance loan, the last of them at the lower
// final-year rate unless the course ends on the NHS Bursary. The NHS Bursary pays
// medicine and dentistry fees from year 5, when only a reduced maintenance loan is available. On a 5-year course
// that is the final year.
const COURSES: Record<string, { label: string; years: number; feeYears: number; loanYears: number; placement?: boolean; foundation?: boolean; nhsFinalYear?: boolean }> = {
  y3: { label: '3 years', years: 3, feeYears: 3, loanYears: 3 },
  y4: { label: '4 years', years: 4, feeYears: 4, loanYears: 4 },
  y4f: { label: '4 years with a classroom-based foundation year', years: 4, feeYears: 3, loanYears: 4, foundation: true },
  y4p: { label: '4 years with a placement year', years: 4, feeYears: 3, loanYears: 4, placement: true },
  y5: { label: '5 years', years: 5, feeYears: 5, loanYears: 5 },
  y5m: { label: '5 years (medicine or dentistry)', years: 5, feeYears: 4, loanYears: 4, nhsFinalYear: true },
}

function calculate(course: string, location: string, monthlySpending: number, householdIncome: number) {
  const { years, feeYears, loanYears, placement = false, foundation = false, nhsFinalYear = false } = COURSES[course] ?? COURSES.y3
  // A foundation year comes first, so every full-fee year after it is charged at the 2027/28 cap
  const tuitionTotal = foundation
    ? FOUNDATION_FEE + FEE_2027_28 * feeYears
    : FEE_2026_27 + FEE_2027_28 * (feeYears - 1) + (placement ? PLACEMENT_FEE : 0)
  const living = LIVING[location] ?? 'home_away'
  const maintenanceLoan = loanFor(householdIncome, living).loan
  const nhsLoan = nhsFinalYear ? (NHS_FINAL_YEAR_LOANS[location] ?? NHS_FINAL_YEAR_LOANS.other) : 0
  const lastLoan = nhsFinalYear ? nhsLoan : loanFor(householdIncome, living, 'standard', true).loan
  const placementLoan = placement ? (PLACEMENT_YEAR_LOANS[location] ?? PLACEMENT_YEAR_LOANS.other) : 0
  const fullLoanYears = nhsFinalYear ? loanYears : loanYears - 1 - (placement ? 1 : 0)
  const totalMaintenanceLoan = maintenanceLoan * fullLoanYears + placementLoan + lastLoan

  const totalLiving = monthlySpending * 9 * years // ~9 months per academic year
  const totalDebt = tuitionTotal + totalMaintenanceLoan
  // Living costs the maintenance loan does not cover, over the whole course
  const shortfall = Math.max(0, totalLiving - totalMaintenanceLoan)

  return { tuitionTotal, maintenanceLoan, lastLoan, fullLoanYears, totalMaintenanceLoan, totalLiving, totalDebt, shortfall, years, placement, placementLoan, foundation, nhsLoan }
}

export default function UniversityCostCalculator() {
  const [course, setCourse] = useState('y3')
  const [location, setLocation] = useState('other')
  const [spending, setSpending] = useState('1146') // average in Save the Student's 2026 survey, rent included
  const [income, setIncome] = useState('25000')

  const s = Math.max(0, parseFloat(spending) || 0)
  // £0 income means the full loan, so an empty box must not be read as zero
  const cleaned = income.replace(/[£,\s]/g, '')
  const parsed = cleaned === '' ? NaN : Number(cleaned)
  const valid = Number.isFinite(parsed) && parsed >= 0
  const h = valid ? parsed : 0
  const result = useMemo(() => calculate(course, location, s, h), [course, location, s, h])

  return (
    <div className="space-y-6">
      <p className="text-sm text-muted-foreground">For students who normally live in England. Scotland, Wales and Northern Ireland fund their own students in different ways: see the table below the calculator.</p>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div><label className="block text-sm font-medium mb-2">Course Length</label><select value={course} onChange={(e) => setCourse(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring" aria-label="Course Length">{Object.entries(COURSES).map(([key, c]) => <option key={key} value={key}>{c.label}</option>)}</select></div>
        <div className="sm:col-span-2"><label className="block text-sm font-medium mb-2">Term-time accommodation</label><select value={location} onChange={(e) => setLocation(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring" aria-label="Term-time accommodation"><option value="london">Away from home, London</option><option value="other">Away from home, outside London</option><option value="parents">Living with parents</option></select></div>
        <div><label className="block text-sm font-medium mb-2">Household Income</label><div className="relative"><span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">£</span><input type="text" inputMode="numeric" value={income} onChange={(e) => setIncome(e.target.value)} className="w-full rounded-xl border border-input bg-background px-8 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring" aria-label="Household Income" /></div><p className="mt-1 text-xs text-muted-foreground">Usually your parents' income before tax. It sets the maintenance loan.</p></div>
        <div><label className="block text-sm font-medium mb-2">Monthly Spending, Including Rent</label><div className="relative"><span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">£</span><input type="number" min="0" value={spending} onChange={(e) => setSpending(e.target.value)} className="w-full rounded-xl border border-input bg-background px-8 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Monthly Spending, Including Rent" /></div><p className="mt-1 text-xs text-muted-foreground">Average £1,146 a month, £1,326 in London (Save the Student survey, 2026).</p></div>
      </div>

      {!valid && <p className="text-sm text-muted-foreground">Enter your household income as a number, for example 25000.</p>}
      {valid && <div className="space-y-4 animate-fade-in-up">
        <div className="rounded-2xl bg-destructive/10 p-6 text-center">
          <p className="text-sm text-muted-foreground">Total Student Debt</p>
          <p className="text-3xl font-bold text-destructive mt-1">{formatCurrency(result.totalDebt)}</p>
          <p className="text-sm text-muted-foreground mt-1">Tuition + maintenance loans over {result.years} years, starting in 2026/27</p>
        </div>
        <table className="w-full text-sm">
          <tbody>
            <tr className="border-b border-border/50"><td className="py-2">Tuition fees ({formatCurrency(result.foundation ? FOUNDATION_FEE : FEE_2026_27)} in 2026/27, {formatCurrency(FEE_2027_28)} a year from 2027/28{result.placement ? `, placement year ${formatCurrency(PLACEMENT_FEE)}` : ''})</td><td className="text-right tabular-nums">{formatCurrency(result.tuitionTotal)}</td></tr>
            <tr className="border-b border-border/50"><td className="py-2">Maintenance loan ({result.fullLoanYears} x {formatCurrency(result.maintenanceLoan)}, {result.placement ? `placement year ${formatCurrency(result.placementLoan)}, ` : ''}{result.nhsLoan > 0 ? 'year 5' : 'final year'} {formatCurrency(result.lastLoan)})</td><td className="text-right tabular-nums">{formatCurrency(result.totalMaintenanceLoan)}</td></tr>
            {s > 0 && <tr className="border-b border-border/50"><td className="py-2">Living costs ({result.years} x 9 months)</td><td className="text-right tabular-nums">{formatCurrency(result.totalLiving)}</td></tr>}
            {s > 0 && <tr className="border-b border-border/50"><td className="py-2">Living costs not covered by the maintenance loan</td><td className="text-right tabular-nums">{formatCurrency(result.shortfall)}</td></tr>}
            <tr className="font-semibold"><td className="py-2">Total Debt (loans only)</td><td className="text-right tabular-nums text-destructive">{formatCurrency(result.totalDebt)}</td></tr>
          </tbody>
        </table>
        <div className="rounded-xl border border-border p-4 text-sm text-muted-foreground">
          <p>Plan 5 repayment: 9% of earnings above £25,000 (£26,025 from 6 April 2027). Interest: RPI only, currently 4.1%, with no income-based margin.</p>
          <p className="mt-1">Just over half of Plan 5 borrowers are forecast to repay in full (DfE, July 2026); the rest have the balance written off after 40 years.</p>
          <p className="mt-1">Maintenance loans use the 2026/27 rates for every year, because later rates have not been published. The <a href="/calculator/student-maintenance-loan-calculator/" className="text-primary underline">maintenance loan calculator</a> covers students who can get benefits, care leavers and students over 60. Interest while you study is not included.</p>
          {result.foundation && <p className="mt-1">The £5,760 fee cap is for classroom-based foundation years, such as business, social sciences and humanities. A foundation year in a science or lab-based subject is charged at the full fee: choose 4 years for that.</p>}
          {result.placement && <p className="mt-1">A placement year on a sandwich course is charged at up to 20% of the full fee ({formatCurrency(PLACEMENT_FEE)} in 2027/28). The total uses the lower maintenance loan for a year with less than 10 weeks of study, {formatCurrency(result.placementLoan)}, which does not depend on income. Unpaid placements in the NHS, a council or research can keep the normal loan.</p>}
          {result.nhsLoan > 0 && <p className="mt-1">In year 5 the NHS pays the tuition fee and a bursary of up to {location === 'london' ? '£4,528' : location === 'parents' ? '£3,465' : '£3,936'} a year, which you do not repay and which is not counted here. You can still take a reduced maintenance loan, and the total includes it. The <a href="/calculator/student-allowance-calculator/" className="text-primary underline">student allowance calculator</a> works out the bursary for your household income.</p>}
          <p className="mt-1">The fee cap for 2028/29 onwards has not been set, so the 2027/28 figure is used for every later year.</p>
        </div>
      </div>}
    </div>
  )
}
