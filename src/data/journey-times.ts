/** Driving-time tables for the speed, distance and time page. Time = distance / speed; the only outside figures are in AVERAGE_SPEED. */
const MPH = [20, 30, 40, 50, 60, 70]
const KMH = [30, 50, 80, 100, 120]
const DRIVE_MPH = [15, ...MPH]
const MILES = [1, 2, 3, 4, 5, 6, 7, 8, 10, 12, 15, 20, 25, 30, 50, 75, 100, 150, 200]
const KM = [1, 2, 5, 10, 15, 20, 50, 100, 150, 200, 300]

export const KM_PER_MILE = 1.609344

/** Under 10 minutes to the second, above that to the minute. */
export function timeText(totalSeconds: number): string {
  const seconds = Math.round(totalSeconds)
  if (seconds < 1) return 'under 1 sec'
  if (seconds < 600) {
    const m = Math.floor(seconds / 60)
    const s = seconds % 60
    return [m ? `${m} min` : '', s ? `${s} sec` : ''].filter(Boolean).join(' ')
  }
  const minutes = Math.round(seconds / 60)
  if (minutes < 60) return `${minutes} min`
  return minutes % 60 ? `${Math.floor(minutes / 60)}h ${minutes % 60}m` : `${minutes / 60}h`
}

export const journeyTime = (distance: number, speed: number) => timeText((distance / speed) * 3600)

/**
 * Average speeds in England over the full 24 hours, mph (Department for Transport).
 * town and rural: council-run A roads, table CGN0503a, year to September 2026 (published 9 December 2026).
 * trunk: motorways and trunk A roads, table CGN0404a, year to June 2026. London: table CGN0503d, 2025.
 * Roll the figures and the three labels below together when new tables come out.
 */
export const AVERAGE_SPEED = { town: 17.3, rural: 34.2, trunk: 56.7, london: 15.1, innerLondon: 11.1 }
export const A_ROAD_PERIOD = 'the year to September 2026'
export const TRUNK_PERIOD = 'the year to June 2026'
export const LONDON_YEAR = '2025'

/** A drive at the average speed for that kind of road, to the nearest minute (an average does not justify seconds). */
export const averageDrive = (miles: number, road: 'town' | 'rural' | 'trunk') => timeText(Math.max(1, Math.round((miles / AVERAGE_SPEED[road]) * 60)) * 60)

function table(distances: number[], speeds: number[], dUnit: string, sUnit: string) {
  const head = speeds.map((s) => `<th>${s} ${sUnit}</th>`).join('')
  const rows = distances.map((d) =>
    `<tr><td><strong>${d} ${d === 1 && dUnit === 'miles' ? 'mile' : dUnit}</strong></td>${speeds.map((s) => `<td>${journeyTime(d, s)}</td>`).join('')}</tr>`).join('')
  return `<table><thead><tr><th>Distance</th>${head}</tr></thead><tbody>${rows}</tbody></table>`
}

export const milesTimeTableHtml = () => table(MILES, DRIVE_MPH, 'miles', 'mph')
export const kmTimeTableHtml = () => table(KM, KMH, 'km', 'km/h')

/** The town column stops at 30 miles and the rural one at 100: few drives stay on those roads for longer. */
export function realTimesTableHtml() {
  const km = (d: number) => (d * KM_PER_MILE).toLocaleString('en-GB', { maximumFractionDigits: d < 5 ? 1 : 0 })
  const rows = [1, 2, 3, 5, 10, 15, 20, 30, 50, 60, 100, 150, 200].map((d) =>
    `<tr><td><strong>${d} ${d === 1 ? 'mile' : 'miles'}</strong> (${km(d)} km)</td><td>${d <= 30 ? averageDrive(d, 'town') : 'n/a'}</td><td>${d <= 100 ? averageDrive(d, 'rural') : 'n/a'}</td><td>${averageDrive(d, 'trunk')}</td></tr>`).join('')
  return `<table><thead><tr><th>Distance</th><th>Town A roads (${AVERAGE_SPEED.town} mph)</th><th>Rural A roads (${AVERAGE_SPEED.rural} mph)</th><th>Motorways and trunk roads (${AVERAGE_SPEED.trunk} mph)</th></tr></thead><tbody>${rows}</tbody></table>`
}

/** Miles and km covered in a given number of minutes at a steady speed. */
export function distanceByTimeTableHtml() {
  const n = (v: number) => v.toLocaleString('en-GB', { maximumFractionDigits: v < 10 ? 1 : 0 })
  const label = (m: number) => m < 60 ? `${m} min` : m === 60 ? '1 hour' : `${m / 60} hours`
  const head = MPH.map((s) => `<th>${s} mph (${n(s * KM_PER_MILE)} km/h)</th>`).join('')
  const rows = [5, 10, 15, 20, 30, 45, 60, 90, 120, 180].map((m) =>
    `<tr><td><strong>${label(m)}</strong></td>${MPH.map((s) => `<td>${n((s * m) / 60)} miles (${n((s * m * KM_PER_MILE) / 60)} km)</td>`).join('')}</tr>`).join('')
  return `<table><thead><tr><th>Time</th>${head}</tr></thead><tbody>${rows}</tbody></table>`
}
