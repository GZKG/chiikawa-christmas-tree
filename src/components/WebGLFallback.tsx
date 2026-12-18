import type { CountdownValue } from '../hooks/useCountdown'
import { IconReset, IconSparkle } from './Icons'

interface WebGLFallbackProps {
  countdown: CountdownValue
  blessing: string
}

export function WebGLFallback({ countdown, blessing }: WebGLFallbackProps) {
  return (
    <main className="fallback-scene">
      <div className="fallback-snow" aria-hidden="true" />
      <section className="fallback-card glass-panel">
        <div className="fallback-illustration-wrap" aria-hidden="true">
          <svg className="fallback-illustration" viewBox="0 0 240 270">
            <defs>
              <radialGradient id="fallback-halo" cx="50%" cy="42%" r="52%">
                <stop offset="0" stopColor="#ffe39a" stopOpacity="0.34" />
                <stop offset="0.45" stopColor="#7bdfff" stopOpacity="0.13" />
                <stop offset="1" stopColor="#06122d" stopOpacity="0" />
              </radialGradient>
              <linearGradient id="fallback-tree" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0" stopColor="#63e4bd" />
                <stop offset="0.55" stopColor="#13816c" />
                <stop offset="1" stopColor="#073d3a" />
              </linearGradient>
            </defs>
            <circle cx="120" cy="130" r="112" fill="url(#fallback-halo)" />
            <path
              d="M120 18l7.5 15.5 17.1 2.5-12.4 12.1 3 17-15.2-8-15.2 8 3-17L95.4 36l17.1-2.5L120 18Z"
              fill="#ffe38f"
            />
            <path d="M120 48L174 142H66L120 48Z" fill="url(#fallback-tree)" />
            <path d="M120 98L195 202H45L120 98Z" fill="url(#fallback-tree)" />
            <path d="M120 144L208 238H32L120 144Z" fill="url(#fallback-tree)" />
            <rect x="108" y="232" width="24" height="30" rx="7" fill="#603e28" />
            <circle cx="88" cy="132" r="8" fill="#ffcf65" />
            <circle cx="145" cy="114" r="7" fill="#ff88b0" />
            <circle cx="156" cy="172" r="8.5" fill="#7ce8ff" />
            <circle cx="79" cy="184" r="7" fill="#ffcf65" />
            <circle cx="115" cy="206" r="9" fill="#ff8a70" />
            <circle cx="169" cy="218" r="6" fill="#b79aff" />
            <path d="M43 86l3 7 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1 3-7Z" fill="#dff5ff" opacity="0.8" />
            <path d="M195 82l2 5 5 1-4 3 1 5-4-2-4 2 1-5-4-3 5-1 2-5Z" fill="#dff5ff" opacity="0.65" />
          </svg>
        </div>

        <p className="fallback-eyebrow">
          <IconSparkle />
          WINTER WONDERLAND
        </p>
        <h1>星光暂时藏进了云后</h1>
        <p className="fallback-copy">
          当前浏览器未能启动 WebGL 2，所以 3D 圣诞树无法显示。请开启浏览器硬件加速，
          或换用最新版 Chrome、Edge、Safari、Firefox 再试一次。
        </p>

        <div className="fallback-countdown">
          {countdown.isChristmas ? (
            <strong>今天是圣诞节 · 圣诞快乐</strong>
          ) : (
            <>
              距离 {countdown.targetLabel} 还有
              <strong> {countdown.days} </strong>
              天
            </>
          )}
        </div>

        <blockquote className="fallback-blessing">{blessing}</blockquote>

        <button className="fallback-retry" type="button" onClick={() => window.location.reload()}>
          <IconReset />
          重新检测 WebGL
        </button>
      </section>
    </main>
  )
}

