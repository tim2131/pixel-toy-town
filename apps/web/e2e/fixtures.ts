// 每個測試都是新的瀏覽器環境＝新的訪客沙盒；收集主控台錯誤，有錯就讓測試失敗
import { test as base, expect, type Page } from '@playwright/test'

export const test = base.extend<{ errors: string[] }>({
  errors: async ({ page }, use) => {
    const errors: string[] = []
    page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`))
    page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource: the server responded with a status of 40[0-9]/.test(m.text())) errors.push(m.text()) })
    // 跳過開機動畫、關掉音效，測試才穩定
    await page.addInitScript(() => { try { sessionStorage.setItem('ptt:booted', '1'); localStorage.setItem('ptt:sound', '0') } catch { /* 無痕模式 */ } })
    await use(errors)
    expect(errors, '主控台不應該有錯誤').toEqual([])
  },
})
export { expect }

export async function loginDemo(page: Page, role: 'member' | 'admin', next = '/') {
  await page.goto(`/login?next=${encodeURIComponent(next)}`)
  await page.getByRole('button', { name: role === 'member' ? '以「會員」登入' : '以「管理者」登入' }).click()
  await page.waitForURL((u) => !u.pathname.startsWith('/login'))
}
