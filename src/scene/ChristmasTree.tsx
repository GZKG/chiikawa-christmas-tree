import { useEffect, useMemo, useRef, useState } from 'react'
import { useFrame, type ThreeEvent } from '@react-three/fiber'
import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  Color,
  ConeGeometry,
  CylinderGeometry,
  ExtrudeGeometry,
  type Group,
  InstancedMesh,
  MathUtils,
  type Mesh,
  MeshBasicMaterial,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  Object3D,
  PointLight,
  Quaternion,
  type ShaderMaterial,
  Shape,
  SphereGeometry,
  SpriteMaterial,
  Vector3,
} from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { ORNAMENT_SPECS, SCENE_COLORS, TREE_STAR_COLOR } from '../data/content'
import type { QualityLevel } from '../types'
import { createSeededRandom, randomRange } from '../utils/random'
import { TREE_STAR_Y, TREE_TIERS, treeRadiusAt } from '../utils/treeMath'
import { emitSceneEvent } from './sceneBus'
import { createGlowTexture, createNoiseTexture } from './textures'

interface TreeProps {
  quality: QualityLevel
  reducedMotion: boolean
  lightPulse: number
}

const DEEP_GREEN = new Color('#042d28')
const MID_GREEN = new Color('#0a5748')
const LIGHT_GREEN = new Color('#279d7d')
const FROST_GREEN = new Color('#92e8ce')
const UP = new Vector3(0, 1, 0)

function spiralRadius(y: number) {
  const progress = MathUtils.clamp((y - 1.15) / 9.1, 0, 1)
  return 4.85 * Math.pow(Math.max(0.06, 1 - progress), 0.88) + 0.18
}

function createFoliageGeometry(quality: QualityLevel) {
  const radialSegments = quality === 'high' ? 36 : 22
  const heightSegments = quality === 'high' ? 9 : 6
  const lobeCount = quality === 'high' ? 18 : 12
  const lobeSegments = quality === 'high' ? 8 : 6
  const parts: BufferGeometry[] = []

  TREE_TIERS.forEach((tier, tierIndex) => {
    const cone = new ConeGeometry(
      tier.radius,
      tier.height,
      radialSegments,
      heightSegments,
      true,
    )
    const positions = cone.getAttribute('position') as BufferAttribute
    const colors = new Float32Array(positions.count * 3)

    for (let index = 0; index < positions.count; index += 1) {
      const x = positions.getX(index)
      const y = positions.getY(index)
      const z = positions.getZ(index)
      const normalized = MathUtils.clamp((y + tier.height / 2) / tier.height, 0, 1)
      const radius = Math.hypot(x, z)
      const angle = Math.atan2(z, x)
      const ruffle =
        1 +
        (0.085 * Math.sin(angle * 9 + tier.twist) +
          0.045 * Math.sin(angle * 17 - tier.twist * 2.4)) *
          (1 - normalized * 0.62)
      const nextX = x * ruffle
      const nextZ = z * ruffle
      const nextY =
        y - 0.15 * Math.sin(angle * 10 + tier.twist) * Math.max(0, 1 - normalized * 3.1)
      positions.setXYZ(index, nextX, nextY, nextZ)

      const light = MathUtils.clamp(
        0.12 +
          normalized * 0.58 +
          0.14 * Math.sin(angle * 7 + tier.twist) +
          (radius / (tier.radius + 0.001)) * 0.15,
        0,
        1,
      )
      const color = DEEP_GREEN.clone()
        .lerp(MID_GREEN, MathUtils.smoothstep(light, 0.04, 0.62))
        .lerp(LIGHT_GREEN, MathUtils.smoothstep(light, 0.55, 0.9) * 0.86)
        .lerp(FROST_GREEN, MathUtils.smoothstep(normalized, 0.88, 1) * 0.24)
      colors[index * 3] = color.r
      colors[index * 3 + 1] = color.g
      colors[index * 3 + 2] = color.b
    }
    cone.setAttribute('color', new BufferAttribute(colors, 3))
    cone.computeVertexNormals()
    cone.translate(0, tier.baseY + tier.height / 2, 0)
    parts.push(cone)

    const lobeHeight = tier.radius * (0.9 + tierIndex * 0.014)
    const lobeRadius = tier.radius * 0.165
    for (let lobeIndex = 0; lobeIndex < lobeCount; lobeIndex += 1) {
      const angle =
        (lobeIndex / lobeCount) * Math.PI * 2 +
        tier.twist * 0.48 +
        (lobeIndex % 2) * 0.065
      const direction = new Vector3(
        Math.cos(angle) * 0.835,
        -0.55,
        Math.sin(angle) * 0.835,
      ).normalize()
      const lobe = new ConeGeometry(lobeRadius, lobeHeight, lobeSegments, 4, true)
      const lobePositions = lobe.getAttribute('position') as BufferAttribute
      const lobeColors = new Float32Array(lobePositions.count * 3)
      const colorShift = 0.055 * Math.sin(lobeIndex * 2.1 + tierIndex)

      for (let index = 0; index < lobePositions.count; index += 1) {
        const x = lobePositions.getX(index)
        const y = lobePositions.getY(index)
        const z = lobePositions.getZ(index)
        const t = MathUtils.clamp((y + lobeHeight / 2) / lobeHeight, 0, 1)
        const localAngle = Math.atan2(z, x)
        const scallop = 1 + 0.09 * Math.sin(localAngle * 3 + t * 4 + lobeIndex) * (1 - t * 0.5)
        lobePositions.setXYZ(index, x * scallop, y, z * scallop)

        const shade = MathUtils.clamp(
          0.2 + t * 0.68 + colorShift + 0.055 * Math.sin(localAngle * 4 + lobeIndex),
          0,
          1,
        )
        const color = DEEP_GREEN.clone()
          .lerp(MID_GREEN, MathUtils.smoothstep(shade, 0.04, 0.54))
          .lerp(LIGHT_GREEN, MathUtils.smoothstep(shade, 0.48, 0.86) * 0.86)
          .lerp(FROST_GREEN, MathUtils.smoothstep(shade, 0.86, 1) * 0.34)
        lobeColors[index * 3] = color.r
        lobeColors[index * 3 + 1] = color.g
        lobeColors[index * 3 + 2] = color.b
      }

      lobe.setAttribute('color', new BufferAttribute(lobeColors, 3))
      lobe.computeVertexNormals()
      lobe.applyQuaternion(new Quaternion().setFromUnitVectors(UP, direction))
      const anchorRadius = tier.radius * 0.12
      const anchorY =
        tier.baseY + tier.height * (0.69 + 0.03 * Math.sin(lobeIndex * 1.7 + tierIndex))
      const anchor = new Vector3(
        Math.cos(angle) * anchorRadius,
        anchorY,
        Math.sin(angle) * anchorRadius,
      )
      const center = anchor.clone().addScaledVector(direction, lobeHeight * 0.5)
      lobe.translate(center.x, center.y, center.z)
      parts.push(lobe)
    }
  })

  const merged = mergeGeometries(parts, false)
  for (const part of parts) part.dispose()
  return merged ?? new ConeGeometry(4.4, 8.8, 24, 8, true)
}

function TreeFoliage({ quality }: { quality: QualityLevel }) {
  const geometry = useMemo(() => createFoliageGeometry(quality), [quality])
  const bumpTexture = useMemo(() => createNoiseTexture(160, 7031, 6, 6, 1.35), [])
  const material = useMemo(
    () =>
      new MeshPhysicalMaterial({
        color: '#ffffff',
        vertexColors: true,
        roughness: 0.78,
        metalness: 0.04,
        clearcoat: 0.16,
        clearcoatRoughness: 0.62,
        sheen: 0.36,
        sheenRoughness: 0.68,
        sheenColor: new Color('#49dcb0'),
        emissive: new Color('#041d18'),
        emissiveIntensity: 0.36,
        bumpMap: bumpTexture,
        bumpScale: 0.065,
      }),
    [bumpTexture],
  )

  useEffect(
    () => () => {
      geometry.dispose()
      material.dispose()
      bumpTexture.dispose()
    },
    [bumpTexture, geometry, material],
  )

  const handleClick = (event: ThreeEvent<MouseEvent>) => {
    if (event.delta > 6) return
    event.stopPropagation()
    emitSceneEvent({
      type: 'burst',
      position: [event.point.x, event.point.y, event.point.z],
      color: SCENE_COLORS.mint,
      secondaryColor: SCENE_COLORS.gold,
      count: 58,
      power: 1.2,
      pattern: 'sphere',
    })
    emitSceneEvent({ type: 'sfx', name: 'chime' })
  }

  return <mesh geometry={geometry} material={material} onClick={handleClick} />
}

function TreeTrunk() {
  const geometry = useMemo(() => new CylinderGeometry(0.48, 0.76, 1.9, 18, 4), [])
  const material = useMemo(
    () =>
      new MeshStandardMaterial({
        color: '#452a1c',
        roughness: 0.92,
        metalness: 0.03,
        bumpMap: createNoiseTexture(96, 441, 3, 5, 1.7),
        bumpScale: 0.06,
      }),
    [],
  )

  useEffect(
    () => () => {
      geometry.dispose()
      material.bumpMap?.dispose()
      material.dispose()
    },
    [geometry, material],
  )

  return <mesh geometry={geometry} material={material} position={[0, 0.85, 0]} />
}

const SPIRAL_VERTEX = `
  attribute float aSize;
  attribute float aPhase;
  attribute float aT;
  attribute vec3 aColor;
  uniform float uTime;
  uniform float uPixelRatio;
  uniform float uLit;
  uniform float uSurge;
  varying vec3 vColor;
  varying float vAlpha;
  void main() {
    vec3 p = position;
    p.x += sin(uTime * 0.65 + aPhase * 6.283) * 0.028;
    p.y += cos(uTime * 0.82 + aPhase * 7.5) * 0.026;
    vec4 mvPosition = modelViewMatrix * vec4(p, 1.0);
    float dist = max(3.0, -mvPosition.z);
    float twinkle = 0.65 + 0.35 * sin(uTime * (1.25 + aPhase * 1.9) + aPhase * 37.0);
    float wave = pow(max(0.0, sin(aT * 29.0 - uTime * 2.15 + aPhase * 0.3)), 8.0);
    vColor = aColor * (0.86 + wave * 1.35);
    vAlpha = uLit * (0.54 + twinkle * 0.52 + wave * 0.72 + uSurge * 0.44);
    gl_PointSize = aSize * uPixelRatio * (62.0 / dist) * (0.76 + twinkle * 0.32 + wave * 0.55 + uSurge * 0.28);
    gl_Position = projectionMatrix * mvPosition;
  }
`

const SPIRAL_FRAGMENT = `
  varying vec3 vColor;
  varying float vAlpha;
  void main() {
    vec2 p = gl_PointCoord - 0.5;
    float d = length(p);
    float core = smoothstep(0.5, 0.02, d);
    float crossX = smoothstep(0.47, 0.0, abs(p.x)) * smoothstep(0.085, 0.0, abs(p.y));
    float crossY = smoothstep(0.47, 0.0, abs(p.y)) * smoothstep(0.085, 0.0, abs(p.x));
    float glow = max(pow(core, 2.4), max(crossX, crossY) * 0.62);
    if (glow * vAlpha < 0.008) discard;
    gl_FragColor = vec4(vColor * (1.08 + core * 1.15), glow * vAlpha);
  }
`

function buildSpiralLightData(quality: QualityLevel) {
  const count = quality === 'high' ? 2600 : 1200
  const positions = new Float32Array(count * 3)
  const colors = new Float32Array(count * 3)
  const sizes = new Float32Array(count)
  const phases = new Float32Array(count)
  const ts = new Float32Array(count)
  const random = createSeededRandom(5521)
  const gold = new Color('#ffd36b')
  const cyan = new Color('#7de9ff')
  const rose = new Color('#ff8ab3')
  const white = new Color('#fff8e7')

  for (let index = 0; index < count; index += 1) {
    const t = index / count
    const y = 1.3 + t * 8.08
    const secondary = index % 2 === 1
    const turns = secondary ? 4.9 : 5.45
    const angle = t * turns * Math.PI * 2 + 0.45 + (secondary ? Math.PI * 0.86 : 0)
    const radius = spiralRadius(y) + (secondary ? 0.17 : 0.06) + (random() - 0.5) * 0.12
    positions[index * 3] = Math.cos(angle) * radius
    positions[index * 3 + 1] = y + (random() - 0.5) * 0.08
    positions[index * 3 + 2] = Math.sin(angle) * radius

    const base = secondary ? cyan : gold
    const accent = random() > 0.82 ? (random() > 0.5 ? rose : white) : base
    const color = base.clone().lerp(accent, 0.28 + random() * 0.42).multiplyScalar(1.12)
    colors[index * 3] = color.r
    colors[index * 3 + 1] = color.g
    colors[index * 3 + 2] = color.b
    sizes[index] = secondary ? randomRange(random, 0.65, 1.25) : randomRange(random, 0.95, 1.75)
    phases[index] = random()
    ts[index] = t
  }

  return { positions, colors, sizes, phases, ts }
}

function SpiralLights({
  quality,
  surgeRef,
}: {
  quality: QualityLevel
  surgeRef: { current: number }
}) {
  const data = useMemo(() => buildSpiralLightData(quality), [quality])
  const uniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 1.75) },
      uLit: { value: 0.92 },
      uSurge: { value: 0 },
    }),
    [],
  )
  const materialRef = useRef<ShaderMaterial>(null)

  useFrame((state) => {
    const material = materialRef.current
    if (!material) return
    const time = state.clock.elapsedTime
    const liveUniforms = material.uniforms
    liveUniforms.uTime.value = time
    liveUniforms.uPixelRatio.value = Math.min(state.viewport.dpr, 1.75)
    liveUniforms.uLit.value = 0.72 + surgeRef.current * 0.66 + 0.045 * Math.sin(time * 1.7)
    liveUniforms.uSurge.value = surgeRef.current
  })

  return (
    <points renderOrder={5} frustumCulled={false}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[data.positions, 3]} />
        <bufferAttribute attach="attributes-aColor" args={[data.colors, 3]} />
        <bufferAttribute attach="attributes-aSize" args={[data.sizes, 1]} />
        <bufferAttribute attach="attributes-aPhase" args={[data.phases, 1]} />
        <bufferAttribute attach="attributes-aT" args={[data.ts, 1]} />
      </bufferGeometry>
      <shaderMaterial
        ref={materialRef}
        vertexShader={SPIRAL_VERTEX}
        fragmentShader={SPIRAL_FRAGMENT}
        uniforms={uniforms}
        transparent
        depthWrite={false}
        blending={AdditiveBlending}
        toneMapped={false}
      />
    </points>
  )
}

function GlowingOrbs({
  quality,
  surgeRef,
}: {
  quality: QualityLevel
  surgeRef: { current: number }
}) {
  const count = quality === 'high' ? 96 : 54
  const resources = useMemo(() => {
    const random = createSeededRandom(99213)
    const geometry = new SphereGeometry(1, 12, 8)
    const material = new MeshBasicMaterial({ color: '#ffffff', toneMapped: false })
    const mesh = new InstancedMesh(geometry, material, count)
    const dummy = new Object3D()
    const palette = [
      new Color().setRGB(1.78, 1.04, 0.32),
      new Color().setRGB(0.34, 1.2, 1.72),
      new Color().setRGB(1.62, 0.44, 0.84),
      new Color().setRGB(0.45, 1.62, 1.12),
      new Color().setRGB(1.36, 1.34, 1.44),
    ]

    for (let index = 0; index < count; index += 1) {
      const t = (index + 0.5) / count
      const y = 1.42 + t * 7.84
      const angle = t * 5.45 * Math.PI * 2 + 0.45
      const radius = spiralRadius(y) + 0.13
      dummy.position.set(Math.cos(angle) * radius, y, Math.sin(angle) * radius)
      const scale = randomRange(random, 0.065, 0.13) * (index % 7 === 0 ? 1.25 : 1)
      dummy.scale.setScalar(scale)
      dummy.updateMatrix()
      mesh.setMatrixAt(index, dummy.matrix)
      const color = palette[Math.floor(random() * palette.length)].clone()
      if (index % 5 === 0) color.lerp(new Color().setRGB(1.9, 1.4, 0.62), 0.45)
      mesh.setColorAt(index, color)
    }
    mesh.instanceMatrix.needsUpdate = true
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
    mesh.computeBoundingSphere()
    return { geometry, material, mesh }
  }, [count])

  useEffect(
    () => () => {
      resources.geometry.dispose()
      resources.material.dispose()
      resources.mesh.dispose()
    },
    [resources],
  )

  useFrame((state) => {
    const time = state.clock.elapsedTime
    const brightness = 0.72 + surgeRef.current * 0.74 + 0.11 * Math.sin(time * 1.9)
    resources.material.color.setScalar(brightness)
  })

  return <primitive object={resources.mesh} />
}

const BAUBLE_PALETTE = ['#ffd36b', '#ff7fa9', '#78e8ff', '#b397ff', '#ff8066']

function Baubles({
  quality,
  surgeRef,
}: {
  quality: QualityLevel
  surgeRef: { current: number }
}) {
  const resources = useMemo(() => {
    const random = createSeededRandom(77219)
    const geometry = new SphereGeometry(1, quality === 'high' ? 20 : 12, quality === 'high' ? 14 : 8)
    const materials: MeshPhysicalMaterial[] = []
    const meshes: InstancedMesh[] = []
    const dummy = new Object3D()
    const perColor = quality === 'high' ? 22 : 12

    BAUBLE_PALETTE.forEach((hex) => {
      const color = new Color(hex)
      const material = new MeshPhysicalMaterial({
        color,
        roughness: 0.14,
        metalness: 0.58,
        clearcoat: 1,
        clearcoatRoughness: 0.08,
        emissive: color,
        emissiveIntensity: 0.58,
      })
      materials.push(material)
      const mesh = new InstancedMesh(geometry, material, perColor)

      for (let index = 0; index < perColor; index += 1) {
        let y = randomRange(random, 1.55, 9.24)
        let angle = random() * Math.PI * 2
        for (let attempt = 0; attempt < 8; attempt += 1) {
          const nearOrnament = ORNAMENT_SPECS.some((spec) => {
            const angleDelta = Math.abs(Math.atan2(Math.sin(angle - spec.angle), Math.cos(angle - spec.angle)))
            return Math.abs(y - spec.y) < 0.46 && angleDelta < 0.25
          })
          if (!nearOrnament) break
          y = randomRange(random, 1.55, 9.24)
          angle = random() * Math.PI * 2
        }
        const radius = treeRadiusAt(y) + randomRange(random, 0.24, 0.4)
        dummy.position.set(Math.cos(angle) * radius, y, Math.sin(angle) * radius)
        const scale = randomRange(random, 0.1, 0.19) * (y > 7.3 ? 0.84 : 1)
        dummy.scale.setScalar(scale)
        dummy.rotation.set(random() * Math.PI, random() * Math.PI, random() * Math.PI)
        dummy.updateMatrix()
        mesh.setMatrixAt(index, dummy.matrix)
      }
      mesh.instanceMatrix.needsUpdate = true
      mesh.computeBoundingSphere()
      meshes.push(mesh)
    })

    return { geometry, materials, meshes }
  }, [quality])

  useEffect(
    () => () => {
      resources.geometry.dispose()
      for (const material of resources.materials) material.dispose()
      for (const mesh of resources.meshes) mesh.dispose()
    },
    [resources],
  )

  useFrame((state) => {
    const time = state.clock.elapsedTime
    const surge = surgeRef.current
    resources.materials.forEach((material, index) => {
      material.emissiveIntensity =
        0.58 + surge * 0.82 + 0.12 * Math.sin(time * 1.65 + index * 1.3)
    })
  })

  return (
    <group>
      {resources.meshes.map((mesh, index) => (
        <primitive key={index} object={mesh} />
      ))}
    </group>
  )
}

function SnowDusting() {
  const resources = useMemo(() => {
    const random = createSeededRandom(31021)
    const geometry = new SphereGeometry(1, 10, 7)
    const material = new MeshStandardMaterial({
      color: '#d7ebff',
      roughness: 0.94,
      metalness: 0,
      emissive: '#1b355f',
      emissiveIntensity: 0.08,
    })
    const dummy = new Object3D()
    const treeCount = 100
    const treeSnow = new InstancedMesh(geometry, material, treeCount)
    for (let index = 0; index < treeCount; index += 1) {
      const y = randomRange(random, 1.5, 9.15)
      const angle = random() * Math.PI * 2
      const radius = treeRadiusAt(y) + randomRange(random, 0.14, 0.3)
      dummy.position.set(Math.cos(angle) * radius, y, Math.sin(angle) * radius)
      const scale = randomRange(random, 0.055, 0.145)
      dummy.scale.set(scale * randomRange(random, 0.8, 1.45), scale * 0.46, scale)
      dummy.rotation.set(random() * 0.3, random() * Math.PI, random() * 0.3)
      dummy.updateMatrix()
      treeSnow.setMatrixAt(index, dummy.matrix)
      treeSnow.setColorAt(
        index,
        new Color().setRGB(
          0.78 + random() * 0.18,
          0.88 + random() * 0.1,
          1,
        ),
      )
    }
    treeSnow.instanceMatrix.needsUpdate = true
    if (treeSnow.instanceColor) treeSnow.instanceColor.needsUpdate = true
    treeSnow.computeBoundingSphere()

    const baseCount = 24
    const baseSnow = new InstancedMesh(geometry, material, baseCount)
    for (let index = 0; index < baseCount; index += 1) {
      const angle = (index / baseCount) * Math.PI * 2 + randomRange(random, -0.16, 0.16)
      const radius = randomRange(random, 1.1, 3.6)
      dummy.position.set(Math.cos(angle) * radius, 0.04, Math.sin(angle) * radius)
      const scale = randomRange(random, 0.48, 1.05)
      dummy.scale.set(scale, scale * randomRange(random, 0.18, 0.28), scale * randomRange(random, 0.8, 1.25))
      dummy.rotation.set(0, random() * Math.PI, 0)
      dummy.updateMatrix()
      baseSnow.setMatrixAt(index, dummy.matrix)
    }
    baseSnow.instanceMatrix.needsUpdate = true
    baseSnow.computeBoundingSphere()

    return { geometry, material, treeSnow, baseSnow }
  }, [])

  useEffect(
    () => () => {
      resources.geometry.dispose()
      resources.material.dispose()
      resources.treeSnow.dispose()
      resources.baseSnow.dispose()
    },
    [resources],
  )

  return (
    <group>
      <primitive object={resources.treeSnow} />
      <primitive object={resources.baseSnow} />
    </group>
  )
}

function createStarGeometry() {
  const shape = new Shape()
  const points = 5
  const outer = 0.82
  const inner = 0.37
  for (let index = 0; index < points * 2; index += 1) {
    const radius = index % 2 === 0 ? outer : inner
    const angle = Math.PI / 2 + (index * Math.PI) / points
    const x = Math.cos(angle) * radius
    const y = Math.sin(angle) * radius
    if (index === 0) shape.moveTo(x, y)
    else shape.lineTo(x, y)
  }
  shape.closePath()
  const geometry = new ExtrudeGeometry(shape, {
    depth: 0.16,
    bevelEnabled: true,
    bevelSegments: 2,
    steps: 1,
    bevelSize: 0.05,
    bevelThickness: 0.05,
    curveSegments: 4,
  })
  geometry.center()
  return geometry
}

function TreeTopper({
  reducedMotion,
  surgeRef,
}: {
  reducedMotion: boolean
  surgeRef: { current: number }
}) {
  const [hovered, setHovered] = useState(false)
  const groupRef = useRef<Group>(null)
  const orbitRef = useRef<Group>(null)
  const starMeshRef = useRef<Mesh>(null)
  const lightRef = useRef<PointLight>(null)

  const resources = useMemo(() => {
    const geometry = createStarGeometry()
    const glowTexture = createGlowTexture()
    const starMaterial = new MeshStandardMaterial({
      color: TREE_STAR_COLOR,
      emissive: '#ffb132',
      emissiveIntensity: 1.28,
      metalness: 0.58,
      roughness: 0.2,
      toneMapped: false,
    })
    const wireMaterial = new MeshBasicMaterial({
      color: '#fff1b6',
      wireframe: true,
      transparent: true,
      opacity: 0.3,
      blending: AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    })
    const outerHalo = new SpriteMaterial({
      map: glowTexture,
      color: '#8bc7ff',
      transparent: true,
      opacity: 0.25,
      blending: AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
      fog: false,
    })
    const innerHalo = new SpriteMaterial({
      map: glowTexture,
      color: '#ffd77a',
      transparent: true,
      opacity: 0.5,
      blending: AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
      fog: false,
    })
    const sparkleGeometry = new SphereGeometry(0.055, 10, 8)
    const sparkleMaterial = new MeshBasicMaterial({
      color: '#ffd982',
      toneMapped: false,
    })
    return {
      geometry,
      glowTexture,
      starMaterial,
      wireMaterial,
      outerHalo,
      innerHalo,
      sparkleGeometry,
      sparkleMaterial,
    }
  }, [])

  useEffect(
    () => () => {
      resources.geometry.dispose()
      resources.glowTexture.dispose()
      resources.starMaterial.dispose()
      resources.wireMaterial.dispose()
      resources.outerHalo.dispose()
      resources.innerHalo.dispose()
      resources.sparkleGeometry.dispose()
      resources.sparkleMaterial.dispose()
      document.body.style.cursor = ''
    },
    [resources],
  )

  useFrame((state, delta) => {
    const time = state.clock.elapsedTime
    const surge = surgeRef.current
    const group = groupRef.current
    const orbit = orbitRef.current
    if (group) {
      const scale = 1 + surge * 0.16 + 0.045 * Math.sin(time * 2.35) + (hovered ? 0.08 : 0)
      group.scale.setScalar(scale)
    }
    if (starMeshRef.current) {
      starMeshRef.current.rotation.y += delta * (reducedMotion ? 0.12 : 0.58)
    }
    if (orbit) {
      orbit.rotation.y += delta * (reducedMotion ? 0.2 : 1.05)
      orbit.rotation.z = Math.sin(time * 0.5) * 0.24
    }
    resources.starMaterial.emissiveIntensity =
      1.28 + surge * 1.05 + 0.18 * Math.sin(time * 2.5) + (hovered ? 0.32 : 0)
    resources.wireMaterial.opacity = 0.2 + surge * 0.24 + (hovered ? 0.1 : 0)
    resources.outerHalo.opacity = 0.23 + surge * 0.3 + 0.055 * Math.sin(time * 1.9) + (hovered ? 0.08 : 0)
    resources.innerHalo.opacity = 0.46 + surge * 0.24 + 0.055 * Math.sin(time * 2.6 + 1.2) + (hovered ? 0.08 : 0)
    if (lightRef.current) {
      lightRef.current.intensity = 18 + surge * 42 + 4 * Math.sin(time * 2.1)
    }
  })

  const handleClick = (event: ThreeEvent<MouseEvent>) => {
    if (event.delta > 6) return
    event.stopPropagation()
    emitSceneEvent({
      type: 'burst',
      position: [0, TREE_STAR_Y, 0],
      color: SCENE_COLORS.gold,
      secondaryColor: SCENE_COLORS.rose,
      count: 120,
      power: 1.9,
      pattern: 'star',
    })
    emitSceneEvent({
      type: 'firework',
      origin: [0, TREE_STAR_Y, 0],
      position: [0, 11.8, -4.2],
      color: SCENE_COLORS.gold,
      secondaryColor: SCENE_COLORS.cyan,
      count: 280,
      power: 2.5,
      pattern: 'star',
    })
    emitSceneEvent({ type: 'sfx', name: 'star' })
    emitSceneEvent({ type: 'openWish' })
  }

  const sparklePositions = useMemo(
    () =>
      Array.from({ length: 7 }, (_, index) => {
        const angle = (index / 7) * Math.PI * 2
        return [Math.cos(angle) * 1.15, Math.sin(angle * 2) * 0.24, Math.sin(angle) * 1.15] as const
      }),
    [],
  )

  return (
    <group
      ref={groupRef}
      position={[0, TREE_STAR_Y, 0]}
      onClick={handleClick}
      onPointerOver={(event) => {
        event.stopPropagation()
        setHovered(true)
        document.body.style.cursor = 'pointer'
      }}
      onPointerOut={() => {
        setHovered(false)
        document.body.style.cursor = ''
      }}
    >
      <mesh ref={starMeshRef} geometry={resources.geometry} material={resources.starMaterial} />
      <mesh
        geometry={resources.geometry}
        material={resources.wireMaterial}
        scale={1.22}
        rotation={[0.12, 0.4, 0]}
      />
      <sprite material={resources.outerHalo} scale={[5.8, 5.8, 1]} renderOrder={4} />
      <sprite material={resources.innerHalo} scale={[3.05, 3.05, 1]} renderOrder={5} />
      <group ref={orbitRef}>
        {sparklePositions.map((position, index) => (
          <mesh
            key={index}
            geometry={resources.sparkleGeometry}
            material={resources.sparkleMaterial}
            position={[position[0], position[1], position[2]]}
            scale={index % 2 === 0 ? 1 : 0.72}
          />
        ))}
      </group>
      <pointLight
        ref={lightRef}
        color="#ffc65c"
        intensity={20}
        distance={15}
        decay={2}
        position={[0, 0.2, 0.8]}
      />
    </group>
  )
}

function TreeLights({ surgeRef }: { surgeRef: { current: number } }) {
  const warmRef = useRef<PointLight>(null)
  const coolRef = useRef<PointLight>(null)
  const roseRef = useRef<PointLight>(null)

  useFrame((state) => {
    const time = state.clock.elapsedTime
    const surge = surgeRef.current
    if (warmRef.current) {
      warmRef.current.intensity = 25 + surge * 48 + 3 * Math.sin(time * 1.8)
    }
    if (coolRef.current) {
      coolRef.current.intensity = 14 + surge * 26 + 2 * Math.sin(time * 1.3 + 1.4)
    }
    if (roseRef.current) {
      roseRef.current.intensity = 8 + surge * 18 + 1.5 * Math.sin(time * 2.1 + 2.2)
    }
  })

  return (
    <>
      <pointLight
        ref={warmRef}
        color="#ffb45d"
        intensity={26}
        distance={20}
        decay={2}
        position={[0, 5.6, 3.1]}
      />
      <pointLight
        ref={coolRef}
        color="#6adfff"
        intensity={15}
        distance={18}
        decay={2}
        position={[-3.6, 7.2, -1.8]}
      />
      <pointLight
        ref={roseRef}
        color="#ff7da9"
        intensity={9}
        distance={15}
        decay={2}
        position={[3.4, 3.1, 1.8]}
      />
    </>
  )
}

export function ChristmasTree({ quality, reducedMotion, lightPulse }: TreeProps) {
  const surgeRef = useRef(0)
  const lastPulseRef = useRef(lightPulse)

  useEffect(() => {
    if (lightPulse === lastPulseRef.current) return
    lastPulseRef.current = lightPulse
    surgeRef.current = 1
    emitSceneEvent({
      type: 'burst',
      position: [0, 5.3, 0],
      color: SCENE_COLORS.gold,
      secondaryColor: SCENE_COLORS.mint,
      count: quality === 'high' ? 280 : 160,
      power: 2.9,
      pattern: 'ring',
    })
    emitSceneEvent({
      type: 'firework',
      origin: [0, 10.1, 0],
      position: [-4.9, 11.45, -4],
      color: SCENE_COLORS.gold,
      secondaryColor: SCENE_COLORS.rose,
      count: quality === 'high' ? 250 : 170,
      power: 2.5,
      delay: 0.06,
    })
    emitSceneEvent({
      type: 'firework',
      origin: [0, 10.1, 0],
      position: [4.9, 12.05, -4.8],
      color: SCENE_COLORS.cyan,
      secondaryColor: SCENE_COLORS.gold,
      count: quality === 'high' ? 250 : 170,
      power: 2.55,
      delay: 0.56,
    })
    emitSceneEvent({
      type: 'firework',
      origin: [0, 10.1, 0],
      position: [0, 12.15, -5.6],
      color: SCENE_COLORS.rose,
      secondaryColor: SCENE_COLORS.violet,
      count: quality === 'high' ? 290 : 190,
      power: 2.65,
      pattern: 'star',
      delay: 1.08,
    })
    emitSceneEvent({ type: 'sfx', name: 'star' })
  }, [lightPulse, quality])

  useFrame((_, delta) => {
    surgeRef.current = MathUtils.damp(surgeRef.current, 0, 1.25, delta)
  })

  return (
    <group>
      <TreeLights surgeRef={surgeRef} />
      <TreeTrunk />
      <TreeFoliage quality={quality} />
      <SnowDusting />
      <SpiralLights quality={quality} surgeRef={surgeRef} />
      <GlowingOrbs quality={quality} surgeRef={surgeRef} />
      <Baubles quality={quality} surgeRef={surgeRef} />
      <TreeTopper reducedMotion={reducedMotion} surgeRef={surgeRef} />
    </group>
  )
}

