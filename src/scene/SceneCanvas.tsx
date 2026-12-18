import { Suspense } from 'react'
import { Canvas } from '@react-three/fiber'
import { SRGBColorSpace } from 'three'
import type { QualityLevel } from '../types'
import { SceneContent } from './SceneContent'

interface SceneCanvasProps {
  quality: QualityLevel
  reducedMotion: boolean
  snowEnabled: boolean
  lightPulse: number
  visible: boolean
  onQualityDecline: () => void
  onOrnamentInteract: (name: string, line: string) => void
  onGiftInteract: (color: string) => void
}

export function SceneCanvas({
  quality,
  reducedMotion,
  snowEnabled,
  lightPulse,
  visible,
  onQualityDecline,
  onOrnamentInteract,
  onGiftInteract,
}: SceneCanvasProps) {
  return (
    <div className="scene-canvas" data-quality={quality} aria-label="3D 圣诞奇遇夜场景">
      <Canvas
        flat
        dpr={quality === 'high' ? [1, 1.75] : [1, 1.5]}
        frameloop={visible ? 'always' : 'never'}
        gl={{
          antialias: false,
          alpha: false,
          stencil: false,
          powerPreference: 'high-performance',
        }}
        camera={{
          fov: 40,
          near: 0.1,
          far: 190,
          position: [0, 6.55, 22.6],
        }}
        performance={{ min: 0.5 }}
        fallback={<div className="canvas-fallback">当前设备无法启动 WebGL 2，3D 场景暂时不可用。</div>}
        onCreated={({ gl }) => {
          gl.outputColorSpace = SRGBColorSpace
          gl.setClearColor('#040a19', 1)
        }}
      >
        <Suspense fallback={null}>
          <SceneContent
            quality={quality}
            reducedMotion={reducedMotion}
            snowEnabled={snowEnabled}
            lightPulse={lightPulse}
            onQualityDecline={onQualityDecline}
            onOrnamentInteract={onOrnamentInteract}
            onGiftInteract={onGiftInteract}
          />
        </Suspense>
      </Canvas>
    </div>
  )
}

