/**
 * Calculators open with example figures. Selecting the figure when a field gets focus lets
 * the reader type straight over it instead of deleting it first, which matters most on a phone.
 * A second tap in the same field places the cursor as usual.
 */
function isNumberField(t: EventTarget | null): t is HTMLInputElement {
  if (!(t instanceof HTMLInputElement) || t.readOnly || t.disabled) return false
  return t.type === 'number' || (t.type === 'text' && /^(numeric|decimal)$/.test(t.inputMode))
}

/**
 * Safari on an iPhone scrolls to a field that its keyboard is about to cover, but not when the text is selected at once:
 * the field stayed behind the keyboard. There the selection waits until the page has moved. Only that Safari knows the
 * property below. If the reader has typed by then, nothing is selected.
 */
const onIphone = typeof CSS !== 'undefined' && CSS.supports('-webkit-touch-callout', 'none')

function selectFigure(field: HTMLInputElement): void {
  if (!onIphone) { field.select(); return }
  const before = field.value
  window.setTimeout(() => {
    if (document.activeElement === field && field.value === before) field.select()
  }, 600)
}

export function initSelectOnFocus(): void {
  const root = document.querySelector<HTMLElement>('[data-calc-root]')
  if (!root) return

  let pointerDown = false
  let justFocused: HTMLInputElement | null = null

  root.addEventListener('pointerdown', () => { pointerDown = true }, true)
  document.addEventListener('pointerup', () => { pointerDown = false }, true)
  document.addEventListener('pointercancel', () => { pointerDown = false }, true)

  root.addEventListener('focusin', (e) => {
    if (!isNumberField(e.target)) return
    e.target.enterKeyHint = 'done'
    // The browser places the caret after focus, so a tap waits for the click below
    if (pointerDown) justFocused = e.target
    else selectFigure(e.target)
  })

  root.addEventListener('click', (e) => {
    if (justFocused && e.target === justFocused) selectFigure(justFocused)
    justFocused = null
  })

  // "Done" on a phone keyboard closes it, so the result under the fields comes into view
  root.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && isNumberField(e.target) && window.matchMedia('(pointer: coarse)').matches) e.target.blur()
  })
}
