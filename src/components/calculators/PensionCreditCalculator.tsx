import { useState, useMemo } from 'react'
import { formatCurrency } from '@/utils'

// Pension Credit 2026/27 (Guarantee Credit) — uprated from 6 April 2026
// Standard minimum guarantee uprated by earnings (4.8%); additional amounts by CPI (3.8%)
const SINGLE_GUARANTEE = 238.00 // weekly (was £227.10 in 2025/26)
const COUPLE_GUARANTEE = 363.25 // weekly (was £346.60 in 2025/26)

const SEVERE_DISABILITY = 86.05 // per qualifying person, 2026/27 (gov.uk; was £82.90 in 2025/26, +3.8% CPI)
const CARER_ADDITION = 48.15 // 2026/27 (was £46.40; DWP rounds these premiums to the nearest 5p)
const CAPITAL_DISREGARD = 10_000

// Savings Credit 2026/27 (DWP rates; State Pension Credit Act 2002 s.3 and Regs 2002 reg.7): 60% above the
// threshold, up to the maximum, less 40% of income above the appropriate minimum guarantee
const SC_THRESHOLD_SINGLE = 208.07
const SC_THRESHOLD_COUPLE = 329.75
const SC_MAX_SINGLE = 17.96
const SC_MAX_COUPLE = 20.10

// disabledCount: how many severe disability amounts are payable (State Pension Credit Regs 2002, reg 6(5) and Sch I
// para 1). Single: 1 if you get a qualifying disability benefit, no other adult normally lives with you and nobody gets
// Carer's Allowance for you. Couple: 2 only if BOTH get a qualifying benefit and nobody gets Carer's Allowance for either;
// 1 if both qualify but Carer's Allowance is paid for one, or one qualifies and the other is certified blind;
// 0 if only one partner gets a qualifying benefit.
// carerCount: how many people in the claim qualify for the carer amount (0, 1, or 2 for a couple)
function calculate(isSingle: boolean, weeklyIncome: number, weeklyPension: number, hasSavings: boolean, savings: number, disabledCount: number | boolean, carerCount: number | boolean, savingsCreditAge: boolean, housing = 0) {
  const guarantee = isSingle ? SINGLE_GUARANTEE : COUPLE_GUARANTEE
  const disabled = Math.min(Math.max(Number(disabledCount) || 0, 0), isSingle ? 1 : 2)
  const carers = Math.min(Math.max(Number(carerCount) || 0, 0), isSingle ? 1 : 2)
  let additionalAmount = disabled * SEVERE_DISABILITY // couple, both qualify, no Carer's Allowance for either: 2 x £86.05 = £172.10
  additionalAmount += carers * CARER_ADDITION // couple where both qualify: 2 x £48.15 = £96.30

  additionalAmount += housing // ground rent and eligible service charges a week (reg 6(6)(c) and Sch II)

  const totalGuarantee = guarantee + additionalAmount
  const totalIncome = weeklyIncome + weeklyPension

  // Savings: £1 a week deemed (tariff) income for every £500, or part of £500, over £10,000
  let deemedIncome = 0
  if (savings > CAPITAL_DISREGARD) deemedIncome = Math.ceil((savings - CAPITAL_DISREGARD) / 500)

  const assessableIncome = totalIncome + deemedIncome
  const guaranteeCredit = Math.max(0, totalGuarantee - assessableIncome)

  let savingsCredit = 0
  if (savingsCreditAge) {
    const threshold = isSingle ? SC_THRESHOLD_SINGLE : SC_THRESHOLD_COUPLE
    const maximum = isSingle ? SC_MAX_SINGLE : SC_MAX_COUPLE
    // Part pennies go in the claimant's favour (reg 7): the 60% amount up, the 40% amount down
    const pence = (pounds: number) => Number((pounds * 100).toFixed(4))
    const amountA = Math.min(maximum, Math.ceil(pence(Math.max(0, assessableIncome - threshold) * 0.6)) / 100)
    const amountB = Math.floor(pence(Math.max(0, assessableIncome - totalGuarantee) * 0.4)) / 100
    savingsCredit = Math.max(0, amountA - amountB)
  }

  const pensionCredit = guaranteeCredit + savingsCredit
  const annual = pensionCredit * 52
  const monthly = annual / 12

  return { guarantee: totalGuarantee, assessableIncome, guaranteeCredit, savingsCredit, pensionCredit, annual, monthly, eligible: pensionCredit > 0, deemedIncome }
}

export default function PensionCreditCalculator() {
  const [single, setSingle] = useState(true)
  const [income, setIncome] = useState('50')
  const [pension, setPension] = useState('150')
  const [hasSavings, setHasSavings] = useState(false)
  const [savings, setSavings] = useState('')
  const [disabled, setDisabled] = useState(0)
  // Couple: 'none' and 'oneOnly' pay nothing; 'lower' pays one amount; 'both' pays two
  const [sdaCouple, setSdaCouple] = useState('none')
  const [carers, setCarers] = useState(0)
  const [savingsCreditAge, setSavingsCreditAge] = useState(false)
  const [coupleAge, setCoupleAge] = useState('both')
  const [housing, setHousing] = useState('')

  const i = Math.max(0, parseFloat(income.replace(/[£,\s]/g, '')) || 0)
  const p = Math.max(0, parseFloat(pension.replace(/[£,\s]/g, '')) || 0)
  const s = parseFloat(savings.replace(/[£,\s]/g, '')) || 0
  const hc = Math.max(0, parseFloat(housing.replace(/[£,\s]/g, '')) || 0)
  const disabledCount = single ? disabled : sdaCouple === 'both' ? 2 : sdaCouple === 'lower' ? 1 : 0
  const result = useMemo(() => calculate(single, i, p, hasSavings, hasSavings ? s : 0, disabledCount, carers, savingsCreditAge, hc), [single, i, p, hasSavings, s, disabledCount, carers, savingsCreditAge, hc])
  // A couple qualifies only if both have reached State Pension age, or one gets Housing Benefit for people over that age
  const coupleBlocked = !single && coupleAge === 'blocked'
  // An empty box is not £0 (a typed 0 is)
  const needed = [['State Pension', pension], ['other weekly income', income], ['savings', hasSavings ? savings : '0']].filter(([, text]) => !/\d/.test(text)).map(([label]) => label)

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-2">
        <button aria-pressed={single} onClick={() => setSingle(true)} className={`px-4 py-2.5 rounded-xl text-sm font-medium border transition-colors ${single ? 'bg-primary text-primary-foreground border-primary' : 'bg-muted border-border hover:bg-accent'}`}>Single</button>
        <button aria-pressed={!single} onClick={() => setSingle(false)} className={`px-4 py-2.5 rounded-xl text-sm font-medium border transition-colors ${!single ? 'bg-primary text-primary-foreground border-primary' : 'bg-muted border-border hover:bg-accent'}`}>Couple</button>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div><label className="block text-sm font-medium mb-2">Weekly State Pension</label><div className="relative"><span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">£</span><input type="text" inputMode="decimal" value={pension} onChange={(e) => setPension(e.target.value)} className="w-full rounded-xl border border-input bg-background px-8 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Weekly State Pension" /></div></div>
        <div><label className="block text-sm font-medium mb-2">Other Weekly Income</label><div className="relative"><span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">£</span><input type="text" inputMode="decimal" value={income} onChange={(e) => setIncome(e.target.value)} className="w-full rounded-xl border border-input bg-background px-8 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Other Weekly Income" /></div></div>
      </div>
      <p className="text-xs text-muted-foreground">{single ? 'Enter your income' : 'Add both partners’ income together,'} after tax and National Insurance. Leave out Attendance Allowance, PIP, DLA, Adult Disability Payment, Pension Age Disability Payment, Child Benefit, Housing Benefit, Council Tax Reduction and Winter Fuel Payment, because none of them counts. Also leave out the first £{single ? 5 : 10} a week of earnings (£20 for carers and some disabled people). If you have put off a State or private pension, enter what it would pay you now.</p>
      <div>
        <label htmlFor="pc-housing" className="block text-sm font-medium mb-2">Ground Rent and Service Charges a Week (optional)</label>
        <div className="relative"><span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">£</span><input id="pc-housing" type="text" inputMode="decimal" value={housing} onChange={(e) => setHousing(e.target.value)} className="w-full rounded-xl border border-input bg-background px-8 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring" /></div>
        <p className="mt-1 text-xs text-muted-foreground">For homeowners with a long lease. Divide a yearly bill by 52. Service charges count for management, insurance, small repairs and cleaning shared areas, but not for heating, meals or major works. If you rent, ask for Housing Benefit instead.</p>
      </div>
      <div className="space-y-2">
        {!single && (
          <div className="flex flex-wrap items-center gap-3"><label htmlFor="pc-age" className="text-sm">State Pension age</label><select id="pc-age" value={coupleAge} onChange={(e) => setCoupleAge(e.target.value)} className="max-w-full rounded-xl border border-input bg-background px-3 py-2 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-ring" aria-label="State Pension age"><option value="both">We have both reached it</option><option value="hb">One of us has not, but one of us gets Housing Benefit for people over State Pension age</option><option value="blocked">One of us has not, and neither gets that Housing Benefit</option></select></div>
        )}
        <label className="flex items-center gap-3 cursor-pointer"><input type="checkbox" checked={hasSavings} onChange={(e) => setHasSavings(e.target.checked)} className="h-5 w-5 rounded border-border" /><span className="text-sm">Savings over £10,000</span></label>
        {hasSavings && <div className="ml-8"><div className="relative"><span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">£</span><input type="text" inputMode="numeric" value={savings} onChange={(e) => setSavings(e.target.value)} className="w-48 rounded-xl border border-input bg-background px-8 py-2 font-medium focus:outline-none focus:ring-2 focus:ring-ring" aria-label="Total savings" /></div></div>}
        {single ? (
          <label className="flex items-center gap-3 cursor-pointer"><input type="checkbox" checked={disabled > 0} onChange={(e) => setDisabled(e.target.checked ? 1 : 0)} className="h-5 w-5 rounded border-border" /><span className="text-sm">Severe disability (+£86.05/week)</span></label>
        ) : (
          <div className="flex flex-wrap items-center gap-3"><label htmlFor="pc-sda" className="text-sm">Severe disability amount</label><select id="pc-sda" value={sdaCouple} onChange={(e) => setSdaCouple(e.target.value)} className="max-w-full rounded-xl border border-input bg-background px-3 py-2 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-ring" aria-label="Severe disability amount"><option value="none">Neither of us gets a qualifying disability benefit</option><option value="oneOnly">Only one of us gets one (no extra amount)</option><option value="lower">Both of us get one, but Carer&apos;s Allowance is paid for one of us, or one gets one and the other is registered blind (+£86.05/week)</option><option value="both">Both of us get one and nobody gets Carer&apos;s Allowance for either of us (+£172.10/week)</option></select></div>
        )}
        {(single ? disabled > 0 : sdaCouple !== 'none') && <p className="ml-8 text-xs text-muted-foreground">{single ? 'Paid if you get a qualifying disability benefit such as Attendance Allowance or the daily living part of PIP, no other adult normally lives with you, and nobody gets Carer’s Allowance, Carer Support Payment (Scotland) or the carer element of Universal Credit for looking after you.' : 'For a couple, both partners must get a qualifying disability benefit such as Attendance Allowance or the daily living part of PIP (or one gets it and the other is registered blind), and no other adult normally lives with you. Carer Support Payment (Scotland) and the carer element of Universal Credit count in the same way as Carer’s Allowance.'}</p>}
        {single ? (
          <label className="flex items-center gap-3 cursor-pointer"><input type="checkbox" checked={carers > 0} onChange={(e) => setCarers(e.target.checked ? 1 : 0)} className="h-5 w-5 rounded border-border" /><span className="text-sm">Carer (+£48.15/week)</span></label>
        ) : (
          <div className="flex flex-wrap items-center gap-3"><label htmlFor="pc-carer" className="text-sm">Carer amount</label><select id="pc-carer" value={carers} onChange={(e) => setCarers(parseInt(e.target.value) || 0)} className="max-w-full rounded-xl border border-input bg-background px-3 py-2 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-ring" aria-label="Carer amount"><option value={0}>Neither of us</option><option value={1}>One of us (+£48.15/week)</option><option value={2}>Both of us (+£96.30/week)</option></select></div>
        )}
        {carers > 0 && <p className="ml-8 text-xs text-muted-foreground">You get this only if you get Carer&apos;s Allowance (Carer Support Payment in Scotland), or have claimed it and are not paid it because another benefit, such as your State Pension, is higher. If you have not claimed it, claim it first. If it is paid to you, it counts as income, so include it in Other Weekly Income.</p>}
        <label className="flex items-center gap-3 cursor-pointer"><input type="checkbox" checked={savingsCreditAge} onChange={(e) => setSavingsCreditAge(e.target.checked)} className="h-5 w-5 rounded border-border" /><span className="text-sm">{single ? 'Reached State Pension age before 6 April 2016 (Savings Credit)' : 'We both reached State Pension age before 6 April 2016, or one of us did and we have had Savings Credit without a break since before then (Savings Credit)'}</span></label>
        <p className="ml-8 text-xs text-muted-foreground">That means men born before 6 April 1951 and women born before 6 April 1953.</p>
      </div>

      <div className={`rounded-2xl p-6 text-center ${result.eligible && !coupleBlocked && needed.length === 0 ? 'bg-green-100 dark:bg-green-950' : 'bg-muted/50'}`}>
        {coupleBlocked ? (
          <p className="text-lg font-medium text-muted-foreground">A couple can usually get Pension Credit only if both partners have reached State Pension age, or one of them gets Housing Benefit for people over State Pension age. You may be able to get <a href="/calculator/universal-credit-calculator/" className="text-primary underline">Universal Credit</a> instead. If you have had Pension Credit together since before 15 May 2019, you can keep it while you still qualify.</p>
        ) : needed.length > 0 ? (
          <p className="text-sm text-muted-foreground">Enter your {needed.join(' and ')} to see an amount. Type 0 if you have none.</p>
        ) : result.eligible ? (
          <>
            <p className="text-sm text-muted-foreground">Estimated Weekly Pension Credit</p>
            <p className="text-3xl font-bold text-green-700 dark:text-green-400 mt-1">{formatCurrency(result.pensionCredit)}</p>
            <p className="text-sm text-muted-foreground mt-1">{formatCurrency(result.monthly)}/month &middot; {formatCurrency(result.annual)}/year</p>
            {result.savingsCredit > 0 && <p className="text-sm text-muted-foreground mt-1">Guarantee Credit {formatCurrency(result.guaranteeCredit)} + Savings Credit {formatCurrency(result.savingsCredit)} a week</p>}
          </>
        ) : (
          <p className="text-lg font-medium text-muted-foreground">Your income exceeds the Pension Credit guarantee level of {formatCurrency(result.guarantee)}/week</p>
        )}
      </div>

      <div className="rounded-xl border border-border p-4 text-sm text-muted-foreground">
        {single && <p className="mb-1">This assumes you have reached <a href="/calculator/state-pension-age-calculator/" className="text-primary underline">State Pension age</a>. Below it you cannot get Pension Credit.</p>}
        <p>Guarantee Credit tops up weekly income to {formatCurrency(single ? SINGLE_GUARANTEE : COUPLE_GUARANTEE)}{single ? ' (single)' : ' (couple)'}, plus any extra amounts above.</p>
        <p className="mt-1">No upper savings limit (unlike Universal Credit). Savings over £10,000: £1/week deemed income for every £500 or part of £500.</p>
        <p className="mt-1">Savings Credit treats all income entered as qualifying, although a few benefits such as incapacity benefit and maternity allowance do not count. This estimate leaves out extra amounts for children and young people, so you may still qualify even if it shows nothing.{hc > 0 && ' If another adult lives with you, the Pension Service may take something off the amount for ground rent and service charges.'}</p>
      </div>
    </div>
  )
}
