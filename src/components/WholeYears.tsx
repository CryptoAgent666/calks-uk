/**
 * A line under a years field that is counted in whole years, shown only when a part year is typed.
 * Pass `used` where the tool limits the years, so the line names the number it really counts.
 */
export default function WholeYears({ value, used }: { value: string; used?: number }) {
  const whole = used ?? parseInt(value)
  if (!(whole >= 0) || !/\.\d*[1-9]/.test(value)) return null
  return <p className="text-xs text-muted-foreground mt-1" role="status">Counted as {whole} whole {whole === 1 ? 'year' : 'years'}</p>
}
