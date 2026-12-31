// 偏好設定與裝置判斷：音效開關、減少動態、輸入方式（滑鼠鍵盤／觸控平板／手機）
import { useEffect, useState, useSyncExternalStore } from 'react'
import { useFinger } from './touch'

const read = (k: string) => { try { return localStorage.getItem(k) } catch { return null } }
const write = (k: string, v: string) => { try { localStorage.setItem(k, v) } catch { /* 無痕模式等情況忽略 */ } }

let soundOn = read('ptt:sound') === '1'
const subs = new Set<() => void>()
export const prefs = {
  get sound() { return soundOn },
  setSound(v: boolean) { soundOn = v; write('ptt:sound', v ? '1' : '0'); subs.forEach((f) => f()) },
  seen(key: string) { return read('ptt:seen:' + key) === '1' },
  markSeen(key: string) { write('ptt:seen:' + key, '1') },
  get(key: string) { return read('ptt:' + key) },
  set(key: string, v: string) { write('ptt:' + key, v) },
}
/* ---------------- 日／夜模式：沒手動選過就跟著系統；選過就記住 */
export type Mode = 'day' | 'night'
const sysMode = (): Mode => (typeof window !== 'undefined' && window.matchMedia('(prefers-color-scheme: light)').matches ? 'day' : 'night')
let mode: Mode = (() => { const m = read('ptt:mode'); return m === 'day' || m === 'night' ? m : sysMode() })()
const modeSubs = new Set<() => void>()
const META: Record<Mode, string> = { day: '#f6f0e2', night: '#140c2b' }
function applyMode() {
  if (typeof document === 'undefined') return
  document.documentElement.setAttribute('data-mode', mode)
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', META[mode])
}
applyMode()
if (typeof window !== 'undefined') {
  window.matchMedia('(prefers-color-scheme: light)').addEventListener('change', () => {
    if (read('ptt:mode')) return
    mode = sysMode(); applyMode(); modeSubs.forEach((f) => f())
  })
}
export const modePref = {
  get: () => mode,
  set(m: Mode) { mode = m; write('ptt:mode', m); applyMode(); modeSubs.forEach((f) => f()) },
}
export function useMode() {
  return useSyncExternalStore((f) => { modeSubs.add(f); return () => { modeSubs.delete(f) } }, () => mode, () => 'night' as Mode)
}

export function useSoundPref() {
  return useSyncExternalStore((f) => { subs.add(f); return () => { subs.delete(f) } }, () => soundOn)
}

export function useMedia(q: string) {
  const [m, setM] = useState(() => typeof window !== 'undefined' && window.matchMedia(q).matches)
  useEffect(() => { const mq = window.matchMedia(q); const f = () => setM(mq.matches); mq.addEventListener('change', f); return () => mq.removeEventListener('change', f) }, [q])
  return m
}
export const reducedMotion = () => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
export const useReducedMotion = () => useMedia('(prefers-reduced-motion: reduce)')

export type Device = 'desktop' | 'tablet' | 'phone'
/** 依「主要輸入方式」與寬度判斷：有滑鼠＝電腦；觸控且寬 ≥ 768＝平板；其他＝手機。
 *  有觸控螢幕的筆電、會自稱有滑鼠的手機：看最近一次是用手指還是滑鼠 */
export function useDevice(): Device {
  const fine = useMedia('(hover: hover) and (pointer: fine)')
  const wide = useMedia('(min-width: 768px)')
  const finger = useFinger()
  return fine && !finger ? 'desktop' : wide ? 'tablet' : 'phone'
}
