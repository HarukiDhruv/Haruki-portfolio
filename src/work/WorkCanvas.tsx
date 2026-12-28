import { useEffect, useRef, useState } from 'react'
import type { CSSProperties, PointerEvent } from 'react'
import { animate, motion, useMotionValue } from 'motion/react'
import { LayoutList, RotateCcw } from 'lucide-react'
import { projects, projectHref, projectNumber, type Project } from '../data/projects'
import { useMedia } from '../useMedia'

interface Drag {
  id: number
  startX: number
  startY: number
  originX: number
  originY: number
  lastX: number
  lastY: number
  lastTime: number
  vx: number
  vy: number
  moved: boolean
}

const clamp = (value: number, low: number, high: number) => Math.min(Math.max(value, low), high)

export function ProjectImage({ project, priority = false }: { project: Project; priority?: boolean }) {
  return (
    <figure className="project-image">
      <img src={priority ? project.image : project.image.replace(/\.webp$/, '-small.webp')} alt={project.alt} draggable={false} loading={priority ? 'eager' : 'lazy'} decoding="async" />
      {project.concept && <figcaption>Concept preview</figcaption>}
    </figure>
  )
}

function ProjectCard({ project, index, canvas, stacked, reset, layer, raise, onOpen }: {
  project: Project
  index: number
  canvas: React.RefObject<HTMLDivElement | null>
  stacked: boolean
  reset: number
  layer: number
  raise: () => void
  onOpen: (project: Project, node: HTMLAnchorElement) => void
}) {
  const item = useRef<HTMLDivElement>(null)
  const drag = useRef<Drag | null>(null)
  const suppressClick = useRef(false)
  const animations = useRef<Array<{ stop: () => void }>>([])
  const [dragging, setDragging] = useState(false)
  const x = useMotionValue(0)
  const y = useMotionValue(0)
  const reduce = useMedia('(prefers-reduced-motion: reduce)')
  const [left, top, rotation] = project.position

  function stop() {
    animations.current.forEach(animation => animation.stop())
    animations.current = []
  }

  function bound(nextX: number, nextY: number) {
    const card = item.current
    const stage = canvas.current
    if (!card || !stage) return [0, 0]
    return [
      clamp(nextX, 9 - card.offsetLeft, stage.clientWidth - card.offsetWidth - card.offsetLeft - 9),
      clamp(nextY, 9 - card.offsetTop, stage.clientHeight - card.offsetHeight - card.offsetTop - 9),
    ]
  }

  function settle(nextX: number, nextY: number) {
    stop()
    if (reduce || stacked) {
      x.set(nextX)
      y.set(nextY)
      return
    }
    const spring = { type: 'spring', stiffness: 220, damping: 28 } as const
    animations.current = [animate(x, nextX, spring), animate(y, nextY, spring)]
  }

  useEffect(() => {
    settle(0, 0)
    return stop
  }, [reset, stacked, reduce])

  useEffect(() => {
    const stage = canvas.current
    if (!stage || stacked) return
    const observer = new ResizeObserver(() => {
      stop()
      const [nextX, nextY] = bound(x.get(), y.get())
      x.set(nextX)
      y.set(nextY)
    })
    observer.observe(stage)
    if (item.current) observer.observe(item.current)
    return () => observer.disconnect()
  }, [stacked])

  function pointerDown(event: PointerEvent<HTMLAnchorElement>) {
    suppressClick.current = false
    if (stacked || event.button !== 0 || event.pointerType === 'touch' || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
    stop()
    drag.current = {
      id: event.pointerId, startX: event.clientX, startY: event.clientY,
      originX: x.get(), originY: y.get(), lastX: event.clientX, lastY: event.clientY,
      lastTime: event.timeStamp, vx: 0, vy: 0, moved: false,
    }
    event.currentTarget.setPointerCapture(event.pointerId)
  }

  function pointerMove(event: PointerEvent<HTMLAnchorElement>) {
    const active = drag.current
    if (!active || active.id !== event.pointerId) return
    const offsetX = event.clientX - active.startX
    const offsetY = event.clientY - active.startY
    if (!active.moved) {
      if (Math.hypot(offsetX, offsetY) < 6) return
      active.moved = true
      suppressClick.current = true
      raise()
      setDragging(true)
    }
    const elapsed = Math.max(event.timeStamp - active.lastTime, 12)
    active.vx = active.vx * 0.3 + (event.clientX - active.lastX) / elapsed * 0.7
    active.vy = active.vy * 0.3 + (event.clientY - active.lastY) / elapsed * 0.7
    active.lastX = event.clientX
    active.lastY = event.clientY
    active.lastTime = event.timeStamp
    const [nextX, nextY] = bound(active.originX + offsetX, active.originY + offsetY)
    x.set(nextX)
    y.set(nextY)
  }

  function pointerEnd(event: PointerEvent<HTMLAnchorElement>) {
    const active = drag.current
    if (!active || event.pointerId !== active.id) return
    drag.current = null
    if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId)
    setDragging(false)
    if (!active.moved) return
    const momentum = !reduce && event.type === 'pointerup' && event.timeStamp - active.lastTime < 95 ? 105 : 0
    const [nextX, nextY] = bound(
      x.get() + clamp(active.vx * momentum, -105, 105),
      y.get() + clamp(active.vy * momentum, -105, 105),
    )
    settle(nextX, nextY)
  }

  return (
    <motion.div ref={item} className="work-position" style={{
      x, y, zIndex: layer, ...({ '--card-left': left / 1184, '--card-top': top + 'px' } as CSSProperties),
    }}>
      <article className="work-entry">
        <motion.a
          className={'work-card card-' + project.id}
          href={projectHref(project)}
          draggable={false}
          data-dragging={dragging}
          aria-label={'View ' + project.title + ' case study'}
          animate={{ rotate: stacked ? 0 : dragging ? rotation * 0.35 + 0.9 : rotation, scale: dragging && !reduce ? 1.025 : 1 }}
          transition={reduce ? { duration: 0 } : { type: 'spring', stiffness: 330, damping: 28 }}
          onPointerDown={pointerDown}
          onPointerMove={pointerMove}
          onPointerUp={pointerEnd}
          onPointerCancel={pointerEnd}
          onLostPointerCapture={pointerEnd}
          onDragStart={event => event.preventDefault()}
          onFocus={event => { if (event.currentTarget.matches(':focus-visible')) raise() }}
          onClick={event => {
            if (event.button || event.ctrlKey || event.shiftKey || event.altKey || event.metaKey) return
            event.preventDefault()
            if (event.detail && suppressClick.current) {
              suppressClick.current = false
              return
            }
            onOpen(project, event.currentTarget)
          }}
        >
          <div className="card-title"><h3>{project.title}</h3><span className="mono">{projectNumber(index)} / {project.label}</span></div>
          <ProjectImage project={project} />
          <p>{project.summary}</p>
        </motion.a>
      </article>
    </motion.div>
  )
}

export default function WorkCanvas({ onOpen }: { onOpen: (project: Project, node: HTMLAnchorElement) => void }) {
  const canvas = useRef<HTMLDivElement>(null)
  const narrow = useMedia('(max-width: 929px)')
  const [list, setList] = useState(false)
  const [reset, setReset] = useState(0)
  const [order, setOrder] = useState(projects.map(project => project.id))

  return (
    <section id="work" className="work-section section-pad" aria-labelledby="work-title">
      <div className="shell">
        <div className="section-head work-head">
          <div><p className="eyebrow">01 — Selected Work</p><h2 id="work-title">Engineered Artifacts</h2></div>
          {!narrow && <div className="work-actions">
            <button className="small-button icon-button" type="button" aria-label="Reset layout" title="Reset layout" onClick={() => {
              setOrder(projects.map(project => project.id))
              setReset(value => value + 1)
            }} disabled={list}><RotateCcw size={14} aria-hidden="true" /></button>
            <button className="small-button" type="button" aria-pressed={list} onClick={() => setList(value => !value)}>
              <LayoutList size={14} aria-hidden="true" /> List
            </button>
          </div>}
        </div>
        <div ref={canvas} className="work-canvas" data-list={list}>
          {projects.map((project, index) => (
            <ProjectCard key={project.id} project={project} index={index} canvas={canvas}
              stacked={narrow || list} reset={reset} layer={10 + order.indexOf(project.id)}
              raise={() => setOrder(previous => [...previous.filter(id => id !== project.id), project.id])} onOpen={onOpen} />
          ))}
        </div>
      </div>
    </section>
  )
}



