import { useState, useMemo } from 'react'
import { formatCurrency } from '@/utils'

type PupilPremium = 'yes' | 'maybe' | 'no'
type Nation = 'england' | 'wales' | 'scotland' | 'ni'
type Stage = 'p1-5' | 'p6-7' | 'secondary' | 'primary' | 'y7-8' | 'y9-13'
type Status = 'yes' | 'maybe' | 'no'

const NATIONS: { id: Nation; name: string }[] = [
  { id: 'england', name: 'England' },
  { id: 'wales', name: 'Wales' },
  { id: 'scotland', name: 'Scotland' },
  { id: 'ni', name: 'Northern Ireland' },
]

const NATION_NAMES: Record<Nation, string> = { england: 'England', wales: 'Wales', scotland: 'Scotland', ni: 'Northern Ireland' }

// Scotland (mygov.scot, school meals) and Wales (gov.wales, free school meals information for parents)
const STAGES: Record<'scotland' | 'wales', { id: Stage; name: string }[]> = {
  scotland: [
    { id: 'p1-5', name: 'Primary 1 to 5' },
    { id: 'p6-7', name: 'Primary 6 or 7' },
    { id: 'secondary', name: 'Secondary (S1 to S6)' },
  ],
  wales: [
    { id: 'primary', name: 'Primary' },
    { id: 'y7-8', name: 'Year 7 or 8' },
    { id: 'y9-13', name: 'Year 9 to 13' },
  ],
}

// England, from September 2026 (DfE free school meals guidance)
const QUALIFYING_BENEFITS: { id: string; name: string; qualifies: boolean; pupilPremium: PupilPremium | 'earnings' }[] = [
  { id: 'uc', name: 'Universal Credit', qualifies: true, pupilPremium: 'earnings' },
  { id: 'esa', name: 'Income-related Employment and Support Allowance', qualifies: true, pupilPremium: 'maybe' },
  { id: 'pension', name: 'Pension Credit (guarantee element)', qualifies: true, pupilPremium: 'maybe' },
  { id: 'asylum', name: 'Support under Part VI of the Immigration and Asylum Act 1999', qualifies: true, pupilPremium: 'yes' },
  { id: 'none', name: 'None of the above', qualifies: false, pupilPremium: 'no' },
]
const SCP_OPTION = { id: 'scp', name: 'Scottish Child Payment' }

const MEAL_VALUE = 2.66 // UIFSM funding rate per meal, 2026/27 (England)
const SCHOOL_DAYS = 190
const TARGETED_EARNINGS_LIMIT = 7400 // net earned income a year, after tax, excluding benefits
const WALES_UC_EARNINGS_LIMIT = 7400 // Years 9 to 13: household earnings must be less than £7,400 a year after tax
const SCOTLAND_UC_MONTHLY_LIMIT = 995 // secondary: monthly earned income not more than £995
const NI_UC_EARNINGS_LIMIT = 15900 // net household earnings (after tax) not over £15,900 a year, 2026-27

const fmt = (n: number) => '£' + Math.round(n).toLocaleString('en-GB')

// Wales, Scotland and Northern Ireland: eligibility only (meal prices are set by councils)
function otherNation(nation: Exclude<Nation, 'england'>, stage: Stage, benefitId: string, netEarnings: number): { status: Status; reason: string } {
  const otherBenefit = benefitId === 'esa' || benefitId === 'pension' || benefitId === 'asylum'
  if (nation === 'wales') {
    if (stage === 'primary') return { status: 'yes', reason: 'Every primary pupil at a state-funded school in Wales gets free school meals, whatever the family earns.' }
    if (otherBenefit) return { status: 'yes', reason: 'Income-related ESA, the guarantee element of Pension Credit and asylum support qualify in every secondary year in Wales (as do Income Support and income-based Jobseeker\'s Allowance).' }
    if (benefitId === 'uc' && stage === 'y7-8') return { status: 'yes', reason: 'From September 2026 pupils in Years 7 and 8 get free meals if the household gets Universal Credit, with no income limit. Every council should be serving them by January 2027.' }
    if (benefitId === 'uc') return netEarnings < WALES_UC_EARNINGS_LIMIT
      ? { status: 'yes', reason: `From Year 9 a Universal Credit household qualifies with net earnings under £7,400 a year after tax, excluding benefits. Yours are ${fmt(netEarnings)}.` }
      : { status: 'no', reason: `From Year 9 a Universal Credit household qualifies only with net earnings under £7,400 a year after tax, excluding benefits. Yours are ${fmt(netEarnings)}.` }
    return { status: 'no', reason: 'Secondary pupils in Wales need a qualifying benefit: Universal Credit, income-related ESA, the guarantee element of Pension Credit, asylum support, Income Support or income-based Jobseeker\'s Allowance.' }
  }
  if (nation === 'scotland') {
    if (stage === 'p1-5') return { status: 'yes', reason: 'Every pupil in Primary 1 to 5 at a council or Scottish Government funded school gets free lunches in term-time, whatever the family earns.' }
    if (otherBenefit) return { status: 'yes', reason: 'Pension Credit, income-based ESA and asylum support qualify in P6, P7 and secondary school.' }
    if (stage === 'p6-7') {
      if (benefitId === 'scp') return { status: 'yes', reason: 'Scottish Child Payment brings free meals in Primary 6 and 7.' }
      if (benefitId === 'uc') return { status: 'maybe', reason: 'Universal Credit on its own is not on the P6 and P7 list: the route is Scottish Child Payment, which a family on Universal Credit with a child under 16 can usually claim. Apply for it if you have not.' }
      return { status: 'no', reason: 'P6 and P7 pupils qualify through Scottish Child Payment, Pension Credit, income-based ESA or asylum support.' }
    }
    if (benefitId === 'uc') {
      const monthly = netEarnings / 12
      return monthly <= SCOTLAND_UC_MONTHLY_LIMIT
        ? { status: 'yes', reason: `Secondary pupils qualify on Universal Credit when monthly earned income is not more than £995. Yours is about ${formatCurrency(monthly)} a month; the council checks your Universal Credit statement.` }
        : { status: 'no', reason: `Secondary pupils qualify on Universal Credit only when monthly earned income is not more than £995 (about £11,940 a year). Yours is about ${formatCurrency(monthly)} a month.` }
    }
    if (benefitId === 'scp') return { status: 'maybe', reason: 'Scottish Child Payment is not on the secondary list. Secondary meals go with Universal Credit (earned income up to £995 a month), Pension Credit, income-based ESA or asylum support, so check which of those you get.' }
    return { status: 'no', reason: 'Secondary pupils in Scotland qualify through Universal Credit (earned income up to £995 a month), Pension Credit, income-based ESA or asylum support.' }
  }
  // Northern Ireland: no universal infant meals, the same test for every year group
  if (otherBenefit) return { status: 'yes', reason: 'Income-related ESA, the guarantee element of State Pension Credit and asylum support qualify in Northern Ireland.' }
  if (benefitId === 'uc') return netEarnings <= NI_UC_EARNINGS_LIMIT
    ? { status: 'yes', reason: `In 2026-27 a Universal Credit household qualifies when its net earnings after tax are not over £15,900 a year. Yours are ${fmt(netEarnings)}.` }
    : { status: 'no', reason: `In 2026-27 a Universal Credit household qualifies only when its net earnings after tax are not over £15,900 a year. Yours are ${fmt(netEarnings)}.` }
  return { status: 'no', reason: 'In Northern Ireland every pupil goes through the benefits test: Universal Credit with net earnings up to £15,900, income-related ESA, the guarantee element of State Pension Credit or asylum support.' }
}

function calculate(children: number, selectedBenefit: string, netEarnings: number) {
  const benefit = QUALIFYING_BENEFITS.find(b => b.id === selectedBenefit)
  const eligible = benefit?.qualifies || false
  let pupilPremium: PupilPremium = 'no'
  if (benefit?.pupilPremium === 'earnings') pupilPremium = netEarnings <= TARGETED_EARNINGS_LIMIT ? 'yes' : 'no'
  else if (benefit) pupilPremium = benefit.pupilPremium
  const route = !eligible ? 'none' : selectedBenefit === 'uc' && pupilPremium === 'no' ? 'expanded' : 'targeted'
  const annualSaving = eligible ? children * MEAL_VALUE * SCHOOL_DAYS : 0
  const weeklySaving = eligible ? children * MEAL_VALUE * 5 : 0

  return { eligible, pupilPremium, route, annualSaving, weeklySaving, mealValue: MEAL_VALUE, schoolDays: SCHOOL_DAYS }
}

export default function FreeschoolMealsCalculator() {
  const [nation, setNation] = useState<Nation>('england')
  const [stage, setStage] = useState<Stage>('p1-5')
  const [children, setChildren] = useState('2')
  const [benefit, setBenefit] = useState('uc')
  const [earnings, setEarnings] = useState('6000')

  const c = Math.max(0, parseInt(children) || 0)
  const e = parseFloat(earnings.replace(/[£,\s]/g, '')) || 0
  const result = useMemo(() => calculate(c, benefit, e), [c, benefit, e])

  const stageList = nation === 'scotland' || nation === 'wales' ? STAGES[nation] : null
  const activeStage: Stage = stageList ? (stageList.some(s => s.id === stage) ? stage : stageList[0].id) : stage
  const benefitOptions = nation === 'scotland' ? [QUALIFYING_BENEFITS[0], SCP_OPTION, ...QUALIFYING_BENEFITS.slice(1)] : QUALIFYING_BENEFITS
  const other = nation === 'england' ? null : otherNation(nation, activeStage, benefit, e)
  const showEarnings = benefit === 'uc' && (nation === 'england' || nation === 'ni' || (nation === 'scotland' && activeStage === 'secondary') || (nation === 'wales' && activeStage === 'y9-13'))

  const needEarnings = showEarnings && !/\d/.test(earnings)

  const changeNation = (n: Nation) => {
    setNation(n)
    if (n === 'scotland' || n === 'wales') setStage(STAGES[n][0].id)
    if (n !== 'scotland' && benefit === 'scp') setBenefit('uc')
  }

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div><label className="block text-sm font-medium mb-2">Where the school is</label><select value={nation} onChange={(e) => changeNation(e.target.value as Nation)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring" aria-label="Where the school is">{NATIONS.map(n => <option key={n.id} value={n.id}>{n.name}</option>)}</select></div>
        {nation === 'england' && (
          <div><label className="block text-sm font-medium mb-2">School-Age Children</label><input type="number" min="1" max="10" value={children} onChange={(e) => setChildren(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 text-lg font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="School-Age Children" /></div>
        )}
        {stageList && (
          <div><label className="block text-sm font-medium mb-2">School stage</label><select value={activeStage} onChange={(e) => setStage(e.target.value as Stage)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring" aria-label="School stage">{stageList.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}</select></div>
        )}
        <div className={nation === 'ni' ? '' : 'sm:col-span-2'}><label className="block text-sm font-medium mb-2">Qualifying Benefit</label><select value={benefit} onChange={(e) => setBenefit(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring" aria-label="Qualifying Benefit">{benefitOptions.map(b => <option key={b.id} value={b.id}>{b.name}</option>)}</select></div>
        {showEarnings && (
          <div className="sm:col-span-2"><label className="block text-sm font-medium mb-2">Household Net Earned Income (£/year, after tax, excluding benefits)</label><div className="relative"><span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">£</span><input type="text" inputMode="numeric" value={earnings} onChange={(e) => setEarnings(e.target.value)} className="w-full rounded-xl border border-input bg-background px-8 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Household Net Earned Income" /></div></div>
        )}
      </div>

      {other && (
        <>
          <div className={`rounded-2xl p-6 text-center ${other.status === 'yes' && !needEarnings ? 'bg-green-100 dark:bg-green-950' : 'bg-muted/50'}`}>
            <p className={`text-lg font-bold ${other.status === 'yes' && !needEarnings ? 'text-green-700 dark:text-green-400' : 'text-foreground'}`}>Free school meals in {NATION_NAMES[nation]}: {needEarnings ? 'enter your earnings' : other.status === 'yes' ? 'yes' : other.status === 'maybe' ? 'possibly' : 'no'}</p>
            <p className="text-sm text-muted-foreground mt-2">{needEarnings ? 'On Universal Credit the answer depends on your household earnings. Type 0 if nobody in the household earns.' : other.reason}</p>
          </div>
          <div className="rounded-xl border border-border p-4 text-sm text-muted-foreground space-y-1">
            <p>The saving figure, the £2.66 meal rate, pupil premium and the Targeted and Expanded FSM split are England rules, so this calculator shows the saving for England only. Meal prices in {NATION_NAMES[nation]} are set by each council.</p>
            {nation === 'ni' && <p>Northern Ireland has no universal infant free meals, so pupils of every age go through the same benefits test. Apply through the Education Authority.</p>}
            {nation === 'scotland' && <p>If your children are at different stages, check each stage: P1 to P5 meals are free for everyone, P6 and P7 go with Scottish Child Payment, and secondary meals with Universal Credit up to £995 a month of earned income.</p>}
            {nation === 'wales' && <p>If your children are at different stages, check each stage: all primary pupils get free meals, Years 7 and 8 on Universal Credit qualify whatever you earn, and from Year 9 the £7,400 earnings test applies.</p>}
          </div>
        </>
      )}

      {nation === 'england' && (<>
      <div className={`rounded-2xl p-6 text-center ${result.eligible ? 'bg-green-100 dark:bg-green-950' : 'bg-muted/50'}`}>
        {result.eligible ? (
          <>
            <p className="text-lg font-bold text-green-700 dark:text-green-400">Free school meals: yes</p>
            {c > 0 && <p className="text-2xl font-bold text-green-700 dark:text-green-400 mt-2">Saving {formatCurrency(result.annualSaving)}/year</p>}
            <p className={c > 0 ? 'text-sm text-muted-foreground mt-1' : 'hidden'}>{formatCurrency(result.weeklySaving)}/week for {c} child{c !== 1 ? 'ren' : ''} ({result.schoolDays} school days at £{result.mealValue.toFixed(2)} a meal)</p>
          </>
        ) : (
          <p className="text-lg font-medium text-muted-foreground">Based on the selected benefit, your children may not qualify for benefits-based free school meals</p>
        )}
      </div>

      {result.eligible && (
        <div className="rounded-xl bg-muted/50 p-4 text-sm">
          <p className="font-medium">Pupil premium and linked help: {needEarnings ? 'enter your earnings' : result.pupilPremium === 'yes' ? 'yes' : result.pupilPremium === 'maybe' ? 'possibly' : 'usually no'}</p>
          <p className="text-muted-foreground mt-1">
            {needEarnings && 'On Universal Credit this depends on household net earnings of £7,400 a year or less. Type 0 if nobody in the household earns.'}
            {result.pupilPremium === 'yes' && !needEarnings && 'Your children count as Targeted FSM, so registering also brings pupil premium into the school (£1,550 per primary pupil, £1,100 per secondary pupil) and opens holiday activities and food places and extended free school travel.'}
            {result.pupilPremium === 'maybe' && 'DfE guidance says households on this benefit may also be eligible for Targeted FSM, which brings pupil premium, holiday activities and food places and extended free school travel. The school or council will confirm.'}
            {result.pupilPremium === 'no' && 'With net earnings over £7,400 a year your children get Expanded FSM: the meals only. The exception is a child recorded as eligible before September 2026, or for Targeted FSM since: the school keeps getting pupil premium for that child for 6 years. Pupil premium, holiday activities and food places and extended free school travel go to the Targeted FSM group.'}
          </p>
        </div>
      )}

      <div className="rounded-xl border border-border p-4 text-sm text-muted-foreground">
        <p className="font-medium text-foreground">Also eligible:</p>
        <p>All children in Reception, Year 1 and Year 2 in England get Universal Infant Free School Meals regardless of income, so for them the saving above is not extra.</p>
        <p className="mt-1"><strong className="text-foreground">From September 2026</strong> (academic year 2026/27) every child in a household getting Universal Credit gets free meals in England. The £7,400 net earnings test now decides only who also gets pupil premium and other linked help.</p>
        <p className="mt-1"><strong className="text-foreground">No recourse to public funds:</strong> your children can get free meals with a net household income under £29,400 a year with 1 child or £37,300 with 2 or more (£35,000 or £43,100 in London), and savings of no more than £16,000. Under lower limits they count as Targeted FSM. Apply through the school or council; <a href="https://www.gov.uk/government/publications/free-school-meals-guidance-for-schools-and-local-authorities/providing-free-school-meals-to-families-with-no-recourse-to-public-funds-nrpf" target="_blank" rel="noopener noreferrer" className="underline">DfE lists all the limits</a>.</p>
        <p className="mt-1">Wales, Scotland and Northern Ireland have their own rules: choose the nation above.</p>
      </div>
      </>)}
    </div>
  )
}
