import type { SceneEvent } from '../types'

type Listener = (event: SceneEvent) => void

const listeners = new Set<Listener>()

export function emitSceneEvent(event: SceneEvent) {
  for (const listener of listeners) {
    listener(event)
  }
}

export function subscribeSceneEvents(listener: Listener) {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

