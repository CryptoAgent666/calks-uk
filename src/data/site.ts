// Site-wide editorial constants.

// Date of the last full verification pass of regulatory constants against
// gov sources (weekly Tier-1 monitor + reconcile). Shown as the trust badge
// on calculator pages. ⚠️ Update this on every constants-fix deploy —
// it is part of the DATA_HUB loop (see CLAUDE.md "Regulatory constants").
export const RATES_VERIFIED = '24 December 2026'

// Calculators shown as "Popular" on the homepage and in the footer, ordered by
// Search Console clicks over the 28 days to 13 October 2026 (gcse 286, premium
// bonds 200, weight 94, NS&I 77, zero hours 62, fence paint 54, ground rent 54,
// business rates 47, car insurance 46, farm tenancy 34, cost of living 30,
// night shift 22). Before this the list was the first twelve priority-1 entries,
// which were tax pages ranking 40th to 85th. Refresh from GSC every quarter.
const POPULAR_BY_CLICKS = [
  'gcse-grade-calculator',
  'premium-bonds-calculator',
  'weight-converter',
  'ns-i-savings-calculator',
  'zero-hours-calculator',
  'fence-paint-calculator',
  'ground-rent-calculator',
  'business-rates-calculator',
  'car-insurance-estimate-calculator',
  'farm-tenancy-calculator',
  'cost-of-living-comparison-calculator',
  'night-shift-calculator',
]

// Self Assessment season: the three Self Assessment pages lead the homepage list and the footer's
// top six until the end of February (returns and the balancing payment are due 31 January, and the
// first late-payment penalty lands 30 days later). Checked at build time, so the first deploy from
// 1 March 2027 drops them; move the date on a year for the next season. Added 7 Dec 2026, when
// payments on account was still unknown to Google and the tax calculator ranked around 48th.
const SELF_ASSESSMENT_SEASON_END = Date.UTC(2027, 2, 1)
const SEASONAL_SLUGS =
  Date.now() < SELF_ASSESSMENT_SEASON_END
    ? ['self-assessment-tax-calculator', 'payments-on-account-calculator', 'self-assessment-penalty-calculator']
    : []

export const POPULAR_SLUGS = [...SEASONAL_SLUGS, ...POPULAR_BY_CLICKS].slice(0, POPULAR_BY_CLICKS.length)
