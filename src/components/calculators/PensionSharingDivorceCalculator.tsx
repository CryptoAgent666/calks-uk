import { useState, useMemo } from 'react'
import { formatCurrency } from '@/utils'

type Region = 'ew' | 'scotland' | 'ni'

// builtUp1 and builtUp2: the part of each CETV that is divided (1 = all of it). Scotland divides only the part built up
// in the marriage before the relevant date: A x B / C, Divorce etc. (Pensions) (Scotland) Regulations 2000, reg 4.
function calculate(pension1: number, pension2: number, sharingPct: number, builtUp1 = 1, builtUp2 = 1) {
  const totalPension = pension1 + pension2
  const shared1 = pension1 * builtUp1
  const shared2 = pension2 * builtUp2
  const totalShared = shared1 + shared2
  const target1 = totalShared * (sharingPct / 100)

  // What has to move to reach the chosen split, and that amount as a percentage of the
  // payer's own CETV, which is the figure a pension sharing order names
  const person1Pays = shared1 > target1
  const transferNeeded = Math.abs(shared1 - target1)
  const person1Share = pension1 - (shared1 - target1)
  const person2Share = totalPension - person1Share
  const payerPension = person1Pays ? pension1 : pension2
  const orderPct = payerPension > 0 ? (transferNeeded / payerPension) * 100 : 0

  return { totalPension, totalShared, person1Share, person2Share, person1Pays, transferNeeded, payerPension, orderPct }
}

const money = (v: string) => Math.max(0, parseFloat(v.replace(/[£,\s]/g, '')) || 0)
// Percentage box as a fraction from 0 to 1; blank means the whole pension was built up in the marriage
const fraction = (v: string) => {
  const n = parseFloat(v.replace(/[%,\s]/g, ''))
  return Number.isNaN(n) ? 1 : Math.min(Math.max(n, 0), 100) / 100
}

export default function PensionSharingDivorceCalculator() {
  const [p1, setP1] = useState('200000')
  const [p2, setP2] = useState('50000')
  const [share, setShare] = useState('50')
  const [region, setRegion] = useState<Region>('ew')
  const [built1, setBuilt1] = useState('100')
  const [built2, setBuilt2] = useState('100')
  const scotland = region === 'scotland'

  const parsedShare = parseFloat(share)
  const sharePct = Number.isNaN(parsedShare) ? 50 : parsedShare // 0% (all to Person 2) is a real choice
  const result = useMemo(() => calculate(money(p1), money(p2), sharePct, scotland ? fraction(built1) : 1, scotland ? fraction(built2) : 1), [p1, p2, sharePct, scotland, built1, built2])

  // An empty box is not £0 (a typed 0 is)
  const missing = [p1, p2].some((v) => !/\d/.test(v))

  return (
    <div className="space-y-6">
      <div>
        <label htmlFor="psd-region" className="block text-sm font-medium mb-2">Where is the divorce?</label>
        <select id="psd-region" value={region} onChange={(e) => setRegion(e.target.value as Region)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring">
          <option value="ew">England and Wales</option>
          <option value="scotland">Scotland</option>
          <option value="ni">Northern Ireland</option>
        </select>
      </div>
      <div className="grid grid-cols-2 gap-4">
        <div><label className="block text-sm font-medium mb-2">Person 1 Pension (CETV)</label><div className="relative"><span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">£</span><input type="text" inputMode="numeric" value={p1} onChange={(e) => setP1(e.target.value)} className="w-full rounded-xl border border-input bg-background px-8 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Person 1 Pension (CETV)" /></div></div>
        <div><label className="block text-sm font-medium mb-2">Person 2 Pension (CETV)</label><div className="relative"><span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">£</span><input type="text" inputMode="numeric" value={p2} onChange={(e) => setP2(e.target.value)} className="w-full rounded-xl border border-input bg-background px-8 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Person 2 Pension (CETV)" /></div></div>
      </div>
      {scotland && (
        <div>
          <div className="grid grid-cols-2 gap-4">
            <div><label htmlFor="psd-built1" className="block text-sm font-medium mb-2">Person 1: % built up in the marriage</label><input id="psd-built1" type="text" inputMode="decimal" value={built1} onChange={(e) => setBuilt1(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring" /></div>
            <div><label htmlFor="psd-built2" className="block text-sm font-medium mb-2">Person 2: % built up in the marriage</label><input id="psd-built2" type="text" inputMode="decimal" value={built2} onChange={(e) => setBuilt2(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring" /></div>
          </div>
          <p className="text-xs text-muted-foreground mt-2">Divide the years of scheme membership during the marriage and before the relevant date by all the years of membership before that date. For example, 12 of 20 years is 60%. The relevant date is the earlier of separation or service of the divorce summons, and the CETV should be valued at that date.{[built1, built2].some((v) => !/\d/.test(v)) && ' An empty percentage counts as 100%.'}</p>
        </div>
      )}
      <div><label className="block text-sm font-medium mb-2">Sharing Split: Person 1 gets {share}% of {scotland ? 'the pension value built up in the marriage' : 'the combined pensions'}</label><input type="range" aria-label="Share of the pensions that Person 1 gets (%)" min="0" max="100" value={share} onChange={(e) => setShare(e.target.value)} className="w-full" /><div className="flex justify-between text-xs text-muted-foreground"><span>0% (all to P2)</span><span className="font-bold">{share}% / {100 - parseInt(share)}%</span><span>100% (all to P1)</span></div></div>

      {missing ? <p className="rounded-xl border border-border p-4 text-sm text-muted-foreground" role="status">Enter the transfer value (CETV) of each pension to see the split. Type 0 if one of you has no pension.</p> : (
      <div className="space-y-4 animate-fade-in-up">
        <div className="grid grid-cols-2 gap-4">
          <div className="rounded-xl bg-primary/10 p-5 text-center"><p className="text-sm font-medium">Person 1</p><p className="text-2xl font-bold text-primary mt-1">{formatCurrency(result.person1Share)}</p><p className="text-xs text-muted-foreground">pension pot at these CETVs</p></div>
          <div className="rounded-xl bg-muted/50 p-5 text-center"><p className="text-sm font-medium">Person 2</p><p className="text-2xl font-bold mt-1">{formatCurrency(result.person2Share)}</p><p className="text-xs text-muted-foreground">pension pot at these CETVs</p></div>
        </div>
        <div className="rounded-xl border border-border p-4 text-sm text-muted-foreground">
          <p>Combined pensions: {formatCurrency(result.totalPension)}. {scotland && <>Built up in the marriage: {formatCurrency(result.totalShared)}. </>}{result.transferNeeded > 0.005
            ? <>For a {share}% / {100 - parseInt(share)}% split: a pension sharing order of {+result.orderPct.toFixed(2)}% of {result.person1Pays ? 'Person 1' : 'Person 2'}&apos;s pension in favour of {result.person1Pays ? 'Person 2' : 'Person 1'}, which is about {formatCurrency(result.transferNeeded)} on the {formatCurrency(result.payerPension)} CETV entered. The amount that actually moves is that percentage of the CETV on the valuation day the scheme picks within its 4-month implementation period, so it can differ.</>
            : <>This split needs no transfer.</>}</p>
          <p className="mt-1">{scotland
            ? 'In Scotland a pension share is made by a court order or a registered agreement. The scheme must receive the papers within 2 months of the date of the extract decree, or the share lapses unless a court extends the time.'
            : region === 'ni'
              ? 'A pension sharing order is a court order, and in Northern Ireland it takes effect only once the decree has been made absolute, and no sooner than 7 days after the time for an appeal has passed.'
              : 'A pension sharing order is a court order. It takes effect only after the final order, and normally no sooner than 28 days after the order was made, when the time for an appeal has passed.'} Pension Offsetting (keeping pensions, adjusting other assets) is an alternative. The new State Pension itself cannot be shared, though a pension sharing order can share any Additional State Pension or protected payment, and State Pension can be taken into account when offsetting.</p>
        </div>
      </div>
      )}
    </div>
  )
}
