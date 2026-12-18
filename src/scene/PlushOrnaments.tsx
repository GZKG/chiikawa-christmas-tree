import { useEffect, useMemo, useRef, useState } from 'react'
import { Html } from '@react-three/drei'
import { useFrame, type ThreeEvent } from '@react-three/fiber'
import {
  AdditiveBlending,
  ConeGeometry,
  CylinderGeometry,
  ExtrudeGeometry,
  Group,
  MathUtils,
  Material,
  MeshBasicMaterial,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  Shape,
  SphereGeometry,
  Sprite,
  SpriteMaterial,
  TorusGeometry,
  BufferGeometry,
} from 'three'
import { CHARACTERS, ORNAMENT_SPECS } from '../data/content'
import type { CharacterKind, OrnamentSpec, QualityLevel } from '../types'
import { pickRandom } from '../utils/random'
import { treeRadiusAt } from '../utils/treeMath'
import { emitSceneEvent } from './sceneBus'
import { createGlowTexture, createNoiseTexture } from './textures'

interface OrnamentsProps {
  quality: QualityLevel
  reducedMotion: boolean
  onOrnamentInteract?: (name: string, line: string) => void
}

interface PlushMaterials {
  white: MeshPhysicalMaterial
  blue: MeshPhysicalMaterial
  yellow: MeshPhysicalMaterial
  blush: MeshPhysicalMaterial
  innerPink: MeshPhysicalMaterial
  eye: MeshPhysicalMaterial
  highlight: MeshBasicMaterial
  mouth: MeshStandardMaterial
  tongue: MeshStandardMaterial
  mint: MeshPhysicalMaterial
  rose: MeshPhysicalMaterial
  coral: MeshPhysicalMaterial
  orange: MeshPhysicalMaterial
  gold: MeshStandardMaterial
  string: MeshStandardMaterial
  hit: MeshBasicMaterial
}

interface PlushResources {
  sphere: SphereGeometry
  cone: ConeGeometry
  torus: TorusGeometry
  smileTorus: TorusGeometry
  cylinder: CylinderGeometry
  star: ExtrudeGeometry
  bumpTexture: ReturnType<typeof createNoiseTexture>
  glowTexture: ReturnType<typeof createGlowTexture>
  materials: PlushMaterials
}

interface PartProps {
  geometry: BufferGeometry
  material: Material
  position: [number, number, number]
  scale?: [number, number, number]
  rotation?: [number, number, number]
}

function Part({ geometry, material, position, scale, rotation }: PartProps) {
  return (
    <mesh
      geometry={geometry}
      material={material}
      position={position}
      scale={scale}
      rotation={rotation}
    />
  )
}

function createMiniStarGeometry() {
  const shape = new Shape()
  const outer = 0.115
  const inner = 0.052
  for (let index = 0; index < 10; index += 1) {
    const radius = index % 2 === 0 ? outer : inner
    const angle = Math.PI / 2 + (index * Math.PI) / 5
    const x = Math.cos(angle) * radius
    const y = Math.sin(angle) * radius
    if (index === 0) shape.moveTo(x, y)
    else shape.lineTo(x, y)
  }
  shape.closePath()
  const geometry = new ExtrudeGeometry(shape, {
    depth: 0.035,
    bevelEnabled: true,
    bevelSize: 0.012,
    bevelThickness: 0.012,
    bevelSegments: 2,
    steps: 1,
  })
  geometry.center()
  return geometry
}

function createPlushMaterial(color: string, sheenColor: string, bumpMap: ReturnType<typeof createNoiseTexture>) {
  return new MeshPhysicalMaterial({
    color,
    roughness: 0.93,
    metalness: 0,
    sheen: 1,
    sheenRoughness: 0.76,
    sheenColor,
    clearcoat: 0.04,
    clearcoatRoughness: 0.72,
    bumpMap,
    bumpScale: 0.032,
  })
}

function CharacterModel({ kind, resources }: { kind: CharacterKind; resources: PlushResources }) {
  const sphere = resources.sphere
  const cone = resources.cone
  const torus = resources.torus
  const smileTorus = resources.smileTorus
  const star = resources.star
  const m = resources.materials
  const base = kind === 'usagi' ? m.yellow : m.white

  return (
    <group>
      <Part geometry={sphere} material={base} position={[0, -0.2, 0]} scale={[0.34, 0.33, 0.27]} />
      <Part geometry={sphere} material={base} position={[0, 0.22, 0.02]} scale={[0.44, 0.4, 0.36]} />
      <Part
        geometry={sphere}
        material={base}
        position={[-0.36, -0.07, 0.06]}
        scale={[0.105, 0.14, 0.095]}
        rotation={[0, 0, -0.62]}
      />
      <Part
        geometry={sphere}
        material={base}
        position={[0.36, -0.07, 0.06]}
        scale={[0.105, 0.14, 0.095]}
        rotation={[0, 0, 0.62]}
      />
      <Part geometry={sphere} material={base} position={[-0.16, -0.49, 0.12]} scale={[0.14, 0.085, 0.12]} />
      <Part geometry={sphere} material={base} position={[0.16, -0.49, 0.12]} scale={[0.14, 0.085, 0.12]} />

      <Part geometry={sphere} material={m.blush} position={[-0.265, 0.17, 0.31]} scale={[0.08, 0.043, 0.022]} />
      <Part geometry={sphere} material={m.blush} position={[0.265, 0.17, 0.31]} scale={[0.08, 0.043, 0.022]} />
      <Part geometry={sphere} material={m.eye} position={[-0.15, 0.28, 0.35]} scale={[0.056, 0.069, 0.036]} />
      <Part geometry={sphere} material={m.eye} position={[0.15, 0.28, 0.35]} scale={[0.056, 0.069, 0.036]} />
      <Part geometry={sphere} material={m.highlight} position={[-0.132, 0.302, 0.381]} scale={[0.016, 0.018, 0.012]} />
      <Part geometry={sphere} material={m.highlight} position={[0.168, 0.302, 0.381]} scale={[0.016, 0.018, 0.012]} />

      {kind === 'chiikawa' && (
        <>
          <Part
            geometry={sphere}
            material={m.white}
            position={[-0.3, 0.56, 0]}
            scale={[0.15, 0.165, 0.105]}
            rotation={[0, 0, -0.18]}
          />
          <Part
            geometry={sphere}
            material={m.white}
            position={[0.3, 0.56, 0]}
            scale={[0.15, 0.165, 0.105]}
            rotation={[0, 0, 0.18]}
          />
          <Part geometry={sphere} material={m.innerPink} position={[-0.3, 0.56, 0.084]} scale={[0.078, 0.09, 0.022]} />
          <Part geometry={sphere} material={m.innerPink} position={[0.3, 0.56, 0.084]} scale={[0.078, 0.09, 0.022]} />

          <Part
            geometry={smileTorus}
            material={m.mouth}
            position={[0, 0.16, 0.383]}
            scale={[0.062, 0.062, 0.062]}
            rotation={[0, 0, Math.PI]}
          />
          <Part geometry={sphere} material={m.tongue} position={[0, 0.132, 0.389]} scale={[0.03, 0.02, 0.012]} />

          <Part geometry={sphere} material={m.rose} position={[0.23, 0.61, 0.17]} scale={[0.088, 0.062, 0.036]} rotation={[0, 0, -0.34]} />
          <Part geometry={sphere} material={m.rose} position={[0.38, 0.6, 0.17]} scale={[0.088, 0.062, 0.036]} rotation={[0, 0, 0.34]} />
          <Part geometry={sphere} material={m.rose} position={[0.305, 0.605, 0.198]} scale={[0.042, 0.048, 0.036]} />

          <Part
            geometry={torus}
            material={m.mint}
            position={[0, -0.035, 0]}
            scale={[0.305, 0.3, 0.305]}
            rotation={[Math.PI / 2, 0, 0]}
          />
          <Part
            geometry={sphere}
            material={m.mint}
            position={[0.235, -0.18, 0.245]}
            scale={[0.075, 0.17, 0.048]}
            rotation={[0, 0, -0.28]}
          />
          <Part
            geometry={sphere}
            material={m.mint}
            position={[-0.235, -0.16, 0.235]}
            scale={[0.065, 0.13, 0.045]}
            rotation={[0, 0, 0.3]}
          />
        </>
      )}

      {kind === 'hachiware' && (
        <>
          <Part geometry={sphere} material={m.blue} position={[0, 0.47, -0.015]} scale={[0.38, 0.17, 0.33]} />
          <Part geometry={sphere} material={m.blue} position={[-0.37, 0.37, 0.01]} scale={[0.11, 0.15, 0.12]} />
          <Part geometry={sphere} material={m.blue} position={[0.37, 0.37, 0.01]} scale={[0.11, 0.15, 0.12]} />
          <Part
            geometry={cone}
            material={m.blue}
            position={[-0.3, 0.64, 0]}
            scale={[0.175, 0.31, 0.13]}
            rotation={[0, 0, 0.17]}
          />
          <Part
            geometry={cone}
            material={m.blue}
            position={[0.3, 0.64, 0]}
            scale={[0.175, 0.31, 0.13]}
            rotation={[0, 0, -0.17]}
          />
          <Part geometry={sphere} material={m.blue} position={[-0.29, 0.515, 0.02]} scale={[0.155, 0.12, 0.125]} />
          <Part geometry={sphere} material={m.blue} position={[0.29, 0.515, 0.02]} scale={[0.155, 0.12, 0.125]} />
          <Part
            geometry={cone}
            material={m.innerPink}
            position={[-0.3, 0.655, 0.06]}
            scale={[0.082, 0.17, 0.055]}
            rotation={[0, 0, 0.17]}
          />
          <Part
            geometry={cone}
            material={m.innerPink}
            position={[0.3, 0.655, 0.06]}
            scale={[0.082, 0.17, 0.055]}
            rotation={[0, 0, -0.17]}
          />

          <Part geometry={sphere} material={m.mouth} position={[0, 0.145, 0.38]} scale={[0.083, 0.06, 0.024]} />
          <Part geometry={sphere} material={m.tongue} position={[0, 0.12, 0.398]} scale={[0.047, 0.028, 0.012]} />
          <Part geometry={sphere} material={m.mouth} position={[0, 0.207, 0.392]} scale={[0.017, 0.012, 0.01]} />

          <Part geometry={sphere} material={m.blue} position={[0.26, -0.23, -0.17]} scale={[0.12, 0.13, 0.12]} />
          <Part geometry={sphere} material={m.blue} position={[0.37, -0.07, -0.19]} scale={[0.11, 0.14, 0.11]} />
          <Part geometry={sphere} material={m.blue} position={[0.35, 0.085, -0.18]} scale={[0.09, 0.11, 0.09]} />

          <Part
            geometry={torus}
            material={m.blue}
            position={[0, -0.035, 0]}
            scale={[0.3, 0.3, 0.3]}
            rotation={[Math.PI / 2, 0, 0]}
          />
          <Part geometry={star} material={m.gold} position={[0, -0.065, 0.365]} scale={[0.8, 0.8, 0.8]} />
          <Part geometry={torus} material={m.gold} position={[0, 0.005, 0.36]} scale={[0.042, 0.042, 0.042]} />
        </>
      )}

      {kind === 'usagi' && (
        <>
          <Part
            geometry={sphere}
            material={m.yellow}
            position={[-0.2, 0.77, 0]}
            scale={[0.115, 0.31, 0.085]}
            rotation={[0, 0, 0.13]}
          />
          <Part
            geometry={sphere}
            material={m.yellow}
            position={[0.2, 0.77, 0]}
            scale={[0.115, 0.31, 0.085]}
            rotation={[0, 0, -0.13]}
          />
          <Part
            geometry={sphere}
            material={m.innerPink}
            position={[-0.19, 0.79, 0.068]}
            scale={[0.056, 0.22, 0.024]}
            rotation={[0, 0, 0.13]}
          />
          <Part
            geometry={sphere}
            material={m.innerPink}
            position={[0.19, 0.79, 0.068]}
            scale={[0.056, 0.22, 0.024]}
            rotation={[0, 0, -0.13]}
          />

          <Part geometry={sphere} material={m.white} position={[0, 0.105, 0.342]} scale={[0.16, 0.105, 0.055]} />
          <Part geometry={sphere} material={m.mouth} position={[0, 0.12, 0.391]} scale={[0.09, 0.065, 0.025]} />
          <Part geometry={sphere} material={m.tongue} position={[0, 0.092, 0.408]} scale={[0.052, 0.031, 0.012]} />
          <Part geometry={sphere} material={m.innerPink} position={[0, 0.195, 0.398]} scale={[0.022, 0.016, 0.014]} />

          <Part geometry={sphere} material={m.coral} position={[-0.09, 0.005, 0.335]} scale={[0.085, 0.062, 0.04]} rotation={[0, 0, 0.26]} />
          <Part geometry={sphere} material={m.coral} position={[0.09, 0.005, 0.335]} scale={[0.085, 0.062, 0.04]} rotation={[0, 0, -0.26]} />
          <Part geometry={sphere} material={m.coral} position={[0, 0.008, 0.365]} scale={[0.042, 0.046, 0.036]} />

          <Part
            geometry={cone}
            material={m.orange}
            position={[0.33, -0.28, 0.21]}
            scale={[0.06, 0.2, 0.06]}
            rotation={[0, 0, -0.52]}
          />
          <Part
            geometry={sphere}
            material={m.mint}
            position={[0.365, -0.145, 0.21]}
            scale={[0.032, 0.065, 0.032]}
            rotation={[0, 0, -0.3]}
          />
          <Part
            geometry={sphere}
            material={m.mint}
            position={[0.4, -0.16, 0.21]}
            scale={[0.028, 0.058, 0.028]}
            rotation={[0, 0, -0.8]}
          />
        </>
      )}

      <Part
        geometry={resources.cylinder}
        material={m.string}
        position={[0, 0.99, -0.14]}
        scale={[0.015, 0.79, 0.015]}
        rotation={[-0.362, 0, 0]}
      />
      <Part
        geometry={torus}
        material={m.gold}
        position={[0, 1.385, -0.28]}
        scale={[0.075, 0.075, 0.075]}
        rotation={[0.18, 0, 0]}
      />
      <Part geometry={sphere} material={m.gold} position={[0, 0.64, 0.015]} scale={[0.04, 0.04, 0.04]} />
    </group>
  )
}

function PlushOrnament({
  spec,
  resources,
  quality,
  reducedMotion,
  onOrnamentInteract,
}: {
  spec: OrnamentSpec
  resources: PlushResources
  quality: QualityLevel
  reducedMotion: boolean
  onOrnamentInteract?: (name: string, line: string) => void
}) {
  const meta = CHARACTERS[spec.kind]
  const outerRef = useRef<Group>(null)
  const innerRef = useRef<Group>(null)
  const haloRef = useRef<Sprite>(null)
  const hoveredRef = useRef(false)
  const bounceRef = useRef({ active: false, elapsed: 0, duration: 0.95 })
  const speechTimerRef = useRef<number | null>(null)
  const lastLineRef = useRef('')
  const [speech, setSpeech] = useState<string | null>(null)

  const position = useMemo<[number, number, number]>(() => {
    const radius = treeRadiusAt(spec.y) + 0.39
    return [Math.cos(spec.angle) * radius, spec.y, Math.sin(spec.angle) * radius]
  }, [spec.angle, spec.y])

  const haloMaterial = useMemo(
    () =>
      new SpriteMaterial({
        map: resources.glowTexture,
        color: meta.glow,
        transparent: true,
        opacity: 0.12,
        blending: AdditiveBlending,
        depthWrite: false,
        toneMapped: false,
        fog: false,
      }),
    [meta.glow, resources.glowTexture],
  )

  useEffect(
    () => () => {
      haloMaterial.dispose()
      if (speechTimerRef.current !== null) window.clearTimeout(speechTimerRef.current)
      document.body.style.cursor = ''
    },
    [haloMaterial],
  )

  useFrame((state, delta) => {
    const time = state.clock.elapsedTime
    const outer = outerRef.current
    const inner = innerRef.current
    const halo = haloRef.current
    if (!outer || !inner) return

    outer.rotation.z = Math.sin(time * 0.72 + spec.angle * 2.3) * 0.024
    outer.rotation.x = Math.cos(time * 0.58 + spec.y) * 0.018

    const bounce = bounceRef.current
    let bounceLift = 0
    let spin = 0
    let pulse = 1
    if (bounce.active) {
      bounce.elapsed += delta
      const progress = Math.min(1, bounce.elapsed / bounce.duration)
      const easeOut = 1 - Math.pow(1 - progress, 3)
      bounceLift = Math.abs(Math.sin(progress * Math.PI * 2)) * (1 - progress) * 0.26
      spin = easeOut * Math.PI * 2
      pulse = 1 + Math.sin(progress * Math.PI) * 0.14
      if (progress >= 1) {
        bounce.active = false
        bounce.elapsed = 0
      }
    }

    const hoverTarget = hoveredRef.current ? 1.08 : 1
    const idleSway = reducedMotion ? 0 : Math.sin(time * 0.8 + spec.y) * 0.035
    inner.rotation.y = spin + idleSway
    inner.position.y = bounceLift + (reducedMotion ? 0 : Math.sin(time * 1.35 + spec.angle) * 0.012)
    inner.scale.setScalar(MathUtils.damp(inner.scale.x, hoverTarget * pulse, 12, delta))

    if (halo) {
      const haloScale = 1.8 + (hoveredRef.current ? 0.28 : 0) + (bounce.active ? 0.7 * (1 - bounce.elapsed / bounce.duration) : 0)
      halo.scale.setScalar(haloScale)
    }
    const haloPulse = bounce.active ? 0.58 * (1 - bounce.elapsed / bounce.duration) : 0
    const haloTarget = (hoveredRef.current ? 0.36 : 0.13) + haloPulse
    haloMaterial.opacity = MathUtils.damp(haloMaterial.opacity, haloTarget, 7, delta)
  })

  const triggerBounce = (event: ThreeEvent<MouseEvent>) => {
    if (event.delta > 6) return
    event.stopPropagation()
    hoveredRef.current = false
    document.body.style.cursor = ''

    let line = pickRandom(meta.dialogues)
    if (line === lastLineRef.current) {
      const index = meta.dialogues.indexOf(line)
      line = meta.dialogues[(index + 1) % meta.dialogues.length]
    }
    lastLineRef.current = line
    setSpeech(line)
    if (speechTimerRef.current !== null) window.clearTimeout(speechTimerRef.current)
    speechTimerRef.current = window.setTimeout(() => setSpeech(null), 4300)

    bounceRef.current = { active: true, elapsed: 0, duration: 0.95 }
    emitSceneEvent({
      type: 'burst',
      position: [position[0], position[1] + 0.42, position[2]],
      color: meta.glow,
      secondaryColor: meta.color,
      count: quality === 'high' ? 86 : 52,
      power: 1.5,
      pattern: 'sphere',
    })
    emitSceneEvent({
      type: 'sfx',
      name: spec.kind === 'hachiware' ? 'chime' : spec.kind === 'usagi' ? 'star' : 'pop',
    })
    onOrnamentInteract?.(meta.name, line)
  }

  const handlePointerOver = (event: ThreeEvent<PointerEvent>) => {
    event.stopPropagation()
    const pointerType = (event.nativeEvent as PointerEvent).pointerType
    if (pointerType === 'touch') return
    hoveredRef.current = true
    document.body.style.cursor = 'pointer'
  }

  const handlePointerOut = (event: ThreeEvent<PointerEvent>) => {
    event.stopPropagation()
    hoveredRef.current = false
    document.body.style.cursor = ''
  }

  const baseYaw = Math.PI / 2 - spec.angle

  return (
    <group ref={outerRef} position={position} rotation={[0, baseYaw, 0]} scale={spec.scale}>
      <group ref={innerRef}>
        <sprite ref={haloRef} material={haloMaterial} position={[0, 0.16, -0.22]} scale={[1.8, 1.8, 1]} renderOrder={2} />
        <CharacterModel kind={spec.kind} resources={resources} />
        <mesh
          geometry={resources.sphere}
          material={resources.materials.hit}
          position={[0, 0.18, 0.06]}
          scale={[0.68, 0.86, 0.58]}
          onPointerOver={handlePointerOver}
          onPointerOut={handlePointerOut}
          onClick={triggerBounce}
        />
      </group>
      {speech && (
        <Html position={[0, 1.56, 0]} center zIndexRange={[24, 0]} style={{ pointerEvents: 'none' }}>
          <div className="ornament-bubble" role="status">
            <span className="ornament-bubble__name">{meta.name}</span>
            <span>{speech}</span>
          </div>
        </Html>
      )}
    </group>
  )
}

export function PlushOrnaments({ quality, reducedMotion, onOrnamentInteract }: OrnamentsProps) {
  const resources = useMemo<PlushResources>(() => {
    const segments = quality === 'high' ? 24 : 16
    const heightSegments = quality === 'high' ? 18 : 12
    const plushNoise = createNoiseTexture(128, 6107, 4, 4, 1.1)
    const materials: PlushMaterials = {
      white: createPlushMaterial('#fff9f0', '#fff0df', plushNoise),
      blue: createPlushMaterial('#7fcdf7', '#d5f0ff', plushNoise),
      yellow: createPlushMaterial('#ffeba8', '#fff3cc', plushNoise),
      blush: createPlushMaterial('#ff9cbd', '#ffd7e4', plushNoise),
      innerPink: createPlushMaterial('#ffb2cd', '#ffe0eb', plushNoise),
      eye: new MeshPhysicalMaterial({
        color: '#17131b',
        roughness: 0.08,
        metalness: 0.1,
        clearcoat: 1,
        clearcoatRoughness: 0.05,
      }),
      highlight: new MeshBasicMaterial({ color: '#ffffff', toneMapped: false }),
      mouth: new MeshStandardMaterial({ color: '#4b2a34', roughness: 0.58 }),
      tongue: new MeshStandardMaterial({ color: '#ff8fa9', roughness: 0.68 }),
      mint: createPlushMaterial('#82e2c1', '#dcfff4', plushNoise),
      rose: createPlushMaterial('#ff7fa9', '#ffd4e2', plushNoise),
      coral: createPlushMaterial('#ff9277', '#ffd8cc', plushNoise),
      orange: createPlushMaterial('#ffad5d', '#ffe1bf', plushNoise),
      gold: new MeshStandardMaterial({
        color: '#ffd166',
        roughness: 0.26,
        metalness: 0.55,
        emissive: '#c97d19',
        emissiveIntensity: 0.5,
      }),
      string: new MeshStandardMaterial({ color: '#d9ad68', roughness: 0.42, metalness: 0.32 }),
      hit: new MeshBasicMaterial({
        transparent: true,
        opacity: 0,
        depthWrite: false,
        colorWrite: false,
        toneMapped: false,
      }),
    }
    return {
      sphere: new SphereGeometry(1, segments, heightSegments),
      cone: new ConeGeometry(1, 1, segments, 4),
      torus: new TorusGeometry(1, 0.26, 8, segments),
      smileTorus: new TorusGeometry(1, 0.28, 8, Math.max(16, segments - 4), Math.PI),
      cylinder: new CylinderGeometry(1, 1, 1, 10),
      star: createMiniStarGeometry(),
      bumpTexture: plushNoise,
      glowTexture: createGlowTexture(),
      materials,
    }
  }, [quality])

  useEffect(
    () => () => {
      resources.sphere.dispose()
      resources.cone.dispose()
      resources.torus.dispose()
      resources.smileTorus.dispose()
      resources.cylinder.dispose()
      resources.star.dispose()
      resources.bumpTexture.dispose()
      resources.glowTexture.dispose()
      Object.values(resources.materials).forEach((material) => {
        material.dispose()
      })
    },
    [resources],
  )

  const visibleSpecs = quality === 'high' ? ORNAMENT_SPECS : ORNAMENT_SPECS.filter((spec) => spec.front).slice(0, 8)

  return (
    <group>
      {visibleSpecs.map((spec) => (
        <PlushOrnament
          key={spec.id}
          spec={spec}
          resources={resources}
          quality={quality}
          reducedMotion={reducedMotion}
          onOrnamentInteract={onOrnamentInteract}
        />
      ))}
    </group>
  )
}

