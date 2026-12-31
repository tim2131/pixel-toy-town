// 冒煙測試：主要頁面能開、主要流程走得通、主控台沒有錯誤
import { expect, loginDemo, test } from './fixtures'

test.describe('前台瀏覽', () => {
  test('首頁地圖畫得出來，可以進主題館 @mobile', async ({ page, errors }) => {
    await page.goto('/')
    const map = page.locator('canvas').first()
    await expect(map).toBeVisible()
    const box = await map.boundingBox()
    expect(box!.width).toBeGreaterThan(300)
  })

  test('首頁地圖：走到腳踏車旁按 F 騎車、下車，換頁回來車還在原地', async ({ page }) => {
    await page.goto('/')
    await page.getByRole('button', { name: /開始逛逛/ }).click()
    const prompt = page.locator('.town-prompt')
    await page.keyboard.down('ArrowLeft')   // 從起點往左過馬路，公車站旁邊有一台腳踏車
    await expect(prompt).toContainText('騎車', { timeout: 20_000 })
    await page.keyboard.up('ArrowLeft')
    await page.keyboard.press('f')
    await expect(prompt).toContainText('騎車中')
    await page.keyboard.press('f')
    await expect(prompt).not.toContainText('騎車中')
    // 停好的車留在原地：換到別頁再回來，人和腳踏車都還在剛剛的位置
    await expect(prompt).toContainText('騎車')
    await page.locator('a[href="/kuji"]').first().click()
    await expect(page).toHaveURL(/\/kuji/)
    await page.goBack()
    await expect(prompt).toContainText('騎車', { timeout: 10_000 })
  })

  test('手機：方向鍵一直都在，按著滑動會轉向，長按不會反藍也不會跳選單 @mobile', async ({ page, isMobile, errors }) => {
    test.skip(!isMobile, '只測觸控')
    await page.goto('/')
    await page.getByRole('button', { name: /開始逛逛/ }).tap()
    const pad = page.locator('.dpad')
    await expect(pad).toBeVisible()
    const box = (await pad.boundingBox())!, cx = box.x + box.width / 2, cy = box.y + box.height / 2, r = box.width / 3
    const cdp = await page.context().newCDPSession(page)
    const finger = (type: 'touchStart' | 'touchMove' | 'touchEnd', x = 0, y = 0) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y, id: 1 }] })
    await finger('touchStart', cx - r, cy)
    await expect(pad.locator('.dpad-left')).toHaveClass(/on/)
    await finger('touchMove', cx + r, cy)   // 不放開，直接滑到另一邊
    await expect(pad.locator('.dpad-right')).toHaveClass(/on/)
    await page.waitForTimeout(800)          // 按久一點：長按
    await finger('touchEnd')
    await expect(pad.locator('.on')).toHaveCount(0)
    expect(await page.evaluate(() => String(getSelection()))).toBe('')
    // 手指在地圖、頁首上亂滑，或兩根手指一起按：整頁都不能被拖動、縮放
    const view = () => page.evaluate(() => [scrollX, scrollY, document.querySelector('.town-frame')!.getBoundingClientRect().top, visualViewport!.scale, visualViewport!.offsetTop].join())
    const was = await view()
    for (const [x, y] of [[200, 300], [150, 25]]) { await finger('touchStart', x, y); for (let i = 1; i < 9; i++) await finger('touchMove', x + i * 4, y + i * 14); await finger('touchEnd') }
    const two = (type: 'touchStart' | 'touchMove', d: number) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: [{ x: 180 - d, y: 300, id: 1 }, { x: 220 + d, y: 300, id: 2 }] })
    await two('touchStart', 0); for (let i = 1; i < 9; i++) await two('touchMove', i * 10); await finger('touchEnd')
    await page.waitForTimeout(200)
    expect(await view()).toBe(was)
    // 遊戲畫面、按鈕都不能被選取；整頁不用捲動，往下拉也不會變成重新整理
    for (const s of ['.town-canvas', '.town-here', '.town-quick-btn', '.pico-fab', '.tabbar a']) await expect(page.locator(s).first()).toHaveCSS('user-select', 'none')
    expect(await page.evaluate(() => document.documentElement.scrollHeight - innerHeight)).toBeLessThanOrEqual(0)
    expect(errors).toEqual([])
  })

  test('直接進館：獨立一頁，有頁首頁尾、沒有遊戲畫面，點卡片進館 @mobile', async ({ page, errors }) => {
    await page.goto('/')
    await page.getByRole('button', { name: /開始逛逛/ }).click()
    await page.getByRole('link', { name: /直接進館/ }).click()
    await expect(page).toHaveURL(/\/halls$/)
    await expect(page.getByRole('heading', { level: 1, name: '直接進館' })).toBeVisible()
    await expect(page.locator('.hud')).toBeVisible()
    await expect(page.locator('.foot')).toHaveCount(1)
    await expect(page.locator('.town')).toHaveCount(0)
    await expect(page.locator('.hall-card')).toHaveCount(4)
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
    await page.locator('.hall-card.hall-gacha').click()
    await expect(page).toHaveURL(/\/hall\/gacha/)
  })

  test('主題館：開場動畫播完會自己收掉，頁首與商品出現 @mobile', async ({ page }) => {
    await page.goto('/hall/kaiju')
    // 第一次開時開發伺服器要先編譯，給久一點
    await expect(page.locator('.hall-intro')).toBeVisible({ timeout: 30_000 })
    await expect(page.locator('.hall-intro')).toHaveCount(0, { timeout: 15_000 })
    await expect(page.getByRole('heading', { level: 1, name: /怪獸館/ })).toBeVisible()
    await expect(page.locator('.p-card').first()).toBeVisible()
  })

  for (const [h, name] of [['mecha', '機甲館'], ['space', '太空館'], ['gacha', '扭蛋館']] as const) {
    test(`${name}：實景開場播完自己收掉，頁首實景圖都載入 @mobile`, async ({ page, errors }) => {
      await page.goto(`/hall/${h}`)
      await expect(page.locator('.plate-intro')).toBeVisible({ timeout: 30_000 })
      await expect(page.locator('.plate-intro.play')).toHaveCount(1, { timeout: 15_000 })
      // 開場用的是預先解碼好的同一個尺寸（不是 srcset 另外挑的）
      const introSrc = await page.locator('.pi-base').getAttribute('src')
      expect(introSrc).toMatch(new RegExp(`/${h}/full-(800|1280|1920)\\.webp$`))
      await expect(page.locator('.hall-intro')).toHaveCount(0, { timeout: 15_000 })
      await expect(page.getByRole('heading', { level: 1, name: new RegExp(name) })).toBeVisible()
      for (const sel of ['.ps-base', '.ps-eye']) {
        await expect.poll(() => page.locator(sel).evaluate((i: HTMLImageElement) => i.complete && i.naturalWidth > 0), { timeout: 10_000 }).toBe(true)
      }
      expect(errors).toEqual([])
    })
  }

  test('主題館：按「略過」立刻結束開場', async ({ page }) => {
    await page.goto('/hall/mecha')
    await page.getByRole('button', { name: /略過/ }).click({ timeout: 30_000 }) // 第一次開時開發伺服器要先編譯
    await expect(page.locator('.hall-intro')).toHaveCount(0, { timeout: 3_000 })
  })

  test('四個館都能開（帶 # 直接略過開場）', async ({ page }) => {
    for (const h of ['kaiju', 'mecha', 'space', 'gacha']) {
      await page.goto(`/hall/${h}#list`)
      await expect(page.locator('.hall-title')).toBeVisible()
      await expect(page.locator('.p-card').first()).toBeVisible()
    }
  })

  test('全部商品：搜尋與篩選', async ({ page }) => {
    await page.goto('/shop')
    await expect(page.locator('.p-card').first()).toBeVisible()
    await page.goto('/shop?q=怪獸')
    await expect(page.locator('.p-card').first()).toBeVisible()
    await page.goto('/shop?q=完全不存在的玩具zzz')
    await expect(page.getByText(/找不到|沒有符合/).first()).toBeVisible()
  })

  test('資訊頁都能開，未知網址顯示 404', async ({ page }) => {
    for (const path of ['/news', '/release', '/guide', '/faq', '/kuji-rules', '/about', '/contact', '/privacy', '/terms', '/credits']) {
      await page.goto(path)
      await expect(page.locator('h1').first(), path).toBeVisible()
    }
    await page.goto('/this/page/does-not-exist')
    await expect(page.getByText('404').first()).toBeVisible()
  })
})

test.describe('購物流程', () => {
  test('訪客加入購物車 → 登入示範會員（購物車合併）→ 結帳 → 模擬付款', async ({ page }) => {
    // 找一個可以直接加入購物車的商品（有庫存、不用選規格）
    await page.goto('/shop?instock=1')
    await expect(page.locator('.p-card-link').first()).toBeVisible()
    const hrefs = await page.locator('.p-card-link').evaluateAll((as) => as.slice(0, 8).map((a) => a.getAttribute('href')!))
    let added = false
    for (const h of hrefs) {
      await page.goto(h)
      await expect(page.locator('h1').first()).toBeVisible()
      const add = page.getByRole('button', { name: /^加入購物車・/ }).first()
      if (await add.isVisible().catch(() => false)) { await add.click(); added = true; break }
    }
    expect(added, '前 8 個有庫存的商品都不能直接加入購物車').toBe(true)
    await expect(page.locator('.hud-cart')).toHaveAttribute('aria-label', /購物車，[1-9]/)
    await loginDemo(page, 'member', '/cart')
    await expect(page).toHaveURL(/\/cart/)
    await expect(page.locator('.cl-name').first()).toBeVisible()
    await page.getByRole('button', { name: '前往結帳' }).click()
    await expect(page).toHaveURL(/\/checkout/)
    await page.getByRole('button', { name: '下一步：確認訂單' }).click()
    await page.getByRole('button', { name: /^建立訂單・/ }).click()
    await page.getByRole('button', { name: '模擬付款' }).click()
    await expect(page.getByText(/已付款/).first()).toBeVisible()
  })

  test('一番賞：登入 → 抽 1 抽 → 開獎 → 賞品櫃看得到', async ({ page }) => {
    await loginDemo(page, 'member', '/kuji')
    await page.locator('a[href^="/kuji/"]').first().click()
    await page.getByRole('radio', { name: /1/ }).first().click()
    await page.getByRole('button', { name: /^抽 1 抽$/ }).click()
    await page.getByRole('button', { name: '確認付款並開獎' }).click()
    const show = page.getByRole('dialog', { name: '開獎結果' })
    await expect(show).toBeVisible()
    const skip = show.getByRole('button', { name: /略過/ })
    if (await skip.isVisible().catch(() => false)) await skip.click()
    await show.getByRole('button', { name: '關閉' }).click()
    await page.goto('/my/prizes')
    await expect(page.locator('h1').first()).toBeVisible()
  })
})

test.describe('會員中心', () => {
  test('各分頁都能開 @mobile', async ({ page }) => {
    await loginDemo(page, 'member', '/my')
    for (const p of ['', 'orders', 'prizes', 'stamps', 'favorites', 'alerts', 'notifications', 'messages', 'profile']) {
      await page.goto(`/my/${p}`)
      await expect(page.locator('main h1, main h2').first(), p || '總覽').toBeVisible()
    }
  })
  test('沒登入進會員中心會被導去登入', async ({ page }) => {
    await page.goto('/my/orders')
    await expect(page).toHaveURL(/\/login\?next=/)
  })
})

test.describe('管理後台', () => {
  test('各功能頁都能開', async ({ page }) => {
    await loginDemo(page, 'admin', '/admin')
    for (const p of ['', 'products', 'products/new', 'types', 'orders', 'kuji', 'coupons', 'members', 'news', 'reviews', 'messages', 'logs']) {
      await page.goto(`/admin/${p}`)
      await expect(page.locator('.a-main, main').first().locator('h1, h2').first(), p || '總覽').toBeVisible()
    }
  })
  test('一般會員進不了後台', async ({ page }) => {
    await loginDemo(page, 'member', '/')
    await page.goto('/admin')
    await expect(page.locator('.a-side')).toHaveCount(0)
  })
})
