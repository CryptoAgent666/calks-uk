import type { GetStaticPaths } from 'astro'
import sharp from 'sharp'
import { CALCULATORS, getCalculatorBySlug } from '@/data/calculators'
import { CATEGORIES } from '@/data/categories'

// The picture a shared link shows. PNG, because X, Facebook and WhatsApp do not show SVG previews.
// Previews are small, so the name is large and there is little else. The app bundle leaves these files out (deploy.mjs).

export const getStaticPaths: GetStaticPaths = () => {
  return CALCULATORS.map((calc) => ({
    params: { slug: calc.slug },
  }))
}

const FONT = "Inter,'Helvetica Neue',Arial,sans-serif"
const MAX_LINE = 24

/** Splits a name into lines of about 24 characters, never inside a word. */
function wrap(text: string): string[] {
  const lines: string[] = []
  for (const word of text.split(' ')) {
    const last = lines[lines.length - 1]
    if (last !== undefined && `${last} ${word}`.length <= MAX_LINE) lines[lines.length - 1] = `${last} ${word}`
    else lines.push(word)
  }
  return lines
}

export async function GET({ params }: { params: { slug: string } }) {
  const calc = getCalculatorBySlug(params.slug)!
  const lines = wrap(calc.title.replace(/\s+—\s+/g, ': '))
  const size = lines.length > 3 ? 68 : 84
  const lead = size * 1.16
  const top = 330 - ((lines.length - 1) * lead) / 2 + size * 0.35
  const year = calc.financialYear ? `, ${calc.financialYear}` : ''
  const key = (x: number, y: number) => `<rect x="${x}" y="${y}" width="10" height="10" rx="3" fill="#fff"/>`

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
  <rect width="1200" height="630" fill="#14284a"/>
  <rect width="1200" height="12" fill="#3b82f6"/>
  <text x="70" y="112" font-family="${FONT}" font-size="34" font-weight="600" fill="#93c5fd">${escapeXml(CATEGORIES[calc.category].name + year)}</text>
  ${lines.map((l, i) => `<text x="70" y="${Math.round(top + i * lead)}" font-family="${FONT}" font-size="${size}" font-weight="700" fill="#fff">${escapeXml(l)}</text>`).join('\n  ')}
  <rect x="70" y="516" width="64" height="64" rx="14" fill="#2563eb"/>
  <rect x="86" y="529" width="32" height="38" rx="5" fill="none" stroke="#fff" stroke-width="3"/>
  <rect x="92" y="535" width="20" height="7" rx="2" fill="#fff"/>
  <g transform="translate(92 546) scale(.5)">${[0, 15, 30].map((x) => key(x, 0) + key(x, 16)).join('')}</g>
  <text x="154" y="563" font-family="${FONT}" font-size="42" font-weight="700" fill="#fff">Calks.uk</text>
  <text x="1130" y="563" text-anchor="end" font-family="${FONT}" font-size="34" font-weight="600" fill="#93c5fd">Free UK calculator</text>
</svg>`

  const png = await sharp(Buffer.from(svg)).png({ palette: true, colours: 32, effort: 4 }).toBuffer()
  return new Response(new Uint8Array(png), { headers: { 'Content-Type': 'image/png' } })
}

function escapeXml(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
}
