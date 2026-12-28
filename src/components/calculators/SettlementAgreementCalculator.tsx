import { useState, useMemo } from 'react'
import { formatCurrency } from '@/utils'
import { incomeTax, employeeNI, type TaxRegion } from '@/data/uk-paye'

// Employee Class 1 NI for 2026/27 on a MONTHLY earnings period: 8% between the primary threshold
// (£1,048 a month) and the upper earnings limit (£4,189 a month), 2% above. Class 1 NI is assessed
// per pay period, not on the year, so the taxable parts of the settlement are added to one month's
// salary on the assumption that they are paid with the final monthly pay.
function monthlyNI(pay: number) {
  return employeeNI(pay, 'monthly')
}

function calculate(salary: number, yearsService: number, age: number, noticePeriod: number, outstandingHoliday: number, bonusOwed: number, exGratia: number, isRedundancy = true, region: TaxRegion = 'ruk', weeklyCap = 751, noticePaid = true) {
  const weeklySalary = salary / 52
  const cappedWeekly = Math.min(weeklySalary, weeklyCap) // a week's pay limit from 6 April 2026: £751, or £783 in Northern Ireland

  // Statutory redundancy (min element): only where the job ends by reason of redundancy (ERA 1996
  // s.135), and only with at least 2 full years' service
  let redWeeks = 0
  // Service cannot predate age 16, so clamp years to age - 16 before the 2-year and 20-year rules
  const serviceYears = Math.min(yearsService, Math.max(0, age - 16))
  const years = isRedundancy && serviceYears >= 2 ? Math.min(serviceYears, 20) : 0
  for (let y = 0; y < years; y++) {
    // A year counts at the higher rate only if you were that age throughout it (ERA 1996 s162/s119),
    // so each year is judged by your age at its start
    const ageAtYear = age - (years - y)
    if (ageAtYear < 22) redWeeks += 0.5
    else if (ageAtYear < 41) redWeeks += 1
    else redWeeks += 1.5
  }
  const statutoryRedundancy = redWeeks * cappedWeekly

  // Notice pay (taxable). With no separate notice pay, the unworked notice is taxed out of the ex-gratia
  // sum instead: post-employment notice pay (PENP), ITEPA 2003 ss.402A to 402E, up to the sum itself.
  // Statutory redundancy pay is never PENP. Checked against both examples on gov.uk/termination-payments-and-tax-when-you-leave-a-job.
  const noticeValue = (salary / 52) * noticePeriod
  const noticePay = noticePaid ? noticeValue : 0
  const penp = noticePaid ? 0 : Math.min(noticeValue, exGratia)

  // Holiday pay (taxable)
  const holidayPay = (salary / 260) * outstandingHoliday // 260 working days

  const totalGross = statutoryRedundancy + noticePay + holidayPay + bonusOwed + exGratia
  const taxFree = Math.min(statutoryRedundancy + exGratia - penp, 30_000)
  const taxable = totalGross - taxFree

  // Income tax on the taxable part at your marginal rates, on top of a full year's salary
  // (so the higher rate and the personal allowance taper are picked up). Termination payments over
  // £30,000 are non-savings income, so a Scottish taxpayer pays Scottish rates on them too.
  const taxOnSettlement = incomeTax(salary + taxable, region) - incomeTax(salary, region)
  // Employee NI applies to notice, holiday and bonus pay; termination payments over £30,000
  // attract employer NI only. Worked per monthly earnings period: the earnings are added to one
  // month's salary and the extra NI in that month is the NI on the settlement.
  const earnings = noticePay + penp + holidayPay + bonusOwed
  const monthlySalary = salary / 12
  const niOnSettlement = monthlyNI(monthlySalary + earnings) - monthlyNI(monthlySalary)
  const netSettlement = totalGross - taxOnSettlement - niOnSettlement

  return { statutoryRedundancy, noticePay, penp, holidayPay, exGratia, totalGross, taxFree, taxable, taxOnSettlement, niOnSettlement, netSettlement, redWeeks }
}

export default function SettlementAgreementCalculator() {
  const [salary, setSalary] = useState('40000')
  const [years, setYears] = useState('5')
  const [age, setAge] = useState('35')
  const [notice, setNotice] = useState('4')
  const [holiday, setHoliday] = useState('10')
  const [bonus, setBonus] = useState('0')
  const [exGratia, setExGratia] = useState('10000')
  const [redundancyRaw, setRedundancy] = useState('yes')
  const [nation, setNation] = useState('ew')
  const [noticePaidRaw, setNoticePaid] = useState('yes')

  const isRedundancy = redundancyRaw !== 'no'
  const region: TaxRegion = nation === 'scotland' ? 'scotland' : 'ruk'
  const weeklyCap = nation === 'ni' ? 783 : 751
  const noticePaid = noticePaidRaw !== 'no'
  // Statutory redundancy pay needs both, but under 2 years there is none at any age. A typed 0 still counts
  const ask = isRedundancy && (years.trim() === '' || (parseInt(years) >= 2 && age.trim() === ''))
    ? 'Enter your age and years of service to see the settlement. Statutory redundancy pay depends on both.'
    : notice.trim() === '' ? 'Enter the weeks of notice you will not work to see the settlement. Use 0 if you will work all of it.' : ''
  const s = parseFloat(salary.replace(/[£,\s]/g, '')) || 0
  const y = parseInt(years) || 0
  const a = parseInt(age) || 0
  const n = Math.max(0, parseFloat(notice) || 0)
  const h = parseFloat(holiday) || 0
  const b = parseFloat(bonus.replace(/[£,\s]/g, '')) || 0
  const x = parseFloat(exGratia.replace(/[£,\s]/g, '')) || 0
  const result = useMemo(() => calculate(s, y, a, n, h, b, x, isRedundancy, region, weeklyCap, noticePaid), [s, y, a, n, h, b, x, isRedundancy, region, weeklyCap, noticePaid])

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div><label htmlFor="sa-redundancy" className="block text-sm font-medium mb-2">Is this a redundancy?</label><select id="sa-redundancy" value={isRedundancy ? 'yes' : 'no'} onChange={(e) => setRedundancy(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"><option value="yes">Yes, the job is redundant</option><option value="no">No (performance, dispute or agreed exit)</option></select></div>
        <div><label htmlFor="sa-region" className="block text-sm font-medium mb-2">Where you work</label><select id="sa-region" value={nation} onChange={(e) => setNation(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"><option value="ew">England or Wales</option><option value="scotland">Scotland (Scottish income tax)</option><option value="ni">Northern Ireland (£783 weekly pay cap)</option></select></div>
        <div className="sm:col-span-2"><label htmlFor="sa-notice-paid" className="block text-sm font-medium mb-2">If you leave before your notice is up, is it paid for?</label><select id="sa-notice-paid" value={noticePaid ? 'yes' : 'no'} onChange={(e) => setNoticePaid(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"><option value="yes">Yes, notice pay comes on top of the ex-gratia sum</option><option value="no">No, the ex-gratia sum is all I am offered</option></select><p className="text-xs text-muted-foreground mt-1">Enter only the weeks of notice you will not work. If you will work all of it, enter 0. If you get pay for only some of those weeks, choose No, enter the weeks that are not paid for and put the notice pay you do get under Bonus Owed.</p></div>
      </div>
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
        <div><label className="block text-sm font-medium mb-2">Annual Salary</label><div className="relative"><span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">£</span><input type="text" inputMode="numeric" value={salary} onChange={(e) => setSalary(e.target.value)} className="w-full rounded-xl border border-input bg-background px-8 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Annual Salary" /></div></div>
        <div><label className="block text-sm font-medium mb-2">Years of Service</label><input type="number" min="0" max="40" value={years} onChange={(e) => setYears(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Years of Service" /></div>
        <div><label className="block text-sm font-medium mb-2">Age</label><input type="number" min="16" max="70" value={age} onChange={(e) => setAge(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Age" /></div>
        <div><label className="block text-sm font-medium mb-2">Notice Period (weeks)</label><input type="number" min="0" max="52" value={notice} onChange={(e) => setNotice(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Notice Period (weeks)" /></div>
        <div><label className="block text-sm font-medium mb-2">Outstanding Holiday (days)</label><input type="number" min="0" max="40" value={holiday} onChange={(e) => setHoliday(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Outstanding Holiday (days)" /></div>
        <div><label className="block text-sm font-medium mb-2">Bonus Owed</label><div className="relative"><span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">£</span><input type="text" inputMode="numeric" value={bonus} onChange={(e) => setBonus(e.target.value)} className="w-full rounded-xl border border-input bg-background px-8 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Bonus Owed" /></div></div>
        <div><label className="block text-sm font-medium mb-2">Ex-gratia Offered</label><div className="relative"><span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">£</span><input type="text" inputMode="numeric" value={exGratia} onChange={(e) => setExGratia(e.target.value)} className="w-full rounded-xl border border-input bg-background px-8 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Ex-gratia Offered" /></div></div>
      </div>

      {s > 0 && ask && <p className="text-sm text-muted-foreground" role="status">{ask}</p>}
      {s > 0 && !ask && (
        <div className="space-y-4 animate-fade-in-up">
          <div className="rounded-2xl bg-primary/10 p-6 text-center">
            <p className="text-sm text-muted-foreground">Estimated Net Settlement</p>
            <p className="text-3xl font-bold text-primary mt-1">{formatCurrency(result.netSettlement)}</p>
          </div>
          <table className="w-full text-sm">
            <tbody>
              {isRedundancy && <tr className="border-b border-border/50"><td className="py-2">Statutory Redundancy ({result.redWeeks} week{result.redWeeks === 1 ? '' : 's'})</td><td className="text-right tabular-nums">{formatCurrency(result.statutoryRedundancy)}</td></tr>}
              {noticePaid && <tr className="border-b border-border/50"><td className="py-2">Notice Pay ({n} week{n === 1 ? '' : 's'})</td><td className="text-right tabular-nums">{formatCurrency(result.noticePay)}</td></tr>}
              <tr className="border-b border-border/50"><td className="py-2">Holiday Pay ({h} day{h === 1 ? '' : 's'})</td><td className="text-right tabular-nums">{formatCurrency(result.holidayPay)}</td></tr>
              {b > 0 && <tr className="border-b border-border/50"><td className="py-2">Bonus</td><td className="text-right tabular-nums">{formatCurrency(b)}</td></tr>}
              {x > 0 && <tr className="border-b border-border/50"><td className="py-2">Ex-gratia payment{result.penp > 0 ? ` (${formatCurrency(result.penp)} of it taxed as notice pay)` : ''}</td><td className="text-right tabular-nums">{formatCurrency(result.exGratia)}</td></tr>}
              <tr className="border-b border-border font-medium"><td className="py-2">Total Gross</td><td className="text-right tabular-nums">{formatCurrency(result.totalGross)}</td></tr>
              <tr className="border-b border-border/50"><td className="py-2 text-green-600">Tax-free (first £30K)</td><td className="text-right tabular-nums text-green-600">{formatCurrency(result.taxFree)}</td></tr>
              <tr className="border-b border-border/50"><td className="py-2 text-destructive">Income tax on the rest ({region === 'scotland' ? 'Scottish' : 'England, Wales and NI'} rates)</td><td className="text-right tabular-nums text-destructive">-{formatCurrency(result.taxOnSettlement)}</td></tr>
              <tr className="border-b border-border/50"><td className="py-2 text-destructive">NI on notice, holiday and bonus pay (paid with your final monthly pay)</td><td className="text-right tabular-nums text-destructive">-{formatCurrency(result.niOnSettlement)}</td></tr>
              <tr className="font-semibold"><td className="py-2 text-primary">Net Settlement</td><td className="text-right tabular-nums text-primary">{formatCurrency(result.netSettlement)}</td></tr>
            </tbody>
          </table>
          <div className="rounded-xl border border-border p-4 text-sm text-muted-foreground">
            <p>The first £30,000 of statutory redundancy and ex-gratia pay is tax-free; above that your employer, not you, pays Class 1A NI at 15%. Notice pay, holiday pay and bonus are taxed as earnings. If you leave before your notice is up and no notice pay is offered, HMRC taxes the pay for that notice out of the ex-gratia sum (post-employment notice pay). Statutory redundancy is owed only when the job ends by reason of redundancy and you have at least 2 years' service; the ex-gratia sum is whatever your employer offers. A settlement agreement is only binding once you've had independent legal advice, which employers usually pay towards. Tax is estimated on top of a full year's salary; if you leave part-way through the year you may pay less. NI on notice, holiday and bonus pay assumes they are paid with your final monthly salary, using the monthly thresholds of £1,048 and £4,189; a weekly-paid employee would pay a little less.</p>
          </div>
        </div>
      )}
    </div>
  )
}
