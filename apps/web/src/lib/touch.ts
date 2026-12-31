// 手機、平板的觸控：讓整個網站摸起來像遊戲，不會跳出瀏覽器自己的東西
// 1. 按住遊戲畫面或按鈕時，不跳「複製／分享／儲存圖片」選單（文字反藍由 _base.scss 的 user-select 關掉；文章、訂單編號照樣可以選取複製）
// 2. 記住現在是用手指還是滑鼠，有觸控螢幕的筆電也能正確切換操作方式
import { useSyncExternalStore } from 'react'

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
