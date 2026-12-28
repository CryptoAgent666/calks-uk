import { useState, useMemo } from 'react'
import { formatCurrency } from '@/utils'
import { lhaWeekly } from '@/data/lha-rates'
import LhaPicker, { usualLhaSize } from '../LhaPicker'

// Simplified Housing Benefit estimate, 2026/27 (DWP benefit and pension rates 2026 to 2027).
// Who can get it: pension age, or supported or temporary housing. Housing Benefit for other working-age
// tenants was abolished on 1 July 2026 (DWP circular HB A6/2026). Premiums are left out on purpose.
type AgeGroup = 'working' | 'spa' | 'mixed'
type Tenancy = 'private' | 'social'

// Non-dependant deductions, weekly (HB Regs 2006 reg 74; Pension Age Regs reg 55)
const NON_DEP_BANDS = [
  { label: 'None', amount: 0 },
  { label: 'Not working, or under £192: £20.40', amount: 20.40 },
  { label: '£192 to £278.99: £46.85', amount: 46.85 },
  { label: '£279 to £364.99: £64.35', amount: 64.35 },
  { label: '£365 to £484.99: £105.20', amount: 105.20 },
  { label: '£485 to £604.99: £119.85', amount: 119.85 },
  { label: '£605 or more: £131.45', amount: 131.45 },
]

// Weekly earnings ignored: the standard amounts (SI 2006/214 Sch 4, SI 2006/213 Sch 4), plus, since
// 5 October 2026, an extra amount for working-age tenants in supported or temporary housing
// (SI 2026/753; DWP circular HB A9/2026). The £17.10 for longer hours is left out.
const EARNINGS_IGNORED = { single: 5, couple: 10, loneParent: 25 }
const EXTRA_IGNORED = { singleUnder25: 61.41, single25: 77.73, coupleUnder25: 61.53, couple25: 119.70 }

const CHILD_ALLOWANCE = 87.88
const CAPITAL_LIMIT = 16_000

interface HousingBenefitInput {
  weeklyRent: number
  lhaRate: number
  tenancy: Tenancy
  isSingle: boolean
  ageGroup: AgeGroup
  reachedSpaBefore2021: boolean
  under25: boolean
  children: number
  weeklyIncome: number
  weeklyEarnings: number
  savings: number
  guaranteeCredit: boolean
  universalCredit: boolean
  nonDepDeduction: number
  specialHousing: boolean
  existingClaim: boolean
}

function calculate(input: HousingBenefitInput) {
  const { weeklyRent, lhaRate, tenancy, isSingle, under25, children, weeklyIncome, weeklyEarnings, savings, nonDepDeduction } = input
  const ageGroup: AgeGroup = isSingle && input.ageGroup === 'mixed' ? 'spa' : input.ageGroup
  const pensionRules = ageGroup !== 'working'
  // Over State Pension age the tick only lifts the LHA limit (SI 2006/214 reg 13C(5))
  const specialHousing = input.specialHousing && (ageGroup !== 'spa' || tenancy === 'private')
  const protectedCouple = ageGroup === 'mixed' && input.existingClaim
  // Protected couples had one partner over State Pension age before 15 May 2019, so before April 2021 too
  const reachedSpaBefore2021 = protectedCouple || input.reachedSpaBefore2021
  // Guarantee Credit, or Universal Credit in supported or temporary housing: all income and savings are ignored
  const guaranteeCredit = pensionRules && input.guaranteeCredit
  const passported = guaranteeCredit || (specialHousing && ageGroup !== 'spa' && input.universalCredit)

  // Who can get it at all
  const barred = ageGroup !== 'spa' && !specialHousing && !protectedCouple ? ageGroup : null
  const overCapital = savings > CAPITAL_LIMIT && !passported

  // Eligible rent: LHA limits ordinary private lets, not supported or temporary housing. The bedroom tax only
  // ever applied to working-age social tenants outside such housing, who now claim Universal Credit.
  const appliesLha = tenancy === 'private' && !specialHousing
  const eligibleRent = appliesLha ? Math.min(weeklyRent, lhaRate) : weeklyRent

  // Maximum Housing Benefit is eligible rent less any non-dependant deduction
  const maximumHB = Math.max(0, eligibleRent - nonDepDeduction)

  // Weekly personal allowance 2026/27, plus £87.88 for each child
  let personalAllowance: number
  if (pensionRules) personalAllowance = isSingle ? (reachedSpaBefore2021 ? 256.00 : 238.00) : (reachedSpaBefore2021 ? 383.35 : 363.25)
  else if (isSingle) personalAllowance = under25 && children === 0 ? 75.65 : 95.55
  else personalAllowance = 150.15
  const applicableAmount = personalAllowance + children * CHILD_ALLOWANCE

  // Tariff income: £1 a week for each £250, or part, above £6,000; State Pension age £1 for each £500, or part, above £10,000
  let tariffIncome = 0
  if (!passported) {
    const disregard = pensionRules ? 10_000 : 6_000
    const step = pensionRules ? 500 : 250
    tariffIncome = Math.ceil(Math.max(0, savings - disregard) / step)
  }

  // Part of any earnings is ignored
  const standardIgnored = !isSingle ? EARNINGS_IGNORED.couple : children > 0 ? EARNINGS_IGNORED.loneParent : EARNINGS_IGNORED.single
  const extraIgnored = !specialHousing || pensionRules ? 0
    : isSingle ? (under25 ? EXTRA_IGNORED.singleUnder25 : EXTRA_IGNORED.single25)
      : under25 ? EXTRA_IGNORED.coupleUnder25 : EXTRA_IGNORED.couple25
  const earningsIgnored = passported ? 0 : Math.min(weeklyEarnings, standardIgnored + extraIgnored)

  const assessedIncome = passported ? 0 : weeklyIncome + weeklyEarnings - earningsIgnored + tariffIncome
  const excessIncome = Math.max(0, assessedIncome - applicableAmount)
  const taper = excessIncome * 0.65

  // Awards under 50p a week are not paid
  const award = overCapital ? 0 : Math.max(0, maximumHB - taper)
  const weeklyHB = award < 0.5 ? 0 : award
  const monthlyHB = weeklyHB * 52 / 12
  const annualHB = weeklyHB * 52

  return { ageGroup, barred, overCapital, specialHousing, protectedCouple, passported, appliesLha, eligibleRent, nonDepDeduction, maximumHB, tariffIncome, earningsIgnored, weeklyHB, monthlyHB, annualHB, taper, applicableAmount }
}

/** Pounds as people type them. Blank is 0; anything that is not an amount is null, so it gets a message and not a wrong answer. */
function money(text: string): number | null {
  const plain = text.replace(/[£,\s]/g, '')
  if (/\..*,/.test(text)) return null // 1.200,50
  return plain === '' ? 0 : /^(\d+\.?\d*|\.\d+)$/.test(plain) ? Number(plain) : null
}

const inputClass = 'w-full rounded-xl border border-input bg-background px-8 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring'
const selectClass = 'w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring'
const tickClass = 'flex items-center gap-3 cursor-pointer'
const buttonClass = (active: boolean) => `px-4 py-2.5 rounded-xl text-sm font-medium border ${active ? 'bg-primary text-primary-foreground border-primary' : 'bg-muted border-border hover:bg-accent'}`

export default function HousingBenefitCalculator() {
  const [rent, setRent] = useState('150')
  const [lha, setLha] = useState('160')
  const [lhaArea, setLhaArea] = useState('')
  const [lhaSize, setLhaSize] = useState<number | null>(null) // null until the visitor picks one
  const [income, setIncome] = useState('280')
  const [earnings, setEarnings] = useState('')
  const [savings, setSavings] = useState('12000')
  const [tenancy, setTenancy] = useState<Tenancy>('private')
  const [single, setSingle] = useState(true)
  const [ageGroup, setAgeGroup] = useState<AgeGroup>('spa')
  const [before2021, setBefore2021] = useState(false)
  const [under25, setUnder25] = useState(false)
  const [children, setChildren] = useState('0')
  const [guaranteeCredit, setGuaranteeCredit] = useState(false)
  const [nonDep, setNonDep] = useState(0)
  const [universalCredit, setUniversalCredit] = useState(false)
  const [specialHousing, setSpecialHousing] = useState(false)
  const [existingClaim, setExistingClaim] = useState(false)

  const c = Math.max(0, parseInt(children) || 0)
  const size = lhaSize ?? usualLhaSize(c, nonDep > 0 ? 1 : 0)
  const lhaText = lhaArea ? lhaWeekly(lhaArea, size).toFixed(2) : lha
  const r = money(rent) ?? 0
  const l = money(lhaText) ?? 0
  const i = money(income) ?? 0
  const e = money(earnings) ?? 0
  const s = money(savings) ?? 0
  const result = useMemo(() => calculate({
    weeklyRent: r, lhaRate: l, tenancy, isSingle: single, ageGroup, reachedSpaBefore2021: before2021, under25, children: c,
    weeklyIncome: i, weeklyEarnings: e, savings: s, guaranteeCredit, universalCredit, nonDepDeduction: NON_DEP_BANDS[nonDep].amount, specialHousing, existingClaim,
  }), [r, l, tenancy, single, ageGroup, before2021, under25, c, i, e, s, guaranteeCredit, universalCredit, nonDep, specialHousing, existingClaim])

  const group = result.ageGroup
  const needsLha = result.appliesLha && l <= 0
  const needed = result.passported ? [] : [['weekly income', income], ['savings', savings]].filter(([, text]) => !/\d/.test(text)).map(([label]) => label)
  const unreadable = [['Weekly Rent', rent], ['LHA Rate', result.appliesLha ? lhaText : ''], ['Weekly Income', income], ['Weekly Earnings', earnings], ['Savings', savings]]
    .filter(([, text]) => money(text) === null).map(([label]) => label)

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-2">
        <button aria-pressed={single} onClick={() => setSingle(true)} className={buttonClass(single)}>Single</button>
        <button aria-pressed={!single} onClick={() => setSingle(false)} className={buttonClass(!single)}>Couple</button>
      </div>
      {single ? (
        <div className="grid grid-cols-2 gap-2">
          <button aria-pressed={group === 'working'} onClick={() => setAgeGroup('working')} className={buttonClass(group === 'working')}>Working age</button>
          <button aria-pressed={group === 'spa'} onClick={() => setAgeGroup('spa')} className={buttonClass(group === 'spa')}>State Pension age</button>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
          <button aria-pressed={group === 'spa'} onClick={() => setAgeGroup('spa')} className={buttonClass(group === 'spa')}>Both reached State Pension age</button>
          <button aria-pressed={group === 'mixed'} onClick={() => setAgeGroup('mixed')} className={buttonClass(group === 'mixed')}>Only one of us has</button>
          <button aria-pressed={group === 'working'} onClick={() => setAgeGroup('working')} className={buttonClass(group === 'working')}>Neither of us has</button>
        </div>
      )}
      <div className="grid grid-cols-2 gap-2">
        <button aria-pressed={tenancy === 'private'} onClick={() => setTenancy('private')} className={buttonClass(tenancy === 'private')}>Private tenant</button>
        <button aria-pressed={tenancy === 'social'} onClick={() => setTenancy('social')} className={buttonClass(tenancy === 'social')}>Council or social tenant</button>
      </div>

      {result.appliesLha && (
        <LhaPicker housingBenefit area={lhaArea} size={size} onChange={(area, picked) => {
          if (picked !== size) setLhaSize(picked)
          if (!area && lhaArea) setLha(lhaText)
          setLhaArea(area)
        }} />
      )}

      <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
        <div><label className="block text-sm font-medium mb-2">Weekly Rent</label><div className="relative"><span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">£</span><input type="text" inputMode="decimal" value={rent} onChange={(e) => setRent(e.target.value)} className={inputClass} aria-label="Weekly Rent" /></div></div>
        {result.appliesLha && (
          <div><label className="block text-sm font-medium mb-2">LHA Rate (weekly)</label><div className="relative"><span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">£</span><input type="text" inputMode="decimal" value={lhaText} onChange={(e) => { setLha(e.target.value); setLhaArea('') }} className={inputClass} aria-label="LHA Rate (weekly)" /></div><p className="text-xs text-muted-foreground mt-1">Filled in when you choose an area</p></div>
        )}
        <div><label className="block text-sm font-medium mb-2">Weekly Income</label><div className="relative"><span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">£</span><input type="text" inputMode="decimal" value={income} onChange={(e) => setIncome(e.target.value)} className={inputClass} aria-label="Weekly Income" /></div><p className="text-xs text-muted-foreground mt-1">Pensions and benefits, for both of you if a couple. Leave out earnings, savings, Child Benefit, PIP, DLA, Attendance Allowance and the Scottish versions of these.</p></div>
        <div><label className="block text-sm font-medium mb-2">Weekly Earnings</label><div className="relative"><span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">£</span><input type="text" inputMode="decimal" value={earnings} placeholder="0" onChange={(e) => setEarnings(e.target.value)} className={inputClass} aria-label="Weekly Earnings" /></div><p className="text-xs text-muted-foreground mt-1">Pay after tax and National Insurance</p></div>
        <div><label className="block text-sm font-medium mb-2">Savings</label><div className="relative"><span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">£</span><input type="text" inputMode="decimal" value={savings} onChange={(e) => setSavings(e.target.value)} className={inputClass} aria-label="Savings" /></div></div>
        <div><label className="block text-sm font-medium mb-2">Dependent Children</label><input type="number" min="0" step="1" value={children} onChange={(e) => setChildren(e.target.value)} className={selectClass} aria-label="Dependent Children" /></div>
        <div className="col-span-2 sm:col-span-1"><label className="block text-sm font-medium mb-2">Non-dependant adult at home</label><select value={nonDep} onChange={(e) => setNonDep(parseInt(e.target.value))} className={selectClass} aria-label="Non-dependant adult at home">{NON_DEP_BANDS.map((b, idx) => <option key={b.label} value={idx}>{b.label}</option>)}</select><p className="text-xs text-muted-foreground mt-1">An adult who lives with you, such as a grown-up child, by their weekly income before tax. Choose None if you or your partner are severely sight impaired, or get Attendance Allowance, the DLA care component, PIP daily living or the Scottish version of one of these. Also choose None if the other adult gets Pension Credit, is a full-time student, or is under 25 on Universal Credit with no earnings. That adult still needs a bedroom, so if you rent privately, add it yourself under Bedrooms you are allowed.</p></div>
      </div>

      <div className="space-y-3">
        {group !== 'working' && !result.protectedCouple && (
          <label className={tickClass}><input type="checkbox" checked={before2021} onChange={(e) => setBefore2021(e.target.checked)} className="h-5 w-5 rounded border-border" /><span className="text-sm">{single ? 'I reached State Pension age before 1 April 2021' : 'One of us reached State Pension age before 1 April 2021'}</span></label>
        )}
        {group !== 'working' && (
          <label className={tickClass}><input type="checkbox" checked={guaranteeCredit} onChange={(e) => setGuaranteeCredit(e.target.checked)} className="h-5 w-5 rounded border-border" /><span className="text-sm">{single ? 'I get' : 'We get'} the Guarantee Credit of Pension Credit</span></label>
        )}
        {(group !== 'spa' || tenancy === 'private') && (
          <label className={tickClass}><input type="checkbox" checked={specialHousing} onChange={(e) => setSpecialHousing(e.target.checked)} className="h-5 w-5 rounded border-border" /><span className="text-sm">{single ? 'I live' : 'We live'} in temporary housing (such as a council B&B or a refuge), or supported or sheltered housing with care, support or supervision{group === 'spa' && ', or in a hostel, mobile home or houseboat'}</span></label>
        )}
        {group !== 'spa' && result.specialHousing && (
          <label className={tickClass}><input type="checkbox" checked={universalCredit} onChange={(e) => setUniversalCredit(e.target.checked)} className="h-5 w-5 rounded border-border" /><span className="text-sm">{single ? 'I get' : 'We get'} Universal Credit</span></label>
        )}
        {group === 'working' && result.specialHousing && !universalCredit && (
          <label className={tickClass}><input type="checkbox" checked={under25} onChange={(e) => setUnder25(e.target.checked)} className="h-5 w-5 rounded border-border" /><span className="text-sm">{single ? 'I am under 25' : 'We are both under 25'}</span></label>
        )}
        {group === 'mixed' && (
          <label className={tickClass}><input type="checkbox" checked={existingClaim} onChange={(e) => setExistingClaim(e.target.checked)} className="h-5 w-5 rounded border-border" /><span className="text-sm">Before 15 May 2019, the older of us had reached State Pension age and we started Pension Credit as a couple, or were already getting Housing Benefit, and we have had at least one of the two without a break since</span></label>
        )}
      </div>

      {result.barred ? (
        <div className="rounded-2xl bg-destructive/10 p-6 text-sm">
          <p className="text-lg font-bold text-destructive">You cannot get Housing Benefit for this home</p>
          {result.barred === 'working' ? (
            <p className="mt-2">Below State Pension age, you need to live in supported, sheltered or temporary housing. For almost everyone else in England, Scotland and Wales, Housing Benefit ended on 1 July 2026. Apply for <a href="/calculator/universal-credit-calculator/" className="text-primary underline">Universal Credit</a> to help with your rent instead. If you live in that kind of housing, tick the box above.</p>
          ) : (
            <p className="mt-2">A couple can only make a new claim if both have reached State Pension age, so apply for <a href="/calculator/universal-credit-calculator/" className="text-primary underline">Universal Credit</a> instead. The exceptions are supported, sheltered or temporary housing, and the arrangements in place before 15 May 2019 that you can tick above.</p>
          )}
        </div>
      ) : result.overCapital ? (
        <div className="rounded-2xl bg-destructive/10 p-6 text-sm">
          <p className="text-lg font-bold text-destructive">Savings over £16,000</p>
          <p className="mt-2">You usually cannot get Housing Benefit with savings above £16,000. The limit does not apply if you get the Guarantee Credit of Pension Credit.</p>
        </div>
      ) : unreadable.length > 0 ? (
        <div role="alert" className="rounded-2xl bg-muted/50 border border-border p-6 text-center text-sm">Check {unreadable.join(' and ')}: type an amount in pounds, such as 150 or 150.50.</div>
      ) : r <= 0 ? (
        <div className="rounded-2xl bg-muted/50 border border-border p-6 text-center text-sm text-muted-foreground">Enter your weekly rent.</div>
      ) : needsLha ? (
        <div className="rounded-2xl bg-muted/50 border border-border p-6 text-center text-sm text-muted-foreground">Enter the LHA rate for your area and the number of bedrooms you are allowed.</div>
      ) : needed.length > 0 ? (
        <div className="rounded-2xl bg-muted/50 border border-border p-6 text-center text-sm text-muted-foreground">Enter your {needed.join(' and ')}. Type 0 if you have none.</div>
      ) : (
        <div className="space-y-4 animate-fade-in-up">
          <div className="rounded-2xl bg-primary/10 p-6 text-center">
            <p className="text-sm text-muted-foreground">Estimated Weekly Housing Benefit</p>
            <p className="text-3xl font-bold text-primary mt-1">{formatCurrency(result.weeklyHB)}</p>
            <p className="text-sm text-muted-foreground mt-1">{formatCurrency(result.monthlyHB)}/month</p>
          </div>
          <table className="w-full text-sm">
            <tbody>
              <tr className="border-b border-border/50"><td className="py-2">Weekly Rent</td><td className="text-right tabular-nums">{formatCurrency(r)}</td></tr>
              {result.appliesLha && <tr className="border-b border-border/50"><td className="py-2">LHA Cap</td><td className="text-right tabular-nums">{formatCurrency(l)}</td></tr>}
              <tr className="border-b border-border/50"><td className="py-2">Eligible Rent</td><td className="text-right tabular-nums">{formatCurrency(result.eligibleRent)}</td></tr>
              {result.nonDepDeduction > 0 && <tr className="border-b border-border/50"><td className="py-2 text-destructive">Non-dependant Deduction</td><td className="text-right tabular-nums text-destructive">-{formatCurrency(result.nonDepDeduction)}</td></tr>}
              <tr className="border-b border-border/50"><td className="py-2">Applicable Amount</td><td className="text-right tabular-nums">{formatCurrency(result.applicableAmount)}</td></tr>
              {result.earningsIgnored > 0 && <tr className="border-b border-border/50"><td className="py-2">Earnings Ignored</td><td className="text-right tabular-nums">{formatCurrency(result.earningsIgnored)}</td></tr>}
              {result.tariffIncome > 0 && <tr className="border-b border-border/50"><td className="py-2">Tariff Income from Savings</td><td className="text-right tabular-nums">{formatCurrency(result.tariffIncome)}</td></tr>}
              {result.taper > 0 && <tr className="border-b border-border/50"><td className="py-2 text-destructive">Income Taper (65%)</td><td className="text-right tabular-nums text-destructive">-{formatCurrency(result.taper)}</td></tr>}
              <tr className="font-semibold"><td className="py-2 text-primary">Housing Benefit</td><td className="text-right tabular-nums text-primary">{formatCurrency(result.weeklyHB)}</td></tr>
            </tbody>
          </table>
          <div className="rounded-xl border border-border p-4 text-sm text-muted-foreground space-y-2">
            <p>This is an estimate. It leaves out premiums (such as disability and carer premiums), childcare costs, and the higher earnings allowances for carers, disabled people and longer hours, which can all raise an award, and it assumes one non-dependant. Your council, or the Housing Executive in Northern Ireland, works out the actual amount.</p>
            {result.passported && <p>With {group !== 'spa' && result.specialHousing && universalCredit ? 'Universal Credit' : 'the Guarantee Credit'} all your income and savings are ignored, so only eligible rent and any non-dependant deduction count.</p>}
            {result.specialHousing && <p>The LHA limit does not normally apply to this kind of home. Your council decides how much of the rent and service charges Housing Benefit can cover, so this is the most you could get.</p>}
          </div>
        </div>
      )}
    </div>
  )
}
