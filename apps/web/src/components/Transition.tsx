// 換頁轉場：像素方塊溶解蓋滿畫面 → 換頁 → 再溶解打開；可帶一行字（例如「怪獸館・廢墟劇場」）與皮可飛過
import { createContext, useCallback, useContext, useRef, useState, type ReactNode } from 'react'
import { Link, useNavigate, type LinkProps } from 'react-router'
import { reducedMotion } from '../lib/prefs'
import { sfx } from '../lib/sound'
import { picoUrl, playerUrl } from '../pixel/sprites'

interface Opts { label?: string; sub?: string; color?: string; withPico?: boolean }
const C = createContext<(to: string, o?: Opts) => void>(() => {})

const BLOCK = 24
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms))

export function TransitionProvider({ children }: { children: ReactNode }) {
  const nav = useNavigate()
  const cv = useRef<HTMLCanvasElement>(null)
  const busy = useRef(false)
  const [show, setShow] = useState<Opts | null>(null)

  const dissolve = useCallback(async (cover: boolean, color: string, ms: number) => {
    const c = cv.current
    if (!c) return
    const w = (c.width = Math.ceil(window.innerWidth / BLOCK)), h = (c.height = Math.ceil(window.innerHeight / BLOCK))
    const ctx = c.getContext('2d')!
    const cells = Array.from({ length: w * h }, (_, i) => i)
    // 依距離中心加一點亂數排序，看起來像從中間擴散
    const order = cells.map((i) => ({ i, k: Math.hypot((i % w) - w / 2, Math.floor(i / w) - h / 2) / Math.hypot(w / 2, h / 2) + Math.random() * 0.6 })).sort((a, b) => a.k - b.k)
    ctx.fillStyle = color
    if (!cover) ctx.fillRect(0, 0, w, h)
    const steps = 14
    for (let s = 1; s <= steps; s++) {
      const n = Math.floor((order.length * s) / steps)
      for (let j = Math.floor((order.length * (s - 1)) / steps); j < n; j++) {
        const i = order[cover ? j : j].i
        if (cover) ctx.fillRect(i % w, Math.floor(i / w), 1, 1); else ctx.clearRect(i % w, Math.floor(i / w), 1, 1)
      }
      await wait(ms / steps)
    }
  }, [])

  const go = useCallback(async (to: string, o: Opts = {}) => {
    if (busy.current) return
    if (reducedMotion()) { nav(to); window.scrollTo(0, 0); return }
    busy.current = true
    const color = o.color ?? '#1a1033'
    setShow(o)
    sfx('door')
    await wait(16)
    await dissolve(true, color, 320)
    if (o.label) await wait(o.withPico ? 750 : 450)
    nav(to)
    window.scrollTo(0, 0)
    await wait(60)
    await dissolve(false, color, 320)
    setShow(null)
    busy.current = false
  }, [dissolve, nav])

  return (
    <C.Provider value={go}>
      {children}
      <div className={`transition-layer${show ? ' on' : ''}`} aria-hidden={!show}>
        <canvas ref={cv} className="transition-canvas" />
        {show?.label && (
          <div className="transition-label" role="status">
            {show.withPico && <div className="transition-fly"><img src={picoUrl(6, 0)} alt="" className="fly-pico" /><img src={playerUrl(5, 'right', 0)} alt="" className="fly-player" /></div>}
            <b>{show.label}</b>{show.sub && <small>{show.sub}</small>}
          </div>
        )}
      </div>
    </C.Provider>
  )
}
/** 帶轉場的換頁 */
export const useGo = () => useContext(C)

/** 有像素轉場的連結：一般點擊走轉場，Ctrl／⌘／中鍵點擊照瀏覽器原本的行為開新分頁 */
export function GoLink({ to, by, onClick, ...rest }: Omit<LinkProps, 'to'> & { to: string; by?: Opts }) {
  const go = useGo()
  return <Link to={to} {...rest} onClick={(e) => {
    onClick?.(e)
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
    e.preventDefault(); go(to, by)
  }} />
}
