/**
 * Calculators open with example figures. Selecting the figure when a field gets focus lets
 * the reader type straight over it instead of deleting it first, which matters most on a phone.
 * A second tap in the same field places the cursor as usual.
 */
function isNumberField(t: EventTarget | null): t is HTMLInputElement {
  if (!(t instanceof HTMLInputElement) || t.readOnly || t.disabled) return false
  return t.type === 'number' || (t.type === 'text' && /^(numeric|decimal)$/.test(t.inputMode))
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
    else e.target.select()
  })

  root.addEventListener('click', (e) => {
    if (justFocused && e.target === justFocused) justFocused.select()
    justFocused = null
  })

  // "Done" on a phone keyboard closes it, so the result under the fields comes into view
  root.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && isNumberField(e.target) && window.matchMedia('(pointer: coarse)').matches) e.target.blur()
  })
}
