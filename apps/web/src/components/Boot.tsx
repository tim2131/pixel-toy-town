// 開場 LOADING：街機標題畫面（分數列、立體像素字、主角原地跑、NOW LOADING 進度條、CRT 掃描線）
// 進度是真的：連線資料 → 字體 → 首頁畫面；每次打開網站（含重新整理）都會出現，站內換頁不會；任意鍵或點一下可以略過
import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { reducedMotion } from '../lib/prefs'
import { sfx } from '../lib/sound'
import { picoGrid, playerGrid, spriteCanvas } from '../pixel/sprites'
import { whenSession } from '../lib/session'
import { LogoMark } from './Brand'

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

/** 立體像素字：小畫布寫字 → 往右下疊深色做厚度 → 填上橫條漸層與掃描線 → 放大不模糊 */
function drawLogo(c: HTMLCanvasElement) {
  const W = 232, H = 64
  c.width = W; c.height = H
  const g = c.getContext('2d')!
  g.imageSmoothingEnabled = false
  const text = (y: number, size: number, s: string) => { g.font = `${size}px "Press Start 2P"`; g.textAlign = 'center'; g.textBaseline = 'top'; g.fillText(s, W / 2, y) }
  const lines: [number, number, string][] = [[4, 24, '8 BIT'], [32, 22, 'TOYS']]
  // 厚度：往右下疊 6 層
  for (let d = 6; d >= 1; d--) { g.fillStyle = d > 3 ? '#2b1260' : '#4a1f8f'; for (const [y, sz, s] of lines) { g.save(); g.translate(d, d); text(y, sz, s); g.restore() } }
  // 正面：先鋪滿漸層橫條與掃描線，再用文字當遮罩（destination-in）只留下字的部分
  const face = document.createElement('canvas'); face.width = W; face.height = H
  const f = face.getContext('2d')!
  const bands = ['#ffe3f6', '#ffb3e8', '#f78ad8', '#e070de', '#bb62f2', '#9d5cf6', '#8346ec', '#c99cff']
  const band = (y0: number, h: number) => { for (let y = 0; y < h; y += 2) { f.fillStyle = bands[Math.floor((y / h) * bands.length)]; f.fillRect(0, y0 + y, W, 2) } }
  band(4, 26); band(32, 24)
  f.fillStyle = 'rgba(255,255,255,.3)'; for (let y = 1; y < H; y += 4) f.fillRect(0, y, W, 1)
  // 兩行字要先畫在同一張遮罩上，再一次套用（分兩次 destination-in 會互相清掉）
  const mask = document.createElement('canvas'); mask.width = W; mask.height = H
  const m = mask.getContext('2d')!
  m.fillStyle = '#fff'; m.textAlign = 'center'; m.textBaseline = 'top'
  m.font = '24px "Press Start 2P"'; m.fillText('8 BIT', W / 2, 4); m.font = '22px "Press Start 2P"'; m.fillText('TOYS', W / 2, 32)
  f.globalCompositeOperation = 'destination-in'
  f.drawImage(mask, 0, 0)
  g.drawImage(face, 0, 0)
}

export function Boot({ onDone }: { onDone: () => void }) {
  const logo = useRef<HTMLCanvasElement>(null)
  const [target, setTarget] = useState(8)
  const [shown, setShown] = useState(0)
  const [high, setHigh] = useState(0)
  const [frame, setFrame] = useState(0)
  const [leaving, setLeaving] = useState(false)
  const finished = useRef(false)
  const still = reducedMotion()

  const finish = () => {
    if (finished.current) return
    finished.current = true
    bootDone()
    setLeaving(true)
    window.setTimeout(onDone, still ? 0 : 300)
  }

  // 真實進度：連線（45%）→ 字體（25%）→ 首頁畫面（30%）
  useEffect(() => {
    let alive = true
    const t0 = performance.now()
    void (async () => {
      const s = await whenSession().catch(() => null)
      if (!alive) return
      setHigh(s?.visits ?? 0); setTarget(45)
      await Promise.race([Promise.all([document.fonts.load('24px "Press Start 2P"'), document.fonts.load('24px "Fusion Pixel TC"', '8 Bit 玩具')]), new Promise((r) => setTimeout(r, 1500))])
      if (!alive) return
      if (logo.current) drawLogo(logo.current)
      setTarget(70)
      await Promise.race([import('../pages/Home'), new Promise((r) => setTimeout(r, 2000))])
      if (!alive) return
      setTarget(100)
      // 最少停留一下讓人看到畫面（減少動態時不停留）；進度到 100% 後只多停 0.2 秒
      const min = still ? 0 : 900
      window.setTimeout(() => { if (alive) finish() }, Math.max(0, min - (performance.now() - t0)) + (still ? 0 : 200))
    })()
    // 上限 2.5 秒：伺服器冷啟動或網路慢時也不讓人乾等，資料在背景繼續載入
    const cap = window.setTimeout(() => { if (alive) finish() }, 2500)
    return () => { alive = false; window.clearTimeout(cap) }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // 進度條平滑追上目標；主角跑步動畫
  useEffect(() => {
    let raf = 0, last = 0
    const loop = (now: number) => {
      raf = requestAnimationFrame(loop)
      setShown((v) => (v < target ? Math.min(target, v + Math.max(1.5, (target - v) * 0.2)) : v))
      if (now - last > 140) { last = now; setFrame((n) => n + 1) }
    }
    raf = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(raf)
  }, [target])

  useEffect(() => {
    // 任意鍵略過；如果按的是方向鍵，記下來，地圖一出現人偶就照著走一步（第一下不會白按）
    const skip = (e: KeyboardEvent) => { if (DIRS[e.key]) pendingDir = DIRS[e.key]; else sfx('select'); finish() }
    window.addEventListener('keydown', skip)
    return () => window.removeEventListener('keydown', skip)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const run = spriteCanvas(`boot-pl-${frame % 2}`, () => playerGrid('right', frame % 2), 5).toDataURL()
  const pico = spriteCanvas(`boot-pico-${frame % 2}`, () => picoGrid(frame % 2), 4).toDataURL()
  const pad = (n: number) => String(n).padStart(6, '0')
  const pct = Math.round(shown)

  return createPortal(
    <div className={`boot${leaving ? ' leaving' : ''}`} onClick={finish} role="status" aria-live="polite" aria-label={`8 Bit 玩具載入中 ${pct}%`}>
      <div className="boot-score" aria-hidden>
        <span><b>1P</b>{pad(0)}</span>
        <span className="hi"><b>HIGH SCORE</b>{pad(high)}</span>
        <span><b>2P</b>{pad(0)}</span>
      </div>
      <div className="boot-center">
        <canvas ref={logo} className="boot-logo" aria-hidden />
        <p className="boot-sub">8 Bit 玩 具</p>
        <div className="boot-hero" aria-hidden>
          <img src={run} alt="" className="boot-run" style={{ transform: `translateY(${frame % 2 ? -3 : 0}px)` }} />
          <img src={pico} alt="" className="boot-pico" style={{ transform: `translateY(${Math.sin(frame / 2) * 4}px)` }} />
        </div>
        <p className="boot-text">{pct >= 100 ? 'PRESS START' : 'NOW LOADING'}<span className="boot-dots">{pct >= 100 ? '' : '.'.repeat((frame % 3) + 1)}</span></p>
        <div className="boot-bar" aria-hidden><i style={{ width: `${shown}%` }} /></div>
      </div>
      <p className="boot-foot" aria-hidden><LogoMark size={22} />© 2026 8 BIT TOYS</p>
      <span className="boot-skip" aria-hidden>點一下或按任意鍵略過</span>
    </div>,
    document.body,
  )
}
