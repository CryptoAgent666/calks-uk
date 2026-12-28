import { useState, useMemo } from 'react'
import { formatCurrency } from '@/utils'
import { buyerLegalFee, LEASEHOLD_EXTRA, registrationFee, SALE_CONVEYANCING, SEARCHES } from '@/data/moving-costs'

type MatterType = 'conveyancing_buy' | 'conveyancing_sell' | 'divorce' | 'will' | 'probate' | 'employment'

// Solicitor fees here are the site's rough estimates, not official or survey figures.
// Conveyancing uses the same figures as the moving cost and home buying calculators (moving-costs.ts), which include VAT.
const MATTERS: Record<MatterType, { name: string; baseFee: number; description: string }> = {
  conveyancing_buy: { name: 'Conveyancing (Buying)', baseFee: 0, description: 'Legal fees for purchasing a property' },
  conveyancing_sell: { name: 'Conveyancing (Selling)', baseFee: 0, description: 'Legal fees for selling a property' },
  divorce: { name: 'Divorce (uncontested)', baseFee: 700, description: 'No-fault divorce proceedings' },
  will: { name: 'Simple Will', baseFee: 250, description: 'Standard single will' },
  probate: { name: 'Probate Application', baseFee: 2500, description: 'Flat estimate for a simple estate: grant of probate + estate administration' },
  employment: { name: 'Employment Tribunal', baseFee: 10000, description: 'Simple unfair dismissal claim taken to a hearing, before any barrister' },
}

const DIVORCE_COURT_FEE = 628 // gov.uk/divorce
const PROBATE_FEE = 526 // estates over £5,000 (gov.uk/applying-for-probate/fees)
const PROBATE_FEE_THRESHOLD = 5_000
const BANK_TRANSFER_ESTIMATE = 40 // rough estimate
const SALE_DISBURSEMENTS_ESTIMATE = 100 // rough estimate
const TRIBUNAL_EXPENSES_ESTIMATE = 200 // rough allowance; a tribunal claim itself carries no fee (gov.uk/employment-tribunals)

/** The legal fee before VAT. */
function conveyancingFee(selling: boolean, propertyValue: number, leasehold: boolean) {
  const withVat = (selling ? SALE_CONVEYANCING - SALE_DISBURSEMENTS_ESTIMATE : buyerLegalFee(propertyValue)) + (leasehold ? LEASEHOLD_EXTRA : 0)
  return withVat / 1.2
}

function getDisbursements(matter: MatterType, propertyValue: number, estateValue: number) {
  switch (matter) {
    case 'conveyancing_buy':
      return [
        { label: 'Land Registry fee (online)', amount: registrationFee('england', propertyValue, false) },
        { label: 'Searches (rough estimate)', amount: SEARCHES },
        { label: 'Bank transfer fee (rough estimate)', amount: BANK_TRANSFER_ESTIMATE },
      ]
    case 'conveyancing_sell':
      return [{ label: 'Title copies and bank transfer (rough estimate)', amount: SALE_DISBURSEMENTS_ESTIMATE }]
    case 'divorce':
      return [{ label: 'Court fee (England and Wales)', amount: DIVORCE_COURT_FEE }]
    case 'probate':
      return [{ label: 'Probate fee (England and Wales)', amount: estateValue > PROBATE_FEE_THRESHOLD ? PROBATE_FEE : 0 }]
    case 'employment':
      return [{ label: 'Witness and other expenses (rough allowance)', amount: TRIBUNAL_EXPENSES_ESTIMATE }]
    default:
      return []
  }
}

function calculate(matter: MatterType, propertyValue: number, estateValue: number, leasehold: boolean) {
  const info = MATTERS[matter]
  const fee = matter.startsWith('conveyancing') ? conveyancingFee(matter === 'conveyancing_sell', propertyValue, leasehold) : info.baseFee
  const vat = fee * 0.20 // VAT on the solicitor's fee only, not on the disbursements listed
  const items = getDisbursements(matter, propertyValue, estateValue)
  const disbursements = items.reduce((sum, item) => sum + item.amount, 0)
  const total = fee + vat + disbursements

  return { fee, vat, items, disbursements, total, info }
}

const NOTES: Record<MatterType, string> = {
  conveyancing_buy: 'Solicitor fee, searches and bank transfer fee are estimates. The HomeOwners Alliance puts the average buyer at £1,509 with VAT, searches and registration (December 2026), so this leaves some room. The Land Registry fee is the HM Land Registry online rate for a transfer of a whole registered title in England and Wales. In Scotland and Northern Ireland the registration fees differ and the seller provides the searches, so use the home buying cost calculator there. Stamp Duty is separate.',
  conveyancing_sell: 'One flat estimate at any price, close to the averages published for sellers: £929 (HomeOwners Alliance) and £1,023 (Compare My Move), VAT and disbursements included. In Scotland and Northern Ireland the seller also pays for the property searches, about £180, which is not in the total. Above £500,000 expect more: the HomeOwners Alliance gives £1,150 to £1,800 or higher. A leasehold seller also pays the managing agent £300 to £800 for an information pack, which is not in the total.',
  divorce: 'The solicitor fee is set from fixed fees that firms publish, £600 to £900 with VAT in 2026, for a divorce with no dispute over money or children. The court fee is the one for England and Wales. In Scotland a simplified divorce costs £156 in the sheriff court and an ordinary one £191 to start. In Northern Ireland the county court fees come to £856: £326 for the petition, £407 to set it down and £123 for the final certificate.',
  will: 'The estimate is £300 with VAT. In a Which? survey of May 2025, people who used a lawyer to write their will paid £328 on average.',
  probate: 'The solicitor fee is one flat rough estimate for a simple estate, £3,000 with VAT, and does not rise with the value you enter. The average spent on professional fees to administer an estate was £2,635 in the SunLife Cost of Dying report 2026. Some firms charge a percentage of the estate instead, which can cost far more on a large estate. The estate value only decides the GOV.UK application fee: £526 over £5,000 and nothing at or below it, in England and Wales. Confirmation in Scotland is free up to £50,000, £351 up to £250,000 and £705 above. A Northern Ireland grant is free up to £10,000 and £326 above, plus £81 if you apply without a solicitor.',
  employment: 'The solicitor fee is set from price lists read in December 2026 for a simple unfair dismissal claim: £6,000 to £14,000 plus VAT at Rothera Bray and £9,000 to £12,000 plus VAT at Stephens Scown. A barrister for the hearing is extra, about £1,500 to £3,500 plus VAT for the first day. Paying for less help costs less: in a 2018 government survey, claimants who paid for advice or representation paid a median of £2,500. The £200 for expenses is a rough allowance. There is no fee to make an employment tribunal claim.',
}

export default function SolicitorFeeCalculator() {
  const [matter, setMatter] = useState<MatterType>('conveyancing_buy')
  const [value, setValue] = useState('300000')
  const [estate, setEstate] = useState('300000')
  const [leasehold, setLeasehold] = useState(false)

  // Figures only: "300k" gets the prompt below, not an estimate for a £300 home
  const amount = (text: string) => { const plain = text.replace(/[£,\s]/g, ''); return /^\d+(\.\d*)?$/.test(plain) ? Number(plain) : 0 }
  const v = amount(value)
  const e = amount(estate)
  const result = useMemo(() => calculate(matter, v, e, leasehold), [matter, v, e, leasehold])
  const isConveyancing = matter.startsWith('conveyancing')
  const isProbate = matter === 'probate'
  const ready = isConveyancing ? v > 0 : isProbate ? e > 0 : true

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div><label className="block text-sm font-medium mb-2">Legal Matter</label><select value={matter} onChange={(ev) => setMatter(ev.target.value as MatterType)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring" aria-label="Legal Matter">{Object.entries(MATTERS).map(([k,m]) => <option key={k} value={k}>{m.name}</option>)}</select></div>
        {isConveyancing && <div><label className="block text-sm font-medium mb-2">Property Value</label><div className="relative"><span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">£</span><input type="text" inputMode="numeric" value={value} onChange={(ev) => setValue(ev.target.value)} className="w-full rounded-xl border border-input bg-background px-8 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Property Value" /></div></div>}
        {isProbate && <div><label className="block text-sm font-medium mb-2">Estate Value</label><div className="relative"><span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">£</span><input type="text" inputMode="numeric" value={estate} onChange={(ev) => setEstate(ev.target.value)} className="w-full rounded-xl border border-input bg-background px-8 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Estate Value" /></div></div>}
      </div>
      {isConveyancing && <label className="flex items-center gap-3 cursor-pointer"><input type="checkbox" checked={leasehold} onChange={(ev) => setLeasehold(ev.target.checked)} className="h-5 w-5 rounded border-border" /><span className="text-sm">The property is leasehold (about £{LEASEHOLD_EXTRA} more)</span></label>}

      {!ready && <p className="text-sm text-muted-foreground">Enter the value in figures, such as 300,000, to see the estimate.</p>}
      {ready && (
        <div className="space-y-4 animate-fade-in-up">
          <div className="rounded-2xl bg-primary/10 p-6 text-center">
            <p className="text-sm text-muted-foreground">{result.info.name}</p>
            <p className="text-3xl font-bold text-primary mt-1">{formatCurrency(result.total)}</p>
            <p className="text-sm text-muted-foreground mt-1">{result.info.description}</p>
          </div>
          <table className="w-full text-sm">
            <tbody>
              <tr className="border-b border-border/50"><td className="py-2">Solicitor Fee (rough estimate)</td><td className="text-right tabular-nums">{formatCurrency(result.fee)}</td></tr>
              <tr className="border-b border-border/50"><td className="py-2">VAT (20%)</td><td className="text-right tabular-nums">{formatCurrency(result.vat)}</td></tr>
              {result.items.map((item) => <tr key={item.label} className="border-b border-border/50"><td className="py-2">{item.label}</td><td className="text-right tabular-nums">{formatCurrency(item.amount)}</td></tr>)}
              <tr className="font-semibold"><td className="py-2">Total</td><td className="text-right tabular-nums text-primary">{formatCurrency(result.total)}</td></tr>
            </tbody>
          </table>
          <div className="rounded-xl border border-border p-4 text-sm text-muted-foreground">
            <p>{NOTES[matter]} Actual costs vary by location, complexity and firm, so get quotes from several solicitors.</p>
          </div>
        </div>
      )}
    </div>
  )
}
