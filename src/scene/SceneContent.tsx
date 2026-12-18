import { useEffect, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { Bloom, EffectComposer, Noise, ToneMapping, Vignette } from '@react-three/postprocessing'
import { BlendFunction, ToneMappingMode } from 'postprocessing'
import type { QualityLevel } from '../types'
import { Atmosphere } from './Atmosphere'
import { CameraRig } from './CameraRig'
import { ChristmasTree } from './ChristmasTree'
import { GiftPile } from './GiftPile'
import { ParticleEffects } from './ParticleEffects'
import { PlushOrnaments } from './PlushOrnaments'

interface SceneContentProps {
  quality: QualityLevel
  reducedMotion: boolean
  snowEnabled: boolean
  lightPulse: number
  onQualityDecline: () => void
  onOrnamentInteract: (name: string, line: string) => void
  onGiftInteract: (color: string) => void
}

function PerformanceProbe({
  quality,
  onQualityDecline,
}: {
  quality: QualityLevel
  onQualityDecline: () => void
}) {
  const probeRef = useRef({
    lastFrame: 0,
    warmupStart: 0,
    measureStart: 0,
    frames: 0,
    measured: false,
  })

  useEffect(() => {
    const resetProbe = () => {
      const probe = probeRef.current
      probe.lastFrame = 0
      probe.warmupStart = 0
      probe.measureStart = 0
      probe.frames = 0
    }
    document.addEventListener('visibilitychange', resetProbe)
    return () => document.removeEventListener('visibilitychange', resetProbe)
  }, [])

  useFrame(() => {
    if (quality !== 'high' || probeRef.current.measured) return
    const probe = probeRef.current
    const now = performance.now()

    if (probe.lastFrame === 0) {
      probe.lastFrame = now
      probe.warmupStart = now
      return
    }

    if (now - probe.lastFrame > 3000) {
      probe.warmupStart = now
      probe.measureStart = 0
      probe.frames = 0
      probe.lastFrame = now
      return
    }

    probe.lastFrame = now
    if (probe.measureStart === 0) {
      if (now - probe.warmupStart < 2200) return
      probe.measureStart = now
      probe.frames = 0
      return
    }

    probe.frames += 1
    const elapsed = now - probe.measureStart
    if (elapsed < 3600) return

    const fps = probe.frames / (elapsed / 1000)
    probe.measured = true
    if (fps < 32) onQualityDecline()
  })

  return null
}

function PostProcessing({ quality, reducedMotion }: { quality: QualityLevel; reducedMotion: boolean }) {
  return (
    <EffectComposer multisampling={0} enableNormalPass={false}>
      <Bloom
        mipmapBlur
        intensity={quality === 'high' ? 0.8 : 0.64}
        luminanceThreshold={0.82}
        luminanceSmoothing={0.2}
        radius={0.68}
        levels={quality === 'high' ? 5 : 4}
      />
      <Vignette eskil={false} offset={0.18} darkness={0.62} />
      {quality === 'high' && !reducedMotion && (
        <Noise premultiply blendFunction={BlendFunction.SOFT_LIGHT} opacity={0.03} />
      )}
      <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
    </EffectComposer>
  )
}

export function SceneContent({
  quality,
  reducedMotion,
  snowEnabled,
  lightPulse,
  onQualityDecline,
  onOrnamentInteract,
  onGiftInteract,
}: SceneContentProps) {
  return (
    <>
      <color attach="background" args={['#040a19']} />
      <fogExp2 attach="fog" args={['#07142e', 0.0115]} />

      <ambientLight color="#8fb4ff" intensity={0.3} />
      <hemisphereLight args={['#8eb1ff', '#13203a', 0.58]} />
      <directionalLight color="#c9ddff" intensity={1.32} position={[-12, 18, 11]} />
      <directionalLight color="#ffbd7c" intensity={0.46} position={[8, 9, -11]} />

      <Atmosphere quality={quality} snowEnabled={snowEnabled} reducedMotion={reducedMotion} />
      <ChristmasTree quality={quality} reducedMotion={reducedMotion} lightPulse={lightPulse} />
      <GiftPile onGiftInteract={onGiftInteract} />
      <PlushOrnaments
        quality={quality}
        reducedMotion={reducedMotion}
        onOrnamentInteract={onOrnamentInteract}
      />
      <ParticleEffects quality={quality} />
      <CameraRig reducedMotion={reducedMotion} />
      <PerformanceProbe quality={quality} onQualityDecline={onQualityDecline} />
      <PostProcessing quality={quality} reducedMotion={reducedMotion} />
    </>
  )
}

