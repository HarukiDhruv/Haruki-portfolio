import { expect, test, type Page } from '@playwright/test'

const titles = ['DRIP', 'GridLock', 'Sway', 'STRATUM', 'Satellite Trajectory Analyzer']

async function portraitPosition(page: Page) {
  const bounds = await page.locator('.badge-stage').boundingBox()
  if (!bounds) throw new Error('Badge stage is unavailable')
  const clip = { x: Math.max(0, Math.round(bounds.x)), y: Math.max(0, Math.round(bounds.y + 90)),
    width: Math.round(bounds.width), height: Math.round(Math.min(bounds.height - 90, 565)) }
  const screenshot = await page.screenshot({ clip, scale: 'css' })
  return page.evaluate(async uri => {
    const image = new Image()
    image.src = uri
    await image.decode()
    const canvas = document.createElement('canvas')
    canvas.width = image.width
    canvas.height = image.height
    const context = canvas.getContext('2d')!
    context.drawImage(image, 0, 0)
    const { data } = context.getImageData(0, 0, canvas.width, canvas.height)
    let count = 0
    let totalX = 0
    for (let y = 0; y < canvas.height; y += 3) {
      for (let x = 0; x < canvas.width; x += 3) {
        const offset = (y * canvas.width + x) * 4
        const [red, green, blue] = [data[offset], data[offset + 1], data[offset + 2]]
        if (blue > red + 44 && blue > green + 20) {
          count++
          totalX += x
        }
      }
    }
    return { count, x: totalX / Math.max(1, count) }
  }, 'data:image/png;base64,' + screenshot.toString('base64'))
}

test('WebGL badge drags, swings, flips and resets', async ({ page }, info) => {
  const errors: string[] = []
  page.on('pageerror', error => errors.push(error.message))
  await page.addInitScript(() => {
    const draw = WebGL2RenderingContext.prototype.drawElements
    const metrics = window as Window & { badgeDraws: number }
    metrics.badgeDraws = 0
    WebGL2RenderingContext.prototype.drawElements = function (...args) {
      metrics.badgeDraws++
      draw.apply(this, args)
    }
  })
  await page.goto('/')
  await expect(page.getByRole('button', { name: 'Reset identity pass' })).toBeVisible({ timeout: 15_000 })
  const portraitCount = async () => (await portraitPosition(page)).count
  await expect.poll(portraitCount).toBeGreaterThan(1500)
  const rest = await portraitPosition(page)
  const stage = (await page.locator('.badge-stage').boundingBox())!
  const x = stage.x + stage.width / 2
  const y = stage.y + 360
  await page.mouse.move(x, y)
  await page.mouse.down()
  await page.mouse.move(x + 145, y - 25, { steps: 12 })
  await expect.poll(async () => (await portraitPosition(page)).x, { timeout: 7000 }).toBeGreaterThan(rest.x + 21)
  await page.mouse.up()
  await expect.poll(async () => Math.abs((await portraitPosition(page)).x - rest.x), { timeout: 10000 }).toBeLessThan(20)

  await page.getByRole('button', { name: 'Reset identity pass' }).click()
  const hitArea = page.locator('.badge-hit-area')
  const badgeTop = async () => (await hitArea.boundingBox())!.y
  const baseline = await badgeTop()
  await page.mouse.move(x, y)
  await page.mouse.down()
  await page.mouse.move(x, y + 110, { steps: 12 })
  await expect.poll(badgeTop).toBeGreaterThan(baseline + 40)
  const rebound = hitArea.evaluate(async node => {
    const end = performance.now() + 950
    let highest = Infinity
    while (performance.now() < end) {
      await new Promise(requestAnimationFrame)
      highest = Math.min(highest, node.getBoundingClientRect().top)
    }
    return highest
  })
  await page.mouse.up()
  expect(await rebound).toBeLessThan(baseline - 2)
  await expect.poll(async () => Math.abs(await badgeTop() - baseline)).toBeLessThan(6)

  await page.getByRole('button', { name: 'Flip ID Card' }).click()
  await expect(page.getByRole('button', { name: 'Flip ID Card' })).toHaveAttribute('aria-pressed', 'true')
  await expect.poll(portraitCount).toBeLessThan(80)
  await page.mouse.dblclick(x, y)
  await expect(page.getByRole('button', { name: 'Flip ID Card' })).toHaveAttribute('aria-pressed', 'false')
  await expect.poll(portraitCount).toBeGreaterThan(rest.count * 0.8)
  await page.mouse.move(x, y)
  await page.mouse.down()
  await page.mouse.move(x - 65, y + 12, { steps: 5 })
  await page.locator('.scene-canvas canvas').dispatchEvent('pointercancel')
  await page.mouse.up()
  await page.getByRole('button', { name: 'Reset identity pass' }).click()
  await expect.poll(async () => Math.abs((await portraitPosition(page)).x - rest.x)).toBeLessThan(12)
  await page.getByRole('navigation', { name: 'Primary navigation' }).getByText('About').click()
  const drawsOffscreen = await page.evaluate(async () => {
    const metrics = window as Window & { badgeDraws: number }
    await new Promise(resolve => setTimeout(resolve, 180))
    const before = metrics.badgeDraws
    await new Promise(resolve => setTimeout(resolve, 250))
    return [before, metrics.badgeDraws]
  })
  expect(drawsOffscreen[0]).toBeGreaterThan(0)
  expect(drawsOffscreen[1]).toBe(drawsOffscreen[0])
  await page.getByRole('link', { name: 'Haruki home' }).click()
  await expect.poll(() => page.evaluate(() => (window as Window & { badgeDraws: number }).badgeDraws)).toBeGreaterThan(drawsOffscreen[1])
  await page.reload()
  await expect(page.getByRole('button', { name: 'Reset identity pass' })).toBeVisible({ timeout: 15_000 })
  await expect.poll(portraitCount).toBeGreaterThan(500)
  expect(errors).toEqual([])
  await page.screenshot({ path: info.outputPath('desktop-1280.png'), fullPage: true })
})

test('gallery distinguishes drag from navigation, resets and returns focus', async ({ page }, info) => {
  await page.goto('/')
  await expect(page.getByText(/Scroll to Explore|Drag, Swing, Flip|Drag panels|Open panel for full case study/i)).toHaveCount(0)
  await page.getByRole('navigation', { name: 'Primary navigation' }).getByText('Work').click()
  const drip = page.getByRole('link', { name: 'View DRIP case study' })
  await expect(drip).toBeVisible()
  await page.waitForFunction(() => Math.abs(document.querySelector('.card-drip')!.getBoundingClientRect().top - document.querySelector('.work-canvas')!.getBoundingClientRect().top - 46) < 15)
  const initial = (await drip.boundingBox())!
  await page.mouse.move(initial.x + 100, initial.y + 90)
  await page.mouse.down()
  await page.mouse.move(initial.x + 180, initial.y + 130, { steps: 12 })
  await page.mouse.up()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  expect((await drip.boundingBox())!.x).toBeGreaterThan(initial.x + 45)
  const resetButton = page.getByRole('button', { name: 'Reset layout' })
  await expect(resetButton).toHaveText('')
  await resetButton.click()
  await expect.poll(async () => Math.abs((await drip.boundingBox())!.x - initial.x)).toBeLessThan(4)

  const scroll = await page.evaluate(() => window.scrollY)
  await drip.click()
  await expect(page.getByRole('dialog')).toBeVisible()
  await expect(page.getByRole('heading', { name: 'DRIP', exact: true, level: 1 })).toBeVisible()
  await expect(page.getByRole('dialog').getByRole('link', { name: 'GitHub' })).toHaveAttribute('href', 'https://github.com/HarukiDhruv/DRIP')
  await expect(page.locator('.case-heading')).toHaveCSS('opacity', '1')
  await page.evaluate(() => Promise.allSettled(document.getAnimations().map(animation => animation.finished)))
  await page.screenshot({ path: info.outputPath('case-study-desktop.png') })
  await page.getByRole('navigation', { name: 'Project switcher' }).getByText('GridLock').click()
  await expect(page).toHaveURL(/#\/projects\/gridlock$/)
  await expect(page.getByRole('link', { name: 'Live Demo' })).toHaveAttribute('href', 'https://gridlock-yjbo.onrender.com/')
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(drip).toBeFocused()
  expect(await page.evaluate(() => window.scrollY)).toBe(scroll)
  await page.getByRole('button', { name: 'List', exact: true }).click()
  await expect(page.locator('.work-canvas')).toHaveAttribute('data-list', 'true')
  const sway = page.getByRole('link', { name: 'View Sway case study' })
  await sway.focus()
  await sway.press('Enter')
  await expect(page.getByRole('dialog')).toBeVisible()
  await expect(page.getByRole('dialog').getByText('Concept preview')).toBeVisible()
})

test('dossier keyboard tabs, résumé controls, public contact and direct project URL', async ({ page, context }) => {
  await page.goto('/#/projects/satellite')
  await expect(page).toHaveTitle('Satellite Trajectory Analyzer | Haruki')
  await expect(page.getByRole('heading', { name: titles[4], level: 1 })).toBeVisible()
  await page.getByRole('link', { name: 'Back to Portfolio' }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(page).toHaveTitle('Haruki')
  await page.getByRole('navigation', { name: 'Primary navigation' }).getByText('About').click()
  const about = page.getByRole('tab', { name: 'About Me' })
  await about.focus()
  await about.press('ArrowRight')
  const resume = page.getByRole('tab', { name: 'Résumé' })
  await expect(resume).toBeFocused()
  await expect(resume).toHaveAttribute('aria-selected', 'true')
  const education = page.getByText('Education & Credentials')
  await education.click()
  await expect(page.getByRole('heading', { name: 'B.Tech, Computer Science and Engineering' })).toBeHidden()
  await education.click()
  await expect(page.getByRole('heading', { name: 'B.Tech, Computer Science and Engineering' })).toBeVisible()
  const popupEvent = context.waitForEvent('page')
  await page.getByRole('link', { name: 'View Résumé' }).click()
  const popup = await popupEvent
  await popup.waitForURL(/resume\.pdf/)
  await popup.close()
  const downloadEvent = page.waitForEvent('download')
  await page.getByRole('link', { name: 'Download PDF' }).click()
  expect((await downloadEvent).suggestedFilename()).toBe('Dhruba-Jyoti-Hazarika-Resume.pdf')
  const pdf = await page.request.get('/resume.pdf')
  expect(pdf.headers()['content-type']).toContain('application/pdf')
  expect((await pdf.body()).subarray(0, 4).toString()).toBe('%PDF')
  await resume.focus()
  await resume.press('End')
  await expect(page.getByRole('tab', { name: 'Tech Stack' })).toHaveAttribute('aria-selected', 'true')
  await expect(page.getByText('Apache Airflow', { exact: true })).toBeVisible()
  const tech = page.getByRole('tabpanel', { name: 'Tech Stack' })
  await expect(tech.getByRole('listitem').filter({ hasText: /^Python$/ }).locator('svg path')).toHaveAttribute('d', /^M/i)
  await expect(tech.getByRole('heading', { name: /Learning Roadmap/ })).toBeVisible()
  await expect(tech.getByText('Apache Spark', { exact: true })).toBeVisible()
  await expect(page.getByRole('link', { name: 'Connect on LinkedIn' })).toHaveAttribute('href', 'https://www.linkedin.com/in/dhrubajyoti-hazarika/')
})

test('contact presents one LinkedIn link and keeps the calendar inside the mobile panel', async ({ page }, info) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/#contact')
  const contact = page.getByRole('region', { name: 'Let’s build something.' })
  const linkedin = page.locator('a[href="https://www.linkedin.com/in/dhrubajyoti-hazarika/"]')
  await expect(linkedin).toHaveCount(1)
  await expect(contact.getByRole('link', { name: 'GitHub profile for HarukiDhruv' })).toHaveAttribute('href', 'https://github.com/HarukiDhruv')
  await expect(contact.getByRole('heading', { name: /public contributions/ })).toBeVisible()
  const chart = contact.getByRole('img', { name: /public GitHub contributions/ })
  await expect(chart.locator('[data-date]').first()).toBeAttached()
  expect(await chart.locator('[data-date]').count()).toBeGreaterThanOrEqual(365)
  expect(await chart.locator('[data-date]:not([data-level="0"])').count()).toBeGreaterThan(0)
  await contact.screenshot({ path: info.outputPath('contact-desktop.png') })

  await page.setViewportSize({ width: 390, height: 850 })
  await page.reload()
  const calendar = contact.getByRole('region', { name: /Contribution calendar/ })
  await expect.poll(() => calendar.evaluate(element => element.scrollLeft)).toBeGreaterThan(0)
  await calendar.focus()
  await page.keyboard.press('ArrowLeft')
  await expect.poll(() => calendar.evaluate(element => element.scrollWidth - element.clientWidth - element.scrollLeft)).toBeGreaterThan(1)
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390)
  await contact.screenshot({ path: info.outputPath('contact-mobile.png') })
})

for (const width of [1440, 768, 390, 320]) {
  test('responsive layout at ' + width, async ({ page }, info) => {
    await page.setViewportSize({ width, height: 850 })
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.goto('/')
    await expect(page.locator('.badge-fallback')).toBeVisible()
    await expect(page.locator('canvas')).toHaveCount(0)
    await page.getByRole('button', { name: 'Flip ID Card' }).click()
    await expect(page.locator('.badge-fallback-button')).toHaveAttribute('data-flipped', 'true')
    await page.getByRole('button', { name: 'Show front of identity pass' }).click()
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)
    if (width === 1440 || width === 390) {
      for (const thumbnail of await page.locator('.work-card img').all()) {
        await thumbnail.scrollIntoViewIfNeeded()
        await expect.poll(() => thumbnail.evaluate((image: HTMLImageElement) => image.naturalWidth)).toBeGreaterThan(0)
      }
      await page.locator('.portrait-frame img').scrollIntoViewIfNeeded()
      await expect.poll(() => page.locator('.portrait-frame img').evaluate((image: HTMLImageElement) => image.naturalWidth)).toBeGreaterThan(0)
      await page.evaluate(() => window.scrollTo(0, 0))
      await page.screenshot({ path: info.outputPath('portfolio-' + width + '.png'), fullPage: true })
    }
    for (const title of titles) {
      await page.getByRole('link', { name: 'View ' + title + ' case study' }).click()
      await expect(page.getByRole('heading', { name: title, exact: true, level: 1 })).toBeVisible()
      expect(await page.locator('.case-view').evaluate(node => node.scrollWidth <= node.clientWidth)).toBe(true)
      await page.getByRole('link', { name: 'Back to Portfolio' }).click()
      await expect(page.getByRole('dialog')).toHaveCount(0)
    }
  })
}

test.describe('touch WebGL', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })

  test('the mobile badge flips on tap and the page still scrolls', async ({ page }, info) => {
    await page.goto('/')
    await expect(page.getByRole('button', { name: 'Reset identity pass' })).toBeVisible({ timeout: 15000 })
    const stage = (await page.locator('.badge-stage').boundingBox())!
    const badge = page.locator('.badge-hit-area')
    const baseline = (await badge.boundingBox())!.y
    const session = await page.context().newCDPSession(page)
    const touchX = stage.x + stage.width / 2
    const touchY = stage.y + 240
    await session.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: touchX, y: touchY }] })
    for (let distance = 10; distance <= 90; distance += 10) {
      await session.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: touchX, y: touchY + distance }] })
    }
    await expect.poll(async () => (await badge.boundingBox())!.y).toBeGreaterThan(baseline + 24)
    await session.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
    await expect.poll(async () => Math.abs((await badge.boundingBox())!.y - baseline)).toBeLessThan(10)
    await page.touchscreen.tap(stage.x + stage.width / 2, stage.y + 240)
    await expect(page.getByRole('button', { name: 'Flip ID Card' })).toHaveAttribute('aria-pressed', 'true')
    await expect.poll(async () => (await portraitPosition(page)).count).toBeLessThan(80)
    await page.touchscreen.tap(stage.x + stage.width / 2, stage.y + 240)
    await expect(page.getByRole('button', { name: 'Flip ID Card' })).toHaveAttribute('aria-pressed', 'false')
    await session.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: 14, y: 520 }] })
    for (let distance = 35; distance <= 385; distance += 35) {
      await session.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: 14, y: 520 - distance }] })
    }
    await session.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(200)
    await page.getByRole('link', { name: 'Haruki home' }).click()
    await expect.poll(async () => (await portraitPosition(page)).count).toBeGreaterThan(300)
    await page.screenshot({ path: info.outputPath('mobile-webgl.png') })
  })
})

test('non-WebGL devices keep badge controls and navigation', async ({ page }) => {
  await page.addInitScript(() => {
    const getContext = HTMLCanvasElement.prototype.getContext
    HTMLCanvasElement.prototype.getContext = function (type: string, options?: unknown) {
      if (type.startsWith('webgl')) return null
      return Reflect.apply(getContext, this, [type, options])
    } as typeof getContext
  })
  await page.goto('/')
  await expect(page.locator('.badge-fallback-button')).toHaveAttribute('data-intro', 'true')
  await expect(page.locator('.badge-flipper')).toHaveCSS('animation-name', 'badge-intro')
  await page.getByRole('button', { name: 'Flip ID Card' }).click()
  await expect(page.locator('.badge-fallback-button')).toHaveAttribute('data-flipped', 'true')
  await page.getByRole('link', { name: 'View DRIP case study' }).click()
  await expect(page.getByRole('dialog')).toBeVisible()
})
