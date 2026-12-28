import { useEffect, useRef, type CSSProperties } from 'react'
import { ArrowUpRight } from 'lucide-react'
import { siGithub } from 'simple-icons'
import snapshot from './data/contributions.json'
import { asset, profile } from './data/profile'

const dayMs = 86_400_000
const firstDay = Date.parse(snapshot.from)
const lastDay = Date.parse(snapshot.through)
const offset = new Date(firstDay).getUTCDay()
const dayCount = Math.round((lastDay - firstDay) / dayMs) + 1
const weekCount = Math.ceil((dayCount + offset) / 7)
const activityByDate = new Map(snapshot.activity.map(day => [day.date, day]))
const shortDate = new Intl.DateTimeFormat('en', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' })
const monthLabel = new Intl.DateTimeFormat('en', { month: 'short', timeZone: 'UTC' })
const days = Array.from({ length: dayCount }, (_, index) => {
  const date = new Date(firstDay + index * dayMs)
  const iso = date.toISOString().slice(0, 10)
  const { count = 0, level = 0 } = activityByDate.get(iso) ?? {}
  return {
    iso, count, level,
    dateLabel: shortDate.format(date),
    month: date.getUTCDate() === 1 ? monthLabel.format(date) : null,
    column: 1 + Math.floor((offset + index) / 7),
    row: 1 + date.getUTCDay(),
  }
})

function ContributionCalendar() {
  const scroll = useRef<HTMLDivElement>(null)
  const through = shortDate.format(lastDay)

  useEffect(() => {
    const pane = scroll.current
    if (pane) pane.scrollLeft = pane.scrollWidth - pane.clientWidth
  }, [])

  return (
    <figure className="contribution-panel" aria-labelledby="contribution-heading">
      <div className="contribution-header">
        <a className="github-profile-link" href={profile.github} target="_blank" rel="noreferrer" aria-label={'GitHub profile for ' + profile.handle}>
          <span className="github-mark">
            <svg aria-hidden="true" viewBox="0 0 24 24" width="25" height="25" fill="currentColor">
              <path d={siGithub.path} />
            </svg>
          </span>
          <span><strong>GitHub</strong><span className="mono muted">@{profile.handle}</span></span>
          <ArrowUpRight className="github-link-arrow" size={16} aria-hidden="true" />
        </a>
        <h3 id="contribution-heading"><strong>{snapshot.total.toLocaleString('en')}</strong> public contributions</h3>
      </div>
      <div className="contribution-scroll" ref={scroll} tabIndex={0} role="region" aria-label="Contribution calendar, scroll horizontally to view earlier months">
        <div className="contribution-chart" role="img"
          aria-label={snapshot.total + ' public GitHub contributions from ' + shortDate.format(firstDay) + ' to ' + through}
          style={{ '--contribution-weeks': weekCount } as CSSProperties}>
          <div className="contribution-months mono muted" aria-hidden="true">
            {days.map(day => day.month && <span key={day.iso} style={{ gridColumn: day.column }}>{day.month}</span>)}
          </div>
          <div className="contribution-weekdays mono muted" aria-hidden="true">
            <span style={{ gridRow: 2 }}>Mon</span><span style={{ gridRow: 4 }}>Wed</span><span style={{ gridRow: 6 }}>Fri</span>
          </div>
          <div className="contribution-days" aria-hidden="true">
            {days.map(day => <span key={day.iso} data-date={day.iso} data-level={day.level}
              style={{ gridColumn: day.column, gridRow: day.row }}
              title={day.dateLabel + ' · ' + day.count + (day.count === 1 ? ' contribution' : ' contributions')} />)}
          </div>
        </div>
      </div>
      <figcaption className="contribution-caption mono muted">
        <span>Through <time dateTime={snapshot.through}>{through}</time></span>
        <span className="contribution-legend" aria-label="Colors range from fewer to more contributions">
          Less <span className="contribution-swatches" aria-hidden="true">
            {[0, 1, 2, 3, 4].map(level => <i key={level} data-level={level} />)}
          </span> More
        </span>
      </figcaption>
    </figure>
  )
}

export default function Contact() {
  return (
    <section id="contact" className="section-pad contact" aria-labelledby="contact-heading">
      <div className="shell">
        <div className="contact-intro">
          <p className="eyebrow">03 — Contact</p>
          <h2 id="contact-heading">Let’s build something<span className="accent">.</span></h2>
          <a className="action-button contact-primary" href={profile.linkedin} target="_blank" rel="noreferrer">
            <img src={asset('images/linkedin.svg')} width="16" height="16" alt="" />
            Connect on LinkedIn <ArrowUpRight size={15} aria-hidden="true" />
          </a>
        </div>
        <ContributionCalendar />
      </div>
    </section>
  )
}
