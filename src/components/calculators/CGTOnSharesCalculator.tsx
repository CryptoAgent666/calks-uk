import { useState, useMemo } from 'react'
import { formatCurrency, formatPercent, ukPersonalAllowance, UK_BASIC_BAND } from '@/utils'

const CGT_ALLOWANCE = 3_000
const REPORTING_PROCEEDS = 50_000 // report in SA if total proceeds exceed this, even within the allowance

// Taxable gains for the whole year, in HMRC's order: this year's losses come off in full, losses
// brought forward only bring the total down to the exempt amount, then the exempt amount comes off.
function yearGains(gains: number, lossesThisYear: number, lossesBroughtForward: number, remainingBasic: number) {
  const net = Math.max(0, gains - lossesThisYear)
  const afterOldLosses = net - Math.min(lossesBroughtForward, Math.max(0, net - CGT_ALLOWANCE))
  const taxable = Math.max(0, afterOldLosses - CGT_ALLOWANCE)
  const atBasic = Math.min(taxable, remainingBasic)
  return { taxable, atBasic, atHigher: taxable - atBasic }
}

function calculate(purchasePrice: number, salePrice: number, fees: number, otherIncome: number, otherGains: number, lossesThisYear: number, lossesBroughtForward: number) {
  const gain = salePrice - purchasePrice - fees
  if (gain <= 0) return { gain, taxableGain: 0, cgt: 0, effectiveRate: 0, hasGain: false, taxFree: 0, gainAtBasic: 0, gainAtHigher: 0 }

  // Gains use whatever is left of the £37,700 basic-rate band after TAXABLE
  // income. Unused personal allowance cannot be set against gains, so income
  // below £12,570 does not widen the 18% band beyond £37,700. Scottish
  // taxpayers use these UK bands for CGT too.
  const taxableIncome = Math.max(0, otherIncome - ukPersonalAllowance(otherIncome))
  const remainingBasic = Math.max(0, UK_BASIC_BAND - taxableIncome)
  // This sale's share is the year's figures with it less the year's figures without it, so
  // earlier gains use up the exempt amount and the 18% band first.
  const before = yearGains(otherGains, lossesThisYear, lossesBroughtForward, remainingBasic)
  const after = yearGains(otherGains + gain, lossesThisYear, lossesBroughtForward, remainingBasic)
  const taxableGain = after.taxable - before.taxable
  const taxFree = gain - taxableGain
  const gainAtBasic = after.atBasic - before.atBasic
  const gainAtHigher = after.atHigher - before.atHigher

  const cgt = gainAtBasic * 0.18 + gainAtHigher * 0.24 // 18%/24% from 30 Oct 2024
  const effectiveRate = (cgt / gain) * 100

  return { gain, taxableGain, cgt, effectiveRate, hasGain: true, taxFree, gainAtBasic, gainAtHigher }
}

const parseAmount = (v: string) => Math.max(0, parseFloat(v.replace(/[,£\s]/g, '')) || 0)

export default function CGTOnSharesCalculator() {
  const [purchase, setPurchase] = useState('10000')
  const [sale, setSale] = useState('30100')
  const [fees, setFees] = useState('100')
  const [income, setIncome] = useState('40000')
  const [otherGains, setOtherGains] = useState('0')
  const [lossesNow, setLossesNow] = useState('0')
  const [lossesOld, setLossesOld] = useState('0')

  const p = parseAmount(purchase)
  const s = parseAmount(sale)
  const f = parseAmount(fees)
  const i = parseAmount(income)
  const og = parseAmount(otherGains)
  const ln = parseAmount(lossesNow)
  const lo = parseAmount(lossesOld)
  const result = useMemo(() => calculate(p, s, f, i, og, ln, lo), [p, s, f, i, og, ln, lo])

  // A purchase price of £0 is valid (bonus shares), so show results once
  // the field has been filled in rather than only when it is above zero.
  const ready = purchase.trim() !== '' && s > 0
  // An empty income box must not fall through to the 18% rate
  const askIncome = ready && income.trim() === '' && result.taxableGain > 0

  const inputClass = 'w-full rounded-xl border border-input bg-background px-8 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring'

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
        <div><label className="block text-sm font-medium mb-2">Cost of the shares sold (average pool cost)</label><div className="relative"><span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">£</span><input type="text" inputMode="numeric" value={purchase} onChange={(e) => setPurchase(e.target.value)} placeholder="10,000" className={inputClass} aria-label="Cost of the shares sold (average pool cost)" /></div></div>
        <div><label className="block text-sm font-medium mb-2">Total sale proceeds</label><div className="relative"><span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">£</span><input type="text" inputMode="numeric" value={sale} onChange={(e) => setSale(e.target.value)} placeholder="15,000" className={inputClass} aria-label="Total sale proceeds" /></div></div>
        <div><label className="block text-sm font-medium mb-2">Dealing Costs</label><div className="relative"><span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">£</span><input type="text" inputMode="numeric" value={fees} onChange={(e) => setFees(e.target.value)} className={inputClass} aria-label="Dealing Costs" /></div></div>
        <div><label className="block text-sm font-medium mb-2">Taxable income before personal allowance</label><div className="relative"><span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">£</span><input type="text" inputMode="numeric" value={income} onChange={(e) => setIncome(e.target.value)} className={inputClass} aria-label="Taxable income before personal allowance" /></div></div>
        <div><label className="block text-sm font-medium mb-2">Other gains this tax year</label><div className="relative"><span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">£</span><input type="text" inputMode="numeric" value={otherGains} onChange={(e) => setOtherGains(e.target.value)} className={inputClass} aria-label="Other gains this tax year" /></div><p className="text-xs text-muted-foreground mt-1">Before the £3,000 annual exempt amount</p></div>
        <div><label className="block text-sm font-medium mb-2">Losses made this tax year</label><div className="relative"><span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">£</span><input type="text" inputMode="numeric" value={lossesNow} onChange={(e) => setLossesNow(e.target.value)} className={inputClass} aria-label="Losses made this tax year" /></div></div>
        <div><label className="block text-sm font-medium mb-2">Losses brought forward</label><div className="relative"><span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">£</span><input type="text" inputMode="numeric" value={lossesOld} onChange={(e) => setLossesOld(e.target.value)} className={inputClass} aria-label="Losses brought forward" /></div><p className="text-xs text-muted-foreground mt-1">Already reported to HMRC</p></div>
      </div>
      <p className="text-xs text-muted-foreground">Cost to enter: the average cost of your pool for the number you sold. For any of them you bought on the day of the sale or in the 30 days after it, use the price of those shares instead. For shares you inherited, use their value at the date of death. For a gift, use the market value on the day you got it or, if it came from your husband, wife or civil partner, what they paid. Shares from a work scheme have their own rules (HMRC helpsheet HS287).</p>

      {askIncome && <p className="rounded-xl border border-border p-4 text-sm text-muted-foreground">Enter your taxable income for the year (0 if you had none). It decides how much of the gain is taxed at 18% and how much at 24%.</p>}
      {ready && !askIncome && (
        <div className="space-y-4 animate-fade-in-up">
          {result.hasGain ? (
            <>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="rounded-xl bg-muted/50 p-4 text-center"><p className="text-xs text-muted-foreground">Gain</p><p className="text-lg font-bold">{formatCurrency(result.gain)}</p></div>
                <div className="rounded-xl bg-green-100 dark:bg-green-950 p-4 text-center"><p className="text-xs text-muted-foreground">Exempt or covered by losses</p><p className="text-lg font-bold text-green-700 dark:text-green-400">{formatCurrency(result.taxFree)}</p></div>
                <div className="rounded-xl bg-destructive/10 p-4 text-center"><p className="text-xs text-muted-foreground">CGT on This Sale</p><p className="text-lg font-bold text-destructive">{formatCurrency(result.cgt)}</p></div>
                <div className="rounded-xl bg-muted/50 p-4 text-center"><p className="text-xs text-muted-foreground">Effective Rate</p><p className="text-lg font-bold">{formatPercent(result.effectiveRate)}</p></div>
              </div>
              <div className="rounded-xl border border-border p-4 text-sm text-muted-foreground space-y-1">
                {result.gainAtBasic > 0 && <p>At 18% (within the basic-rate band): {formatCurrency(result.gainAtBasic)} = {formatCurrency(result.gainAtBasic * 0.18)}</p>}
                {result.gainAtHigher > 0 && <p>At 24% (above the basic-rate band): {formatCurrency(result.gainAtHigher)} = {formatCurrency(result.gainAtHigher * 0.24)}</p>}
                {result.taxableGain === 0 && <p>The whole gain is covered by the annual exempt amount or your losses.</p>}
                <p className="mt-1">Scottish taxpayers use these UK bands for CGT. Gift Aid donations and relief-at-source pension contributions widen the 18% band by their gross amount. Gains on shares held in an ISA are free of CGT, and a Bed and ISA moves holdings in within the £20,000 yearly ISA allowance.</p>
              </div>
            </>
          ) : (
            <div className="rounded-2xl bg-green-100 dark:bg-green-950 p-6 text-center"><p className="text-lg font-bold text-green-700 dark:text-green-400">No gain on this sale, so no CGT on it</p><p className="text-sm text-muted-foreground mt-1">{result.gain < 0 ? `Loss of ${formatCurrency(Math.abs(result.gain))}. It is set against other gains in the same tax year first; any unused part carries forward only if you claim it within 4 years of the end of the tax year.` : 'No profit on this sale'}</p></div>
          )}
          {result.hasGain && result.cgt > 0 && (
            <div className="rounded-xl border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950 p-4 text-sm">
              <p>The tax is due by 31 January after the end of the tax year in which you sold. Report the gain on your Self Assessment return or, if you do not file one, through HMRC&apos;s real-time Capital Gains Tax service by 31 December after the end of the tax year.</p>
            </div>
          )}
          {result.hasGain && (ln > 0 || lo > 0) && og + result.gain > CGT_ALLOWANCE && (
            <div className="rounded-xl border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950 p-4 text-sm">
              <p>This result uses your losses. A loss counts only once you have claimed it: put it on your tax return or, if you do not file one, write to HMRC, within 4 years of the end of the tax year you made it in. If you are registered for Self Assessment, you must also report your gains when they come to more than £3,000 before losses, even if the losses leave no tax to pay.</p>
            </div>
          )}
          {s > REPORTING_PROCEEDS && (
            <div className="rounded-xl border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950 p-4 text-sm">
              <p>Proceeds over £50,000: if you are registered for Self Assessment you must report the disposal on your tax return even if the gain is within the allowance (the limit applies to your total proceeds for the year).</p>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
