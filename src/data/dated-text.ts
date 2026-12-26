/**
 * Wording that changes on a known date, chosen when the site is built. Use it only in page copy
 * (calculator-content.ts, faqs.ts): a component would show one text in the built page and another
 * in the browser once the date has passed. The first deploy on or after the date switches the text.
 */
export const fromDate = (isoDate: string, after: string, before: string) =>
  Date.now() >= Date.parse(`${isoDate}T00:00:00Z`) ? after : before

/** ECO4, the last phase of the Energy Company Obligation, ends on 31 December 2026 with no successor. */
export const ECO_ENDS = fromDate('2027-01-01', 'ended on 31 December 2026', 'runs only until 31 December 2026')
