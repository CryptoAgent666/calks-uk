import { useEffect, useId, useRef, useState } from 'react'
import { searchCalculators, type SearchItem } from '@/utils/search'

// The calculator index is imported only when the visitor turns to a search box, so the box
// itself adds little to a page and the index is fetched once.
let INDEX: SearchItem[] | null = null
async function loadIndex(): Promise<SearchItem[]> {
  INDEX ??= (await import('@/data/calculators')).CALCULATORS
  return INDEX
}

interface Props {
  placeholder: string
  inputClass: string
  icon: React.ReactNode
  /** Load the index and take the focus at once (the header panel opens on demand) */
  startOpen?: boolean
  /** Where the list goes: under the field, or over the page below it */
  listClass: string
  showDescription?: boolean
}

/** A search box with a list of calculators under it. Arrow keys move, Enter opens, Escape clears. */
export default function SearchField({ placeholder, inputClass, icon, startOpen = false, listClass, showDescription = false }: Props) {
  const [query, setQuery] = useState('')
  const [items, setItems] = useState<SearchItem[]>([])
  const [active, setActive] = useState(0)
  const [open, setOpen] = useState(true)
  const inputRef = useRef<HTMLInputElement>(null)
  const id = useId()

  const load = () => { if (items.length === 0) loadIndex().then(setItems) }
  useEffect(() => {
    if (!startOpen) return
    load()
    inputRef.current?.focus()
  }, [])

  const q = query.trim()
  const results = open && q && items.length ? searchCalculators(items, q) : []
  const nothing = open && q !== '' && items.length > 0 && results.length === 0
  const optionId = (i: number) => `${id}-option-${i}`

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown' && results.length) {
      e.preventDefault()
      setActive((a) => Math.min(a + 1, results.length - 1))
    } else if (e.key === 'ArrowUp' && results.length) {
      e.preventDefault()
      setActive((a) => Math.max(a - 1, 0))
    } else if (e.key === 'Enter' && results[active]) {
      window.location.href = `/calculator/${results[active].slug}/`
    } else if (e.key === 'Tab') {
      setOpen(false)
    } else if (e.key === 'Escape' && query && !startOpen) {
      setQuery('')
    }
  }

  return (
    <>
      <div className="relative">
        {icon}
        <input
          ref={inputRef}
          type="text"
          enterKeyHint="search"
          autoComplete="off"
          role="combobox"
          aria-label="Search calculators"
          aria-autocomplete="list"
          aria-expanded={results.length > 0}
          aria-controls={results.length > 0 ? `${id}-list` : undefined}
          aria-activedescendant={results.length > 0 ? optionId(active) : undefined}
          value={query}
          onFocus={() => { load(); setOpen(true) }}
          onChange={(e) => { load(); setOpen(true); setQuery(e.target.value); setActive(0) }}
          onKeyDown={onKeyDown}
          placeholder={placeholder}
          className={inputClass}
        />
      </div>
      <p className="sr-only" role="status">
        {results.length > 0 ? `${results.length} calculator${results.length === 1 ? '' : 's'} listed` : nothing ? 'Nothing found' : ''}
      </p>
      {results.length > 0 && (
        <div role="listbox" id={`${id}-list`} aria-label="Search results" className={listClass}>
          {results.map((c, i) => (
            <a
              key={c.slug}
              id={optionId(i)}
              role="option"
              aria-selected={i === active}
              tabIndex={-1}
              href={`/calculator/${c.slug}/`}
              onMouseEnter={() => setActive(i)}
              className={`block px-4 py-3 transition-colors border-b border-border/50 last:border-0 ${i === active ? 'bg-accent' : ''}`}
            >
              <span className="text-sm font-medium">{c.title}</span>
              {showDescription
                ? <span className="block text-xs text-muted-foreground truncate">{c.description}</span>
                : <span className="ml-2 text-xs text-muted-foreground capitalize">{c.category}</span>}
            </a>
          ))}
        </div>
      )}
      {nothing && (
        <p className={`${listClass} px-4 py-3 text-sm text-muted-foreground`}>
          Nothing found. Try the <a href="/calculators/" className="text-primary underline">full A–Z list</a>.
        </p>
      )}
    </>
  )
}
