import type { SVGProps } from 'react'

type IconProps = SVGProps<SVGSVGElement>

function IconBase({ children, ...props }: IconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      {...props}
    >
      {children}
    </svg>
  )
}

export function IconSparkle(props: IconProps) {
  return (
    <IconBase {...props}>
      <path d="M12 2.8c.7 4.5 2.3 6.1 6.8 6.8-4.5.7-6.1 2.3-6.8 6.8-.7-4.5-2.3-6.1-6.8-6.8C9.7 8.9 11.3 7.3 12 2.8Z" />
      <path d="M18.6 15.4c.3 1.9 1 2.6 2.9 2.9-1.9.3-2.6 1-2.9 2.9-.3-1.9-1-2.6-2.9-2.9 1.9-.3 2.6-1 2.9-2.9Z" />
      <path d="M5.2 15.2c.2 1.3.7 1.8 2 2-1.3.2-1.8.7-2 2-.2-1.3-.7-1.8-2-2 1.3-.2 1.8-.7 2-2Z" />
    </IconBase>
  )
}

export function IconTree(props: IconProps) {
  return (
    <IconBase {...props}>
      <path d="M12 2.6l1.7 2.7 3.1.5-2.2 2.3.5 3.1L12 9.7l-3.1 1.5.5-3.1-2.2-2.3 3.1-.5L12 2.6Z" />
      <path d="M12 8.6l4.6 7.3H7.4L12 8.6Z" />
      <path d="M12 13.1l5.7 6.3H6.3l5.7-6.3Z" />
      <path d="M10.4 19.4h3.2v2.1h-3.2z" />
    </IconBase>
  )
}

export function IconWish(props: IconProps) {
  return (
    <IconBase {...props}>
      <path d="M14.8 4.1l1.2 2.8 3 .3-2.2 2 .7 2.9-2.7-1.6-2.7 1.6.7-2.9-2.2-2 3-.3 1.2-2.8Z" />
      <path d="M3.5 18.7c3.1-.4 5.4-1.8 7.1-4.2" />
      <path d="M5.1 15.1l2.1.7-.6 2.1" />
      <path d="M15.4 13.2c1.4 1.1 2.6 2.7 3.2 4.8" />
    </IconBase>
  )
}

export function IconSnow(props: IconProps) {
  return (
    <IconBase {...props}>
      <path d="M12 2.8v18.4M3.9 7.5l16.2 9M20.1 7.5l-16.2 9" />
      <path d="M9.4 4.2L12 6.6l2.6-2.4M9.4 19.8L12 17.4l2.6 2.4" />
      <path d="M5.3 9.1l.4 3.5-3.2 1.1M18.7 14.9l-.4-3.5 3.2-1.1M5.3 14.9l3.2-1.1-.4-3.5M18.7 9.1l-3.2 1.1.4 3.5" />
    </IconBase>
  )
}

export function IconMusic(props: IconProps) {
  return (
    <IconBase {...props}>
      <path d="M9 17.2V6.1l9-1.8v10.9" />
      <path d="M9 9.2l9-1.8" />
      <ellipse cx="6.5" cy="17.4" rx="2.7" ry="2.2" />
      <ellipse cx="15.5" cy="15.4" rx="2.7" ry="2.2" />
    </IconBase>
  )
}

export function IconVolume(props: IconProps) {
  return (
    <IconBase {...props}>
      <path d="M4 9.4h3.2L11.5 6v12l-4.3-3.4H4V9.4Z" />
      <path d="M14.6 9.1a4.2 4.2 0 010 5.8" />
      <path d="M17.2 6.8a7.6 7.6 0 010 10.4" />
    </IconBase>
  )
}

export function IconReset(props: IconProps) {
  return (
    <IconBase {...props}>
      <path d="M4.5 8.4A8.2 8.2 0 1112 20.2a8 8 0 01-6.8-3.8" />
      <path d="M4.2 4.5v4.2H8.4" />
    </IconBase>
  )
}

export function IconClose(props: IconProps) {
  return (
    <IconBase {...props}>
      <path d="M6 6l12 12M18 6L6 18" />
    </IconBase>
  )
}

export function IconArrowRight(props: IconProps) {
  return (
    <IconBase {...props}>
      <path d="M4.5 12h14" />
      <path d="M13.5 7l5 5-5 5" />
    </IconBase>
  )
}

