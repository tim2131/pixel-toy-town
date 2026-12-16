// 主題館場景畫布：頁首循環背景（HallHero）與進館開場動畫（HallIntro）
import { useEffect, useRef, useState } from 'react'
import type { Hall } from '@ptt/shared'
import { INTRO_MS } from './scenes'
import { kaijuRealHero, kaijuRealIntro, makeLayers } from './kaijuReal'
import { createMecha } from './mechaArt'
import { createSpace } from './spaceArt'
import { createGacha } from './gachaArt'
import { modePref, reducedMotion, useMode } from '../lib/prefs'
import { sfx } from '../lib/sound'

/** 四館都用高解析度畫布，各自一種畫風（首頁地圖才是 8-bit） */
const ART = { mecha: createMecha, space: createSpace, gacha: createGacha }

interface Painter { draw: (t: number, k?: number) => void }

function setup(c: HTMLCanvasElement, hall: Hall, cssW: number, cssH: number, mode: 'hero' | 'intro'): Painter {
  const ctx = c.getContext('2d')!
  // 開場是全螢幕、只播幾秒，可以清楚一點；頁首循環背景解析度壓低省電
  const dpr = Math.min(window.devicePixelRatio || 1, mode === 'intro' ? 1.5 : 1.25)
  c.width = Math.round(cssW * dpr); c.height = Math.round(cssH * dpr)
  c.style.imageRendering = 'auto'
  if (hall === 'kaiju') {
    const L = makeLayers(cssW, cssH, dpr)
    return {
      draw: (t, k = 0) => {
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
        if (mode === 'intro') kaijuRealIntro(ctx, L, k, t); else kaijuRealHero(ctx, L, t)
      },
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
    let raf = 0, visible = true, last = 0
    const still = reducedMotion()
    const resize = () => {
      const r = c.parentElement!.getBoundingClientRect()
      painter = setup(c, hall, Math.max(1, r.width), Math.max(1, r.height), 'hero')
      painter.draw(still ? 4000 : performance.now())
    }
    const ro = new ResizeObserver(resize); ro.observe(c.parentElement!)
    const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting }); io.observe(c)
    const loop = (now: number) => {
      raf = requestAnimationFrame(loop)
      if (still || !visible || document.hidden || !painter) return
      if (now - last < 33) return // 30fps 就很順，省電
      last = now
      painter.draw(now)
    }
    raf = requestAnimationFrame(loop)
    return () => { cancelAnimationFrame(raf); ro.disconnect(); io.disconnect() }
  }, [hall, mode])
  return <canvas ref={ref} className={`hall-scene ${className}`} aria-hidden />
}

const seenKey = (h: Hall) => `ptt:intro:${h}`

/** 進館開場：第一次完整播放；同一次瀏覽再進來播短版；任何鍵或點擊略過 */
export function HallIntro({ hall, onDone }: { hall: Hall; onDone: () => void }) {
  const ref = useRef<HTMLCanvasElement>(null)
  const [leaving, setLeaving] = useState(false)
  const done = useRef(false)
  // 看過完整版沒有：只在一開始讀一次，播完才寫入（避免開發模式重跑 effect 時誤判）
  const [seen] = useState(() => { try { return sessionStorage.getItem(seenKey(hall)) === '1' } catch { return false } })
  useEffect(() => {
    const c = ref.current
    if (!c) return
    const total = INTRO_MS[hall] * (seen ? 0.45 : 1)
    const startK = seen ? 0.42 : 0
    const painter = setup(c, hall, window.innerWidth, window.innerHeight, 'intro')
    const t0 = performance.now()
    let raf = 0, cue = 0
    const finish = () => {
      if (done.current) return
      done.current = true
      try { sessionStorage.setItem(seenKey(hall), '1') } catch { /* 忽略 */ }
      setLeaving(true)
      setTimeout(onDone, hall === 'kaiju' ? 900 : 320)
    }
    const loop = (now: number) => {
      const k = startK + ((now - t0) / total) * (1 - startK)
      painter.draw(now, Math.min(1, k))
      // 音效時間點
      if (hall === 'kaiju' && cue === 0 && k > 0.22) { cue = 1; sfx('roar') }
      if (hall === 'kaiju' && cue === 1 && k > 0.5) { cue = 2; sfx('stomp') }
      if (hall !== 'kaiju' && cue === 0 && k > 0.5) { cue = 1; sfx(hall === 'mecha' ? 'laser' : hall === 'space' ? 'launch' : 'pop') }
      if (k >= 1) { finish(); return }
      raf = requestAnimationFrame(loop)
    }
    raf = requestAnimationFrame(loop)
    const skip = () => { cancelAnimationFrame(raf); finish() }
    window.addEventListener('keydown', skip)
    return () => { cancelAnimationFrame(raf); window.removeEventListener('keydown', skip) }
  }, [hall, onDone, seen])
  return (
    <div className={`hall-intro intro-${hall}${leaving ? ' leaving' : ''}`} onClick={() => { if (!done.current) { done.current = true; setLeaving(true); setTimeout(onDone, 320) } }} role="presentation">
      <canvas ref={ref} aria-hidden />
      <button type="button" className="intro-skip" onClick={(e) => { e.stopPropagation(); if (!done.current) { done.current = true; setLeaving(true); setTimeout(onDone, 320) } }}>略過 ▶▶</button>
    </div>
  )
}

export const shouldPlayIntro = () => !reducedMotion()
