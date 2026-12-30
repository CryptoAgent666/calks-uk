import { useState, useMemo } from 'react'
import { formatCurrency } from '@/utils'

// Business rates 2026/27, after the 2026 revaluations (new lists from 1 April 2026).
// England: SI 2026/152 and HMT multiplier notices; Wales: Business Wales multipliers
// and relief pages; Scotland: SSI 2026/39, 2026/68, 2026/69 and 2026/70 as amended by 2026/135,
// finance circular 7/2026; Northern Ireland: Department of Finance rate poundages 2026-27 and
// nibusinessinfo.co.uk relief pages. Transitional relief: SI 2026/81, Business Wales, SSI 2026/70.

type Nation = 'england' | 'wales' | 'scotland' | 'ni'
type Use =
  | 'eng-rhl' | 'eng-pub' | 'eng-other'
  | 'wal-shop' | 'wal-po' | 'wal-food' | 'wal-other'
  | 'sco-licensed' | 'sco-rhl' | 'sco-self' | 'sco-other'
  | 'ni-any' | 'ni-po' | 'ni-factory'
type Special = 'none' | 'charity' | 'rural-shop' | 'rural-pub' | 'nursery'

const NATION_LABEL: Record<Nation, string> = { england: 'England', wales: 'Wales', scotland: 'Scotland', ni: 'Northern Ireland' }

// The dropdown texts are short so that they fit on a phone; this says where the less obvious uses belong
const USE_HINT: Record<Nation, string> = {
  england: 'The first group is all retail, hospitality and leisure, including holiday lets. Banks, surgeries, workshops and professional offices are other use.',
  wales: 'Offices, salons, hotels, gyms, workshops and holiday lets are all other use.',
  scotland: 'The first group is hotels, hostels, pubs, nightclubs, live music venues, restaurants and cafés you can eat in. The second is shops, salons, gyms, B&Bs, guest houses and campsites. Holiday lets need a short-term let licence for relief.',
  ni: 'All uses pay the same rate in the pound. Factory means the part of the premises used for manufacturing.',
}

const USES: Record<Nation, { v: Use; l: string }[]> = {
  england: [
    { v: 'eng-rhl', l: 'Shop, café, salon, gym or hotel' },
    { v: 'eng-pub', l: 'Pub or live music venue' },
    { v: 'eng-other', l: 'Office, warehouse or other use' },
  ],
  wales: [
    { v: 'wal-shop', l: 'Small or medium-sized shop' },
    { v: 'wal-po', l: 'Post office' },
    { v: 'wal-food', l: 'Pub, restaurant, café or venue' },
    { v: 'wal-other', l: 'Other (office, salon, hotel…)' },
  ],
  scotland: [
    { v: 'sco-licensed', l: 'Pub, restaurant, café or hotel' },
    { v: 'sco-rhl', l: 'Shop, salon, gym or guest house' },
    { v: 'sco-self', l: 'Self-catering holiday let' },
    { v: 'sco-other', l: 'Office, warehouse or other use' },
  ],
  ni: [
    { v: 'ni-any', l: 'Shop, office, pub or other use' },
    { v: 'ni-po', l: 'Small post office' },
    { v: 'ni-factory', l: 'Factory (manufacturing)' },
  ],
}

// England multipliers in £ per £1 of rateable value. RHL rates apply to occupied
// qualifying properties below £500,000; the small rates apply to every property
// below £51,000, whether or not it gets Small Business Rate Relief.
const ENG = { small: 0.432, standard: 0.48, high: 0.508, rhlSmall: 0.382, rhlStandard: 0.43, trs: 0.01 }
// Wales: retail multiplier for small and medium-sized retail shops and post offices
// below £51,000; higher multiplier above £100,000
const WAL = { retail: 0.35, standard: 0.502, higher: 0.515 }
// Scotland: basic property rate to £51,000, intermediate to £100,000, higher above
const SCO = { basic: 0.481, intermediate: 0.535, higher: 0.548 }
// Sector relief is limited to £110,000 a year per business in Wales and Scotland
const SECTOR_MAX = 110_000
// Northern Ireland 2026/27: regional plus district non-domestic rate, £ per £1 of Net Annual Value
const NI: [string, number][] = [
  ['Antrim and Newtownabbey', 0.605291], ['Ards and North Down', 0.609456], ['Armagh, Banbridge and Craigavon', 0.627665],
  ['Belfast', 0.650288], ['Causeway Coast and Glens', 0.624187], ['Derry City and Strabane', 0.721635],
  ['Fermanagh and Omagh', 0.578402], ['Lisburn and Castlereagh', 0.586496], ['Mid and East Antrim', 0.717075],
  ['Mid Ulster', 0.600858], ['Newry, Mourne and Down', 0.618237],
]

// 2025/26 bill before reliefs, from the old rateable value: the base for transitional relief
const oldGross = (nation: Nation, rv: number) => {
  if (nation === 'england') return rv * (rv < 51_000 ? 0.499 : 0.555)
  if (nation === 'wales') return rv * 0.568
  return rv * (rv <= 51_000 ? 0.498 : rv <= 100_000 ? 0.554 : 0.568)
}

// England transitional relief caps on increases in 2026/27, by rateable value
// (London small band £28,000), also used for the Supporting Small Business relief cap
const ENG_TR_CAP = (rv: number, london: boolean) => (rv <= (london ? 28_000 : 20_000) ? 0.05 : rv <= 100_000 ? 0.15 : 0.30)
const SCO_TR_CAP = (rv: number, use: Use) => (use === 'sco-self' || rv <= 20_000 ? 0.15 : rv <= 100_000 ? 0.30 : 0.50)

function multiplierFor(nation: Nation, use: Use, rv: number, council: number): { rate: number; label: string } {
  if (nation === 'ni') return { rate: NI[council][1], label: `Rate in the pound, ${NI[council][0]}` }
  if (nation === 'england') {
    const rhl = use === 'eng-rhl' || use === 'eng-pub'
    if (rv >= 500_000) return { rate: ENG.high, label: 'High-value multiplier' }
    if (rv < 51_000) return rhl ? { rate: ENG.rhlSmall, label: 'Small retail, hospitality and leisure multiplier' } : { rate: ENG.small, label: 'Small business multiplier' }
    return rhl ? { rate: ENG.rhlStandard, label: 'Standard retail, hospitality and leisure multiplier' } : { rate: ENG.standard, label: 'Standard multiplier' }
  }
  if (nation === 'wales') {
    if (rv > 100_000) return { rate: WAL.higher, label: 'Higher multiplier' }
    if (rv < 51_000 && (use === 'wal-shop' || use === 'wal-po')) return { rate: WAL.retail, label: 'Retail multiplier' }
    return { rate: WAL.standard, label: 'Standard multiplier' }
  }
  if (rv > 100_000) return { rate: SCO.higher, label: 'Higher property rate' }
  if (rv > 51_000) return { rate: SCO.intermediate, label: 'Intermediate property rate' }
  return { rate: SCO.basic, label: 'Basic property rate' }
}

// Small business relief as a share of the bill. `totalRv` is only used in Scotland, for a business
// with several properties: 100% if they total £12,000 or less, up to 25% on each if £35,000 or less
function smallBusinessRelief(nation: Nation, use: Use, rv: number, totalRv = 0): { pct: number; label: string } {
  if (nation === 'ni') {
    if (use === 'ni-factory') return { pct: 0, label: '' }
    if (use === 'ni-po') return { pct: rv <= 9_000 ? 1 : rv <= 12_000 ? 0.5 : rv <= 15_000 ? 0.2 : 0, label: 'Small Business Rate Relief (post office)' }
    return { pct: rv <= 2_000 ? 0.5 : rv <= 5_000 ? 0.25 : rv <= 15_000 ? 0.2 : 0, label: 'Small Business Rate Relief' }
  }
  if (nation === 'england') {
    const pct = rv <= 12_000 ? 1 : rv < 15_000 ? (15_000 - rv) / 3_000 : 0
    return { pct, label: 'Small Business Rate Relief' }
  }
  if (nation === 'wales') {
    if (use === 'wal-po') return { pct: rv <= 9_000 ? 1 : rv <= 12_000 ? 0.5 : 0, label: 'Small Business Rates Relief (post office)' }
    return { pct: rv <= 6_000 ? 1 : rv < 12_000 ? (12_000 - rv) / 6_000 : 0, label: 'Small Business Rates Relief' }
  }
  // Scotland: Small Business Bonus Scheme
  let pct = 0
  const total = Math.max(rv, totalRv)
  if (total > rv) pct = total <= 12_000 ? 1 : total > 35_000 || rv > 20_000 ? 0 : rv <= 15_000 ? 0.25 : (25 * (20_000 - rv) / 5_000) / 100
  else if (rv <= 12_000) pct = 1
  else if (rv <= 15_000) pct = (100 - 75 * (1 - (15_000 - rv) / 3_000)) / 100
  else if (rv <= 20_000) pct = (25 * (20_000 - rv) / 5_000) / 100
  return { pct, label: 'Small Business Bonus Scheme' }
}

function calculate(opts: {
  nation: Nation; use: Use; rv: number; onlyProperty: boolean; special: Special
  existing: boolean; ssb: boolean; lastBill: number; london: boolean; island: boolean
  /** Rateable value on 31 March 2026, 0 if not given */
  oldRv: number
  /** Scotland: total rateable value of all the business's properties */
  totalRv: number
  /** Northern Ireland: index into NI */
  council: number
}) {
  const { nation, use, rv, onlyProperty, special, existing, london, island } = opts
  const m = multiplierFor(nation, use, rv, opts.council)
  const gross = rv * m.rate

  // Mandatory reliefs do not stack: take the most valuable one that applies
  const mandatory = (value: number, total: number) => {
    const options: { pct: number; label: string }[] = []
    if ((onlyProperty || total > value) && special !== 'charity') {
      const s = smallBusinessRelief(nation, use, value, total)
      if (s.pct > 0) options.push(s)
    }
    if (special === 'charity') options.push(nation === 'ni' ? { pct: 1, label: 'Charitable exemption' } : { pct: 0.8, label: 'Charitable rate relief (80% mandatory)' })
    if (special === 'nursery') options.push({ pct: 1, label: nation === 'wales' ? 'Registered childcare relief' : 'Day nursery relief' })
    if (nation === 'ni' && use === 'ni-factory') options.push({ pct: 0.7, label: 'Industrial derating' })
    if (special === 'rural-shop' && value <= 8_500) options.push({ pct: 1, label: 'Rural rate relief' })
    if (special === 'rural-pub' && value <= (nation === 'scotland' ? 12_750 : 12_500)) options.push({ pct: 1, label: 'Rural rate relief' })
    return options.sort((a, b) => b.pct - a.pct)[0]
  }
  const best = mandatory(rv, nation === 'scotland' && !onlyProperty ? opts.totalRv : 0)
  const reliefPct = best ? best.pct : 0

  // Transitional relief after the 2026 revaluation. England and Scotland cap the bill before other
  // reliefs; Wales takes 67% off the rise in the bill after small business or charity relief.
  const hasOld = opts.oldRv > 0 && nation !== 'ni' && (nation !== 'england' || existing)
  const base = hasOld ? oldGross(nation, opts.oldRv) : 0
  const grossCap = !hasOld || nation === 'wales' ? Infinity : base * (1 + (nation === 'england' ? ENG_TR_CAP(rv, london) : SCO_TR_CAP(rv, use)))
  // England compares the cap with the bill including the 1p supplement (SI 2026/81)
  const trApplies = gross + (nation === 'england' ? rv * ENG.trs : 0) > grossCap && gross > grossCap

  // England: Supporting Small Business relief caps the rise at the greater of £800 or
  // the transitional cap, measured against the 2025/26 bill after reliefs. A £0 bill is
  // legitimate (someone losing 100% relief pays £800) and blank counts as £0. Charities
  // and community amateur sports clubs cannot have it (MHCLG 2026 SSB guidance, para 14).
  const ssbEligible = nation === 'england' && opts.ssb && special !== 'charity'
  const ssbCap = ssbEligible ? opts.lastBill + Math.max(800, opts.lastBill * ENG_TR_CAP(rv, london)) : 0
  // England, 2026/27 and (Budget 2026) two more years from 1 April 2027: 1p Transitional Relief Supplement for properties already on
  // the list, not added to a bill that is held at the Supporting Small Business cap
  const withinSsb = ssbEligible && Math.min(gross, grossCap) * (1 - reliefPct) > ssbCap
  const trs = nation === 'england' && existing && !withinSsb && !trApplies ? rv * ENG.trs : 0
  const chargeable = gross + trs

  const lines: { label: string; amount: number }[] = []
  let bill = chargeable
  if (trApplies) {
    lines.push({ label: 'Transitional relief', amount: bill - grossCap })
    bill = grossCap
  }
  // Scotland works each relief out on the same bill and adds them up (circular 7/2026, annexes C and D)
  const beforeReliefs = bill

  if (best) {
    const amount = bill * best.pct
    lines.push({ label: best.label.includes('%') ? best.label : `${best.label} (${+(best.pct * 100).toFixed(1)}%)`, amount })
    bill -= amount
  }

  // Wales: transitional relief where the bill after mandatory reliefs rose by more than £300
  if (nation === 'wales' && hasOld) {
    const was = base * (1 - (mandatory(opts.oldRv, 0)?.pct ?? 0))
    if (bill - was > 300) {
      const amount = (bill - was) * 0.67
      lines.push({ label: 'Transitional relief (67% of the rise)', amount })
      bill -= amount
    }
  }

  // The Supporting Small Business cap comes before pub relief (MHCLG pubs guidance, para 23)
  const ssbCapped = ssbEligible && bill > ssbCap
  if (ssbCapped) {
    lines.push({ label: 'Supporting Small Business relief', amount: bill - ssbCap })
    bill = ssbCap
  }

  // Sector reliefs applied to what remains
  let sector: { pct: number; label: string; max?: number } | null = null
  if (nation === 'england' && use === 'eng-pub') sector = { pct: 0.15, label: 'Pubs and live music venues relief (15%)' }
  if (nation === 'wales' && use === 'wal-food') sector = { pct: 0.15, label: 'Food and drink hospitality relief (15%)', max: SECTOR_MAX }
  if (nation === 'scotland' && use !== 'sco-other') {
    // Islands, Cape Wrath, Knoydart and Scoraig: every retail, hospitality and leisure use in schedules 1
    // and 1A gets 100%, at any rateable value (SSI 2026/69 reg 5). Mainland: £100,000 or less (regs 4, 4A)
    if (island) sector = { pct: 1, label: 'Island and remote area relief (100%)', max: SECTOR_MAX }
    else if (rv <= 100_000) sector = use === 'sco-licensed'
      ? { pct: 0.4, label: 'Hospitality and music venue relief (40%)', max: SECTOR_MAX }
      : { pct: 0.15, label: 'Retail, hospitality and leisure relief (15%)', max: SECTOR_MAX }
  }
  if (sector && bill > 0) {
    const amount = Math.min((nation === 'scotland' ? beforeReliefs : bill) * sector.pct, sector.max ?? Infinity, bill)
    lines.push({ label: sector.label, amount })
    bill -= amount
  }

  // Scotland: Small Business Transitional Relief. Last year's net bill plus 25% of the rise (SSI 2026/70 reg 14)
  const sbtr = nation === 'scotland' && opts.ssb && bill > opts.lastBill
  if (sbtr) {
    const amount = (bill - opts.lastBill) * 0.75
    lines.push({ label: 'Small Business Transitional Relief', amount })
    bill -= amount
  }

  const net = Math.max(0, bill)
  return {
    rv, multiplier: m.rate, multiplierLabel: m.label, gross, trs, chargeable, lines, net,
    tenInstalments: net / 10, twelveInstalments: net / 12,
    effectiveRate: rv > 0 ? net / rv : 0, ssbEligible, ssbCapped, ssbCap,
    ssbBlockedByCharity: nation === 'england' && opts.ssb && special === 'charity', sbtr,
    ruralTooHigh: (special === 'rural-shop' && rv > 8_500) || (special === 'rural-pub' && rv > (nation === 'scotland' ? 12_750 : 12_500)),
  }
}

const inputCls = 'w-full rounded-xl border border-input bg-background px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-ring'
const moneyCls = 'w-full rounded-xl border border-input bg-background px-8 py-3 text-lg font-medium focus:outline-none focus:ring-2 focus:ring-ring'

export default function BusinessRatesCalculator() {
  const [nation, setNation] = useState<Nation>('england')
  const [use, setUse] = useState<Use>('eng-rhl')
  const [rv, setRv] = useState('14000')
  const [unknownRv, setUnknownRv] = useState(false)
  const [rent, setRent] = useState('15000')
  const [onlyProperty, setOnlyProperty] = useState(true)
  const [special, setSpecial] = useState<Special>('none')
  const [existing, setExisting] = useState(true)
  const [ssb, setSsb] = useState(false)
  const [lastBill, setLastBill] = useState('')
  const [london, setLondon] = useState(false)
  const [island, setIsland] = useState(false)
  const [oldRv, setOldRv] = useState('')
  const [totalRv, setTotalRv] = useState('')
  const [council, setCouncil] = useState(3)

  const changeNation = (n: Nation) => {
    setNation(n)
    setUse(USES[n][0].v)
    setSpecial('none')
    setSsb(false)
    setIsland(false)
  }

  const num = (s: string) => parseFloat(s.replace(/[£,\s]/g, '')) || 0
  // Rateable value is broadly the open-market annual rent at the valuation date
  const v = unknownRv ? num(rent) : num(rv)
  const r = useMemo(() => calculate({ nation, use, rv: v, onlyProperty, special, existing, ssb, lastBill: num(lastBill), london, island, oldRv: num(oldRv), totalRv: num(totalRv), council }),
    [nation, use, v, onlyProperty, special, existing, ssb, lastBill, london, island, oldRv, totalRv, council])
  const valuationDate = nation === 'scotland' ? '1 April 2025' : nation === 'ni' ? '1 October 2021' : '1 April 2024'
  const valueName = nation === 'ni' ? 'Net annual value (NAV)' : 'Rateable value'
  const moneyField = (id: string, label: string, value: string, set: (s: string) => void, placeholder: string) => (
    <div>
      <label htmlFor={id} className="block text-xs font-medium mb-1">{label}</label>
      <div className="relative"><span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">£</span><input id={id} type="text" inputMode="numeric" value={value} onChange={(e) => set(e.target.value)} placeholder={placeholder} className={moneyCls} /></div>
    </div>
  )
  const oldRvField = moneyField('br-old', 'Rateable value before 1 April 2026 (optional)', oldRv, setOldRv, 'e.g. 12,000')

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        {(Object.keys(NATION_LABEL) as Nation[]).map((n) => (
          <button key={n} type="button" aria-pressed={nation === n} onClick={() => changeNation(n)} className={`px-3 py-2.5 rounded-xl text-sm font-medium border transition-colors ${nation === n ? 'bg-primary text-primary-foreground border-primary' : 'bg-muted border-border hover:bg-accent'}`}>{NATION_LABEL[n]}</button>
        ))}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label htmlFor="br-rv" className="block text-sm font-medium mb-2">{unknownRv ? 'Annual rent (used as an estimate)' : valueName}</label>
          <div className="relative"><span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">£</span>
            {unknownRv
              ? <input id="br-rv" type="text" inputMode="numeric" value={rent} onChange={(e) => setRent(e.target.value)} placeholder="15,000" className={moneyCls} aria-label="Annual rent" />
              : <input id="br-rv" type="text" inputMode="numeric" value={rv} onChange={(e) => setRv(e.target.value)} placeholder="14,000" className={moneyCls} aria-label={valueName} />}
          </div>
          <p className="text-xs text-muted-foreground mt-1">
            {nation === 'scotland'
              ? <>Find it on the <a href="https://www.saa.gov.uk/" target="_blank" rel="noopener" className="text-primary hover:underline">Scottish Assessors</a> site.</>
              : nation === 'ni' ? <>Find it with the <a href="https://valuationservices.finance-ni.gov.uk/Property/Search" target="_blank" rel="noopener" className="text-primary hover:underline">Land &amp; Property Services valuation search</a>.</>
              : <>Find it with the <a href="https://www.gov.uk/find-business-rates" target="_blank" rel="noopener" className="text-primary hover:underline">Valuation Office business rates search</a>.</>}
          </p>
          <label className="flex items-center gap-2 mt-2 cursor-pointer"><input type="checkbox" checked={unknownRv} onChange={(e) => setUnknownRv(e.target.checked)} className="h-4 w-4 rounded border-border" /><span className="text-xs">I don&rsquo;t know it: estimate from my rent</span></label>
        </div>
        <div>
          <label htmlFor="br-use" className="block text-sm font-medium mb-2">What is the property used for?</label>
          <select id="br-use" value={use} onChange={(e) => setUse(e.target.value as Use)} className={inputCls}>
            {USES[nation].map((o) => <option key={o.v} value={o.v}>{o.l}</option>)}
          </select>
          <p className="text-xs text-muted-foreground mt-1">{USE_HINT[nation]}</p>
        </div>
      </div>

      {nation === 'ni' && (
        <div>
          <label htmlFor="br-council" className="block text-sm font-medium mb-2">Council</label>
          <select id="br-council" value={council} onChange={(e) => setCouncil(Number(e.target.value))} className={inputCls}>
            {NI.map(([name], i) => <option key={name} value={i}>{name}</option>)}
          </select>
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="space-y-3">
          <label className="flex items-start gap-3 cursor-pointer"><input type="checkbox" checked={onlyProperty} onChange={(e) => setOnlyProperty(e.target.checked)} className="h-5 w-5 mt-0.5 rounded border-border" /><span className="text-sm">
            {nation === 'england' && <>This is my only business property <span className="text-muted-foreground">(also tick this for your main property if each of the others is below £2,900 and the total is under £20,000, or £28,000 in London, or for 3 years after you take on a second one on or after 27 November 2025)</span></>}
            {nation === 'wales' && <>I claim small business relief on no more than two properties in this council area</>}
            {nation === 'scotland' && <>This is my only business property</>}
            {nation === 'ni' && <>I occupy no more than three business properties</>}
          </span></label>
          {nation === 'scotland' && !onlyProperty && moneyField('br-total', 'Total rateable value of all your properties, including this one', totalRv, setTotalRv, 'e.g. 30,000')}
          {nation === 'scotland' && !onlyProperty && special !== 'charity' && v > 0 && v <= 20000 && num(totalRv) <= v && <p className="text-xs text-muted-foreground">Enter a total above {formatCurrency(v)} to include the Small Business Bonus.</p>}
        </div>
        <div>
          <label htmlFor="br-special" className="sr-only">Other relief</label>
          <select id="br-special" value={special} onChange={(e) => setSpecial(e.target.value as Special)} className={inputCls}>
            <option value="none">No other relief</option>
            <option value="charity">{nation === 'ni' ? 'Used for a charity’s objectives' : 'Charity or sports club (80%)'}</option>
            {nation === 'wales' && <option value="nursery">Registered childcare (100%)</option>}
            {nation === 'scotland' && <option value="nursery">Day nursery (100%)</option>}
            {(nation === 'england' || nation === 'scotland') && <option value="rural-shop">Village food shop or post office</option>}
            {(nation === 'england' || nation === 'scotland') && <option value="rural-pub">Village pub or petrol station</option>}
          </select>
          {(nation === 'england' || nation === 'scotland') && <p className="text-xs text-muted-foreground mt-1">Village relief needs a population under 3,000 and the property must be the only general store, food shop or post office there, or the only pub or petrol station{nation === 'scotland' && ' (in Scotland also the only small hotel), in an area your council has designated as rural'}.</p>}
        </div>
      </div>

      {nation === 'scotland' && (
        <label className="flex items-start gap-3 cursor-pointer"><input type="checkbox" checked={island} onChange={(e) => setIsland(e.target.checked)} className="h-5 w-5 mt-0.5 rounded border-border" /><span className="text-sm">The property is on a Scottish island or in Cape Wrath, Knoydart or Scoraig <span className="text-muted-foreground">(shops, hospitality and leisure get 100% relief, up to £110,000 a year)</span></span></label>
      )}

      {(nation === 'wales' || nation === 'scotland') && (
        <div className="rounded-xl border border-border p-4 space-y-3">
          {oldRvField}
          {nation === 'wales' && <p className="text-xs text-muted-foreground">Transitional relief is for a business that was already the ratepayer there on 31 March 2026.</p>}
          {nation === 'scotland' && <label className="flex items-start gap-3 cursor-pointer"><input type="checkbox" checked={ssb} onChange={(e) => setSsb(e.target.checked)} className="h-5 w-5 mt-0.5 rounded border-border" /><span className="text-sm">On 31 March 2026 I was getting Small Business Bonus, hospitality or 2023 small business transitional relief here, or rural relief I have now lost <span className="text-muted-foreground">(Small Business Transitional Relief)</span></span></label>}
          {nation === 'scotland' && ssb && moneyField('br-last', 'My 2025/26 bill after reliefs (blank counts as £0)', lastBill, setLastBill, '0')}
        </div>
      )}

      {nation === 'england' && (
        <div className="rounded-xl border border-border p-4 space-y-3">
          <label className="flex items-start gap-3 cursor-pointer"><input type="checkbox" checked={existing} onChange={(e) => setExisting(e.target.checked)} className="h-5 w-5 mt-0.5 rounded border-border" /><span className="text-sm">The property was already on the rating list before 1 April 2026 <span className="text-muted-foreground">(adds the 1p transitional supplement for 2026/27 unless your bill is capped)</span></span></label>
          <label className="flex items-start gap-3 cursor-pointer"><input type="checkbox" checked={ssb} onChange={(e) => setSsb(e.target.checked)} className="h-5 w-5 mt-0.5 rounded border-border" /><span className="text-sm">I lost small business, rural, 2023 Supporting Small Business or 40% retail, hospitality and leisure relief on 1 April 2026, or whoever was here before me did <span className="text-muted-foreground">(Supporting Small Business relief)</span></span></label>
          {(existing || ssb) && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {existing && oldRvField}
              {ssb && moneyField('br-last', 'My 2025/26 bill after reliefs (blank counts as £0)', lastBill, setLastBill, '0')}
              <label className="flex items-center gap-2 cursor-pointer self-end pb-3"><input type="checkbox" checked={london} onChange={(e) => setLondon(e.target.checked)} className="h-4 w-4 rounded border-border" /><span className="text-xs">Property is in London</span></label>
            </div>
          )}
          {ssb && <p className="text-xs text-muted-foreground">Enter the bill for a full year, even if you were not there for all of it, and before any transitional relief.</p>}
        </div>
      )}

      {v > 0 && (
        <div className="space-y-4 animate-fade-in-up">
          <div className="rounded-2xl bg-primary/10 p-6 text-center">
            <p className="text-sm text-muted-foreground">Business rates for the full year 2026/27</p>
            <p className="text-3xl font-bold text-primary mt-1">{formatCurrency(r.net)}</p>
            <p className="text-sm text-muted-foreground mt-1">{nation === 'ni' ? `${formatCurrency(r.twelveInstalments)} a month on average` : `10 monthly payments of ${formatCurrency(r.tenInstalments)}, or 12 of ${formatCurrency(r.twelveInstalments)} if you ask your council`}</p>
            {r.net === 0 && <p className="text-sm text-green-800 dark:text-green-400 mt-1">Your reliefs cover the whole bill.</p>}
          </div>
          <table className="w-full text-sm">
            <tbody>
              <tr className="border-b border-border/50"><td className="py-2">{valueName}{unknownRv ? ' (estimated from rent)' : ''}</td><td className="text-right tabular-nums">{formatCurrency(r.rv)}</td></tr>
              <tr className="border-b border-border/50"><td className="py-2">{r.multiplierLabel}</td><td className="text-right tabular-nums whitespace-nowrap pl-2">{(r.multiplier * 100).toFixed(nation === 'ni' ? 4 : 1)}p in £1</td></tr>
              <tr className="border-b border-border/50"><td className="py-2">Gross rates</td><td className="text-right tabular-nums">{formatCurrency(r.gross)}</td></tr>
              {r.trs > 0 && <tr className="border-b border-border/50"><td className="py-2">Transitional supplement (1p)</td><td className="text-right tabular-nums">+{formatCurrency(r.trs)}</td></tr>}
              {r.lines.map((l) => <tr key={l.label} className="border-b border-border/50"><td className="py-2 text-green-700 dark:text-green-400">{l.label}</td><td className="text-right tabular-nums whitespace-nowrap pl-2 text-green-700 dark:text-green-400">-{formatCurrency(l.amount)}</td></tr>)}
              <tr className="font-semibold"><td className="py-2">You pay</td><td className="text-right tabular-nums text-primary">{formatCurrency(r.net)}</td></tr>
            </tbody>
          </table>
          {nation === 'england' && existing && !ssb && special !== 'charity' && r.net > 800 && (use !== 'eng-other' || v <= 20_000) && (
            <p className="rounded-xl border border-border p-3 text-sm">Did this property have {use === 'eng-other' ? 'small business relief' : 'the 40% retail, hospitality and leisure relief, or small business relief,'} on 31 March 2026, with you or an earlier occupier? Then your bill may be lower than this. Tick the box above for Supporting Small Business relief and enter the 2025/26 bill: the rise is limited to £800 or {Math.round(ENG_TR_CAP(v, london) * 100)}%, whichever is more.</p>
          )}
          {r.ruralTooHigh && <p className="text-xs text-muted-foreground">Rural rate relief needs a rateable value up to £8,500 for a shop or post office, or {nation === 'scotland' ? '£12,750' : '£12,500'} for a pub or petrol station, so it does not apply here.</p>}
          {nation === 'england' && london && v > 92_000 && <p className="text-xs text-muted-foreground">Not included: the Crossrail supplement of 2p in the pound for London properties with a rateable value above £92,000. Here that is {formatCurrency(v * 0.02)} a year, less any percentage relief you get on the main bill.</p>}
          {r.ssbCapped && <p className="text-xs text-muted-foreground">Supporting Small Business relief limits your 2026/27 bill to {formatCurrency(r.ssbCap)} before any pub relief: last year&rsquo;s bill plus the larger of £800 or the transitional cap, with no 1p supplement.</p>}
          {r.ssbEligible && !r.ssbCapped && <p className="text-xs text-muted-foreground">Your bill is already below the Supporting Small Business limit of {formatCurrency(r.ssbCap)}, so the limit makes no difference.</p>}
          {r.sbtr && <p className="text-xs text-muted-foreground">Small Business Transitional Relief limits your 2026/27 bill to last year&rsquo;s plus 25% of the increase (50% in 2027/28 and 75% in 2028/29). You must still be the ratepayer, and you have to apply.</p>}
          {r.ssbEligible && lastBill.trim() === '' && <p className="text-xs text-muted-foreground">No 2025/26 bill entered, so it is treated as £0 and the limit is £800. Enter what you paid last year if you paid anything.</p>}
          {r.ssbBlockedByCharity && <p className="text-xs text-muted-foreground">Properties eligible for charity or community amateur sports club relief cannot get Supporting Small Business relief.</p>}
          {nation === 'scotland' && island && use === 'sco-other' && <p className="text-xs text-muted-foreground">The 100% island and remote area relief is for shops, hospitality and leisure, so it is not applied to other uses.</p>}
          <p className="text-xs text-muted-foreground">
            {unknownRv && <>{nation === 'ni' ? 'Net annual value' : 'Rateable value'} is roughly the open-market yearly rent on {valuationDate}, so an estimate from today&rsquo;s rent can be out either way. </>}
            {nation === 'england' && num(oldRv) === 0 && 'If your rateable value rose at the 2026 revaluation, transitional relief can cap the increase (5%, 15% or 30% in 2026/27 depending on size). Enter the old value above to include it; your council applies it automatically. '}
            {nation === 'wales' && 'If your bill rose by more than £300 at the revaluation, Welsh transitional relief takes 67% off the increase in 2026/27 and 34% in 2027/28. The 15% food and drink relief is claimed from your council. '}
            {nation === 'scotland' && 'Revaluation Transitional Relief caps the increase in the bill before other reliefs (15%, 30% or 50% in 2026/27 depending on size). Reliefs are worked out on the same bill and added together. You apply to your council for the retail, hospitality and leisure relief. '}
            {nation === 'ni' && 'There is no transitional relief this year, because the 2026 revaluation was stopped and the 2023 valuation list still applies. Small Business Rate Relief is added automatically and is not given on top of industrial derating. '}
          </p>
          {nation === 'wales' && <p className="text-xs text-muted-foreground">For 2027/28 the Welsh multipliers are 36.2p, 51.9p and 54.1p. The lowest one extends to small and medium-sized food and drink, visitor accommodation and leisure premises, and the small business relief limits rise to £8,000 and £14,000. The figures above stay on 2026/27 rules.</p>}
          {nation === 'scotland' && <p className="text-xs text-muted-foreground">For 2027/28 the Scottish Budget proposes 48.1p, 55.4p and 56.7p, an extra 20% relief for pubs, nightclubs and live music venues, and Small Business Bonus limits of £18,000 and £21,000 for a single retail, hospitality or leisure site. The figures above stay on 2026/27 rules.</p>}
          {nation === 'england' && <p className="text-xs text-muted-foreground">From 1 April 2027 England&rsquo;s multipliers become 44.7p, 49.7p and 52.5p (retail, hospitality and leisure 39.5p and 44.5p). Small Business Rate Relief for qualifying retail, hospitality and leisure properties then runs in full to £18,000 and tapers to £21,000, and pubs, social clubs and live music venues get 35% relief rather than 15%, except music venues with a rateable value of £1 million or more. The figures above stay on 2026/27 rules.</p>}
        </div>
      )}
    </div>
  )
}
