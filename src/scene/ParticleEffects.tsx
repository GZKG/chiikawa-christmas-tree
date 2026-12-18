import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useFrame } from '@react-three/fiber'
import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  Color,
  Group,
  Line,
  LineBasicMaterial,
  MathUtils,
  MeshBasicMaterial,
  type ShaderMaterial,
  SphereGeometry,
  SpriteMaterial,
  Vector3,
} from 'three'
import { SCENE_COLORS } from '../data/content'
import type { BurstPattern, QualityLevel, SceneEvent } from '../types'
import { createSeededRandom, randomRange } from '../utils/random'
import { emitSceneEvent, subscribeSceneEvents } from './sceneBus'
import { createGlowTexture } from './textures'

interface BurstItem {
  id: number
  position: [number, number, number]
  colors: [string, string]
  count: number
  power: number
  pattern: BurstPattern
  duration: number
  sizeScale: number
  seed: number
}

interface FireworkItem {
  id: number
  origin: [number, number, number]
  position: [number, number, number]
  colors: [string, string]
  count: number
  power: number
  pattern: BurstPattern
  delay: number
  launchDuration: number
  burstDuration: number
  sizeScale: number
}

interface ParticleEffectsProps {
  quality: QualityLevel
}

const BURST_VERTEX = `
  attribute vec3 aVelocity;
  attribute vec3 aColor;
  attribute float aSize;
  attribute float aPhase;
  uniform float uProgress;
  uniform float uDuration;
  uniform float uPixelRatio;
  uniform float uGravity;
  varying vec3 vColor;
  varying float vAlpha;
  void main() {
    float t = uProgress * uDuration;
    float drag = (1.0 - exp(-0.86 * t)) / 0.86;
    vec3 p = position + aVelocity * drag * 1.14;
    p.y -= uGravity * t * t;
    vec4 mvPosition = modelViewMatrix * vec4(p, 1.0);
    float fade = 1.0 - uProgress;
    float twinkle = 0.64 + 0.36 * sin(aPhase * 31.0 + uProgress * 42.0);
    vColor = aColor;
    vAlpha = smoothstep(0.0, 0.045, uProgress) * pow(max(fade, 0.0), 1.35);
    gl_PointSize = aSize * uPixelRatio * (152.0 / max(4.0, -mvPosition.z)) * (0.56 + fade * 0.44) * twinkle;
    gl_Position = projectionMatrix * mvPosition;
  }
`

const BURST_FRAGMENT = `
  varying vec3 vColor;
  varying float vAlpha;
  void main() {
    vec2 p = gl_PointCoord - 0.5;
    float d = length(p);
    float core = smoothstep(0.5, 0.02, d);
    float crossX = smoothstep(0.47, 0.0, abs(p.x)) * smoothstep(0.085, 0.0, abs(p.y));
    float crossY = smoothstep(0.47, 0.0, abs(p.y)) * smoothstep(0.085, 0.0, abs(p.x));
    float glow = max(pow(core, 2.1), max(crossX, crossY) * 0.55);
    if (glow * vAlpha < 0.008) discard;
    gl_FragColor = vec4(vColor * (1.05 + core * 1.55), glow * vAlpha);
  }
`

function buildBurstGeometry(item: BurstItem) {
  const random = createSeededRandom(item.seed)
  const count = item.count
  const positions = new Float32Array(count * 3)
  const velocities = new Float32Array(count * 3)
  const colors = new Float32Array(count * 3)
  const sizes = new Float32Array(count)
  const phases = new Float32Array(count)

  const primary = new Color(item.colors[0]).multiplyScalar(1.5)
  const secondary = new Color(item.colors[1]).multiplyScalar(1.5)
  const white = new Color().setRGB(1.85, 1.72, 1.48)

  for (let index = 0; index < count; index += 1) {
    let vx = 0
    let vy = 0
    let vz = 0

    if (item.pattern === 'star') {
      if (random() < 0.7) {
        const segment = Math.floor(random() * 10)
        const along = random()
        const angleA = Math.PI / 2 + (segment * Math.PI) / 5
        const angleB = Math.PI / 2 + ((segment + 1) * Math.PI) / 5
        const radiusA = segment % 2 === 0 ? 1 : 0.44
        const radiusB = segment % 2 === 0 ? 0.44 : 1
        const starX = Math.cos(angleA) * radiusA * (1 - along) + Math.cos(angleB) * radiusB * along
        const starY = Math.sin(angleA) * radiusA * (1 - along) + Math.sin(angleB) * radiusB * along
        const starZ = (random() - 0.5) * 0.26
        const speed = item.power * randomRange(random, 1.26, 1.72)
        vx = starX * speed
        vy = starY * speed
        vz = starZ * speed
      } else {
        const theta = random() * Math.PI * 2
        const z = random() * 2 - 1
        const ring = Math.sqrt(Math.max(0, 1 - z * z))
        const speed = item.power * randomRange(random, 0.35, 0.95)
        vx = ring * Math.cos(theta) * speed
        vy = ring * Math.sin(theta) * speed
        vz = z * speed * 0.8
      }
    } else if (item.pattern === 'ring') {
      const angle = random() * Math.PI * 2
      const speed = item.power * randomRange(random, 0.76, 1.34)
      vx = Math.cos(angle) * speed
      vy = randomRange(random, -0.28, 0.72) * item.power
      vz = Math.sin(angle) * speed
    } else {
      const theta = random() * Math.PI * 2
      const z = random() * 2 - 1
      const ring = Math.sqrt(Math.max(0, 1 - z * z))
      const speed = item.power * randomRange(random, 0.42, 1.38)
      vx = ring * Math.cos(theta) * speed
      vy = (z * 0.86 + 0.14) * speed
      vz = ring * Math.sin(theta) * speed
    }

    velocities[index * 3] = vx
    velocities[index * 3 + 1] = vy
    velocities[index * 3 + 2] = vz

    const colorRoll = random()
    const color =
      colorRoll > 0.82
        ? white
        : colorRoll > 0.4
          ? primary.clone().lerp(secondary, random() * 0.55)
          : secondary.clone().lerp(primary, random() * 0.35)
    colors[index * 3] = color.r
    colors[index * 3 + 1] = color.g
    colors[index * 3 + 2] = color.b

    const sizeRoll = random()
    const baseSize = sizeRoll > 0.9 ? randomRange(random, 2.1, 3.1) : randomRange(random, 0.8, 1.85)
    sizes[index] = baseSize * item.sizeScale
    phases[index] = random()
  }

  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new BufferAttribute(positions, 3))
  geometry.setAttribute('aVelocity', new BufferAttribute(velocities, 3))
  geometry.setAttribute('aColor', new BufferAttribute(colors, 3))
  geometry.setAttribute('aSize', new BufferAttribute(sizes, 1))
  geometry.setAttribute('aPhase', new BufferAttribute(phases, 1))
  geometry.computeBoundingSphere()
  return geometry
}

function BurstParticles({
  item,
  onDone,
}: {
  item: BurstItem
  onDone: (id: number) => void
}) {
  const geometry = useMemo(() => buildBurstGeometry(item), [item])
  const uniforms = useMemo(
    () => ({
      uProgress: { value: 0 },
      uDuration: { value: item.duration },
      uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 1.75) },
      uGravity: {
        value: item.pattern === 'star' ? 0.24 : item.pattern === 'ring' ? 0.42 : 1.75,
      },
    }),
    [item.duration, item.pattern],
  )
  const elapsedRef = useRef(0)
  const doneRef = useRef(false)
  const materialRef = useRef<ShaderMaterial>(null)

  useEffect(() => () => geometry.dispose(), [geometry])

  useFrame((state, delta) => {
    elapsedRef.current += Math.min(delta, 0.05)
    const progress = Math.min(1, elapsedRef.current / item.duration)
    const material = materialRef.current
    if (material) {
      material.uniforms.uProgress.value = progress
      material.uniforms.uPixelRatio.value = Math.min(state.viewport.dpr, 1.75)
    }
    if (progress >= 1 && !doneRef.current) {
      doneRef.current = true
      onDone(item.id)
    }
  })

  return (
    <points position={item.position} geometry={geometry} frustumCulled={false} renderOrder={14}>
      <shaderMaterial
        ref={materialRef}
        vertexShader={BURST_VERTEX}
        fragmentShader={BURST_FRAGMENT}
        uniforms={uniforms}
        transparent
        depthWrite={false}
        blending={AdditiveBlending}
        toneMapped={false}
      />
    </points>
  )
}

function quadraticBezier(
  origin: Vector3,
  control: Vector3,
  target: Vector3,
  t: number,
  output: Vector3,
) {
  const inverse = 1 - t
  output
    .copy(origin)
    .multiplyScalar(inverse * inverse)
    .addScaledVector(control, 2 * inverse * t)
    .addScaledVector(target, t * t)
  return output
}

function Firework({
  item,
  onDone,
}: {
  item: FireworkItem
  onDone: (id: number) => void
}) {
  const rocketRef = useRef<Group>(null)
  const explodedRef = useRef(false)
  const [exploded, setExploded] = useState(false)
  const stateRef = useRef({ elapsed: 0 })

  const resources = useMemo(() => {
    const origin = new Vector3(...item.origin)
    const target = new Vector3(...item.position)
    const control = new Vector3(
      (origin.x + target.x) * 0.5,
      Math.max(origin.y, target.y) + 2.4,
      (origin.z + target.z) * 0.5,
    )
    const glowTexture = createGlowTexture()
    const sphere = new SphereGeometry(0.09, 12, 8)
    const rocketMaterial = new MeshBasicMaterial({
      color: item.colors[0],
      toneMapped: false,
    })
    const haloMaterial = new SpriteMaterial({
      map: glowTexture,
      color: item.colors[0],
      transparent: true,
      opacity: 0.85,
      blending: AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
      fog: false,
    })
    const trailGeometry = new BufferGeometry()
    trailGeometry.setAttribute('position', new BufferAttribute(new Float32Array(6), 3))
    const trailMaterial = new LineBasicMaterial({
      color: item.colors[0],
      transparent: true,
      opacity: 0.92,
      blending: AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    })
    const trail = new Line(trailGeometry, trailMaterial)
    trail.frustumCulled = false
    trail.visible = false
    const burstItem: BurstItem = {
      id: item.id,
      position: [0, 0, 0],
      colors: item.colors,
      count: item.count,
      power: item.power,
      pattern: item.pattern,
      duration: item.burstDuration,
      sizeScale: item.sizeScale,
      seed: item.id * 7919 + 31,
    }
    return {
      origin,
      target,
      control,
      glowTexture,
      sphere,
      rocketMaterial,
      haloMaterial,
      trailGeometry,
      trailMaterial,
      trail,
      burstItem,
    }
  }, [item])

  useEffect(
    () => () => {
      resources.glowTexture.dispose()
      resources.sphere.dispose()
      resources.rocketMaterial.dispose()
      resources.haloMaterial.dispose()
      resources.trailGeometry.dispose()
      resources.trailMaterial.dispose()
    },
    [resources],
  )

  const head = useMemo(() => new Vector3(), [])
  const tail = useMemo(() => new Vector3(), [])

  useFrame((_, delta) => {
    if (explodedRef.current) return
    const state = stateRef.current
    state.elapsed += Math.min(delta, 0.05)
    const launchElapsed = state.elapsed - item.delay
    const rocket = rocketRef.current

    if (launchElapsed < 0) {
      if (rocket) rocket.visible = false
      resources.trail.visible = false
      return
    }

    const progress = Math.min(1, launchElapsed / item.launchDuration)
    const eased = 1 - Math.pow(1 - progress, 2.15)
    quadraticBezier(resources.origin, resources.control, resources.target, eased, head)
    const tailProgress = Math.max(0, eased - 0.085)
    quadraticBezier(resources.origin, resources.control, resources.target, tailProgress, tail)

    if (rocket) {
      rocket.visible = true
      rocket.position.copy(head)
    }
    resources.trail.visible = true
    const attribute = resources.trailGeometry.getAttribute('position') as BufferAttribute
    attribute.setXYZ(0, tail.x, tail.y, tail.z)
    attribute.setXYZ(1, head.x, head.y, head.z)
    attribute.needsUpdate = true

    if (progress >= 1) {
      explodedRef.current = true
      if (rocket) rocket.visible = false
      resources.trail.visible = false
      setExploded(true)
      emitSceneEvent({ type: 'sfx', name: 'firework' })
    }
  })

  return (
    <group>
      <group ref={rocketRef} visible={false}>
        <mesh geometry={resources.sphere} material={resources.rocketMaterial} />
        <sprite material={resources.haloMaterial} scale={[1.4, 1.4, 1]} renderOrder={13} />
      </group>
      <primitive object={resources.trail} />
      {exploded && (
        <group position={item.position}>
          <BurstParticles item={resources.burstItem} onDone={onDone} />
        </group>
      )}
    </group>
  )
}

function clampTarget(target: [number, number, number]): [number, number, number] {
  return [
    MathUtils.clamp(target[0], -18, 18),
    MathUtils.clamp(target[1], 11, 25),
    MathUtils.clamp(target[2], -20, 10),
  ]
}

export function ParticleEffects({ quality }: ParticleEffectsProps) {
  const idRef = useRef(1)
  const [bursts, setBursts] = useState<BurstItem[]>([])
  const [fireworks, setFireworks] = useState<FireworkItem[]>([])

  const removeBurst = useCallback((id: number) => {
    setBursts((current) => current.filter((item) => item.id !== id))
  }, [])

  const removeFirework = useCallback((id: number) => {
    setFireworks((current) => current.filter((item) => item.id !== id))
  }, [])

  useEffect(() => {
    const addBurst = (item: BurstItem) => {
      setBursts((current) => [...current.slice(-23), item])
    }
    const addFirework = (item: FireworkItem) => {
      setFireworks((current) => [...current.slice(-9), item])
    }

    const handleEvent = (event: SceneEvent) => {
      if (event.type === 'burst') {
        addBurst({
          id: idRef.current++,
          position: event.position,
          colors: [event.color, event.secondaryColor ?? '#ffffff'],
          count: event.count ?? (quality === 'high' ? 80 : 50),
          power: event.power ?? 1.4,
          pattern: event.pattern ?? 'sphere',
          duration: 1.55 + Math.min(0.8, (event.power ?? 1.4) * 0.14),
          sizeScale: 0.62,
          seed: idRef.current * 997 + 11,
        })
        return
      }

      if (event.type === 'firework') {
        const target = clampTarget(
          event.position ?? [
            randomRange(Math.random, -5.2, 5.2),
            randomRange(Math.random, 11.2, 12.5),
            randomRange(Math.random, -5.5, -3),
          ],
        )
        const origin = event.origin ?? [
          MathUtils.clamp(target[0] * 0.22, -4, 4),
          1.15,
          3.7,
        ]
        addFirework({
          id: idRef.current++,
          origin,
          position: target,
          colors: [event.color ?? SCENE_COLORS.gold, event.secondaryColor ?? SCENE_COLORS.rose],
          count: event.count ?? (quality === 'high' ? 250 : 165),
          power: event.power ?? (quality === 'high' ? 2.8 : 2.35),
          pattern: event.pattern ?? 'sphere',
          delay: event.delay ?? 0,
          launchDuration: 0.82,
          burstDuration: 2.25,
          sizeScale: 1.08,
        })
        return
      }

      if (event.type === 'wish') {
        const target: [number, number, number] = [
          randomRange(Math.random, -2.4, 2.4),
          randomRange(Math.random, 11.7, 12.5),
          randomRange(Math.random, -4.8, -3.6),
        ]
        const secondary = Math.random() > 0.5 ? SCENE_COLORS.cyan : SCENE_COLORS.rose
        addFirework({
          id: idRef.current++,
          origin: [0, 10.1, 0],
          position: target,
          colors: [SCENE_COLORS.gold, secondary],
          count: quality === 'high' ? 330 : 210,
          power: quality === 'high' ? 2.55 : 2.2,
          pattern: 'star',
          delay: 0.08,
          launchDuration: 1.05,
          burstDuration: 2.55,
          sizeScale: 1.18,
        })
        addBurst({
          id: idRef.current++,
          position: [0, 10.55, 0],
          colors: [SCENE_COLORS.gold, SCENE_COLORS.rose],
          count: quality === 'high' ? 110 : 70,
          power: 1.65,
          pattern: 'ring',
          duration: 1.7,
          sizeScale: 0.64,
          seed: idRef.current * 811 + 7,
        })
      }
    }

    return subscribeSceneEvents(handleEvent)
  }, [quality])

  return (
    <group>
      {bursts.map((item) => (
        <BurstParticles key={item.id} item={item} onDone={removeBurst} />
      ))}
      {fireworks.map((item) => (
        <Firework key={item.id} item={item} onDone={removeFirework} />
      ))}
    </group>
  )
}

