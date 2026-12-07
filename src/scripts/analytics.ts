/**
 * GA4 events for calculator pages, sent through the gtag defined in Layout.astro.
 *
 * Events (all carry `calculator` = the page's slug, never an entered value):
 *   calculator_use   first real input on the calculator in this page view
 *                    (typing, a select, a toggle button); `input_type` says which kind
 *   next_calc_click  a click on a "Next calculation" or "Related Calculators" link;
 *                    `target_calculator`, `placement` (below_result | sidebar), `position`
 *   share_click      a ShareRow button; `method` (copy_link | native_share | print | embed)
 *
 * Consent: everything goes through gtag(), so Consent Mode v2 applies as for page_view
 * (cookieless pings while analytics_storage is denied). In the native app GA is only loaded
 * after the UMP verdict (native-app.ts); before that, events are dropped, not queued.
 *
 * Privacy: never put user input (numbers, text) into an event. page_location and
 * page_referrer are stripped of the calculator's query string in Layout.astro.
 *
 * Automated visitors (looksAutomated) send no custom events, so they cannot inflate the key
 * events. Their page views still reach GA4 through the gtag config.
 */

type EventParams = Record<string, string | number>

interface GtagWindow {
  gtag?: (...args: unknown[]) => void
  __IS_CAPACITOR__?: boolean
}

// Mainland China time zones as browsers report them (IANA names and aliases).
const CHINA_TIME_ZONE = /^(?:Asia\/(?:Shanghai|Chongqing|Chungking|Harbin|Urumqi|Kashgar)|PRC)$/

let automated: boolean | undefined

/**
 * True for browsers driven by a script. From late November 2026 a client in China sent more
 * calculator_use events than every UK visitor together: Windows 10 Chrome with a 1440x900 or
 * 1280x900 screen, English, a new user on each visit, about three seconds on the page, nearly
 * always the visa points calculator. GA4 shows 1440x900 on Windows for only a handful of real
 * visitors, all on UK time, so that screen counts only outside a European time zone.
 */
export function looksAutomated(): boolean {
  if (automated !== undefined) return automated
  automated = false
  try {
    const nav = navigator
    const ua = nav.userAgent || ''
    const zone = Intl.DateTimeFormat().resolvedOptions().timeZone || ''
    const chinese = (nav.languages?.length ? nav.languages : [nav.language]).some((l) => /^zh\b/i.test(l || ''))
    const { width, height } = window.screen
    automated =
      nav.webdriver === true ||
      /HeadlessChrome|PhantomJS/i.test(ua) ||
      (CHINA_TIME_ZONE.test(zone) && !chinese) ||
      (/Windows/.test(ua) && height === 900 && (width === 1440 || width === 1280) && !zone.startsWith('Europe/'))
  } catch {
    /* keep false: a real visitor's events matter more than a stray bot's */
  }
  return automated
}

export function track(event: string, params: EventParams = {}): void {
  try {
    const w = window as unknown as GtagWindow
    if (typeof w.gtag !== 'function') return
    if (looksAutomated()) return
    if (w.__IS_CAPACITOR__ && !document.querySelector('script[src*="googletagmanager.com/gtag"]')) return
    w.gtag('event', event, params)
  } catch {
    /* analytics must never break the page */
  }
}

/** Slug of the current /calculator/<slug>/ (or /embed/<slug>/) page, '' elsewhere. */
export function currentCalculatorSlug(): string {
  const m = location.pathname.match(/^\/(?:calculator|embed)\/([^/]+)/)
  return m ? m[1] : ''
}

type FormField = HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement

function isFormField(t: EventTarget | null): t is FormField {
  return t instanceof HTMLInputElement || t instanceof HTMLSelectElement || t instanceof HTMLTextAreaElement
}

function inputType(t: FormField): string {
  if (t instanceof HTMLSelectElement) return 'select'
  if (t instanceof HTMLTextAreaElement) return 'text'
  const type = (t.type || 'text').toLowerCase()
  if (type === 'checkbox' || type === 'radio' || type === 'range' || type === 'date') return type
  if (type === 'number' || t.inputMode === 'decimal' || t.inputMode === 'numeric') return 'number'
  return 'text'
}

const CONTROL_SELECTOR =
  'button, [role="button"], [role="radio"], [role="tab"], [role="switch"], [role="checkbox"], [role="option"]'

/**
 * Wire calculator_use (on the calculator card) and next_calc_click (anywhere on the page).
 * Listeners are delegated, so they work before and after the React island hydrates.
 */
export function initCalculatorPageEvents(): void {
  const root = document.querySelector<HTMLElement>('[data-calc-root]')
  const slug = root?.dataset.calcRoot || currentCalculatorSlug()
  if (!slug) return

  if (root) {
    let sent = false
    // Value of each field when it got focus: an input event that leaves the value where it
    // started (type a digit, delete it) is not a use.
    const atFocus = new WeakMap<FormField, string>()
    const valueOf = (t: FormField) =>
      t instanceof HTMLInputElement && (t.type === 'checkbox' || t.type === 'radio') ? String(t.checked) : t.value

    const send = (kind: string) => {
      if (sent) return
      sent = true
      track('calculator_use', { calculator: slug, input_type: kind })
      root.removeEventListener('focusin', onFocus, true)
      root.removeEventListener('input', onField, true)
      root.removeEventListener('change', onField, true)
      root.removeEventListener('click', onClick, true)
    }
    const ignored = (el: Element) => !!el.closest('[data-ga-ignore]')

    const onFocus = (e: Event) => {
      const t = e.target
      if (isFormField(t) && !atFocus.has(t)) atFocus.set(t, valueOf(t))
    }
    const onField = (e: Event) => {
      const t = e.target
      if (!e.isTrusted || !isFormField(t) || ignored(t)) return
      const before = atFocus.get(t)
      if (before !== undefined && before === valueOf(t)) return
      send(inputType(t))
    }
    const onClick = (e: Event) => {
      if (!e.isTrusted || !(e.target instanceof Element)) return
      const control = e.target.closest(CONTROL_SELECTOR)
      if (!control || !root.contains(control) || ignored(control)) return
      if (control instanceof HTMLButtonElement && control.disabled) return
      send('button')
    }

    root.addEventListener('focusin', onFocus, true)
    root.addEventListener('input', onField, true)
    root.addEventListener('change', onField, true)
    root.addEventListener('click', onClick, true)
  }

  document.addEventListener(
    'click',
    (e) => {
      if (!(e.target instanceof Element)) return
      const a = e.target.closest<HTMLAnchorElement>('a[data-next-calc]')
      if (!a) return
      track('next_calc_click', {
        calculator: slug,
        target_calculator: a.dataset.nextCalc || '',
        placement: a.dataset.placement || '',
        position: Number(a.dataset.position) || 0,
      })
    },
    true,
  )
}
