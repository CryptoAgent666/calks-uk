/**
 * GCSE grade scales across the UK, shared by the GCSE grade calculator and its page section.
 *
 * England (9 to 1): Ofqual, "GCSE 9 to 1 grade scale explained" (gov.uk, 30 June 2025), whose
 * chart sets 9 and 8 against the old A*, 7 against A, 6 against B, 5 across B and C, 4 against
 * C, 3 to 1 across D to G, and fixes three anchor points: the bottom of 7 is the bottom of the
 * old A, the bottom of 4 the bottom of the old C, the bottom of 1 the bottom of the old G.
 * "Standard pass" (4) and "strong pass" (5): DfE, set out in the Education Secretary's letter
 * of 28 March 2017 (DfE Education Hub, 29 March 2017).
 *
 * Northern Ireland (CCEA, A* to G with C*): Department of Education NI, Minister's oral
 * statement of 28 June 2016: the A* is realigned "to reflect the level of attainment at grade 9"
 * and a new C* is the reference point "to equate to the grade 5". NI Direct: the change applied
 * to all CCEA GCSEs from summer 2019.
 *
 * Wales (A* to G): Qualifications Wales, approach to GCSE standards: Made-for-Wales GCSEs
 * "would continue to be graded from A* to G" (announced June 2023), first awarded in 2027 with
 * a second phase in 2028. WJEC guide to results, June 2026: single awards A* to G, double award
 * on a 15-point scale from A*A* to GG.
 */

export const OFQUAL_SCALE_URL = 'https://www.gov.uk/government/publications/gcse-9-to-1-grade-scale-explained/gcse-9-to-1-grade-scale-explained'
export const DFE_PASS_URL = 'https://educationhub.blog.gov.uk/2017/03/education-in-the-media-29-march-2017/'
export const NI_STATEMENT_URL = 'https://dera.ioe.ac.uk/id/eprint/26777/1/ministers-qualifications-statement-june-2016.pdf'
export const NI_DIRECT_URL = 'https://www.nidirect.gov.uk/articles/gcses'
export const WALES_STANDARDS_URL = 'https://qualifications.wales/regulation/approach-to-gcse-standards/'

export interface ScaleRow { grade: string; old: string[]; note: string }

/** England's 9 to 1 grades against the old A* to G letters, as Ofqual's chart sets them out */
export const ENGLAND_SCALE: ScaleRow[] = [
  { grade: '9', old: ['A*'], note: 'Top grade. Grades 9 and 8 between them cover the old A*' },
  { grade: '8', old: ['A*'], note: '' },
  { grade: '7', old: ['A'], note: 'The bottom of 7 is the bottom of the old A' },
  { grade: '6', old: ['B'], note: '' },
  { grade: '5', old: ['B', 'C'], note: 'Strong pass: a high C or a low B' },
  { grade: '4', old: ['C'], note: 'Standard pass. The bottom of 4 is the bottom of the old C' },
  { grade: '3', old: ['D', 'E'], note: '' },
  { grade: '2', old: ['E', 'F'], note: '' },
  { grade: '1', old: ['F', 'G'], note: 'The bottom of 1 is the bottom of the old G' },
  { grade: 'U', old: ['U'], note: 'Ungraded' },
]

export const OLD_LETTERS = ['A*', 'A', 'B', 'C', 'D', 'E', 'F', 'G']

/** Old letter to the 9 to 1 grades it overlaps, e.g. A* -> "8-9", C -> "4-5", D -> "3" */
export function letterToNumbers(letter: string): string {
  const nums = ENGLAND_SCALE.filter((r) => r.old.includes(letter) && r.grade !== 'U').map((r) => Number(r.grade)).sort((a, b) => a - b)
  if (!nums.length) return ''
  return nums.length === 1 ? String(nums[0]) : `${nums[0]}-${nums[nums.length - 1]}`
}

/** CCEA's nine letter grades with the two reference points the Department of Education set */
export const CCEA_SCALE: { grade: string; note: string }[] = [
  { grade: 'A*', note: 'Realigned from 2019 to the standard of grade 9 in England, so fewer candidates get it' },
  { grade: 'A', note: '' },
  { grade: 'B', note: '' },
  { grade: 'C*', note: 'New in 2019, set to equate to grade 5 in England' },
  { grade: 'C', note: 'The level 2 pass, as before' },
  { grade: 'D', note: '' },
  { grade: 'E', note: '' },
  { grade: 'F', note: '' },
  { grade: 'G', note: '' },
]

const link = (href: string, text: string) => `<a href="${href}" target="_blank" rel="noopener noreferrer" class="text-primary underline">${text}</a>`

/** Page section: the three UK GCSE scales side by side */
export function gradeScalesSectionHtml(): string {
  const england = ENGLAND_SCALE.map((r) => `<tr><td><strong>${r.grade}</strong></td><td>${r.old.join(' / ')}</td><td>${r.note || '&ndash;'}</td></tr>`).join('')
  const ni = CCEA_SCALE.map((r) => `<tr><td><strong>${r.grade}</strong></td><td>${r.note || '&ndash;'}</td></tr>`).join('')
  const letters = OLD_LETTERS.map((l) => `${l} = ${letterToNumbers(l)}`).join(', ')
  return [
    `<p>England grades GCSEs from 9 down to 1, with U for ungraded. The scale replaced A* to G from 2017, and Ofqual says the two are "not directly equivalent". It fixes three points where they meet: the bottom of grade 7 is the bottom of the old A, the bottom of grade 4 is the bottom of the old C and the bottom of grade 1 is the bottom of the old G. So an employer who used to ask for a C should now ask for a 4. Grades 8 and 9 between them cover the old A*.</p>`,
    `<table><thead><tr><th>9 to 1 grade (England)</th><th>Old letter grade</th><th>What it means</th></tr></thead><tbody>${england}</tbody></table>`,
    `<p>Read the other way, the old letters overlap these numbers: ${letters}. Grade 4 is the <strong>standard pass</strong> and grade 5 the <strong>strong pass</strong>, the two labels the Department for Education gave them in March 2017. Grade 4 in English and maths is the level most colleges and employers ask for. Performance tables report the share of pupils with grade 5 or above in both, as well as grade 4 or above.</p>`,
    `<p><strong>Northern Ireland.</strong> CCEA, which sets most GCSEs taken there, grades on nine letters from A* to G with a C* between B and C. Both changes came in for all CCEA GCSEs in summer 2019. The A* was moved up to the standard of grade 9 in England, and the C* was added to match England's grade 5. Schools in Northern Ireland can also enter pupils for GCSEs from English boards, which come back graded 9 to 1.</p>`,
    `<table><thead><tr><th>CCEA grade</th><th>Reference point</th></tr></thead><tbody>${ni}</tbody></table>`,
    `<p><strong>Wales.</strong> WJEC GCSEs are graded A* to G, and double award science on a 15-point scale from A*A* down to GG. The new Made-for-Wales GCSEs, first awarded in 2027 with a second set in 2028, keep the A* to G scale; Qualifications Wales expects their standards to be "broadly similar" to the GCSEs they replace. No one publishes an official conversion between Welsh or CCEA letters and England's numbers beyond the reference points above.</p>`,
    `<p>Sources: ${link(OFQUAL_SCALE_URL, 'Ofqual, GCSE 9 to 1 grade scale explained')}; ${link(DFE_PASS_URL, 'DfE Education Hub, 29 March 2017')}; ${link(NI_STATEMENT_URL, 'Department of Education NI, statement of 28 June 2016')}; ${link(NI_DIRECT_URL, 'NI Direct, GCSEs')}; ${link(WALES_STANDARDS_URL, 'Qualifications Wales, approach to GCSE standards')}.</p>`,
  ].join('')
}
