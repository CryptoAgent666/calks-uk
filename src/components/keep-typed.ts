import { useRef, useState } from 'react'

/**
 * One figure for each option of a choice (a price for each fuel, a rate for each kind of work). It starts at the
 * option's usual figure; what the reader types stays with that option, so going to another one and back keeps it.
 */
export function useFigureFor<K extends string>(option: K, usual: (option: K) => string): [string, (value: string) => void] {
  const [typed, setTyped] = useState<Partial<Record<K, string>>>({})
  return [typed[option] ?? usual(option), (value) => setTyped((old) => ({ ...old, [option]: value }))]
}

/**
 * For a switch between two units. Converts the figure in a box; if the box still holds what the last switch made of
 * it, gives back the figure the reader typed instead of converting a rounded copy (19.79 ft must not return as 19.78).
 */
export function useUnitSwitch() {
  const last = useRef<Record<string, { typed: string; became: string }>>({})
  return (box: string, value: string, convert: (value: string) => string) => {
    const before = last.current[box]
    const next = before?.became === value ? before.typed : convert(value)
    last.current[box] = { typed: value, became: next }
    return next
  }
}
