import { useRef, useState, type KeyboardEvent } from 'react'
import { ArrowUpRight, ChevronDown, Database, Download, FileText, Workflow } from 'lucide-react'
import { motion } from 'motion/react'
import { profile } from './data/profile'
import { stack } from './data/stack'
import { useMedia } from './useMedia'

const tabs = ['About Me', 'Résumé', 'Tech Stack'] as const

const certificates = ['OpenAI Academy · AI Foundations', 'IBM · Data Fundamentals', 'AWS Educate · Cloud 101', 'Goldman Sachs · Software Engineering Job Simulation']

function About() {
  return <div className="about-grid">
    <figure className="dark-panel portrait-panel">
      <div className="portrait-frame">
        <img src={profile.portrait} srcSet={profile.badgePortrait + ' 500w, ' + profile.portrait + ' 900w'}
          sizes="(max-width: 700px) 90vw, (max-width: 1100px) 40vw, 460px" width="900" height="900"
          alt={'Monochrome portrait of ' + profile.name} loading="lazy" decoding="async" />
        <span className="photo-label dossier-id mono">Dossier // DJH-01</span>
        <span className="photo-label photo-location mono">{profile.location}</span>
      </div>
      <figcaption><p className="eyebrow">B.Tech CSE · {profile.studyPeriod}</p><p className="muted">{profile.university} · {profile.location}</p></figcaption>
    </figure>
    <div className="about-cards">
      <div className="light-panel">
        <h3 className="eyebrow">01 / Background &amp; Philosophy</h3>
        <p>I study Computer Science and Engineering at Kaziranga University. I build data pipelines and desktop tools with a focus on reliable processing, visible system state, and interfaces that respond directly to a user’s actions.</p>
      </div>
      <div className="dark-panel">
        <h3 className="eyebrow">02 / Systems Focus</h3>
        <p className="muted">Batch ETL, data validation, PostgreSQL, pipeline observability, and small tools that make system behavior easier to inspect.</p>
      </div>
      <div className="dark-panel">
        <h3 className="eyebrow">03 / Open Source</h3>
        <p className="muted">Submitted documentation fixes for the Airbyte PostgreSQL connector, including JDBC and authentication references.</p>
      </div>
      <div className="dark-panel mobile-focus">
        <h3 className="eyebrow">Systems &amp; Open Source</h3>
        <p className="muted">Exploring PostgreSQL, pipeline observability, and data validation. I’ve submitted documentation fixes to Airbyte’s PostgreSQL connector.</p>
      </div>
      <div className="dark-panel learning">
        <h3 className="eyebrow">04 / Current Learning</h3>
        <p className="muted">Exploring data modeling, workflow orchestration, and repeatable ways to validate what reaches the warehouse.</p>
      </div>
    </div>
  </div>
}

function Resume() {
  return <>
    <div className="resume-bar">
      <div><p className="eyebrow">Curriculum Vitae</p><p className="muted">Computer Science Undergraduate · Data Engineering</p></div>
      <div className="resume-actions">
        <a className="action-button" target="_blank" rel="noreferrer" href={profile.resume}><FileText size={16} aria-hidden="true" /> View Résumé</a>
        <a className="action-button primary" download="Dhruba-Jyoti-Hazarika-Resume.pdf" href={profile.resume}><Download size={16} aria-hidden="true" /> Download PDF</a>
      </div>
    </div>
    <div className="resume-grid">
      <details className="dark-panel" open>
        <summary className="eyebrow">Education &amp; Credentials <ChevronDown size={16} aria-hidden="true" /></summary>
        <h4>{profile.education}</h4><p className="muted">{profile.university} · {profile.studyPeriod}</p>
        <h4>Certifications &amp; Training</h4>
        <ul className="muted">{certificates.map(item => <li key={item}>{item}</li>)}</ul>
      </details>
      <details className="dark-panel" open>
        <summary className="eyebrow">Projects &amp; Open Source <ChevronDown size={16} aria-hidden="true" /></summary>
        <h4>E-Commerce Data Pipeline</h4><p className="muted">Batch warehouse with staging, validation, transactional merges, and SQL reporting.</p>
        <h4>Independent Projects</h4><p className="muted">STRATUM pipeline observability, DRIP usage monitoring, and Sway local file transfer.</p>
        <h4>Airbyte</h4><p className="muted">Submitted fixes to outdated PostgreSQL connector documentation links.</p>
        <a className="text-link" href="https://github.com/airbytehq/airbyte/pull/94603" target="_blank" rel="noreferrer">Pull request #94603 <ArrowUpRight size={13} aria-hidden="true" /></a>
      </details>
      <details className="dark-panel" open>
        <summary className="eyebrow">Technical Skills <ChevronDown size={16} aria-hidden="true" /></summary>
        <h4>Languages</h4><p className="muted">Python, SQL, JavaScript</p>
        <h4>Data Engineering</h4><p className="muted">ETL, batch processing, PostgreSQL, Airflow, Pandas, data modeling and validation.</p>
        <h4>Tools</h4><p className="muted">Docker Compose, FastAPI, Git, SQLite, REST APIs.</p>
      </details>
    </div>
  </>
}

function Stack() {
  return <div className="stack-grid">{stack.map(group => (
    <div className={group.roadmap ? 'dark-panel stack-roadmap' : 'dark-panel'} key={group.title}>
      <h3 className="eyebrow">{group.title}</h3>
      <p className="stack-summary muted">{group.summary}</p>
      <ul>{group.tools.map(tool => (
        <li key={tool.name}>
          {tool.icon ? (
            <svg className="stack-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
              <path fill={tool.color ?? 'currentColor'} d={tool.icon.path} />
            </svg>
          ) : tool.name === 'SQL' ? <Database className="stack-icon" aria-hidden="true" /> : <Workflow className="stack-icon" aria-hidden="true" />}
          {tool.name}
        </li>
      ))}</ul>
    </div>
  ))}</div>
}

export default function Dossier() {
  const [selected, setSelected] = useState(0)
  const reduce = useMedia('(prefers-reduced-motion: reduce)')
  const controls = useRef<Array<HTMLButtonElement | null>>([])

  function keyboard(event: KeyboardEvent<HTMLButtonElement>) {
    const key = event.key
    if (!['ArrowRight', 'ArrowLeft', 'Home', 'End'].includes(key)) return
    event.preventDefault()
    const next = key === 'Home' ? 0 : key === 'End' ? tabs.length - 1
      : (selected + (key === 'ArrowRight' ? 1 : -1) + tabs.length) % tabs.length
    setSelected(next)
    controls.current[next]?.focus()
  }

  return (
    <section id="about" className="section-pad dossier" aria-labelledby="dossier-title">
      <div className="shell">
        <div className="section-head dossier-head">
          <div><p className="eyebrow">02 — Personal Dossier</p><h2 id="dossier-title">Behind the Build<span className="accent">.</span></h2></div>
          <div className="tabs" role="tablist" aria-label="Personal dossier">
            {tabs.map((label, index) => <button key={label} ref={node => { controls.current[index] = node }} type="button" className="mono"
              role="tab" id={'dossier-tab-' + index} aria-controls={'dossier-panel-' + index} aria-selected={selected === index}
              tabIndex={selected === index ? 0 : -1} onKeyDown={keyboard} onClick={() => setSelected(index)}>{label}</button>)}
          </div>
        </div>
        {[About, Resume, Stack].map((Panel, index) => (
          <motion.div key={index} id={'dossier-panel-' + index} role="tabpanel" aria-labelledby={'dossier-tab-' + index}
            tabIndex={0} hidden={selected !== index} initial={false}
            animate={selected === index ? { opacity: 1, y: 0 } : { opacity: 0, y: 6 }} transition={{ duration: reduce ? 0 : 0.17 }}>
            <Panel />
          </motion.div>
        ))}
      </div>
    </section>
  )
}

