import { useState, useMemo } from 'react'
import { formatCurrency, typedNumber } from '@/utils'

// Each phase is decided by one tax year's return: gross self-employment turnover plus gross
// property income (your share of joint lets), before expenses. A later year's income does not
// bring an earlier phase back, so 2025/26 is tested against £30,000, never £50,000.
const PHASES = [
  { year: '2024/25', threshold: 50_000, startYear: 2026 },
  { year: '2025/26', threshold: 30_000, startYear: 2027 },
  { year: '2026/27', threshold: 20_000, startYear: 2028 },
]

// Months is 12 for a full year, fewer where the income started part-way through
type YearIncome = { selfEmployment: number; rent: number; selfEmploymentMonths: number; rentMonths: number }

// Groups HMRC treats as exempt ("Find out if you can get an exemption", 10 December 2026).
// to2027: exempt for 2026/27, then tested on 2025/26 income. open: exempt, no start date set.
type Kind = 'none' | 'to2027' | 'open' | 'stopped'
const ON_RETURN = 'The exemption is automatic if this was on your 2024/25 return. If you first expect it on your 2025/26 or 2026/27 return, you have to apply.'
const SITUATIONS: { id: string; kind: Kind; label: string; note: string }[] = [
  { id: 'none', kind: 'none', label: 'None of these', note: '' },
  { id: 'averaging', kind: 'to2027', label: 'Averaging relief (farmers, authors)', note: `You are exempt for 2026/27, and your 2025/26 income decides whether you start on 6 April 2027. ${ON_RETURN}` },
  { id: 'trust', kind: 'to2027', label: 'Trust or estate income (SA107)', note: `You are exempt for 2026/27, and your 2025/26 income decides whether you start on 6 April 2027. ${ON_RETURN}` },
  { id: 'residence', kind: 'to2027', label: 'Residence pages (SA109)', note: `You are exempt for 2026/27, and your 2025/26 income decides whether you start on 6 April 2027. ${ON_RETURN} If you become non-resident in 2026/27, or reasonably expect to be in 2027/28, you stay exempt until your residence status is confirmed (Budget 2026). Non-UK resident foreign entertainers and sportspeople are exempt until further notice, whatever start date is shown below.` },
  { id: 'carer', kind: 'open', label: 'Foster or kinship carer', note: `Budget 2026 made people eligible for qualifying care relief exempt until further notice. ${ON_RETURN}` },
  { id: 'minister', kind: 'open', label: 'Minister of religion (SA102M)', note: `HMRC has not set a start date for you. ${ON_RETURN}` },
  { id: 'lloyds', kind: 'open', label: "Lloyd's member (SA103L)", note: `HMRC has not set a start date for you. ${ON_RETURN}` },
  { id: 'allowance', kind: 'open', label: "Blind or Married Couple's Allowance", note: `HMRC has not set a start date for people who receive or transfer Blind Person's Allowance or Married Couple's Allowance (for those born before 6 April 1935). ${ON_RETURN}` },
  { id: 'nino', kind: 'open', label: 'No National Insurance number', note: 'You are exempt if you do not have a National Insurance number before the tax year starts, and you cannot sign up without one.' },
  { id: 'stopped', kind: 'stopped', label: 'All this income has stopped', note: 'If it all stopped before 6 April 2026, tell HMRC, because otherwise it will sign you up on the information it has. You still file your 2025/26 return by 31 January 2027. If you were due to start in April 2026 and it stopped after that, send an update up to the date it stopped and file your 2026/27 return through software. If only one source has stopped, its income still counts.' },
]
const HELD: Record<Kind, { title: string; text: string }> = {
  none: { title: '', text: '' },
  to2027: { title: 'Exempt for 2026/27', text: 'Your 2024/25 income is over £50,000, but neither later year is over its threshold on these figures' },
  open: { title: 'Exempt for now', text: 'These figures are over a threshold, but people in this group do not have to start yet' },
  stopped: { title: 'You may not need MTD any more', text: 'MTD ends once all your self-employment and property income has stopped, but HMRC has to be told' },
}

function calculate(years: YearIncome[], kind: Kind = 'none') {
  const rows = PHASES.map((phase, i) => {
    // Income for part of a year is scaled up to 12 months (SI 2026/336 reg 26(d))
    const total = years[i].selfEmployment * 12 / years[i].selfEmploymentMonths + years[i].rent * 12 / years[i].rentMonths
    return { ...phase, total, over: total > phase.threshold, selfEmployment: years[i].selfEmployment, rent: years[i].rent }
  })
  const exempt = kind !== 'none' && rows.some((r) => r.over)
  const phase = kind === 'open' || kind === 'stopped' ? null : rows.find((r) => r.over && !(kind === 'to2027' && r.startYear === 2026)) ?? null
  // Updates go in for each business, so a trade and a property business mean 8 a year
  const businesses = phase ? (phase.selfEmployment > 0 ? 1 : 0) + (phase.rent > 0 ? 1 : 0) : 0
  return { rows, phase, exempt, businesses, updatesPerYear: businesses * 4 }
}

// "50k" and "1.2m" are read as people mean them: 50 would flip the verdict to "not required"
const money = (value: string) => Math.max(0, typedNumber(value))

const MONTHS = ['12', '11', '10', '9', '8', '7', '6', '5', '4', '3', '2', '1']

export default function MakingTaxDigitalCalculator() {
  const [income, setIncome] = useState(PHASES.map(() => ({ selfEmployment: '55000', rent: '0', selfEmploymentMonths: '12', rentMonths: '12' })))
  const [sameEveryYear, setSameEveryYear] = useState(false)
  const [partYear, setPartYear] = useState(false)

  const updateIncome = (i: number, field: 'selfEmployment' | 'rent' | 'selfEmploymentMonths' | 'rentMonths', value: string) => setIncome(income.map((row, idx) => idx === i ? { ...row, [field]: value } : row))

  const [situationId, setSituationId] = useState('none')
  const situation = SITUATIONS.find((s) => s.id === situationId) ?? SITUATIONS[0]

  const years = PHASES.map((_, i) => {
    const row = income[sameEveryYear ? 0 : i]
    const scaled = partYear && !sameEveryYear
    return { selfEmployment: money(row.selfEmployment), rent: money(row.rent), selfEmploymentMonths: scaled ? Number(row.selfEmploymentMonths) : 12, rentMonths: scaled ? Number(row.rentMonths) : 12 }
  })
  const key = years.map((y) => Object.values(y).join('|')).join(',')
  const result = useMemo(() => calculate(years, situation.kind), [key, situation.kind])
  const { phase } = result
  // A blank box is not a 0: ask when a blank year could bring the start date forward
  const isBlank = (i: number) => { const row = income[sameEveryYear ? 0 : i]; return row.selfEmployment.trim() === '' || row.rent.trim() === '' }
  // Averaging relief, trusts and the residence pages skip 2024/25, but the two later years still decide
  const held = result.exempt && situation.kind !== 'to2027'
  const first = situation.kind === 'to2027' && (phase || result.exempt) ? 1 : 0
  const needsIncome = !held && result.rows.some((r, i) => i >= first && (!phase || r.startYear < phase.startYear) && isBlank(i))

  return (
    <div className="space-y-6">
      <div className="space-y-4">
        {PHASES.slice(0, sameEveryYear ? 1 : 3).map((p, i) => (
          <div key={p.year}>
            <p className="text-sm font-semibold mb-2">{sameEveryYear ? 'All three tax years' : `Tax year ${p.year}`}</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div><label className="block text-sm font-medium mb-2">Self-employment turnover, before expenses</label><div className="relative"><span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">£</span><input type="text" inputMode="numeric" value={income[i].selfEmployment} onChange={(e) => updateIncome(i, 'selfEmployment', e.target.value)} className="w-full rounded-xl border border-input bg-background px-8 py-3 text-lg font-medium focus:outline-none focus:ring-2 focus:ring-ring" aria-label={`Self-employment turnover ${sameEveryYear ? 'all years' : p.year}`} /></div></div>
              <div><label className="block text-sm font-medium mb-2">Gross rent, your share, before expenses</label><div className="relative"><span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">£</span><input type="text" inputMode="numeric" value={income[i].rent} onChange={(e) => updateIncome(i, 'rent', e.target.value)} className="w-full rounded-xl border border-input bg-background px-8 py-3 text-lg font-medium focus:outline-none focus:ring-2 focus:ring-ring" aria-label={`Gross rent ${sameEveryYear ? 'all years' : p.year}`} /></div></div>
            </div>
            {partYear && !sameEveryYear && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mt-3">
                {(['selfEmploymentMonths', 'rentMonths'] as const).map((field) => {
                  const label = `Months of ${field === 'rentMonths' ? 'letting' : 'self-employment'} in ${p.year}`
                  return <div key={field}><label className="block text-sm font-medium mb-2">{label}</label><select value={income[i][field]} onChange={(e) => updateIncome(i, field, e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring" aria-label={label}>{MONTHS.map((n) => <option key={n} value={n}>{n === '12' ? '12 (full year)' : n}</option>)}</select></div>
                })}
              </div>
            )}
          </div>
        ))}
        <label className="flex items-center gap-3 cursor-pointer"><input type="checkbox" checked={sameEveryYear} onChange={(e) => setSameEveryYear(e.target.checked)} className="h-5 w-5 rounded border-border" /><span className="text-sm">Shortcut: use the same figures for all three tax years</span></label>
        {!sameEveryYear && <label className="flex items-center gap-3 cursor-pointer"><input type="checkbox" checked={partYear} onChange={(e) => setPartYear(e.target.checked)} className="h-5 w-5 rounded border-border" /><span className="text-sm">I started trading or letting part-way through one of these years</span></label>}
        {partYear && !sameEveryYear && <p className="text-sm text-muted-foreground">Enter the income you actually received and pick the months it covers. It is scaled up to 12 months, so £20,000 from 6 months counts as £40,000. HMRC does this for sole traders where it has the information; landlords have to do it themselves.</p>}
        {sameEveryYear && <p className="text-sm text-muted-foreground">This assumes your income has not changed. Each phase depends on one tax year's return, so enter the years separately if it has.</p>}
        <p className="text-sm text-muted-foreground">Count sole trader and property income only. Your share of a partnership's profit, employment pay, pensions and dividends do not count. For 2026/27, which has not ended yet, use your best estimate.</p>
        <div>
          <label htmlFor="mtd-situation" className="block text-sm font-medium mb-2">Does one of these apply to you?</label>
          <select id="mtd-situation" value={situationId} onChange={(e) => setSituationId(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring">{SITUATIONS.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}</select>
          {situation.note && <p className="text-sm text-muted-foreground mt-2">{situation.note}</p>}
        </div>
      </div>

      <div className="space-y-4 animate-fade-in-up">
        {needsIncome && <p className="text-sm text-muted-foreground" role="status">Enter the self-employment turnover and the rent for every year to see if MTD applies to you. Type 0 if you had none.</p>}
        {!needsIncome && <div className={`rounded-2xl p-6 text-center ${phase ? (phase.startYear === 2026 ? 'bg-orange-100 dark:bg-orange-950' : 'bg-yellow-100 dark:bg-yellow-950') : 'bg-green-100 dark:bg-green-950'}`}>
          {phase ? (
            <><p className={`text-lg font-bold ${phase.startYear === 2026 ? 'text-orange-700 dark:text-orange-400' : 'text-yellow-700 dark:text-yellow-400'}`}>MTD for Income Tax applies from 6 April {phase.startYear}</p><p className="text-sm text-muted-foreground mt-1">{phase.year} qualifying income of {formatCurrency(phase.total)} is over the £{phase.threshold.toLocaleString('en-GB')} threshold for that year</p></>
          ) : (
            <><p className="text-lg font-bold text-green-700 dark:text-green-400">{result.exempt ? HELD[situation.kind].title : 'Not required on these figures'}</p><p className="text-sm text-muted-foreground mt-1">{result.exempt ? HELD[situation.kind].text : 'None of the three tax years is over its threshold, and no start date has been set for qualifying income of £20,000 or less'}</p></>
          )}
        </div>}

        <table className="w-full text-sm">
          <thead><tr className="border-b border-border"><th className="text-left py-2 font-medium text-muted-foreground">Tax year's return</th><th className="text-right py-2 font-medium text-muted-foreground">Qualifying income</th><th className="text-right py-2 font-medium text-muted-foreground">Must be over</th><th className="text-right py-2 font-medium text-muted-foreground">Start date if so</th></tr></thead>
          <tbody>{result.rows.map((r, i) => (
            <tr key={r.year} className="border-b border-border/50"><td className="py-1.5">{r.year}</td><td className={`text-right tabular-nums ${r.over ? 'font-medium' : ''}`}>{isBlank(i) && r.total === 0 ? 'Not entered' : formatCurrency(r.total)}</td><td className="text-right tabular-nums">£{r.threshold.toLocaleString('en-GB')}</td><td className="text-right">6 April {r.startYear}</td></tr>
          ))}</tbody>
        </table>
        <p className="text-sm text-muted-foreground">Only that tax year's return decides each phase. HMRC checks the return and writes to you, but it is still your responsibility to check if no letter comes. You also need to be registered for Self Assessment and to have submitted a return in the last 2 years.</p>

        {phase && !needsIncome && (
          <div className="rounded-xl border border-border p-4 text-sm text-muted-foreground space-y-2">
            <p className="font-medium text-foreground">What MTD means for you:</p>
            <p>• Keep digital records of your self-employment and property income and expenses in compatible software: the amount, date and category of each. HMRC's software finder lists recognised products, and some free products are available with limits</p>
            <p>• Send {result.updatesPerYear} quarterly updates a year: 4 for each business, and these figures show {result.businesses === 1 ? '1 business' : '2 businesses'}. A second trade, or a foreign property business, adds 4 more. Each update gives totals by category for the tax year so far</p>
            {phase.startYear === 2026 && <p>• If you have not signed up, do it now. HMRC has been signing people up in stages since September 2026 and contacts them afterwards. Either way, create digital records back to 6 April 2026 and send any overdue update as soon as you can</p>}
            {phase.startYear === 2027 && <p>• Sign up before 6 April 2027</p>}
            <p>• First-year updates are due by 7 August and 7 November {phase.startYear}, then 7 February and 7 May {phase.startYear + 1}. Your first tax return through software is due by 31 January {phase.startYear + 2}</p>
            <p>• You still submit one tax return a year and pay by 31 January. The return for the tax year before you start is filed the usual way</p>
            {phase.startYear === 2026 && <p>• HMRC will not apply penalty points for late quarterly updates in 2026/27, but the updates must still be sent before you can submit your tax return, and points still apply to a late return</p>}
            {phase.startYear === 2027 && <p>• April 2027 joiners get no penalty points for late submission of their first four quarterly updates in 2027/28 (announced at Budget 2026), but the updates must still be sent before the tax return can be filed</p>}
            {phase.startYear === 2028 && <p>• A late quarterly update earns a penalty point and 4 points bring a £200 penalty. The Budget 2026 easement covers April 2027 joiners only</p>}
            <p>• If age, a health condition, a disability, your location or your religion means you cannot use software, you can apply to HMRC by phone or letter for a digital exclusion exemption. Cost, or not being used to software, is not accepted as the only reason</p>
          </div>
        )}
      </div>
    </div>
  )
}
