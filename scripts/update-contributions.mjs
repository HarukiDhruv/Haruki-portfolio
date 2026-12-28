import { readFile, writeFile } from 'node:fs/promises'

const profile = 'HarukiDhruv'
const endpoint = 'https://github.com/users/' + profile + '/contributions'
const input = process.argv[2]
const html = input ? await readFile(input, 'utf8') : await fetchCalendar()
const tooltipCounts = new Map()

for (const tooltip of html.matchAll(/<tool-tip\b[^>]*\bfor="(contribution-day-component-[^"]+)"[^>]*>\s*(No|[\d,]+) contributions?\b/g)) {
  const [, id, count] = tooltip
  tooltipCounts.set(id, count === 'No' ? 0 : Number(count.replaceAll(',', '')))
}

const days = []
for (const cell of html.matchAll(/<td\b[^>]*\bdata-date="\d{4}-\d{2}-\d{2}"[^>]*>/g)) {
  const date = cell[0].match(/\bdata-date="([^"]+)"/)?.[1]
  const id = cell[0].match(/\bid="([^"]+)"/)?.[1]
  const level = Number(cell[0].match(/\bdata-level="([0-4])"/)?.[1])
  const count = tooltipCounts.get(id)
  if (count === undefined || Number.isNaN(level) || (level === 0) !== (count === 0)) {
    throw new Error('GitHub returned incomplete contribution data for ' + date)
  }
  days.push({ date, level, count })
}
days.sort((a, b) => a.date.localeCompare(b.date))

const reported = Number(html.match(/id="js-contribution-activity-description"[^>]*>\s*([\d,]+)\s+contributions?\b/)?.[1].replaceAll(',', ''))
const total = days.reduce((sum, day) => sum + day.count, 0)
const continuous = days.every((day, index) => index === 0 || Date.parse(day.date) - Date.parse(days[index - 1].date) === 86_400_000)
if (days.length < 365 || days.length > 367 || !continuous || total !== reported) {
  throw new Error('Could not verify a full calendar against GitHub’s reported total; the existing snapshot was left intact.')
}

const snapshot = {
  from: days[0].date,
  through: days.at(-1).date,
  total,
  activity: days.filter(day => day.count),
}

await writeFile(new URL('../src/data/contributions.json', import.meta.url), JSON.stringify(snapshot, null, 2) + '\n')
console.log(profile + ': ' + total + ' public contributions through ' + snapshot.through)

async function fetchCalendar() {
  const response = await fetch(endpoint, { signal: AbortSignal.timeout(20_000) })
  if (!response.ok) throw new Error('GitHub calendar request failed (HTTP ' + response.status + ')')
  return response.text()
}
