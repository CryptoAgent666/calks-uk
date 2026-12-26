// Site-wide editorial constants.

// Date of the last full verification pass of regulatory constants against
// gov sources (weekly Tier-1 monitor + reconcile). Shown as the trust badge
// on calculator pages. ⚠️ Update this on every constants-fix deploy —
// it is part of the DATA_HUB loop (see CLAUDE.md "Regulatory constants").
export const RATES_VERIFIED = '27 December 2026'

// Calculators shown as "Popular" (homepage, footer and the badge on their own pages), ordered by
// Search Console clicks over the 28 days to 24 December 2026: GCSE 391, kg to stone 205, premium
// bonds 199, NS&I 103, car insurance 91, number to words 87, service charge 76, weight 71, zero
// hours 55, ground rent 51, degree classification 28, night shift 26. Refresh every quarter.
const POPULAR_BY_CLICKS = [
  'gcse-grade-calculator',
  'kg-to-stone-converter',
  'premium-bonds-calculator',
  'ns-i-savings-calculator',
  'car-insurance-estimate-calculator',
  'number-to-words-calculator',
  'service-charge-calculator',
  'weight-converter',
  'zero-hours-calculator',
  'ground-rent-calculator',
  'degree-classification-calculator',
  'night-shift-calculator',
]

/** Pages that carry the "Popular" badge */
export const POPULAR = new Set(POPULAR_BY_CLICKS)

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
