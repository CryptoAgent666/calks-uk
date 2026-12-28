import { useState, useMemo } from 'react'
import { formatCurrency } from '@/utils'

// Care cost calculator: the 2026/27 means tests of England (LAC(DHSC)(2026)2), Wales, Scotland
// (CCD 1/2026) and Northern Ireland (nidirect). Average self-funder fees by nation: Lottie,
// January 2026, as cited by Which? (page updated 6 December 2026). There is no average for
// Northern Ireland, so the UK one is used there. Live-in care £220/day (£1,540/wk) and hourly
// home care £32/hr (so ~6 hours a week is about £200) are UK averages. The source does not say
// whether the nursing figure includes the NHS contribution; the calculator assumes it does.
type Nation = 'england' | 'wales' | 'scotland' | 'ni'

const CARE_TYPES = {
  residential: { name: 'Residential care home', home: false, weekly: { england: 1300, scotland: 1400, wales: 1133, ni: 1300 } },
  nursing: { name: 'Nursing home', home: false, weekly: { england: 1519, scotland: 1505, wales: 1320, ni: 1512 } },
  dementia: { name: 'Dementia care home', home: false, weekly: { england: 1365, scotland: 1450, wales: 1200, ni: 1375 } },
  home_care: { name: 'Live-in care at home', home: true, weekly: { england: 1540, scotland: 1540, wales: 1540, ni: 1540 } },
  domiciliary: { name: 'Home visits, ~6 hrs a week', home: true, weekly: { england: 200, scotland: 200, wales: 200, ni: 200 } },
}

// England
const CAPITAL_UPPER = 23_250
const CAPITAL_LOWER = 14_250
const PEA = 31.80                  // Personal Expenses Allowance, care home residents (per week)
const MIG_PENSION_AGE = 241.45     // Minimum Income Guarantee, single, Pension Credit age (per week)
const MIG_UNDER_PENSION_AGE = 120.40 // MIG, single 25+ below Pension Credit age, before premiums
// NHS-funded nursing care (England) from 1 April 2026, paid by the NHS straight to the
// nursing home (DHSC, gov.uk news "Better community care thanks to nursing funding boost").
// The higher rate is only for people who were on the old high band before 1 October 2007 (nhs.uk).
const FNC_STANDARD = 267.68
const FNC_HIGHER = 368.24
// Main home disregarded for the first 12 weeks of permanent care when other capital is
// below the upper limit (Care and support statutory guidance, Annex B; Wales code of practice).
const PROPERTY_DISREGARD_WEEKS = 12

// Wales (gov.wales/charging-social-care): care home capital limit £50,000 (single limit,
// no tariff), at least £46.35 a week kept; home care charge capped at £100 a week, capital
// limit £24,000 excluding the home.
const WALES_CARE_HOME_LIMIT = 50_000
const WALES_MIA = 46.35
const WALES_HOME_CARE_CAP = 100
const WALES_HOME_CARE_CAPITAL = 24_000

// Scotland (mygov.scot/personal-nursing-care/costs, from 1 April 2026): personal care is
// free; care home residents get £260.30 a week for personal care, £117.10 for nursing care,
// whatever their savings. The rest of the fee is means-tested (CCD 1/2026, from 6 April 2026).
const SCOT_PERSONAL_CARE = 260.30
const SCOT_NURSING_CARE = 117.10

// Northern Ireland (nidirect, Paying your care home fees): the trust pays £100 a week
// towards nursing in a nursing home.
const NI_NURSING = 100

// Care home means test. `tariffFrom` null means a single limit with no tariff income.
const CARE_HOME_RULES: Record<Nation, { upper: number; tariffFrom: number | null; keep: number; keepName: string }> = {
  england: { upper: CAPITAL_UPPER, tariffFrom: CAPITAL_LOWER, keep: PEA, keepName: 'Personal Expenses Allowance' },
  wales: { upper: WALES_CARE_HOME_LIMIT, tariffFrom: null, keep: WALES_MIA, keepName: 'Minimum Income Amount' },
  scotland: { upper: 36_750, tariffFrom: 22_750, keep: 37.65, keepName: 'Personal Expenses Allowance' },
  // £36.62 from 6 April 2026: Department of Health circular HSC (CHU) 1/2026 (nidirect still showed the 2025/26 figure on 29 December 2026)
  ni: { upper: 23_250, tariffFrom: 14_250, keep: 36.62, keepName: 'Personal Expenses Allowance' },
}
const FIVE_YEARS = 260 // weeks

// Savings disregard for a single care home resident of Pension Credit age, on top of the allowance above. With income over
// the standard minimum guarantee it is a flat sum; at or below it, the Savings Credit received up to that sum (England: SI
// 2014/2672 Sch 1 para 40; Scotland: charging guidance 08030; Wales: WSI 2015/1844 Sch 1 para 40, not raised for 2026/27, Age
// Cymru factsheet 10w, May 2026; Northern Ireland: circular HSC (CHU) 1/2026).
const SAVINGS_DISREGARD: Record<Nation, number> = { england: 7.30, scotland: 8.95, wales: 5.75, ni: 5.75 }
const DISREGARD_INCOME = 238
// Income for that test is counted as in Pension Credit, so £1 a week for every £500 or part of £500 of savings over £10,000 is
// added (SI 2002/1792 regs 9 and 15(6)). Savings count up to the capital limit, where the council's sum starts.
const qualifyingIncome = (weeklyIncome: number, savings: number, nation: Nation) =>
  weeklyIncome + Math.ceil(Math.max(0, Math.min(savings, CARE_HOME_RULES[nation].upper) - 10_000) / 500)

function calculate(careType: string, savings: number, weeklyIncome: number, propertyValue: number, ownsHome: boolean, someoneInHome: boolean, pensionAge: boolean, nation: Nation = 'england', fncHigher = false, quotedFee = 0, disregardTicked = false) {
  const info = CARE_TYPES[careType as keyof typeof CARE_TYPES] || CARE_TYPES.residential
  const weeklyFee = quotedFee > 0 ? quotedFee : info.weekly[nation]
  const annualCost = weeklyFee * 52
  const isHomeCare = info.home
  const isNursing = careType === 'nursing'

  // Payments nobody has to pass a means test for: NHS nursing care in England, the trust's
  // nursing payment in Northern Ireland, free personal and nursing care in Scotland. They come
  // off the fee first, and only the rest is split between the resident and the council.
  const freeCare = isHomeCare ? 0
    : nation === 'scotland' ? SCOT_PERSONAL_CARE + (isNursing ? SCOT_NURSING_CARE : 0)
      : !isNursing ? 0
        : nation === 'england' ? (fncHigher ? FNC_HIGHER : FNC_STANDARD)
          : nation === 'ni' ? NI_NURSING : 0
  const nhsNursing = Math.min(weeklyFee, freeCare)
  const weeklyCost = weeklyFee - nhsNursing

  const base = { info, weeklyFee, annualCost, isHomeCare, nation, nhsNursing, weeklyCost }

  // Care at home in Scotland (personal care free) and Northern Ireland (not modelled).
  if (isHomeCare && (nation === 'scotland' || nation === 'ni')) {
    return { ...base, mode: nation === 'scotland' ? 'scotland_home' as const : 'ni_home' as const, youPay: 0, councilPays: 0, youPayIsMaximum: false, fundingType: nation === 'scotland' ? 'Personal care at home is free in Scotland after a care needs assessment' : 'Ask your Health and Social Care Trust for a needs assessment: it tells you about any charge', protectedIncome: 0, tariffIncome: 0, totalCapital: savings, capitalLimit: 0, propertyCounted: false, first12: null, yearsCapitalLasts: 0, incomeContribution: 0, fiveYears: null, disregard: 0 }
  }

  // Wales, care at home: charge capped at £100 a week.
  if (nation === 'wales' && isHomeCare) {
    const youPay = Math.min(weeklyCost, WALES_HOME_CARE_CAP)
    return { ...base, mode: 'wales_home' as const, youPay, councilPays: weeklyCost - youPay, youPayIsMaximum: true, fundingType: savings > WALES_HOME_CARE_CAPITAL ? 'Savings over £24,000: you may pay up to the £100 weekly maximum' : 'Charge depends on your disposable income, capped at £100 a week', protectedIncome: 0, tariffIncome: 0, totalCapital: savings, capitalLimit: WALES_HOME_CARE_CAPITAL, propertyCounted: false, first12: null, yearsCapitalLasts: 0, incomeContribution: 0, fiveYears: null, disregard: 0 }
  }

  const rules = CARE_HOME_RULES[nation]
  const capitalLimit = rules.upper

  // The home is ignored for care at home, and for a care home when a spouse,
  // partner or qualifying relative still lives there.
  const propertyCounted = ownsHome && !isHomeCare && !someoneInHome
  const totalCapital = savings + (propertyCounted ? propertyValue : 0)
  // 12-week property disregard on entering permanent care, if other capital is within the limit
  // (Scotland: whatever the other capital is, CCD 1/2026 paragraph 07006(d))
  const disregardApplies = propertyCounted && propertyValue > 0 && (nation === 'scotland' || savings <= capitalLimit)

  // Income the person keeps: PEA (Wales: Minimum Income Amount) in a care home, MIG when care is at home
  const protectedIncome = isHomeCare ? (pensionAge ? MIG_PENSION_AGE : MIG_UNDER_PENSION_AGE) : rules.keep
  const disregardAt = (savingsLeft: number) => !isHomeCare && pensionAge && (qualifyingIncome(weeklyIncome, savingsLeft, nation) > DISREGARD_INCOME || disregardTicked) ? SAVINGS_DISREGARD[nation] : 0
  const contributionAt = (savingsLeft: number) => Math.max(0, weeklyIncome - protectedIncome - disregardAt(savingsLeft))
  const disregard = disregardAt(savings)
  const incomeContribution = contributionAt(savings)

  const assess = (capital: number, fromIncome = incomeContribution) => {
    if (capital > capitalLimit) {
      return { youPay: weeklyCost, tariffIncome: 0, selfFunded: true, fundingType: `Self-funded (capital over £${capitalLimit.toLocaleString('en-GB')})` }
    }
    if (rules.tariffFrom === null) {
      return { youPay: Math.min(weeklyCost, fromIncome), tariffIncome: 0, selfFunded: false, fundingType: `Council-supported (capital at or below £${capitalLimit.toLocaleString('en-GB')})` }
    }
    // Tariff income: £1/week for every £250 or part of £250 above the lower limit
    const tariffIncome = capital > rules.tariffFrom ? Math.ceil((capital - rules.tariffFrom) / 250) : 0
    return { youPay: Math.min(weeklyCost, fromIncome + tariffIncome), tariffIncome, selfFunded: false, fundingType: tariffIncome > 0 ? 'Means-tested (tariff income applies)' : `Means-tested (capital of £${rules.tariffFrom.toLocaleString('en-GB')} or less)` }
  }

  const later = assess(totalCapital)
  const early = disregardApplies && savings <= capitalLimit ? assess(savings) : null
  const first12 = early ? { ...early, councilPays: weeklyCost - early.youPay } : null

  // Time until capital falls to the limit, after income covers part of the fee. Where the
  // home is disregarded for the first 12 weeks, self-funding only starts in week 13.
  const weeklyDrawOnCapital = Math.max(0, weeklyCost - incomeContribution)
  const yearsCapitalLasts = later.selfFunded && weeklyDrawOnCapital > 0
    ? (totalCapital - capitalLimit) / (weeklyDrawOnCapital * 52) + (first12 ? PROPERTY_DISREGARD_WEEKS / 52 : 0)
    : 0

  // Five years at today's prices, a week at a time: anything paid beyond the income
  // contribution comes out of capital, and the test is repeated as the capital falls.
  let fiveYears: number | null = null
  if (!isHomeCare) {
    let capital = savings
    let paid = 0
    for (let week = 1; week <= FIVE_YEARS; week++) {
      const homeCounts = propertyCounted && !(disregardApplies && week <= PROPERTY_DISREGARD_WEEKS)
      const held = capital + (homeCounts ? propertyValue : 0)
      const fromIncome = contributionAt(held) // the savings disregard can stop as the capital falls
      const { youPay } = assess(held, fromIncome)
      paid += youPay
      capital -= Math.max(0, youPay - fromIncome)
    }
    fiveYears = paid
  }

  return { ...base, fiveYears, mode: 'means_test' as const, youPay: later.youPay, councilPays: weeklyCost - later.youPay, youPayIsMaximum: false, fundingType: later.fundingType, protectedIncome, tariffIncome: later.tariffIncome, totalCapital, capitalLimit, propertyCounted, first12, yearsCapitalLasts, incomeContribution, disregard }
}

export default function CareCostCalculator() {
  const [nation, setNation] = useState<Nation>('england')
  const [type, setType] = useState('residential')
  const [savings, setSavings] = useState('50000')
  const [income, setIncome] = useState('250')
  const [property, setProperty] = useState('250000')
  const [ownsHome, setOwnsHome] = useState(true)
  const [someoneInHome, setSomeoneInHome] = useState(false)
  const [pensionAge, setPensionAge] = useState(true)
  const [fncHigher, setFncHigher] = useState(false)
  const [quoted, setQuoted] = useState('')
  const [disregardTicked, setDisregardTicked] = useState(false)

  const money = (v: string) => Math.max(0, parseFloat(v.replace(/[£,\s]/g, '')) || 0)
  const s = money(savings)
  const i = money(income)
  const p = money(property)
  const q = money(quoted)
  const result = useMemo(() => calculate(type, s, i, p, ownsHome, someoneInHome, pensionAge, nation, fncHigher, q, disregardTicked), [type, s, i, p, ownsHome, someoneInHome, pensionAge, nation, fncHigher, q, disregardTicked])
  const council = nation === 'ni' ? 'trust' : 'council'
  // An empty box is not £0: the means test needs a figure, and a typed 0 is one
  const missing = result.mode !== 'means_test' ? [] : [[savings, 'savings'], [income, 'weekly income'], [result.propertyCounted ? property : '0', 'property value']]
    .filter(([text]) => !/\d/.test(text)).map(([, name]) => name)

  const nations: { key: Nation; label: string }[] = [
    { key: 'england', label: 'England' },
    { key: 'wales', label: 'Wales' },
    { key: 'scotland', label: 'Scotland' },
    { key: 'ni', label: 'N. Ireland' },
  ]

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2" role="group" aria-label="Nation">
        {nations.map((n) => (
          <button key={n.key} type="button" aria-pressed={nation === n.key} onClick={() => setNation(n.key)} className={`px-4 py-2.5 rounded-xl text-sm font-medium border ${nation === n.key ? 'bg-primary text-primary-foreground border-primary' : 'bg-muted border-border'}`}>{n.label}</button>
        ))}
      </div>
      <div className="grid grid-cols-2 gap-4">
        <div><label className="block text-sm font-medium mb-2">Care Type</label><select value={type} onChange={(e) => setType(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring" aria-label="Care Type">{Object.entries(CARE_TYPES).map(([k,v]) => <option key={k} value={k}>{v.name}</option>)}</select></div>
        <div><label className="block text-sm font-medium mb-2">Weekly Fee Quoted (optional)</label><div className="relative"><span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">£</span><input type="text" inputMode="decimal" value={quoted} onChange={(e) => setQuoted(e.target.value)} placeholder={result.info.weekly[nation].toLocaleString('en-GB')} className="w-full rounded-xl border border-input bg-background pl-8 pr-2 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring" aria-label="Weekly Fee Quoted (optional)" /></div></div>
        <div><label className="block text-sm font-medium mb-2">Savings / Capital</label><div className="relative"><span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">£</span><input type="text" inputMode="numeric" value={savings} onChange={(e) => setSavings(e.target.value)} className="w-full rounded-xl border border-input bg-background px-8 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Savings / Capital" /></div></div>
        <div><label className="block text-sm font-medium mb-2">Weekly Income (pension etc.)</label><div className="relative"><span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">£</span><input type="text" inputMode="decimal" value={income} onChange={(e) => setIncome(e.target.value)} className="w-full rounded-xl border border-input bg-background px-8 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Weekly Income (pension etc.)" /></div></div>
        <p className="col-span-2 text-xs text-muted-foreground -mt-2">{result.nhsNursing > 0 && `Type the fee before the ${nation === 'england' ? 'NHS' : council} payment for ${nation === 'scotland' ? 'personal or nursing care' : 'nursing'} comes off, because the calculator takes it off for you. `}Count only the money of the person who needs care, and half of any joint savings.{!result.isHomeCare ? ' Leave Attendance Allowance out of the income: it stops once the council helps with care home fees.' : nation === 'england' ? ' For care at home, include Attendance Allowance in the income, then take off the rent or mortgage and council tax you pay yourself, after any Housing Benefit or Council Tax Reduction, and the extra costs of your disability. The council has to leave those out.' : ''}</p>
      </div>
      <div className="space-y-2">
        <label className="flex items-center gap-3 cursor-pointer"><input type="checkbox" checked={pensionAge} onChange={(e) => setPensionAge(e.target.checked)} className="h-5 w-5 rounded border-border" /><span className="text-sm">Reached Pension Credit age</span></label>
        {pensionAge && !result.isHomeCare && /\d/.test(income) && qualifyingIncome(i, s, nation) <= DISREGARD_INCOME && (
          <label className="flex items-center gap-3 cursor-pointer"><input type="checkbox" checked={disregardTicked} onChange={(e) => setDisregardTicked(e.target.checked)} className="h-5 w-5 shrink-0 rounded border-border" /><span className="text-sm">Leave out a further {formatCurrency(SAVINGS_DISREGARD[nation])}/week (savings disregard). Tick if you get at least that much Savings Credit, or if your income was over £{DISREGARD_INCOME} before half of a pension was left out for your husband, wife or civil partner</span></label>
        )}
        {nation === 'england' && type === 'nursing' && (
          <label className="flex items-center gap-3 cursor-pointer"><input type="checkbox" checked={fncHigher} onChange={(e) => setFncHigher(e.target.checked)} className="h-5 w-5 rounded border-border" /><span className="text-sm">On the old high nursing rate (£{FNC_HIGHER.toFixed(2)}/wk): only for people already getting it before 1 October 2007</span></label>
        )}
        <label className="flex items-center gap-3 cursor-pointer"><input type="checkbox" checked={ownsHome} onChange={(e) => setOwnsHome(e.target.checked)} className="h-5 w-5 rounded border-border" /><span className="text-sm">Owns property</span></label>
        {ownsHome && (
          <div className="ml-8 space-y-2">
            <div className="relative"><span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">£</span><input type="text" inputMode="numeric" value={property} onChange={(e) => setProperty(e.target.value)} placeholder="Property value" className="w-48 rounded-xl border border-input bg-background px-8 py-2 font-medium focus:outline-none focus:ring-2 focus:ring-ring" aria-label="Property value" /></div>
            <label className="flex items-center gap-3 cursor-pointer"><input type="checkbox" checked={someoneInHome} onChange={(e) => setSomeoneInHome(e.target.checked)} className="h-5 w-5 rounded border-border" /><span className="text-sm">Spouse/partner or qualifying relative still lives in the home</span></label>
          </div>
        )}
      </div>

      <div className="space-y-4 animate-fade-in-up">
        <div className="rounded-2xl bg-destructive/10 p-6 text-center">
          <p className="text-sm text-muted-foreground">{result.info.name}: You Pay{result.first12 ? ' (from week 13)' : ''}</p>
          {result.mode === 'scotland_home'
            ? <p className="text-2xl font-bold text-destructive mt-1">Personal care is free</p>
            : result.mode === 'ni_home'
            ? <p className="text-2xl font-bold text-destructive mt-1">Not worked out here</p>
            : missing.length > 0
            ? <p className="text-sm text-muted-foreground mt-1">Enter the {missing.join(' and ')} to see what you would pay.{missing[0] !== 'property value' && ' Type 0 if there is none.'}</p>
            : <p className="text-3xl font-bold text-destructive mt-1">{result.youPayIsMaximum ? 'Up to ' : ''}{formatCurrency(result.youPay)}<wbr />/week</p>}
          <p className="text-sm text-muted-foreground mt-1">{formatCurrency(result.weeklyFee)}/week, {formatCurrency(result.annualCost)}/year total cost{result.nhsNursing > 0 ? `, of which ${formatCurrency(result.nhsNursing)}/week is free care` : ''}</p>
        </div>
        {missing.length === 0 && <div className="rounded-xl bg-muted/50 p-4 text-center text-sm">
          <p className="font-medium">{result.fundingType}</p>
          {result.nhsNursing > 0 && <p className="text-muted-foreground mt-1">{nation === 'scotland' ? `Free personal${type === 'nursing' ? ' and nursing' : ''} care: ${formatCurrency(result.nhsNursing)}/week from the council, whatever your savings` : nation === 'ni' ? `Nursing care: ${formatCurrency(result.nhsNursing)}/week from the Health and Social Care Trust` : `NHS-funded nursing care: ${formatCurrency(result.nhsNursing)}/week, paid by the NHS straight to the home`}</p>}
          {result.councilPays > 0 && <p className="text-muted-foreground mt-1">The {council} {result.nhsNursing > 0 && nation === 'scotland' ? 'adds' : 'contributes'}: {formatCurrency(result.councilPays)}/week</p>}
          {result.mode === 'means_test' && result.totalCapital <= result.capitalLimit && <p className="text-muted-foreground mt-1">You keep {formatCurrency(result.protectedIncome)}/week ({result.isHomeCare ? 'Minimum Income Guarantee' : CARE_HOME_RULES[nation].keepName}){result.disregard > 0 ? ` and ${formatCurrency(result.disregard)}/week (savings disregard)` : ''}{result.tariffIncome > 0 ? `; tariff income ${formatCurrency(result.tariffIncome)}/week` : ''}</p>}
          {result.first12 && <p className="text-muted-foreground mt-1">Weeks 1 to 12, while your home is disregarded: you pay {formatCurrency(result.first12.youPay)}/week and the {council} {formatCurrency(result.first12.councilPays)}/week. After that your home counts.{nation !== 'ni' && ' A deferred payment lets you put off selling it, but it is a loan that the council gets back from your home.'}</p>}
          {result.yearsCapitalLasts > 0 && result.yearsCapitalLasts < 50 && <p className="text-muted-foreground mt-1">Capital falls to £{result.capitalLimit.toLocaleString('en-GB')} in ~{result.yearsCapitalLasts.toFixed(1)} years{result.first12 ? ', counting the 12 disregarded weeks' : ''}, when help from the {council} starts</p>}
          {result.fiveYears !== null && <p className="text-muted-foreground mt-1">Five years at today's prices: fees of {formatCurrency(result.weeklyFee * FIVE_YEARS)}, of which you would pay about {formatCurrency(Math.round(result.fiveYears))}</p>}
        </div>}
        {!result.isHomeCare && (
          <div className="rounded-xl bg-muted/50 p-4 text-sm">
            <p className="font-medium">{nation === 'scotland' ? 'Attendance Allowance in a Scottish care home' : 'Paying the whole fee yourself?'}</p>
            <p className="text-muted-foreground mt-1">{nation === 'scotland'
              ? 'Attendance Allowance, or Pension Age Disability Payment, stops after 28 days in a care home once the council pays for your personal care, even if you pay the rest yourself. Report the change so you are not overpaid.'
              : `From State Pension age you can claim Attendance Allowance, £76.70 or £114.60 a week, whatever your savings. It carries on for as long as you pay the fees yourself${nation === 'ni' ? '' : ' or under a deferred payment'}, and stops after 28 days once the ${council} pays towards them.`}</p>
          </div>
        )}
        <div className="rounded-xl border border-border p-4 text-sm text-muted-foreground">
          {nation === 'england' && <p>England, 2026/27. Capital over £{CAPITAL_UPPER.toLocaleString('en-GB')}: self-funded. Below that, you pay from income above £{PEA.toFixed(2)}/week in a care home, or above the Minimum Income Guarantee (£{MIG_PENSION_AGE.toFixed(2)}/week at Pension Credit age, £{MIG_UNDER_PENSION_AGE.toFixed(2)} for a single person 25+ under it, before disability premiums) for care at home, plus £1/week for every £250 or part of £250 above £{CAPITAL_LOWER.toLocaleString('en-GB')}. Your home is ignored for care at home, and for a care home if a partner or qualifying relative still lives there; otherwise it is disregarded for the first 12 weeks if your other capital is £{CAPITAL_UPPER.toLocaleString('en-GB')} or less. In a nursing home the NHS pays NHS-funded nursing care (£{FNC_STANDARD.toFixed(2)}/week) straight to the home, and the calculator takes it off the fee.</p>}
          {nation === 'wales' && <p>Wales (gov.wales). Care home: capital over £{WALES_CARE_HOME_LIMIT.toLocaleString('en-GB')} pays the full cost; at or below it the council helps and you pay from your income, keeping at least £{WALES_MIA.toFixed(2)}/week, with no lower limit or tariff income. Your home is treated as in England: ignored if a partner or qualifying relative lives there, otherwise disregarded for the first 12 weeks if your other capital is within the limit. Care at home: the charge is capped at £{WALES_HOME_CARE_CAP}/week, and with savings over £{WALES_HOME_CARE_CAPITAL.toLocaleString('en-GB')} (home excluded) you may pay up to that maximum. The NHS nursing contribution in Wales is not included, so ask the home what it takes off the fee.</p>}
          {nation === 'scotland' && <p>Scotland, 2026/27. Personal care is free at home after a care needs assessment, though councils may charge for other help such as housework. In a care home the council pays £{SCOT_PERSONAL_CARE.toFixed(2)}/week for personal care, plus £{SCOT_NURSING_CARE.toFixed(2)}/week for nursing care where it is needed, whatever your savings. With capital over £{CARE_HOME_RULES.scotland.upper.toLocaleString('en-GB')} you pay the rest. At or below that you pay from your income, keeping £{CARE_HOME_RULES.scotland.keep.toFixed(2)}/week, plus £1/week for every £250 or part of £250 above £22,750. Your home is ignored if a partner or qualifying relative lives there, and otherwise for the first 12 weeks.</p>}
          {nation === 'ni' && <p>Northern Ireland, 2026/27. Capital over £{CARE_HOME_RULES.ni.upper.toLocaleString('en-GB')}: you pay for all your care. Between £14,250 and that limit, £1/week is added for every £250 above £14,250. You keep £{CARE_HOME_RULES.ni.keep.toFixed(2)}/week. Your home counts from 12 weeks after a permanent move unless a partner, or a close relative who is 60 or over or disabled, lives there. In a nursing home the trust pays £{NI_NURSING}/week towards nursing. Charges for care at home are not worked out here.</p>}
          {!result.isHomeCare && <p className="mt-2">At Pension Credit age, with income above £{DISREGARD_INCOME}/week, you also keep {formatCurrency(SAVINGS_DISREGARD[nation])}/week, the savings disregard. Savings over £10,000 count as £1/week of income for every £500 in that test.</p>}
          <p className="mt-2">{q > 0 ? 'Using the weekly fee you entered.' : `The fee is ${nation === 'ni' ? 'a UK average, as none is published for Northern Ireland' : result.isHomeCare ? 'a UK average' : 'the average for people paying their own way in this nation'} (Lottie, January 2026). Homes vary widely, so put in the fee you are quoted.`}{q === 0 && type === 'nursing' ? ' The source does not say whether the nursing average includes the NHS contribution; the calculator assumes it does.' : ''} If the council helps, it may set its own limit on the fee it will pay.</p>
        </div>
      </div>
    </div>
  )
}
