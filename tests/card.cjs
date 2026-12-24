const { chromium } = require('playwright')
const assert = require('node:assert/strict')
const { pathToFileURL } = require('node:url')
const { mkdirSync } = require('node:fs')

const root = process.env.CARD_URL || pathToFileURL('dist/index.html').href
const sizes =
  process.argv.length > 2
    ? process.argv.slice(2)
    : ['390x844', '1440x900', '320x568', '375x667', '568x320', '844x390', '768x1024', '1024x768', '390x844x2d']
async function run(browser, format) {
  const [width, height] = format.split('x').map(Number)
  const fallback = format.endsWith('x2d'),
    reduce = fallback || width === 320
  const phone = width <= 500 || height < 490
  const page = await browser.newPage({
    viewport: { width, height },
    deviceScaleFactor: phone ? 2 : 1,
    isMobile: phone,
    hasTouch: phone,
    reducedMotion: reduce ? 'reduce' : 'no-preference',
  })
  try {
    const videos = new Set()
    const errors = [],
      external = []
    page.on('pageerror', (error) => errors.push(error.message))
    page.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(msg.text().slice(0, 300))
    })
    page.on('request', (r) => {
      if (/^https?:/.test(r.url())) external.push(new URL(r.url()).hostname)
      if (r.url().includes('.mp4')) videos.add(r.url())
    })
    if (fallback)
      await page.addInitScript(() => {
        const get = HTMLCanvasElement.prototype.getContext
        HTMLCanvasElement.prototype.getContext = function (type, ...args) {
          return type === 'webgl2' ? null : get.call(this, type, ...args)
        }
      })
    page.setDefaultTimeout(8500)
    const response = await page.goto(root, { waitUntil: 'domcontentloaded', timeout: 60000 })
    assert(response.ok(), String(response.status()))
    const frame = await (async () => {
      if (await page.locator('#night').count()) return page.mainFrame()
      const app = await page.waitForSelector('iframe', { timeout: 15000 })
      return app.contentFrame()
    })()
    const el = (s) => frame.locator(s),
      click = (s) => (phone ? el(s).tap() : el(s).click())
    const shot = async (tag) => {
      await page.waitForTimeout(160)
      await page.screenshot({ path: `.test-output/${format}-${tag}.png`, scale: 'css' })
    }
    await el('#night[style*="--card"]').waitFor({ timeout: 30000 })
    const info = await frame.evaluate(async () => {
      await Promise.all([...document.fonts].map((font) => font.load()))
      await document.fonts.ready
      const main = document.querySelector('main'),
        body = document.body.innerText
      return {
        title: document.title,
        width: main.scrollWidth,
        height: main.scrollHeight,
        fonts: [...document.fonts].map((f) => f.status),
        pictures: [...document.querySelectorAll('.photo img')].map((img) => img.naturalWidth),
        safe: !/欧阳|俞方|俊中|宁远县|QQ|com\.tencent/.test(body),
        bounds: [...document.querySelectorAll('main button:not([hidden])')].every((b) => {
          const r = b.getBoundingClientRect()
          return r.left >= -2 && r.top >= -2 && r.right <= innerWidth + 2 && r.bottom <= innerHeight + 2
        }),
        noindex: document.querySelector('meta[name=robots]').content.includes('noindex'),
        webgl: !!document.querySelector('#tree').getContext('webgl2'),
      }
    })
    console.log(format, response.status(), info.webgl ? 'WebGL' : 'Canvas', info.title)
    assert(info.pictures.length === 26 && info.pictures.every((x) => x >= 300), JSON.stringify(info.pictures))
    assert.equal(await el('.videoBadge').count(), 17)
    assert.equal(videos.size, 0, 'a video loaded before opening the viewer')
    assert(
      info.noindex && info.safe && info.bounds && info.fonts.every((f) => f === 'loaded'),
      JSON.stringify(info),
    )
    assert(info.width <= width + 1 && info.height <= height + 1, JSON.stringify(info))
    assert.equal(await el('#motion').getAttribute('aria-label'), reduce ? '继续动画' : '暂停动画')
    if (!reduce) await click('#motion')
    await shot('tree')
    const before = await el('.photo').first().getAttribute('style')
    await el('#rotate').press('ArrowLeft')
    await page.waitForTimeout(220)
    assert.notEqual(before, await el('.photo').first().getAttribute('style'))
    await el('#rotate').press('ArrowRight')
    await page.waitForTimeout(160)
    const thumb = el('.photo:visible').first(),
      bounds = await thumb.boundingBox()
    await page.mouse.move(bounds.x + 18, bounds.y + 18)
    await page.mouse.down()
    await page.mouse.move(bounds.x + Math.min(width, height) * 0.2, bounds.y + 10, { steps: 7 })
    await page.mouse.up()
    assert(!(await el('#viewer').isVisible()), 'a drag opened a photo')
    await el('.photo:visible').first().click()
    await el('#viewer').waitFor()
    await page.keyboard.press('Escape')
    await click('#scatter')
    const checkAll = format === '390x844' || process.env.CHECK_ALL === '1'
    const counter = async (i) => assert.equal(await el('#counter').textContent(), i + ' / 26')
    const swipe = async (target) => {
      const rect = await target.boundingBox()
      await page.mouse.move(rect.x + rect.width * 0.8, rect.y + rect.height * 0.5)
      await page.mouse.down()
      await page.mouse.move(rect.x + rect.width * 0.16, rect.y + rect.height * 0.5, { steps: 6 })
      await page.mouse.up()
    }
    await el('.photo:nth-child(4)').waitFor()
    await shot('album')
    const badge = await page.locator('#lovable-badge').first().isVisible()
      ? await page.locator('#lovable-badge').first().boundingBox()
      : null
    if (badge) {
      for (const selector of ['#prevPage', '#nextPage', '#scatter', '#read']) {
        const b = await el(selector).boundingBox()
        assert(b.x + b.width <= badge.x || b.y + b.height <= badge.y, selector + ' behind host badge')
      }
    }
    await swipe(el('.photo:visible').first())
    assert.equal(await el('#pageNumber').textContent(), '02 / 05')
    assert(!(await el('#viewer').isVisible()), 'a page swipe opened the viewer')
    await page.keyboard.press('ArrowLeft')
    assert.equal(await el('#pageNumber').textContent(), '01 / 05')
    await click('.photo:nth-child(1)')
    await counter(1)
    await el('#snapshot').evaluate((img) => img.decode())
    await shot('photo')
    await click('#previous')
    await counter(26)
    assert.equal(videos.size, 0, 'browsing started a download')
    await page.keyboard.press('ArrowRight')
    await counter(1)
    await swipe(el('#snapshot'))
    await counter(2)
    await click('#next')
    await counter(3)
    await shot('cover')
    await click(height < 420 ? '#snapshot' : '#playClip')
    const playback = async () => {
      await frame.waitForFunction(() => {
        const f = document.querySelector('#film')
        return f.error || (f.currentTime > 0.08 && f.videoWidth && !f.paused && f.readyState >= 2)
      }, null, { timeout: 30000 })
      const decoded = await el('#film').evaluate((v) => ({
        src: v.getAttribute('src'), duration: v.duration, video: v.videoWidth,
        sound: v.webkitAudioDecodedByteCount, inline: v.playsInline,
        err: v.error?.message, muted: v.muted,
      }))
      assert(!decoded.err && decoded.inline && !decoded.muted && decoded.duration > 7 && decoded.video, JSON.stringify(decoded))
      if (decoded.sound !== undefined) assert(decoded.sound > 0, JSON.stringify(decoded))
      return decoded.src
    }
    assert.equal(await playback(), 'album/v07.mp4')
    await shot('video')
    await el('#film').evaluate(video => { video.currentTime = video.duration * 0.6 })
    await frame.waitForFunction(() => {
      const v = document.getElementById('film')
      return !v.seeking && v.currentTime > v.duration * 0.5 && v.readyState >= 2
    }, null, { timeout: 30000 })
    await click('#next')
    await counter(4)
    assert(await el('#film').evaluate(f => f.paused && !f.hasAttribute('src')))
    await page.keyboard.press('Escape')
    const ids = new Set()
    for (let chapter = 0; chapter < 5; chapter++) {
      await el('.photo:visible').first().waitFor()
      assert.equal(await el('#pageNumber').textContent(), '0' + (chapter + 1) + ' / 05')
      const pageCards = await el('.photo:visible').evaluateAll(buttons => buttons.map(b => {
        const r = b.getBoundingClientRect()
        return {id: b.dataset.id, left: r.left, right: r.right, y: r.top, bottom: r.bottom,
          hit: document.elementFromPoint(r.x+r.width/2, r.y+r.height/2)?.closest('button') === b}
      }))
      assert.equal(pageCards.length, chapter ? 5 : 6)
      if (chapter === 1 || chapter === 4 || checkAll) await shot('page' + (chapter+1))
      for (const card of pageCards) {
        const {id, left, right, y, bottom, hit} = card
        assert(hit && left > 0 && right < width && y > 0 && bottom < height, JSON.stringify(card))
        ids.add(id)
        if (!checkAll && (chapter > 0 || ids.size > 3)) continue
        await click('.photo[data-id="' + id + '"]')
        await counter(ids.size)
        if (id.startsWith('v')) {
          const src = await playback()
          assert.equal(src, 'album/' + id + '.mp4')
          if (id === 'v03' || id === 'v14') await shot(id)
        } else {
          await el('#snapshot').evaluate((img) => img.decode())
          assert.equal(await el('#snapshot').getAttribute('src'), 'album/' + id + '.webp')
        }
        assert(await el('#viewer').evaluate(d => d.scrollHeight <= d.clientHeight + 2), 'overflow ' + id)
        if (ids.size % 2) await page.keyboard.press('Escape')
        else await click('#viewer .close')
        await frame.waitForFunction(() => !document.getElementById('film').hasAttribute('src'))
      }
      await click('#nextPage')
    }
    assert.equal(ids.size, 26)
    if (checkAll) {
      assert.equal(videos.size, 17)
      console.log('26 unique items, 17 videos decoded', format)
    }
    await click('#prevPage')
    await click('.photo:last-child')
    await click('#next')
    await counter(1)
    await click('#viewer .close')
    await el('#pageNumber').filter({ hasText: '01 / 05' }).waitFor()
    await click('#scatter')
    await click('#star')
    if (!reduce) await click('#motion')
    await click('#read')
    await el('#note').waitFor()
    await page.waitForTimeout(400)
    await shot('letter')
    await click('#finale')
    assert(!(await el('#note').isVisible()))
    await page.waitForTimeout(1150)
    await shot('fire')
    if (!reduce) {
      await click('#scatter')
      await frame.waitForFunction(
        () => document.querySelector('main').style.getPropertyValue('--spread') === '1',
      )
      await click('#scatter')
      await frame.waitForFunction(
        () => document.querySelector('main').style.getPropertyValue('--spread') === '0',
      )
    }
    if (!phone && (await el('#fullview').isVisible())) {
      await click('#fullview')
      await page.waitForTimeout(340)
      await click('#read')
      await el('#note').waitFor()
      await click('#note .close')
      if ((await el('#fullview').getAttribute('aria-label')) === '退出全屏') await click('#fullview')
    }
    if (!process.env.CARD_URL) assert.deepEqual(external, [])
    else console.log('Live origins', Array.from(new Set(external)))
    assert.deepEqual(errors, [])
    console.log('PASS', format)
  } finally {
    await page.close()
  }
}
;(async () => {
  mkdirSync('.test-output', { recursive: true })
  const browser = await chromium.launch({
    channel: process.env.BROWSER_CHANNEL || 'msedge',
    headless: true,
    args: ['--enable-unsafe-swiftshader'],
  })
  try {
    for (const size of sizes) await run(browser, size)
  } finally {
    await browser.close()
  }
})().catch((err) => {
  console.error(err)
  process.exitCode = 1
})
