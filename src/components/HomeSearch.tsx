import SearchField from './SearchField'

export default function HomeSearch() {
  return (
    <div className="relative text-left">
      <SearchField
        placeholder="Search calculators... (e.g. income tax, mortgage, BMI)"
        inputClass="w-full rounded-2xl border border-border bg-card pl-12 pr-4 py-4 text-base shadow-sm focus:outline-none focus:ring-2 focus:ring-ring focus:border-transparent"
        listClass="absolute top-full left-0 right-0 mt-2 rounded-xl border border-border bg-popover shadow-xl z-50 overflow-hidden"
        showDescription
        icon={
          <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="absolute left-4 top-1/2 -translate-y-1/2 text-muted-foreground">
            <circle cx="11" cy="11" r="8" /><path d="m21 21-4.3-4.3" />
          </svg>
        }
      />
    </div>
  )
}
