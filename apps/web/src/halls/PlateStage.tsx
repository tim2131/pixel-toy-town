// 機甲館、太空館、扭蛋館的頁首與開場：Blender 在同一個場景、同一組燈光下算好的實景圖（主體與背景質感一致）
// - 每館四張同角度的圖：dark（全暗）、half（第一道光）、full（全亮）、eye（主體的燈亮起，只裁有變化的那一小塊）
// - 頁首：full 當底，上面疊會動的細節（各館不同：警示燈、霧、浮塵／星星、衛星、陽光／霓虹、跑馬燈閃光）
// - 開場：dark → half → full → eye，鏡頭同時慢慢推近；全部是 CSS 動畫（透明度與縮放），交給瀏覽器的合成執行緒處理；
//   不用 mix-blend-mode（混合模式每格都要多畫一次整個畫面，手機會掉格）
// 機甲館機體改作自〈Light Assault Mech〉by Lagst（CC BY 4.0）；三個場景與火箭、扭蛋機都是原創
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { whenBooted } from '../components/Boot'
import { sfx, type Sfx } from '../lib/sound'

export type PlateHall = 'mecha' | 'space' | 'gacha'
export const isPlateHall = (h: string): h is PlateHall => h === 'mecha' || h === 'space' || h === 'gacha'

const SIZES = [800, 1280, 1920] as const
const set = (h: PlateHall, n: string) => ({ src: `/${h}/${n}-1280.webp`, srcSet: SIZES.map((w) => `/${h}/${n}-${w}.webp ${w}w`).join(', '), sizes: '100vw' })
/** 開場是全螢幕 cover：圖的實際寬度 = max(視窗寬, 視窗高 × 16/9)。直接指定預先解碼好的那個尺寸（不用 srcset），
 *  不然手機直式時瀏覽器會照 100vw 挑小一號的圖，又要重新下載、解碼一次 */
function introSize() {
  const w = Math.max(window.innerWidth, window.innerHeight * (16 / 9)) * Math.min(2, window.devicePixelRatio || 1)
  return SIZES.find((s) => s >= w * 0.9) ?? 1920
}
const fixed = (h: PlateHall, n: string, size: number) => ({ src: `/${h}/${n}-${size}.webp` })

/** 浮塵：位置在光柱裡，各自不同的速度 */
const motes = (n: number, x0: number, xr: number, y0: number, yr: number) =>
  Array.from({ length: n }, (_, i) => ({ x: x0 + ((i * 37) % xr), y: y0 + ((i * 53) % yr), d: 7 + (i % 5) * 1.7, s: -((i * 1.3) % 9) }))
const DUST = { mecha: motes(14, 56, 26, 18, 58), space: motes(12, 36, 30, 46, 40), gacha: motes(12, 30, 50, 20, 50) }
/** 太空館窗外會閃的星星：位置取自算圖裡真的星星（避開火箭、塔架、窗框），前四顆最亮的帶光芒 */
const STARS = ([[59.53, 28.43], [56.3, 26.57], [61.41, 38.61], [43.18, 38.7], [75.94, 33.7], [50.1, 28.33], [48.44, 45.56], [47.92, 31.76], [43.54, 28.7], [41.93, 23.15], [54.06, 33.15], [74.95, 39.72], [55.99, 40.46], [57.08, 34.17]] as const)
  .map(([x, y], i) => ({ x, y, d: 2.2 + (i % 4) * 0.9, s: -((i * 0.7) % 3), b: i < 4 }))
/** 扭蛋館的閃光：大扭蛋機球罩邊緣和鍍鉻飾條上（位置取自算圖） */
const SPARK = ([[57.5, 26], [76, 21], [56.5, 47], [77.5, 44], [63, 16.5], [70.5, 55.5], [78.5, 60]] as const)
  .map(([x, y], i) => ({ x, y, d: 2.6 + (i % 3) * 0.8, s: -((i * 0.9) % 3) }))

function Extras({ hall, p }: { hall: PlateHall; p: string }) {
  const dust = <span className={`${p}-dust`}>{DUST[hall].map((d, i) => <b key={i} style={{ left: `${d.x}%`, top: `${d.y}%`, animationDuration: `${d.d}s`, animationDelay: `${d.s}s` }} />)}</span>
  if (hall === 'mecha') return <><i className={`${p}-beacon`} /><i className={`${p}-beacon b2`} /><i className={`${p}-haze`} />{dust}</>
  if (hall === 'space') return (
    <>
      <span className={`${p}-stars`}>{STARS.map((s, i) => <b key={i} className={s.b ? 'big' : undefined} style={{ left: `${s.x}%`, top: `${s.y}%`, animationDuration: `${s.d}s`, animationDelay: `${s.s}s` }} />)}</span>
      {p === 'ps' && <span className="ps-sat"><i /></span>}
      <i className={`${p}-sun`} />
      <i className={`${p}-beacon`} />
      {dust}
    </>
  )
  return (
    <>
      <i className={`${p}-neon`} />
      <span className={`${p}-spark`}>{SPARK.map((s, i) => <b key={i} style={{ left: `${s.x}%`, top: `${s.y}%`, '--dur': `${s.d}s`, '--d': `${s.s}s`, '--i': i } as CSSProperties} />)}</span>
      {dust}
    </>
  )
}

/** 機甲館頁首：每次進館都播「出庫＋開火」影片（線纜脫離收回、夾臂退開、往前走兩步、轉身舉砲開火），播完停在 end-* 那組圖上；
 *  之後每隔幾秒從待命姿勢再開一次火，點機甲也會開火。畫面捲走或切到別的分頁時不播 */
const FIRE_FROM = 80 / 24      // 影片裡「走完站定、還沒舉砲」那一格：跟最後一格同姿勢，從這裡重播接得起來
const FIRE_EVERY = 3000      // 收砲後停這麼久再開下一次火（毫秒）
function walkWanted() {
  if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return false
  const c = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection
  return !c?.saveData
}
function Walk({ play, onBusy }: { play: boolean; onBusy: (busy: boolean) => void }) {
  const v = useRef<HTMLVideoElement>(null)
  const [state, setState] = useState<'wait' | 'run' | 'rest' | 'off'>('wait')
  const st = useRef(state); st.current = state
  const busy = useRef(onBusy); busy.current = onBusy
  useEffect(() => {
    const el = v.current; if (!el || !play || st.current !== 'wait') return
    setState('run')
    el.play().catch(() => { setState('off'); busy.current(false) })   // 不能自動播放（省電模式等）：直接停在最後畫面
  }, [play])
  const fire = useRef(() => {})
  fire.current = () => {
    const el = v.current; if (!el || st.current !== 'rest') return
    st.current = 'run'
    const go = () => { setState('run'); busy.current(true); el.play().catch(() => { setState('off'); busy.current(false) }) }
    el.addEventListener('seeked', go, { once: true })   // 等畫面真的跳到待命那一格才顯示，不會閃到別的姿勢
    el.currentTime = FIRE_FROM
  }
  useEffect(() => {
    if (state !== 'rest') return
    const el = v.current; let near = true
    const io = el && 'IntersectionObserver' in window ? new IntersectionObserver(([e]) => { near = !!e?.isIntersecting }, { threshold: 0.35 }) : null
    if (el) io?.observe(el)
    const t = window.setInterval(() => { if (near && !document.hidden) fire.current() }, FIRE_EVERY)
    // 點機甲開火：場景在文字底下收不到點擊，所以掛在整個頁首上，用機甲在畫面裡的範圍判斷（按鈕、連結照常運作）
    const hero = el?.closest<HTMLElement>('.hall-hero')
    const hit = (e: MouseEvent) => {
      const b = el?.getBoundingClientRect()
      if (!b || (e.target as Element).closest('a, button, input, select, p, h1')) return
      const x = (e.clientX - b.left) / b.width, y = (e.clientY - b.top) / b.height
      if (x > 0.5 && x < 0.86 && y > 0.04) fire.current()
    }
    hero?.addEventListener('click', hit)
    return () => { window.clearInterval(t); io?.disconnect(); hero?.removeEventListener('click', hit) }
  }, [state])
  return (
    <video ref={v} className={`ps-walk${state === 'rest' || state === 'off' ? ' done' : ''}`} muted playsInline preload="auto" disablePictureInPicture
      poster="/mecha/walk-poster.webp" onEnded={() => { setState('rest'); busy.current(false) }} onError={() => { setState('off'); busy.current(false) }} aria-hidden tabIndex={-1}>
      {/* WebM（VP9）比較小，支援的瀏覽器先用；舊版 iOS 退回 MP4（H.264） */}
      <source src="/mecha/walk-720.webm?v=2" type="video/webm" />
      <source src="/mecha/walk-720.mp4?v=2" type="video/mp4" />
    </video>
  )
}

function Layers({ hall, size, play }: { hall: PlateHall; size?: number; play?: boolean }) {
  const intro = size != null
  const p = intro ? 'pi' : 'ps'
  const src = (n: string) => (intro ? fixed(hall, n, size) : set(hall, n))
  // 機甲館頁首用出庫後的位置（end-*）；開場、其他館照舊
  const hn = (n: string) => (!intro && hall === 'mecha' ? 'end-' + n : n)
  const [walk] = useState(() => !intro && hall === 'mecha' && walkWanted())
  const [busy, setBusy] = useState(walk)
  return (
    <div className={`${p}-frame`}>
      {intro && <img className="pi-dark" {...src('dark')} alt="" decoding="async" />}
      {intro && <img className="pi-half" {...src('half')} alt="" decoding="async" />}
      <img className={`${p}-base`} {...src(hn('full'))} alt="" decoding="async" fetchPriority={intro ? 'auto' : 'high'} />
      {/* 主體的燈：同一個場景多開燈算的裁切小圖，疊在原位淡入淡出（一般混合）。檔名跟著底圖的尺寸，srcset 寫法一樣，瀏覽器就會挑到同一級 */}
      <img className={`${p}-eye`} {...src(hn('eye'))} alt="" decoding="async" />
      {!intro && hall === 'mecha' && <img className="ps-flicker" {...set(hall, hn('dark'))} alt="" decoding="async" loading="lazy" />}
      {walk && <Walk play={!!play} onBusy={setBusy} />}
      {/* 感測器眼的光暈：影片沒在播的時候才出現，跟眼睛同一個呼吸節奏 */}
      {!intro && hall === 'mecha' && !busy && <i className="ps-glow" />}
      <Extras hall={hall} p={p} />
    </div>
  )
}

/** 頁首的實景（取代畫布版） */
export function PlateScene({ hall, play = true }: { hall: PlateHall; play?: boolean }) {
  return <div className={`plate-stage hall-scene is-${hall}`} aria-hidden><Layers hall={hall} play={play} /></div>
}

const HUD: Record<PlateHall, [string, string]> = {
  mecha: ['HANGAR 07', 'SYSTEM BOOT'],
  space: ['ORBIT STATION', 'SUNRISE · BAY 3'],
  gacha: ['GACHA PARLOR', 'NOW OPEN'],
}
const INTRO = 3200
const SHORT = 1500
/** 音效（預設關閉，開了才會響）：對齊開場的節拍（毫秒，完整版時間軸；短版從 1.7 秒開始） */
const CUES: Record<PlateHall, [number, Sfx][]> = {
  mecha: [[700, 'select'], [1540, 'door'], [1990, 'laser']],
  space: [[450, 'launch'], [1620, 'door'], [2040, 'confirm']],
  gacha: [[590, 'pop'], [1480, 'door'], [1990, 'coin']],
}

/** 預先把開場要用的圖解碼好才開始播：不會播到一半圖才跑出來 */
function preload(hall: PlateHall, size: number): Promise<void> {
  const files = ['dark', 'half', 'full', 'eye'].map((n) => `/${hall}/${n}-${size}.webp`)
  if (hall === 'mecha') files.push('/mecha/walk-poster.webp')
  return Promise.all(files.map((f) => { const i = new Image(); i.src = f; return i.decode().catch(() => {}) })).then(() => {})
}
const frame = () => new Promise<void>((r) => requestAnimationFrame(() => requestAnimationFrame(() => r())))

/** 進館開場：第一次完整版（3.2 秒），同一次瀏覽再進來播短版；任何鍵或點擊略過。
 *  等圖解碼好、底下的商品頁也排版完（pageReady）才開始播，最多等 3.5 秒：播放時主執行緒是空的，第一格就不會掉 */
export function PlateIntro({ hall, onDone, onReveal, pageReady = true }: { hall: PlateHall; onDone: () => void; onReveal?: () => void; pageReady?: boolean }) {
  const seenKey = `ptt:intro:${hall}`
  const [seen] = useState(() => { try { return sessionStorage.getItem(seenKey) === '1' } catch { return false } })
  const [size] = useState(introSize)
  const [phase, setPhase] = useState<'load' | 'play' | 'leaving'>('load')
  const cb = useRef({ onDone, onReveal }); cb.current = { onDone, onReveal }
  const ready = useRef(pageReady); ready.current = pageReady
  const page = useRef<() => void>(() => {})
  useEffect(() => { if (pageReady) page.current() }, [pageReady])
  const done = useRef(false)
  const stop = useRef<() => void>(() => {})
  useEffect(() => {
    const timers: number[] = []
    const leave = () => {
      if (done.current) return
      done.current = true
      try { sessionStorage.setItem(seenKey, '1') } catch { /* 忽略 */ }
      cb.current.onReveal?.()
      setPhase('leaving')
      timers.push(window.setTimeout(() => cb.current.onDone(), 520))
    }
    stop.current = leave
    let alive = true
    const pageDone = new Promise<void>((r) => { if (ready.current) r(); else page.current = r })
    const cap = new Promise<void>((r) => timers.push(window.setTimeout(r, 3500)))
    void Promise.all([whenBooted, Promise.race([Promise.all([preload(hall, size), pageDone]), cap])]).then(frame).then(() => {
      if (!alive || done.current) return
      setPhase('play')
      timers.push(window.setTimeout(leave, seen ? SHORT : INTRO))
      const skip = seen ? INTRO - SHORT : 0
      for (const [at, s] of CUES[hall]) if (at >= skip) timers.push(window.setTimeout(() => { if (!done.current) sfx(s) }, at - skip))
    })
    const key = () => leave()
    window.addEventListener('keydown', key)
    return () => { alive = false; timers.forEach(clearTimeout); window.removeEventListener('keydown', key) }
  }, [seen, size, hall, seenKey])
  const [a, b] = HUD[hall]
  const hud: ReactNode = <div className="pi-hud" aria-hidden><span>{a}</span><b>{b}</b><i><em /></i></div>
  return (
    <div className={`hall-intro intro-${hall} plate-intro is-${hall} ${phase}${seen ? ' short' : ''}`} onClick={() => stop.current()} role="presentation">
      <Layers hall={hall} size={size} />
      {hud}
      {phase !== 'leaving' && <button type="button" className="intro-skip" onClick={(e) => { e.stopPropagation(); stop.current() }}>略過 ▶▶</button>}
    </div>
  )
}
