import { useEffect, useRef } from 'react'
import { OrbitControls } from '@react-three/drei'
import { useFrame, useThree } from '@react-three/fiber'
import { MathUtils, Spherical, Vector3 } from 'three'
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib'
import type { CameraAction } from '../types'
import { subscribeSceneEvents } from './sceneBus'

interface CameraRigProps {
  reducedMotion: boolean
}

interface CameraAnimation {
  fromPosition: Vector3
  toPosition: Vector3
  fromTarget: Vector3
  toTarget: Vector3
  elapsed: number
  duration: number
}

const TARGET = new Vector3(0, 4.95, 0)
const MIN_DISTANCE = 8.5
const MAX_DISTANCE = 40
const MIN_POLAR = 0.42
const MAX_POLAR = 1.53

function getDefaultView(aspect: number) {
  const distance =
    aspect >= 1.25 ? 22.6 : aspect >= 0.85 ? 25.5 : Math.min(37, 22.6 * (0.92 / aspect))
  const elevation = aspect < 0.85 ? 0.12 : 0.07
  return {
    position: new Vector3(
      0,
      TARGET.y + distance * Math.sin(elevation),
      distance * Math.cos(elevation),
    ),
    target: TARGET.clone(),
  }
}

export function CameraRig({ reducedMotion }: CameraRigProps) {
  const controlsRef = useRef<OrbitControlsImpl>(null)
  const animationRef = useRef<CameraAnimation | null>(null)
  const interactingRef = useRef(false)
  const idleRef = useRef(true)
  const interactedEverRef = useRef(false)
  const initializedRef = useRef(false)
  const idleTimerRef = useRef<number | null>(null)
  const { camera, size } = useThree()
  const aspect = size.width / Math.max(1, size.height)

  const startAnimation = (
    toPosition: Vector3,
    toTarget: Vector3,
    duration: number,
    controls: OrbitControlsImpl,
  ) => {
    animationRef.current = {
      fromPosition: camera.position.clone(),
      toPosition,
      fromTarget: controls.target.clone(),
      toTarget,
      elapsed: 0,
      duration,
    }
    interactingRef.current = false
    idleRef.current = false
    controls.enabled = false
    if (idleTimerRef.current !== null) {
      window.clearTimeout(idleTimerRef.current)
      idleTimerRef.current = null
    }
  }

  const applyAction = (action: CameraAction, controls: OrbitControlsImpl) => {
    if (action.type === 'reset') {
      const view = getDefaultView(aspect)
      startAnimation(view.position, view.target, reducedMotion ? 0.01 : 0.75, controls)
      return
    }

    const offset = camera.position.clone().sub(controls.target)
    const spherical = new Spherical().setFromVector3(offset)

    if (action.type === 'orbit') {
      spherical.theta += action.direction * 0.26
    } else if (action.type === 'tilt') {
      spherical.phi = MathUtils.clamp(
        spherical.phi + action.direction * 0.13,
        MIN_POLAR + 0.02,
        MAX_POLAR - 0.02,
      )
    } else if (action.type === 'zoom') {
      spherical.radius = MathUtils.clamp(
        spherical.radius + action.direction * Math.max(1.8, spherical.radius * 0.13),
        MIN_DISTANCE,
        MAX_DISTANCE,
      )
    }

    spherical.makeSafe()
    const nextPosition = new Vector3().setFromSpherical(spherical).add(controls.target)
    startAnimation(nextPosition, controls.target.clone(), reducedMotion ? 0.01 : 0.38, controls)
  }

  useEffect(() => {
    const controls = controlsRef.current
    if (!controls) return
    const view = getDefaultView(aspect)
    controls.target.copy(view.target)
    camera.position.copy(view.position)
    camera.lookAt(view.target)
    controls.update()
    initializedRef.current = true
  }, [])

  useEffect(() => {
    const controls = controlsRef.current
    if (!controls || !initializedRef.current || interactedEverRef.current) return
    const view = getDefaultView(aspect)
    controls.target.copy(view.target)
    camera.position.copy(view.position)
    controls.update()
  }, [aspect, camera])

  useEffect(() => {
    const unsubscribe = subscribeSceneEvents((event) => {
      if (event.type !== 'camera') return
      const controls = controlsRef.current
      if (!controls) return
      interactedEverRef.current = true
      applyAction(event.action, controls)
    })
    return unsubscribe
  }, [aspect, camera, reducedMotion])

  useEffect(() => {
    return () => {
      if (idleTimerRef.current !== null) window.clearTimeout(idleTimerRef.current)
    }
  }, [])

  useFrame((_, delta) => {
    const controls = controlsRef.current
    if (!controls) return

    const animation = animationRef.current
    if (animation) {
      animation.elapsed += Math.min(delta, 0.05)
      const progress = Math.min(1, animation.elapsed / animation.duration)
      const eased = 1 - Math.pow(1 - progress, 3)
      camera.position.lerpVectors(animation.fromPosition, animation.toPosition, eased)
      controls.target.lerpVectors(animation.fromTarget, animation.toTarget, eased)
      controls.update()
      if (progress >= 1) {
        camera.position.copy(animation.toPosition)
        controls.target.copy(animation.toTarget)
        controls.update()
        animationRef.current = null
        controls.enabled = true
        idleTimerRef.current = window.setTimeout(() => {
          idleRef.current = true
        }, 3200)
      }
      return
    }

    controls.autoRotate = !reducedMotion && idleRef.current && !interactingRef.current
  })

  const handleStart = () => {
    interactingRef.current = true
    idleRef.current = false
    interactedEverRef.current = true
    if (idleTimerRef.current !== null) {
      window.clearTimeout(idleTimerRef.current)
      idleTimerRef.current = null
    }
  }

  const handleEnd = () => {
    interactingRef.current = false
    if (idleTimerRef.current !== null) window.clearTimeout(idleTimerRef.current)
    idleTimerRef.current = window.setTimeout(() => {
      idleRef.current = true
    }, 4200)
  }

  return (
    <OrbitControls
      ref={controlsRef}
      makeDefault
      enableDamping
      dampingFactor={0.065}
      enablePan={false}
      rotateSpeed={0.62}
      zoomSpeed={0.78}
      minDistance={MIN_DISTANCE}
      maxDistance={MAX_DISTANCE}
      minPolarAngle={MIN_POLAR}
      maxPolarAngle={MAX_POLAR}
      autoRotate={false}
      autoRotateSpeed={0.28}
      onStart={handleStart}
      onEnd={handleEnd}
    />
  )
}

