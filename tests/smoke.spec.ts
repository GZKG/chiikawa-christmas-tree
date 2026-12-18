import { expect, test, type Page } from '@playwright/test'

async function prepareLowEndDevice(page: Page) {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'hardwareConcurrency', {
      configurable: true,
      get: () => 2,
    })
  })
}

type AudioAudit = {
  contextStates: AudioContextState[]
  musicGain: number
  sfxGain: number
  oscillatorStarts: number
  resumeCalls: number
  suspendCalls: number
  closeCalls: number
}

async function installAudioProbe(page: Page) {
  await page.addInitScript(() => {
    const audit = {
      contexts: [] as AudioContext[],
      gains: [] as GainNode[],
      oscillatorStarts: 0,
      resumeCalls: 0,
      suspendCalls: 0,
      closeCalls: 0,
    }
    ;(window as unknown as { __audioAudit: typeof audit }).__audioAudit = audit
    const OriginalAudioContext = window.AudioContext
    if (!OriginalAudioContext) return
    const originalCreateGain = OriginalAudioContext.prototype.createGain
    const originalCreateOscillator = OriginalAudioContext.prototype.createOscillator
    OriginalAudioContext.prototype.createGain = function () {
      const gain = originalCreateGain.call(this)
      audit.gains.push(gain)
      return gain
    }
    OriginalAudioContext.prototype.createOscillator = function () {
      const oscillator = originalCreateOscillator.call(this)
      const start = oscillator.start.bind(oscillator)
      oscillator.start = (...args: Parameters<OscillatorNode['start']>) => {
        audit.oscillatorStarts += 1
        return start(...args)
      }
      return oscillator
    }
    class TrackedAudioContext extends OriginalAudioContext {
      constructor(...args: ConstructorParameters<typeof AudioContext>) {
        super(...args)
        audit.contexts.push(this)
      }
      resume() {
        audit.resumeCalls += 1
        return super.resume()
      }
      suspend() {
        audit.suspendCalls += 1
        return super.suspend()
      }
      close() {
        audit.closeCalls += 1
        return super.close()
      }
    }
    ;(window as unknown as { AudioContext: typeof AudioContext }).AudioContext = TrackedAudioContext
  })
}

async function readAudioAudit(page: Page): Promise<AudioAudit> {
  return page.evaluate(() => {
    const audit = (
      window as unknown as {
        __audioAudit: {
          contexts: AudioContext[]
          gains: GainNode[]
          oscillatorStarts: number
          resumeCalls: number
          suspendCalls: number
          closeCalls: number
        }
      }
    ).__audioAudit
    return {
      contextStates: audit.contexts.map((context) => context.state),
      musicGain: audit.gains[0]?.gain.value ?? -1,
      sfxGain: audit.gains[1]?.gain.value ?? -1,
      oscillatorStarts: audit.oscillatorStarts,
      resumeCalls: audit.resumeCalls,
      suspendCalls: audit.suspendCalls,
      closeCalls: audit.closeCalls,
    }
  })
}

function collectPageErrors(page: Page) {
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(`pageerror: ${error.message}`))
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(`console: ${message.text()}`)
  })
  page.on('requestfailed', (request) => {
    errors.push(
      `requestfailed: ${request.method()} ${request.url()} ${request.failure()?.errorText ?? ''}`,
    )
  })
  page.on('response', (response) => {
    if (response.status() >= 400) {
      errors.push(`http ${response.status()}: ${response.url()}`)
    }
  })
  return errors
}

async function setRangeValue(page: Page, label: string, value: string) {
  await page.getByLabel(label).evaluate((element, nextValue) => {
    const input = element as HTMLInputElement
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set
    setter?.call(input, nextValue)
    input.dispatchEvent(new Event('input', { bubbles: true }))
    input.dispatchEvent(new Event('change', { bubbles: true }))
  }, value)
}

test('desktop: entry, audio, lighting, ornaments, wishes and camera controls', async ({ page }) => {
  await prepareLowEndDevice(page)
  await installAudioProbe(page)
  const errors = collectPageErrors(page)

  await page.goto('/')
  await expect(page.locator('.intro-card')).toBeVisible()
  await expect(page.locator('.enter-button')).toBeVisible()
  await expect(page.locator('canvas')).toBeVisible()
  await page.waitForTimeout(1000)
  const beforeEnterAudio = await readAudioAudit(page)
  expect(beforeEnterAudio.contextStates).toEqual([])
  expect(beforeEnterAudio.oscillatorStarts).toBe(0)

  await page.locator('.enter-button').click()
  await expect(page.locator('.intro-overlay')).toBeHidden()
  await expect(page.locator('.hud')).toBeVisible()

  const musicButton = page.locator('.dock-button[aria-keyshortcuts="M"]')
  const snowButton = page.locator('.dock-button[aria-keyshortcuts="S"]')
  const lightButton = page.locator('.dock-button--primary')
  const resetButton = page.locator('.dock-button[aria-keyshortcuts="R"]')
  const litStat = page.locator('.stat-chip').nth(0).locator('strong')
  const wishStat = page.locator('.stat-chip').nth(1).locator('strong')

  await expect(page.locator('.countdown-unit')).toHaveCount(4)
  await expect(litStat).toHaveText('12,865')
  await expect(musicButton).toHaveAttribute('aria-pressed', 'true')
  await expect(musicButton).toContainText('音乐中')
  await expect.poll(async () => (await readAudioAudit(page)).contextStates[0]).toBe('running')
  expect((await readAudioAudit(page)).oscillatorStarts).toBeGreaterThan(0)

  await musicButton.click({ force: true })
  await expect(musicButton).toHaveAttribute('aria-pressed', 'false')
  await expect(musicButton).toContainText('音乐关')
  await expect.poll(async () => (await readAudioAudit(page)).musicGain).toBeLessThan(0.02)
  await musicButton.click({ force: true })
  await expect(musicButton).toHaveAttribute('aria-pressed', 'true')
  await expect.poll(async () => (await readAudioAudit(page)).musicGain).toBeGreaterThan(0.1)

  await snowButton.click({ force: true })
  await expect(snowButton).toHaveAttribute('aria-pressed', 'false')
  await expect(snowButton).toContainText('已停雪')
  await snowButton.click({ force: true })
  await expect(snowButton).toHaveAttribute('aria-pressed', 'true')

  await page.locator('.dock-volume-trigger').click({ force: true })
  await expect(page.locator('#sound-panel')).toBeVisible()
  await setRangeValue(page, '音乐音量', '35')
  await expect(page.locator('#sound-panel output').nth(0)).toHaveText('35%')
  await expect.poll(async () => (await readAudioAudit(page)).musicGain).toBeLessThan(0.3)
  await setRangeValue(page, '音效音量', '48')
  await expect(page.locator('#sound-panel output').nth(1)).toHaveText('48%')
  await page.keyboard.press('Escape')
  await expect(page.locator('#sound-panel')).toBeHidden()

  await lightButton.click({ force: true })
  await expect(litStat).toHaveText('12,866')
  await expect(page.locator('.toast')).toContainText('圣诞树已点亮')

  await page.keyboard.press('m')
  await expect(musicButton).toHaveAttribute('aria-pressed', 'false')
  await page.keyboard.press('m')
  await expect(musicButton).toHaveAttribute('aria-pressed', 'true')

  await page.keyboard.press('w')
  await expect(page.locator('.wish-modal')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.locator('.wish-modal')).toBeHidden()

  await page.locator('.dock-button[aria-keyshortcuts="W"]').click({ force: true })
  await expect(page.locator('.wish-modal')).toBeVisible()
  await expect(page.locator('.wish-modal')).toHaveCSS('opacity', '1')
  await page.locator('.wish-input').fill('愿星光与好运常伴左右', { force: true })
  await page.locator('.wish-submit').click({ force: true })
  await expect(page.locator('.wish-modal')).toBeHidden()
  await expect(wishStat).toHaveText('3,269')
  await expect(page.locator('.feed-item__text').first()).toHaveText('愿星光与好运常伴左右')
  await expect(page.locator('.toast')).toContainText('愿望已飞向星空')

  await resetButton.click({ force: true })
  await expect(page.locator('.toast')).toContainText('最佳观赏位')
  await page.waitForTimeout(1050)

  const beforeDrag = await page.locator('canvas').screenshot()
  await page.mouse.move(720, 490)
  await page.mouse.down()
  await page.mouse.move(920, 510, { steps: 12 })
  await page.mouse.up()
  await page.waitForTimeout(500)
  const afterDrag = await page.locator('canvas').screenshot()
  expect(Buffer.compare(beforeDrag, afterDrag)).not.toBe(0)
  await expect(page.locator('.ornament-bubble')).toHaveCount(0)

  await page.mouse.move(720, 500)
  await page.mouse.wheel(0, -420)
  await page.waitForTimeout(300)
  await page.keyboard.press('ArrowRight')
  await page.waitForTimeout(550)
  await resetButton.click({ force: true })
  await page.waitForTimeout(1050)

  await page.mouse.click(720, 490)
  await expect(page.locator('.ornament-bubble')).toBeVisible()
  await expect(page.locator('.feed-item__text').first()).toContainText('：')
  await expect(page.locator('.feed-item__meta').first()).toContainText('毛绒挂件悄悄话')

  await page.mouse.click(720, 140)
  await expect(page.locator('.wish-modal')).toBeVisible()
  await page.keyboard.press('Escape')

  await page.evaluate(() => {
    Object.defineProperty(document, 'visibilityState', {
      configurable: true,
      get: () => 'hidden',
    })
    document.dispatchEvent(new Event('visibilitychange'))
  })
  await page.waitForTimeout(250)
  await expect.poll(async () => (await readAudioAudit(page)).contextStates[0]).toBe('suspended')
  await page.evaluate(() => {
    Object.defineProperty(document, 'visibilityState', {
      configurable: true,
      get: () => 'visible',
    })
    document.dispatchEvent(new Event('visibilitychange'))
  })
  await page.waitForTimeout(300)
  await expect.poll(async () => (await readAudioAudit(page)).contextStates[0]).toBe('running')
  await expect(page.locator('.hud')).toBeVisible()

  expect(errors).toEqual([])
})

test('mobile: responsive layout, touch controls, wish modal and touch gestures', async ({ page }) => {
  await prepareLowEndDevice(page)
  await installAudioProbe(page)
  const errors = collectPageErrors(page)

  await page.goto('/')
  await expect(page.locator('.intro-card')).toBeVisible()
  const introOverflow = await page.evaluate(
    () => document.documentElement.scrollWidth > window.innerWidth,
  )
  expect(introOverflow).toBe(false)
  await page.waitForTimeout(1000)

  await page.locator('.enter-button').tap()
  await expect(page.locator('.intro-overlay')).toBeHidden()
  await expect(page.locator('.hud')).toBeVisible()
  await expect.poll(async () => (await readAudioAudit(page)).contextStates[0]).toBe('running')
  await expect(page.locator('.dock-button[aria-keyshortcuts="M"]')).toHaveAttribute(
    'aria-pressed',
    'true',
  )

  await expect(page.locator('.greeting-card')).toBeHidden()
  await expect(page.locator('.wish-feed')).toBeHidden()
  await expect(page.locator('.scene-hint')).toBeHidden()
  await expect(page.locator('.countdown-unit')).toHaveCount(4)
  await expect(page.locator('.dock-button')).toHaveCount(6)

  const layout = await page.evaluate(() => {
    const buttons = Array.from(document.querySelectorAll('.dock-button')).map((element) =>
      element.getBoundingClientRect(),
    )
    const dock = document.querySelector('.dock')?.getBoundingClientRect()
    const brand = document.querySelector('.brand')?.getBoundingClientRect()
    const topRight = document.querySelector('.top-right')?.getBoundingClientRect()
    const countdown = document.querySelector('.countdown-card')?.getBoundingClientRect()
    const stats = document.querySelector('.stats-row')?.getBoundingClientRect()
    return {
      scrollWidth: document.documentElement.scrollWidth,
      innerWidth: window.innerWidth,
      dockLeft: dock?.left ?? -1,
      dockRight: dock?.right ?? -1,
      brandBottom: brand?.bottom ?? -1,
      topRightTop: topRight?.top ?? -1,
      countdownRight: countdown?.right ?? -1,
      statsLeft: stats?.left ?? -1,
      allButtonsInside: buttons.every(
        (rect) => rect.left >= 0 && rect.right <= window.innerWidth && rect.bottom <= window.innerHeight,
      ),
    }
  })
  expect(layout.scrollWidth).toBeLessThanOrEqual(layout.innerWidth)
  expect(layout.dockLeft).toBeGreaterThanOrEqual(0)
  expect(layout.dockRight).toBeLessThanOrEqual(layout.innerWidth)
  expect(layout.allButtonsInside).toBe(true)
  expect(layout.brandBottom).toBeLessThanOrEqual(layout.topRightTop)
  expect(layout.countdownRight).toBeLessThanOrEqual(layout.statsLeft)

  await page.touchscreen.tap(195, 250)
  await expect(page.locator('.wish-modal')).toBeVisible()
  await page.locator('.wish-modal__close').tap({ force: true })
  await expect(page.locator('.wish-modal')).toBeHidden()

  const client = await page.context().newCDPSession(page)
  await client.send('Input.dispatchTouchEvent', {
    type: 'touchStart',
    touchPoints: [{ x: 305, y: 470, id: 1 }],
  })
  await client.send('Input.dispatchTouchEvent', {
    type: 'touchMove',
    touchPoints: [{ x: 225, y: 470, id: 1 }],
  })
  await client.send('Input.dispatchTouchEvent', {
    type: 'touchEnd',
    touchPoints: [],
  })
  await page.waitForTimeout(250)
  await expect(page.locator('.ornament-bubble')).toHaveCount(0)

  await client.send('Input.dispatchTouchEvent', {
    type: 'touchStart',
    touchPoints: [
      { x: 150, y: 500, id: 1 },
      { x: 240, y: 500, id: 2 },
    ],
  })
  await client.send('Input.dispatchTouchEvent', {
    type: 'touchMove',
    touchPoints: [
      { x: 125, y: 500, id: 1 },
      { x: 265, y: 500, id: 2 },
    ],
  })
  await client.send('Input.dispatchTouchEvent', {
    type: 'touchEnd',
    touchPoints: [],
  })
  await page.waitForTimeout(250)

  await page.locator('.dock-button[aria-keyshortcuts="R"]').tap({ force: true })
  await page.waitForTimeout(1050)
  await page.touchscreen.tap(272, 418)
  await expect(page.locator('.ornament-bubble')).toBeVisible()
  await expect(page.locator('.ornament-bubble')).toHaveCSS('opacity', '1')
  await expect(page.locator('.feed-item__meta').first()).toContainText('毛绒挂件悄悄话')

  await page.locator('.dock-volume-trigger').tap({ force: true })
  await expect(page.locator('#sound-panel')).toBeVisible()
  const panelInside = await page.locator('#sound-panel').evaluate((element) => {
    const rect = element.getBoundingClientRect()
    return rect.left >= 0 && rect.right <= window.innerWidth && rect.top >= 0
  })
  expect(panelInside).toBe(true)
  await page.keyboard.press('Escape')
  await expect(page.locator('#sound-panel')).toBeHidden()

  await page.locator('.dock-button[aria-keyshortcuts="W"]').tap({ force: true })
  await expect(page.locator('.wish-modal')).toBeVisible()
  const modalInside = await page.locator('.wish-modal').evaluate((element) => {
    const rect = element.getBoundingClientRect()
    return rect.left >= 0 && rect.right <= window.innerWidth && rect.top >= 0 && rect.bottom <= window.innerHeight
  })
  expect(modalInside).toBe(true)
  await page.locator('.wish-input').fill('圣诞快乐，万事胜意', { force: true })
  await page.locator('.wish-submit').tap({ force: true })
  await expect(page.locator('.wish-modal')).toBeHidden()
  await expect(page.locator('.stat-chip').nth(1).locator('strong')).toHaveText('3,269')
  await expect(page.locator('.toast')).toContainText('愿望已飞向星空')

  expect(errors).toEqual([])
})

test('desktop: WebGL unavailable fallback remains usable', async ({ page }) => {
  const errors = collectPageErrors(page)
  await page.addInitScript(() => {
    const originalGetContext = HTMLCanvasElement.prototype.getContext
    HTMLCanvasElement.prototype.getContext = function (type, ...args) {
      if (type === 'webgl2' || type === 'webgl') return null
      return originalGetContext.call(this, type, ...args)
    }
  })

  await page.goto('/')
  await expect(page.locator('.fallback-card')).toBeVisible()
  await expect(page.locator('.fallback-card h1')).toContainText('星光暂时藏进了云后')
  await expect(page.locator('.fallback-countdown')).toContainText('距离')
  await expect(page.locator('.fallback-blessing')).toHaveText(/\S+/)
  await expect(page.locator('.fallback-retry')).toContainText('重新检测 WebGL')
  await expect(page.locator('canvas')).toHaveCount(0)
  expect(errors).toEqual([])
})

test('desktop: high quality automatically degrades at sustained low frame rate', async ({ page }) => {
  await page.setViewportSize({ width: 900, height: 600 })
  const errors = collectPageErrors(page)
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'hardwareConcurrency', { configurable: true, get: () => 8 })
    Object.defineProperty(navigator, 'deviceMemory', { configurable: true, get: () => 8 })
    const nativeRequestAnimationFrame = window.requestAnimationFrame.bind(window)
    const slowFramesWindow = window as unknown as { __slowFrames: boolean }
    slowFramesWindow.__slowFrames = false
    window.requestAnimationFrame = (callback) => {
      if (slowFramesWindow.__slowFrames) {
        return window.setTimeout(() => nativeRequestAnimationFrame(callback), 300)
      }
      return nativeRequestAnimationFrame(callback)
    }
  })

  await page.goto('/')
  const scene = page.locator('.scene-canvas')
  await expect(scene).toHaveAttribute('data-quality', 'high')
  await expect(scene.locator('canvas')).toBeVisible()
  await page.evaluate(() => {
    ;(window as unknown as { __slowFrames: boolean }).__slowFrames = true
  })
  await expect(scene).toHaveAttribute('data-quality', 'low', { timeout: 45_000 })
  expect(errors).toEqual([])
})

