import { useState, useEffect, useRef, useCallback } from 'react'
import SearchField from './SearchField'

export default function HeaderSearch() {
  const [open, setOpen] = useState(false)
  const panelRef = useRef<HTMLDivElement>(null)
  const buttonRef = useRef<HTMLButtonElement>(null)

  const openSearch = useCallback(() => setOpen(true), [])
  const close = useCallback(() => setOpen(false), [])

  // Esc closes; Cmd/Ctrl+K toggles from anywhere
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        open ? close() : openSearch()
      } else if (e.key === 'Escape' && open) {
        close()
        buttonRef.current?.focus()
      }
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [open, close, openSearch])

  // Click outside closes
  useEffect(() => {
    if (!open) return
    const onClick = (e: MouseEvent) => {
      if (panelRef.current && !panelRef.current.contains(e.target as Node)) close()
    }
    document.addEventListener('mousedown', onClick)
    return () => document.removeEventListener('mousedown', onClick)
  }, [open, close])

  return (
    <div ref={panelRef}>
      <button
        ref={buttonRef}
        onClick={() => (open ? close() : openSearch())}
        aria-label="Search calculators"
        aria-expanded={open}
        className="inline-flex items-center gap-2 h-11 px-3 rounded-lg text-sm font-medium text-muted-foreground hover:text-foreground hover:bg-accent transition-colors"
      >
        <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="11" cy="11" r="8" /><path d="m21 21-4.3-4.3" />
        </svg>
        <span className="hidden md:inline">Search</span>
        <kbd className="hidden lg:inline text-[10px] font-mono border border-border rounded px-1.5 py-0.5 text-muted-foreground">⌘K</kbd>
      </button>

      {open && (
        <div className="fixed left-0 right-0 top-16 z-50 px-4 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-2xl rounded-2xl border border-border bg-popover shadow-2xl shadow-black/20 overflow-hidden">
            <SearchField
              startOpen
              placeholder="Search calculators… (e.g. take-home pay, stamp duty)"
              inputClass="w-full bg-transparent pl-11 pr-4 py-3.5 text-base focus:outline-none border-b border-border"
              listClass=""
              icon={
                <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="absolute left-4 top-1/2 -translate-y-1/2 text-muted-foreground">
                  <circle cx="11" cy="11" r="8" /><path d="m21 21-4.3-4.3" />
                </svg>
              }
            />
          </div>
        </div>
      )}
    </div>
  )
}
