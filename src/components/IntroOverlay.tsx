import type { CountdownValue } from '../hooks/useCountdown'
import { IconArrowRight, IconMusic, IconSparkle, IconTree, IconVolume, IconWish } from './Icons'

interface IntroOverlayProps {
  leaving: boolean
  countdown: CountdownValue
  onEnter: () => void
}

export function IntroOverlay({ leaving, countdown, onEnter }: IntroOverlayProps) {
  return (
    <div
      className={`intro-overlay${leaving ? ' intro-overlay--leaving' : ''}`}
      role="dialog"
      aria-modal="true"
      aria-labelledby="intro-title"
    >
      <div className="intro-snow" aria-hidden="true" />
      <span className="intro-corner intro-corner--left">冬夜 · 星光 · 毛绒绒</span>
      <span className="intro-corner intro-corner--right">MERRY CHRISTMAS</span>

      <div className="intro-card">
        <div className="intro-emblem" aria-hidden="true">
          <IconTree />
        </div>
        <p className="intro-eyebrow">A CHIIKAWA-INSPIRED WINTER TALE</p>
        <h1 id="intro-title">
          Chiikawa
          <span>圣诞奇遇夜</span>
        </h1>
        <p className="intro-lead">
          雪落进星光里，三位毛绒小伙伴挂上了巨大的圣诞树。
          <br />
          拖动、旋转、点亮，再把一个愿望交给今晚的星空。
        </p>

        <div className="intro-features" aria-label="体验特色">
          <span>
            <IconSparkle />
            万颗星雪粒子
          </span>
          <span>
            <IconMusic />
            原创音乐盒
          </span>
          <span>
            <IconWish />
            可放飞的心愿
          </span>
        </div>

        <button className="enter-button" type="button" onClick={onEnter} autoFocus>
          <span className="enter-button__glow" aria-hidden="true" />
          <IconSparkle />
          <span>开启圣诞夜</span>
          <IconArrowRight />
        </button>

        <p className="intro-note">
          <IconVolume />
          点击后播放原创圣诞音乐 · 可随时静音与调节音量
        </p>
        <p className="intro-countdown">
          {countdown.isChristmas ? (
            <>圣诞快乐，愿望正在实现</>
          ) : (
            <>
              距离 {countdown.targetLabel} 还有 <strong>{countdown.days}</strong> 天
            </>
          )}
        </p>
      </div>
    </div>
  )
}

