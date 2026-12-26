/**
 * Tell screen readers that the answer changed (WCAG 4.1.3, status messages).
 *
 * The calculators update as you type, and most of them mark nothing as a live region, so a
 * person who cannot see the page hears no reply. This script waits until the typing stops,
 * finds the most prominent text that changed, and puts it with its label in one polite region:
 * "Monthly take-home £2,532". Text that a calculator already announces itself is left alone.
 */
const PAUSE_MS = 1000
const MAX_LENGTH = 160
const SKIP = 'label, button, input, select, option, textarea, script, style, [aria-live], [role="status"], [role="alert"], [aria-hidden="true"]'

const FIELDS = 'input, select, textarea, label'

const textOf = (el: HTMLElement) => el.innerText.replace(/\s+/g, ' ').trim()
const hasOwnText = (el: Element) => [...el.childNodes].some((n) => n.nodeType === Node.TEXT_NODE && n.textContent?.trim())

export function initResultAnnouncer(): void {
  const root = document.querySelector<HTMLElement>('[data-calc-root]')
  if (!root) return

  const region = document.createElement('div')
  region.className = 'sr-only'
  region.setAttribute('role', 'status')
  region.dataset.resultStatus = ''
  root.after(region)

  let changed = new Set<HTMLElement>()
  let waiting = false
  let timer = 0

  const collect = (el: Element) => {
    if (!(el instanceof HTMLElement) || el.closest(SKIP)) return
    if (hasOwnText(el)) changed.add(el)
    for (const child of el.children) collect(child)
  }

  new MutationObserver((records) => {
    if (!waiting) return
    for (const r of records) {
      if (r.type === 'characterData') {
        const el = r.target.parentElement
        if (el && !el.closest(SKIP)) changed.add(el)
      } else {
        for (const n of r.addedNodes) {
          if (n instanceof Element) collect(n)
          else if (r.target instanceof HTMLElement && !r.target.closest(SKIP)) changed.add(r.target)
        }
      }
    }
  }).observe(root, { subtree: true, childList: true, characterData: true })

  const announce = () => {
    waiting = false
    let best: HTMLElement | null = null
    let bestSize = 0
    for (const el of changed) {
      if (!el.isConnected || !el.offsetParent || !textOf(el)) continue
      const size = parseFloat(getComputedStyle(el).fontSize)
      const earlier = best !== null && (el.compareDocumentPosition(best) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0
      if (size > bestSize || (size === bestSize && earlier)) {
        best = el
        bestSize = size
      }
    }
    // A calculator can name its answer when the largest figure is something else, such as a fee
    const answer = [...changed].map((el) => el.closest<HTMLElement>('[data-result-main]')).find((el) => el?.isConnected && el.offsetParent)
    changed = new Set()
    if (!best) return
    // "£105.55" or "Eligible" alone says little: widen to the smallest box that has a figure and
    // words, and a little further if that is still only a few letters ("182 BPM")
    let box = answer ?? best
    const says = (t: string) => /[a-z]{3}/i.test(t) && /\d/.test(t) && t.length >= 24
    // but never into a box that also holds the form, or the message reads out every field name
    while (!says(textOf(box)) && box.parentElement && box.parentElement !== root && !box.parentElement.querySelector(FIELDS) && textOf(box.parentElement).length <= MAX_LENGTH) box = box.parentElement
    const full = textOf(box)
    const message = answer ? full.slice(0, 2 * MAX_LENGTH) : full.length <= MAX_LENGTH ? full : textOf(best).slice(0, MAX_LENGTH)
    if (message && message !== region.textContent) region.textContent = message
  }

  // Values put back by the browser or by KeepInputs.astro are not the visitor's action
  const onAction = (e: Event) => {
    if (!e.isTrusted) return
    waiting = true
    window.clearTimeout(timer)
    timer = window.setTimeout(announce, PAUSE_MS)
  }
  for (const type of ['input', 'change', 'click']) root.addEventListener(type, onAction, true)
}
