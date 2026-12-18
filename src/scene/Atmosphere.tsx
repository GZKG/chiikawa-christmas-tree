import { useEffect, useMemo, useRef } from 'react'
import { useFrame, useThree, type ThreeEvent } from '@react-three/fiber'
import {
  AdditiveBlending,
  BackSide,
  BufferAttribute,
  BufferGeometry,
  CircleGeometry,
  Color,
  ConeGeometry,
  CylinderGeometry,
  DoubleSide,
  MathUtils,
  MeshStandardMaterial,
  NormalBlending,
  PlaneGeometry,
  Points,
  PointsMaterial,
  ShaderMaterial,
  SphereGeometry,
  Vector3,
} from 'three'
import type { QualityLevel } from '../types'
import { SCENE_COLORS } from '../data/content'
import { createSeededRandom, randomRange } from '../utils/random'
import { emitSceneEvent } from './sceneBus'
import { createGlowTexture } from './textures'

interface AtmosphereProps {
  quality: QualityLevel
  snowEnabled: boolean
  reducedMotion: boolean
}

const SKY_VERTEX = `
  varying vec3 vDirection;
  void main() {
    vDirection = position;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`

const SKY_FRAGMENT = `
  uniform float uTime;
  varying vec3 vDirection;
  void main() {
    vec3 dir = normalize(vDirection);
    float h = clamp(dir.y * 0.5 + 0.5, 0.0, 1.0);
    vec3 zenith = vec3(0.005, 0.01, 0.038);
    vec3 middle = vec3(0.014, 0.035, 0.105);
    vec3 horizon = vec3(0.055, 0.095, 0.21);
    vec3 color = mix(horizon, middle, smoothstep(0.42, 0.63, h));
    color = mix(color, zenith, smoothstep(0.59, 0.96, h));
    float ribbon = 0.5 + 0.5 * sin(dir.x * 5.5 + dir.z * 7.0 + uTime * 0.018);
    color += vec3(0.045, 0.025, 0.09) * ribbon * smoothstep(0.42, 0.6, h) * 0.55;
    float horizonGlow = exp(-pow((h - 0.48) * 8.0, 2.0));
    color += vec3(0.055, 0.09, 0.16) * horizonGlow;
    gl_FragColor = vec4(color, 1.0);
  }
`

const STAR_VERTEX = `
  attribute float aSize;
  attribute float aPhase;
  attribute vec3 aColor;
  uniform float uTime;
  uniform float uPixelRatio;
  varying vec3 vColor;
  varying float vTwinkle;
  void main() {
    vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
    float twinkle = 0.62 + 0.38 * sin(uTime * (0.55 + aPhase * 1.5) + aPhase * 37.0);
    vTwinkle = twinkle;
    vColor = aColor;
    gl_PointSize = aSize * (0.72 + twinkle * 0.62) * uPixelRatio * (105.0 / max(12.0, -mvPosition.z));
    gl_Position = projectionMatrix * mvPosition;
  }
`

const STAR_FRAGMENT = `
  varying vec3 vColor;
  varying float vTwinkle;
  void main() {
    vec2 p = gl_PointCoord - 0.5;
    float distanceToCenter = length(p);
    float core = smoothstep(0.5, 0.02, distanceToCenter);
    float flareX = smoothstep(0.48, 0.0, abs(p.x)) * smoothstep(0.11, 0.0, abs(p.y));
    float flareY = smoothstep(0.48, 0.0, abs(p.y)) * smoothstep(0.11, 0.0, abs(p.x));
    float alpha = max(pow(core, 3.0), max(flareX, flareY) * 0.72) * vTwinkle;
    if (alpha < 0.012) discard;
    gl_FragColor = vec4(vColor * (1.15 + core * 0.85), alpha);
  }
`

const AURORA_VERTEX = `
  uniform float uTime;
  uniform float uPhase;
  varying vec2 vUv;
  varying float vWave;
  void main() {
    vUv = uv;
    vec3 p = position;
    float wave = sin(p.x * 0.18 + uTime * 0.16 + uPhase) * 3.0;
    wave += sin(p.x * 0.42 - uTime * 0.11 + uPhase * 2.1) * 0.9;
    p.z += wave;
    p.y += sin(p.x * 0.24 + uTime * 0.2 + uPhase) * 0.75;
    vWave = sin(p.x * 0.5 + uPhase);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
  }
`

const AURORA_FRAGMENT = `
  uniform float uTime;
  uniform float uPhase;
  uniform float uOpacity;
  uniform vec3 uColorA;
  uniform vec3 uColorB;
  varying vec2 vUv;
  varying float vWave;
  void main() {
    float curtain = 0.48 + 0.52 * sin(vUv.x * 52.0 + sin(vUv.x * 14.0 + uTime * 0.32 + uPhase) * 3.2 + vWave * 2.0);
    curtain = pow(max(curtain, 0.0), 2.2);
    float verticalFade = smoothstep(0.0, 0.18, vUv.y) * (1.0 - smoothstep(0.58, 1.0, vUv.y));
    vec3 color = mix(uColorA, uColorB, smoothstep(0.0, 1.0, vUv.y + 0.22 * sin(vUv.x * 9.0 + uTime * 0.22)));
    float alpha = verticalFade * (0.08 + curtain * 0.36) * uOpacity;
    gl_FragColor = vec4(color * (0.52 + curtain * 0.48), alpha);
  }
`

const SNOW_VERTEX = `
  attribute float aSpeed;
  attribute float aSize;
  attribute float aPhase;
  attribute float aDrift;
  uniform float uTime;
  uniform float uFallSpeed;
  uniform float uOpacity;
  uniform float uPixelRatio;
  varying float vAlpha;
  varying float vTint;
  void main() {
    vec3 p = position;
    float height = 25.0;
    float y = mod(p.y - uTime * aSpeed * uFallSpeed, height);
    p.y = y - 1.2;
    float sway = uTime * (0.28 + aDrift * 0.52);
    p.x += sin(sway + aPhase * 6.283) * (0.55 + aDrift * 1.45);
    p.z += cos(sway * 0.72 + aPhase * 5.0) * (0.35 + aDrift * 0.95);
    vec4 mvPosition = modelViewMatrix * vec4(p, 1.0);
    float dist = max(4.0, -mvPosition.z);
    gl_PointSize = clamp(aSize * uPixelRatio * (118.0 / dist), 0.8, 14.0 * uPixelRatio);
    vAlpha = uOpacity * (0.34 + 0.3 * sin(aPhase * 20.0 + uTime * 0.65));
    vTint = aPhase;
    gl_Position = projectionMatrix * mvPosition;
  }
`

const SNOW_FRAGMENT = `
  varying float vAlpha;
  varying float vTint;
  void main() {
    vec2 p = gl_PointCoord - 0.5;
    float distanceToCenter = length(p);
    float circle = smoothstep(0.5, 0.1, distanceToCenter);
    float flakeX = smoothstep(0.075, 0.0, abs(p.x)) * smoothstep(0.48, 0.04, abs(p.y));
    float flakeY = smoothstep(0.075, 0.0, abs(p.y)) * smoothstep(0.48, 0.04, abs(p.x));
    float alpha = (circle * 0.72 + max(flakeX, flakeY) * 0.35) * vAlpha;
    if (alpha < 0.015) discard;
    vec3 tint = mix(vec3(0.76, 0.89, 1.0), vec3(1.0, 0.97, 0.92), vTint);
    gl_FragColor = vec4(tint * 1.04, alpha);
  }
`

const MOTE_VERTEX = `
  attribute float aSize;
  attribute float aPhase;
  attribute float aSpeed;
  attribute vec3 aColor;
  uniform float uTime;
  uniform float uPixelRatio;
  uniform float uOpacity;
  varying vec3 vColor;
  varying float vAlpha;
  void main() {
    vec3 p = position;
    float drift = uTime * (0.24 + aSpeed * 0.22);
    p.x += sin(drift + aPhase * 8.0) * 0.72;
    p.z += cos(drift * 0.8 + aPhase * 6.0) * 0.72;
    p.y += sin(uTime * (0.38 + aSpeed * 0.28) + aPhase * 11.0) * 0.62;
    vec4 mvPosition = modelViewMatrix * vec4(p, 1.0);
    float dist = max(3.0, -mvPosition.z);
    float twinkle = 0.45 + 0.55 * sin(uTime * (1.2 + aSpeed) + aPhase * 23.0);
    vColor = aColor;
    vAlpha = uOpacity * (0.26 + twinkle * 0.52);
    gl_PointSize = clamp(aSize * (0.64 + twinkle * 0.5) * uPixelRatio * (72.0 / dist), 0.8, 16.0 * uPixelRatio);
    gl_Position = projectionMatrix * mvPosition;
  }
`

const MOTE_FRAGMENT = `
  varying vec3 vColor;
  varying float vAlpha;
  void main() {
    float d = length(gl_PointCoord - 0.5);
    float core = smoothstep(0.5, 0.02, d);
    float glow = pow(core, 3.0);
    if (glow * vAlpha < 0.008) discard;
    gl_FragColor = vec4(vColor * (0.86 + glow * 1.05), glow * vAlpha);
  }
`

const GROUND_VERTEX = `
  varying vec3 vWorld;
  void main() {
    vec3 p = position;
    float radial = length(p.xy);
    float dune = sin(p.x * 0.22 + 0.4) * 0.16 + cos(p.y * 0.17 - 0.3) * 0.14 + sin((p.x + p.y) * 0.11) * 0.1;
    p.z += dune * smoothstep(7.0, 23.0, radial);
    vec4 worldPosition = modelMatrix * vec4(p, 1.0);
    vWorld = worldPosition.xyz;
    gl_Position = projectionMatrix * viewMatrix * worldPosition;
  }
`

const GROUND_FRAGMENT = `
  uniform float uTime;
  varying vec3 vWorld;

  float hash21(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
  }

  float valueNoise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    float a = hash21(i);
    float b = hash21(i + vec2(1.0, 0.0));
    float c = hash21(i + vec2(0.0, 1.0));
    float d = hash21(i + vec2(1.0, 1.0));
    return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
  }

  float fbm(vec2 p) {
    float value = 0.0;
    float amplitude = 0.5;
    for (int i = 0; i < 4; i++) {
      value += amplitude * valueNoise(p);
      p = p * 2.03 + vec2(17.1, 9.2);
      amplitude *= 0.5;
    }
    return value;
  }

  void main() {
    vec2 xz = vWorld.xz;
    float radial = length(xz);
    float grain = fbm(xz * 0.13 + vec2(uTime * 0.01, 0.0));
    vec3 nearSnow = vec3(0.072, 0.12, 0.23);
    vec3 farSnow = vec3(0.016, 0.036, 0.09);
    vec3 color = mix(nearSnow, farSnow, smoothstep(11.0, 48.0, radial));
    color += grain * vec3(0.045, 0.07, 0.12);

    float treeGlow = exp(-radial * radial / 66.0);
    color += treeGlow * vec3(0.085, 0.1, 0.085);

    float angle = atan(xz.y, xz.x);
    float wave = 0.5 + 0.5 * sin(angle * 4.0 + uTime * 0.32);
    float lightPool = exp(-pow(radial - 7.2, 2.0) / 15.0);
    color += lightPool * wave * vec3(0.018, 0.055, 0.082);

    vec2 cellCoord = xz * 2.15;
    vec2 cell = floor(cellCoord);
    vec2 local = fract(cellCoord) - 0.5;
    float random = hash21(cell);
    float pointMask = smoothstep(0.105, 0.0, length(local));
    float twinkle = pow(max(0.0, sin(uTime * (1.4 + random * 2.2) + random * 31.0)), 12.0);
    float sparkle = step(0.8, random) * pointMask * (0.18 + twinkle * 1.65);
    color += sparkle * vec3(0.8, 0.92, 1.0);

    vec3 fogColor = vec3(0.019, 0.038, 0.098);
    color = mix(fogColor, color, 1.0 - smoothstep(40.0, 61.0, radial));
    gl_FragColor = vec4(color, 1.0);
  }
`

const SKY_CLICK_SKY = SCENE_COLORS.cyan
const SKY_CLICK_WARM = SCENE_COLORS.gold
const SKY_CLICK_ROSE = SCENE_COLORS.rose

function SkyDome({ reducedMotion }: { reducedMotion: boolean }) {
  const geometry = useMemo(() => new SphereGeometry(95, 40, 24), [])
  const material = useMemo(
    () =>
      new ShaderMaterial({
        vertexShader: SKY_VERTEX,
        fragmentShader: SKY_FRAGMENT,
        uniforms: { uTime: { value: 0 } },
        side: BackSide,
        depthWrite: false,
        fog: false,
      }),
    [],
  )

  useEffect(
    () => () => {
      geometry.dispose()
      material.dispose()
    },
    [geometry, material],
  )

  useFrame((_, delta) => {
    material.uniforms.uTime.value += delta * (reducedMotion ? 0.2 : 1)
  })

  const handleClick = (event: ThreeEvent<MouseEvent>) => {
    if (event.delta > 6) return
    event.stopPropagation()
    const target = event.ray.at(34, new Vector3())
    target.x = MathUtils.clamp(target.x, -20, 20)
    target.y = MathUtils.clamp(target.y, 12, 25)
    target.z = MathUtils.clamp(target.z, -20, 10)
    emitSceneEvent({
      type: 'firework',
      position: [target.x, target.y, target.z],
      color: SKY_CLICK_SKY,
      secondaryColor: Math.random() > 0.5 ? SKY_CLICK_WARM : SKY_CLICK_ROSE,
      count: 220,
    })
    emitSceneEvent({ type: 'sfx', name: 'firework' })
  }

  return (
    <mesh
      geometry={geometry}
      material={material}
      renderOrder={-100}
      frustumCulled={false}
      onClick={handleClick}
    />
  )
}

function Stars({ quality, reducedMotion }: { quality: QualityLevel; reducedMotion: boolean }) {
  const count = quality === 'high' ? 3200 : 1600
  const data = useMemo(() => {
    const random = createSeededRandom(78123)
    const positions = new Float32Array(count * 3)
    const colors = new Float32Array(count * 3)
    const sizes = new Float32Array(count)
    const phases = new Float32Array(count)
    const palette = [
      new Color('#ffffff'),
      new Color('#bcd9ff'),
      new Color('#ffe8b8'),
      new Color('#ffc8dc'),
      new Color('#a8f4ff'),
    ]
    for (let index = 0; index < count; index += 1) {
      const theta = random() * Math.PI * 2
      const phi = 0.08 + Math.pow(random(), 0.72) * (Math.PI * 0.52 - 0.08)
      const radius = randomRange(random, 56, 78)
      positions[index * 3] = Math.sin(phi) * Math.cos(theta) * radius
      positions[index * 3 + 1] = Math.cos(phi) * radius + 3
      positions[index * 3 + 2] = Math.sin(phi) * Math.sin(theta) * radius
      const color = palette[Math.floor(random() * palette.length)]
      colors[index * 3] = color.r
      colors[index * 3 + 1] = color.g
      colors[index * 3 + 2] = color.b
      const bright = random() > 0.955 ? randomRange(random, 1.7, 2.7) : randomRange(random, 0.55, 1.35)
      sizes[index] = bright
      phases[index] = random()
    }
    return { positions, colors, sizes, phases }
  }, [count])

  const uniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 1.75) },
    }),
    [],
  )
  const materialRef = useRef<ShaderMaterial>(null)

  useFrame((state, delta) => {
    const material = materialRef.current
    if (!material) return
    material.uniforms.uTime.value += delta * (reducedMotion ? 0.25 : 1)
    material.uniforms.uPixelRatio.value = Math.min(state.viewport.dpr, 1.75)
  })

  return (
    <points renderOrder={-20} frustumCulled={false}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[data.positions, 3]} />
        <bufferAttribute attach="attributes-aColor" args={[data.colors, 3]} />
        <bufferAttribute attach="attributes-aSize" args={[data.sizes, 1]} />
        <bufferAttribute attach="attributes-aPhase" args={[data.phases, 1]} />
      </bufferGeometry>
      <shaderMaterial
        ref={materialRef}
        vertexShader={STAR_VERTEX}
        fragmentShader={STAR_FRAGMENT}
        uniforms={uniforms}
        transparent
        depthWrite={false}
        blending={AdditiveBlending}
        toneMapped={false}
      />
    </points>
  )
}

interface AuroraRibbonProps {
  position: [number, number, number]
  rotation: [number, number, number]
  scale: [number, number, number]
  phase: number
  colorA: string
  colorB: string
  opacity: number
  reducedMotion: boolean
}

function AuroraRibbon({
  position,
  rotation,
  scale,
  phase,
  colorA,
  colorB,
  opacity,
  reducedMotion,
}: AuroraRibbonProps) {
  const geometry = useMemo(() => new PlaneGeometry(38, 11, 64, 12), [])
  const uniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uPhase: { value: phase },
      uOpacity: { value: opacity },
      uColorA: { value: new Color(colorA) },
      uColorB: { value: new Color(colorB) },
    }),
    [colorA, colorB, opacity, phase],
  )
  const material = useMemo(
    () =>
      new ShaderMaterial({
        vertexShader: AURORA_VERTEX,
        fragmentShader: AURORA_FRAGMENT,
        uniforms,
        transparent: true,
        depthWrite: false,
        side: DoubleSide,
        blending: AdditiveBlending,
        fog: false,
      }),
    [uniforms],
  )

  useEffect(
    () => () => {
      geometry.dispose()
      material.dispose()
    },
    [geometry, material],
  )

  useFrame((_, delta) => {
    uniforms.uTime.value += delta * (reducedMotion ? 0.25 : 1)
  })

  return <mesh geometry={geometry} material={material} position={position} rotation={rotation} scale={scale} />
}

function Aurora({ reducedMotion }: { reducedMotion: boolean }) {
  return (
    <group>
      <AuroraRibbon
        position={[-8, 16.6, -29]}
        rotation={[0.02, 0.18, -0.08]}
        scale={[1.05, 1, 1]}
        phase={0.4}
        colorA="#49ffc5"
        colorB="#57b8ff"
        opacity={0.52}
        reducedMotion={reducedMotion}
      />
      <AuroraRibbon
        position={[8, 18.2, -32]}
        rotation={[-0.04, -0.22, 0.1]}
        scale={[1.1, 1.1, 1]}
        phase={2.3}
        colorA="#8c72ff"
        colorB="#50e6e0"
        opacity={0.4}
        reducedMotion={reducedMotion}
      />
      <AuroraRibbon
        position={[0, 20.6, -37]}
        rotation={[0.03, 0.04, 0.02]}
        scale={[1.2, 1.2, 1]}
        phase={4.1}
        colorA="#ff75c5"
        colorB="#776cff"
        opacity={0.27}
        reducedMotion={reducedMotion}
      />
    </group>
  )
}

function Moon() {
  const { size } = useThree()
  const aspect = size.width / Math.max(1, size.height)
  const position: [number, number, number] =
    aspect >= 1.25 ? [6.5, 19, -37] : [-15.5, 18.2, -37]
  const glowTexture = useMemo(() => createGlowTexture(), [])
  const geometry = useMemo(() => new SphereGeometry(2.55, 36, 24), [])
  const material = useMemo(
    () =>
      new ShaderMaterial({
        vertexShader: `
          varying vec3 vNormal;
          varying vec3 vViewPosition;
          void main() {
            vNormal = normalize(normalMatrix * normal);
            vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
            vViewPosition = -mvPosition.xyz;
            gl_Position = projectionMatrix * mvPosition;
          }
        `,
        fragmentShader: `
          varying vec3 vNormal;
          varying vec3 vViewPosition;
          void main() {
            vec3 viewDir = normalize(vViewPosition);
            float rim = pow(1.0 - max(dot(normalize(vNormal), viewDir), 0.0), 2.2);
            float facets = 0.5 + 0.5 * sin(vNormal.x * 9.0 + vNormal.y * 13.0);
            vec3 base = vec3(0.96, 0.92, 0.8);
            vec3 color = base + rim * vec3(0.2, 0.32, 0.55) + facets * vec3(0.035, 0.03, 0.02);
            gl_FragColor = vec4(color * 1.02, 1.0);
          }
        `,
        fog: false,
      }),
    [],
  )

  useEffect(
    () => () => {
      geometry.dispose()
      material.dispose()
      glowTexture.dispose()
    },
    [geometry, glowTexture, material],
  )

  return (
    <group position={position}>
      <mesh geometry={geometry} material={material} />
      <sprite scale={[14, 14, 1]} renderOrder={-15}>
        <spriteMaterial
          map={glowTexture}
          color="#a9c8ff"
          transparent
          opacity={0.32}
          blending={AdditiveBlending}
          depthWrite={false}
          toneMapped={false}
          fog={false}
        />
      </sprite>
      <sprite scale={[7, 7, 1]} renderOrder={-14}>
        <spriteMaterial
          map={glowTexture}
          color="#fff2ce"
          transparent
          opacity={0.42}
          blending={AdditiveBlending}
          depthWrite={false}
          toneMapped={false}
          fog={false}
        />
      </sprite>
    </group>
  )
}

function Snowfall({
  quality,
  snowEnabled,
  reducedMotion,
}: {
  quality: QualityLevel
  snowEnabled: boolean
  reducedMotion: boolean
}) {
  const count = quality === 'high' ? 5600 : 2600
  const data = useMemo(() => {
    const random = createSeededRandom(4129)
    const positions = new Float32Array(count * 3)
    const speeds = new Float32Array(count)
    const sizes = new Float32Array(count)
    const phases = new Float32Array(count)
    const drifts = new Float32Array(count)
    for (let index = 0; index < count; index += 1) {
      positions[index * 3] = randomRange(random, -30, 30)
      positions[index * 3 + 1] = randomRange(random, 0, 25)
      positions[index * 3 + 2] = randomRange(random, -28, 22)
      speeds[index] = randomRange(random, 0.55, 1.45)
      sizes[index] = random() > 0.93 ? randomRange(random, 2.1, 3.3) : randomRange(random, 0.85, 1.85)
      phases[index] = random()
      drifts[index] = random()
    }
    return { positions, speeds, sizes, phases, drifts }
  }, [count])

  const uniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uFallSpeed: { value: reducedMotion ? 0.24 : 1 },
      uOpacity: { value: snowEnabled ? 1 : 0 },
      uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 1.75) },
    }),
    [],
  )
  const materialRef = useRef<ShaderMaterial>(null)

  useFrame((state, delta) => {
    const material = materialRef.current
    if (!material) return
    const liveUniforms = material.uniforms
    liveUniforms.uTime.value += delta
    const targetOpacity = snowEnabled ? (reducedMotion ? 0.62 : 0.86) : 0
    liveUniforms.uOpacity.value = MathUtils.damp(
      liveUniforms.uOpacity.value,
      targetOpacity,
      2.4,
      delta,
    )
    liveUniforms.uFallSpeed.value = MathUtils.damp(
      liveUniforms.uFallSpeed.value,
      reducedMotion ? 0.24 : 1,
      2,
      delta,
    )
    liveUniforms.uPixelRatio.value = Math.min(state.viewport.dpr, 1.75)
  })

  return (
    <points renderOrder={8} frustumCulled={false}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[data.positions, 3]} />
        <bufferAttribute attach="attributes-aSpeed" args={[data.speeds, 1]} />
        <bufferAttribute attach="attributes-aSize" args={[data.sizes, 1]} />
        <bufferAttribute attach="attributes-aPhase" args={[data.phases, 1]} />
        <bufferAttribute attach="attributes-aDrift" args={[data.drifts, 1]} />
      </bufferGeometry>
      <shaderMaterial
        ref={materialRef}
        vertexShader={SNOW_VERTEX}
        fragmentShader={SNOW_FRAGMENT}
        uniforms={uniforms}
        transparent
        depthWrite={false}
        blending={NormalBlending}
        toneMapped={false}
      />
    </points>
  )
}

function FloatingMotes({
  quality,
  reducedMotion,
}: {
  quality: QualityLevel
  reducedMotion: boolean
}) {
  const count = quality === 'high' ? 820 : 380
  const data = useMemo(() => {
    const random = createSeededRandom(9921)
    const positions = new Float32Array(count * 3)
    const colors = new Float32Array(count * 3)
    const sizes = new Float32Array(count)
    const phases = new Float32Array(count)
    const speeds = new Float32Array(count)
    const palette = [
      new Color(SCENE_COLORS.gold),
      new Color(SCENE_COLORS.cyan),
      new Color(SCENE_COLORS.rose),
      new Color(SCENE_COLORS.mint),
      new Color('#ffffff'),
    ]
    for (let index = 0; index < count; index += 1) {
      const angle = random() * Math.PI * 2
      const radius = randomRange(random, 1.2, 8.8)
      positions[index * 3] = Math.cos(angle) * radius
      positions[index * 3 + 1] = randomRange(random, 0.5, 14.2)
      positions[index * 3 + 2] = Math.sin(angle) * radius
      const color = palette[Math.floor(random() * palette.length)]
      colors[index * 3] = color.r
      colors[index * 3 + 1] = color.g
      colors[index * 3 + 2] = color.b
      sizes[index] = random() > 0.93 ? randomRange(random, 2.3, 3.5) : randomRange(random, 0.95, 2.05)
      phases[index] = random()
      speeds[index] = randomRange(random, 0.4, 1.35)
    }
    return { positions, colors, sizes, phases, speeds }
  }, [count])

  const uniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 1.75) },
      uOpacity: { value: 1 },
    }),
    [],
  )
  const materialRef = useRef<ShaderMaterial>(null)

  useFrame((state, delta) => {
    const material = materialRef.current
    if (!material) return
    const liveUniforms = material.uniforms
    liveUniforms.uTime.value += delta * (reducedMotion ? 0.3 : 1)
    liveUniforms.uOpacity.value = MathUtils.damp(
      liveUniforms.uOpacity.value,
      reducedMotion ? 0.62 : 0.88,
      2,
      delta,
    )
    liveUniforms.uPixelRatio.value = Math.min(state.viewport.dpr, 1.75)
  })

  return (
    <points renderOrder={6} frustumCulled={false}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[data.positions, 3]} />
        <bufferAttribute attach="attributes-aColor" args={[data.colors, 3]} />
        <bufferAttribute attach="attributes-aSize" args={[data.sizes, 1]} />
        <bufferAttribute attach="attributes-aPhase" args={[data.phases, 1]} />
        <bufferAttribute attach="attributes-aSpeed" args={[data.speeds, 1]} />
      </bufferGeometry>
      <shaderMaterial
        ref={materialRef}
        vertexShader={MOTE_VERTEX}
        fragmentShader={MOTE_FRAGMENT}
        uniforms={uniforms}
        transparent
        depthWrite={false}
        blending={AdditiveBlending}
        toneMapped={false}
      />
    </points>
  )
}

function Ground({ reducedMotion }: { reducedMotion: boolean }) {
  const geometry = useMemo(() => new CircleGeometry(62, 96), [])
  const uniforms = useMemo(() => ({ uTime: { value: 0 } }), [])
  const material = useMemo(
    () =>
      new ShaderMaterial({
        vertexShader: GROUND_VERTEX,
        fragmentShader: GROUND_FRAGMENT,
        uniforms,
        fog: false,
      }),
    [uniforms],
  )

  useEffect(
    () => () => {
      geometry.dispose()
      material.dispose()
    },
    [geometry, material],
  )

  useFrame((_, delta) => {
    uniforms.uTime.value += delta * (reducedMotion ? 0.25 : 1)
  })

  const handleClick = (event: ThreeEvent<MouseEvent>) => {
    if (event.delta > 6) return
    event.stopPropagation()
    const point = event.point
    const radial = Math.hypot(point.x, point.z)
    const scale = radial > 17 ? 17 / radial : 1
    emitSceneEvent({
      type: 'burst',
      position: [point.x * scale, 0.22, point.z * scale],
      color: SCENE_COLORS.snow,
      secondaryColor: Math.random() > 0.45 ? SCENE_COLORS.cyan : SCENE_COLORS.gold,
      count: 72,
      power: 1.35,
      pattern: 'ring',
    })
    emitSceneEvent({ type: 'sfx', name: 'snow' })
  }

  return (
    <mesh
      geometry={geometry}
      material={material}
      rotation={[-Math.PI / 2, 0, 0]}
      position={[0, 0, 0]}
      receiveShadow
      onClick={handleClick}
    />
  )
}

function DistantPeaks() {
  const peaks = useMemo(
    () => [
      { x: -40, z: -64, radius: 16, height: 16 },
      { x: -22, z: -57, radius: 13, height: 12.5 },
      { x: -5, z: -65, radius: 17, height: 14.5 },
      { x: 14, z: -60, radius: 14, height: 13 },
      { x: 34, z: -66, radius: 18, height: 17 },
      { x: 50, z: -58, radius: 13, height: 12 },
    ],
    [],
  )
  const resources = useMemo(() => {
    const cone = new ConeGeometry(1, 1, 7, 3)
    return {
      cone,
      rock: new MeshStandardMaterial({
        color: '#17325d',
        roughness: 0.96,
        metalness: 0.02,
        flatShading: true,
      }),
      snow: new MeshStandardMaterial({
        color: '#86afdf',
        roughness: 0.88,
        metalness: 0,
        flatShading: true,
      }),
    }
  }, [])

  useEffect(
    () => () => {
      resources.cone.dispose()
      resources.rock.dispose()
      resources.snow.dispose()
    },
    [resources],
  )

  return (
    <group>
      {peaks.map((peak, index) => {
        const capHeight = peak.height * 0.34
        return (
          <group key={index} position={[peak.x, 0, peak.z]}>
            <mesh
              geometry={resources.cone}
              material={resources.rock}
              position={[0, peak.height / 2 - 0.6, 0]}
              scale={[peak.radius, peak.height, peak.radius]}
            />
            <mesh
              geometry={resources.cone}
              material={resources.snow}
              position={[0, peak.height - capHeight / 2 - 0.55, 0.1]}
              scale={[peak.radius * 0.36, capHeight, peak.radius * 0.36]}
            />
          </group>
        )
      })}
    </group>
  )
}

interface PineSpec {
  x: number
  z: number
  scale: number
}

const PINES: PineSpec[] = [
  { x: -9.8, z: -5.5, scale: 1.02 },
  { x: 10.2, z: -7.2, scale: 1.18 },
  { x: -13.4, z: -11.5, scale: 1.45 },
  { x: 14.1, z: -12.8, scale: 1.62 },
  { x: -7.7, z: -13.5, scale: 0.86 },
  { x: 7.8, z: -15.2, scale: 0.94 },
]

function BackgroundPines({ quality }: { quality: QualityLevel }) {
  const resources = useMemo(
    () => ({
      cone: new ConeGeometry(1, 1, 12, 2),
      trunk: new CylinderGeometry(1, 1, 1, 8),
      foliage: new MeshStandardMaterial({
        color: '#104441',
        roughness: 0.88,
        metalness: 0.02,
        emissive: '#051b19',
        emissiveIntensity: 0.3,
      }),
      snow: new MeshStandardMaterial({ color: '#9fc4eb', roughness: 0.92, metalness: 0 }),
      trunkMaterial: new MeshStandardMaterial({ color: '#34271f', roughness: 0.95 }),
    }),
    [],
  )

  useEffect(
    () => () => {
      resources.cone.dispose()
      resources.trunk.dispose()
      resources.foliage.dispose()
      resources.snow.dispose()
      resources.trunkMaterial.dispose()
    },
    [resources],
  )

  const visiblePines = quality === 'high' ? PINES : PINES.slice(0, 4)
  const tiers = [
    { y: 1.7, height: 3.2, radius: 1.75 },
    { y: 3.55, height: 2.8, radius: 1.35 },
    { y: 5.2, height: 2.5, radius: 0.95 },
  ]

  return (
    <group>
      {visiblePines.map((pine, pineIndex) => (
        <group key={pineIndex} position={[pine.x, 0, pine.z]} scale={pine.scale}>
          <mesh
            geometry={resources.trunk}
            material={resources.trunkMaterial}
            position={[0, 0.55, 0]}
            scale={[0.22, 1.1, 0.22]}
          />
          {tiers.map((tier, tierIndex) => {
            const capHeight = tier.height * 0.36
            const capRadius = tier.radius * 0.4
            const topY = tier.y + tier.height / 2
            return (
              <group key={tierIndex}>
                <mesh
                  geometry={resources.cone}
                  material={resources.foliage}
                  position={[0, tier.y, 0]}
                  scale={[tier.radius, tier.height, tier.radius]}
                />
                <mesh
                  geometry={resources.cone}
                  material={resources.snow}
                  position={[0, topY - capHeight / 2 + 0.02, 0.02]}
                  scale={[capRadius, capHeight, capRadius]}
                />
              </group>
            )
          })}
        </group>
      ))}
    </group>
  )
}

function ShootingStar({
  initialDelay,
  reducedMotion,
}: {
  initialDelay: number
  reducedMotion: boolean
}) {
  const trailLength = 18
  const pointsRef = useRef<Points>(null)
  const stateRef = useRef({
    active: false,
    elapsed: 0,
    duration: 1.45,
    delay: initialDelay,
    start: new Vector3(),
    end: new Vector3(),
  })
  const geometry = useMemo(() => {
    const buffer = new Float32Array(trailLength * 3)
    const colors = new Float32Array(trailLength * 3)
    for (let index = 0; index < trailLength; index += 1) {
      const fade = Math.pow(1 - index / trailLength, 2.2)
      colors[index * 3] = fade
      colors[index * 3 + 1] = fade * 0.92
      colors[index * 3 + 2] = fade * 0.75
      buffer[index * 3 + 1] = -999
    }
    const result = new BufferGeometry()
    result.setAttribute('position', new BufferAttribute(buffer, 3))
    result.setAttribute('color', new BufferAttribute(colors, 3))
    return result
  }, [])
  const material = useMemo(
    () =>
      new PointsMaterial({
        size: 0.46,
        sizeAttenuation: true,
        vertexColors: true,
        transparent: true,
        opacity: 0.95,
        depthWrite: false,
        blending: AdditiveBlending,
        toneMapped: false,
      }),
    [],
  )

  useEffect(
    () => () => {
      geometry.dispose()
      material.dispose()
    },
    [geometry, material],
  )

  useFrame((_, delta) => {
    const points = pointsRef.current
    if (!points || reducedMotion) {
      if (points) points.visible = false
      return
    }
    const state = stateRef.current
    const positionAttribute = geometry.getAttribute('position') as BufferAttribute
    const positions = positionAttribute.array as Float32Array

    if (!state.active) {
      state.delay -= delta
      if (state.delay <= 0) {
        state.active = true
        state.elapsed = 0
        state.duration = randomRange(Math.random, 1.2, 1.75)
        const startX = randomRange(Math.random, -24, 13)
        const startY = randomRange(Math.random, 18, 26)
        const startZ = randomRange(Math.random, -24, -8)
        state.start.set(startX, startY, startZ)
        state.end.set(startX - randomRange(Math.random, 9, 14), startY - randomRange(Math.random, 4, 7), startZ + 3)
        points.visible = true
      } else {
        points.visible = false
        return
      }
    }

    state.elapsed += delta
    const progress = Math.min(1, state.elapsed / state.duration)
    const head = state.start.clone().lerp(state.end, progress)
    const direction = state.end.clone().sub(state.start).normalize()
    for (let index = 0; index < trailLength; index += 1) {
      const taper = (1 - progress * 0.35) * (1 - index / trailLength)
      const point = head.clone().addScaledVector(direction, -index * 0.36 * taper)
      positions[index * 3] = point.x
      positions[index * 3 + 1] = point.y
      positions[index * 3 + 2] = point.z
    }
    positionAttribute.needsUpdate = true

    if (progress >= 1) {
      state.active = false
      state.delay = randomRange(Math.random, 5.5, 11)
      points.visible = false
    }
  })

  return <points ref={pointsRef} geometry={geometry} material={material} visible={false} renderOrder={-8} />
}

export function Atmosphere({ quality, snowEnabled, reducedMotion }: AtmosphereProps) {
  return (
    <>
      <SkyDome reducedMotion={reducedMotion} />
      <Stars quality={quality} reducedMotion={reducedMotion} />
      <Aurora reducedMotion={reducedMotion} />
      <Moon />
      <DistantPeaks />
      <BackgroundPines quality={quality} />
      <Ground reducedMotion={reducedMotion} />
      <Snowfall quality={quality} snowEnabled={snowEnabled} reducedMotion={reducedMotion} />
      <FloatingMotes quality={quality} reducedMotion={reducedMotion} />
      <ShootingStar initialDelay={3.2} reducedMotion={reducedMotion} />
      <ShootingStar initialDelay={8.7} reducedMotion={reducedMotion} />
    </>
  )
}

