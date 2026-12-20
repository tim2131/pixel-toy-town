// 主題館場景畫布：頁首循環背景（HallHero）與進館開場動畫（HallIntro）
import { useEffect, useRef, useState } from 'react'
import type { Hall } from '@ptt/shared'
import { INTRO_MS } from './scenes'
import { whenBooted } from '../components/Boot'
import { holdKaijuDecode, kaijuSpriteSettled, loadKaijuRoar, loadKaijuSprite, loadKaijuTail, releaseKaijuTail } from './kaijuSprite'
import { kaijuRealHero, kaijuRealIntro, kaijuRealOutro, makeLayers, markReveal, setKaijuDay } from './kaijuReal'
import { createMecha } from './mechaArt'
import { createSpace } from './spaceArt'
import { createGacha } from './gachaArt'
import { modePref, reducedMotion, useMode } from '../lib/prefs'
import { sfx } from '../lib/sound'

/** 四館都用高解析度畫布，各自一種畫風（首頁地圖才是 8-bit） */
const ART = { mecha: createMecha, space: createSpace, gacha: createGacha }

interface Painter { draw: (t: number, k?: number) => void; outro?: (t: number, p: number) => void }

/** 開場播放中：頁首的循環場景先暫停，兩張畫布不要搶效能（開場才會順） */
let introBusy = false
/**
 * 開場畫面「靜止」的時候（還在等影格、或最後整片霧白蓋滿）：頁首場景趁這時先畫第一格，
 * 把城市、房子、調色這些很重的快取先建好；不然收尾一開始才建，粉塵散開的那一刻會頓一下
 */
let introStill = false

function setup(c: HTMLCanvasElement, hall: Hall, cssW: number, cssH: number, mode: 'hero' | 'intro'): Painter {
  const ctx = c.getContext('2d')!
  // 開場是全螢幕、只播幾秒，可以清楚一點；頁首循環背景解析度壓低省電。
  // 怪獸館有老新聞片的顆粒和霧，高解析度看不出差別，固定 1 倍；畫布總像素也設上限（大螢幕不會拖慢電腦）
  const cap = hall === 'kaiju' ? 1 : mode === 'intro' ? 1.5 : 1.25
  const dpr = Math.min(window.devicePixelRatio || 1, cap, Math.sqrt(1_600_000 / Math.max(1, cssW * cssH)))
  c.width = Math.round(cssW * dpr); c.height = Math.round(cssH * dpr)
  c.style.imageRendering = 'auto'
  if (hall === 'kaiju') {
    setKaijuDay(modePref.get() === 'day')
    const L = makeLayers(cssW, cssH, dpr)
    return {
      draw: (t, k = 0) => {
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
        if (mode === 'intro') kaijuRealIntro(ctx, L, k, t); else kaijuRealHero(ctx, L, t)
      },
      outro: (t, p) => { ctx.setTransform(dpr, 0, 0, dpr, 0, 0); kaijuRealOutro(ctx, L, p, t) },
    }
  }
  const art = ART[hall](cssW, cssH, modePref.get() === 'night')
  return {
    draw: (t, k = 0) => {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      if (mode === 'intro') art.intro(ctx, k, t); else art.hero(ctx, t)
    },
  }
}

/** 頁首的循環場景：不在畫面上或分頁隱藏時暫停；減少動態時只畫一格 */
export function HallScene({ hall, className = '' }: { hall: Hall; className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null)
  const mode = useMode()
  useEffect(() => {
    const c = ref.current
    if (!c) return
    let painter: Painter | null = null
    let raf = 0, visible = true, last = 0, warm = false, stillDone = false
    const still = reducedMotion()
    const resize = () => {
      // 量畫布自己的大小（手機上畫布只是頁首上方的一條橫幅，不是整個頁首）
      const r = c.getBoundingClientRect()
      painter = setup(c, hall, Math.max(1, r.width), Math.max(1, r.height), 'hero')
      warm = false; stillDone = false
      // 開場正在播：先不要畫（第一格很重，會讓開場頓一下），等開場畫面靜止時再畫
      if (introBusy && !still) return
      painter.draw(still ? 4000 : performance.now()); warm = true
    }
    const ro = new ResizeObserver(resize); ro.observe(c)
    // 畫布被瀏覽器清空又恢復（記憶體吃緊）：恢復後是全透明的，馬上重畫一格（減少動態只畫一格的情況也補回來）
    const restored = () => { warm = false; stillDone = false; if (painter && (!introBusy || still)) { painter.draw(still ? 4000 : performance.now()); warm = true; stillDone = still } }
    c.addEventListener('contextrestored', restored)
    const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting }); io.observe(c)
    const loop = (now: number) => {
      raf = requestAnimationFrame(loop)
      // 減少動態：只畫一格；怪獸館等巨獸影格下載完再補畫一次（不然那一格沒有巨獸）
      if (still) { if (painter && !stillDone && (hall !== 'kaiju' || kaijuSpriteSettled())) { painter.draw(4000); stillDone = true } return }
      if (painter && !warm && introBusy && introStill) { painter.draw(now); warm = true; return }
      if (still || !visible || document.hidden || !painter || introBusy) return
      warm = true
      if (now - last < 33) return // 30fps 就很順，省電
      last = now
      painter.draw(now)
    }
    raf = requestAnimationFrame(loop)
    return () => { cancelAnimationFrame(raf); ro.disconnect(); io.disconnect(); c.removeEventListener('contextrestored', restored) }
  }, [hall, mode])
  return <canvas ref={ref} className={`hall-scene ${className}`} aria-hidden />
}

const seenKey = (h: Hall) => `ptt:intro:${h}`

/** 收尾（粉塵散開、露出網頁）的長度；只有怪獸館有 */
const OUTRO_MS: Partial<Record<Hall, number>> = { kaiju: 1800 }

/**
 * 進館開場：第一次完整播放；同一次瀏覽再進來播短版；任何鍵或點擊略過。
 * 怪獸館播完不是整片淡出，而是畫布變透明、粉塵一團團散開，網頁和巨獸從塵裡露出來（onReveal 通知頁面開始進場動畫）。
 */
export function HallIntro({ hall, onDone, onReveal, pageReady = true }: { hall: Hall; onDone: () => void; onReveal?: () => void; pageReady?: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null)
  const [phase, setPhase] = useState<'play' | 'clearing' | 'leaving'>('play')
  const done = useRef(false)
  const cb = useRef({ onDone, onReveal }); cb.current = { onDone, onReveal }
  // 怪獸館：底下的商品頁還沒載完就先不要開始播（資料一到、整頁商品一起畫出來會讓開場頓一下），最多等 3.5 秒
  const page = useRef(pageReady); page.current = pageReady
  // 看過完整版沒有：只在一開始讀一次，播完才寫入（避免開發模式重跑 effect 時誤判）
  const [seen] = useState(() => { try { return sessionStorage.getItem(seenKey(hall)) === '1' } catch { return false } })
  const stop = useRef<() => void>(() => {})
  useEffect(() => {
    const c = ref.current
    if (!c) return
    // 看過的話播短版：怪獸館從巨獸的腿浮現前開始（踩地、甩尾一定看得到）；其他館從中段開始
    const startK = seen ? (hall === 'kaiju' ? 0.15 : 0.26) : 0
    const total = INTRO_MS[hall] * (1 - startK)
    const painter = setup(c, hall, window.innerWidth, window.innerHeight, 'intro')
    const outMs = painter.outro ? OUTRO_MS[hall] ?? 0 : 0
    // 等 LOADING 畫面結束、怪獸館再等開場掃尾的影格載好（最多 6 秒）才開始計時
    let t0 = 0, ready = false
    // 怪獸館再等開場掃尾＋咆哮的影格都解好（最多 6 秒）：播放中不再解碼，第一次進館也不會卡
    const waits: Promise<unknown>[] = [whenBooted]
    if (hall === 'kaiju') { loadKaijuSprite(); waits.push(Promise.race([Promise.all([loadKaijuTail(), loadKaijuRoar()]), new Promise((r) => setTimeout(r, 6000))])) }
    // 一等到就先暫停影格解碼（開場馬上要開始播），收尾時再恢復
    void Promise.all(waits).then(() => { ready = true; if (hall === 'kaiju' && !done.current) holdKaijuDecode(true) })
    const mountAt = performance.now()
    let raf = 0, cue = 0, outAt = 0
    introBusy = true
    const remember = () => { try { sessionStorage.setItem(seenKey(hall), '1') } catch { /* 忽略 */ } }
    // 直接結束（略過、或沒有收尾的館）：整層淡出
    const leave = () => {
      if (done.current) return
      done.current = true; introBusy = false; introStill = false; holdKaijuDecode(false); remember()
      cancelAnimationFrame(raf)
      if (!outAt) { markReveal(performance.now()); cb.current.onReveal?.() }
      setPhase('leaving')
      setTimeout(() => { if (hall === 'kaiju') releaseKaijuTail(); cb.current.onDone() }, 320)
    }
    stop.current = leave
    const loop = (now: number) => {
      raf = requestAnimationFrame(loop)
      if (outAt) {
        const p = (now - outAt) / outMs
        if (p >= 1) { cancelAnimationFrame(raf); done.current = true; if (hall === 'kaiju') releaseKaijuTail(); cb.current.onDone(); return }
        painter.outro!(now, p)
        return
      }
      if (!ready || (hall === 'kaiju' && !page.current && now - mountAt < 3500)) { introStill = true; painter.draw(now, startK); return }
      if (!t0) { t0 = now; if (hall === 'kaiju') holdKaijuDecode(true); performance.mark?.(`intro-start-${hall}`) }
      const k = startK + (now - t0) / total
      // 最後整片霧白蓋滿的那一小段，畫面不會動：頁首場景可以趁這時暖身
      introStill = k > 0.985
      painter.draw(now, Math.min(1, k))
      // 音效時間點
      if (hall === 'kaiju' && cue === 0 && k > 0.22) { cue = 1; sfx('roar') }
      if (hall === 'kaiju' && cue === 1 && k > 0.5) { cue = 2; sfx('stomp') }
      if (hall !== 'kaiju' && cue === 0 && k > 0.5) { cue = 1; sfx(hall === 'mecha' ? 'laser' : hall === 'space' ? 'launch' : 'pop') }
      if (k < 1) return
      if (!outMs) { leave(); return }
      // 進入收尾：頁首場景恢復播放，巨獸同時開始咆哮
      outAt = now; introBusy = false; introStill = false; holdKaijuDecode(false); remember(); performance.mark?.(`intro-outro-${hall}`)
      // 收尾只畫粉塵：開場掃尾的影格（一百多 MB）現在就釋放，不要跟頁首巨獸搶記憶體（吃緊時畫布會被清空、閃一下）
      if (hall === 'kaiju') releaseKaijuTail()
      markReveal(now); cb.current.onReveal?.()
      setPhase('clearing')
    }
    raf = requestAnimationFrame(loop)
    const skip = () => leave()
    window.addEventListener('keydown', skip)
    return () => { cancelAnimationFrame(raf); introBusy = false; introStill = false; holdKaijuDecode(false); window.removeEventListener('keydown', skip) }
  }, [hall, seen])
  return (
    <div className={`hall-intro intro-${hall} ${phase}`} onClick={() => stop.current()} role="presentation">
      <canvas ref={ref} aria-hidden />
      {phase === 'play' && <button type="button" className="intro-skip" onClick={(e) => { e.stopPropagation(); stop.current() }}>略過 ▶▶</button>}
    </div>
  )
}

export const shouldPlayIntro = () => !reducedMotion()
