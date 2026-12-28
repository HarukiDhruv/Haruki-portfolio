import { useLayoutEffect, useRef } from 'react'
import { ArrowLeft, ArrowUpRight } from 'lucide-react'
import { motion } from 'motion/react'
import { projects, projectHref, projectNumber, type Project } from '../data/projects'
import { ProjectImage } from './WorkCanvas'
import { useMedia } from '../useMedia'

export default function CaseStudy({ project, onClose, onSwitch }: {
  project: Project
  onClose: () => void
  onSwitch: (project: Project) => void
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  const back = useRef<HTMLAnchorElement>(null)
  const index = projects.indexOf(project)
  const reduce = useMedia('(prefers-reduced-motion: reduce)')

  useLayoutEffect(() => {
    const node = dialog.current
    if (node && !node.open) node.showModal()
    document.documentElement.classList.add('case-open')
    back.current?.focus({ preventScroll: true })
    return () => {
      node?.close()
      document.documentElement.classList.remove('case-open')
    }
  }, [])

  useLayoutEffect(() => { dialog.current?.scrollTo(0, 0) }, [project])

  return (
    <dialog ref={dialog} className="case-view" aria-labelledby="case-title" onCancel={event => { event.preventDefault(); onClose() }}>
      <header className="case-header">
        <div className="shell case-nav">
          <a ref={back} href="#work" onClick={event => { event.preventDefault(); onClose() }}><ArrowLeft size={17} aria-hidden="true" /> Back to Portfolio</a>
          <nav aria-label="Project switcher">
            {projects.map(item => <a key={item.id} href={projectHref(item)} aria-current={item === project ? 'page' : undefined}
              className="small-button" onClick={event => {
                if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
                event.preventDefault()
                onSwitch(item)
              }}>{item.shortTitle ?? item.title}</a>)}
          </nav>
          <span className="eyebrow">{projectNumber(index)} / {projectNumber(projects.length - 1)}</span>
        </div>
      </header>
      <main className="shell case-main">
        <motion.div className="case-heading" key={project.id} initial={reduce ? false : { opacity: 0 }} animate={{ opacity: 1 }} transition={reduce ? { duration: 0 } : { duration: 0.3, delay: 0.12 }}>
          <div><p className="eyebrow">{projectNumber(index)} / {project.category}</p><h1 id="case-title">{project.title}</h1></div>
          <div className="case-actions">
            {project.source && <a className="action-button" href={project.source} target="_blank" rel="noreferrer">GitHub <ArrowUpRight size={15} aria-hidden="true" /></a>}
            {project.demo && <a className="action-button primary" href={project.demo} target="_blank" rel="noreferrer">Live Demo <ArrowUpRight size={15} aria-hidden="true" /></a>}
          </div>
        </motion.div>
        <div className="case-art"><ProjectImage project={project} priority /></div>
        <div className="case-details">
          <div><h2 className="mono muted">Problem &amp; Engineering</h2><p>{project.summary} {project.approach}</p></div>
          {project.technologies.length > 0 && <aside className="light-panel">
            <h2 className="eyebrow">Technologies</h2><ul>{project.technologies.map(tech => <li key={tech}>{tech}</li>)}</ul>
          </aside>}
        </div>
      </main>
    </dialog>
  )
}
