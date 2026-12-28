import { Component, lazy, Suspense, useEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { FlipHorizontal2, RotateCcw } from 'lucide-react'
import { profile } from '../data/profile'
import { useMedia } from '../useMedia'

const BadgeScene = lazy(() => import('./IdentityBadgeScene'))

type OrientationAPI = typeof DeviceOrientationEvent & {
  requestPermission?: () => Promise<'granted' | 'denied'>
}

class SceneBoundary extends Component<{ children: ReactNode; onFailure: () => void }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() { return { failed: true } }
  componentDidCatch() { this.props.onFailure() }
  render() { return this.state.failed ? null : this.props.children }
}

function BadgeFallback({ flipped, intro, onFlip }: { flipped: boolean; intro: boolean; onFlip: () => void }) {
  return (
    <div className="badge-fallback">
      <div className="fallback-strap" />
      <button type="button" className="badge-fallback-button" data-flipped={flipped} data-intro={intro} onClick={onFlip}
        aria-label={flipped ? 'Show front of identity pass' : 'Show reverse of identity pass'}>
        <div className="badge-flipper" aria-hidden="true">
          <div className="badge-face badge-front">
            <i className="badge-slot" />
            <div className="badge-meta mono"><span>DJH // 001</span><span>Pass 2026</span></div>
            <img src={profile.badgePortrait} alt="" width="448" height="448" fetchPriority="high" />
            <strong>{profile.name}</strong><span className="mono badge-role">{profile.role}</span>
            <div className="badge-bottom mono"><span>{profile.location}</span><span>CS / Systems</span></div>
          </div>
          <div className="badge-face badge-reverse">
            <i className="badge-slot" />
            <span className="mono badge-meta">DJH // Personal Profile</span>
            <strong>{profile.name}</strong>
            <p>{profile.role}<br />{profile.location}</p>
            <span className="mono">GitHub / {profile.handle}</span>
          </div>
        </div>
      </button>
    </div>
  )
}

export default function Hero({ paused }: { paused: boolean }) {
  const reduce = useMedia('(prefers-reduced-motion: reduce)')
  const narrow = useMedia('(max-width: 700px)')
  const stage = useRef<HTMLDivElement>(null)
  const [visible, setVisible] = useState(true)
  const [enabled, setEnabled] = useState(false)
  const [ready, setReady] = useState(false)
  const [failed, setFailed] = useState(false)
  const [unavailable, setUnavailable] = useState(false)
  const [interacted, setInteracted] = useState(false)
  const [flipped, setFlipped] = useState(false)
  const [reset, setReset] = useState(0)
  const [motionPermission, setMotionPermission] = useState<'idle' | 'prompting' | 'granted' | 'denied'>('idle')
  const orientation = window.DeviceOrientationEvent as OrientationAPI | undefined

  async function enableTilt() {
    if (!orientation?.requestPermission) return
    setMotionPermission('prompting')
    try {
      setMotionPermission(await orientation.requestPermission())
    } catch {
      setMotionPermission('denied')
    }
  }

  function flip() {
    setInteracted(true)
    setFlipped(value => !value)
  }

  useEffect(() => {
    const node = stage.current
    if (!node) return
    const observer = new IntersectionObserver(([entry]) => setVisible(entry.isIntersecting))
    observer.observe(node)
    return () => observer.disconnect()
  }, [])

  useEffect(() => {
    if (reduce || !visible || paused || enabled || unavailable) return
    const timer = window.setTimeout(() => {
      const probe = document.createElement('canvas').getContext('webgl2', { failIfMajorPerformanceCaveat: false })
      if (!probe) {
        setUnavailable(true)
        return
      }
      probe.getExtension('WEBGL_lose_context')?.loseContext()
      setEnabled(true)
    }, 120)
    return () => window.clearTimeout(timer)
  }, [reduce, visible, paused, enabled, unavailable])

  useEffect(() => { if (reduce) setReady(false) }, [reduce])

  const renderScene = enabled && !reduce && !failed
  return (
    <section id="hero" className="hero" aria-label="Identity pass">
      <div className="hero-light" />
      <div className="shell hero-meta">
        <p className="eyebrow"><span className="desktop-only">Studio Archive / 2026</span><span className="mobile-only">Assam, IN · 2026</span></p>
        <div className="badge-controls">
          {renderScene && ready && orientation?.requestPermission && motionPermission !== 'granted' && (
            <button type="button" className="small-button" onClick={enableTilt} disabled={motionPermission === 'prompting'}>
              {motionPermission === 'denied' ? 'Retry tilt' : 'Enable tilt'}
            </button>
          )}
          <button type="button" className="small-button icon-button" aria-label="Reset identity pass" title="Reset identity pass" onClick={() => setReset(value => value + 1)} hidden={!renderScene || !ready}><RotateCcw size={14} aria-hidden="true" /></button>
          <button type="button" className="small-button icon-button" aria-label="Flip ID Card" title="Flip ID card" aria-pressed={flipped} onClick={flip}>
            <FlipHorizontal2 size={15} aria-hidden="true" />
          </button>
        </div>
      </div>
      <div ref={stage} className="badge-stage">
        {(!renderScene || !ready) && (
          <BadgeFallback flipped={flipped} onFlip={flip} intro={!reduce && !interacted && (unavailable || (failed && !ready))} />
        )}
        {renderScene && <SceneBoundary onFailure={() => setFailed(true)}>
          <Suspense fallback={null}>
            <BadgeScene active={visible && !paused} narrow={narrow} flipped={flipped} reset={reset} intro={!interacted}
              onFlip={flip} onReady={() => setReady(true)} onFailure={() => setFailed(true)} />
          </Suspense>
        </SceneBoundary>}
      </div>
      <p className="sr-only">{profile.name}, {profile.role}. {profile.location}.</p>
      <div className="shell hero-wordmark">
        <h1>{profile.brand}<span className="accent" aria-hidden="true">.</span></h1>
      </div>
    </section>
  )
}
