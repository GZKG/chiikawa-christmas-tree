import {
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
} from 'react'
import { ChristmasAudioEngine } from './audio/ChristmasAudioEngine'
import { IntroOverlay } from './components/IntroOverlay'
import { SceneErrorBoundary } from './components/SceneErrorBoundary'
import { WebGLFallback } from './components/WebGLFallback'
import { WishModal } from './components/WishModal'
import {
  IconArrowRight,
  IconMusic,
  IconReset,
  IconSnow,
  IconSparkle,
  IconTree,
  IconVolume,
  IconWish,
} from './components/Icons'
import { BLESSINGS, WISH_SUGGESTIONS } from './data/content'
import { useCountdown } from './hooks/useCountdown'
import {
  detectInitialQuality,
  detectWebGLSupport,
  useDocumentVisibility,
  usePrefersReducedMotion,
} from './hooks/useEnvironment'
import { emitSceneEvent, subscribeSceneEvents } from './scene/sceneBus'
import type { FeedEntry, FeedKind, QualityLevel, SceneSettings, StoredStats } from './types'
import { loadSettings, loadStats, saveSettings, saveStats } from './utils/storage'
import { pickRandom } from './utils/random'

const numberFormatter = new Intl.NumberFormat('zh-CN')

const SceneCanvas = lazy(() =>
  import('./scene/SceneCanvas').then((module) => ({ default: module.SceneCanvas })),
)

const GIFT_NAMES: Record<string, string> = {
  red: '莓果红',
  teal: '松石绿',
  violet: '星光紫',
  gold: '暖金色',
  pink: '蜜桃粉',
  navy: '午夜蓝',
}

function formatNumber(value: number) {
  return numberFormatter.format(value)
}

function initialFeed(stats: StoredStats): FeedEntry[] {
  return stats.recentWishes.slice(0, 4).map((text, index) => ({
    id: `initial-wish-${index}`,
    kind: 'wish',
    text,
    meta: index === 0 ? '刚刚 · 已飞向星空' : '来自星愿留言簿',
  }))
}

export default function App() {
  const [webglSupported] = useState(() => detectWebGLSupport())
  const [sceneFailed, setSceneFailed] = useState(false)
  const reducedMotion = usePrefersReducedMotion()
  const documentVisible = useDocumentVisibility()
  const countdown = useCountdown()

  const [quality, setQuality] = useState<QualityLevel>(() => detectInitialQuality())
  const [settings, setSettings] = useState<SceneSettings>(() => loadSettings())
  const [stats, setStats] = useState<StoredStats>(() => loadStats())
  const [feed, setFeed] = useState<FeedEntry[]>(() => initialFeed(loadStats()))
  const [blessingIndex, setBlessingIndex] = useState(() => Math.floor(Math.random() * BLESSINGS.length))

  const [entered, setEntered] = useState(false)
  const [introVisible, setIntroVisible] = useState(true)
  const [introLeaving, setIntroLeaving] = useState(false)
  const [lightPulse, setLightPulse] = useState(0)
  const [audioUnlocked, setAudioUnlocked] = useState(false)
  const [wishModalOpen, setWishModalOpen] = useState(false)
  const [wishInput, setWishInput] = useState('')
  const [soundPanelOpen, setSoundPanelOpen] = useState(false)
  const [toast, setToast] = useState<{ id: number; text: string } | null>(null)

  const audioRef = useRef<ChristmasAudioEngine | null>(null)
  const enteredRef = useRef(false)
  const feedIdRef = useRef(1)
  const toastTimerRef = useRef<number | null>(null)
  const introTimerRef = useRef<number | null>(null)
  const lastLightAtRef = useRef(0)
  const keyHandlerRef = useRef<(event: KeyboardEvent) => void>(() => undefined)

  enteredRef.current = entered

  const showToast = useCallback((text: string) => {
    if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current)
    setToast({ id: Date.now(), text })
    toastTimerRef.current = window.setTimeout(() => setToast(null), 3600)
  }, [])

  const addFeed = useCallback((kind: FeedKind, text: string, meta: string) => {
    const entry: FeedEntry = {
      id: `feed-${Date.now()}-${feedIdRef.current++}`,
      kind,
      text,
      meta,
    }
    setFeed((current) => [entry, ...current].slice(0, 10))
  }, [])

  useEffect(() => {
    const engine = new ChristmasAudioEngine({
      musicEnabled: settings.musicEnabled,
      musicVolume: settings.musicVolume,
      sfxVolume: settings.sfxVolume,
    })
    audioRef.current = engine
    return () => {
      engine.dispose()
      audioRef.current = null
    }
  }, [])

  useEffect(() => {
    const engine = audioRef.current
    if (engine) {
      engine.setMusicEnabled(settings.musicEnabled)
      engine.setMusicVolume(settings.musicVolume)
      engine.setSfxVolume(settings.sfxVolume)
    }
    saveSettings(settings)
  }, [settings])

  useEffect(() => {
    saveStats(stats)
  }, [stats])

  useEffect(
    () =>
      subscribeSceneEvents((event) => {
        if (event.type === 'sfx') {
          audioRef.current?.playSfx(event.name)
        } else if (event.type === 'openWish' && enteredRef.current) {
          setWishModalOpen(true)
          setSoundPanelOpen(false)
        }
      }),
    [],
  )

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current)
      if (introTimerRef.current !== null) window.clearTimeout(introTimerRef.current)
    }
  }, [])

  useEffect(() => {
    if (!soundPanelOpen) return
    const handlePointerDown = (event: PointerEvent) => {
      const target = event.target as Element | null
      if (target?.closest('.sound-panel') || target?.closest('.dock-volume-trigger')) return
      setSoundPanelOpen(false)
    }
    document.addEventListener('pointerdown', handlePointerDown)
    return () => document.removeEventListener('pointerdown', handlePointerDown)
  }, [soundPanelOpen])

  const handleEnter = () => {
    if (enteredRef.current) return
    enteredRef.current = true
    setEntered(true)
    setIntroLeaving(true)

    setLightPulse((value) => value + 1)
    setStats((current) => ({ ...current, lit: current.lit + 1 }))
    addFeed('system', '今晚的圣诞树被点亮啦，雪夜正式开始。', '点亮仪式 · 刚刚')
    setBlessingIndex((current) => (current + 3) % BLESSINGS.length)

    if (introTimerRef.current !== null) window.clearTimeout(introTimerRef.current)
    introTimerRef.current = window.setTimeout(
      () => setIntroVisible(false),
      reducedMotion ? 80 : 760,
    )

    const engine = audioRef.current
    if (!engine) {
      setAudioUnlocked(false)
      showToast('浏览器暂时没有允许播放声音，点击底部「音乐」可以再试一次')
      return
    }
    void engine.unlock().then((unlocked) => {
      setAudioUnlocked(unlocked)
      if (!unlocked) {
        showToast('浏览器暂时没有允许播放声音，点击底部「音乐」可以再试一次')
      }
    })
  }

  const handleLightTree = () => {
    const now = Date.now()
    if (now - lastLightAtRef.current < 850) return
    lastLightAtRef.current = now
    setLightPulse((value) => value + 1)
    setStats((current) => ({ ...current, lit: current.lit + 1 }))
    addFeed('system', '金色的光沿着枝桠奔跑，整棵树又亮了一层。', '点亮仪式 · 刚刚')
    showToast('圣诞树已点亮，快对着树顶的星星许个愿吧 ✨')
  }

  const handleToggleSnow = () => {
    const nextEnabled = !settings.snowEnabled
    setSettings((current) => ({ ...current, snowEnabled: nextEnabled }))
    audioRef.current?.playSfx('snow')
    showToast(nextEnabled ? '雪花重新飘落，圣诞夜更浪漫了' : '雪停了，让星光和极光更清晰一点')
  }

  const handleToggleMusic = async () => {
    const engine = audioRef.current
    if (!engine) return
    setSoundPanelOpen(false)
    if (!audioUnlocked) {
      const unlocked = await engine.unlock()
      setAudioUnlocked(unlocked)
      if (unlocked) {
        setSettings((current) => ({ ...current, musicEnabled: true }))
        engine.playSfx('ui')
        showToast('原创圣诞音乐已开启，雪夜有了旋律 🎵')
      } else {
        showToast('浏览器仍阻止了音频播放，请再点一次「音乐」')
      }
      return
    }
    setSettings((current) => ({ ...current, musicEnabled: !current.musicEnabled }))
    engine.playSfx('ui')
    showToast(settings.musicEnabled ? '音乐已静音，只剩风雪与铃铛声' : '原创圣诞音乐已恢复')
  }

  const handleOpenWish = () => {
    setWishModalOpen(true)
    setSoundPanelOpen(false)
    audioRef.current?.playSfx('ui')
  }

  const handleRandomBlessing = () => {
    setWishInput(pickRandom(WISH_SUGGESTIONS))
    audioRef.current?.playSfx('ui')
  }

  const handleSubmitWish = () => {
    const text = wishInput.trim().slice(0, 40)
    if (!text) {
      showToast('先写下一句愿望吧，星星正在等你的消息')
      return
    }
    setStats((current) => ({
      ...current,
      wishes: current.wishes + 1,
      recentWishes: [text, ...current.recentWishes].slice(0, 12),
    }))
    addFeed('wish', text, '刚刚 · 已飞向星空')
    setWishModalOpen(false)
    setWishInput('')
    emitSceneEvent({ type: 'wish', message: text })
    audioRef.current?.playSfx('wish')
    showToast(`愿望已飞向星空：「${text}」`)
  }

  const handleOrnamentInteract = useCallback(
    (name: string, line: string) => {
      addFeed('ornament', `${name}：${line}`, '毛绒挂件悄悄话')
    },
    [addFeed],
  )

  const handleGiftInteract = useCallback(
    (color: string) => {
      const name = GIFT_NAMES[color] ?? '神秘'
      addFeed('system', `你碰了碰${name}礼盒，里面传来一阵好听的铃铛声。`, '树下的礼盒')
      showToast(`叮！${name}礼盒里装着双倍好运，收下吧`)
    },
    [addFeed, showToast],
  )

  const handleResetView = () => {
    emitSceneEvent({ type: 'camera', action: { type: 'reset' } })
    audioRef.current?.playSfx('ui')
    setSoundPanelOpen(false)
    showToast('视角已回到最佳观赏位')
  }

  const handleNextBlessing = () => {
    setBlessingIndex((current) => (current + 1 + Math.floor(Math.random() * 3)) % BLESSINGS.length)
    audioRef.current?.playSfx('ui')
  }

  const handleQualityDecline = useCallback(() => {
    setQuality((current) => (current === 'high' ? 'low' : current))
  }, [])

  keyHandlerRef.current = (event: KeyboardEvent) => {
    const target = event.target as HTMLElement | null
    const isTyping =
      !!target &&
      (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)

    if (event.key === 'Escape') {
      if (wishModalOpen) {
        setWishModalOpen(false)
        return
      }
      if (soundPanelOpen) {
        setSoundPanelOpen(false)
      }
      return
    }

    if (!entered || isTyping || wishModalOpen) return
    if (event.metaKey || event.ctrlKey || event.altKey) return

    switch (event.key) {
      case 'ArrowLeft':
        event.preventDefault()
        emitSceneEvent({ type: 'camera', action: { type: 'orbit', direction: -1 } })
        break
      case 'ArrowRight':
        event.preventDefault()
        emitSceneEvent({ type: 'camera', action: { type: 'orbit', direction: 1 } })
        break
      case 'ArrowUp':
        event.preventDefault()
        emitSceneEvent({ type: 'camera', action: { type: 'tilt', direction: -1 } })
        break
      case 'ArrowDown':
        event.preventDefault()
        emitSceneEvent({ type: 'camera', action: { type: 'tilt', direction: 1 } })
        break
      case '+':
      case '=':
        event.preventDefault()
        emitSceneEvent({ type: 'camera', action: { type: 'zoom', direction: -1 } })
        break
      case '-':
      case '_':
        event.preventDefault()
        emitSceneEvent({ type: 'camera', action: { type: 'zoom', direction: 1 } })
        break
      case 'r':
      case 'R':
        handleResetView()
        break
      case 'l':
      case 'L':
        handleLightTree()
        break
      case 'w':
      case 'W':
        handleOpenWish()
        break
      case 's':
      case 'S':
        handleToggleSnow()
        break
      case 'm':
      case 'M':
        void handleToggleMusic()
        break
    }
  }

  useEffect(() => {
    const listener = (event: KeyboardEvent) => keyHandlerRef.current(event)
    window.addEventListener('keydown', listener)
    return () => window.removeEventListener('keydown', listener)
  }, [])

  const blessing = BLESSINGS[blessingIndex]
  const isMusicOn = audioUnlocked && settings.musicEnabled
  const musicPercent = Math.round(settings.musicVolume * 100)
  const sfxPercent = Math.round(settings.sfxVolume * 100)
  const musicSliderStyle = useMemo(
    () => ({ '--value': `${musicPercent}%` }) as CSSProperties,
    [musicPercent],
  )
  const sfxSliderStyle = useMemo(
    () => ({ '--value': `${sfxPercent}%` }) as CSSProperties,
    [sfxPercent],
  )
  const countdownUnits = [
    { label: '天', value: countdown.days },
    { label: '时', value: countdown.hours },
    { label: '分', value: countdown.minutes },
    { label: '秒', value: countdown.seconds },
  ]
  const musicLabel = isMusicOn ? '音乐中' : audioUnlocked ? '音乐关' : '开启音乐'

  if (!webglSupported || sceneFailed) {
    return (
      <div className="app-shell">
        <WebGLFallback countdown={countdown} blessing={blessing} />
      </div>
    )
  }

  return (
    <div className="app-shell">
      <SceneErrorBoundary
        fallback={<WebGLFallback countdown={countdown} blessing={blessing} />}
        onError={() => setSceneFailed(true)}
      >
        <Suspense fallback={<div className="scene-loading" aria-hidden="true" />}>
          <SceneCanvas
            quality={quality}
            reducedMotion={reducedMotion}
            snowEnabled={settings.snowEnabled}
            lightPulse={lightPulse}
            visible={documentVisible}
            onQualityDecline={handleQualityDecline}
            onOrnamentInteract={handleOrnamentInteract}
            onGiftInteract={handleGiftInteract}
          />
        </Suspense>
      </SceneErrorBoundary>

      {entered && (
        <div className="hud">
          <header className="hud-top">
            <div className="brand">
              <p className="brand__eyebrow">CHIIKAWA WINTER WONDERLAND</p>
              <h1>圣诞奇遇夜</h1>
              <p className="brand__sub">Merry Christmas &amp; A Wish Upon a Star</p>
            </div>

            <div className="top-right">
              <section className="countdown-card glass-panel" aria-label="圣诞倒计时">
                {countdown.isChristmas ? (
                  <div className="countdown-christmas">
                    <IconSparkle />
                    <div>
                      <strong>圣诞快乐</strong>
                      <span>愿望成真 · 星光满屋</span>
                    </div>
                  </div>
                ) : (
                  <>
                    <div className="countdown-label">
                      <span>NEXT CHRISTMAS</span>
                      <span>{countdown.targetLabel}</span>
                    </div>
                    <div className="countdown-grid">
                      {countdownUnits.map((unit) => (
                        <div className="countdown-unit" key={unit.label}>
                          <strong>{String(unit.value).padStart(2, '0')}</strong>
                          <span>{unit.label}</span>
                        </div>
                      ))}
                    </div>
                  </>
                )}
              </section>

              <div className="stats-row" aria-label="圣诞夜统计">
                <div className="stat-chip glass-panel">
                  <span>点亮</span>
                  <strong>{formatNumber(stats.lit)}</strong>
                </div>
                <div className="stat-chip glass-panel">
                  <span>愿望</span>
                  <strong>{formatNumber(stats.wishes)}</strong>
                </div>
              </div>
            </div>
          </header>

          <aside className="greeting-card glass-panel" aria-label="今夜祝福">
            <div className="greeting-card__badge">
              <IconSparkle />
              今夜祝福
            </div>
            <p className="greeting-card__text">{blessing}</p>
            <button className="text-button" type="button" onClick={handleNextBlessing}>
              换一句祝福
              <IconArrowRight />
            </button>
          </aside>

          <aside className="wish-feed glass-panel" aria-label="星愿留言簿">
            <div className="panel-heading">
              <span>星愿留言簿</span>
              <span>{formatNumber(stats.wishes)} 个愿望</span>
            </div>
            <ul>
              {feed.slice(0, 4).map((entry) => (
                <li className={`feed-item feed-item--${entry.kind}`} key={entry.id}>
                  <p className="feed-item__text">{entry.text}</p>
                  <p className="feed-item__meta">{entry.meta}</p>
                </li>
              ))}
            </ul>
          </aside>

          <div className="scene-hint" aria-hidden="true">
            <span>拖动旋转</span>
            <i />
            <span>滚轮 / 双指缩放</span>
            <i />
            <span>点击玩偶、礼盒与星星</span>
            <i />
            <span>方向键也可旋转</span>
          </div>

          <nav className="dock glass-panel" aria-label="圣诞夜控制">
            <button
              className="dock-button dock-button--primary"
              type="button"
              onClick={handleLightTree}
              aria-keyshortcuts="L"
              title="点亮圣诞树 (L)"
            >
              <IconTree />
              <span className="dock-label">
                <span className="label-full">点亮圣诞树</span>
                <span className="label-short">点亮</span>
              </span>
              <kbd>L</kbd>
            </button>

            <button
              className="dock-button"
              type="button"
              onClick={handleOpenWish}
              aria-keyshortcuts="W"
              title="写个愿望 (W)"
            >
              <IconWish />
              <span className="dock-label">
                <span className="label-full">许个愿望</span>
                <span className="label-short">许愿</span>
              </span>
              <kbd>W</kbd>
            </button>

            <button
              className={`dock-button${settings.snowEnabled ? ' dock-button--active' : ' dock-button--off'}`}
              type="button"
              onClick={handleToggleSnow}
              aria-pressed={settings.snowEnabled}
              aria-keyshortcuts="S"
              title="切换下雪 (S)"
            >
              <IconSnow />
              <span className="dock-label">
                <span className="label-full">{settings.snowEnabled ? '雪落中' : '已停雪'}</span>
                <span className="label-short">下雪</span>
              </span>
              <kbd>S</kbd>
            </button>

            <button
              className={`dock-button${isMusicOn ? ' dock-button--active' : ' dock-button--off'}`}
              type="button"
              onClick={() => void handleToggleMusic()}
              aria-pressed={isMusicOn}
              aria-keyshortcuts="M"
              title="开启或关闭音乐 (M)"
            >
              <IconMusic />
              <span className="dock-label">
                <span className="label-full">{musicLabel}</span>
                <span className="label-short">音乐</span>
                {isMusicOn && (
                  <span className="equalizer" aria-hidden="true">
                    <i />
                    <i />
                    <i />
                    <i />
                  </span>
                )}
              </span>
            </button>

            <button
              className={`dock-button dock-volume-trigger${soundPanelOpen ? ' dock-button--active' : ''}`}
              type="button"
              onClick={() => setSoundPanelOpen((open) => !open)}
              aria-expanded={soundPanelOpen}
              aria-controls="sound-panel"
              title="音量设置"
            >
              <IconVolume />
              <span className="dock-label">
                <span className="label-full">音量</span>
                <span className="label-short">音量</span>
              </span>
            </button>

            <button
              className="dock-button"
              type="button"
              onClick={handleResetView}
              aria-keyshortcuts="R"
              title="重置视角 (R)"
            >
              <IconReset />
              <span className="dock-label">
                <span className="label-full">重置视角</span>
                <span className="label-short">复位</span>
              </span>
              <kbd>R</kbd>
            </button>

            {soundPanelOpen && (
              <div className="sound-panel glass-panel" id="sound-panel" role="dialog" aria-label="声音设置">
                <div className="sound-panel__title">
                  <span>声音设置</span>
                  <span>Web Audio 实时合成</span>
                </div>
                <div className="volume-row">
                  <span>音乐音量</span>
                  <input
                    type="range"
                    min="0"
                    max="100"
                    step="1"
                    value={musicPercent}
                    style={musicSliderStyle}
                    aria-label="音乐音量"
                    onChange={(event) =>
                      setSettings((current) => ({
                        ...current,
                        musicVolume: Number(event.target.value) / 100,
                      }))
                    }
                    onPointerUp={() => audioRef.current?.playSfx('ui')}
                    onKeyUp={() => audioRef.current?.playSfx('ui')}
                  />
                  <output>{musicPercent}%</output>
                </div>
                <div className="volume-row">
                  <span>音效音量</span>
                  <input
                    type="range"
                    min="0"
                    max="100"
                    step="1"
                    value={sfxPercent}
                    style={sfxSliderStyle}
                    aria-label="音效音量"
                    onChange={(event) =>
                      setSettings((current) => ({
                        ...current,
                        sfxVolume: Number(event.target.value) / 100,
                      }))
                    }
                    onPointerUp={() => audioRef.current?.playSfx('chime')}
                    onKeyUp={() => audioRef.current?.playSfx('chime')}
                  />
                  <output>{sfxPercent}%</output>
                </div>
                <p className="sound-panel__note">页面切到后台时会自动暂停；铃铛、烟花与祝福音效独立混音。</p>
              </div>
            )}
          </nav>
        </div>
      )}

      {toast && (
        <div className="toast" role="status" aria-live="polite" key={toast.id}>
          {toast.text}
        </div>
      )}

      {wishModalOpen && (
        <WishModal
          value={wishInput}
          suggestions={WISH_SUGGESTIONS}
          onChange={setWishInput}
          onClose={() => setWishModalOpen(false)}
          onSubmit={handleSubmitWish}
          onRandom={handleRandomBlessing}
        />
      )}

      {introVisible && (
        <IntroOverlay leaving={introLeaving} countdown={countdown} onEnter={handleEnter} />
      )}
    </div>
  )
}

