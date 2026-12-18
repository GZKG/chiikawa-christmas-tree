import { useEffect, useState } from 'react'

export interface CountdownValue {
  isChristmas: boolean
  days: number
  hours: number
  minutes: number
  seconds: number
  targetLabel: string
}

function getNextChristmas(now: Date) {
  const year = now.getFullYear()
  const thisYear = new Date(year, 11, 25, 0, 0, 0, 0)
  return now.getTime() < thisYear.getTime() ? thisYear : new Date(year + 1, 11, 25, 0, 0, 0, 0)
}

export function computeCountdown(now: Date): CountdownValue {
  const isChristmas = now.getMonth() === 11 && now.getDate() === 25
  const target = getNextChristmas(now)
  const totalSeconds = isChristmas
    ? 0
    : Math.max(0, Math.floor((target.getTime() - now.getTime()) / 1000))

  return {
    isChristmas,
    days: Math.floor(totalSeconds / 86400),
    hours: Math.floor((totalSeconds % 86400) / 3600),
    minutes: Math.floor((totalSeconds % 3600) / 60),
    seconds: totalSeconds % 60,
    targetLabel: `${target.getFullYear()} 年 12 月 25 日`,
  }
}

export function useCountdown(): CountdownValue {
  const [value, setValue] = useState(() => computeCountdown(new Date()))

  useEffect(() => {
    const update = () => setValue(computeCountdown(new Date()))
    const timer = window.setInterval(update, 1000)
    return () => window.clearInterval(timer)
  }, [])

  return value
}

