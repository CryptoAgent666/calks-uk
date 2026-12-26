import { useState, type InputHTMLAttributes } from 'react'

type Props = Omit<InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange' | 'type'> & {
  value: number
  onValue: (text: string) => void
}

/**
 * A number field for a value the calculator keeps as a number. It shows what was typed, so "0" stays
 * a 0 and "0.75" does not turn into ".75", as they do when the field shows the stored number.
 */
export default function NumberInput({ value, onValue, ...rest }: Props) {
  const [text, setText] = useState(value ? String(value) : '')
  // The calculator changed the number itself, for example when a row above was removed.
  const shown = (parseFloat(text) || 0) === value ? text : value ? String(value) : ''
  return <input {...rest} type="number" value={shown} onChange={(e) => { setText(e.target.value); onValue(e.target.value) }} />
}
