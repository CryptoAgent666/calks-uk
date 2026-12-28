import { useState, useMemo } from 'react'
import { formatCurrency } from '@/utils'

type Nation = 'england' | 'scotland' | 'wales'

// Band proportions relative to Band D. England and Wales use ninths of Band D (Local Government
// Finance Act 1992 s5), and Wales has a ninth band, I, at 21/9. Scotland has used
// 240:280:320:360:473:585:705:882 since April 2017 (LGFA 1992 s74(1), as amended).
const BAND_RATIOS: Record<Nation, Record<string, number>> = {
  england: { A: 6, B: 7, C: 8, D: 9, E: 11, F: 13, G: 15, H: 18 },
  wales: { A: 6, B: 7, C: 8, D: 9, E: 11, F: 13, G: 15, H: 18, I: 21 },
  scotland: { A: 240, B: 280, C: 320, D: 360, E: 473, F: 585, G: 705, H: 882 },
}

const NATIONS: { id: Nation; label: string }[] = [
  { id: 'england', label: 'England' },
  { id: 'scotland', label: 'Scotland' },
  { id: 'wales', label: 'Wales' },
]

// Care leaver exemption: a local scheme in England; national in Wales (aged 18 to 24) and Scotland (18 to 25)
const CARE_LEAVER_NOTE: Record<Nation, string> = {
  england: 'Care leaver under 25: full exemption assumed. In England this is a local scheme, so check your council.',
  wales: 'Care leaver aged 18 to 24: exempt in Wales.',
  scotland: 'Care leaver aged 18 to 25: exempt in Scotland.',
}

// Discounts apply in turn, each to what is left of the bill: the disabled band reduction, then the
// single person discount, then Council Tax Reduction at the maximum rate your scheme allows
function calculate(annualCT: number, nation: Nation, band: string, isSingle: boolean, isStudent: boolean, isDisabled: boolean, isOnBenefits: boolean, ctrPct: number, incomeOver: number, isCareLeaver: boolean, allDisregarded: boolean, allSmi: boolean) {
  const reasons: string[] = []
  let bill = annualCT
  let exempt = false

  if (isStudent) { exempt = true; bill = 0; reasons.push('Everyone living there is a full-time student, so the property is exempt') }
  else if (allSmi) { exempt = true; bill = 0; reasons.push('Everyone living there is severely mentally impaired, or a full-time student living with someone who is, so the property is exempt') }
  else if (isCareLeaver) { bill = 0; reasons.push(CARE_LEAVER_NOTE[nation]) }
  else {
    if (isDisabled) {
      // Charged as the band below. Band A has no band below, so its bill is cut by a sixth
      // (to 5/9 of Band D in England and Wales, SI 1992/554 reg 4(3A)(b); one-sixth off in Scotland)
      const ratios = BAND_RATIOS[nation]
      const bands = Object.keys(ratios)
      const i = bands.indexOf(band)
      if (i <= 0) {
        bill = bill * 5 / 6
        reasons.push('Disabled band reduction (Band A bill cut by a sixth)')
      } else {
        bill = bill * ratios[bands[i - 1]] / ratios[band]
        reasons.push(`Disabled band reduction (charged as Band ${bands[i - 1]})`)
      }
    }
    if (allDisregarded) { bill *= 0.5; reasons.push('Every adult is disregarded (50% discount)') }
    else if (isSingle) { bill *= 0.75; reasons.push('Only one adult counts (25% discount)') }
    if (isOnBenefits && ctrPct > 0) {
      // The maximum, less 2 6/7% a day (20p in the £1 a week) of weekly income above the applicable amount:
      // SI 2012/2885 Sch 1 para 3 (pension age, England), WSI 2013/3029 reg 23, SSI 2012/319 reg 14, SSI 2021/249
      const maximum = bill * Math.min(ctrPct, 100) / 100
      const award = Math.max(0, maximum - Math.max(0, incomeOver) * 0.2 * 365 / 7)
      bill -= award
      if (incomeOver > 0) reasons.push(award > 0 ? `Council Tax Reduction of ${formatCurrency(award)} (the full amount less 20p a week for each £1 of weekly income over your limit)` : 'No Council Tax Reduction, because 20p a week for each £1 of weekly income over your limit comes to more than the bill' + (nation === 'scotland' ? '. In Bands E to H you may still get a smaller one: see the note above' : ''))
      else reasons.push(`Council Tax Reduction at ${Math.min(ctrPct, 100)}% (the maximum; income, savings or other adults in the home can lower it)`)
    }
  }

  const finalBill = Math.max(0, bill)
  return { discount: annualCT - finalBill, finalBill, exempt, reason: reasons.join(' + '), monthly: finalBill / 10 } // CT paid over 10 months
}

export default function CouncilTaxReductionCalculator() {
  const [ct, setCt] = useState('2000')
  const [nation, setNation] = useState<Nation>('england')
  const [single, setSingle] = useState(true)
  const [student, setStudent] = useState(false)
  const [disabled, setDisabled] = useState(false)
  const [benefits, setBenefits] = useState(false)
  const [careleaver, setCareleaver] = useState(false)
  const [allDisregarded, setAllDisregarded] = useState(false)
  const [allSmi, setAllSmi] = useState(false)
  const [band, setBand] = useState('D')
  const [ctrPct, setCtrPct] = useState('')
  const [pensionAge, setPensionAge] = useState(false)
  const [incomeOver, setIncomeOver] = useState('')

  const c = parseFloat(ct.replace(/[£,\s]/g, '')) || 0
  // One national scheme, with a 100% maximum, for every age in Scotland and Wales and at pension age in England
  const national = nation !== 'england' || pensionAge
  const overTyped = parseFloat(incomeOver.replace(/[£,\s]/g, ''))
  // A blank box is not a 0: leave the reduction out and ask, instead of showing the best case
  const needsIncome = benefits && national && Number.isNaN(overTyped)
  const pct = national ? (needsIncome ? 0 : 100) : parseFloat(ctrPct) || 0
  const over = national ? overTyped || 0 : 0
  const needsPct = benefits && !national && ctrPct.trim() === ''
  const bestCase = benefits && !national && pct > 0
  const bands = Object.keys(BAND_RATIOS[nation])
  // Band I exists only in Wales; switching nation away from Wales falls back to Band H
  const activeBand = bands.includes(band) ? band : 'H'
  const result = useMemo(() => calculate(c, nation, activeBand, single, student, disabled, benefits, pct, over, careleaver, allDisregarded, allSmi), [c, nation, activeBand, single, student, disabled, benefits, pct, over, careleaver, allDisregarded, allSmi])

  return (
    <div className="space-y-6">
      <div>
        <p className="block text-sm font-medium mb-2">Where is the property?</p>
        <div className="grid grid-cols-3 gap-2" role="group" aria-label="Nation">
          {NATIONS.map(n => (
            <button key={n.id} type="button" onClick={() => { if ((n.id === 'england') !== (nation === 'england')) setIncomeOver(''); setNation(n.id) }} aria-pressed={nation === n.id} className={`px-3 py-2.5 rounded-xl text-sm font-medium border ${nation === n.id ? 'bg-primary text-primary-foreground border-primary' : 'bg-muted border-border hover:bg-accent'}`}>{n.label}</button>
          ))}
        </div>
      </div>
      <div><label className="block text-sm font-medium mb-2">Annual Council Tax Bill</label><div className="relative"><span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">£</span><input type="text" inputMode="numeric" value={ct} onChange={(e) => setCt(e.target.value)} className="w-full rounded-xl border border-input bg-background px-8 py-3 text-lg font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Annual Council Tax Bill" /></div>
        {nation === 'scotland' && <p className="text-xs text-muted-foreground mt-1">Scottish bills add water and sewerage charges. Council Tax Reduction does not cover them, although a CTR award brings a separate reduction of up to 35% on them, so enter the council tax part only.</p>}
      </div>
      <div className="space-y-2">
        <label className="flex items-center gap-3 cursor-pointer"><input type="checkbox" checked={single} onChange={(e) => setSingle(e.target.checked)} className="h-5 w-5 rounded border-border" /><span className="text-sm">You live alone, or every other adult is disregarded, such as a full-time student or someone severely mentally impaired (25% discount)</span></label>
        <label className="flex items-center gap-3 cursor-pointer"><input type="checkbox" checked={student} onChange={(e) => setStudent(e.target.checked)} className="h-5 w-5 rounded border-border" /><span className="text-sm">All occupants full-time students (exempt)</span></label>
        <label className="flex items-center gap-3 cursor-pointer"><input type="checkbox" checked={allSmi} onChange={(e) => setAllSmi(e.target.checked)} className="h-5 w-5 rounded border-border" /><span className="text-sm">Everyone who lives there is severely mentally impaired{nation === 'wales' ? ' (significant cognitive impairment)' : ''}, or a mix of them and full-time students (exempt)</span></label>
        <label className="flex items-center gap-3 cursor-pointer"><input type="checkbox" checked={allDisregarded} onChange={(e) => setAllDisregarded(e.target.checked)} className="h-5 w-5 rounded border-border" /><span className="text-sm">Every adult is disregarded for some other reason (50% discount)</span></label>
        <label className="flex items-center gap-3 cursor-pointer"><input type="checkbox" checked={disabled} onChange={(e) => setDisabled(e.target.checked)} className="h-5 w-5 rounded border-border" /><span className="text-sm">Disabled resident, and the home has an extra bathroom, kitchen or other room, or extra wheelchair space, that they need (band reduction)</span></label>
        {disabled && <div className="pl-8"><label className="block text-sm font-medium mb-2">Council Tax Band</label><select value={activeBand} onChange={(e) => setBand(e.target.value)} className="w-32 rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring" aria-label="Council Tax Band">{bands.map(b => <option key={b} value={b}>Band {b}</option>)}</select></div>}
        <label className="flex items-center gap-3 cursor-pointer"><input type="checkbox" checked={benefits} onChange={(e) => setBenefits(e.target.checked)} className="h-5 w-5 rounded border-border" /><span className="text-sm">On a low income or benefits (Council Tax Reduction)</span></label>
        {benefits && <div className="pl-8 space-y-3">
          {nation === 'england' && <div className="grid grid-cols-2 gap-2" role="group" aria-label="Age group for Council Tax Reduction">
            <button type="button" onClick={() => setPensionAge(false)} aria-pressed={!pensionAge} className={`px-3 py-2.5 rounded-xl text-sm font-medium border ${!pensionAge ? 'bg-primary text-primary-foreground border-primary' : 'bg-muted border-border hover:bg-accent'}`}>Working age</button>
            <button type="button" onClick={() => setPensionAge(true)} aria-pressed={pensionAge} className={`px-3 py-2.5 rounded-xl text-sm font-medium border ${pensionAge ? 'bg-primary text-primary-foreground border-primary' : 'bg-muted border-border hover:bg-accent'}`}>State Pension age</button>
          </div>}
          {national ? (
            <div><label className="block text-sm font-medium mb-2">Weekly income over your limit (£)</label><input type="text" inputMode="decimal" value={incomeOver} onChange={(e) => setIncomeOver(e.target.value)} className="w-32 rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring" aria-label="Weekly income over your limit" />
              <p className="text-xs text-muted-foreground mt-1">{nation === 'england'
                ? 'The limit for 2026/27 is £238 a week if you are single and £363.25 for a couple, or £256 and £383.35 if you or your partner reached State Pension age before 1 April 2021.'
                : 'The limit at State Pension age for 2026/27 is £256 a week if you are single and £383.35 for a couple. Working-age limits are lower: ask your council for yours.'} It is higher for carers, severe disability and children. You lose 20p a week of the reduction for each £1 over it. Enter 0 if your income is below it or you get Guarantee Credit. Otherwise savings over £16,000 normally rule you out.{nation === 'scotland' && ' In Bands E to H you can still get a smaller reduction with income of up to £321 a week if you are single without children, or £479 for anyone else, and part of it a little above that. It is not in this figure, so ask your council.'}</p></div>
          ) : (
            <div><label className="block text-sm font-medium mb-2">Maximum reduction in your area (%)</label><input type="number" min="0" max="100" value={ctrPct} onChange={(e) => setCtrPct(e.target.value)} className="w-32 rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring" aria-label="Maximum reduction in your area (%)" /><p className="text-xs text-muted-foreground mt-1">Each council in England sets its own for working-age claims, and many ask everyone to pay a share. Look for Council Tax Reduction or Support on your council's website.</p></div>
          )}
        </div>}
        <label className="flex items-center gap-3 cursor-pointer"><input type="checkbox" checked={careleaver} onChange={(e) => setCareleaver(e.target.checked)} className="h-5 w-5 rounded border-border" /><span className="text-sm">Care leaver under {nation === 'scotland' ? 26 : 25}, and every other adult in the home is a care leaver or otherwise disregarded</span></label>
      </div>

      <div className="space-y-4 animate-fade-in-up">
        <div className={`rounded-2xl p-6 text-center ${result.discount > 0 || result.exempt ? 'bg-green-100 dark:bg-green-950' : 'bg-muted/50'}`}>
          {result.exempt ? (
            <p className="text-lg font-bold text-green-700 dark:text-green-400">Exempt from Council Tax!</p>
          ) : result.discount > 0 ? (
            <><p className="text-sm text-muted-foreground">{!careleaver && bestCase ? 'The least you would pay' : 'You Pay'}</p><p className="text-3xl font-bold text-green-700 dark:text-green-400 mt-1">{formatCurrency(result.finalBill)}<wbr />/year</p><p className="text-sm text-muted-foreground mt-1">Saving {formatCurrency(result.discount)} a year &middot; you pay {formatCurrency(result.monthly)} a month over 10 months (you can ask your council for 12)</p></>
          ) : (
            <><p className="text-sm text-muted-foreground">No discounts apply</p><p className="text-2xl font-bold mt-1">{formatCurrency(c)}<wbr />/year</p></>
          )}
        </div>
        {result.reason && <div className="rounded-xl border border-border p-4 text-sm text-muted-foreground"><p>{result.reason}</p></div>}
        {(needsPct || needsIncome) && !careleaver && !result.exempt && <div className="rounded-xl border border-orange-300 bg-orange-50 dark:bg-orange-950/40 dark:border-orange-900 p-4 text-sm text-orange-800 dark:text-orange-300" role="alert">Council Tax Reduction is not in this figure yet. {needsPct ? 'Enter the maximum your council gives, or choose State Pension age.' : 'Enter how far your weekly income is over your limit, or 0 if it is below it.'}</div>}
      </div>
    </div>
  )
}
