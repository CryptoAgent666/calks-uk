/**
 * Calculators merged into another page in the December 2026 index clean-up.
 *
 * Each old slug now lives on a single page that covers the same need: the old
 * tool is a tab on it (`tab`) or a section of it. public/_redirects carries a
 * 301 for every entry below, for /calculator/<old>/ and /embed/<old>/, to the
 * same place.
 *
 * The app ships the site as an offline bundle, so it never sees those 301s.
 * Favourites and recents saved in localStorage can still hold an old slug, and
 * FavoriteButton and RecentsRow pass them through migrateSlugList() so that
 * a starred calculator moves to the page that replaced it.
 */
export const SLUG_ALIASES: Record<string, { to: string; hash?: string }> = {
  'salary-sacrifice-pension-calculator': { to: 'salary-sacrifice-calculator' },
  'employee-cost-breakdown-calculator': { to: 'employer-cost-calculator' },
  'student-loan-total-cost-calculator': { to: 'student-loan-repayment-calculator', hash: 'total-cost' },
  'student-loan-early-repay-calculator': { to: 'student-loan-repayment-calculator', hash: 'pay-off-early' },
  'student-loan-plan4-calculator': { to: 'student-loan-repayment-calculator', hash: 'plan-4' },
  'wedding-cost-calculator': { to: 'wedding-budget-calculator', hash: 'add-up-costs' },
  'student-budget-planner-calculator': { to: 'student-budget-calculator' },
  'sole-trader-vs-ltd-comparison-calculator': { to: 'sole-trader-vs-ltd-calculator', hash: 'by-profit' },
  'rental-yield-calculator': { to: 'buy-to-let-yield-calculator' },
  'mortgage-overpayment-calculator': { to: 'mortgage-early-repayment-calculator' },
  'contractor-vs-perm-calculator': { to: 'employee-vs-contractor-calculator' },
  'exam-score-calculator': { to: 'weighted-grade-calculator', hash: 'raw-marks' },
}

/** The slug a stored favourite or recent should point at today. */
export function currentSlug(slug: string): string {
  return SLUG_ALIASES[slug]?.to ?? slug
}

/** Maps old slugs to their replacement and drops the duplicates that creates, keeping order. */
export function migrateSlugList(slugs: string[]): string[] {
  const out: string[] = []
  for (const s of slugs) {
    const next = currentSlug(s)
    if (!out.includes(next)) out.push(next)
  }
  return out
}
