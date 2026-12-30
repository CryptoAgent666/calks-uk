import { useState, useMemo } from 'react'
import { useFigureFor } from '@/components/keep-typed'
import { formatCurrency } from '@/utils'
import { incomeTaxFor } from '@/data/scottish-income-tax'
import { STUDENT_LOAN_PLANS, studentLoan, type PlanId } from '@/data/second-job'

// Teacher pay scales 2026/27 (England, outside London): STPCD 2026 (published 16 October 2026), matching
// STRB 36th report Appendix F, 3.5% award from 1 September 2026.
const MAIN_SCALE = [34_069, 36_042, 38_400, 40_941, 43_529, 46_940]
const UPPER_SCALE = [49_134, 50_956, 52_835]
// London pay ranges from 1 September 2026 (same source). M1/M6 and U1/U3 are the statutory range
// limits; the points between are the advisory scales.
const LONDON_MAIN: Record<string, number[]> = {
  inner: [41_729, 43_713, 45_787, 47_961, 50_666, 54_131],
  outer: [39_196, 41_246, 43_403, 45_673, 48_438, 52_241],
  fringe: [35_602, 37_647, 39_979, 42_513, 45_070, 48_479],
}
const LONDON_UPPER: Record<string, number[]> = {
  inner: [59_650, 62_581, 64_684],
  outer: [54_047, 56_047, 58_120],
  fringe: [50_625, 52_442, 54_328],
}
// Headteacher group ranges from 1 September 2026, STPCD 2026 Table 2: [min, max] by pay area.
const LEADERSHIP: Record<string, Record<string, [number, number]>> = {
  'Head (Group 1)': { none: [60_619, 80_652], inner: [70_754, 90_686], outer: [64_871, 84_865], fringe: [62_102, 82_118] },
  'Head (Group 2)': { none: [63_688, 86_796], inner: [73_824, 96_831], outer: [67_940, 91_010], fringe: [65_166, 88_273] },
  'Head (Group 3)': { none: [68_691, 93_414], inner: [78_820, 103_450], outer: [72_940, 97_624], fringe: [70_169, 94_885] },
  'Head (Group 4)': { none: [73_827, 100_536], inner: [83_960, 110_562], outer: [78_074, 104_742], fringe: [75_310, 101_999] },
  'Head (Group 5)': { none: [81_457, 110_881], inner: [91_594, 120_916], outer: [85_715, 115_095], fringe: [82_939, 112_353] },
  'Head (Group 6)': { none: [87_664, 122_305], inner: [97_799, 132_339], outer: [91_921, 126_515], fringe: [89_153, 123_776] },
  'Head (Group 7)': { none: [94_349, 134_834], inner: [104_485, 144_864], outer: [98_602, 139_041], fringe: [95_836, 136_298] },
  'Head (Group 8)': { none: [104_059, 148_829], inner: [114_189, 158_863], outer: [108_311, 153_042], fringe: [105_536, 150_301] },
}

// England from 1 September 2027: STPCD 2026 Annex 5, Tables 14, 15 and 20 (a further 3%).
const MAIN_2027: Record<string, number[]> = {
  none: [35_092, 37_124, 39_552, 42_170, 44_835, 48_349],
  inner: [42_981, 45_025, 47_161, 49_400, 52_186, 55_755],
  outer: [40_372, 42_484, 44_706, 47_044, 49_892, 53_809],
  fringe: [36_671, 38_777, 41_179, 43_789, 46_423, 49_934],
}
const UPPER_2027: Record<string, number[]> = {
  none: [50_609, 52_485, 54_421],
  inner: [61_440, 64_459, 66_625],
  outer: [55_669, 57_729, 59_864],
  fringe: [52_144, 54_016, 55_958],
}
const HEADS_2027: Record<string, [number, number][]> = {
  none: [[62_438, 83_072], [65_599, 89_400], [70_752, 96_217], [76_042, 103_553], [83_901, 114_208], [90_294, 125_975], [97_180, 138_880], [107_181, 153_294]],
  inner: [[72_877, 93_407], [76_039, 99_736], [81_185, 106_554], [86_479, 113_879], [94_342, 124_544], [100_733, 136_310], [107_620, 149_210], [117_615, 163_629]],
  outer: [[66_818, 87_411], [69_979, 93_741], [75_129, 100_553], [80_417, 107_885], [88_287, 118_548], [94_679, 130_311], [101_561, 143_213], [111_561, 157_634]],
  fringe: [[63_966, 84_582], [67_121, 90_922], [72_275, 97_732], [77_570, 105_059], [85_428, 115_724], [91_828, 127_490], [98_712, 140_387], [108_703, 154_811]],
}
// Wales from 1 September 2026: STPC(W)D 2026, core pay scale (C1 to C8, formerly M2 to U3) and headteacher groups.
const WALES_CORE = [34_912, 37_717, 40_623, 43_821, 48_226, 49_995, 51_849, 53_760]
const WALES_HEADS: [number, number][] = [[61_683, 82_064], [64_804, 88_316], [69_895, 95_051], [75_120, 102_296], [82_883, 112_821], [89_200, 124_447], [96_001, 137_195], [105_880, 151_434]]
// Scotland from 1 August 2026: SNCT Handbook Appendix 2.1 after the 3.25% uplift in circular SNCT 25/106.
const SCOTLAND_MAIN = [36_159, 43_383, 45_843, 48_504, 51_582, 54_453]
const SCOTLAND_PRINCIPAL = [59_367, 61_818, 64_290, 66_759, 69_231, 71_694, 74_154, 76_617]
const SCOTLAND_HEADS = [67_332, 69_402, 71_694, 74_154, 76_617, 78_696, 80_985, 83_268, 85_530, 87_810, 91_605, 95_328, 98_904, 102_435, 106_224, 111_078, 114_942, 119_649, 124_365]
// Northern Ireland from 1 September 2025, the latest award agreed: Department of Education Circular 2026/07.
const NI_MAIN = [32_916, 35_185, 37_809, 40_700, 43_830]
const NI_UPPER = [47_390, 49_104, 50_876]
const NI_HEADS: [number, number][] = [[58_491, 78_223], [61_398, 84_099], [66_135, 90_427], [70_998, 97_238], [78_223, 107_133], [84_099, 118_058], [90_427, 130_040], [99_622, 143_422]]

const PLACES = {
  england: 'England, from Sept 2026',
  england2027: 'England, from Sept 2027',
  wales: 'Wales, from Sept 2026',
  scotland: 'Scotland, from Aug 2026',
  ni: 'N. Ireland, from Sept 2025',
} as const
type Place = keyof typeof PLACES

/** A scale is either a list of points or a set of minimum to maximum ranges, one per headteacher group. */
interface Scale { name: string; points?: [string, number][]; ranges?: [string, [number, number]][] }
const named = (values: number[], label: (i: number) => string) => values.map((v, i) => [label(i), v] as [string, number])
const groups = (values: [number, number][]) => values.map((v, i) => [`Head (Group ${i + 1})`, v] as [string, [number, number]])

export function scalesFor(place: Place, area: string): Scale[] {
  if (place === 'england') return [
    { name: 'Main Pay Scale (M1-M6)', points: named(LONDON_MAIN[area] ?? MAIN_SCALE, (i) => `M${i + 1}`) },
    { name: 'Upper Pay Scale (UPS1-3)', points: named(LONDON_UPPER[area] ?? UPPER_SCALE, (i) => `UPS${i + 1}`) },
    { name: 'Headteacher', ranges: Object.entries(LEADERSHIP).map(([k, v]) => [k, v[area] ?? v.none]) },
  ]
  if (place === 'england2027') return [
    { name: 'Main Pay Scale (M1-M6)', points: named(MAIN_2027[area] ?? MAIN_2027.none, (i) => `M${i + 1}`) },
    { name: 'Upper Pay Scale (UPS1-3)', points: named(UPPER_2027[area] ?? UPPER_2027.none, (i) => `UPS${i + 1}`) },
    { name: 'Headteacher', ranges: groups(HEADS_2027[area] ?? HEADS_2027.none) },
  ]
  if (place === 'wales') return [
    { name: 'Core Pay Scale (C1-C8)', points: named(WALES_CORE, (i) => `C${i + 1} (${i < 5 ? `M${i + 2}` : `U${i - 4}`})`) },
    { name: 'Headteacher', ranges: groups(WALES_HEADS) },
  ]
  if (place === 'scotland') return [
    { name: 'Main Grade', points: named(SCOTLAND_MAIN, (i) => (i === 0 ? '0 (probationer)' : `Point ${i}`)) },
    { name: 'Principal Teacher', points: named(SCOTLAND_PRINCIPAL, (i) => `Point ${i + 1}`) },
    { name: 'Depute Head and Head', points: named(SCOTLAND_HEADS, (i) => `Point ${i + 1}`) },
  ]
  return [
    { name: 'Main Pay Scale (M2-M6)', points: named(NI_MAIN, (i) => `M${i + 2}`) },
    { name: 'Upper Pay Scale (UPS1-3)', points: named(NI_UPPER, (i) => `UPS${i + 1}`) },
    { name: 'Principal', ranges: groups(NI_HEADS).map(([k, v]) => [k.replace('Head', 'Principal'), v]) },
  ]
}

// Member contribution tiers from 1 April 2026, as [first pound of the next tier, rate], on the salary actually paid.
// England and Wales: teacherspensions.co.uk. Scotland: SPPA circular 2026/03. NI: Department of Education Circular 2026/11.
type Tiers = [number, number][]
const TPS_TIERS: Tiers = [[36_199, 0.074], [48_728, 0.089], [57_777, 0.099], [76_573, 0.105], [104_414, 0.116], [Infinity, 0.12]]
const NITPS_TIERS: Tiers = [[36_199, 0.074], [48_728, 0.0887], [57_777, 0.099], [76_573, 0.1052], [104_414, 0.1165], [Infinity, 0.1206]]
const STPS_TIERS: Tiers = [[36_196, 0.0735], [48_725, 0.0888], [57_776, 0.099], [67_976, 0.1061], [92_694, 0.1173], [Infinity, 0.1214]]

export function takeHomeFor(place: Place, salary: number, plan: PlanId = 'none') {
  const tiers = place === 'scotland' ? STPS_TIERS : place === 'ni' ? NITPS_TIERS : TPS_TIERS
  const pensionRate = tiers.find(([to]) => salary < to)![1]
  const pension = salary * pensionRate
  // Net-pay arrangement: the pension comes off before income tax (automatic relief). NI and student loans use full pay.
  const tax = incomeTaxFor(place === 'scotland' ? 'scotland' : 'ruk', Math.max(0, salary - pension))
  const ni = salary <= 12_570 ? 0 : (Math.min(salary, 50_270) - 12_570) * 0.08 + Math.max(0, salary - 50_270) * 0.02
  const loan = studentLoan(salary, plan)
  const takeHome = salary - tax - ni - pension - loan
  return { salary, tax, ni, pension, pensionRate, loan, takeHome, monthly: takeHome / 12 }
}

/** Heads are in groups 1 to 8 in England, Wales and Northern Ireland, under two names; M1-M6 and M2-M6 are both the main scale */
const kindOf = (s: Scale) => (s.ranges ? 'Head' : s.name.split(' (')[0])

const fieldClass = 'w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring'

export default function TeacherPayCalculator() {
  const [place, setPlace] = useState<Place>('england')
  const [scaleIndex, setScaleIndex] = useState(0)
  const [group, setGroup] = useState(0)
  const [rangePct, setRangePct] = useState(0)
  const [london, setLondon] = useState('none')
  const [plan, setPlan] = useState<PlanId>('none')
  const [share, setShare] = useState('100')

  const inEngland = place === 'england' || place === 'england2027'
  const scales = scalesFor(place, inEngland ? london : 'none')
  const scale = scales[Math.min(scaleIndex, scales.length - 1)]
  // Each scale keeps the point picked on it, so that this year and next, or two nations, can be compared
  const [pointText, setPoint] = useFigureFor(scale.name, (name) => (name.startsWith('Main Pay Scale (M1') ? '2' : '0'))
  const point = parseInt(pointText)
  // The same scale in the other place, or else the last one picked that it has: Scotland has no Upper Pay Scale, but the
  // way back to England must still lead to it
  const [passed, setPassed] = useState<string[]>([])
  const changePlace = (next: Place) => {
    const kinds = scalesFor(next, 'none').map(kindOf)
    const picked = [kindOf(scale), ...passed.filter((k) => k !== kindOf(scale))]
    setPassed(picked)
    setPlace(next)
    setScaleIndex(Math.max(0, kinds.indexOf(picked.find((k) => kinds.includes(k)) ?? '')))
  }
  const typedShare = parseFloat(share)
  const shareOk = typedShare > 0 && typedShare <= 100
  let fullTime = 0
  if (scale.points) fullTime = scale.points[Math.min(point, scale.points.length - 1)][1]
  else if (scale.ranges) {
    const [min, max] = scale.ranges[group][1]
    fullTime = min + (max - min) * (rangePct / 100)
  }
  const salary = shareOk ? (fullTime * typedShare) / 100 : fullTime
  const result = useMemo(() => takeHomeFor(place, salary, plan), [place, salary, plan])
  const pensionName = place === 'scotland' ? "Scottish Teachers' Pension" : place === 'ni' ? "NI Teachers' Pension" : "Teachers' Pension"

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div><label className="block text-sm font-medium mb-2">Where You Teach</label><select value={place} onChange={(e) => changePlace(e.target.value as Place)} className={fieldClass} aria-label="Where You Teach">{Object.entries(PLACES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></div>
        <div><label className="block text-sm font-medium mb-2">Pay Scale</label><select value={scales.indexOf(scale)} onChange={(e) => setScaleIndex(parseInt(e.target.value))} className={fieldClass} aria-label="Pay Scale">{scales.map((x, i) => <option key={x.name} value={i}>{x.name}</option>)}</select></div>
        {scale.points ? (
          <div><label className="block text-sm font-medium mb-2">Pay Point</label><select value={Math.min(point, scale.points.length - 1)} onChange={(e) => setPoint(e.target.value)} className={fieldClass} aria-label="Pay Point">{scale.points.map(([label], i) => <option key={label} value={i}>{label}</option>)}</select></div>
        ) : (
          <><div><label className="block text-sm font-medium mb-2">School Group</label><select value={group} onChange={(e) => setGroup(parseInt(e.target.value))} className={fieldClass} aria-label="School Group">{scale.ranges!.map(([label], i) => <option key={label} value={i}>{label}</option>)}</select></div>
          <div><label className="block text-sm font-medium mb-2">Point in Range ({rangePct}%)</label><input type="range" min="0" max="100" value={rangePct} onChange={(e) => setRangePct(parseInt(e.target.value))} className="w-full mt-3" aria-label="Point in Range (%)" /></div></>
        )}
        {inEngland && <div><label className="block text-sm font-medium mb-2">London</label><select value={london} onChange={(e) => setLondon(e.target.value)} className={fieldClass} aria-label="London"><option value="none">Rest of England</option><option value="inner">Inner London</option><option value="outer">Outer London</option><option value="fringe">London Fringe</option></select></div>}
        <div><label className="block text-sm font-medium mb-2">Share of Full Time (%)</label><input type="number" min="1" max="100" value={share} onChange={(e) => setShare(e.target.value)} className={fieldClass} aria-label="Share of Full Time (%)" />{!shareOk && <p className="text-xs text-destructive mt-1">Enter 1 to 100. Full-time pay is shown.</p>}</div>
        <div><label className="block text-sm font-medium mb-2">Student Loan</label><select value={plan} onChange={(e) => setPlan(e.target.value as PlanId)} className={fieldClass} aria-label="Student Loan">{Object.entries(STUDENT_LOAN_PLANS).map(([k, v]) => <option key={k} value={k}>{v.name}</option>)}</select></div>
      </div>

      <div className="space-y-4 animate-fade-in-up">
        <div className="rounded-2xl bg-primary/10 p-6 text-center">
          <p className="text-sm text-muted-foreground">Annual Salary</p>
          <p className="text-3xl font-bold text-primary mt-1">{formatCurrency(result.salary)}</p>
          <p className="text-sm text-muted-foreground mt-1">Take home{plan === 'none' ? ' before any student loan' : ' after student loan'}: {formatCurrency(result.monthly)}/month</p>
        </div>
        <table className="w-full text-sm">
          <tbody>
            <tr className="border-b border-border/50"><td className="py-2">Gross Salary</td><td className="text-right tabular-nums font-medium">{formatCurrency(result.salary)}</td></tr>
            <tr className="border-b border-border/50"><td className="py-2 text-destructive">Income Tax{place === 'scotland' ? ' (Scottish rates)' : ''}</td><td className="text-right tabular-nums text-destructive">-{formatCurrency(result.tax)}</td></tr>
            <tr className="border-b border-border/50"><td className="py-2 text-destructive">National Insurance</td><td className="text-right tabular-nums text-destructive">-{formatCurrency(result.ni)}</td></tr>
            <tr className="border-b border-border/50"><td className="py-2">{pensionName} ({(result.pensionRate * 100).toFixed(2).replace(/0$/, '')}%)</td><td className="text-right tabular-nums">-{formatCurrency(result.pension)}</td></tr>
            {plan !== 'none' && <tr className="border-b border-border/50"><td className="py-2">Student Loan</td><td className="text-right tabular-nums">-{formatCurrency(result.loan)}</td></tr>}
            <tr className="font-semibold"><td className="py-2 text-primary">Take-Home{plan === 'none' ? ' (before student loan)' : ''}</td><td className="text-right tabular-nums text-primary">{formatCurrency(result.takeHome)}</td></tr>
          </tbody>
        </table>
        <p className="text-xs text-muted-foreground">State school scales. Tax, National Insurance, pension tiers and student loan thresholds are for 2026/27{place === 'england2027' ? ', so take-home on the September 2027 scale is an estimate' : ''}.{place === 'ni' ? ' No 2026/27 award had been published for Northern Ireland when this was checked in December 2026, so the scale from 1 September 2025 still applies.' : ''} The tool assumes you live in the nation where you teach. A responsibility payment or allowance is extra.</p>
      </div>
    </div>
  )
}
