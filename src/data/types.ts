export type CategoryId =
  | 'tax'
  | 'pay'
  | 'pension'
  | 'mortgage'
  | 'loans'
  | 'business'
  | 'investment'
  | 'auto'
  | 'health'
  | 'building'
  | 'education'
  | 'farming'
  | 'immigration'
  | 'tools'
  | 'benefits'
  | 'energy'
  | 'insurance'
  | 'legal'
  | 'math'
  | 'gardening'

export interface CalculatorMeta {
  slug: string
  title: string
  description: string
  category: CategoryId
  icon: string
  keywords: string[]
  priority: number // 1-3, 1 = highest
  financialYear?: string // e.g. "2026-27"
  metaTitle?: string // override for <title> tag
  isNew?: boolean
  isTrending?: boolean
  /** Hand-picked slugs shown first in "Related Calculators"; the rest is scored by keyword overlap. */
  related?: string[]
  /**
   * Kept on the site, in the app and in site search, but `noindex, follow` and left out of the
   * sitemap: generic tools with no UK angle and no search clicks (December 2026 index clean-up).
   */
  noindex?: boolean
}

export interface Category {
  id: CategoryId
  name: string
  icon: string
  color: string
  iconColor: string
  darkColor: string
  darkIconColor: string
}
