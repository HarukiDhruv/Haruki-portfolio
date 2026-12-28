import { Canvas, useFrame, useThree, type ThreeEvent } from '@react-three/fiber'
import { events } from '@react-three/fiber'
import {
  CuboidCollider, Physics, RigidBody, useBeforePhysicsStep, usePrismaticJoint,
  useRapier, useSphericalJoint, useSpringJoint, type RapierRigidBody,
} from '@react-three/rapier'
import { Suspense, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import type { RefObject } from 'react'
import {
  BufferAttribute, BufferGeometry, CatmullRomCurve3, ExtrudeGeometry, Group, MathUtils,
  OrthographicCamera, Plane, Quaternion, ShapeGeometry, Vector2, Vector3,
} from 'three'
import { badgeHeight, badgeShape, badgeWidth, loadBadgeTextures, slotY } from './badgeModel'

type Body = RefObject<RapierRigidBody>
type Textures = Awaited<ReturnType<typeof loadBadgeTextures>>
interface SceneProps {
  active: boolean
  narrow: boolean
  flipped: boolean
  reset: number
  intro: boolean
  onReady: () => void
  onFailure: () => void
  onFlip: () => void
}

const segmentCount = 3
const samples = 30
const depth = 0.043
const introDuration = 1.65
const maxDragTilt = Math.PI / 9
const maxPhoneTilt = Math.PI / 12

const badgeEvents: typeof events = state => ({
  ...events(state),
  compute(event, current) {
    const area = current.gl.domElement.getBoundingClientRect()
    current.pointer.set((event.clientX - area.x) / area.width * 2 - 1, 1 - (event.clientY - area.y) / area.height * 2)
    current.raycaster.setFromCamera(current.pointer, current.camera)
  },
})

function ContextEvents({ onFailure }: { onFailure: () => void }) {
  const gl = useThree(state => state.gl)
  useEffect(() => {
    const node = gl.domElement
    const lost = (event: Event) => { event.preventDefault(); onFailure() }
    node.addEventListener('webglcontextlost', lost)
    return () => node.removeEventListener('webglcontextlost', lost)
  }, [gl, onFailure])
  return null
}

function Camera({ narrow }: { narrow: boolean }) {
  const { camera, size } = useThree()
  useLayoutEffect(() => {
    const ortho = camera as OrthographicCamera
    ortho.zoom = narrow ? Math.min(85, (size.width - 58) / badgeWidth) : 100
    ortho.position.set(0, -size.height / (2 * ortho.zoom), 10)
    ortho.updateProjectionMatrix()
    ortho.updateMatrixWorld()
  }, [camera, size, narrow])
  return null
}

function Joints({ fixed, bodies, badge, length, stretch }: {
  fixed: Body; bodies: [Body, Body, Body, Body]; badge: Body; length: number; stretch: number
}) {
  usePrismaticJoint(fixed, bodies[0], [[0, 0, 0], [0, 0, 0], [0, -1, 0], [-0.25, stretch]])
  // Counter gravity at rest without keeping the strap rigid under a pull.
  useSpringJoint(fixed, bodies[0], [[0, 0.40, 0], [0, 0, 0], 0, 60, 4.5])
  useSphericalJoint(bodies[0], bodies[1], [[0, 0, 0], [0, length / 2, 0]])
  useSphericalJoint(bodies[1], bodies[2], [[0, -length / 2, 0], [0, length / 2, 0]])
  useSphericalJoint(bodies[2], bodies[3], [[0, -length / 2, 0], [0, length / 2, 0]])
  useSphericalJoint(bodies[3], badge, [[0, -length / 2, 0], [0, slotY, 0]])
  return null
}

function useBadgeGeometry() {
  const model = useMemo(() => {
    const front = new ShapeGeometry(badgeShape())
    const back = new ShapeGeometry(badgeShape(true))
    const edge = new ExtrudeGeometry(badgeShape(), { depth, bevelEnabled: false, curveSegments: 10, steps: 1 })
    for (const geometry of [front, back]) {
      const points = geometry.getAttribute('position')
      const uv = geometry.getAttribute('uv')
      for (let index = 0; index < points.count; index++) {
        uv.setXY(index, points.getX(index) / badgeWidth + 0.5, points.getY(index) / badgeHeight + 0.5)
      }
    }
    return { front, back, edge }
  }, [])
  useEffect(() => () => Object.values(model).forEach(geometry => geometry.dispose()), [model])
  return model
}

function useRibbonGeometry() {
  const ribbon = useMemo(() => {
    const geometry = new BufferGeometry()
    const uv: number[] = []
    const indices: number[] = []
    for (let index = 0; index <= samples; index++) {
      uv.push(0, index / samples, 1, index / samples)
      if (index === samples) continue
      const left = index * 2
      indices.push(left, left + 2, left + 1, left + 1, left + 2, left + 3)
    }
    geometry.setAttribute('position', new BufferAttribute(new Float32Array((samples + 1) * 6), 3))
    geometry.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2))
    geometry.setIndex(indices)
    return geometry
  }, [])
  useEffect(() => () => ribbon.dispose(), [ribbon])
  return ribbon
}

type Capture = { setPointerCapture: (id: number) => void; releasePointerCapture: (id: number) => void; hasPointerCapture: (id: number) => boolean }

function Rig({ textures, narrow, flipped, reset, intro, active, onFlip, onReady, hitArea }: SceneProps & {
  textures: Textures; hitArea: RefObject<HTMLDivElement | null>
}) {
  const { world, rapier } = useRapier()
  const { camera, gl, size } = useThree()
  const fixed = useRef<RapierRigidBody>(null!)
  const slider = useRef<RapierRigidBody>(null!)
  const first = useRef<RapierRigidBody>(null!)
  const second = useRef<RapierRigidBody>(null!)
  const third = useRef<RapierRigidBody>(null!)
  const badge = useRef<RapierRigidBody>(null!)
  const cursor = useRef<RapierRigidBody>(null!)
  const tilt = useRef<Group>(null)
  const phoneTilt = useRef(0)
  const turn = useRef<Group>(null)
  const introTime = useRef(0)
  const hardware = useRef<Group>(null)
  const length = narrow ? 0.42 : 0.75
  const total = length * segmentCount
  const stretch = narrow ? 0.68 : 0.78
  const bodies: [Body, Body, Body, Body] = [slider, first, second, third]
  const [reported, setReported] = useState(false)
  const model = useBadgeGeometry()
  const ribbon = useRibbonGeometry()
  const grab = useRef<{
    id: number; capture: Capture; joint: ReturnType<typeof world.createImpulseJoint>; plane: Plane;
    target: Vector3; offset: Vector3; down: Vector2; last: number; velocity: Vector3; moved: boolean; tilt: number
  } | null>(null)
  const tools = useMemo(() => ({
    curve: new CatmullRomCurve3(Array.from({ length: 5 }, () => new Vector3())),
    point: new Vector3(), tangent: new Vector3(), rotation: new Quaternion(), corner: new Vector3(),
    width: new Vector3(), up: new Vector3(0, 1, 0), target: new Vector3(),
  }), [])

  function release(cancelled = true) {
    const state = grab.current
    if (!state) return
    grab.current = null
    if (state.joint.isValid()) world.removeImpulseJoint(state.joint, true)
    if (state.capture.hasPointerCapture(state.id)) state.capture.releasePointerCapture(state.id)
    if (!cancelled && state.moved && performance.now() - state.last < 95) {
      badge.current?.applyImpulse(state.velocity.clone().clampLength(0, 1.6).multiplyScalar(0.42), true)
    }
    if (hitArea.current) hitArea.current.style.cursor = ''
  }

  useEffect(() => {
    if (!active) release()
  }, [active])

  useEffect(() => {
    const node = hitArea.current?.parentElement ?? gl.domElement
    const cancel = () => release()
    node.addEventListener('pointercancel', cancel)
    node.addEventListener('lostpointercapture', cancel)
    window.addEventListener('blur', cancel)
    return () => {
      node.removeEventListener('pointercancel', cancel)
      node.removeEventListener('lostpointercapture', cancel)
      window.removeEventListener('blur', cancel)
      release()
    }
  }, [gl, world])

  useEffect(() => {
    release()
    slider.current?.setTranslation({ x: 0, y: 0, z: 0 }, true)
    slider.current?.setLinvel({ x: 0, y: 0, z: 0 }, true)
    ;[first, second, third, badge].forEach((body, index) => {
      const dynamic = body.current
      if (!dynamic) return
      const y = index === segmentCount ? -total - slotY : -(index + 0.5) * length
      dynamic.setTranslation({ x: 0, y, z: 0 }, true)
      dynamic.setRotation({ x: 0, y: 0, z: 0, w: 1 }, true)
      dynamic.setLinvel({ x: 0, y: 0, z: 0 }, true)
      dynamic.setAngvel({ x: 0, y: 0, z: 0 }, true)
    })
  }, [reset, length, world])

  useEffect(() => {
    if (!active || !('DeviceOrientationEvent' in window)) return
    let screenAngle: number | undefined
    let neutral = 0

    const orient = ({ beta, gamma }: DeviceOrientationEvent) => {
      if (beta === null || gamma === null || !Number.isFinite(beta) || !Number.isFinite(gamma)) return
      const angle = MathUtils.euclideanModulo(window.screen.orientation?.angle ?? window.orientation ?? 0, 360)
      // The horizontal tilt axis changes when the phone rotates into landscape.
      const lateral = angle === 90 ? beta : angle === 180 ? -gamma : angle === 270 ? -beta : gamma
      if (screenAngle !== angle) {
        screenAngle = angle
        neutral = lateral
      }
      const change = MathUtils.euclideanModulo(lateral - neutral + 180, 360) - 180
      const lean = Math.sign(change) * Math.max(0, Math.abs(change) - 2)
      phoneTilt.current = MathUtils.clamp(lean / 22, -1, 1) * maxPhoneTilt
    }

    window.addEventListener('deviceorientation', orient)
    return () => {
      window.removeEventListener('deviceorientation', orient)
      phoneTilt.current = 0
    }
  }, [active, reset])

  useBeforePhysicsStep(() => {
    if (grab.current && cursor.current) cursor.current.setNextKinematicTranslation(grab.current.target)
    const spin = badge.current?.angvel()
    if (spin && Math.hypot(spin.x, spin.z) > 3.2) {
      badge.current?.setAngvel(tools.point.set(spin.x, 0, spin.z).clampLength(0, 3.2), true)
    }
  })

  useFrame((_, delta) => {
    if (!badge.current || !tilt.current || !turn.current || !hardware.current || !third.current) return
    if (!reported) {
      setReported(true)
      onReady()
    }
    const step = Math.min(delta, 0.05)
    tilt.current.rotation.y = MathUtils.damp(tilt.current.rotation.y, grab.current?.tilt ?? phoneTilt.current, 14, step)
    if (intro && !reset && !flipped && !grab.current && introTime.current < introDuration) {
      if (introTime.current === 0) badge.current.applyImpulse({ x: 0.32, y: 0, z: 0.03 }, true)
      introTime.current = Math.min(introDuration, introTime.current + step)
      turn.current.rotation.y = Math.PI * 2 * MathUtils.smootherstep(introTime.current, 0.1, introDuration)
    } else {
      introTime.current = introDuration
      const target = flipped ? Math.PI : 0
      const angle = turn.current.rotation.y
      const distance = Math.atan2(Math.sin(target - angle), Math.cos(target - angle))
      turn.current.rotation.y = Math.abs(distance) < 0.001
        ? target
        : MathUtils.damp(angle, angle + distance, 12, step)
    }

    const position = badge.current.translation()
    const rotation = badge.current.rotation()
    tools.rotation.set(rotation.x, rotation.y, rotation.z, rotation.w)
    // Claim touch gestures only around the badge, leaving the rest of the canvas scrollable.
    const hit = hitArea.current
    if (hit) {
      let left = Infinity
      let right = -Infinity
      let top = Infinity
      let bottom = -Infinity
      for (const x of [-badgeWidth / 2, badgeWidth / 2]) {
        for (const y of [-badgeHeight / 2, badgeHeight / 2]) {
          tools.corner.set(x, y, 0).applyQuaternion(tools.rotation).add(position).project(camera)
          const screenX = (tools.corner.x + 1) * size.width / 2
          const screenY = (1 - tools.corner.y) * size.height / 2
          left = Math.min(left, screenX)
          right = Math.max(right, screenX)
          top = Math.min(top, screenY)
          bottom = Math.max(bottom, screenY)
        }
      }
      hit.style.transform = 'translate(' + left + 'px, ' + top + 'px)'
      hit.style.width = right - left + 'px'
      hit.style.height = bottom - top + 'px'
      hit.style.visibility = 'visible'
    }
    const points = tools.curve.points
    points[0].set(0, 0.08, 0)
    for (let i = 1; i <= segmentCount; i++) {
      const point = bodies[i].current?.translation()
      if (point) points[i].set(point.x, point.y, point.z)
    }
    points[4].set(0, slotY, 0).applyQuaternion(tools.rotation).add(position)
    tools.tangent.subVectors(points[3], points[4]).normalize()
    hardware.current.position.copy(points[4]).addScaledVector(tools.tangent, 0.20)
    hardware.current.quaternion.setFromUnitVectors(tools.up, tools.tangent)
    points[4].addScaledVector(tools.tangent, 0.29)

    const vertices = ribbon.getAttribute('position')
    for (let index = 0; index <= samples; index++) {
      tools.curve.getPoint(index / samples, tools.point)
      tools.curve.getTangent(index / samples, tools.tangent)
      tools.width.set(-tools.tangent.y, tools.tangent.x, 0).normalize().multiplyScalar(0.135)
      vertices.setXYZ(index * 2, tools.point.x - tools.width.x, tools.point.y - tools.width.y, tools.point.z)
      vertices.setXYZ(index * 2 + 1, tools.point.x + tools.width.x, tools.point.y + tools.width.y, tools.point.z)
    }
    vertices.needsUpdate = true
  })

  function down(event: ThreeEvent<PointerEvent>) {
    if (event.button !== 0 || grab.current || !badge.current || !cursor.current) return
    event.stopPropagation()
    introTime.current = introDuration
    const body = badge.current
    const point = event.point.clone()
    const bodyRotation = body.rotation()
    const inverse = new Quaternion(bodyRotation.x, bodyRotation.y, bodyRotation.z, bodyRotation.w).invert()
    const local = point.clone().sub(body.translation()).applyQuaternion(inverse)
    const worldSlot = new Vector3(0, slotY, 0).applyQuaternion(inverse.invert()).add(body.translation())
    const capture = event.target as unknown as Capture
    cursor.current.setTranslation(point, true)
    cursor.current.setNextKinematicTranslation(point)
    const joint = world.createImpulseJoint(rapier.JointData.spring(0, 95, 15, local, { x: 0, y: 0, z: 0 }), body, cursor.current, true)
    capture.setPointerCapture(event.pointerId)
    grab.current = {
      id: event.pointerId, capture, joint, plane: new Plane(new Vector3(0, 0, 1), -point.z),
      target: point, offset: worldSlot.sub(point), down: new Vector2(event.clientX, event.clientY),
      last: performance.now(), velocity: new Vector3(), moved: false, tilt: 0,
    }
    if (hitArea.current) hitArea.current.style.cursor = 'grabbing'
  }

  function move(event: ThreeEvent<PointerEvent>) {
    const state = grab.current
    if (!state || state.id !== event.pointerId) return
    if (!event.ray.intersectPlane(state.plane, tools.target)) return
    const dragX = event.clientX - state.down.x
    const dragY = event.clientY - state.down.y
    if (Math.hypot(dragX, dragY) > 5) state.moved = true
    if (!state.moved) return
    const tiltDistance = badgeWidth * camera.zoom / 2
    state.tilt = MathUtils.clamp(dragX / tiltDistance, -1, 1) * maxDragTilt
    const maxSide = Math.max(0.18, size.width / (camera.zoom * 2) - badgeWidth / 2 - 0.13)
    tools.target.add(state.offset)
    tools.target.x = MathUtils.clamp(tools.target.x, -Math.min(maxSide, total * 0.79), Math.min(maxSide, total * 0.79))
    tools.target.y = MathUtils.clamp(tools.target.y, -total - stretch - 0.25, -total * 0.66)
    tools.target.clampLength(0, total + stretch + 0.25).sub(state.offset)
    const now = performance.now()
    const elapsed = Math.max(12, now - state.last)
    tools.point.copy(tools.target).sub(state.target).multiplyScalar(1000 / elapsed)
    state.velocity.lerp(tools.point, 0.55)
    state.target.copy(tools.target)
    state.last = now
  }

  function up(event: ThreeEvent<PointerEvent>) {
    const state = grab.current
    if (!state || state.id !== event.pointerId) return
    const isTouch = event.pointerType === 'touch' && !state.moved
    release(false)
    if (isTouch) onFlip()
  }

  return <>
    <RigidBody ref={fixed} type="fixed" colliders={false} />
    <RigidBody ref={slider} colliders={false} additionalSolverIterations={9}>
      <CuboidCollider args={[0.1, 0.08, 0.08]} mass={0.12} sensor />
    </RigidBody>
    <RigidBody ref={cursor} type="kinematicPosition" colliders={false} />
    {[first, second, third].map((ref, index) => (
      <RigidBody key={index} ref={ref} position={[0, -(index + 0.5) * length, 0]} colliders={false}
        linearDamping={2.1} angularDamping={3.4}><CuboidCollider args={[0.08, length / 2, 0.055]} mass={0.18} sensor /></RigidBody>
    ))}
    <RigidBody ref={badge} position={[0, -total - slotY, 0]} colliders={false}
      linearDamping={1.25} angularDamping={3.6} enabledRotations={[true, false, true]} additionalSolverIterations={9}>
      <CuboidCollider args={[badgeWidth / 2, badgeHeight / 2, depth / 2]} mass={1.3} sensor />
      <group ref={tilt}>
        <group ref={turn}>
          <mesh geometry={model.edge} position-z={-depth / 2}><meshStandardMaterial color="#c2beb4" roughness={0.87} /></mesh>
          <mesh geometry={model.front} position-z={depth / 2 + 0.001}><meshBasicMaterial map={narrow ? textures.mobile : textures.front} toneMapped={false} /></mesh>
          <mesh geometry={model.back} position-z={-depth / 2 - 0.001} rotation-y={Math.PI}><meshBasicMaterial map={textures.back} toneMapped={false} /></mesh>
        </group>
      </group>
      <mesh onPointerDown={down} onPointerMove={move} onPointerUp={up}
        onDoubleClick={event => { if ((event.nativeEvent as PointerEvent).pointerType !== 'touch') onFlip() }}>
        <boxGeometry args={[badgeWidth, badgeHeight, 0.12]} />
        <meshBasicMaterial visible={false} />
      </mesh>
    </RigidBody>
    <Joints key={length} fixed={fixed} bodies={bodies} badge={badge} length={length} stretch={stretch} />
    <mesh geometry={ribbon} frustumCulled={false}><meshBasicMaterial map={textures.fabric} side={2} toneMapped={false} /></mesh>
    <group ref={hardware}>
      <mesh position={[0, -0.10, 0]} scale={[0.77, 1.24, 1]}><torusGeometry args={[0.09, 0.017, 8, 20]} /><meshStandardMaterial color="#dedbd1" metalness={0.62} roughness={0.34} /></mesh>
      <mesh position={[0, 0.085, 0]}><boxGeometry args={[0.33, 0.115, 0.09]} /><meshStandardMaterial color="#5c5851" metalness={0.7} roughness={0.45} /></mesh>
      <mesh position={[0, 0.064, 0.049]}><boxGeometry args={[0.19, 0.009, 0.009]} /><meshBasicMaterial color="#8c2916" /></mesh>
    </group>
  </>
}

export default function IdentityBadgeScene(props: SceneProps) {
  const [textures, setTextures] = useState<Textures | null>(null)
  const eventSource = useRef<HTMLDivElement>(null)
  const hitArea = useRef<HTMLDivElement>(null)
  const failure = useRef(props.onFailure)
  failure.current = props.onFailure
  useEffect(() => {
    let disposed = false
    let loaded: Textures | undefined
    loadBadgeTextures().then(result => {
      loaded = result
      if (disposed) Object.values(result).forEach(texture => texture.dispose())
      else setTextures(result)
    }).catch(() => { if (!disposed) failure.current() })
    return () => {
      disposed = true
      if (loaded) Object.values(loaded).forEach(texture => texture.dispose())
    }
  }, [])
  if (!textures) return null
  return (
    <div ref={eventSource} className="scene-canvas" aria-hidden="true">
      <Canvas orthographic frameloop={props.active ? 'always' : 'never'} dpr={[1, 1.5]}
        events={badgeEvents} eventSource={eventSource} gl={{ alpha: true, antialias: true, powerPreference: 'low-power' }}>
        <ContextEvents onFailure={props.onFailure} />
        <Camera narrow={props.narrow} />
        <ambientLight intensity={1.55} />
        <directionalLight position={[-3, 4, 7]} intensity={2.2} />
        <Suspense fallback={null}>
          <Physics gravity={[0, -12, 0]} timeStep={1 / 60} paused={!props.active}>
            <Rig textures={textures} hitArea={hitArea} {...props} />
          </Physics>
        </Suspense>
      </Canvas>
      <div ref={hitArea} className="badge-hit-area" />
    </div>
  )
}



