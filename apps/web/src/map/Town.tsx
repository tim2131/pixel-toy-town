// 首頁地圖：可操控的人偶（鍵盤／點擊／觸控方向鍵）、走進建築轉場、調查彩蛋、依裝置顯示操作說明
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { HALL_INFO, STAMPS, type Hall } from '@ptt/shared'
import { adjacentProp, BUILDINGS, buildingAt, CAT, districtAt, doorAt, findPath, H, nearestWalkable, placeName, propAt, START, T, W, walkable, type Prop } from './town'
import { warmKaiju, warmKaijuWhenIdle } from '../lib/warm'
import { carOnTile, drawActors, drawGuides, makeActors, updateActors } from './actors'
import { takePendingDir } from '../components/Boot'
import { DOOR_TAG_LIFT, doorBox, drawDoors, drawSignals, renderLights, renderNight, renderStatic } from './art'
import { catGrid, picoGrid, playerGrid, spriteCanvas, type Dir } from '../pixel/sprites'
import { useGo } from '../components/Transition'
import { HALL_COLOR, usePico } from '../components/Pico'
import { modePref, prefs, reducedMotion, useDevice, useMode, type Device } from '../lib/prefs'
import { sfx } from '../lib/sound'
import { api } from '../lib/api'
import { useSession } from '../lib/session'
import { useToast } from '../lib/toast'
import { Px } from '../pixel/icons'

const STEP_MS = 150
interface Talk { lines: string[]; i: number; egg?: string }

export function Town({ onQuick }: { onQuick?: () => void } = {}) {
  const go = useGo()
  const pico = usePico()
  const device = useDevice()
  const { me } = useSession()
  const toast = useToast()
  const wrap = useRef<HTMLDivElement>(null)
  const cv = useRef<HTMLCanvasElement>(null)
  const mode = useMode()
  const staticLayer = useMemo(() => renderStatic(mode), [mode])
  // 人偶狀態放在 ref，避免每幀觸發 React 重新渲染
  const st = useRef({ x: START.x, y: START.y, fx: START.x, fy: START.y, dir: 'up' as Dir, moving: false, t0: 0, path: [] as { x: number; y: number }[], target: null as Hall | null, frame: 0, held: '' as string, picoX: START.x, picoY: START.y + 1, talkLock: false })
  const [view, setView] = useState({ scale: 2, w: 0, h: 0 })
  const cam = useRef({ x: 0, y: 0 })
  const [here, setHere] = useState(placeName(START.x, START.y))
  const [atDoor, setAtDoor] = useState<Hall | null>(null)
  const [near, setNear] = useState<Prop | null>(null)
  const [talk, setTalk] = useState<Talk | null>(null)
  const [help, setHelp] = useState(() => !prefs.seen('map-help'))
  const [pad, setPad] = useState(() => prefs.get('dpad') !== '0')
  const visible = useRef(true)

  const enter = useCallback((h: Hall) => {
    sfx('door')
    go(`/hall/${h}`, { label: `${HALL_INFO[h].name}・${HALL_INFO[h].place}`, sub: HALL_INFO[h].en, color: HALL_COLOR[h] })
  }, [go])

  const stamp = useCallback(async (code: string) => {
    if (!me) { toast({ text: '登入後就能把這個彩蛋蓋進集章冊喔！', tone: 'info', to: '/login', action: '登入' }); return }
    try {
      const r = await api.post<{ isNew: boolean; reward: { code: string } | null }>('/stamps', { code })
      if (r.isNew) { sfx('stamp'); toast({ text: `獲得集章「${STAMPS[code as keyof typeof STAMPS].label}」！`, to: '/my/stamps', action: '看集章冊' }) }
    } catch { /* 蓋章失敗不影響遊玩 */ }
  }, [me, toast])

  const investigate = useCallback((p: { say?: string[]; egg?: string } | null) => {
    if (!p?.say) return
    sfx('confirm'); st.current.talkLock = true
    setTalk({ lines: p.say, i: 0, egg: p.egg })
  }, [])

  /** 往某個格子走（點擊或觸控）；點到建築就走到門口並進去 */
  const walkTo = useCallback((tx: number, ty: number) => {
    const s = st.current
    if (s.talkLock) return
    const b = buildingAt(tx, ty)
    const target = b ? b.door : nearestWalkable(tx, ty)
    if (!target) return
    // 點到可調查物：走到旁邊後自動調查
    const p = propAt(tx, ty)
    const path = findPath(s.x, s.y, target.x, target.y)
    s.path = path; s.target = b?.id ?? null
    if (!path.length && b && s.x === b.door.x && s.y === b.door.y) enter(b.id)
    if (!path.length && p?.say) investigate(p)
    sfx('select')
  }, [enter, investigate])

  // 版面大小：所有裝置都是「鏡頭拉近、跟著人偶走」（像參考的 GBA 畫面），電腦每格 48px、手機 36px
  useEffect(() => {
    const el = wrap.current
    if (!el) return
    const parent = el.parentElement!
    const ro = new ResizeObserver(() => {
      const full = parent.clientWidth
      const hud = document.querySelector('.hud')?.clientHeight ?? 64
      // 首頁就是一個滿版的遊戲畫面：扣掉頁首（手機再扣掉底部導覽列），剛好塞滿整個視窗
      const tab = document.querySelector('.tabbar') as HTMLElement | null
      const tabH = tab && getComputedStyle(tab).display !== 'none' ? tab.offsetHeight : 0
      const scale = full < 768 ? 2.25 : full < 1100 ? 2.6 : 3
      const top = Math.max(hud, parent.getBoundingClientRect().top + window.scrollY)
      const h = Math.min(H * T * scale, Math.max(320, window.innerHeight - top - tabH))
      setView({ scale, w: Math.min(full, W * T * scale), h: Math.floor(h) })
    })
    ro.observe(parent)
    const onResize = () => { ro.unobserve(parent); ro.observe(parent) }
    window.addEventListener('resize', onResize)
    return () => { ro.disconnect(); window.removeEventListener('resize', onResize) }
  }, [])

  // 電腦網路順的話，首頁閒置幾秒就先把怪獸館開場要用的檔案抓下來（第一次進館不用等）
  useEffect(() => warmKaijuWhenIdle(), [])

  // 鍵盤操作
  useEffect(() => {
    const KEYS: Record<string, Dir> = { ArrowUp: 'up', w: 'up', W: 'up', ArrowDown: 'down', s: 'down', S: 'down', ArrowLeft: 'left', a: 'left', A: 'left', ArrowRight: 'right', d: 'right', D: 'right' }
    // 焦點在地圖裡（或頁面本身）：方向鍵、Enter 都給地圖
    const inMap = () => !!wrap.current && (wrap.current.contains(document.activeElement) || document.activeElement === document.body || document.activeElement === null)
    // 正在打字（搜尋框、表單）時不搶方向鍵；其他情況（例如剛用滑鼠點過頁首的 Logo、連結）方向鍵照樣可以走，
    // 不用先在地圖上點一下（以前焦點留在剛點的連結上，方向鍵就沒反應）
    const typing = () => { const a = document.activeElement as HTMLElement | null; return !!a && (a.tagName === 'INPUT' || a.tagName === 'TEXTAREA' || a.tagName === 'SELECT' || a.isContentEditable) }
    const down = (e: KeyboardEvent) => {
      if (document.querySelector('.pico-layer, .modal-back')) return
      if (e.altKey || e.ctrlKey || e.metaKey || typing()) return
      if (!inMap()) {
        // 焦點在頁首等其他按鈕上：只接方向鍵／WASD（Enter、空白鍵留給那個按鈕自己），並把焦點移回地圖
        const d0 = KEYS[e.key]
        if (!d0 || talk) return
        e.preventDefault(); cv.current?.focus({ preventScroll: true })
        if (help) closeHelp()
        const s0 = st.current; s0.held = d0; s0.path = []; s0.target = null
        return
      }
      const s = st.current
      if (talk) {
        if (['Enter', ' ', 'z', 'Z'].includes(e.key)) { e.preventDefault(); advanceTalk() }
        if (e.key === 'Escape') { e.preventDefault(); closeTalk() }
        return
      }
      const d = KEYS[e.key]
      // 第一次來看到操作說明時直接按方向鍵：關掉說明並開始走（不用先點滑鼠）
      if (d && help) { closeHelp() }
      if (d) { e.preventDefault(); s.held = d; s.path = []; s.target = null; return }
      if (e.key === 'Enter' || e.key === ' ' || e.key === 'z' || e.key === 'Z') {
        const door = doorAt(s.x, s.y)
        if (door) { e.preventDefault(); enter(door.id); return }
        const p = adjacentProp(s.x, s.y) ?? (Math.abs(s.x - CAT.near.x) + Math.abs(s.y - CAT.near.y) <= 1 ? CAT : null)
        if (p) { e.preventDefault(); investigate(p) }
      }
      if (e.key === '?' ) setHelp(true)
    }
    const up = (e: KeyboardEvent) => { const d = KEYS[e.key]; if (d && st.current.held === d) st.current.held = '' }
    window.addEventListener('keydown', down); window.addEventListener('keyup', up)
    return () => { window.removeEventListener('keydown', down); window.removeEventListener('keyup', up) }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [talk, enter, investigate, help])

  const advanceTalk = useCallback(() => {
    setTalk((t) => {
      if (!t) return t
      if (t.i + 1 < t.lines.length) { sfx('select'); return { ...t, i: t.i + 1 } }
      if (t.egg) void stamp(t.egg)
      st.current.talkLock = false
      return null
    })
  }, [stamp])
  const closeTalk = useCallback(() => { st.current.talkLock = false; setTalk(null) }, [])

  // 主迴圈：移動、鏡頭、繪圖（分頁隱藏或地圖不在畫面上時暫停）
  useEffect(() => {
    const c = cv.current
    if (!c || !view.w) return
    const ctx = c.getContext('2d')!
    const dpr = Math.min(2, window.devicePixelRatio || 1)
    c.width = Math.round(view.w * dpr); c.height = Math.round(view.h * dpr)
    c.style.width = `${view.w}px`; c.style.height = `${view.h}px`
    const io = new IntersectionObserver(([e]) => { visible.current = e.isIntersecting })
    io.observe(c)
    let raf = 0, lastPlace = '', lastDoor: Hall | null = null, lastNear: Prop | null = null, lastT = performance.now()
    const actors = makeActors()
    const s = st.current
    // LOADING 時按的方向鍵：地圖一出現就走一步
    const pd = takePendingDir()
    if (pd) { if (help) closeHelp(); s.held = pd; setTimeout(() => { if (s.held === pd) s.held = '' }, 140) }
    const still = reducedMotion()

    const tryStep = (now: number) => {
      let dir: Dir | '' = s.held as Dir | ''
      let next: { x: number; y: number } | undefined
      if (!dir && s.path.length) {
        next = s.path[0]
        dir = next.x > s.x ? 'right' : next.x < s.x ? 'left' : next.y > s.y ? 'down' : 'up'
      }
      if (!dir) return
      s.dir = dir
      const nx = s.x + (dir === 'right' ? 1 : dir === 'left' ? -1 : 0), ny = s.y + (dir === 'down' ? 1 : dir === 'up' ? -1 : 0)
      if (!walkable(nx, ny)) { s.path = []; return }
      // 前面那一格有車：停下來（點地圖走路的話，等車開過去再繼續走）
      if (carOnTile(actors, nx, ny)) return
      if (next) s.path.shift()
      s.fx = s.x; s.fy = s.y; s.x = nx; s.y = ny; s.moving = true; s.t0 = now; s.frame++
      if (s.frame % 2) sfx('step')
    }

    const loop = (now: number) => {
      raf = requestAnimationFrame(loop)
      if (!visible.current || document.hidden) return
      if (!s.talkLock) {
        if (s.moving && now - s.t0 >= STEP_MS) {
          s.moving = false
          if (!s.path.length && s.target) { const t = s.target; s.target = null; const b = BUILDINGS.find((x) => x.id === t)!; if (s.x === b.door.x && s.y === b.door.y) enter(t) }
        }
        if (!s.moving) tryStep(now)
      }
      const k = s.moving ? Math.min(1, (now - s.t0) / STEP_MS) : 1
      const px = (s.fx + (s.x - s.fx) * k) * T, py = (s.fy + (s.y - s.fy) * k) * T
      // 皮可跟在後面漂浮
      s.picoX += (px / T - 0.6 - s.picoX) * 0.08; s.picoY += (py / T - 0.9 - s.picoY) * 0.08

      const sc = view.scale * dpr
      const vw = c.width / sc, vh = c.height / sc
      const camX = Math.max(0, Math.min(W * T - vw, px + 8 - vw / 2)), camY = Math.max(0, Math.min(H * T - vh, py + 8 - vh / 2))
      ctx.setTransform(sc, 0, 0, sc, -Math.round(camX * sc) , -Math.round(camY * sc))
      ctx.imageSmoothingEnabled = false
      const night = modePref.get() === 'night'
      ctx.fillStyle = '#0b0716'; ctx.fillRect(camX, camY, vw, vh)
      ctx.drawImage(staticLayer, 0, 0)
      // 四館的玻璃拉門（人靠近就打開）與地墊箭頭：畫在夜色之前，晚上一樣被門口的燈照亮
      drawDoors(ctx, still ? 0 : now, s, still)
      if (night) renderNight(ctx, still ? 0 : now, W * T, H * T)
      const dt = Math.min(100, now - lastT); lastT = now
      if (!still) updateActors(actors, dt, s, now)
      drawSignals(ctx, still ? 0 : now, false)
      drawActors(ctx, actors, now, night)
      drawSignals(ctx, still ? 0 : now, true)
      drawGuides(ctx, still ? 0 : now, s)
      renderLights(ctx, still ? 0 : now, night)
      // 屋頂的貓
      ctx.drawImage(spriteCanvas(`cat${Math.floor(now / 500) % 2}`, () => catGrid(Math.floor(now / 500) % 2)), CAT.x * T + 3, CAT.y * T + 4)
      // 人偶
      const step = s.moving ? (k < 0.5 ? 1 : 0) + (s.frame % 2) * 2 : 0
      const pl = spriteCanvas(`p-${s.dir}-${step % 2}`, () => playerGrid(s.dir, step % 2))
      ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.fillRect(px + 3, py + 14, 10, 2)
      ctx.drawImage(pl, Math.round(px + 2), Math.round(py - 2 - (s.moving && step % 2 ? 1 : 0)))
      // 「你在這裡」標記：腳下光圈＋頭上跳動的箭頭，地圖縮小時也找得到人偶
      ctx.fillStyle = `rgba(255,214,0,${0.25 + 0.15 * Math.sin(now / 200)})`
      ctx.beginPath(); ctx.ellipse(px + 8, py + 15, 9, 4, 0, 0, Math.PI * 2); ctx.fill()
      if (!s.moving) {
        const ay = py - 9 + (still ? 0 : Math.round(Math.sin(now / 180) * 1.5))
        ctx.fillStyle = '#1b1726'; ctx.fillRect(px + 4, ay - 1, 9, 2); ctx.fillRect(px + 5, ay + 1, 7, 2); ctx.fillRect(px + 6, ay + 3, 5, 2)
        ctx.fillStyle = '#ffd23f'; ctx.fillRect(px + 5, ay, 7, 1); ctx.fillRect(px + 6, ay + 1, 5, 2); ctx.fillRect(px + 7, ay + 3, 3, 1)
      }
      // 皮可
      const bob = still ? 0 : Math.sin(now / 260) * 2
      ctx.drawImage(spriteCanvas(`pico${Math.floor(now / 120) % 2}`, () => picoGrid(Math.floor(now / 120) % 2)), Math.round(s.picoX * T), Math.round(s.picoY * T + bob))

      // 狀態同步到畫面（只在改變時）
      if (!s.moving) {
        const place = placeName(s.x, s.y)
        if (place !== lastPlace) { lastPlace = place; setHere(place); if (districtAt(s.x, s.y) === 'kaiju') warmKaiju() }
        const door = doorAt(s.x, s.y)?.id ?? null
        if (door !== lastDoor) { lastDoor = door; setAtDoor(door) }
        const np = adjacentProp(s.x, s.y) ?? (Math.abs(s.x - CAT.near.x) + Math.abs(s.y - CAT.near.y) <= 1 ? ({ id: 'cat', kind: 'sign', x: CAT.x, y: CAT.y, w: 1, h: 1, solid: true, say: CAT.say, egg: CAT.egg } as Prop) : null)
        if (np?.id !== lastNear?.id) { lastNear = np; setNear(np) }
      }
      if (Math.abs(camX - cam.current.x) > 0.5 || Math.abs(camY - cam.current.y) > 0.5) { cam.current = { x: camX, y: camY }; positionOverlay(camX, camY) }
    }
    const positionOverlay = (camX: number, camY: number) => {
      const o = wrap.current?.querySelector<HTMLElement>('.town-overlay')
      if (!o) return
      o.style.transform = `translate(${-camX * view.scale}px, ${-camY * view.scale}px)`
      // 量好畫面大小、對好鏡頭位置之後才顯示招牌和入口標籤（不然一載入會先在錯的位置閃一下、再跳到正確位置）
      if (view.w && !o.classList.contains('on')) o.classList.add('on')
    }
    positionOverlay(cam.current.x, cam.current.y)
    raf = requestAnimationFrame(loop)
    return () => { cancelAnimationFrame(raf); io.disconnect() }
  }, [view, staticLayer, enter])

  /** 點擊地圖：換算成格子座標 */
  const onPointer = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect()
    const x = Math.floor(((e.clientX - rect.left) / view.scale + cam.current.x) / T)
    const y = Math.floor(((e.clientY - rect.top) / view.scale + cam.current.y) / T)
    if (talk) { advanceTalk(); return }
    if (Math.abs(x - CAT.x) <= 1 && Math.abs(y - CAT.y) <= 1) { walkTo(CAT.near.x, CAT.near.y); setTimeout(() => investigate(CAT), 0); return }
    walkTo(x, y)
  }

  const nudge = (d: Dir | '') => { st.current.held = d; st.current.path = []; st.current.target = null }
  const closeHelp = () => { prefs.markSeen('map-help'); setHelp(false); cv.current?.focus() }

  return (
    <section className="town" aria-label="像素街道地圖">
      <div className="town-frame" ref={wrap} style={{ height: view.h || undefined, width: view.w || undefined }}>
        <canvas ref={cv} className="town-canvas" tabIndex={0} aria-label="地圖：用方向鍵或 WASD 移動，Enter 進入建築；也可以直接點建築" onPointerDown={onPointer} />
        {/* 建築按鈕：給滑鼠、鍵盤 Tab 與螢幕閱讀器使用，位置跟著鏡頭移動 */}
        <div className="town-overlay" style={{ width: W * T * view.scale, height: H * T * view.scale }}>
          {BUILDINGS.map((b) => (
            <button key={b.id} type="button" className={`town-bldg bldg-${b.id}`} style={{ left: b.x * T * view.scale, top: b.y * T * view.scale, width: b.w * T * view.scale, height: b.h * T * view.scale }}
              onPointerEnter={b.id === 'kaiju' ? warmKaiju : undefined} onFocus={b.id === 'kaiju' ? warmKaiju : undefined}
              onClick={() => { if (b.id === 'kaiju') warmKaiju(); walkTo(b.door.x, b.door.y - 1) }} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); e.stopPropagation(); enter(b.id) } }}
              aria-label={`${HALL_INFO[b.id].name}・${HALL_INFO[b.id].place}：${HALL_INFO[b.id].desc}。按下前往`}>
              <span className="town-sign"><b>{HALL_INFO[b.id].name}</b><small>{HALL_INFO[b.id].en}</small></span>
            </button>
          ))}
          {/* 門口上方的「入口」牌：用網站的像素字，手機也看得清楚；點擊會穿透到下面的建築按鈕 */}
          {BUILDINGS.map((b) => { const d = doorBox(b); return (
            <span key={`door-${b.id}`} className={`town-door bldg-${b.id}`} aria-hidden style={{ left: d.cx * view.scale, top: (d.top - DOOR_TAG_LIFT[b.id]) * view.scale }}>入口</span>
          ) })}
        </div>

        <div className="town-hud">
          <span className="town-here" aria-live="polite"><Px name="home" size={14} /> {here}</span>
          {onQuick && <button type="button" className="town-quick-btn" onClick={onQuick}>▶ 直接進館</button>}
          <button type="button" className="town-help-btn" onClick={() => setHelp(true)} aria-label="操作說明">?</button>
        </div>

        {atDoor && !talk && (
          <div className="town-prompt">
            <span>{HALL_INFO[atDoor].name}・{HALL_INFO[atDoor].place}</span>
            <button type="button" className="btn btn-gold" onClick={() => enter(atDoor)}>{device === 'desktop' ? '▶ 進入（Enter）' : '▶ 進入'}</button>
          </div>
        )}
        {!atDoor && near && !talk && (
          <div className="town-prompt">
            <span>{near.kind === 'guide' ? '館員好像有話要說！' : '這裡好像有什麼……'}</span>
            <button type="button" className="btn btn-primary" onClick={() => investigate(near)}>{near.kind === 'guide' ? (device === 'desktop' ? '對話（Enter）' : '對話') : device === 'desktop' ? '調查（Enter）' : '調查'}</button>
          </div>
        )}

        {talk && (
          <div className="town-talk gba-box" role="dialog" aria-live="polite" onClick={advanceTalk}>
            <p className="gba-text">{talk.lines[talk.i]}</p>
            <span className="gba-next" aria-hidden>▼</span>
            <button type="button" className="sr-only" onClick={advanceTalk}>下一句</button>
          </div>
        )}

        {device === 'tablet' && pad && !talk && (
          <div className="dpad" aria-label="方向鍵">
            {(['up', 'left', 'right', 'down'] as Dir[]).map((d) => (
              <button key={d} type="button" className={`dpad-${d}`} aria-label={{ up: '上', down: '下', left: '左', right: '右' }[d]}
                onPointerDown={(e) => { e.preventDefault(); nudge(d) }} onPointerUp={() => nudge('')} onPointerLeave={() => nudge('')} onPointerCancel={() => nudge('')}>
                {{ up: '▲', down: '▼', left: '◀', right: '▶' }[d]}
              </button>
            ))}
          </div>
        )}

        {help && <HelpPanel device={device} pad={pad} setPad={(v) => { setPad(v); prefs.set('dpad', v ? '1' : '0') }} onClose={closeHelp} onPico={() => { closeHelp(); pico.open() }} />}
      </div>

      <ul className="sr-only" aria-label="直接前往主題館">
        {BUILDINGS.map((b) => <li key={b.id}><button type="button" onClick={() => enter(b.id)}>{HALL_INFO[b.id].name}</button></li>)}
      </ul>
    </section>
  )
}

/** 操作說明：依裝置顯示不同內容 */
function HelpPanel({ device, pad, setPad, onClose, onPico }: { device: Device; pad: boolean; setPad: (v: boolean) => void; onClose: () => void; onPico: () => void }) {
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape' || e.key === 'Enter') { e.preventDefault(); onClose() } }
    window.addEventListener('keydown', k)
    return () => window.removeEventListener('keydown', k)
  }, [onClose])
  return (
    <div className="town-help" role="dialog" aria-modal="true" aria-labelledby="help-title">
      <div className="gba-box help-box">
        <h2 id="help-title">操作說明 <small>{device === 'desktop' ? '電腦' : device === 'tablet' ? '平板' : '手機'}</small></h2>
        {device === 'desktop' && (
          <div className="help-cols">
            <div><h3>鍵盤</h3><ul><li><kbd>↑</kbd><kbd>↓</kbd><kbd>←</kbd><kbd>→</kbd> 或 <kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> 移動</li><li>走到門口按 <kbd>Enter</kbd> 進入</li><li>站在物品旁按 <kbd>Enter</kbd> 調查</li><li><kbd>Esc</kbd> 關閉對話</li></ul></div>
            <div><h3>滑鼠</h3><ul><li>點建築：人偶自己走過去並進入</li><li>點地面：走到那裡</li><li>點販賣機、招牌、屋頂的貓：調查彩蛋</li></ul></div>
          </div>
        )}
        {device === 'tablet' && (
          <div className="help-cols">
            <div><h3>點一下</h3><ul><li>點建築：自動走過去並進入</li><li>點地面：走到那裡</li><li>到門口會出現「進入」按鈕</li></ul></div>
            <div><h3>方向鍵</h3><ul><li>左下角的方向鍵按住就能走</li><li><label className="check"><input type="checkbox" checked={pad} onChange={(e) => setPad(e.target.checked)} /> 顯示方向鍵</label></li></ul></div>
          </div>
        )}
        {device === 'phone' && (
          <ol className="help-steps">
            <li><b>1</b>點一下建築或地面，人偶會自己走過去</li>
            <li><b>2</b>到門口按「進入」，就會傳送到主題館</li>
            <li><b>3</b>不想走？按右下角「皮可帶路」直接選要去哪</li>
          </ol>
        )}
        <p className="help-tip">不想玩也沒關係：地圖下面就有四館入口與熱門商品。</p>
        <div className="help-actions">
          <button type="button" className="btn btn-ghost" onClick={onPico}>叫皮可帶路</button>
          <button type="button" className="btn btn-gold" autoFocus onClick={onClose}>開始逛逛 ▶</button>
        </div>
      </div>
    </div>
  )
}
