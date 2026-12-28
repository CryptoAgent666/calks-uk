import { useState, useMemo } from 'react'
import { weeklyChildBenefit } from '@/data/child-benefit'
import { formatCurrency } from '@/utils'
import { lhaMonthly } from '@/data/lha-rates'
import LhaPicker, { usualLhaSize } from '../LhaPicker'

// UC rates 2026/27 (monthly, from 6 April 2026; standard allowances got an above-CPI rise, elements uprated 3.8%)
const STANDARD_SINGLE_UNDER25 = 338.58  // was £316.98 in 2025/26
const STANDARD_SINGLE_25PLUS = 424.90   // was £400.14 in 2025/26
const STANDARD_COUPLE_UNDER25 = 528.34  // was £497.55 in 2025/26
const STANDARD_COUPLE_25PLUS = 666.97   // was £628.10 in 2025/26
const CHILD_FIRST = 351.88       // first child born before 6 Apr 2017 (was £339.00 in 2025/26)
const CHILD_ADDITIONAL = 303.94  // born on/after 6 Apr 2017 + subsequent (was £292.81 in 2025/26)
// No flat cap on the housing element: private renters are limited to the Local Housing
// Allowance for their area and bedroom entitlement. Without an area the rent entered is taken as eligible rent.
const TAPER_RATE = 0.55
const WORK_ALLOWANCE_HOUSING = 427   // lower, with housing help (was £411 in 2025/26)
const WORK_ALLOWANCE_NO_HOUSING = 710 // higher, no housing help (was £684 in 2025/26)

// Health element (formerly the LCWRA element). The Universal Credit Act 2025 split
// it into two rates from 6 April 2026: a lower rate for people newly found to have
// limited capability for work and work-related activity, and a protected higher rate
// for pre-2026 claimants, those meeting the Severe Conditions Criteria, and the
// terminally ill. Source: DWP ADM memo 04/26; SI 2026/113.
const HEALTH_ELEMENT_NEW = 217.26      // new determinations from 6 Apr 2026
const HEALTH_ELEMENT_PROTECTED = 429.80 // pre-2026, severe conditions, terminally ill

// Savings (UC Regs 2013 regs 18 and 72): nothing over £16,000, and £4.35 a month off for each £250, or part, above £6,000
const SAVINGS_LIMIT = 16_000
const SAVINGS_IGNORED = 6_000
const SAVINGS_INCOME = 4.35
// Council and housing association rent: cut for spare bedrooms (Sch 4 para 36). Each other adult aged 21 or over
// in the home takes a housing cost contribution off any renter's housing element (Sch 4 paras 13 to 16).
const SPARE_ROOM_CUT = [0, 0.14, 0.25]
const OTHER_ADULT = 96.55
// Childcare costs element: 85% of what is paid, up to a monthly limit for one child or for two or more (regs 34 and 36)
const CHILDCARE_SHARE = 0.85
const CHILDCARE_MAX_ONE = 1_071.09
const CHILDCARE_MAX_MORE = 1_836.16

// Benefit cap 2026/27 (monthly; UC Regs 2013 regs 78-83). Couples and lone parents share
// the family rate; single adults without children get the lower rate.
const BENEFIT_CAP = {
  family_outside: 1_835.00,
  single_outside: 1_229.42,
  family_london: 2_110.25,
  single_london: 1_413.92,
}
// Net monthly earnings of 16 hrs × NLW £12.71 × 52 ÷ 12 = £881.23, with the pence dropped, so £881
// or more (UC Regs 2013 reg 82(1)(a), and reg 6(1A)(za) for the rounding; gov.uk/benefit-cap gives £881)
const CAP_EARNINGS_EXEMPTION = Math.floor(16 * 12.71 * 52 / 12)
// Child Benefit counts towards the cap (weekly rates converted to monthly)
function monthlyChildBenefit(children: number) {
  return Math.round(weeklyChildBenefit(children) * 52 / 12 * 100) / 100
}

type Status = 'single_under25' | 'single_25plus' | 'couple_under25' | 'couple_25plus'
// 'lcw': limited capability for work without the health element. No extra money, but a work allowance (UC Regs 2013 reg 22)
type Health = 'none' | 'lcw' | 'new' | 'protected'

function calculate(
  status: Status, children: number, earnings: number, rent: number, hasHousingCosts: boolean, health: Health,
  eldestBornBefore2017 = false, inLondon = false, otherCapExemption = false, savings = 0, otherAdults = 0,
  temporaryHousing = false, childcare = 0, childrenInCare = 1,
) {
  const standardRates: Record<Status, number> = {
    single_under25: STANDARD_SINGLE_UNDER25, single_25plus: STANDARD_SINGLE_25PLUS,
    couple_under25: STANDARD_COUPLE_UNDER25, couple_25plus: STANDARD_COUPLE_25PLUS,
  }

  let maxUC = standardRates[status]
  // Child element: the higher rate is only for a first child born before 6 April 2017
  if (children >= 1) maxUC += eldestBornBefore2017 ? CHILD_FIRST : CHILD_ADDITIONAL
  if (children >= 2) maxUC += CHILD_ADDITIONAL * (children - 1)
  // Health element
  const healthElement = health === 'protected' ? HEALTH_ELEMENT_PROTECTED : health === 'new' ? HEALTH_ELEMENT_NEW : 0
  maxUC += healthElement
  // Housing element: eligible rent, less the contribution for each other adult
  const rentsHome = hasHousingCosts && rent > 0
  const adultsDeduction = rentsHome ? Math.min(rent, otherAdults * OTHER_ADULT) : 0
  const housingElement = rentsHome ? rent - adultsDeduction : 0
  maxUC += housingElement
  // Childcare element: only for people in work, so nothing without earnings
  const childcareElement = children > 0 && earnings > 0
    ? Math.min(childcare * CHILDCARE_SHARE, Math.min(children, childrenInCare) > 1 ? CHILDCARE_MAX_MORE : CHILDCARE_MAX_ONE)
    : 0
  maxUC += childcareElement

  // Work allowance & taper. A work allowance is only available to claimants with
  // children or with limited capability for work, and is the lower rate when UC
  // also covers housing costs, or the council arranged temporary housing because of homelessness
  // (gov.uk/universal-credit/how-your-wages-affect-your-payments).
  const qualifiesForWorkAllowance = children > 0 || health !== 'none'
  const workAllowance = qualifiesForWorkAllowance
    ? (rentsHome || temporaryHousing ? WORK_ALLOWANCE_HOUSING : WORK_ALLOWANCE_NO_HOUSING)
    : 0
  const excessEarnings = Math.max(0, earnings - workAllowance)
  const deduction = excessEarnings * TAPER_RATE

  // Savings: over £16,000 there is no award; between the limits they count as monthly income
  const overSavingsLimit = savings > SAVINGS_LIMIT
  const savingsDeduction = overSavingsLimit ? 0 : Math.ceil(Math.max(0, savings - SAVINGS_IGNORED) / 250) * SAVINGS_INCOME

  const ucBeforeCap = overSavingsLimit ? 0 : Math.max(0, maxUC - deduction - savingsDeduction)

  // Benefit cap: UC award plus Child Benefit, compared with the cap for the household.
  // Exempt if net earnings reach £881 a month, the health (LCWRA) element is included,
  // or another exemption applies (PIP, DLA, Carer's Allowance, carer element and so on).
  // The reduction is the excess less the childcare costs element (reg 81).
  const isSingleNoChildren = status.startsWith('single') && children === 0
  const capKey = `${isSingleNoChildren ? 'single' : 'family'}_${inLondon ? 'london' : 'outside'}` as keyof typeof BENEFIT_CAP
  const benefitCap = BENEFIT_CAP[capKey]
  const childBenefit = monthlyChildBenefit(children)
  const capExempt = earnings >= CAP_EARNINGS_EXEMPTION || healthElement > 0 || otherCapExemption
  const totalBenefits = ucBeforeCap + childBenefit
  const capReduction = capExempt ? 0 : Math.min(ucBeforeCap, Math.max(0, totalBenefits - benefitCap - childcareElement))
  const ucPayment = Math.round((ucBeforeCap - capReduction) * 100) / 100

  return {
    maxUC, workAllowance, deduction, ucBeforeCap, ucPayment, housingElement, healthElement, annualUC: ucPayment * 12,
    benefitCap, childBenefit, totalBenefits, capExempt, capReduction, adultsDeduction, overSavingsLimit, savingsDeduction, childcareElement,
  }
}

/** Pounds as people type them. Blank is 0; anything that is not an amount is null, so it gets a message and not a wrong answer. */
function money(text: string): number | null {
  const plain = text.replace(/[£,\s]/g, '')
  if (/\..*,/.test(text)) return null // 1.200,50
  return plain === '' ? 0 : /^(\d+\.?\d*|\.\d+)$/.test(plain) ? Number(plain) : null
}

const selectClass = 'w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring'

export default function UniversalCreditCalculator() {
  const [status, setStatus] = useState<Status>('single_25plus')
  const [children, setChildren] = useState('1')
  const [earnings, setEarnings] = useState('')
  const [rent, setRent] = useState('700')
  const [savings, setSavings] = useState('')
  const [housing, setHousing] = useState(true)
  const [temporary, setTemporary] = useState(false)
  const [childcare, setChildcare] = useState('')
  const [inCare, setInCare] = useState(1)
  const [social, setSocial] = useState(false)
  const [spareRooms, setSpareRooms] = useState(0)
  const [otherAdults, setOtherAdults] = useState(0)
  const [lhaArea, setLhaArea] = useState('')
  const [lhaSize, setLhaSize] = useState<number | null>(null) // null until the visitor picks one
  const [health, setHealth] = useState<Health>('none')
  const [eldestPre2017, setEldestPre2017] = useState(false)
  const [london, setLondon] = useState(false)
  const [otherExempt, setOtherExempt] = useState(false)

  const e = money(earnings) ?? 0
  const r = money(rent) ?? 0
  const s = money(savings) ?? 0
  const cc = money(childcare) ?? 0
  const c = Math.max(0, parseInt(children) || 0)
  // The shared room rate does not apply when another adult lives with the renter (Sch 4 para 28(4))
  const size = lhaSize ?? (c === 0 && otherAdults === 0 && status === 'single_under25' ? 0 : usualLhaSize(c, otherAdults))
  const lha = !social && lhaArea ? lhaMonthly(lhaArea, size) : Infinity
  const spareRoomCut = social ? r * SPARE_ROOM_CUT[spareRooms] : 0
  const eligibleRent = Math.min(r - spareRoomCut, lha)
  const result = useMemo(
    () => calculate(status, c, e, eligibleRent, housing, health, eldestPre2017, london, otherExempt, s, otherAdults, !housing && temporary, cc, inCare),
    [status, c, e, eligibleRent, housing, health, eldestPre2017, london, otherExempt, s, otherAdults, temporary, cc, inCare],
  )
  const unreadable = [['Monthly Net Earnings', earnings], ['Monthly Rent', housing ? rent : ''], ['Savings', savings], ['Childcare', c > 0 ? childcare : '']]
    .filter(([, text]) => money(text) === null).map(([label]) => label)

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div><label className="block text-sm font-medium mb-2">Your Situation</label>
          <select value={status} onChange={(e) => setStatus(e.target.value as Status)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring" aria-label="Your Situation">
            <option value="single_under25">Single, under 25</option>
            <option value="single_25plus">Single, 25 or over</option>
            <option value="couple_under25">Couple, both under 25</option>
            <option value="couple_25plus">Couple, either 25+</option>
          </select></div>
        <div><label className="block text-sm font-medium mb-2">Number of Children</label>
          <input type="number" min="0" max="10" value={children} onChange={(e) => setChildren(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Number of Children" /></div>
        <div><label className="block text-sm font-medium mb-2">Monthly Net Earnings</label>
          <div className="relative"><span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">£</span>
            <input type="text" inputMode="numeric" value={earnings} onChange={(e) => setEarnings(e.target.value)} placeholder="0" className="w-full rounded-xl border border-input bg-background px-8 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Monthly Net Earnings" /></div>
          <p className="text-xs text-muted-foreground mt-1">After tax and National Insurance, for both of you if a couple</p></div>
        <div><label className="block text-sm font-medium mb-2">Monthly Rent</label>
          <div className="relative"><span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">£</span>
            <input type="text" inputMode="numeric" value={rent} onChange={(e) => setRent(e.target.value)} className="w-full rounded-xl border border-input bg-background px-8 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Monthly Rent" /></div>
          <p className="text-xs text-muted-foreground mt-1">Only your share if you are a joint tenant with someone other than your partner</p></div>
        <div><label className="block text-sm font-medium mb-2">Savings</label>
          <div className="relative"><span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">£</span>
            <input type="text" inputMode="numeric" value={savings} onChange={(e) => setSavings(e.target.value)} placeholder="0" className="w-full rounded-xl border border-input bg-background px-8 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring" aria-label="Savings" /></div>
          <p className="text-xs text-muted-foreground mt-1">Savings, ISAs and investments, for both of you if a couple</p></div>
        {c > 0 && <div><label className="block text-sm font-medium mb-2">Monthly Childcare You Pay (optional)</label>
          <div className="relative"><span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">£</span>
            <input type="text" inputMode="numeric" value={childcare} onChange={(e) => setChildcare(e.target.value)} placeholder="0" className="w-full rounded-xl border border-input bg-background px-8 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring" aria-label="Monthly childcare you pay" /></div>
          <p className="text-xs text-muted-foreground mt-1">Registered childcare only. If you are a couple you must both work, unless one of you has limited capability for work, is eligible for Carer&apos;s Allowance or is temporarily away</p></div>}
        {c > 1 && cc > 0 && <div><label className="block text-sm font-medium mb-2">Children in childcare</label>
          <select value={inCare} onChange={(e) => setInCare(parseInt(e.target.value))} className={selectClass} aria-label="Children in childcare">
            <option value={1}>1 (up to £1,071.09 a month)</option>
            <option value={2}>2 or more (up to £1,836.16 a month)</option>
          </select></div>}
      </div>
      {c > 0 && cc > 0 && e === 0 && <p className="text-sm text-destructive">Nothing is added for childcare, because you typed no earnings. Universal Credit can help with it if you work, start a job in the next month, or are on sick or parental leave, including on Maternity Allowance. If that is you and you have no earnings to type, type 1.</p>}
      <div>
        <label className="block text-sm font-medium mb-2">Health element (limited capability for work)</label>
        <select value={health} onChange={(e) => setHealth(e.target.value as Health)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring" aria-label="Health element">
          <option value="none">Not applicable</option>
          <option value="lcw">Limited capability for work only</option>
          <option value="new">New award: £217.26 a month</option>
          <option value="protected">Protected rate: £429.80 a month</option>
        </select>
        <p className="text-xs text-muted-foreground mt-1">New awards from 6 April 2026 get the lower rate. The protected rate is for awards made before then, severe conditions and people who are terminally ill. Either one also gives you a work allowance. So does limited capability for work only, which adds no money to a new award.</p>
      </div>
      <div>
        <label className="flex items-center gap-3 cursor-pointer">
          <input type="checkbox" checked={housing} onChange={(e) => setHousing(e.target.checked)} className="h-5 w-5 rounded border-border" />
          <span className="text-sm">Include housing costs element</span>
        </label>
        {!housing && (c > 0 || health !== 'none') && (
          <label className="mt-3 flex items-center gap-3 cursor-pointer">
            <input type="checkbox" checked={temporary} onChange={(e) => setTemporary(e.target.checked)} className="h-5 w-5 rounded border-border" />
            <span className="text-sm">I live in temporary housing arranged by my council because I was homeless (lower work allowance of £427). Do not tick this if a charity or housing association gives you care, support or supervision there</span>
          </label>
        )}
        {housing && (
          <div className="mt-3 space-y-2">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div><label className="block text-sm font-medium mb-2">Your landlord</label>
                <select value={social ? 'social' : 'private'} onChange={(e) => setSocial(e.target.value === 'social')} className={selectClass} aria-label="Your landlord">
                  <option value="private">Private landlord</option>
                  <option value="social">Council or housing association</option>
                </select></div>
              <div><label className="block text-sm font-medium mb-2">Other adults aged 21+ in the home</label>
                <select value={otherAdults} onChange={(e) => setOtherAdults(parseInt(e.target.value))} className={selectClass} aria-label="Other adults aged 21 or over in the home">
                  {[0, 1, 2, 3, 4].map((n) => <option key={n} value={n}>{n === 0 ? 'None' : n}</option>)}
                </select></div>
              {social && <div><label className="block text-sm font-medium mb-2">Spare bedrooms</label>
                <select value={spareRooms} onChange={(e) => setSpareRooms(parseInt(e.target.value))} className={selectClass} aria-label="Spare bedrooms">
                  <option value={0}>None</option>
                  <option value={1}>1 (14% off the rent)</option>
                  <option value={2}>2 or more (25% off the rent)</option>
                </select></div>}
            </div>
            <p className="text-xs text-muted-foreground">Other adults means people such as a grown-up child, not your partner, a lodger or a joint tenant. Each one takes £96.55 a month off the help with rent. Choose None if you or your partner are blind or get PIP daily living, the DLA care component at the middle or highest rate or Attendance Allowance, and leave out anyone who gets one of those, Pension Credit or Carer&apos;s Allowance, or who looks after a child under 5. The Scottish versions count too: Adult Disability Payment, Pension Age Disability Payment and Carer Support Payment. A relative or friend aged 18 to 20, or one you leave out because of a benefit, still needs a bedroom, so if you rent privately, add it yourself under Bedrooms you are allowed. A lodger or joint tenant does not add one.</p>
            {social ? (
              spareRooms > 0 && <p className="text-xs text-muted-foreground">In Scotland, ask your council for a Discretionary Housing Payment to cover this cut. In Northern Ireland a Welfare Supplementary Payment covers it for eligible tenants.</p>
            ) : (
              <>
                <LhaPicker area={lhaArea} size={size} onChange={(area, picked) => { setLhaArea(area); if (picked !== size) setLhaSize(picked) }} />
                {r > lha && <p className="text-sm text-destructive">Your rent is {formatCurrency(r - lha)} a month more than the LHA. Universal Credit does not cover that part.</p>}
                <p className="text-xs text-muted-foreground">Private renters get their rent or the Local Housing Allowance, whichever is lower. Choose your area to apply the limit.</p>
              </>
            )}
            <p className="text-xs text-muted-foreground">In temporary housing, or supported or sheltered housing that gives you care, support or supervision, claim <a href="/calculator/housing-benefit-calculator/" className="text-primary underline">Housing Benefit</a> for the rent and leave the housing costs box unticked. If your sheltered housing gives you none of these, Universal Credit covers the rent.</p>
          </div>
        )}
      </div>
      {c > 0 && (
        <label className="flex items-center gap-3 cursor-pointer">
          <input type="checkbox" checked={eldestPre2017} onChange={(e) => setEldestPre2017(e.target.checked)} className="h-5 w-5 rounded border-border" />
          <span className="text-sm">Eldest child born before 6 April 2017 (higher first-child rate of £351.88)</span>
        </label>
      )}
      <label className="flex items-center gap-3 cursor-pointer">
        <input type="checkbox" checked={london} onChange={(e) => setLondon(e.target.checked)} className="h-5 w-5 rounded border-border" />
        <span className="text-sm">Live in Greater London (higher benefit cap)</span>
      </label>
      <label className="flex items-center gap-3 cursor-pointer">
        <input type="checkbox" checked={otherExempt} onChange={(e) => setOtherExempt(e.target.checked)} className="h-5 w-5 rounded border-border" />
        <span className="text-sm">Exempt from the benefit cap for another reason (e.g. PIP, DLA, Carer's Allowance, their Scottish versions or the UC carer element in the household)</span>
      </label>

      {unreadable.length > 0 ? (
        <div role="alert" className="rounded-2xl bg-muted/50 border border-border p-6 text-center text-sm">Check {unreadable.join(' and ')}: type an amount in pounds, such as 700 or 700.50.</div>
      ) : result.overSavingsLimit ? (
        <div className="rounded-2xl bg-destructive/10 p-6 text-sm">
          <p className="text-lg font-bold text-destructive">Savings over £16,000</p>
          <p className="mt-2">You cannot usually get Universal Credit with savings above £16,000, counting both partners if you are a couple.</p>
        </div>
      ) : (
      <div className="space-y-4 animate-fade-in-up">
        <div className="rounded-2xl bg-primary/10 p-6 text-center">
          <p className="text-sm text-muted-foreground">Estimated Monthly Universal Credit</p>
          <p className="text-3xl font-bold text-primary mt-1">{formatCurrency(result.ucPayment)}</p>
          <p className="text-sm text-muted-foreground mt-1">{formatCurrency(result.annualUC)}/year</p>
          {!(/\d/.test(earnings) && /\d/.test(savings)) && <p className="text-sm text-muted-foreground mt-1">Worked out with no {[!/\d/.test(earnings) && 'earnings', !/\d/.test(savings) && 'savings'].filter(Boolean).join(' and no ')}. Add yours above if you have any: they can lower the amount.</p>}
          {!/\d/.test(children) && <p className="text-sm text-muted-foreground mt-1">The empty children box is counted as no children.</p>}
        </div>
        <table className="w-full text-sm">
          <tbody>
            <tr className="border-b border-border/50"><td className="py-2">Maximum UC entitlement</td><td className="text-right tabular-nums font-medium">{formatCurrency(result.maxUC)}</td></tr>
            {result.healthElement > 0 && <tr className="border-b border-border/50"><td className="py-2 text-muted-foreground">(includes health element)</td><td className="text-right tabular-nums text-muted-foreground">{formatCurrency(result.healthElement)}</td></tr>}
            {result.housingElement > 0 && <tr className="border-b border-border/50"><td className="py-2 text-muted-foreground">(includes housing element)</td><td className="text-right tabular-nums text-muted-foreground">{formatCurrency(result.housingElement)}</td></tr>}
            {result.childcareElement > 0 && <tr className="border-b border-border/50"><td className="py-2 text-muted-foreground">(includes childcare element)</td><td className="text-right tabular-nums text-muted-foreground">{formatCurrency(result.childcareElement)}</td></tr>}
            {e > 0 && <tr className="border-b border-border/50"><td className="py-2">Work allowance</td><td className="text-right tabular-nums">{formatCurrency(result.workAllowance)}</td></tr>}
            {result.deduction > 0 && <tr className="border-b border-border/50"><td className="py-2 text-destructive">Earnings deduction (55%)</td><td className="text-right tabular-nums text-destructive">-{formatCurrency(result.deduction)}</td></tr>}
            {result.savingsDeduction > 0 && <tr className="border-b border-border/50"><td className="py-2 text-destructive">Income from savings</td><td className="text-right tabular-nums text-destructive">-{formatCurrency(result.savingsDeduction)}</td></tr>}
            {result.capReduction > 0 && <tr className="border-b border-border/50"><td className="py-2 text-destructive">Benefit cap reduction (UC {formatCurrency(result.ucBeforeCap)} + Child Benefit {formatCurrency(result.childBenefit)} over the {formatCurrency(result.benefitCap)} cap{result.childcareElement > 0 ? ', less the childcare element' : ''})</td><td className="text-right tabular-nums text-destructive">-{formatCurrency(result.capReduction)}</td></tr>}
            <tr className="font-semibold"><td className="py-2 text-primary">UC Payment</td><td className="text-right tabular-nums text-primary">{formatCurrency(result.ucPayment)}</td></tr>
          </tbody>
        </table>
        <div className="rounded-xl border border-border p-4 text-sm text-muted-foreground">
          <p>{result.capExempt
            ? 'The benefit cap does not apply: net earnings of £881 or more a month, the health element or another exemption takes the household out of it.'
            : result.capReduction > 0
              ? `The benefit cap applies: UC plus Child Benefit comes to ${formatCurrency(result.totalBenefits)} a month against a cap of ${formatCurrency(result.benefitCap)}.${result.childcareElement > 0 ? ' The cut is the difference less your childcare element, because the cap is not applied to help with childcare.' : ''} If your pay stopped or fell below £881 a month in the last 9 months, and you took home at least that much in each of the 12 months before (£846 up to March 2026), the cap has not started yet, so tick the exemption box. In Scotland, ask your council for a Discretionary Housing Payment to cover the cut. In Northern Ireland, a Welfare Supplementary Payment may cover it if you have children.`
              : result.childcareElement > 0 && result.totalBenefits > result.benefitCap
              ? `The benefit cap takes nothing off. UC plus Child Benefit comes to ${formatCurrency(result.totalBenefits)} a month, which is over the cap of ${formatCurrency(result.benefitCap)}, but the cap is not applied to help with childcare and your childcare element covers the difference.`
              : `Under the benefit cap: UC plus Child Benefit comes to ${formatCurrency(result.totalBenefits)} a month against a cap of ${formatCurrency(result.benefitCap)}.`}</p>
          <p className="mt-2">This is an estimate. It leaves out the carer element (£209.34 a month), extra amounts for a disabled child, other income such as a pension or Carer&apos;s Allowance, and the minimum income floor for the self-employed.</p>
        </div>
      </div>
      )}
    </div>
  )
}
