import { useState, useEffect, type ReactNode } from 'react'

/**
 * Tabs for a calculator page that holds more than one tool (pages merged in the
 * December 2026 clean-up, e.g. student loan repayments + total cost + paying off
 * early). The first tab is the page's own tool and renders on the server.
 *
 * The URL hash picks a tab (`#total-cost`), so the 301 from a merged page lands
 * on the right tool and a tab can be linked or shared. As with useUrlParam, the
 * hash is read after mount: reading it in the initial state would make the
 * first client render differ from the server HTML (React #418).
 */
export interface CalcTab {
  id: string
  label: string
  render: () => ReactNode
}

export default function CalcTabs({ tabs, label }: { tabs: CalcTab[]; label: string }) {
  const [active, setActive] = useState(tabs[0].id)

  useEffect(() => {
    const fromHash = () => {
      const id = window.location.hash.slice(1)
      if (!tabs.some((t) => t.id === id)) return false
      setActive(id)
      return true
    }
    // A link in the page text can open a tab too, so bring the tabs into view.
    const onHashChange = () => {
      if (fromHash()) document.getElementById(`tab-${window.location.hash.slice(1)}`)?.scrollIntoView({ block: 'center' })
    }
    fromHash()
    window.addEventListener('hashchange', onHashChange)
    return () => window.removeEventListener('hashchange', onHashChange)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const select = (id: string) => {
    setActive(id)
    const url = window.location.pathname + window.location.search + (id === tabs[0].id ? '' : `#${id}`)
    history.replaceState(null, '', url)
  }

  const current = tabs.find((t) => t.id === active) ?? tabs[0]

  return (
    <div className="space-y-6">
      <div role="tablist" aria-label={label} className="flex flex-wrap gap-2 border-b border-border pb-3">
        {tabs.map((t) => {
          const on = t.id === current.id
          return (
            <button
              key={t.id}
              id={`tab-${t.id}`}
              type="button"
              role="tab"
              aria-selected={on}
              aria-controls={`panel-${t.id}`}
              onClick={() => select(t.id)}
              className={`px-4 py-2.5 rounded-xl text-sm font-medium border transition-colors ${on ? 'bg-primary text-primary-foreground border-primary' : 'bg-muted border-border hover:bg-accent'}`}
            >
              {t.label}
            </button>
          )
        })}
      </div>
      <div role="tabpanel" id={`panel-${current.id}`} aria-labelledby={`tab-${current.id}`}>
        {current.render()}
      </div>
    </div>
  )
}
