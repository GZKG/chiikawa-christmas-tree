import { useEffect, useMemo, useRef } from 'react'
import { useFrame, type ThreeEvent } from '@react-three/fiber'
import {
  BoxGeometry,
  Color,
  Group,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  SphereGeometry,
} from 'three'
import { SCENE_COLORS } from '../data/content'
import { emitSceneEvent } from './sceneBus'

type GiftColor = 'red' | 'teal' | 'violet' | 'gold' | 'pink' | 'navy'
type RibbonColor = 'gold' | 'white' | 'red' | 'cyan'

interface GiftSpec {
  position: [number, number, number]
  rotation: number
  size: [number, number, number]
  color: GiftColor
  ribbon: RibbonColor
  burst: string
}

const GIFTS: GiftSpec[] = [
  { position: [-2.55, 0, 2.58], rotation: 0.22, size: [1.18, 1.02, 0.96], color: 'red', ribbon: 'gold', burst: SCENE_COLORS.gold },
  { position: [-1.32, 0, 3.2], rotation: -0.18, size: [0.9, 0.72, 0.82], color: 'teal', ribbon: 'white', burst: SCENE_COLORS.cyan },
  { position: [1.86, 0, 2.92], rotation: -0.3, size: [1.3, 0.88, 1.02], color: 'violet', ribbon: 'gold', burst: SCENE_COLORS.violet },
  { position: [3.2, 0, 2.02], rotation: 0.42, size: [0.82, 1.1, 0.82], color: 'gold', ribbon: 'red', burst: SCENE_COLORS.gold },
  { position: [0.3, 0, 3.58], rotation: 0.1, size: [0.82, 0.68, 0.74], color: 'pink', ribbon: 'gold', burst: SCENE_COLORS.rose },
  { position: [-3.48, 0, 1.32], rotation: 0.56, size: [0.98, 0.82, 0.9], color: 'navy', ribbon: 'cyan', burst: SCENE_COLORS.cyan },
  { position: [2.58, 0, 3.58], rotation: 0.62, size: [0.72, 0.62, 0.68], color: 'red', ribbon: 'white', burst: SCENE_COLORS.rose },
  { position: [-0.68, 0, 4.18], rotation: -0.5, size: [0.66, 0.56, 0.62], color: 'teal', ribbon: 'gold', burst: SCENE_COLORS.mint },
  { position: [3.86, 0, -1.05], rotation: -0.7, size: [1.0, 0.84, 0.88], color: 'violet', ribbon: 'white', burst: SCENE_COLORS.violet },
  { position: [-3.86, 0, -1.55], rotation: 0.68, size: [1.08, 0.9, 0.92], color: 'red', ribbon: 'gold', burst: SCENE_COLORS.gold },
]

interface GiftResources {
  box: BoxGeometry
  sphere: SphereGeometry
  boxes: Record<GiftColor, MeshPhysicalMaterial>
  ribbons: Record<RibbonColor, MeshPhysicalMaterial>
  snow: MeshStandardMaterial
}

function createGiftResources(): GiftResources {
  const makeBox = (hex: string) =>
    new MeshPhysicalMaterial({
      color: hex,
      roughness: 0.27,
      metalness: 0.28,
      clearcoat: 0.8,
      clearcoatRoughness: 0.22,
      sheen: 0.5,
      sheenRoughness: 0.5,
      sheenColor: new Color(hex).lerp(new Color('#ffffff'), 0.55),
      emissive: new Color(hex),
      emissiveIntensity: 0.12,
    })
  const makeRibbon = (hex: string) =>
    new MeshPhysicalMaterial({
      color: hex,
      roughness: 0.3,
      metalness: 0.55,
      clearcoat: 0.55,
      clearcoatRoughness: 0.25,
      emissive: new Color(hex),
      emissiveIntensity: 0.2,
    })

  return {
    box: new BoxGeometry(1, 1, 1),
    sphere: new SphereGeometry(1, 18, 12),
    boxes: {
      red: makeBox('#d9364b'),
      teal: makeBox('#118d88'),
      violet: makeBox('#7058d6'),
      gold: makeBox('#e5a93b'),
      pink: makeBox('#e85d91'),
      navy: makeBox('#274a8e'),
    },
    ribbons: {
      gold: makeRibbon('#ffd77a'),
      white: makeRibbon('#fff7e8'),
      red: makeRibbon('#ff5c6d'),
      cyan: makeRibbon('#75e3ff'),
    },
    snow: new MeshStandardMaterial({
      color: '#d4e8ff',
      roughness: 0.94,
      metalness: 0,
      emissive: '#1a335d',
      emissiveIntensity: 0.2,
    }),
  }
}

function Gift({
  spec,
  resources,
  onInteract,
}: {
  spec: GiftSpec
  resources: GiftResources
  onInteract: (color: string) => void
}) {
  const groupRef = useRef<Group>(null)
  const pulseRef = useRef(0)
  const [width, height, depth] = spec.size
  const boxMaterial = resources.boxes[spec.color]
  const ribbonMaterial = resources.ribbons[spec.ribbon]

  useFrame((_, delta) => {
    const group = groupRef.current
    if (!group) return
    if (pulseRef.current > 0) {
      pulseRef.current = Math.max(0, pulseRef.current - delta * 2.2)
      const lift = Math.sin(pulseRef.current * Math.PI) * 0.09
      group.scale.setScalar(1 + lift)
      group.position.y = spec.position[1] + lift * 0.35
    } else {
      group.scale.setScalar(1)
      group.position.y = spec.position[1]
    }
  })

  const handleClick = (event: ThreeEvent<MouseEvent>) => {
    if (event.delta > 6) return
    event.stopPropagation()
    pulseRef.current = 1
    emitSceneEvent({
      type: 'burst',
      position: [spec.position[0], height + 0.32, spec.position[2]],
      color: spec.burst,
      secondaryColor: SCENE_COLORS.snow,
      count: 68,
      power: 1.35,
      pattern: 'sphere',
    })
    emitSceneEvent({ type: 'sfx', name: 'pop' })
    onInteract(spec.color)
  }

  const ribbonWidth = width * 0.17
  const ribbonDepth = depth * 0.17

  return (
    <group ref={groupRef} position={spec.position} rotation={[0, spec.rotation, 0]}>
      <mesh
        geometry={resources.sphere}
        material={resources.snow}
        position={[0, 0.035, 0]}
        scale={[width * 0.72, 0.11, depth * 0.72]}
      />
      <mesh
        geometry={resources.box}
        material={boxMaterial}
        position={[0, height / 2 + 0.03, 0]}
        scale={[width, height, depth]}
        onClick={handleClick}
        onPointerOver={(event) => {
          event.stopPropagation()
          document.body.style.cursor = 'pointer'
        }}
        onPointerOut={() => {
          document.body.style.cursor = ''
        }}
      />
      <mesh
        geometry={resources.box}
        material={ribbonMaterial}
        position={[0, height / 2 + 0.03, 0]}
        scale={[ribbonWidth, height * 1.018, depth * 1.025]}
      />
      <mesh
        geometry={resources.box}
        material={ribbonMaterial}
        position={[0, height / 2 + 0.03, 0]}
        scale={[width * 1.025, height * 1.018, ribbonDepth]}
      />
      <mesh
        geometry={resources.sphere}
        material={ribbonMaterial}
        position={[-width * 0.15, height + 0.12, 0]}
        scale={[width * 0.21, height * 0.105, depth * 0.14]}
        rotation={[0, 0, -0.42]}
      />
      <mesh
        geometry={resources.sphere}
        material={ribbonMaterial}
        position={[width * 0.15, height + 0.12, 0]}
        scale={[width * 0.21, height * 0.105, depth * 0.14]}
        rotation={[0, 0, 0.42]}
      />
      <mesh
        geometry={resources.sphere}
        material={ribbonMaterial}
        position={[0, height + 0.11, 0]}
        scale={[width * 0.085, height * 0.085, depth * 0.085]}
      />
      <mesh
        geometry={resources.sphere}
        material={resources.snow}
        position={[-width * 0.29, height + 0.085, depth * 0.12]}
        scale={[width * 0.22, 0.055, depth * 0.22]}
      />
    </group>
  )
}

export function GiftPile({ onGiftInteract }: { onGiftInteract?: (color: string) => void }) {
  const resources = useMemo(() => createGiftResources(), [])

  useEffect(
    () => () => {
      resources.box.dispose()
      resources.sphere.dispose()
      Object.values(resources.boxes).forEach((material) => material.dispose())
      Object.values(resources.ribbons).forEach((material) => material.dispose())
      resources.snow.dispose()
      document.body.style.cursor = ''
    },
    [resources],
  )

  const handleInteract = (color: string) => {
    onGiftInteract?.(color)
  }

  return (
    <group>
      {GIFTS.map((spec, index) => (
        <Gift key={index} spec={spec} resources={resources} onInteract={handleInteract} />
      ))}
    </group>
  )
}

