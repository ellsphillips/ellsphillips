import { writeFileSync } from 'node:fs'
import { languages } from './languages.mjs'

const { count, entries } = await languages()
const month = new Date().toLocaleDateString('en-US', {
  month: 'short', year: 'numeric', timeZone: 'UTC',
})
const escape = text => text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')

// Give remaining tenths to the languages with the largest rounding remainders.
const units = entries.map(e => e.share * 1000)
const tenths = units.map(Math.floor)
const remaining = 1000 - tenths.reduce((a, b) => a + b, 0)
const rank = units.map((value, i) => ({ i, fraction: value - tenths[i] }))
rank.sort((a, b) => b.fraction - a.fraction)
for (const { i } of rank.slice(0, remaining)) tenths[i]++

let end = 0
const segments = entries.map(({ name, color }, i) => {
  const start = end
  end += tenths[i]
  return { name: escape(name), color, start, end, label: tenths[i] / 10 + '%' }
})

function chart(compact) {
  const width = compact ? 360 : 900
  const height = compact ? 158 : 130
  const pad = compact ? 16 : 24
  const inner = width - 2 * pad
  // On wide screens leave space for longer names such as TypeScript.
  const weights = segments.map(s => 8 + s.name.length + s.label.length)
  const total = weights.reduce((a, b) => a + b, 0)
  let offset = 0
  const bars = []
  const labels = []
  for (const [i, { name, color, start, end, label }] of segments.entries()) {
    const x = pad + inner * start / 1000
    const size = inner * (end - start) / 1000
    bars.push(`<rect x="${x.toFixed(1)}" y="${compact ? 49 : 56}" width="${Math.max(1, size - 3).toFixed(1)}" height="${compact ? 11 : 15}" rx="4" fill="${color}"/>`)
    const left = pad + (compact ? (i % 2) * 170 : Math.round((inner + 22) * offset / total))
    offset += weights[i]
    const top = compact ? 87 + 25 * Math.floor(i / 2) : 105
    labels.push(`<g transform="translate(${left} ${top})">
      <circle cy="-5" r="5" cx="5" fill="${color}"/>
      <text x="16" font-weight="500">${name}<tspan class="muted" dx="6">${label}</tspan></text>
    </g>`)
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-labelledby="title desc">
  <title id="title">Languages across ${count} public repositories · ${month}</title>
  <desc id="desc">Each repository counts equally. ${segments.map(s => s.name + ' ' + s.label).join(', ')}.</desc>
  <style>
    text {font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Arial,sans-serif;fill:#1d1d1f}
    .muted {fill:#606068;font-weight:400}
    .panel {fill:#fff;stroke:#dcdce1}
    @media (prefers-color-scheme:dark) {
      text {fill:#f5f5f7}
      .muted {fill:#b3b3bd}
      .panel {fill:#17191e;stroke:#39393d}
    }
  </style>
  <rect x=".5" y=".5" width="${width - 1}" height="${height - 1}" rx="18" class="panel"/>
  <text x="${pad}" y="${compact ? 31 : 36}" font-size="${compact ? 17 : 19}" letter-spacing="-.45" font-weight="650">Languages</text>
  <text x="${width - pad}" y="${compact ? 30 : 35}" text-anchor="end" font-size="${compact ? 13 : 15}" class="muted">${count} public repositories · ${month}</text>
  ${bars.join('\n  ')}
  <g font-size="${compact ? 14 : 15}">
    ${labels.join('\n    ')}
  </g>
</svg>\n`
}

writeFileSync(new URL('../assets/languages.svg', import.meta.url), chart(false))
writeFileSync(new URL('../assets/languages-small.svg', import.meta.url), chart(true))
