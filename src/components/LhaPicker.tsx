import { formatCurrency } from '@/utils'
import { LHA_AREAS, LHA_NATIONS, LHA_SIZES, LHA_YEAR, lhaMonthly, lhaWeekly } from '@/data/lha-rates'

const selectClass = 'w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring'

/** The smallest number of bedrooms LHA allows a household with this many children and other adults (one bedroom each): the starting point until the visitor picks a size. */
export const usualLhaSize = (children: number, otherAdults = 0) => Math.min(4, 1 + Math.max(0, otherAdults) + Math.ceil(Math.max(0, children) / 2))

/**
 * Looks up a private renter's Local Housing Allowance from the area and the bedrooms they are allowed.
 * `housingBenefit`: a room in a shared home gets the shared rate at any age there, in Universal Credit only under 35.
 */
export default function LhaPicker({ area, size, onChange, housingBenefit = false }: { area: string; size: number; onChange: (area: string, size: number) => void; housingBenefit?: boolean }) {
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
        Not sure of your area? <a href="https://lha-direct.voa.gov.uk/search.aspx" target="_blank" rel="noopener" className="text-primary underline">Search by postcode on GOV.UK</a> (England) or in the <a href="/calculator/housing-benefit-calculator/#lha-rates" className="text-primary underline">Northern Ireland list</a>. Count one bedroom for a couple, for each other person aged 16 or over, for two children under 16 of the same sex, for two children under 10, and for any other child, up to four. {housingBenefit ? 'If you rent just a room in a shared home, choose Shared room, whatever your age.' : 'Under 35 with no partner, children or adult relative living with you, the rate is usually for a shared room.'}
      </p>
    </div>
  )
}
