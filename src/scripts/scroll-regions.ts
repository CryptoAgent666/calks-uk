/**
 * Wide tables scroll sideways inside their own box on a phone. A box that scrolls has to be
 * reachable from the keyboard, so it gets a tab stop while it overflows and loses it when it fits.
 */
export function initScrollRegions(): void {
  const update = () => {
    for (const box of document.querySelectorAll<HTMLElement>('main .overflow-x-auto')) {
      const scrolls = box.scrollWidth > box.clientWidth + 1 || box.scrollHeight > box.clientHeight + 1
      const hasControl = box.querySelector('a[href], button, input, select, textarea') !== null
      if (scrolls && !hasControl) box.tabIndex = 0
      else box.removeAttribute('tabindex')
    }
  }
  let timer = 0
  const later = () => {
    window.clearTimeout(timer)
    timer = window.setTimeout(update, 250)
  }
  later()
  window.addEventListener('resize', later)
  document.addEventListener('toggle', later, true) // a table inside <details> has no width until it opens
  // Tabs, options and new figures can add a table or make one wider
  document.querySelector('[data-calc-root]')?.addEventListener('input', later)
  document.querySelector('[data-calc-root]')?.addEventListener('click', later)
}
