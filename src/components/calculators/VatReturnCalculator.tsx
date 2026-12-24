import { useState, useMemo } from 'react'
import { formatCurrency } from '@/utils'

// Partial exemption de minimis limit for a quarterly return: exempt input tax of no
// more than £625 a month on average (£1,875 a quarter) and no more than half of all
// input tax (VAT Regulations 1995 reg 106; VAT Notice 706).
const DE_MINIMIS_QUARTER = 1_875

function calculate(salesStd: number, sales5: number, salesZero: number, salesExempt: number, purchasesStd: number, purchases5: number, purchasesNoVat: number) {
  const outputVatStd = salesStd * 0.20
  const outputVat5 = sales5 * 0.05
  const totalOutputVat = outputVatStd + outputVat5

  const inputVatStd = purchasesStd * 0.20
  const inputVat5 = purchases5 * 0.05
  const totalInputVat = inputVatStd + inputVat5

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
    deMinimis = exemptInputVat <= DE_MINIMIS_QUARTER && exemptInputVat <= totalInputVat / 2
  }
  const reclaimableInputVat = deMinimis ? totalInputVat : totalInputVat - exemptInputVat
  const partialExemption = salesExempt > 0 && totalInputVat > 0

  // VAT return boxes. Box 2 is VAT on goods brought into Northern Ireland from the EU.
  const box1 = totalOutputVat
  const box2 = 0
  const box3 = box1 + box2
  const box4 = reclaimableInputVat
  const box5 = box3 - box4
  const box6 = Math.floor(allSales)
  const box7 = Math.floor(purchasesStd + purchases5 + purchasesNoVat)

  const vatDue = box5
  const isRefund = vatDue < 0

  return { outputVatStd, outputVat5, totalOutputVat, inputVatStd, inputVat5, totalInputVat, reclaimableInputVat, exemptInputVat, recoveryPct, deMinimis, partialExemption, box1, box2, box3, box4, box5, box6, box7, vatDue, isRefund }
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

  const result = useMemo(() => calculate(parseFloat(salesStd.replace(/[£,\s]/g, ''))||0, parseFloat(sales5.replace(/[£,\s]/g, ''))||0, parseFloat(salesZero.replace(/[£,\s]/g, ''))||0, parseFloat(salesExempt.replace(/[£,\s]/g, ''))||0, parseFloat(purchStd.replace(/[£,\s]/g, ''))||0, parseFloat(purch5.replace(/[£,\s]/g, ''))||0, parseFloat(purchNoVat.replace(/[£,\s]/g, ''))||0), [salesStd, sales5, salesZero, salesExempt, purchStd, purch5, purchNoVat])


  return (
    <div className="space-y-6">
      <h3 className="text-sm font-semibold">Sales (Output VAT)</h3>
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <Input label="Standard Rate (20%)" value={salesStd} onChange={setSalesStd} hint="Net amount excl. VAT" />
        <Input label="Reduced Rate (5%)" value={sales5} onChange={setSales5} />
        <Input label="Zero Rated" value={salesZero} onChange={setSalesZero} />
        <Input label="Exempt" value={salesExempt} onChange={setSalesExempt} />
      </div>

      <h3 className="text-sm font-semibold">Purchases (Input VAT)</h3>
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
        <Input label="Standard Rate (20%)" value={purchStd} onChange={setPurchStd} hint="Net amount excl. VAT" />
        <Input label="Reduced Rate (5%)" value={purch5} onChange={setPurch5} />
        <Input label="Zero-Rated or Exempt" value={purchNoVat} onChange={setPurchNoVat} hint="No VAT; counts in Box 7 only" />
      </div>

      <div className="space-y-4 animate-fade-in-up">
        <div className={`rounded-2xl p-6 text-center ${result.isRefund ? 'bg-green-100 dark:bg-green-950' : 'bg-destructive/10'}`}>
          <p className="text-sm text-muted-foreground">{result.isRefund ? 'VAT Refund Due to You' : 'VAT to Pay to HMRC'}</p>
          <p className={`text-3xl font-bold mt-1 ${result.isRefund ? 'text-green-700 dark:text-green-400' : 'text-destructive'}`}>{formatCurrency(Math.abs(result.vatDue))}</p>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div className="rounded-xl bg-destructive/10 p-4 text-center"><p className="text-xs text-muted-foreground">Output VAT (you collected)</p><p className="text-lg font-bold text-destructive">{formatCurrency(result.totalOutputVat)}</p></div>
          <div className="rounded-xl bg-green-100 dark:bg-green-950 p-4 text-center"><p className="text-xs text-muted-foreground">Input VAT (you reclaim)</p><p className="text-lg font-bold text-green-700 dark:text-green-400">{formatCurrency(result.reclaimableInputVat)}</p></div>
        </div>
        {result.partialExemption && (
          <p className="rounded-xl border border-border p-3 text-sm">
            {result.deMinimis
              ? `Partial exemption: exempt input VAT of ${formatCurrency(result.exemptInputVat)} is within the de minimis limit (£1,875 a quarter and no more than half of all input VAT), so all ${formatCurrency(result.totalInputVat)} is reclaimable.`
              : `Partial exemption: standard method, ${result.recoveryPct}% of input VAT reclaimable (taxable sales ÷ all sales, rounded up); ${formatCurrency(result.exemptInputVat)} relates to exempt sales and is not reclaimable.`}
          </p>
        )}
        <table className="w-full text-sm">
          <tbody>
            <tr className="border-b border-border/50"><td className="py-2">Box 1: VAT due on sales</td><td className="text-right tabular-nums">{formatCurrency(result.box1)}</td></tr>
            <tr className="border-b border-border/50"><td className="py-2">Box 2: VAT on goods from the EU to Northern Ireland</td><td className="text-right tabular-nums">{formatCurrency(result.box2)}</td></tr>
            <tr className="border-b border-border/50"><td className="py-2">Box 3: Total VAT due (Box 1 + Box 2)</td><td className="text-right tabular-nums">{formatCurrency(result.box3)}</td></tr>
            <tr className="border-b border-border/50"><td className="py-2">Box 4: VAT reclaimed on purchases</td><td className="text-right tabular-nums">{formatCurrency(result.box4)}</td></tr>
            <tr className="border-b border-border font-medium"><td className="py-2">Box 5: Net VAT (Box 3 − Box 4)</td><td className="text-right tabular-nums">{formatCurrency(result.box5)}</td></tr>
            <tr className="border-b border-border/50"><td className="py-2">Box 6: Total sales excl. VAT, including zero-rated and exempt (whole pounds)</td><td className="text-right tabular-nums">{formatCurrency(result.box6)}</td></tr>
            <tr><td className="py-2">Box 7: Total purchases excl. VAT (whole pounds)</td><td className="text-right tabular-nums">{formatCurrency(result.box7)}</td></tr>
          </tbody>
        </table>
        <p className="text-xs text-muted-foreground">Boxes 8 and 9 (goods to and from the EU, Northern Ireland only) are not covered. With exempt sales, all input VAT is treated as residual and the de minimis limit is for a quarterly return (£625 a month on average). Input VAT used only for taxable or only for exempt sales, a special method agreed with HMRC, simplified de minimis tests and the annual adjustment can all change the figure.</p>
      </div>
    </div>
  )
}
