import { useEffect, useRef, type MouseEvent } from 'react'
import { IconClose, IconSparkle, IconWish } from './Icons'

interface WishModalProps {
  value: string
  suggestions: readonly string[]
  onChange: (value: string) => void
  onClose: () => void
  onSubmit: () => void
  onRandom: () => void
}

export function WishModal({
  value,
  suggestions,
  onChange,
  onClose,
  onSubmit,
  onRandom,
}: WishModalProps) {
  const inputRef = useRef<HTMLInputElement>(null)
  const canSubmit = value.trim().length > 0

  useEffect(() => {
    const timer = window.setTimeout(() => inputRef.current?.focus(), 80)
    return () => window.clearTimeout(timer)
  }, [])

  const handleBackdropClick = (event: MouseEvent<HTMLDivElement>) => {
    if (event.target === event.currentTarget) onClose()
  }

  return (
    <div className="modal-backdrop" onMouseDown={handleBackdropClick}>
      <section
        className="wish-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="wish-modal-title"
        onMouseDown={(event) => event.stopPropagation()}
      >
        <button className="wish-modal__close" type="button" onClick={onClose} aria-label="关闭许愿窗口">
          <IconClose />
        </button>
        <div className="wish-modal__badge">
          <IconWish />
          WISH UPON A STAR
        </div>
        <h2 id="wish-modal-title">把愿望交给星空</h2>
        <p>
          写下一句想实现的心愿。它会从圣诞树顶升起，变成一朵只属于你的星形烟花。
        </p>

        <div className="wish-input-wrap">
          <input
            ref={inputRef}
            className="wish-input"
            type="text"
            value={value}
            maxLength={40}
            placeholder="例如：愿今年的雪，把好运都吹向我…"
            aria-label="你的圣诞愿望"
            onChange={(event) => onChange(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Enter' && !event.nativeEvent.isComposing) {
                event.preventDefault()
                if (canSubmit) onSubmit()
              }
            }}
          />
          <span className="wish-input-count">{value.length}/40</span>
        </div>

        <div className="wish-suggestions" aria-label="愿望灵感">
          {suggestions.map((suggestion) => (
            <button
              key={suggestion}
              className="wish-chip"
              type="button"
              onClick={() => {
                onChange(suggestion)
                inputRef.current?.focus()
              }}
            >
              {suggestion}
            </button>
          ))}
        </div>

        <div className="wish-actions">
          <button className="wish-random" type="button" onClick={onRandom}>
            <IconSparkle />
            换一句祝福
          </button>
          <button className="wish-submit" type="button" onClick={onSubmit} disabled={!canSubmit}>
            <IconWish />
            放飞愿望
          </button>
        </div>
      </section>
    </div>
  )
}

