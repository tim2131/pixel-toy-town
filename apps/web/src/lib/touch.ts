// 手機、平板的觸控：讓整個網站摸起來像遊戲，不會跳出瀏覽器自己的東西
// 1. 按住遊戲畫面或按鈕時，不跳「複製／分享／儲存圖片」選單（文字反藍由 _base.scss 的 user-select 關掉；文章、訂單編號照樣可以選取複製）
// 2. 首頁在玩的時候整頁釘住：手指怎麼滑、兩根拇指同時按，畫面都不會被拖動、彈跳或放大
// 3. 記住現在是用手指還是滑鼠，有觸控螢幕的筆電也能正確切換操作方式
import { useEffect, useSyncExternalStore } from 'react'

/** 按住也不該跳選單的地方：遊戲畫面、圖片、按鈕與導覽列 */
const HOLD = '.town, .hud, .tabbar, .pico-fab, .pico-layer, .transition, .boot, button, img, canvas, [role="button"]'

let finger = false
const subs = new Set<() => void>()
const note = (e: PointerEvent) => {
  const f = e.pointerType !== 'mouse'
  if (f !== finger) { finger = f; subs.forEach((s) => s()) }
}

export function setupTouch() {
  window.addEventListener('pointerdown', note, { capture: true, passive: true })
  window.addEventListener('contextmenu', (e) => {
    if (finger && e.target instanceof Element && e.target.closest(HOLD)) e.preventDefault()
  })
}

/** 最近一次是不是用手指（或觸控筆）操作 */
export const usingFinger = () => finger
export const useFinger = () => useSyncExternalStore((f) => { subs.add(f); return () => { subs.delete(f) } }, usingFinger, () => false)

/** 這個位置自己可以捲動嗎（操作說明、皮可的選單、彈窗） */
const scrolls = (t: EventTarget | null) => {
  for (let e = t instanceof Element ? t : null; e && e !== document.body; e = e.parentElement) if (e.scrollHeight > e.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(e).overflowY)) return true
  return false
}
/** 遊戲畫面專用：整頁釘住。iPhone 就算頁面不用捲也會被手指拉著彈，只關 CSS 不夠，要連 touchmove 一起擋 */
export function useLockedPage() {
  useEffect(() => {
    if (!window.matchMedia('(pointer: coarse)').matches) return
    const root = document.documentElement
    const fit = () => root.classList.toggle('playing', window.innerHeight >= 300)   // 螢幕矮到放不下的時候才讓它捲
    const move = (e: TouchEvent) => { if (e.cancelable && root.classList.contains('playing') && (e.touches.length > 1 || !scrolls(e.target))) e.preventDefault() }
    const pinch = (e: Event) => e.preventDefault()
    window.scrollTo(0, 0); fit()
    window.addEventListener('resize', fit)
    document.addEventListener('touchmove', move, { passive: false })
    document.addEventListener('gesturestart', pinch, { passive: false })   // iPhone 的兩指縮放
    return () => { root.classList.remove('playing'); window.removeEventListener('resize', fit); document.removeEventListener('touchmove', move); document.removeEventListener('gesturestart', pinch) }
  }, [])
}
