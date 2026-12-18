export type CharacterKind = 'chiikawa' | 'hachiware' | 'usagi'

export type QualityLevel = 'high' | 'low'

export interface CharacterMeta {
  kind: CharacterKind
  name: string
  englishName: string
  color: string
  glow: string
  dialogues: string[]
}

export interface OrnamentSpec {
  id: string
  kind: CharacterKind
  y: number
  angle: number
  scale: number
  front: boolean
}

export type FeedKind = 'wish' | 'ornament' | 'system'

export interface FeedEntry {
  id: string
  kind: FeedKind
  text: string
  meta: string
}

export interface StoredStats {
  lit: number
  wishes: number
  recentWishes: string[]
}

export interface SceneSettings {
  musicEnabled: boolean
  musicVolume: number
  sfxVolume: number
  snowEnabled: boolean
}

export type CameraAction =
  | { type: 'reset' }
  | { type: 'orbit'; direction: -1 | 1 }
  | { type: 'tilt'; direction: -1 | 1 }
  | { type: 'zoom'; direction: -1 | 1 }

export type BurstPattern = 'sphere' | 'star' | 'ring'

export type SceneEvent =
  | {
      type: 'burst'
      position: [number, number, number]
      color: string
      secondaryColor?: string
      count?: number
      power?: number
      pattern?: BurstPattern
    }
  | {
      type: 'firework'
      position?: [number, number, number]
      origin?: [number, number, number]
      color?: string
      secondaryColor?: string
      count?: number
      power?: number
      pattern?: BurstPattern
      delay?: number
    }
  | {
      type: 'wish'
      message: string
    }
  | {
      type: 'lightTree'
    }
  | {
      type: 'openWish'
    }
  | {
      type: 'camera'
      action: CameraAction
    }
  | {
      type: 'sfx'
      name: 'chime' | 'pop' | 'star' | 'firework' | 'wish' | 'snow' | 'ui'
    }

