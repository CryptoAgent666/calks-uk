/**
 * Healthy weight by height, for the ideal weight page. One place for the BMI limits, used by the
 * calculator and by the static table, so the two cannot disagree.
 *
 * NHS and NICE NG246: healthy BMI for adults is 18.5 to 24.9. For people of South Asian, Chinese,
 * other Asian, Middle Eastern, Black African or African-Caribbean family background, overweight
 * starts at 23, so the healthy range stops at 22.9.
 */
import { kgToLb, LB_PER_ST } from './weight-units'

export const BMI_LOW = 18.5
export const BMI_TOP = 24.9
export const BMI_TOP_LOWER = 22.9

export const weightAtBmi = (bmi: number, cm: number) => bmi * (cm / 100) ** 2

/** Whole pounds, carried into stones: 10st 0lb, never 9st 14lb */
export function stLb(kg: number): string {
  const lb = Math.round(kgToLb(kg))
  return `${Math.floor(lb / LB_PER_ST)}st ${lb % LB_PER_ST}lb`
}

/** Height to the nearest half inch: 162 cm is 5ft 4in */
export function ftIn(cm: number): string {
  const half = Math.round((cm / 2.54) * 2) / 2
  const ft = Math.floor(half / 12)
  const inch = half - ft * 12
  return `${ft}ft ${Math.floor(inch)}${inch % 1 ? '&frac12;' : ''}in`
}

const GROUPS: [number, number][] = [[145, 159], [160, 174], [175, 200]]

export function healthyWeightTableHtml(): string {
  const table = (from: number, to: number) => {
    let rows = ''
    for (let cm = from; cm <= to; cm++) {
      const lo = weightAtBmi(BMI_LOW, cm)
      const hi = weightAtBmi(BMI_TOP, cm)
      const hiLower = weightAtBmi(BMI_TOP_LOWER, cm)
      rows += `<tr><td class="whitespace-nowrap"><strong>${cm} cm</strong><br>${ftIn(cm)}</td><td class="whitespace-nowrap"><strong>${lo.toFixed(1)} to ${hi.toFixed(1)} kg</strong><br>${stLb(lo)} to ${stLb(hi)}</td><td class="whitespace-nowrap">${hiLower.toFixed(1)} kg<br>${stLb(hiLower)}</td></tr>`
    }
    return `<table><thead><tr><th>Height</th><th>Healthy weight</th><th>Top at BMI ${BMI_TOP_LOWER}*</th></tr></thead><tbody>${rows}</tbody></table>`
  }
  return `<p class="text-sm text-muted-foreground mb-3">For adults aged 18 and over, men and women alike. The range is a BMI of ${BMI_LOW} to ${BMI_TOP}. Open your height group.</p>`
    + GROUPS.map(([a, b]) => `<details class="mb-3"${a === 160 ? ' open' : ''}><summary class="cursor-pointer text-sm font-semibold py-2">${a} to ${b} cm (${ftIn(a)} to ${ftIn(b)})</summary>${table(a, b)}</details>`).join('')
    + `<p class="text-xs text-muted-foreground">*For people of South Asian, Chinese, other Asian, Middle Eastern, Black African or African-Caribbean family background the healthy range stops at a BMI of ${BMI_TOP_LOWER}. The ranges do not apply in pregnancy or to under 18s.</p>`
}
