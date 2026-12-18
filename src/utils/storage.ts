import type { SceneSettings, StoredStats } from '../types'

const STATS_KEY = 'chiikawa-xmas-stats-v1'
const SETTINGS_KEY = 'chiikawa-xmas-settings-v1'

export const DEFAULT_STATS: StoredStats = {
  lit: 12864,
  wishes: 3268,
  recentWishes: [
    '愿今年的雪，把好运都吹向我。',
    '希望喜欢的人，也刚好在等我。',
    '家人平安，朋友常伴，圣诞快乐。',
  ],
}

export const DEFAULT_SETTINGS: SceneSettings = {
  musicEnabled: true,
  musicVolume: 0.72,
  sfxVolume: 0.62,
  snowEnabled: true,
}

function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key)
    if (!raw) return fallback
    return { ...fallback, ...(JSON.parse(raw) as Partial<T>) }
  } catch {
    return fallback
  }
}

function writeJson<T>(key: string, value: T) {
  try {
    window.localStorage.setItem(key, JSON.stringify(value))
  } catch {
    // Storage can be unavailable in private browsing; the experience still works in memory.
  }
}

export function loadStats(): StoredStats {
  const stored = readJson<StoredStats>(STATS_KEY, DEFAULT_STATS)
  return {
    lit: Number.isFinite(stored.lit) ? Math.max(0, Math.floor(stored.lit)) : DEFAULT_STATS.lit,
    wishes: Number.isFinite(stored.wishes)
      ? Math.max(0, Math.floor(stored.wishes))
      : DEFAULT_STATS.wishes,
    recentWishes: Array.isArray(stored.recentWishes)
      ? stored.recentWishes.filter((item): item is string => typeof item === 'string').slice(0, 12)
      : DEFAULT_STATS.recentWishes,
  }
}

export function saveStats(stats: StoredStats) {
  writeJson(STATS_KEY, stats)
}

export function loadSettings(): SceneSettings {
  const stored = readJson<SceneSettings>(SETTINGS_KEY, DEFAULT_SETTINGS)
  return {
    musicEnabled: typeof stored.musicEnabled === 'boolean' ? stored.musicEnabled : true,
    musicVolume: clampVolume(stored.musicVolume, DEFAULT_SETTINGS.musicVolume),
    sfxVolume: clampVolume(stored.sfxVolume, DEFAULT_SETTINGS.sfxVolume),
    snowEnabled: typeof stored.snowEnabled === 'boolean' ? stored.snowEnabled : true,
  }
}

export function saveSettings(settings: SceneSettings) {
  writeJson(SETTINGS_KEY, settings)
}

function clampVolume(value: unknown, fallback: number) {
  if (typeof value !== 'number' || !Number.isFinite(value)) return fallback
  return Math.min(1, Math.max(0, value))
}

