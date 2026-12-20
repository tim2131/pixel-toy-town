// 預先暖身怪獸館：看起來快要進去時，先把館頁程式和開場要用的影格檔抓下來（只下載、不解碼），第一次進館就不用等
let warmed = false
export function warmKaiju() {
  if (warmed) return
  warmed = true
  void import('../pages/Hall').catch(() => { warmed = false })
  void import('../halls/kaijuSprite').then((m) => m.prefetchKaijuFiles()).catch(() => {})
}
/** 電腦、網路順、不是省流量模式：首頁閒置幾秒就先暖身（手機只在有意圖時才抓） */
export function warmKaijuWhenIdle(delay = 4000) {
  const c = (navigator as Navigator & { connection?: { saveData?: boolean; effectiveType?: string } }).connection
  if (c?.saveData || (c?.effectiveType && c.effectiveType !== '4g')) return () => {}
  if (window.matchMedia('(pointer: coarse)').matches) return () => {}
  let idle = 0
  const t = window.setTimeout(() => {
    const ric = (window as Window & { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number }).requestIdleCallback
    if (ric) idle = ric(warmKaiju, { timeout: 3000 }); else warmKaiju()
  }, delay)
  return () => { window.clearTimeout(t); const cic = (window as Window & { cancelIdleCallback?: (id: number) => void }).cancelIdleCallback; if (idle && cic) cic(idle) }
}
/** 滑鼠移到、或鍵盤移到任何「怪獸館」連結上：暖身 */
export function warmOnKaijuLinks() {
  const on = (e: Event) => { const a = (e.target as Element | null)?.closest?.('a[href="/hall/kaiju"]'); if (a) warmKaiju() }
  document.addEventListener('pointerover', on, { passive: true }); document.addEventListener('focusin', on)
  return () => { document.removeEventListener('pointerover', on); document.removeEventListener('focusin', on) }
}
