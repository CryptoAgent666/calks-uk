/** Driving-time tables for the speed, distance and time page. Pure arithmetic: time = distance / speed. */
const MPH = [20, 30, 40, 50, 60, 70]
const KMH = [30, 50, 80, 100, 120]
const MILES = [1, 2, 3, 5, 10, 12, 15, 20, 25, 30, 50, 75, 100, 150, 200]
const KM = [1, 2, 5, 10, 15, 20, 50, 100, 150, 200, 300]

/** Under 10 minutes to the second, above that to the minute. */
export function journeyTime(distance: number, speed: number): string {
  const seconds = Math.round((distance / speed) * 3600)
  if (seconds < 600) {
    const m = Math.floor(seconds / 60)
    const s = seconds % 60
    return [m ? `${m} min` : '', s ? `${s} sec` : ''].filter(Boolean).join(' ')
  }
  const minutes = Math.round(seconds / 60)
  if (minutes < 60) return `${minutes} min`
  return minutes % 60 ? `${Math.floor(minutes / 60)}h ${minutes % 60}m` : `${minutes / 60}h`
}

function table(distances: number[], speeds: number[], dUnit: string, sUnit: string) {
  const head = speeds.map((s) => `<th>${s} ${sUnit}</th>`).join('')
  const rows = distances.map((d) =>
    `<tr><td><strong>${d} ${d === 1 && dUnit === 'miles' ? 'mile' : dUnit}</strong></td>${speeds.map((s) => `<td>${journeyTime(d, s)}</td>`).join('')}</tr>`).join('')
  return `<table><thead><tr><th>Distance</th>${head}</tr></thead><tbody>${rows}</tbody></table>`
}

export const milesTimeTableHtml = () => table(MILES, MPH, 'miles', 'mph')
export const kmTimeTableHtml = () => table(KM, KMH, 'km', 'km/h')
