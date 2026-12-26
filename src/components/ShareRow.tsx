import { useState, useEffect } from 'react'
import { track, currentCalculatorSlug } from '../scripts/analytics'

/**
 * Shareable-calculation helpers.
 *
 * useUrlParam(key, fallback) — a useState that applies a query-string override
 * AFTER mount, so a shared link restores the exact calculation. Reading the URL
 * in the initial state would make the first client render differ from the
 * SSR'd HTML and trigger a React hydration mismatch (#418) — always apply URL
 * state in an effect.
 *
 * The same rule covers the "Share" button below: navigator.share exists on the
 * client but not during SSR, so it is gated behind a post-mount `mounted` flag.
 * Without it, the first client render adds a button the server HTML lacks,
 * shifting the sibling buttons and re-triggering the #418 mismatch on any
 * calculator whose result block (and thus ShareRow) renders on initial load.
 *
 * <ShareRow params={{salary, pension}} /> — "Copy link" / native share buttons
 * that encode the CURRENT inputs into the page URL on click (no history spam
 * while typing).
 */
export function useUrlParam(key: string, fallback: string): [string, React.Dispatch<React.SetStateAction<string>>] {
  const [value, setValue] = useState(fallback)
  useEffect(() => {
    const v = new URLSearchParams(window.location.search).get(key)
    // Most inputs are short numbers or ids. The longest is a year of modules ("68.5x10,…"), about 110 characters.
    if (v !== null && v !== '') setValue(v.slice(0, 300))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  return [value, setValue]
}

/**
 * Put the shareable link in the address bar without GA noticing. gtag's enhanced measurement
 * wraps window.history.replaceState and sends a page_view for every URL change, which would
 * ship the visitor's inputs (?salary=…) to GA4 and inflate page views. Calling the prototype
 * method skips that wrapper. Layout.astro also strips the query from page_location.
 */
function replaceUrlQuietly(link: string): void {
  try {
    History.prototype.replaceState.call(window.history, window.history.state, '', link)
  } catch {
    /* ignore: the link still goes to the clipboard / share sheet */
  }
}

function shareClick(method: string): void {
  track('share_click', { calculator: currentCalculatorSlug(), method })
}

function buildUrl(params: Record<string, string>): string {
  const url = new URL(window.location.href)
  url.search = ''
  for (const [k, v] of Object.entries(params)) {
    if (v !== '' && v != null) url.searchParams.set(k, v)
  }
  return url.toString()
}

export default function ShareRow({ params }: { params: Record<string, string> }) {
  // 'bar': the browser refused the clipboard, so the link is only in the address bar
  const [copied, setCopied] = useState<'' | 'link' | 'bar'>('')
  // navigator.share is client-only; reveal the Share button after mount so the
  // first client render matches the SSR HTML (see docblock — avoids React #418).
  const [mounted, setMounted] = useState(false)
  useEffect(() => setMounted(true), [])

  const copy = async () => {
    shareClick('copy_link')
    const link = buildUrl(params)
    replaceUrlQuietly(link)
    try {
      await navigator.clipboard.writeText(link)
      setCopied('link')
    } catch {
      setCopied('bar')
    }
    setTimeout(() => setCopied(''), 4000)
  }

  const share = async () => {
    shareClick('native_share')
    const link = buildUrl(params)
    replaceUrlQuietly(link)
    try {
      await navigator.share({ title: document.title, url: link })
    } catch {
      /* user dismissed the sheet */
    }
  }

  const canShare = mounted && typeof navigator !== 'undefined' && !!navigator.share

  const [embedCopied, setEmbedCopied] = useState(false)
  const copyEmbed = async () => {
    shareClick('embed')
    // /calculator/<slug>/ → /embed/<slug>/ with the current inputs baked in
    const url = new URL(buildUrl(params))
    url.pathname = url.pathname.replace('/calculator/', '/embed/')
    const title = document.title.replace(/ \| Calks\.uk$/, '')
    const code = `<iframe src="${url.toString()}" width="100%" height="640" style="border:1px solid #e2e8f0;border-radius:12px" title="${title} — Calks.uk" loading="lazy"></iframe>`
    try {
      await navigator.clipboard.writeText(code)
      setEmbedCopied(true)
      setTimeout(() => setEmbedCopied(false), 2000)
    } catch { /* clipboard unavailable */ }
  }

  return (
    <div className="flex flex-wrap items-center justify-end gap-2 pt-1 print:hidden" data-ga-ignore="">
      <button
        onClick={copy}
        className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-muted px-3 py-2 text-xs font-medium text-muted-foreground hover:text-foreground hover:bg-accent transition-colors"
        aria-label="Copy a link to this calculation"
      >
        {copied ? (
          <>
            <svg xmlns="http://www.w3.org/2000/svg" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M20 6 9 17l-5-5" /></svg>
            {copied === 'link' ? 'Copied' : 'The link is in the address bar'}
          </>
        ) : (
          <>
            <svg xmlns="http://www.w3.org/2000/svg" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71" /><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71" /></svg>
            Copy link to this calculation
          </>
        )}
      </button>
      {canShare && (
        <button
          onClick={share}
          className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-muted px-3 py-2 text-xs font-medium text-muted-foreground hover:text-foreground hover:bg-accent transition-colors"
          aria-label="Share this calculation"
        >
          <svg xmlns="http://www.w3.org/2000/svg" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8" /><polyline points="16 6 12 2 8 6" /><line x1="12" x2="12" y1="2" y2="15" /></svg>
          Share
        </button>
      )}
      <button
        onClick={() => { shareClick('print'); window.print() }}
        className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-muted px-3 py-2 text-xs font-medium text-muted-foreground hover:text-foreground hover:bg-accent transition-colors"
        aria-label="Print or save this calculation as PDF"
      >
        <svg xmlns="http://www.w3.org/2000/svg" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="6 9 6 2 18 2 18 9" /><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2" /><rect width="12" height="8" x="6" y="14" /></svg>
        Print / PDF
      </button>
      <button
        onClick={copyEmbed}
        className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-muted px-3 py-2 text-xs font-medium text-muted-foreground hover:text-foreground hover:bg-accent transition-colors"
        aria-label="Copy embed code for your website"
      >
        {embedCopied ? (
          <>
            <svg xmlns="http://www.w3.org/2000/svg" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M20 6 9 17l-5-5" /></svg>
            Copied
          </>
        ) : (
          <>
            <svg xmlns="http://www.w3.org/2000/svg" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="16 18 22 12 16 6" /><polyline points="8 6 2 12 8 18" /></svg>
            Embed
          </>
        )}
      </button>
    </div>
  )
}
