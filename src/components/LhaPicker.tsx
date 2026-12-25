import { formatCurrency } from '@/utils'
import { LHA_AREAS, LHA_NATIONS, LHA_SIZES, LHA_YEAR, lhaMonthly, lhaWeekly } from '@/data/lha-rates'

const selectClass = 'w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring'

/** Looks up a private renter's Local Housing Allowance from the area and the bedrooms they are allowed. */
export default function LhaPicker({ area, size, onChange }: { area: string; size: number; onChange: (area: string, size: number) => void }) {
  return (
    <div className="rounded-xl border border-border p-4 space-y-3">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label className="block text-sm font-medium mb-2">LHA area, private renters</label>
          <select value={area} onChange={(e) => onChange(e.target.value, size)} className={selectClass} aria-label="LHA area, private renters">
            <option value="">Choose your area</option>
            {LHA_NATIONS.map((nation) => (
              <optgroup key={nation} label={nation}>
                {LHA_AREAS[nation].map((name) => <option key={name} value={name}>{name}</option>)}
              </optgroup>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-sm font-medium mb-2">Bedrooms you are allowed</label>
          <select value={size} onChange={(e) => onChange(area, parseInt(e.target.value))} className={selectClass} aria-label="Bedrooms you are allowed">
            {LHA_SIZES.map((label, i) => <option key={label} value={i}>{label}</option>)}
          </select>
        </div>
      </div>
      {area && (
        <p className="text-sm">LHA {LHA_YEAR} for {area}, {LHA_SIZES[size].toLowerCase()}: <strong>{formatCurrency(lhaWeekly(area, size))} a week</strong>, {formatCurrency(lhaMonthly(area, size))} a month</p>
      )}
      <p className="text-xs text-muted-foreground">
        Not sure of your area? <a href="https://lha-direct.voa.gov.uk/search.aspx" target="_blank" rel="noopener" className="text-primary underline">Search by postcode on GOV.UK</a> (England). Count one bedroom for a couple, for each other person aged 16 or over, for two children under 16 of the same sex, for two children under 10, and for any other child, up to four. Under 35 with no partner or children, the rate is usually for a shared room.
      </p>
    </div>
  )
}
