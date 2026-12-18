// 開場 LOADING：街機標題畫面（分數列、立體像素字、主角原地跑、NOW LOADING 進度條、CRT 掃描線）
// 畫面本身是 index.html 裡的靜態外殼（#preboot）：HTML 一到就畫，不用等 JS，主角與進度條在畫面正中間。
// 這個元件在 JS 載完後接手：從外殼目前的進度繼續往上（真的進度：連線資料、字體、首頁畫面），
// 處理點一下／任意鍵略過，結束時淡出。每次打開網站（含重新整理）都會出現，站內換頁不會。
import { useEffect } from 'react'
import { reducedMotion } from '../lib/prefs'
import { sfx } from '../lib/sound'
import { whenSession } from '../lib/session'

// 自動化測試會設定這個旗標跳過開場；一般訪客不會寫入，所以每次打開網站都會看到
const KEY = 'ptt:booted'
export const shouldBoot = () => { try { return sessionStorage.getItem(KEY) !== '1' } catch { return true } }
let bootDone: () => void = () => {}
const DIRS: Record<string, 'up' | 'down' | 'left' | 'right'> = { ArrowUp: 'up', w: 'up', W: 'up', ArrowDown: 'down', s: 'down', S: 'down', ArrowLeft: 'left', a: 'left', A: 'left', ArrowRight: 'right', d: 'right', D: 'right' }
let pendingDir: 'up' | 'down' | 'left' | 'right' | '' = ''
/** LOADING 時按下的方向鍵（取一次就清掉） */
export const takePendingDir = () => { const d = pendingDir; pendingDir = ''; return d }
/** 開場 LOADING 結束時完成（沒有顯示 LOADING 就馬上完成）；主題館的開場動畫要等它，不然會在 LOADING 後面偷偷播掉 */
export const whenBooted = new Promise<void>((ok) => { bootDone = ok; if (!shouldBoot()) ok() })

const pad = (n: number) => String(Math.max(0, Math.floor(n))).padStart(6, '0')

export function Boot({ onDone }: { onDone: () => void }) {
  useEffect(() => {
    const html = document.documentElement
    const el = document.getElementById('preboot')
    if (!el) { bootDone(); onDone(); return }
    html.setAttribute('data-boot', '')   // mode.js 舊版快取沒標記時，這裡補上
    const still = reducedMotion()
    el.classList.toggle('still', still)
    const fill = el.querySelector<HTMLElement>('#boot-fill')
    const word = el.querySelector<HTMLElement>('#boot-word')
    const hi = el.querySelector<HTMLElement>('#boot-hi')
    let alive = true, finished = false, raf = 0, timer = 0

    // 接手外殼的進度：量目前寬度，停掉 CSS 動畫，從這裡繼續
    let shown = 0
    if (fill?.parentElement) {
      const bar = fill.parentElement, cs = getComputedStyle(bar)
      const inner = bar.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight)
      if (inner > 0) shown = Math.min(100, (fill.getBoundingClientRect().width / inner) * 100)
      fill.style.animation = 'none'; fill.style.width = `${shown}%`
    }
    let target = Math.max(shown, 12)
    let doneAt = 0

    const finish = () => {
      if (finished) return
      finished = true
      bootDone()
      el.classList.add('leaving')
      timer = window.setTimeout(() => { html.removeAttribute('data-boot'); el.remove(); onDone() }, still ? 0 : 300)
    }

    // 進度條平滑追上目標；到 100% 換成 PRESS START，多停 0.2 秒再淡出
    let last = performance.now()
    const tick = (now: number) => {
      if (!alive) return
      const dt = Math.min(100, now - last); last = now
      if (shown < target) shown = still ? target : Math.min(target, shown + Math.max((target - shown) * (1 - Math.exp(-dt / 110)), dt * 0.04))
      // 等下一件事完成時不要整個停住：慢慢往前爬（每秒 5%），最多超前 18%、不到 95%
      else if (!still && target < 100) shown = Math.min(shown + dt * 0.005, Math.min(target + 18, 95))
      if (fill) fill.style.width = `${shown}%`
      if (shown >= 100 && !doneAt) {
        doneAt = now
        el.classList.add('done'); if (word) word.textContent = 'PRESS START'
        el.setAttribute('aria-label', '8 Bit 玩具載入完成')
      }
      // 最少讓人看到畫面約 1.2 秒（從打開網址算起；減少動態時不停留）
      if (doneAt && now - doneAt >= (still ? 0 : 200) && now >= (still ? 0 : 1200)) { finish(); return }
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)

    // 真實進度：連線資料、首頁要用的像素字、首頁畫面三件事同時進行，每完成一件往前一段
    let parts = 0
    const step = () => { if (alive) { parts++; target = Math.max(target, shown, parts >= 3 ? 100 : 12 + parts * 29) } }
    const within = <T,>(p: Promise<T>, ms: number) => Promise.race([p, new Promise((r) => setTimeout(r, ms))])
    void within(whenSession().then((s) => { if (alive && hi) hi.textContent = pad(s?.visits ?? 0) }), 2500).catch(() => {}).finally(step)
    void within(document.fonts.load('24px "Fusion Pixel TC"', '8 Bit 玩具'), 1500).catch(() => {}).finally(step)
    void within(import('../pages/Home'), 2500).catch(() => {}).finally(step)
    // 上限：打開網址後約 3 秒（至少再給 0.8 秒）就收尾——進度條快速跑滿再淡出，伺服器冷啟動或網路慢時不讓人乾等，資料在背景繼續載入
    const cap = window.setTimeout(() => { if (alive) target = 100 }, Math.max(800, 3000 - performance.now()))

    // 點一下或任意鍵略過；如果按的是方向鍵，記下來，地圖一出現人偶就照著走一步（第一下不會白按）
    const onKey = (e: KeyboardEvent) => { if (DIRS[e.key]) pendingDir = DIRS[e.key]; else sfx('select'); finish() }
    const onClick = () => finish()
    window.addEventListener('keydown', onKey)
    el.addEventListener('click', onClick)
    return () => {
      alive = false
      cancelAnimationFrame(raf); window.clearTimeout(cap)
      window.removeEventListener('keydown', onKey)
      el.removeEventListener('click', onClick)
      // 開發模式 StrictMode 會先卸載再掛一次：還沒結束就不要動外殼；已經在淡出就讓它收完
      if (finished) { window.clearTimeout(timer); html.removeAttribute('data-boot'); el.remove(); onDone() }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  return null
}
