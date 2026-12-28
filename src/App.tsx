import { useLayoutEffect, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import Hero from './hero/Hero'
import WorkCanvas from './work/WorkCanvas'
import CaseStudy from './work/CaseStudy'
import Dossier from './Dossier'
import Contact from './Contact'
import { profile } from './data/profile'
import { projects, projectHref, type Project } from './data/projects'
import { useMedia } from './useMedia'
function readProject() {
  return projects.find(project => projectHref(project) === window.location.hash)
}

export default function App() {
  const [project, setProject] = useState(readProject)
  const active = useRef(project)
  const origin = useRef<{ link: HTMLAnchorElement; scroll: number } | null>(null)
  const transition = useRef<ViewTransition | null>(null)
  const home = useRef<HTMLDivElement>(null)
  const reduce = useMedia('(prefers-reduced-motion: reduce)')

  function change(next: Project | undefined, animate = true) {
    if (active.current === next) return
    const previous = active.current
    active.current = next
    const link = origin.current?.link
    const image = link?.querySelector<HTMLElement>('.project-image')
    const returning = previous && !next
    const opening = next && !previous
    const canAnimate = animate && !reduce && image && (returning || opening) && document.startViewTransition
    transition.current?.skipTransition()

    if (canAnimate && opening) image.style.viewTransitionName = 'project-art'
    const update = () => {
      if (image) image.style.viewTransitionName = canAnimate && returning ? 'project-art' : ''
      active.current = next
      flushSync(() => setProject(next))
      if (returning) {
        if (origin.current) {
          window.scrollTo(0, origin.current.scroll)
          link?.focus({ preventScroll: true })
        } else {
          const work = document.getElementById('work')
          work?.scrollIntoView()
          const heading = document.getElementById('work-title')
          heading?.setAttribute('tabindex', '-1')
          heading?.focus({ preventScroll: true })
        }
      }
    }
    if (!canAnimate) {
      update()
      return
    }
    const instance = document.startViewTransition(update)
    transition.current = instance
    void instance.finished.catch(() => {}).finally(() => {
      if (transition.current !== instance) return
      transition.current = null
      image.style.viewTransitionName = ''
    })
  }

  useLayoutEffect(() => {
    const onRoute = () => change(readProject())
    window.addEventListener('popstate', onRoute)
    window.addEventListener('hashchange', onRoute)
    return () => {
      window.removeEventListener('popstate', onRoute)
      window.removeEventListener('hashchange', onRoute)
    }
  }, [reduce])

  useLayoutEffect(() => {
    document.title = project ? project.title + ' | ' + profile.brand : profile.brand
  }, [project])

  useLayoutEffect(() => {
    if (reduce || !home.current) return
    let disposed = false
    let cleanUp: (() => void) | undefined
    void Promise.all([import('gsap'), import('gsap/ScrollTrigger')]).then(([{ default: gsap }, { ScrollTrigger }]) => {
      if (disposed) return
      gsap.registerPlugin(ScrollTrigger)
      const context = gsap.context(() => {
        if (window.scrollY < 100) {
          gsap.from('.hero-wordmark', { y: 10, opacity: 0.72, duration: 0.67, ease: 'power2.out' })
        }
        gsap.timeline({ scrollTrigger: { trigger: '#hero', start: '30% top', end: 'bottom top', scrub: true } })
          .to('.badge-stage', { y: -34, opacity: 0.68, ease: 'none' }, 0)
          .to('.hero-wordmark h1', { y: -13, ease: 'none' }, 0)
        ScrollTrigger.create({
          trigger: '.work-head', start: 'top 95%', once: true,
          onEnter: () => gsap.from('.work-head', { y: 15, opacity: 0.7, duration: 0.48, clearProps: 'transform,opacity' }),
        })
        ScrollTrigger.batch('.work-entry', {
          start: 'top 98%',
          once: true,
          onEnter: elements => gsap.from(elements, { y: 19, rotation: -1.3, opacity: 0.35, stagger: 0.09, duration: 0.50, ease: 'back.out(1.16)', clearProps: 'transform,opacity' }),
        })
      }, home)
      cleanUp = () => context.revert()
    }).catch(() => {})
    return () => {
      disposed = true
      cleanUp?.()
    }
  }, [reduce])

  function open(next: Project, link: HTMLAnchorElement) {
    origin.current = { link, scroll: window.scrollY }
    window.history.pushState({ fromGallery: true }, '', projectHref(next))
    change(next)
  }

  function close() {
    if (window.history.state?.fromGallery) {
      window.history.back()
      return
    }
    window.history.replaceState(null, '', '#work')
    change(undefined)
  }

  function switchProject(next: Project) {
    if (next === active.current) return
    window.history.replaceState(window.history.state, '', projectHref(next))
    change(next, false)
  }

  return (
    <>
      <div ref={home}>
        <a className="skip-link" href="#work">Skip to selected work</a>
        <header className="site-header">
          <div className="shell header-row">
            <div className="header-brand">
              <a className="mini-wordmark" href="#hero" aria-label={profile.brand + ' home'}>{profile.brand}<span className="accent" aria-hidden="true">.</span></a>
              <span className="mono muted desktop-only">26.14° N, 91.73° E — Assam, IN</span>
            </div>
            <nav aria-label="Primary navigation">
              <a href="#work">Work</a><a href="#about">About</a><a href="#contact">Contact</a>
            </nav>
          </div>
        </header>
        <main><Hero paused={!!project} /><WorkCanvas onOpen={open} /><Dossier /><Contact /></main>
        <footer className="site-footer">
          <div className="shell footer-row mono muted">
            <span>{profile.name} · © 2026</span>
          </div>
        </footer>
      </div>
      {project && <CaseStudy project={project} onClose={close} onSwitch={switchProject} />}
    </>
  )
}

