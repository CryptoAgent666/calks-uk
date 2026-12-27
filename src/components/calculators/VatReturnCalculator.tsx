import { useState, useMemo } from 'react'
import { formatCurrency } from '@/utils'

// Partial exemption de minimis limit: exempt input tax of no more than £625 a month on
// average over the return and no more than half of all input tax (VAT Regulations 1995
// reg 106; VAT Notice 706 section 11).
const DE_MINIMIS_MONTH = 625

// `servicesAbroad` and `selfAccounted` are purchases on which the buyer accounts for the VAT at 20%.
// Both go in Boxes 1, 4 and 7; only services from abroad also go in Box 6 (VAT Notice 700/12
// paragraphs 3.2, 3.5 and 4.6). Neither counts in the partial exemption sales fraction (Notice 706, 4.8).
function calculate(salesStd: number, sales5: number, salesZero: number, salesExempt: number, purchasesStd: number, purchases5: number, purchasesNoVat: number, servicesAbroad: number, selfAccounted: number, months: number) {
  const outputVatStd = salesStd * 0.20
  const outputVat5 = sales5 * 0.05
  const selfVat = (servicesAbroad + selfAccounted) * 0.20
  const totalOutputVat = outputVatStd + outputVat5 + selfVat

  const inputVatStd = purchasesStd * 0.20
  const inputVat5 = purchases5 * 0.05
  const totalInputVat = inputVatStd + inputVat5 + selfVat

  // With exempt sales, input VAT is restricted. All of it is treated as residual
  // (used for both taxable and exempt sales) and recovered by the standard method:
  // taxable sales / all sales, rounded up to the next whole percent.
  const taxableSales = salesStd + sales5 + salesZero
  const allSales = taxableSales + salesExempt
  let recoveryPct = 100
  let exemptInputVat = 0
  let deMinimis = false
  if (salesExempt > 0 && totalInputVat > 0) {
    recoveryPct = Math.min(100, Math.ceil((taxableSales / allSales) * 100 - 1e-9))
    exemptInputVat = totalInputVat * (1 - recoveryPct / 100)
    deMinimis = exemptInputVat <= DE_MINIMIS_MONTH * months && exemptInputVat <= totalInputVat / 2
  }
  const reclaimableInputVat = deMinimis ? totalInputVat : totalInputVat - exemptInputVat
  const partialExemption = salesExempt > 0 && totalInputVat > 0

  // VAT return boxes. Box 2 is VAT on goods brought into Northern Ireland from the EU.
  const box1 = totalOutputVat
  const box2 = 0
  const box3 = box1 + box2
  const box4 = reclaimableInputVat
  const box5 = box3 - box4
  const box6 = Math.floor(allSales + servicesAbroad)
  const box7 = Math.floor(purchasesStd + purchases5 + purchasesNoVat + servicesAbroad + selfAccounted)

  const vatDue = box5
  const isRefund = vatDue < 0

  return { outputVatStd, outputVat5, totalOutputVat, inputVatStd, inputVat5, totalInputVat, reclaimableInputVat, exemptInputVat, recoveryPct, deMinimis, partialExemption, selfVat, box1, box2, box3, box4, box5, box6, box7, vatDue, isRefund }
}

// Defined at module level: a component declared inside render is remounted on every
// keystroke, which drops focus after each digit.
const Input = ({ label, value, onChange, hint }: { label: string; value: string; onChange: (v: string) => void; hint?: string }) => (
  <div><label className="block text-sm font-medium mb-2">{label}</label><div className="relative"><span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">£</span><input type="text" inputMode="numeric" value={value} onChange={(e) => onChange(e.target.value)} aria-label={label} placeholder="0" className="w-full rounded-xl border border-input bg-background px-8 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring" /></div>{hint && <p className="text-xs text-muted-foreground mt-1">{hint}</p>}</div>
)

export default function VatReturnCalculator() {
  const [salesStd, setSalesStd] = useState('')
  const [sales5, setSales5] = useState('0')
  const [salesZero, setSalesZero] = useState('0')
  const [salesExempt, setSalesExempt] = useState('0')
  const [purchStd, setPurchStd] = useState('')
  const [purch5, setPurch5] = useState('0')
  const [purchNoVat, setPurchNoVat] = useState('0')
  const [abroad, setAbroad] = useState('0')
  const [selfAcc, setSelfAcc] = useState('0')
  const [months, setMonths] = useState('3')

  const limit = DE_MINIMIS_MONTH * Number(months)
  const result = useMemo(() => calculate(parseFloat(salesStd.replace(/[£,\s]/g, ''))||0, parseFloat(sales5.replace(/[£,\s]/g, ''))||0, parseFloat(salesZero.replace(/[£,\s]/g, ''))||0, parseFloat(salesExempt.replace(/[£,\s]/g, ''))||0, parseFloat(purchStd.replace(/[£,\s]/g, ''))||0, parseFloat(purch5.replace(/[£,\s]/g, ''))||0, parseFloat(purchNoVat.replace(/[£,\s]/g, ''))||0, parseFloat(abroad.replace(/[£,\s]/g, ''))||0, parseFloat(selfAcc.replace(/[£,\s]/g, ''))||0, Number(months)), [salesStd, sales5, salesZero, salesExempt, purchStd, purch5, purchNoVat, abroad, selfAcc, months])


  return (
    <div className="space-y-6">
      <h3 className="text-sm font-semibold">Sales (Output VAT)</h3>
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <Input label="Standard Rate (20%)" value={salesStd} onChange={setSalesStd} hint="Net amount excl. VAT" />
        <Input label="Reduced Rate (5%)" value={sales5} onChange={setSales5} />
        <Input label="Zero Rated" value={salesZero} onChange={setSalesZero} hint="Also UK reverse charge sales, where your customer accounts for the VAT" />
        <Input label="Exempt" value={salesExempt} onChange={setSalesExempt} />
      </div>
      {(parseFloat(salesExempt.replace(/[£,\s]/g, '')) || 0) > 0 && (
        <div><label className="block text-sm font-medium mb-2">This Return Covers</label><select value={months} onChange={(e) => setMonths(e.target.value)} aria-label="This Return Covers" className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"><option value="1">1 month</option><option value="3">3 months</option><option value="12">12 months</option></select><p className="text-xs text-muted-foreground mt-1">Sets the partial exemption limit: £625 for each month</p></div>
      )}

      <h3 className="text-sm font-semibold">Purchases (Input VAT)</h3>
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
        <Input label="Standard Rate (20%)" value={purchStd} onChange={setPurchStd} hint="Net amount excl. VAT" />
        <Input label="Reduced Rate (5%)" value={purch5} onChange={setPurch5} />
        <Input label="Zero-Rated or Exempt" value={purchNoVat} onChange={setPurchNoVat} hint="No VAT; counts in Box 7 only" />
      </div>

      <h3 className="text-sm font-semibold">Purchases Where You Account for the VAT (20%)</h3>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <Input label="Services from Abroad (reverse charge)" value={abroad} onChange={setAbroad} hint="Such as software or advertising billed without UK VAT. Boxes 1, 4, 6 and 7" />
        <Input label="Goods Imported with Postponed VAT, or UK Reverse Charge Work" value={selfAcc} onChange={setSelfAcc} hint="The value without VAT. If you only have the VAT figure from your postponed import VAT statement, multiply it by 5. Boxes 1, 4 and 7" />
      </div>

      <div className="space-y-4 animate-fade-in-up">
        <div className={`rounded-2xl p-6 text-center ${result.isRefund ? 'bg-green-100 dark:bg-green-950' : 'bg-destructive/10'}`}>
          <p className="text-sm text-muted-foreground">{result.isRefund ? 'VAT Refund Due to You' : 'VAT to Pay to HMRC'}</p>
          <p className={`text-3xl font-bold mt-1 ${result.isRefund ? 'text-green-700 dark:text-green-400' : 'text-destructive'}`}>{formatCurrency(Math.abs(result.vatDue))}</p>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div className="rounded-xl bg-destructive/10 p-4 text-center"><p className="text-xs text-muted-foreground">Output VAT (Box 1)</p><p className="text-lg font-bold text-destructive">{formatCurrency(result.totalOutputVat)}</p></div>
          <div className="rounded-xl bg-green-100 dark:bg-green-950 p-4 text-center"><p className="text-xs text-muted-foreground">Input VAT (you reclaim)</p><p className="text-lg font-bold text-green-700 dark:text-green-400">{formatCurrency(result.reclaimableInputVat)}</p></div>
        </div>
        {result.partialExemption && (
          <p className="rounded-xl border border-border p-3 text-sm">
            {result.deMinimis
              ? `Partial exemption: exempt input VAT of ${formatCurrency(result.exemptInputVat)} is within the de minimis limit (${formatCurrency(limit)} for this return and no more than half of all input VAT), so all ${formatCurrency(result.totalInputVat)} is reclaimable.`
              : `Partial exemption: standard method, ${result.recoveryPct}% of input VAT reclaimable (taxable sales ÷ all sales, rounded up); ${formatCurrency(result.exemptInputVat)} relates to exempt sales and is not reclaimable.`}
          </p>
        )}
        <table className="w-full text-sm">
          <tbody>
            <tr className="border-b border-border/50"><td className="py-2">Box 1: VAT due on sales{result.selfVat > 0 ? ' and on purchases where you account for the VAT' : ''}</td><td className="text-right tabular-nums">{formatCurrency(result.box1)}</td></tr>
            <tr className="border-b border-border/50"><td className="py-2">Box 2: VAT on goods from the EU to Northern Ireland</td><td className="text-right tabular-nums">{formatCurrency(result.box2)}</td></tr>
            <tr className="border-b border-border/50"><td className="py-2">Box 3: Total VAT due (Box 1 + Box 2)</td><td className="text-right tabular-nums">{formatCurrency(result.box3)}</td></tr>
            <tr className="border-b border-border/50"><td className="py-2">Box 4: VAT reclaimed on purchases</td><td className="text-right tabular-nums">{formatCurrency(result.box4)}</td></tr>
            <tr className="border-b border-border font-medium"><td className="py-2">Box 5: Net VAT to {result.isRefund ? 'reclaim from' : 'pay to'} HMRC (difference between Boxes 3 and 4)</td><td className="text-right tabular-nums">{formatCurrency(Math.abs(result.box5))}</td></tr>
            <tr className="border-b border-border/50"><td className="py-2">Box 6: Total sales excl. VAT, including zero-rated and exempt (whole pounds)</td><td className="text-right tabular-nums">{formatCurrency(result.box6)}</td></tr>
            <tr><td className="py-2">Box 7: Total purchases excl. VAT (whole pounds)</td><td className="text-right tabular-nums">{formatCurrency(result.box7)}</td></tr>
          </tbody>
        </table>
        <p className="text-xs text-muted-foreground">Boxes 8 and 9 (goods to and from the EU, Northern Ireland only) are not covered. If you use the Flat Rate Scheme the boxes are worked out differently. With exempt sales, all input VAT is treated as residual. Input VAT used only for taxable or only for exempt sales, a special method agreed with HMRC, simplified de minimis tests and the annual adjustment can all change the figure.</p>
      </div>
    </div>
  )
}
