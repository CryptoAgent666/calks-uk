import { useState, useMemo } from 'react'
import { formatCurrency } from '@/utils'

// Student Finance England, new full-time students, 2026/27 full-year rates ("How you're
// assessed and paid 2026 to 2027"). The loan falls by £1 for every £X of household income
// over £25,000 until only the basic rate is left (max minus the largest income assessment).
type Living = 'home' | 'away' | 'london'
export const MAINTENANCE_LOAN_2026_27: Record<Living, { label: string; max: number; incomePerPound: number; maxAssessment: number }> = {
  home: { label: 'Living with parents', max: 9_118, incomePerPound: 6.54, maxAssessment: 5_105 }, // basic rate £4,013
  away: { label: 'Away from home, outside London', max: 10_830, incomePerPound: 6.47, maxAssessment: 5_782 }, // basic £5,048
  london: { label: 'Away from home, in London', max: 14_135, incomePerPound: 6.36, maxAssessment: 7_096 }, // basic £7,039
}
const INCOME_THRESHOLD = 25_000
const TUITION_FEE_LOAN = 9_790 // up to, 2026/27, paid to the university

// Students entitled to certain benefits (lone parents, some disabled students) can borrow more:
// £1 less for every £X of income between £25,000 and £42,875, then the normal loan above that.
const BENEFITS_LOAN: Record<Living, { max: number; incomePerPound: number }> = {
  home: { max: 10_757, incomePerPound: 4.088 }, away: { max: 12_345, incomePerPound: 4.179 }, london: { max: 15_415, incomePerPound: 4.37 },
}
const BENEFITS_TAPER_END = 42_875
// NHS Bursary years (NHS Bursary Scheme Rules, 15th edition, 2026/27) and the reduced-rate loan
// that goes with them (Education (Student Support) Regulations 2011, reg 80, 2026/27 amounts).
const NHS_GRANT = 1_081
const NHS_BURSARY_MAX: Record<Living, number> = { home: 2_384, away: 2_855, london: 3_447 }
const NHS_CONTRIBUTION_FROM = 28_166
const REDUCED_RATE_LOAN: Record<Living, number> = { home: 2_122, away: 2_828, london: 3_970 }
// Final year of the course: regulation 80(2)(a)
const REDUCED_RATE_LOAN_FINAL: Record<Living, number> = { home: 1_609, away: 2_204, london: 3_039 }
const NHS_PARENT_SUPPORT = 2_000

// What the student is studying decides which bursary, if any, is paid. England, 2026/27:
// NHS Learning Support Fund, DfE teacher training bursaries, NHSBSA undergraduate social work bursary.
export const STUDY = {
  other: { label: 'Any other degree', grant: 0 },
  nhs: { label: 'Nursing, midwifery, allied health', grant: 5_000 },
  nhsBursaryFinal: { label: 'Medicine/dentistry, final year', grant: 0 },
  nhsBursary: { label: 'Medicine/dentistry, other NHS years', grant: 0 },
  pgce29: { label: 'PGCE maths, physics, chemistry, IT', grant: 29_000 },
  pgce20: { label: 'PGCE languages, design & technology', grant: 20_000 },
  pgce5: { label: 'PGCE biology or geography', grant: 5_000 },
  pgce0: { label: 'PGCE in any other subject', grant: 0 },
  swLondon: { label: 'Social work degree, London', grant: 5_262.5 },
  swElse: { label: 'Social work degree, elsewhere', grant: 4_862.5 },
}
export type Study = keyof typeof STUDY
// Teacher training that starts from 1 August 2027 (DfE, published 3 December 2026)
const PGCE_FROM_AUGUST_2027: Partial<Record<Study, string>> = {
  pgce29: '£18,000 with a relevant degree, or £10,000 with an unrelated one',
  pgce20: '£10,000 for languages. For design and technology it is £18,000 with a technology-related degree',
  pgce5: 'nothing for biology or geography',
  pgce0: '£5,000 for music, religious education or citizenship, and nothing for most others',
}

export function maintenanceLoan(householdIncome: number, living: Living, careLeaver: boolean, benefits = false) {
  const rates = MAINTENANCE_LOAN_2026_27[living]
  const more = BENEFITS_LOAN[living]
  // From 2026/27 a care leaver's household income is not used, so the maximum can be borrowed
  if (careLeaver) return benefits ? more.max : rates.max
  if (benefits && householdIncome <= BENEFITS_TAPER_END) return more.max - Math.floor(Math.max(0, householdIncome - INCOME_THRESHOLD) / more.incomePerPound)
  const assessment = Math.min(Math.floor(Math.max(0, householdIncome - INCOME_THRESHOLD) / rates.incomePerPound), rates.maxAssessment)
  return rates.max - assessment
}

export function nhsBursary(householdIncome: number, living: Living) {
  const contribution = householdIncome < NHS_CONTRIBUTION_FROM ? 0 : 45 + Math.floor((householdIncome - NHS_CONTRIBUTION_FROM) / 9.5)
  return NHS_GRANT + Math.max(0, NHS_BURSARY_MAX[living] - contribution)
}

export function calculate(householdIncome: number, living: Living, careLeaver: boolean, benefits: boolean, study: Study, hasChild: boolean) {
  const nhsYears = study.startsWith('nhsBursary')
  const loan = nhsYears ? (study === 'nhsBursaryFinal' ? REDUCED_RATE_LOAN_FINAL : REDUCED_RATE_LOAN)[living] : maintenanceLoan(householdIncome, living, careLeaver, benefits)
  const bursaryTotal = nhsYears ? nhsBursary(householdIncome, living) : STUDY[study].grant + (study === 'nhs' && hasChild ? NHS_PARENT_SUPPORT : 0)
  const totalSupport = loan + bursaryTotal // paid to the student
  const totalPackage = totalSupport + (nhsYears ? 0 : TUITION_FEE_LOAN)
  const monthlySinceGrant = totalSupport / 9 // 9 months academic year
  const weeklySinceGrant = totalSupport / 39

  return { loan, bursaryTotal, totalSupport, totalPackage, monthlySinceGrant, weeklySinceGrant }
}

export default function StudentAllowanceCalculator() {
  const [income, setIncome] = useState('30000')
  const [living, setLiving] = useState<Living>('away')
  const [careLeaver, setCareLeaver] = useState(false)
  const [benefits, setBenefits] = useState(false)
  const [hasChild, setHasChild] = useState(false)
  const [disabled, setDisabled] = useState(false)
  const [study, setStudy] = useState<Study>('other')

  const i = parseFloat(income.replace(/[£,\s]/g, '')) || 0

  const result = useMemo(() => calculate(i, living, careLeaver, benefits, study, hasChild), [i, living, careLeaver, benefits, study, hasChild])

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div><label className="block text-sm font-medium mb-2">Household Income</label><div className="relative"><span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">£</span><input type="text" inputMode="numeric" value={income} onChange={(e) => setIncome(e.target.value)} className="w-full rounded-xl border border-input bg-background px-8 py-3 text-lg font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Household Income" /></div></div>
        <div><label className="block text-sm font-medium mb-2">Where you will live</label><select value={living} onChange={(e) => setLiving(e.target.value as Living)} className="w-full rounded-xl border border-input bg-background px-4 py-3 text-lg font-medium focus:outline-none focus:ring-2 focus:ring-ring" aria-label="Where you will live">{Object.entries(MAINTENANCE_LOAN_2026_27).map(([k, r]) => <option key={k} value={k}>{r.label}</option>)}</select></div>
      </div>
      <div><label htmlFor="stu-study" className="block text-sm font-medium mb-2">What you are studying</label><select id="stu-study" value={study} onChange={(e) => setStudy(e.target.value as Study)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring">{(Object.keys(STUDY) as Study[]).map((k) => <option key={k} value={k}>{STUDY[k].label}</option>)}</select></div>
      <div className="space-y-3">
        <label className="flex items-center gap-3 cursor-pointer"><input type="checkbox" checked={careLeaver} onChange={(e) => setCareLeaver(e.target.checked)} className="h-5 w-5 shrink-0 rounded border-border" /><span className="text-sm">I'm a care leaver (household income is not used for the loan)</span></label>
        <label className="flex items-center gap-3 cursor-pointer"><input type="checkbox" checked={benefits} onChange={(e) => setBenefits(e.target.checked)} className="h-5 w-5 shrink-0 rounded border-border" /><span className="text-sm">I can get benefits while studying (such as lone parents and some disabled students)</span></label>
        <label className="flex items-center gap-3 cursor-pointer"><input type="checkbox" checked={hasChild} onChange={(e) => setHasChild(e.target.checked)} className="h-5 w-5 shrink-0 rounded border-border" /><span className="text-sm">I have a dependent child under 15</span></label>
        <label className="flex items-center gap-3 cursor-pointer"><input type="checkbox" checked={disabled} onChange={(e) => setDisabled(e.target.checked)} className="h-5 w-5 shrink-0 rounded border-border" /><span className="text-sm">I have a disability, long-term illness, or a condition such as dyslexia</span></label>
      </div>
      <p className="text-xs text-muted-foreground">Maintenance Loan figures are Student Finance England full-year rates for new students in 2026/27 (the final year pays less). Students from Wales, Scotland and Northern Ireland apply to their own funding body.</p>

      <div className="space-y-4 animate-fade-in-up">
        <div className="rounded-2xl bg-primary/10 p-6 text-center">
          <p className="text-sm text-muted-foreground">Total Annual Support Paid to You</p>
          <p className="text-3xl font-bold text-primary mt-1">{formatCurrency(result.totalSupport)}</p>
          <p className="text-sm text-muted-foreground mt-1">{formatCurrency(result.monthlySinceGrant)}/month &middot; {formatCurrency(result.weeklySinceGrant)}/week (term time)</p>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div className="rounded-xl bg-muted/50 p-4 text-center"><p className="text-xs text-muted-foreground">Maintenance Loan (repayable)</p><p className="text-lg font-bold">{formatCurrency(result.loan)}</p></div>
          <div className="rounded-xl bg-green-100 dark:bg-green-950 p-4 text-center"><p className="text-xs text-muted-foreground">Bursaries / Grants (not repaid)</p><p className="text-lg font-bold text-green-700 dark:text-green-400">{formatCurrency(result.bursaryTotal)}</p></div>
        </div>
        <div className="rounded-xl border border-border p-4 text-sm text-muted-foreground space-y-1">
          {study.startsWith('nhsBursary')
            ? <p>In NHS Bursary years the NHS pays up to £9,790 of your tuition fees, but only up to £3,930 on a graduate entry course, where you may get a loan for the rest. Your living cost loan is a flat reduced rate, lower again in the final year. The bursary is £1,081 plus an amount that falls with household income. It usually starts in year 5, or year 2 of a graduate course. Apply to both the NHS and Student Finance England each year. The NHS needs your form within 9 months of the start of the academic year.</p>
            : <p>Tuition Fee Loan, paid straight to your university: up to {formatCurrency(TUITION_FEE_LOAN)}. Total package including it: {formatCurrency(result.totalPackage)}.</p>}
          {study.startsWith('sw') && <p>You can only apply from the second year of a social work degree, so a first-year student gets the loan alone. The bursaries are limited in number, and your university puts names forward. Do not count on one until it is confirmed.</p>}
          {PGCE_FROM_AUGUST_2027[study] && <p className="font-medium text-foreground">The figures here are for courses that start by 31 July 2027. If yours starts from 1 August 2027, the bursary is {PGCE_FROM_AUGUST_2027[study]}.</p>}
          {study.startsWith('pgce') && STUDY[study].grant > 0 && <p>Teacher training bursaries need a degree at 2:2 or above. A scholarship can replace the bursary in some subjects and pays a little more.</p>}
          {careLeaver && <p>Your council also pays a £2,000 higher education bursary. It is paid once for the whole course, so it is not in the yearly total.</p>}
          {hasChild && study.startsWith('nhsBursary') && <p>Ask the NHS about its own parents' learning allowance, dependants' allowance and childcare allowance. They are not in the total.</p>}
          {hasChild && !study.startsWith('nhsBursary') && <p>Ask about Parents' Learning Allowance (£50 to £2,024 a year on a low household income) and the Childcare Grant. They are not in the total.{study === 'nhs' ? ' The NHS parental support of £2,000 is.' : ''}</p>}
          {disabled && <p>Disabled Students' Allowance pays for equipment and support you need, up to £27,783 a year. It is not cash to live on: most of it goes straight to suppliers, so it is not in the total.{study.startsWith('nhsBursary') ? ' In NHS Bursary years you apply to the NHS for it.' : ''}</p>}
        </div>
      </div>
    </div>
  )
}
