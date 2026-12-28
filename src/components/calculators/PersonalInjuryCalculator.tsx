import { useState } from 'react'
import { formatCurrency } from '@/utils'

// General damages brackets from the Judicial College Guidelines, 18th edition (April 2026).
// Figures already include the 10% Simmons v Castle uplift. "Up to" brackets have min 0.
// Soft-tissue neck, back or shoulder injury lasting up to 2 years is not valued by the Guidelines
// where the claimant was using or carried in a motor vehicle other than a motorcycle and another
// driver's negligence caused it ("driver negligence", Civil Liability Act 2018 ss.1, 3; England and
// Wales). It uses the fixed tariff in reg 2 of the Whiplash Injury Regulations 2021 as amended by
// SI 2025/615: Table 2 where the cause of action accrues on or after 31 May 2025, Table 1 (the
// original 2021 amounts) before that. Cyclists, motorcyclists and pedestrians stay on the Guidelines.
// softTissue marks the minor brackets the tariff replaces for vehicle users.
type Range = { severity: string; min: number; max: number; withPsych?: number; table1?: number; table1Psych?: number; softTissue?: boolean }
type HowInjured = 'vehicle' | 'other'
type AccidentDate = 'from2025' | 'before2025'

const INJURY_TYPES: Record<string, { name: string; tariff?: boolean; ranges: Range[] }> = {
  whiplash: { name: 'Whiplash: neck, back or shoulder', tariff: true, ranges: [
    { severity: 'Up to 3 months', min: 275, max: 275, withPsych: 300, table1: 240, table1Psych: 260 },
    { severity: '3 to 6 months', min: 565, max: 565, withPsych: 595, table1: 495, table1Psych: 520 },
    { severity: '6 to 9 months', min: 965, max: 965, withPsych: 1_025, table1: 840, table1Psych: 895 },
    { severity: '9 to 12 months', min: 1_510, max: 1_510, withPsych: 1_595, table1: 1_320, table1Psych: 1_390 },
    { severity: '12 to 15 months', min: 2_335, max: 2_335, withPsych: 2_435, table1: 2_040, table1Psych: 2_125 },
    { severity: '15 to 18 months', min: 3_445, max: 3_445, withPsych: 3_550, table1: 3_005, table1Psych: 3_100 },
    { severity: '18 to 24 months', min: 4_830, max: 4_830, withPsych: 4_975, table1: 4_215, table1Psych: 4_345 },
  ]},
  head: { name: 'Head or Brain Injury', ranges: [
    { severity: 'Minor, little or no brain damage', min: 2_920, max: 16_870 },
    { severity: 'Less severe brain damage, good recovery', min: 20_240, max: 56_890 },
    { severity: 'Moderate brain damage (iii)', min: 56_890, max: 119_860 },
    { severity: 'Moderate brain damage (ii)', min: 119_860, max: 198_320 },
    { severity: 'Moderate brain damage (i)', min: 198_320, max: 289_420 },
    { severity: 'Moderately severe brain damage', min: 289_420, max: 372_570 },
    { severity: 'Very severe brain damage', min: 372_570, max: 533_720 },
  ]},
  neck: { name: 'Neck Injury', ranges: [
    { severity: 'Minor, recovery within 3 months', min: 0, max: 3_240, softTissue: true },
    { severity: 'Minor, recovery within 1 year', min: 3_240, max: 5_750, softTissue: true },
    { severity: 'Minor, recovery within 2 years', min: 5_750, max: 10_420, softTissue: true },
    { severity: 'Moderate (iii)', min: 10_420, max: 18_150 },
    { severity: 'Moderate (ii)', min: 18_150, max: 33_020 },
    { severity: 'Moderate (i)', min: 33_020, max: 50_850 },
    { severity: 'Severe (iii)', min: 60_080, max: 73_970 },
    { severity: 'Severe (ii)', min: 86_860, max: 172_970 },
    { severity: 'Severe (i)', min: 195_970, max: 195_970 },
  ]},
  back: { name: 'Back Injury', ranges: [
    { severity: 'Minor (iv), recovery within 3 months (approx.)', min: 0, max: 3_240, softTissue: true },
    { severity: 'Minor (iii), recovery within 1 year (approx.)', min: 3_240, max: 5_750, softTissue: true },
    { severity: 'Minor (ii), recovery within 2 years', min: 5_750, max: 10_420, softTissue: true },
    { severity: 'Minor (i), recovery within 5 years', min: 10_420, max: 16_520 },
    { severity: 'Moderate (ii)', min: 16_520, max: 36_680 },
    { severity: 'Moderate (i)', min: 36_680, max: 51_230 },
    { severity: 'Severe (iii)', min: 51_230, max: 92_130 },
    { severity: 'Severe (ii)', min: 97_980, max: 116_820 },
    { severity: 'Severe (i)', min: 120_340, max: 212_670 },
  ]},
  shoulder: { name: 'Shoulder Injury', ranges: [
    { severity: 'Minor, recovery within 3 months', min: 0, max: 3_240, softTissue: true },
    { severity: 'Minor, recovery within 1 year', min: 3_240, max: 5_750, softTissue: true },
    { severity: 'Minor, recovery within 2 years', min: 5_750, max: 10_420, softTissue: true },
    { severity: 'Fracture of clavicle', min: 6_800, max: 16_170 },
    { severity: 'Moderate', min: 10_420, max: 16_870 },
    { severity: 'Serious', min: 16_870, max: 25_370 },
    { severity: 'Severe', min: 25_370, max: 63_450 },
  ]},
  arm: { name: 'Arm Injury', ranges: [
    { severity: 'Simple fracture of the forearm', min: 8_730, max: 25_370 },
    { severity: 'Less severe injury', min: 25_370, max: 51_750 },
    { severity: 'Permanent and substantial disablement', min: 51_750, max: 79_080 },
    { severity: 'Severe injury', min: 127_050, max: 172_970 },
  ]},
  elbow: { name: 'Elbow Injury', ranges: [
    { severity: 'Moderate or minor, no lasting loss of function', min: 0, max: 16_640 },
    { severity: 'Less severe, function impaired', min: 20_680, max: 42_290 },
    { severity: 'Severely disabling', min: 51_750, max: 72_440 },
  ]},
  wrist: { name: 'Wrist Injury', ranges: [
    { severity: 'Fracture or soft tissue injury, good recovery', min: 4_670, max: 13_670 },
    { severity: 'Less severe, some permanent disability', min: 16_640, max: 32_370 },
    { severity: 'Significant permanent disability', min: 32_370, max: 51_750 },
    { severity: 'Complete loss of function', min: 62_910, max: 79_080 },
  ]},
  leg: { name: 'Leg Injury', ranges: [
    { severity: 'Less serious (iii), simple fracture or soft tissue', min: 0, max: 15_640 },
    { severity: 'Less serious (ii), simple femur fracture', min: 12_040, max: 18_600 },
    { severity: 'Less serious (i), incomplete recovery', min: 23_730, max: 36_680 },
    { severity: 'Moderate', min: 36_680, max: 51_790 },
    { severity: 'Serious', min: 51_790, max: 72_440 },
    { severity: 'Very serious', min: 72_440, max: 117_210 },
    { severity: 'Most serious short of amputation', min: 127_160, max: 179_560 },
  ]},
  knee: { name: 'Knee Injury', ranges: [
    { severity: 'Moderate (ii)', min: 0, max: 18_150 },
    { severity: 'Moderate (i)', min: 19_610, max: 34_600 },
    { severity: 'Severe (iii)', min: 34_600, max: 57_410 },
    { severity: 'Severe (ii)', min: 68_860, max: 92_130 },
    { severity: 'Severe (i)', min: 92_130, max: 127_110 },
  ]},
  ankle: { name: 'Ankle Injury', ranges: [
    { severity: 'Modest: sprain or simple fracture', min: 0, max: 18_150 },
    { severity: 'Moderate', min: 18_150, max: 35_130 },
    { severity: 'Severe', min: 41_370, max: 66_140 },
    { severity: 'Very severe', min: 66_140, max: 92_090 },
  ]},
  foot: { name: 'Foot Injury', ranges: [
    { severity: 'Modest: simple fracture or soft tissue injury', min: 0, max: 18_150 },
    { severity: 'Moderate, continuing symptoms', min: 18_150, max: 33_020 },
    { severity: 'Serious', min: 33_020, max: 51_790 },
    { severity: 'Severe', min: 55_450, max: 92_520 },
    { severity: 'Very severe, or loss of one foot', min: 110_930, max: 144_860 },
  ]},
  hand: { name: 'Hand Injury', ranges: [
    { severity: 'Minor hand, finger or thumb injury, full recovery', min: 0, max: 6_280 },
    { severity: 'Moderate: crush injury, deep cut or soft tissue damage', min: 7_520, max: 17_540 },
    { severity: 'Less serious: severe crush injury, function still impaired', min: 19_090, max: 38_310 },
    { severity: 'Serious: hand reduced to about half its capacity', min: 38_310, max: 81_790 },
    { severity: 'Loss of one hand', min: 127_050, max: 144_860 },
  ]},
  scarface: { name: 'Scarring to the Face', ranges: [
    { severity: 'Trivial, minor cosmetic effect', min: 2_260, max: 4_670 },
    { severity: 'Less significant, one scar that can be covered up', min: 5_220, max: 18_150 },
    { severity: 'Significant, improved by plastic surgery', min: 12_040, max: 39_750 },
    { severity: 'Less severe, substantial disfigurement', min: 23_730, max: 63_970 },
    { severity: 'Very severe', min: 39_340, max: 128_590 },
  ]},
  scarbody: { name: 'Scarring to the Body', ranges: [
    { severity: 'One noticeable scar or several superficial scars', min: 3_130, max: 10_350 },
    { severity: 'Several noticeable scars or one disfiguring scar', min: 10_350, max: 30_030 },
  ]},
  psychological: { name: 'Psychiatric Injury', ranges: [
    { severity: 'Less severe', min: 2_040, max: 7_740 },
    { severity: 'Moderate', min: 7_740, max: 25_190 },
    { severity: 'Moderately severe', min: 25_190, max: 72_440 },
    { severity: 'Severe', min: 72_440, max: 152_900 },
  ]},
  ptsd: { name: 'Post-Traumatic Stress Disorder', ranges: [
    { severity: 'Less severe', min: 5_220, max: 10_810 },
    { severity: 'Moderate', min: 10_810, max: 30_580 },
    { severity: 'Moderately severe', min: 30_580, max: 79_080 },
    { severity: 'Severe', min: 79_080, max: 133_000 },
  ]},
}

const fmtRange = (min: number, max: number) =>
  min === max ? formatCurrency(max) : min === 0 ? `up to ${formatCurrency(max)}` : `${formatCurrency(min)} – ${formatCurrency(max)}`

// The Guidelines' minor brackets, for soft-tissue injuries outside the tariff
const GUIDELINES_SOFT_TISSUE = INJURY_TYPES.neck.ranges.filter(r => r.softTissue)

function rangesFor(injuryType: string, howInjured: HowInjured) {
  const injury = INJURY_TYPES[injuryType]
  if (howInjured === 'vehicle') return injury.ranges.filter(r => !r.softTissue)
  return injury.tariff ? GUIDELINES_SOFT_TISSUE : injury.ranges
}

// Fixed tariff for one recovery band: Table 2 (accidents on or after 31 May 2025) or Table 1 (before)
function tariffFor(range: Range, withPsych: boolean, accidentDate: AccidentDate) {
  if (accidentDate === 'before2025') return (withPsych ? range.table1Psych : range.table1) ?? range.max
  return (withPsych ? range.withPsych : range.max) ?? range.max
}

export default function PersonalInjuryCalculator() {
  const [howInjured, setHowInjured] = useState<HowInjured>('vehicle')
  const [injuryType, setInjuryType] = useState('whiplash')
  const [severity, setSeverity] = useState(0)
  const [withPsych, setWithPsych] = useState(false)
  const [accidentDate, setAccidentDate] = useState<AccidentDate>('from2025')
  const [lostEarnings, setLostEarnings] = useState('0')
  const [medicalCosts, setMedicalCosts] = useState('0')
  const [travelCosts, setTravelCosts] = useState('0')
  const [blame, setBlame] = useState('0')
  const [otherType, setOtherType] = useState('') // a second injury outside the tariff, from the same accident
  const [otherSeverity, setOtherSeverity] = useState(0)

  const injury = INJURY_TYPES[injuryType]
  const isTariff = !!injury.tariff && howInjured === 'vehicle'
  const softTissuePicker = !!injury.tariff
  const ranges = rangesFor(injuryType, howInjured)
  const range = ranges[severity] || ranges[0]
  const tariffAmount = isTariff ? tariffFor(range, withPsych, accidentDate) : null
  // Hassam v Rabot [2024] UKSC 11: tariff plus the Guidelines value of the other injury, less a deduction for
  // overlap, but never below what the other injury is worth alone. The deduction is a judgement, so show the range.
  const otherRanges = otherType ? rangesFor(otherType, 'vehicle') : []
  const other = isTariff && otherType ? otherRanges[otherSeverity] ?? otherRanges[0] : null
  const gdMin = tariffAmount === null ? range.min : Math.max(tariffAmount, other?.min ?? 0)
  const gdMax = (tariffAmount ?? range.max) + (other?.max ?? 0)
  // Losses cannot be negative; a minus sign would otherwise pull the total below the tariff
  const le = Math.max(0, parseFloat(lostEarnings.replace(/[£,\s]/g, '')) || 0)
  const mc = Math.max(0, parseFloat(medicalCosts.replace(/[£,\s]/g, '')) || 0)
  const tc = Math.max(0, parseFloat(travelCosts.replace(/[£,\s]/g, '')) || 0)
  const specialDamages = le + mc + tc
  // Contributory negligence takes the claimant's share of the blame off the whole award
  const blamePct = Math.min(100, Math.max(0, parseFloat(blame) || 0))
  const totalMin = (gdMin + specialDamages) * (1 - blamePct / 100)
  const totalMax = (gdMax + specialDamages) * (1 - blamePct / 100)

  return (
    <div className="space-y-6">
      <div><label className="block text-sm font-medium mb-2">How the Injury Happened</label><select value={howInjured} onChange={(e) => { setHowInjured(e.target.value as HowInjured); setSeverity(0) }} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring" aria-label="How the Injury Happened"><option value="vehicle">Car, van or bus, other driver at fault</option><option value="other">Motorbike, bike, on foot, work or a fall</option></select></div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div><label className="block text-sm font-medium mb-2">Injury Type</label><select value={injuryType} onChange={(e) => { setInjuryType(e.target.value); setSeverity(0) }} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring" aria-label="Injury Type">{Object.entries(INJURY_TYPES).map(([k, v]) => <option key={k} value={k}>{v.name}</option>)}</select></div>
        <div><label className="block text-sm font-medium mb-2">{softTissuePicker ? 'Recovery Time' : 'Severity'}</label><select value={severity} onChange={(e) => setSeverity(parseInt(e.target.value))} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring" aria-label="Severity">{ranges.map((r, i) => <option key={i} value={i}>{r.severity}</option>)}</select></div>
      </div>
      {isTariff && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-end">
          <div><label className="block text-sm font-medium mb-2">Date of the Accident</label><select value={accidentDate} onChange={(e) => setAccidentDate(e.target.value as AccidentDate)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring" aria-label="Date of the Accident"><option value="from2025">On or after 31 May 2025</option><option value="before2025">Before 31 May 2025 (2021 tariff)</option></select></div>
          <label className="flex items-center gap-3 cursor-pointer py-3"><input type="checkbox" checked={withPsych} onChange={(e) => setWithPsych(e.target.checked)} className="h-5 w-5 rounded border-border" /><span className="text-sm">With minor psychological injury</span></label>
          <div><label className="block text-sm font-medium mb-2">Another Injury in the Same Accident</label><select value={otherType} onChange={(e) => { setOtherType(e.target.value); setOtherSeverity(0) }} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring" aria-label="Another Injury in the Same Accident"><option value="">None</option>{Object.entries(INJURY_TYPES).filter(([, v]) => !v.tariff).map(([k, v]) => <option key={k} value={k}>{v.name}</option>)}</select></div>
          {otherType && <div><label className="block text-sm font-medium mb-2">Severity of the Other Injury</label><select value={otherSeverity} onChange={(e) => setOtherSeverity(parseInt(e.target.value))} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring" aria-label="Severity of the Other Injury">{otherRanges.map((r, i) => <option key={i} value={i}>{r.severity}</option>)}</select></div>}
        </div>
      )}
      <h3 className="text-sm font-semibold">Special Damages (financial losses)</h3>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div><label className="block text-sm font-medium mb-2">Lost Earnings</label><div className="relative"><span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">£</span><input type="text" inputMode="numeric" value={lostEarnings} onChange={(e) => setLostEarnings(e.target.value)} className="w-full rounded-xl border border-input bg-background px-8 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Lost Earnings" /></div></div>
        <div><label className="block text-sm font-medium mb-2">Medical Costs</label><div className="relative"><span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">£</span><input type="text" inputMode="numeric" value={medicalCosts} onChange={(e) => setMedicalCosts(e.target.value)} className="w-full rounded-xl border border-input bg-background px-8 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Medical Costs" /></div></div>
        <div><label className="block text-sm font-medium mb-2">Travel / Other Costs</label><div className="relative"><span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">£</span><input type="text" inputMode="numeric" value={travelCosts} onChange={(e) => setTravelCosts(e.target.value)} className="w-full rounded-xl border border-input bg-background px-8 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Travel / Other Costs" /></div></div>
      </div>
      <div><label className="block text-sm font-medium mb-2">Your Share of the Blame (%)</label><input type="number" min="0" max="100" value={blame} onChange={(e) => setBlame(e.target.value)} className="w-32 rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring" aria-label="Your Share of the Blame (%)" /><p className="text-xs text-muted-foreground mt-1">Leave at 0 if the accident was not your fault at all.</p></div>

      <div className="space-y-4 animate-fade-in-up">
        <div className="rounded-2xl bg-primary/10 p-6 text-center">
          <p className="text-sm text-muted-foreground">Estimated Compensation{blamePct > 0 && ` after ${blamePct}% off for shared blame`}</p>
          <p className="text-3xl font-bold text-primary mt-1">{totalMin === totalMax ? formatCurrency(totalMax) : gdMin === 0 ? `up to ${formatCurrency(totalMax)}` : `${formatCurrency(totalMin)} – ${formatCurrency(totalMax)}`}</p>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div className="rounded-xl bg-muted/50 p-4 text-center"><p className="text-xs text-muted-foreground">{other ? 'General Damages (tariff and other injury)' : isTariff ? 'General Damages (fixed tariff)' : 'General Damages (pain & suffering)'}</p><p className="text-lg font-bold">{fmtRange(gdMin, gdMax)}</p></div>
          <div className="rounded-xl bg-muted/50 p-4 text-center"><p className="text-xs text-muted-foreground">Special Damages (financial)</p><p className="text-lg font-bold">{formatCurrency(specialDamages)}</p></div>
        </div>
        <div className="rounded-xl border border-border p-4 text-sm text-muted-foreground">
          <p>{isTariff
            ? `A soft-tissue neck, back or shoulder injury lasting up to 2 years, suffered in a motor vehicle other than a motorcycle through another driver's negligence, is paid on the fixed tariff in the Whiplash Injury Regulations 2021: ${accidentDate === 'before2025' ? 'the original 2021 amounts (£240 to £4,215, or £260 to £4,345 with a minor psychological injury) for accidents before 31 May 2025' : 'the uprated amounts (£275 to £4,830, or £300 to £4,975 with a minor psychological injury) for accidents on or after 31 May 2025'}. A court can add up to 20% only in exceptional circumstances.${accidentDate === 'before2025' ? ' An adult normally has 3 years from the accident to claim, so an older accident may be out of time. Accidents before 31 May 2021 are not on the tariff.' : ''}`
            : `Brackets from the Judicial College Guidelines, 18th edition (April 2026), including the 10% Simmons v Castle uplift. They are where a valuation starts, not a guaranteed award.${howInjured === 'vehicle' ? ' Soft-tissue neck, back or shoulder injuries lasting up to 2 years are on the whiplash tariff, so pick Whiplash above for those.' : ' Cyclists, motorcyclists and pedestrians are outside the whiplash tariff.'}`} {other ? 'A court adds the tariff to the Guidelines value of the other injury, then takes something off for overlap, but never goes below what the other injury is worth alone. The range runs from the larger of the two to both in full. ' : isTariff ? 'If you were also hurt somewhere else, such as a knee or a wrist, add that injury above. ' : ''}A no win no fee solicitor can take a success fee of up to 25% of your general damages and past financial losses, which is at most {formatCurrency(totalMax * 0.25)} here if all the losses are past ones. These figures are for England and Wales. Scotland has no whiplash tariff and Northern Ireland uses its own guidelines, which put minor neck injuries much higher. Solicitors there cannot offer no win no fee.</p>
        </div>
      </div>
    </div>
  )
}
