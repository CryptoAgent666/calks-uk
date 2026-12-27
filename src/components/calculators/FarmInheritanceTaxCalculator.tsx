import { useMemo } from 'react'
import { formatCurrency } from '@/utils'
import ShareRow, { useUrlParam } from '@/components/ShareRow'
import {
  farmIht,
  RELIEF_ALLOWANCE,
  NIL_RATE_BAND,
  RESIDENCE_NIL_RATE_BAND,
  RNRB_TAPER_THRESHOLD,
  INSTALMENT_YEARS,
  REFORM_START,
} from '@/data/farm-iht'

const moneyCls = 'w-full rounded-xl border border-input bg-background px-4 py-3 text-lg font-medium focus:outline-none focus:ring-2 focus:ring-ring pl-8'
const pctCls = 'w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring'

const num = (s: string) => {
  const n = parseFloat(String(s).replace(/[,£\s]/g, ''))
  return Number.isFinite(n) ? n : 0
}

/** £2.5m, £4.2m, £5m: the allowance in the short form the page copy uses. */
const millions = (n: number) => `£${(n / 1_000_000).toLocaleString('en-GB', { maximumFractionDigits: 2 })}m`

function Money({ id, label, value, onChange, help }: { id: string; label: string; value: string; onChange: (v: string) => void; help: string }) {
  return (
    <div>
      <label htmlFor={id} className="block text-sm font-medium mb-2">{label}</label>
      <div className="relative">
        <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground font-medium">£</span>
        <input id={id} type="text" inputMode="decimal" value={value} onChange={(e) => onChange(e.target.value)} className={moneyCls} aria-label={label} />
      </div>
      <p className="text-xs text-muted-foreground mt-1">{help}</p>
    </div>
  )
}

function Pct({ id, label, value, onChange }: { id: string; label: string; value: string; onChange: (v: string) => void }) {
  return (
    <div>
      <label htmlFor={id} className="block text-sm font-medium mb-2">{label}</label>
      <input id={id} type="text" inputMode="decimal" value={value} onChange={(e) => onChange(e.target.value)} className={pctCls} aria-label={label} />
    </div>
  )
}

export default function FarmInheritanceTaxCalculator() {
  const [fullStr, setFull] = useUrlParam('farm', '4,000,000')
  const [halfStr, setHalf] = useUrlParam('half', '0')
  const [otherStr, setOther] = useUrlParam('other', '600,000')
  const [homeOn, setHomeOn] = useUrlParam('homekids', '1')
  const [homeStr, setHome] = useUrlParam('home', '400,000')
  const [status, setStatus] = useUrlParam('status', 'single')
  const [nrbStr, setNrb] = useUrlParam('nrb', '100')
  const [rnrbStr, setRnrb] = useUrlParam('rnrb', '100')
  const [allowStr, setAllow] = useUrlParam('allow', '100')
  const [giftsStr, setGifts] = useUrlParam('gifts', '0')

  const widowed = status === 'widowed'
  const full = Math.max(0, num(fullStr))
  const half = Math.max(0, num(halfStr))
  const other = Math.max(0, num(otherStr))
  const gifts = Math.max(0, num(giftsStr))
  const homeToKids = homeOn === '1'
  const home = homeToKids ? Math.max(0, num(homeStr)) : 0

  const r = useMemo(
    () =>
      farmIht({
        fullReliefProperty: full,
        halfReliefProperty: half,
        otherEstate: other,
        homeToDescendants: home,
        transferredNrbPct: widowed ? num(nrbStr) : 0,
        transferredRnrbPct: widowed ? num(rnrbStr) : 0,
        transferredAllowancePct: widowed ? num(allowStr) : 0,
        allowanceUsedByGifts: gifts,
      }),
    [full, half, other, home, widowed, nrbStr, rnrbStr, allowStr, gifts],
  )

  const homeOverOther = homeToKids && home > other
  const effective = r.grossEstate > 0 ? (r.iht / r.grossEstate) * 100 : 0

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="sm:col-span-2">
          <Money id="fiht-full" label="Farm and business property getting 100% relief" value={fullStr} onChange={setFull} help="Land you farm, or let on a tenancy that began on or after 1 September 1995; farm buildings and the farmhouse at agricultural value; the farming business with its machinery and livestock; shares in an unlisted trading company that are not traded on any exchange. Market value less any loan secured on it." />
        </div>
        <Money id="fiht-half" label="Property that only gets 50% relief" value={halfStr} onChange={setHalf} help="AIM shares; land let on a tenancy that began before 1 September 1995 (most 1986 Act tenancies); a controlling holding in a listed company; machinery or business buildings you own yourself that your company or partnership uses. None of it uses the £2.5m allowance." />
        <Money id="fiht-other" label="Everything else, less debts" value={otherStr} onChange={setOther} help="Your home, savings, investments and any value above agricultural value, such as hope value on development land. For a death on or after 6 April 2027 add unused pension pots, unless they go to a spouse or civil partner. A pot left to them is not taxed but still counts towards the £2m limit for the residence band." />
        <div className="sm:col-span-2">
          <Money id="fiht-gifts" label="Farm or business property already given away" value={giftsStr} onChange={setGifts} help="Only gifts made on or after 30 October 2024, within 7 years of death, that qualified for 100% relief and that the person you gave them to still owns. They use the allowance first. Leave out gifts to a husband, wife or civil partner." />
        </div>
      </div>

      <div className="space-y-3">
        <label className="flex items-start gap-3 cursor-pointer">
          <input type="checkbox" checked={homeToKids} onChange={(e) => setHomeOn(e.target.checked ? '1' : '0')} className="h-5 w-5 mt-0.5 rounded border-border" />
          <span className="text-sm">A home in &quot;everything else&quot; goes to children or grandchildren (residence nil-rate band)</span>
        </label>
        {homeToKids && (
          <Money id="fiht-home" label="Value of that home, less any mortgage" value={homeStr} onChange={setHome} help="Leave a farmhouse claimed under Agricultural Relief out of this: the calculator does not split the residence band across relieved property." />
        )}
        {homeOverOther && <p className="text-xs text-destructive">The home is worth more than &quot;everything else&quot;, so the calculator caps it at {formatCurrency(other)}.</p>}
      </div>

      <div>
        <label htmlFor="fiht-status" className="block text-sm font-medium mb-2">Late husband, wife or civil partner?</label>
        <select id="fiht-status" value={widowed ? 'widowed' : 'single'} onChange={(e) => setStatus(e.target.value)} className={pctCls} aria-label="Late husband, wife or civil partner?">
          <option value="single">No, or first death of a couple</option>
          <option value="widowed">Yes: widowed or surviving partner</option>
        </select>
        {widowed ? (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mt-4">
            <Pct id="fiht-allow" label="Unused 100% relief allowance (%)" value={allowStr} onChange={setAllow} />
            <Pct id="fiht-nrb" label="Unused nil-rate band (%)" value={nrbStr} onChange={setNrb} />
            <Pct id="fiht-rnrb" label="Unused residence band (%)" value={rnrbStr} onChange={setRnrb} />
            <p className="text-xs text-muted-foreground sm:col-span-3">The share of each allowance the first estate did not use: 100% if everything went to you. If your spouse or partner died before {REFORM_START}, the whole relief allowance counts as unused, whatever they left.</p>
          </div>
        ) : (
          <p className="text-xs text-muted-foreground mt-1">A married couple usually pays nothing on the first death, because gifts to a spouse are exempt and use none of the allowance. To see the second death, choose &quot;Yes&quot; and enter what the survivor would own.</p>
        )}
      </div>

      {r.grossEstate > 0 && (
        <div className="space-y-4 animate-fade-in-up">
          <div className={`rounded-2xl p-6 text-center ${r.iht > 0 ? 'bg-destructive/10' : 'bg-green-100 dark:bg-green-950'}`}>
            <p className="text-sm text-muted-foreground">Inheritance Tax to pay</p>
            <p className={`text-3xl font-bold mt-1 ${r.iht > 0 ? 'text-destructive' : 'text-green-700 dark:text-green-400'}`}>{formatCurrency(r.iht)}</p>
            <p className="text-sm text-muted-foreground mt-1">{effective.toFixed(1)}% of the whole estate</p>
          </div>

          <table className="w-full text-sm">
            <tbody>
              <tr className="border-b border-border/50"><td className="py-2.5">Whole estate, before reliefs</td><td className="text-right tabular-nums font-medium">{formatCurrency(r.grossEstate)}</td></tr>
              {r.relief100 > 0 && <tr className="border-b border-border/50"><td className="py-2.5 text-green-700 dark:text-green-400">100% relief on the first {formatCurrency(r.relief100)}</td><td className="text-right tabular-nums text-green-700 dark:text-green-400">-{formatCurrency(r.relief100)}</td></tr>}
              {r.excessOverAllowance > 0 && <tr className="border-b border-border/50"><td className="py-2.5 text-green-700 dark:text-green-400">50% relief on {formatCurrency(r.excessOverAllowance)}{r.allowance > 0 ? ` above the ${formatCurrency(r.allowance)} allowance` : ', with no allowance left'}</td><td className="text-right tabular-nums text-green-700 dark:text-green-400">-{formatCurrency(r.excessOverAllowance / 2)}</td></tr>}
              {half > 0 && <tr className="border-b border-border/50"><td className="py-2.5 text-green-700 dark:text-green-400">50% relief on property outside the allowance</td><td className="text-right tabular-nums text-green-700 dark:text-green-400">-{formatCurrency(half / 2)}</td></tr>}
              <tr className="border-b border-border/50"><td className="py-2.5">Estate left in charge</td><td className="text-right tabular-nums font-medium">{formatCurrency(r.chargeableEstate)}</td></tr>
              <tr className="border-b border-border/50"><td className="py-2.5">Nil-rate band{widowed && r.nrb + r.nrbUsedByGifts > NIL_RATE_BAND ? ` (incl. ${formatCurrency(r.nrb + r.nrbUsedByGifts - NIL_RATE_BAND)} transferred)` : ''}{r.nrbUsedByGifts > 0 ? `, after ${formatCurrency(r.nrbUsedByGifts)} used by the gifts` : ''}</td><td className="text-right tabular-nums">-{formatCurrency(r.nrb)}</td></tr>
              {homeToKids && <tr className="border-b border-border/50"><td className="py-2.5">Residence nil-rate band{r.rnrbTaper > 0 ? ` (${formatCurrency(r.rnrbDefault)} less ${formatCurrency(r.rnrbTaper)} taper)` : r.rnrbLimitedByHome ? ' (limited to the home)' : ''}</td><td className="text-right tabular-nums">-{formatCurrency(r.rnrb)}</td></tr>}
              <tr className="border-b border-border/50"><td className="py-2.5">Taxable estate</td><td className="text-right tabular-nums font-medium">{formatCurrency(r.taxable)}</td></tr>
              <tr className="font-semibold"><td className="py-2.5 text-destructive">Inheritance Tax at 40%</td><td className="text-right tabular-nums text-destructive">{formatCurrency(r.iht)}</td></tr>
            </tbody>
          </table>

          {r.iht > 0 && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="rounded-xl bg-muted/50 p-4">
                <p className="text-xs text-muted-foreground">Tax on farm and business property</p>
                <p className="text-lg font-bold">{formatCurrency(r.instalmentTax)}</p>
                <p className="text-sm text-muted-foreground">{r.instalmentTax > 0 ? `or ${INSTALMENT_YEARS} yearly instalments of ${formatCurrency(r.annualInstalment)}, interest-free` : 'Fully covered by relief'}</p>
              </div>
              <div className="rounded-xl bg-muted/50 p-4">
                <p className="text-xs text-muted-foreground">Tax on the rest of the estate</p>
                <p className="text-lg font-bold">{formatCurrency(r.upfrontTax)}</p>
                <p className="text-sm text-muted-foreground">due by the end of the sixth month after the death; tax on a house or other land can go into instalments, with interest</p>
              </div>
            </div>
          )}

          <div className="rounded-xl border border-border p-4 text-sm space-y-2">
            {full > 0 && r.allowance > 0 && (
              <p>
                Relief allowance: {formatCurrency(r.allowanceUsed)} used of {formatCurrency(r.allowance)}
                {r.allowanceUnused > 0 && !widowed ? `. The unused ${formatCurrency(r.allowanceUnused)} (${Math.round((r.allowanceUnused / RELIEF_ALLOWANCE) * 100)}%) can pass to a surviving spouse or civil partner.` : '.'}
              </p>
            )}
            {gifts > 0 && r.allowance === 0 && <p>The gifts use the whole allowance.{r.giftsAboveAllowance > 0 ? ` They are ${formatCurrency(r.giftsAboveAllowance)} over it. Half of that is relieved and the other half uses the nil-rate band before the estate does. Any part above the nil-rate band can be taxed as a gift, which is not shown here.` : ''}</p>}
            {r.capCost > 0 && <p>The cap on 100% relief{r.allowance > 0 ? ` (${millions(r.allowance)} here)` : ''} adds {formatCurrency(r.capCost)} to this bill. Without it the estate would pay {formatCurrency(r.ihtWithoutCap)}.</p>}
            {homeToKids && r.rnrbTaper > 0 && (
              <p className="text-muted-foreground">The residence band shrinks by £1 for every £2 the whole estate is worth over {formatCurrency(RNRB_TAPER_THRESHOLD)}, counted before Agricultural and Business Relief. A single person loses all of it at {formatCurrency(RNRB_TAPER_THRESHOLD + RESIDENCE_NIL_RATE_BAND * 2)}{r.rnrbDefault > RESIDENCE_NIL_RATE_BAND ? `, and with a transferred band at ${formatCurrency(RNRB_TAPER_THRESHOLD + r.rnrbDefault * 2)}` : ''}.</p>
            )}
            <p className="text-muted-foreground">Instalments: the tax is shared across the estate in proportion to value, and the part on property that gets Agricultural or Business Relief can be paid over {INSTALMENT_YEARS} years with no interest if each payment is on time. Selling the property ends the option.</p>
            <p className="text-muted-foreground">Not modelled: tax on the lifetime gifts themselves, other gifts in the 7 years before death (cash, or farm property since sold), which use the nil-rate band first, gifts to charity, and trusts. This is an estimate for planning, not tax advice.</p>
          </div>

          <ShareRow params={{ farm: String(full), half: String(half), other: String(other), homekids: homeToKids ? '1' : '0', home: String(home), status: widowed ? 'widowed' : 'single', nrb: nrbStr, rnrb: rnrbStr, allow: allowStr, gifts: String(gifts) }} />
        </div>
      )}
    </div>
  )
}
