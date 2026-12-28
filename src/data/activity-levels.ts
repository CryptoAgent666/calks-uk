/**
 * Physical activity levels (PAL): daily energy use as a multiple of resting use (BMR).
 * Source: SACN, Dietary Reference Values for Energy (2011), read 28 December 2026.
 * - 1.49, 1.63 and 1.78 are the 25th centile, median and 75th centile measured in adults (S43). SACN says they
 *   "probably represent" a sedentary, a light activity and a moderate activity lifestyle (paragraph 126).
 * - Table 13 gives what extra activity adds for people who otherwise do little: 0.15 for 30 minutes of moderate
 *   activity on 5 or more days a week, 0.3 for an hour of active sport 5 times a week, 0.4 for an hour's jog
 *   every day, 0.6 for daily training for competitive sport. The two top settings are 1.49 plus 0.4 and plus 0.6;
 *   1.49 plus 0.15 and plus 0.3 land on the median and the 75th centile.
 * - Building work: FAO/WHO/UNU, Human energy requirements, table 5.3, puts masons and construction workers at 1.70 to 1.99.
 * The factors 1.2 to 1.9 used before December 2026 had no official source, and 1.2 is below the 1.38 SACN gives as
 * the lowest level people can keep up.
 */
export type ActivityLevel = 'less' | 'average' | 'more' | 'high' | 'athlete'

export const ACTIVITY_LEVELS: Record<ActivityLevel, { pal: number; label: string; hint: string }> = {
  less: { pal: 1.49, label: 'Mostly sitting, little exercise', hint: 'A desk job or a day spent mostly sitting, with little exercise.' },
  average: { pal: 1.63, label: 'Average (brisk walk most days)', hint: 'Mostly sitting, plus 30 minutes of brisk activity on 5 days a week. The UK average.' },
  more: { pal: 1.78, label: 'Active (sport 5 days a week)', hint: 'Mostly sitting, plus an hour of running or other active sport 5 days a week.' },
  high: { pal: 1.89, label: 'Very active (or physical job)', hint: "An hour's run every day, or a physical job such as building work." },
  athlete: { pal: 2.09, label: 'Athlete (hard daily training)', hint: 'Training hard every day for competitive sport.' },
}

export const ACTIVITY_KEYS = Object.keys(ACTIVITY_LEVELS) as ActivityLevel[]
