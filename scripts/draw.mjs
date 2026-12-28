// Draws every picture in README.md, in a light and a dark version, into assets/.
//   GITHUB_TOKEN=... node scripts/draw.mjs
// Text is drawn as outlines (glyphs.json, from the Geist font, SIL OFL) because an SVG
// inside a README cannot load a font. Icons are from Simple Icons (CC0) and Lucide (ISC).
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'

const LOGIN = 'giasinguyen'
const here = (file) => new URL(file, import.meta.url)
const { upem, weights } = JSON.parse(readFileSync(here('glyphs.json'), 'utf8'))
const icons = JSON.parse(readFileSync(here('icons.json'), 'utf8'))
const portrait = readFileSync(here('portrait.txt'), 'utf8').trimEnd().split('\n')

const themes = {
  light: {
    ink: '#1f1510', muted: '#6b5a50', line: '#ecdfd7', card: '#ffffff', accent: '#d44500', tile: '#fff1e9',
    track: '#f6ebe4', empty: '#f5ebe5', levels: ['#ffd2b8', '#ffa673', '#f2712b', '#d44500'],
    dots: { '#': '#d44500', o: '#ffb48c', '.': '#ecdcd2' },
  },
  dark: {
    ink: '#f6ece6', muted: '#ab9b91', line: '#33271f', card: '#0d1117', accent: '#ff7a33', tile: '#2a180e',
    track: '#2b1f18', empty: '#1d1815', levels: ['#54260f', '#94400f', '#d9530f', '#ff7a33'],
    dots: { '#': '#ff7a33', o: '#8f4620', '.': '#3d2d24' },
  },
}

// ---------- drawing helpers ----------

const n = (value) => Number(value.toFixed(1))

function measure(string, size, weight) {
  const { glyphs, kern } = weights[weight]
  let width = 0
  ;[...string].forEach((char, i, all) => {
    width += glyphs[char][0] + (kern[char + all[i + 1]] ?? 0)
  })
  return (width * size) / upem
}

function text(string, x, y, size, fill, { weight = 'text', anchor = 'start' } = {}) {
  const { glyphs, kern } = weights[weight]
  const shift = { start: 0, middle: 0.5, end: 1 }[anchor] * measure(string, size, weight)
  let pen = 0
  const paths = [...string].map((char, i, all) => {
    const path = glyphs[char][1] && `<path transform="translate(${pen})" d="${glyphs[char][1]}"/>`
    pen += glyphs[char][0] + (kern[char + all[i + 1]] ?? 0)
    return path
  })
  return `<g transform="translate(${n(x - shift)} ${n(y)}) scale(${size / upem})" fill="${fill}">${paths.join('')}</g>`
}

function icon(name, x, y, size, color, extra = '') {
  const { fill, stroke } = icons[name]
  const body = fill
    ? `<path fill="${color}" d="${fill}"/>`
    : `<g fill="none" stroke="${color}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${stroke}</g>`
  return `<g transform="translate(${n(x)} ${n(y)}) scale(${Number((size / 24).toFixed(3))})"${extra}>${body}</g>`
}

const iconTile = (name, x, y, size, t) =>
  `<rect x="${x}" y="${y}" width="${size}" height="${size}" rx="${n(size * 0.28)}" fill="${t.tile}"/>` +
  icon(name, x + size * 0.21, y + size * 0.21, size * 0.58, t.accent)

const svg = (width, height, css, body) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">` +
  `<style>${css}@media (prefers-reduced-motion:reduce){*{animation:none!important}}</style>${body}</svg>\n`

const card = (width, height, t) =>
  `<rect x=".5" y=".5" width="${width - 1}" height="${height - 1}" rx="16" fill="${t.card}" stroke="${t.line}"/>`

// Sides of a block are the same colour, moved towards a deep orange.
const mix = (color, amount) =>
  '#' + [1, 3, 5].map((i) => {
    const [from, to] = [color, '#7a2400'].map((c) => parseInt(c.slice(i, i + 2), 16))
    return Math.round(from + (to - from) * amount).toString(16).padStart(2, '0')
  }).join('')

const title = (string, t) => text(string, 26, 41, 18, t.ink, { weight: 'bold' })

const comma = (value) => value.toLocaleString('en-US')
const days = (count) => `${comma(count)} ${count === 1 ? 'day' : 'days'}`

// ---------- pictures ----------

// Types a word, holds it, deletes it and starts again. The caret steps from letter to letter
// and only blinks while nothing is being typed. With motion turned off, the whole word shows.
function typed(string, x, y, size, color) {
  const cycle = 9
  const at = (seconds) => `${((seconds / cycle) * 100).toFixed(2)}%`
  const chars = [...string]
  const ends = chars.map((_, i) => measure(chars.slice(0, i + 1).join(''), size, 'text'))
  const shown = chars.map((_, i) => 0.9 + i * 0.13)
  const hidden = chars.map((_, i) => 7.6 + (chars.length - 1 - i) * 0.06)
  const full = ends.at(-1)

  const letters = chars.map((char, i) =>
    `<g class="t" style="animation-name:t${i}">${text(char, x + ends[i] - measure(char, size, 'text'), y, size, color)}</g>`)
  const caret = (seconds, end, opacity = 1) => `${at(seconds)}{transform:translateX(${n(end - full)}px);opacity:${opacity}}`
  const frames = [
    caret(0, 0), caret(0.45, 0, 0), caret(0.7, 0),
    ...ends.map((end, i) => caret(shown[i], end)),
    ...[2.8, 3.9, 5, 6.1].flatMap((s) => [caret(s, full, 0), caret(s + 0.55, full)]),
    ...ends.map((_, i) => caret(hidden[i], ends[i - 1] ?? 0)).reverse(),
    caret(8.75, 0, 0),
  ]
  const css = `
.t{animation:${cycle}s steps(1) infinite}
.k{animation:caret ${cycle}s steps(1) infinite}
@keyframes caret{${frames.join('')}}
${chars.map((_, i) => `@keyframes t${i}{0%{opacity:0}${at(shown[i])}{opacity:1}${at(hidden[i])}{opacity:0}}`).join('\n')}`
  const body = letters.join('') +
    `<rect class="k" x="${n(x + full + 5)}" y="${y - 19}" width="11" height="24" rx="2" fill="${color}"/>`
  return { css, body }
}

function banner(t) {
  const pitch = 6.3
  const left = 470
  const top = 16
  // One path per colour and column: each dot is a zero-length line with a round end.
  const columns = Array.from({ length: Math.max(...portrait.map((row) => row.length)) }, (_, c) => {
    const paths = Object.entries({ '#': 5.6, o: 4.6, '.': 3.4 }).map(([mark, size]) => {
      const d = portrait.map((row, r) => (row[c] === mark ? `M${n(left + c * pitch)} ${n(top + r * pitch)}h0` : '')).join('')
      return d && `<path d="${d}" stroke="${t.dots[mark]}" stroke-width="${size}"/>`
    })
    return `<g class="c" style="animation-delay:${c * 22}ms,${2600 + c * 34}ms">${paths.join('')}</g>`
  })
  const handle = typed(LOGIN, 2, 244, 24, t.accent)
  return svg(846, 322, `
.c{animation:in .5s ease-out backwards,wave 6s ease-in-out infinite}
@keyframes in{from{opacity:0;transform:translateY(14px)}}
@keyframes wave{0%,14%,100%{transform:none}7%{transform:translateY(-7px)}}
.r{animation:rise .8s cubic-bezier(.2,.8,.2,1) backwards}
@keyframes rise{from{opacity:0;transform:translateY(26px)}}${handle.css}`,
  `<g stroke-linecap="round" fill="none">${columns.join('')}</g>` +
  `<g class="r">${text('Nguyễn Trần', 0, 118, 76, t.ink, { weight: 'bold' })}</g>` +
  `<g class="r" style="animation-delay:.12s">${text('Gia Sĩ', 0, 200, 76, t.ink, { weight: 'bold' })}</g>` +
  `<g class="r" style="animation-delay:.24s">${handle.body}</g>` +
  `<g class="r" style="animation-delay:.36s">${text('Software Developer, Java and Spring Boot', 2, 284, 20, t.muted)}</g>`)
}

function calendar(t, stats) {
  const week = [13.1, -3.3]
  const day = [8.6, 6.9]
  const at = (w, d) => [34 + w * week[0] + d * day[0], 306 + w * week[1] + d * day[1]]
  const gap = 0.84
  const [wx, wy] = week.map((v) => v * gap)
  const [dx, dy] = day.map((v) => v * gap)
  const { weeks, best } = stats
  const busy = weeks.flat().map((d) => d.count).filter(Boolean).sort((a, b) => a - b)
  const level = (count) => Math.min(3, Math.floor((4 * busy.filter((v) => v < count).length) / busy.length))
  const today = weeks.at(-1).at(-1).date

  // The far end is drawn first, so nearer blocks cover it.
  const blocks = weeks.map((list, w) => {
    const cells = list.map(({ date, count, weekday }) => {
      const [x, y] = at(w, weekday)
      const h = count ? 5 + 82 * Math.sqrt(count / best.count) : 2
      const fill = count ? t.levels[level(count)] : t.empty
      const block =
        `<path fill="${fill}" d="M0 ${n(-h)}l${n(wx)} ${n(wy)}l${n(dx)} ${n(dy)}l${n(-wx)} ${n(-wy)}z"/>` +
        `<path fill="${count ? mix(fill, 0.22) : fill}" d="M0 ${n(-h)}l${n(dx)} ${n(dy)}v${n(h)}l${n(-dx)} ${n(-dy)}z"/>` +
        `<path fill="${count ? mix(fill, 0.45) : fill}" d="M${n(dx)} ${n(dy - h)}l${n(wx)} ${n(wy)}v${n(h)}l${n(-wx)} ${n(-wy)}z"/>`
      const grow = count ? `<g class="b" style="animation-delay:${w * 16 + weekday * 24}ms">${block}</g>` : block
      const mark = date === today
        ? `<path class="p" fill="none" stroke="${t.accent}" stroke-width="2" d="M0 ${n(-h)}l${n(wx)} ${n(wy)}l${n(dx)} ${n(dy)}l${n(-wx)} ${n(-wy)}z"/>`
        : ''
      return `<g transform="translate(${n(x)} ${n(y)})">${grow}${mark}</g>`
    })
    return `<g class="w" style="animation-delay:${2400 + w * 45}ms">${cells.join('')}</g>`
  }).reverse()

  // A month is named at its first full week, and the names lie flat along the front edge.
  const months = weeks.map((list, w) => {
    const first = new Date(list[0].date)
    if (w === 0 || w > 51 || first.getUTCDate() > 7) return ''
    const [x, y] = at(w, 7)
    const name = first.toLocaleString('en-US', { month: 'short', timeZone: 'UTC' })
    return `<g transform="matrix(1 ${(week[1] / week[0]).toFixed(3)} 0 1 ${n(x + 4)} ${n(y + 14)})">${text(name, 0, 0, 13, t.muted)}</g>`
  })

  const facts = [
    ['flame', 'Current streak', days(stats.current)],
    ['trophy', 'Longest streak', days(stats.longest)],
    ['zap', 'Most in one day', comma(best.count)],
  ].map(([name, label, value], i) => {
    const x = 386 + i * 150
    return iconTile(name, x, 330, 38, t) + text(value, x + 47, 346, 18, t.ink, { weight: 'bold' }) + text(label, x + 47, 365, 12.5, t.muted)
  })

  return svg(844, 400, `
.b{animation:grow .7s cubic-bezier(.2,.8,.2,1) backwards}
@keyframes grow{from{transform:scaleY(.35)}}
.w{animation:wave 9s ease-in-out infinite}
@keyframes wave{0%,10%,100%{transform:none}5%{transform:translateY(-6px)}}
.p{animation:pulse 1.8s ease-in-out infinite}
@keyframes pulse{50%{opacity:.15}}`,
  card(844, 400, t) + blocks.join('') + months.join('') +
  text(comma(stats.year), 32, 88, 68, t.ink, { weight: 'bold' }) +
  text('contributions in the last year', 35, 118, 18, t.muted) + facts.join(''))
}

function numbers(t, stats) {
  const cells = [
    ['calendar-days', comma(stats.allTime), 'Contributions'],
    ['git-pull-request', comma(stats.merged), 'Pull requests merged'],
    ['star', comma(stats.stars), 'Stars earned'],
    ['book-marked', comma(stats.repos), 'Public repositories'],
  ].map(([name, value, label], i) => {
    const x = 26 + (i % 2) * 190
    const y = 64 + Math.floor(i / 2) * 90
    return `<g class="f" style="animation-delay:${i * 110}ms">${iconTile(name, x, y, 40, t)}` +
      text(value, x + 52, y + 31, 30, t.ink, { weight: 'bold' }) + text(label, x, y + 62, 14, t.muted) + '</g>'
  })
  return svg(420, 252, `
.f{animation:lift .7s cubic-bezier(.2,.8,.2,1) backwards}
@keyframes lift{from{transform:translateY(12px)}}`, card(420, 252, t) + title(`Since ${stats.since}`, t) + cells.join(''))
}

const languageIcons = { TypeScript: 'typescript', JavaScript: 'javascript', Java: 'coffee', Python: 'python', CSS: 'css', HTML: 'html5' }

function languages(t, stats) {
  const rows = stats.languages.map(({ name, share }, i) => {
    const y = 62 + i * 35
    return icon(languageIcons[name] ?? 'code-xml', 26, y, 22, t.accent) +
      text(name, 60, y + 16.5, 15, t.ink) +
      `<rect x="158" y="${y + 7}" width="176" height="8" rx="4" fill="${t.track}"/>` +
      `<rect class="g" style="animation-delay:${i * 120}ms" x="158" y="${y + 7}" width="${n(Math.max(8, 176 * share))}" height="8" rx="4" fill="${t.accent}"/>` +
      text(share < 0.01 ? '<1%' : `${Math.round(share * 100)}%`, 394, y + 16.5, 15, t.ink, { anchor: 'end' })
  })
  return svg(420, 252, `
.g{transform-box:fill-box;animation:grow 1s cubic-bezier(.2,.8,.2,1) backwards}
@keyframes grow{from{transform:scaleX(.5)}}`,
  card(420, 252, t) + title('Code in public repositories', t) + rows.join(''))
}

const stack = {
  backend: ['Backend', [['coffee', 'Java'], ['springboot', 'Spring Boot'], ['springsecurity', 'Spring Security'], ['nestjs', 'NestJS'], ['radio', 'WebSocket'], ['apachekafka', 'Kafka']]],
  data: ['Data and access', [['postgresql', 'PostgreSQL'], ['mongodb', 'MongoDB'], ['database', 'MySQL'], ['redis', 'Redis'], ['keycloak', 'Keycloak'], ['kong', 'Kong']]],
  frontend: ['Web and mobile', [['typescript', 'TypeScript'], ['react', 'React'], ['nextdotjs', 'Next.js'], ['nuxt', 'Vue and Nuxt'], ['smartphone', 'React Native'], ['threedotjs', 'Three.js']]],
  shipping: ['Shipping', [['docker', 'Docker'], ['cloud', 'AWS'], ['jenkins', 'Jenkins'], ['githubactions', 'GitHub Actions'], ['gitlab', 'GitLab CI'], ['flask-conical', 'Integration tests']]],
}

function stackCard(t, [heading, items]) {
  const cells = items.map(([name, label], i) => {
    const x = 26 + (i % 2) * 186
    const y = 64 + Math.floor(i / 2) * 50
    return iconTile(name, x, y, 38, t) + text(label, x + 50, y + 24.5, 15.5, t.ink)
  })
  return svg(420, 226, '', card(420, 226, t) + title(heading, t) + cells.join(''))
}

// These carry their own background, so one version works on a light and a dark page.
function pill(label, { name, dot, height = 40, size = 16, back = '#d44500', front = '#fff' }) {
  const lead = name ? 26 : dot ? 18 : 0
  const pad = height * 0.45
  const width = Math.ceil(pad * 2 + lead + measure(label, size, 'text'))
  const middle = height / 2
  return svg(width, height, `
.d{transform-box:fill-box;transform-origin:center;animation:ping 1.8s ease-out infinite}
@keyframes ping{from{opacity:.9}to{opacity:0;transform:scale(2.6)}}`,
  `<rect width="${width}" height="${height}" rx="${middle}" fill="${back}"/>` +
  (name ? icon(name, pad, middle - 9, 18, front) : '') +
  (dot ? `<circle class="d" cx="${pad + 5}" cy="${middle}" r="4" fill="${front}"/><circle cx="${pad + 5}" cy="${middle}" r="4" fill="${front}"/>` : '') +
  text(label, pad + lead, middle + size * 0.355, size, front))
}

// ---------- numbers from GitHub ----------

// `list` is one entry per day, oldest first. A quiet today does not end a streak: the day is not over.
export function streaks(list) {
  let run = 0
  let longest = 0
  list.forEach(({ count }, i) => {
    if (count) run += 1
    else if (i < list.length - 1) run = 0
    longest = Math.max(longest, run)
  })
  return { current: run, longest }
}

async function ask(query) {
  const response = await fetch('https://api.github.com/graphql', {
    method: 'POST',
    headers: { authorization: `bearer ${process.env.GITHUB_TOKEN}` },
    body: JSON.stringify({ query }),
  })
  const { data, errors } = await response.json()
  if (!response.ok || errors) throw new Error(`GitHub answered ${response.status}: ${JSON.stringify(errors)}`)
  return data
}

const calendarFields = 'contributionCalendar { totalContributions weeks { contributionDays { date weekday contributionCount } } }'
const readDays = (weeks) =>
  weeks.map((w) => w.contributionDays.map((d) => ({ date: d.date, weekday: d.weekday, count: d.contributionCount })))

export async function collect() {
  // Only public things are counted, so the result does not depend on whose token is used.
  const { user, pulls } = await ask(`{
    user(login: "${LOGIN}") {
      contributionsCollection { contributionYears ${calendarFields} }
      repositories(first: 100, ownerAffiliations: OWNER, privacy: PUBLIC, isFork: false) {
        totalCount
        nodes { stargazerCount languages(first: 20) { edges { size node { name } } } }
      }
    }
    pulls: search(type: ISSUE, query: "author:${LOGIN} is:pr is:public is:merged") { issueCount }
  }`)
  const { contributionYears, contributionCalendar } = user.contributionsCollection
  const years = [...contributionYears].sort()
  const history = await ask(`{ user(login: "${LOGIN}") { ${years
    .map((y) => `y${y}: contributionsCollection(from: "${y}-01-01T00:00:00Z", to: "${y}-12-31T23:59:59Z") { ${calendarFields} }`)
    .join(' ')} } }`)
  const calendars = years.map((y) => history.user[`y${y}`].contributionCalendar)

  const weeks = readDays(contributionCalendar.weeks)
  const last = weeks.at(-1).at(-1).date
  const everyDay = calendars.flatMap((c) => readDays(c.weeks).flat()).filter((d) => d.date <= last)

  // Notebooks are left out: their size is mostly saved output, not code.
  const sizes = {}
  for (const { size, node } of user.repositories.nodes.flatMap((r) => r.languages.edges))
    if (node.name !== 'Jupyter Notebook') sizes[node.name] = (sizes[node.name] ?? 0) + size
  const total = Object.values(sizes).reduce((a, b) => a + b, 0)

  return {
    weeks,
    year: contributionCalendar.totalContributions,
    best: weeks.flat().reduce((a, b) => (b.count > a.count ? b : a)),
    ...streaks(everyDay),
    allTime: calendars.reduce((sum, c) => sum + c.totalContributions, 0),
    since: years[0],
    merged: pulls.issueCount,
    stars: user.repositories.nodes.reduce((sum, r) => sum + r.stargazerCount, 0),
    repos: user.repositories.totalCount,
    languages: Object.entries(sizes).sort((a, b) => b[1] - a[1]).slice(0, 5).map(([name, size]) => ({ name, share: size / total })),
  }
}

// ---------- run ----------

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const stats = await collect()
  const out = here('../assets/')
  for (const folder of ['stats', 'stack', 'ui']) mkdirSync(new URL(folder, out), { recursive: true })
  const save = (name, content) => writeFileSync(new URL(name, out), content)

  for (const [theme, t] of Object.entries(themes)) {
    save(`ui/banner-${theme}.svg`, banner(t))
    save(`stats/calendar-${theme}.svg`, calendar(t, stats))
    save(`stats/numbers-${theme}.svg`, numbers(t, stats))
    save(`stats/languages-${theme}.svg`, languages(t, stats))
    for (const [name, group] of Object.entries(stack)) save(`stack/${name}-${theme}.svg`, stackCard(t, group))
  }
  save('ui/portfolio.svg', pill('Portfolio', { name: 'globe' }))
  save('ui/linkedin.svg', pill('LinkedIn', { name: 'linkedin' }))
  save('ui/email.svg', pill('Email', { name: 'mail' }))
  save('ui/active.svg', pill('Active now', { dot: true, height: 26, size: 13 }))
  save('ui/active-soft.svg', pill('Active now', { dot: true, height: 26, size: 13, back: '#ffdccb', front: '#ad3700' }))

  const { weeks, ...summary } = stats
  console.log(summary)
}
