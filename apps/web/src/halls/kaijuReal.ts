// 怪獸館的「寫實新聞片」場景：高解析度繪製，濃霧、灰燼、探照燈光束、火光、膠片顆粒與暗角
// 巨獸為原創的「荒頸獸 RUDO」（以粗脖巨蜥為原型的雙足巨獸），不使用任何既有作品角色
import { rng } from '../pixel/grid'
import { buildCity, type Fire } from './kaijuCity'
import { drawHouse, makeHouse, type House } from './kaijuHouse'
import { createKaiju3D, tailChain, type Kaiju3D } from './kaijuGL'
import { drawTailStrips, TAIL_PIVOT_PT, TAIL_SEGS, tailSpan, drawKaijuBody, drawKaijuGlow, drawTailCloseup, idlePose, makeKaijuArt, type KaijuArt } from './kaijuPaint'

type Ctx = CanvasRenderingContext2D
interface Layers { w: number; h: number; far: HTMLCanvasElement; mid: HTMLCanvasElement; near: HTMLCanvasElement; noise: HTMLCanvasElement; art: KaijuArt; dpr: number; fires: Fire[] }

const cvs = (w: number, h: number) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c }

export function makeLayers(w: number, h: number, dpr = 1): Layers {
  const noise = cvs(256, 256)
  const { far, mid, near, fires } = buildCity(w, h)
  // 膠片顆粒（重複使用的雜訊圖）
  const z = noise.getContext('2d')!, img = z.createImageData(256, 256)
  for (let i = 0; i < img.data.length; i += 4) { const v = Math.random() * 255; img.data[i] = img.data[i + 1] = img.data[i + 2] = v; img.data[i + 3] = Math.random() < 0.5 ? 26 : 0 }
  z.putImageData(img, 0, 0)
  return { w, h, far, mid, near, noise, art: makeKaijuArt(Math.min(1.6, h / 330) * dpr), dpr, fires }
}

function sky(ctx: Ctx, w: number, h: number, t: number) {
  const g = ctx.createLinearGradient(0, 0, 0, h)
  g.addColorStop(0, '#1d1a17'); g.addColorStop(0.45, '#4a3e33'); g.addColorStop(0.7, '#8a6a49'); g.addColorStop(1, '#3a2c20')
  ctx.fillStyle = g; ctx.fillRect(0, 0, w, h)
  // 廢墟後面的火光（會閃動）
  for (const [x, s, ph] of [[0.18, 1, 0], [0.55, 1.3, 1.7], [0.86, 0.9, 3.1]] as const) {
    const f = 0.75 + Math.sin(t / 180 + ph) * 0.12 + Math.sin(t / 67 + ph) * 0.06
    const rg = ctx.createRadialGradient(w * x, h * 0.7, 0, w * x, h * 0.7, h * 0.5 * s)
    rg.addColorStop(0, `rgba(255,140,60,${0.55 * f})`); rg.addColorStop(0.4, `rgba(200,90,40,${0.22 * f})`); rg.addColorStop(1, 'rgba(0,0,0,0)')
    ctx.fillStyle = rg; ctx.fillRect(0, 0, w, h)
  }
}

function fog(ctx: Ctx, w: number, h: number, y: number, thick: number, alpha: number, t: number) {
  const g = ctx.createLinearGradient(0, y - thick, 0, y + thick)
  g.addColorStop(0, 'rgba(120,105,88,0)'); g.addColorStop(0.5, `rgba(120,105,88,${alpha})`); g.addColorStop(1, 'rgba(120,105,88,0)')
  ctx.fillStyle = g; ctx.fillRect(0, y - thick, w, thick * 2)
  // 緩慢飄動的霧團
  for (let i = 0; i < 6; i++) {
    const x = ((i / 6) * w + t * 0.008 * (i % 2 ? 1 : -1) + w) % (w + 200) - 100
    const rg = ctx.createRadialGradient(x, y, 0, x, y, thick * 1.6)
    rg.addColorStop(0, `rgba(140,122,100,${alpha * 0.6})`); rg.addColorStop(1, 'rgba(140,122,100,0)')
    ctx.fillStyle = rg; ctx.fillRect(x - thick * 1.6, y - thick * 1.6, thick * 3.2, thick * 3.2)
  }
}

/** 探照燈光束（加亮疊色），回傳光束目前的角度，用來判斷是否照到巨獸 */
function beams(ctx: Ctx, w: number, h: number, t: number) {
  const out: number[] = []
  ctx.save(); ctx.globalCompositeOperation = 'lighter'
  for (const [bx, sp, ph, wid] of [[0.24, 0.00045, 0, 0.05], [0.68, 0.00038, 2.2, 0.06], [0.92, 0.0006, 4.4, 0.04]] as const) {
    const a = -Math.PI / 2 + Math.sin(t * sp + ph) * 0.6
    out.push(a)
    const x0 = w * bx, y0 = h * 0.86, len = h * 1.6
    const g = ctx.createLinearGradient(x0, y0, x0 + Math.cos(a) * len, y0 + Math.sin(a) * len)
    g.addColorStop(0, 'rgba(255,246,220,.42)'); g.addColorStop(0.5, 'rgba(255,240,210,.12)'); g.addColorStop(1, 'rgba(255,240,210,0)')
    ctx.fillStyle = g
    ctx.beginPath(); ctx.moveTo(x0 - 3, y0)
    ctx.lineTo(x0 + Math.cos(a - wid) * len, y0 + Math.sin(a - wid) * len)
    ctx.lineTo(x0 + Math.cos(a + wid) * len, y0 + Math.sin(a + wid) * len)
    ctx.lineTo(x0 + 3, y0); ctx.closePath(); ctx.fill()
  }
  ctx.restore()
  return out
}

function smokeColumn(ctx: Ctx, x: number, base: number, h: number, t: number, i: number) {
  for (let k = 0; k < 10; k++) {
    const p = (t / 5200 + k / 10 + i * 0.17) % 1
    const r = h * (0.03 + p * 0.12)
    const cx = x + Math.sin(p * 4 + i) * h * 0.04 + p * h * 0.08, cy = base - p * h * 0.6
    const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, r)
    g.addColorStop(0, `rgba(34,28,23,${0.7 * (1 - p)})`); g.addColorStop(1, 'rgba(34,28,23,0)')
    ctx.fillStyle = g; ctx.fillRect(cx - r, cy - r, r * 2, r * 2)
  }
}

function ash(ctx: Ctx, w: number, h: number, t: number, n = 70) {
  const rand = rng(21)
  ctx.fillStyle = 'rgba(230,215,190,.55)'
  for (let i = 0; i < n; i++) {
    const sp = 0.012 + rand() * 0.02, x0 = rand() * w, y0 = rand() * h
    const y = (y0 + t * sp) % h, x = (x0 + Math.sin(t / 900 + i) * 12 + t * sp * 0.4) % w
    ctx.fillRect(x, y, rand() < 0.3 ? 2 : 1.2, rand() < 0.3 ? 2 : 1.2)
  }
}

/** 電影調色：大幅去飽和、偏冷灰、提高對比（火光與熔岩之後才畫，所以會是畫面裡唯一的暖色） */
function grade(ctx: Ctx, w: number, h: number) {
  ctx.save()
  // 二戰新聞片：先去掉顏色，再染上舊相紙的褐色，最後拉對比
  ctx.globalCompositeOperation = 'saturation'; ctx.fillStyle = 'rgb(128,128,128)'; ctx.fillRect(0, 0, w, h)
  ctx.globalCompositeOperation = 'multiply'; ctx.fillStyle = 'rgba(226,196,150,.85)'; ctx.fillRect(0, 0, w, h)
  ctx.globalCompositeOperation = 'soft-light'; ctx.fillStyle = 'rgba(120,80,40,.45)'; ctx.fillRect(0, 0, w, h)
  ctx.restore()
}

/** 窗內的殘火（逐格閃動），調色後才畫 */
function windowFires(ctx: Ctx, fires: Fire[], t: number) {
  ctx.save(); ctx.globalCompositeOperation = 'lighter'
  fires.forEach((f, i) => {
    const fl = 0.7 + Math.sin(t / 70 + i * 1.7) * 0.2 + Math.sin(t / 23 + i) * 0.1
    const r = f.s * 1.6 * fl
    const g = ctx.createRadialGradient(f.x, f.y, 0, f.x, f.y, r)
    g.addColorStop(0, `rgba(255,190,90,${0.8 * fl})`); g.addColorStop(0.4, `rgba(255,100,30,${0.45 * fl})`); g.addColorStop(1, 'rgba(255,60,10,0)')
    ctx.fillStyle = g; ctx.fillRect(f.x - r, f.y - r, r * 2, r * 2)
  })
  ctx.restore()
}

/** 火光：調色後再疊，保留橘紅色 */
function fireGlow(ctx: Ctx, w: number, h: number, t: number, power = 1) {
  ctx.save(); ctx.globalCompositeOperation = 'lighter'
  for (const [x, s, ph] of [[0.18, 1, 0], [0.55, 1.3, 1.7], [0.86, 0.9, 3.1]] as const) {
    const f = (0.6 + Math.sin(t / 180 + ph) * 0.12 + Math.sin(t / 67 + ph) * 0.06) * power
    const rg = ctx.createRadialGradient(w * x, h * 0.74, 0, w * x, h * 0.74, h * 0.42 * s)
    rg.addColorStop(0, `rgba(255,120,40,${0.32 * f})`); rg.addColorStop(0.45, `rgba(180,60,20,${0.12 * f})`); rg.addColorStop(1, 'rgba(0,0,0,0)')
    ctx.fillStyle = rg; ctx.fillRect(0, 0, w, h)
  }
  ctx.restore()
}

/** 老新聞片效果：顆粒、刮痕、亮度閃爍、暗角 */
function film(ctx: Ctx, L: Layers, t: number, flicker = 1) {
  const { w, h } = L
  ctx.save()
  const ox = Math.floor(Math.random() * 256), oy = Math.floor(Math.random() * 256)
  const pat = ctx.createPattern(L.noise, 'repeat')!
  ctx.translate(-ox, -oy); ctx.fillStyle = pat; ctx.fillRect(ox, oy, w, h); ctx.translate(ox, oy)
  if (Math.random() < 0.12) { ctx.fillStyle = 'rgba(240,225,200,.18)'; ctx.fillRect(Math.random() * w, 0, 1, h) }
  ctx.fillStyle = `rgba(0,0,0,${(0.04 + Math.random() * 0.05) * flicker})`; ctx.fillRect(0, 0, w, h)
  const v = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.35, w / 2, h / 2, Math.max(w, h) * 0.75)
  v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(10,6,2,.7)')
  ctx.fillStyle = v; ctx.fillRect(0, 0, w, h)
  ctx.restore()
}

/** 頁首循環場景 */
/* ------------------------------------------------------------ 立體巨獸（WebGL）；不支援時退回平面版 */
let K3: Kaiju3D | null | undefined
const k3 = () => (K3 === undefined ? (K3 = createKaiju3D()) : K3)
const TAILBUF = new Float32Array(48)
const fireFlicker = (t: number) => 0.82 + Math.sin(t / 170) * 0.09 + Math.sin(t / 61) * 0.05
function draw3D(ctx: Ctx, w: number, h: number, kx: number, kb: number, s: number, pose: { jaw: number; head: number; breathe: number }, t: number, yawAt: (u: number) => number, frontOnly = false, smear = 0, lift = 0) {
  const k = k3()
  if (!k) return false
  tailChain(yawAt, TAILBUF, lift)
  k.render(w, h, kx, kb, 330 * s, { t, jaw: pose.jaw, head: pose.head, breathe: pose.breathe, fire: fireFlicker(t) }, TAILBUF, Math.min(0.6, 820 / w), frontOnly)
  if (smear > 0.5 && 'filter' in ctx) { ctx.save(); ctx.globalAlpha = 0.55; ctx.filter = `blur(${Math.round(smear)}px)`; ctx.drawImage(k.canvas, 0, 0, w, h); ctx.restore() }
  ctx.drawImage(k.canvas, 0, 0, w, h)
  return true
}
/** 立體版：尾巴每一欄掃到房子的時間（用實際投影算，跟畫面一致） */
const HIT3 = new WeakMap<object, { key: string; arr: number[] }>()
function hits3D(L: Layers, w: number, h: number, hx: number, hw: number, base: number, hh: number) {
  const key = `${w}x${h}`, c = HIT3.get(L)
  if (c && c.key === key) return c.arr
  const K = k3()!, arr: number[] = [], buf = new Float32Array(48)
  for (let c2 = 0; c2 < 17; c2++) {
    const cx = hx - hw / 2 + (c2 / 16) * hw
    let hit = 0.6
    outer: for (let k = 0.42; k < 0.8; k += 0.0025) {
      tailChain((u) => introYaw(k, u), buf, introLift(k))
      for (let i = 0; i < 12; i++) { const p = K.project(buf[i * 4], buf[i * 4 + 1], buf[i * 4 + 2]); if (p.s > 1.25 && Math.abs(p.x - cx) < hw / 10 && p.y > base - hh && p.y < base + 20) { hit = k; break outer } }
    }
    arr.push(hit)
  }
  HIT3.set(L, { key, arr })
  return arr
}
const introLift = (k: number) => (k < 0.34 ? 0 : k < 0.44 ? ease((k - 0.34) / 0.1) : k < 0.7 ? 1 : 1 - ease(clamp01((k - 0.7) / 0.16)))
const introYaw = (k: number, u: number) => { const f = Math.pow(u, 1.3); return rootYaw(k - 0.075 * f) + 0.06 * Math.sin(k * 55 - u * 6) * f * clamp01(yawSpeed(k) / 5) }
const yawSpeed = (k: number) => Math.abs(rootYaw(k + 0.004) - rootYaw(k - 0.004)) / 0.008 / 2
/** 沒有瞳孔的白眼：調色之後才畫，在霧裡泛著冷白光 */
function eyeGlow(ctx: Ctx, s: number, t: number, boost = 1) {
  const k = k3(); if (!k) return
  const e = k.eye(), r = 16 * s * e.s * boost, f = 0.85 + Math.sin(t / 330) * 0.08
  const g = ctx.createRadialGradient(e.x, e.y, 0, e.x, e.y, r)
  g.addColorStop(0, `rgba(245,248,255,${0.75 * f})`); g.addColorStop(0.18, `rgba(220,230,245,${0.35 * f})`); g.addColorStop(1, 'rgba(200,210,230,0)')
  ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = g; ctx.fillRect(e.x - r, e.y - r, r * 2, r * 2); ctx.restore()
}

export function kaijuRealHero(ctx: Ctx, L: Layers, t: number) {
  const { w, h } = L
  sky(ctx, w, h, t)
  ctx.drawImage(L.far, 0, 0)
  fog(ctx, w, h, h * 0.62, h * 0.12, 0.35, t)
  const kx = (w < 700 ? w * 0.55 : w * 0.66) + Math.sin(t / 14000) * w * 0.05, s = Math.min(1.15, h / 400, w / 640)
  const ang = beams(ctx, w, h, t)
  // 光束角度接近巨獸方向時，巨獸輪廓被照亮
  const kAng = Math.atan2(h * 0.62 - h * 0.86, kx - w * 0.68)
  const lit = Math.max(0, 1 - Math.abs(ang[1] - kAng) * 4)
  const pose = idlePose(t)
  const gl3 = draw3D(ctx, w, h, kx, h * 0.8, s, { jaw: 0, head: Math.sin(t / 2300) * 0.05 - 0.04, breathe: pose.breathe }, t, (u) => 0.18 + Math.sin(t / 1900 - u * 2.2) * 0.16 * u)
  if (!gl3) drawKaijuBody(ctx, L.art, kx, h * 0.8, s, pose, lit)
  // 空氣透視：巨獸在中景建築後面，蓋一層薄霧讓牠有距離感
  fog(ctx, w, h, h * 0.5, h * 0.3, 0.22, t)
  fog(ctx, w, h, h * 0.74, h * 0.1, 0.3, t)
  smokeColumn(ctx, w * 0.2, h * 0.72, h, t, 0); smokeColumn(ctx, w * 0.84, h * 0.75, h, t, 1); smokeColumn(ctx, w * 0.46, h * 0.74, h, t, 2)
  ctx.drawImage(L.mid, 0, 0)
  fog(ctx, w, h, h * 0.84, h * 0.08, 0.28, t)
  ctx.drawImage(L.near, 0, 0)
  grade(ctx, w, h)
  fireGlow(ctx, w, h, t)
  windowFires(ctx, L.fires, t)
  if (gl3) eyeGlow(ctx, s, t); else drawKaijuGlow(ctx, kx, h * 0.8, s, pose, t)
  ash(ctx, w, h, t)
  film(ctx, L, t)
}

/** 開場：霧中巨影 → 地面震動 → 尾巴橫掃抹平前景的老房子 → 煙塵散去露出頁面（k 為 0～1 的進度） */
/* ------------------------------------------------------------ 開場尾巴的運動（立體甩尾） */
// 尾巴繞著巨獸的髖部在水平面上轉（yaw）：0 = 往右後方，π/2 = 朝鏡頭，π = 往左。
// 越靠近鏡頭的段落透視越大；每一節的角度比尾根慢半拍，所以甩動時自然彎成弧線、最後尾錘甩過頭再回來。
const ease = (u: number) => (u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2)
const clamp01 = (v: number) => Math.min(1, Math.max(0, v))
function rootYaw(k: number) {
  if (k < 0.3) return 0
  if (k < 0.42) return -0.38 * ease((k - 0.3) / 0.12) // 蓄力：先往後拉
  if (k < 0.68) { const u = (k - 0.42) / 0.26; return -0.38 + 3.66 * ease(u) } // 甩：掃過鏡頭前
  return 3.28 - 0.18 * ease(clamp01((k - 0.68) / 0.16)) // 收：稍微回彈
}
const TAIL_CACHE = new WeakMap<object, { key: string; v: ReturnType<typeof buildKin> }>()
function tailKin(L: Layers, w: number, h: number, base: number, hh: number, hw: number, hx: number, kx: number, kb: number, ks: number) {
  const key = `${w}x${h}`
  const c = TAIL_CACHE.get(L)
  if (c && c.key === key) return c.v
  const v = buildKin(L, w, h, base, hh, hw, hx, kx, kb, ks)
  TAIL_CACHE.set(L, { key, v }); return v
}
function buildKin(L: Layers, w: number, h: number, base: number, hh: number, hw: number, hx: number, kx: number, kb: number, ks: number) {
  const N = TAIL_SEGS, span = tailSpan(L.art)
  const segU = span.len / N, segW = segU * ks // 每段在「世界」中的長度（以畫面 px 計，深度 0 時）
  const Lw = span.len * ks
  const F = Lw * 1.15 // 鏡頭焦距：尾巴甩到最近時放大約 2.5 倍
  const hipX = kx + TAIL_PIVOT_PT.x * ks, hipY = kb + TAIL_PIVOT_PT.y * ks
  const groundY = base
  const yaws = (k: number) => { const out: number[] = []; for (let i = 0; i <= N; i++) { const f = Math.pow(i / N, 1.3); out.push(rootYaw(k - 0.075 * f) + 0.06 * Math.sin(k * 55 - i * 0.55) * f * clamp01(speed(k) / 5)) } return out }
  function speed(k: number) { return Math.abs(rootYaw(k + 0.004) - rootYaw(k - 0.004)) / 0.008 / 2 }
  /** 3D 點 → 畫面：z 朝鏡頭為正；鏡頭略高於地面，所以越近越往下 */
  const proj = (X: number, Y: number, Z: number) => { const s = F / Math.max(F * 0.3, F - Z); return { x: hipX + X * s, y: hipY + (Y + Z * 0.28) * s, s } }
  const strips = (k: number) => {
    const y = yaws(k), out: { x: number; y: number; ang: number; len: number; thick: number }[] = []
    let X = 0, Y = 0, Z = 0
    for (let i = 0; i < N; i++) {
      const a = (y[i] + y[i + 1]) / 2, drop = 0.1 * (i / N) // 尾端微微下垂
      const nx = X + Math.cos(a) * segW, nz = Z + Math.sin(a) * segW, ny = Y + drop * segW
      const p0 = proj(X, Y, Z), p1 = proj(nx, ny, nz)
      out.push({ x: p0.x, y: p0.y, ang: Math.atan2(p1.y - p0.y, p1.x - p0.x), len: Math.hypot(p1.x - p0.x, p1.y - p0.y), thick: ks * (p0.s + p1.s) / 2 })
      X = nx; Y = ny; Z = nz
    }
    return out
  }
  // 尾巴中心線（圖裡尾巴本身往下彎，用每段的粗細估）
  const points = (k: number) => strips(k).map((st, i) => { const d = (8 + 82 * Math.pow(i / N, 2)) * st.thick; const c = Math.cos(st.ang) < 0 ? -1 : 1; return [st.x - Math.sin(st.ang) * d * c, st.y + Math.cos(st.ang) * d * c, st.thick / ks] as [number, number, number] })
  // 每一欄被掃到的時間：尾巴靠近鏡頭（在房子前面那一層）且壓進那一欄
  const COLS = 17, hitArr: number[] = []
  const top = base - hh * 0.9
  for (let c = 0; c < COLS; c++) {
    const cx = hx - hw / 2 + (c / (COLS - 1)) * hw
    let hit = 0.62
    for (let k = 0.4; k < 0.8; k += 0.002) if (points(k).some(([x, y, s]) => s > 1.25 && Math.abs(x - cx) < hw / 12 && y > top && y < groundY)) { hit = k; break }
    hitArr.push(hit)
  }
  const hitK = (col: number) => { const f = clamp01(col) * (COLS - 1), i = Math.min(COLS - 2, Math.floor(f)); return hitArr[i] + (hitArr[i + 1] - hitArr[i]) * (f - i) }
  const draw = (ctx: Ctx, k: number, t: number, warm = 0.8) => drawTailStrips(ctx, L.art, strips(k), 0.35 + Math.sin(t / 90) * 0.05, warm)
  return { draw, points, hitK, speed }
}

const HOUSES = new WeakMap<object, { house: House; fonts: boolean; w: number }>()
function houseFor(L: Layers, hw: number) {
  const fontsOk = typeof document !== 'undefined' && document.fonts?.check?.('900 26px "Noto Serif TC"')
  let e = HOUSES.get(L)
  if (!e || e.w !== hw || (!e.fonts && fontsOk)) { e = { house: makeHouse(hw, L.dpr), fonts: !!fontsOk, w: hw }; HOUSES.set(L, e) }
  return e.house
}

export function kaijuRealIntro(ctx: Ctx, L: Layers, k: number, t: number) {
  const { w, h } = L
  const shake = k > 0.22 && k < 0.7 ? (Math.random() - 0.5) * (k < 0.5 ? 6 : 12) : 0
  ctx.save(); ctx.translate(shake, shake * 0.4)
  sky(ctx, w, h, t)
  ctx.drawImage(L.far, 0, 0)
  fog(ctx, w, h, h * 0.62, h * 0.14, 0.45, t)
  const ks = Math.min(1.42, h / 340, w / (w < 700 ? 300 : 560)), kx = w * (w < 700 ? 0.8 : 0.72), kb = h * (w < 700 ? 0.74 : 0.86)
  const roar = k > 0.18 && k < 0.42
  const idle = idlePose(t)
  const sweeping = k > 0.3 && k < 0.86
  const pose = { ...idle, head: roar ? -0.16 + Math.sin(t / 60) * 0.01 : idle.head, jaw: roar ? 1 : 0, tail: sweeping ? NaN : idle.tail * (1 - clamp01((k - 0.2) / 0.1)) }
  // 前景：1940 年代兩層木造街屋（在巨獸腳前，比例照真實大小），被甩過來的尾巴一欄一欄掃碎
  const narrow = w < 700
  const hx = w * (narrow ? 0.38 : 0.36), base = h * 0.93, hw = Math.min(w * (narrow ? 0.66 : 0.36), h * 0.55)
  const house = houseFor(L, hw), hh = house.h
  const head3 = roar ? -0.22 + Math.sin(t / 60) * 0.012 : -0.06 + idle.head
  const pose3 = { jaw: roar ? 1 : 0, head: head3, breathe: idle.breathe }
  const gl3 = draw3D(ctx, w, h, kx, kb, ks, pose3, t, (u) => introYaw(k, u), false, 0, introLift(k))
  let hitK: (col: number) => number
  let tk: ReturnType<typeof tailKin> | null = null
  if (gl3) {
    const arr = hits3D(L, w, h, hx, hw, base, hh)
    hitK = (col) => { const f = clamp01(col) * 16, i = Math.min(15, Math.floor(f)); return arr[i] + (arr[i + 1] - arr[i]) * (f - i) }
  } else {
    tk = tailKin(L, w, h, base, hh, hw, hx, kx, kb, ks)
    hitK = tk.hitK
    if (sweeping && k < 0.42) tk.draw(ctx, k, t, 0.55)
    drawKaijuBody(ctx, L.art, kx, kb, ks, pose, k > 0.12 ? 0.7 : 0.2)
  }
  fog(ctx, w, h, h * 0.76, h * 0.12, 0.4, t)
  ctx.drawImage(L.mid, 0, 0)
  const firstHit = hitK(0.95)
  drawHouse(ctx, house, hx - hw / 2, base - hh, (col) => (k - hitK(col)) / 0.4, h * 0.9)
  if (sweeping && k >= 0.42) {
    // 尾巴甩到房子前面的那一段：再畫一次「只有前段尾巴」蓋在房子上（速度快時加動態模糊）
    const sp = yawSpeed(k)
    if (gl3) draw3D(ctx, w, h, kx, kb, ks, pose3, t, (u) => introYaw(k, u), true, sp * 1.6, introLift(k))
    else if (tk) tk.draw(ctx, k, t)
    // 尾巴掃過地面捲起塵土
    const K = k3()
    if (K) for (let i = 4; i < 12; i++) {
      const p = K.project(TAILBUF[i * 4], 0, TAILBUF[i * 4 + 2]); if (p.s < 1.1 || p.x < -40 || p.x > w + 40) continue
      const rr = h * 0.06 * p.s * Math.min(1.5, sp / 4 + 0.4)
      const gd = ctx.createRadialGradient(p.x, base - rr * 0.3, 0, p.x, base - rr * 0.3, rr)
      gd.addColorStop(0, 'rgba(120,100,78,.3)'); gd.addColorStop(1, 'rgba(120,100,78,0)')
      ctx.fillStyle = gd; ctx.fillRect(p.x - rr, base - rr * 1.3, rr * 2, rr * 2)
    }
  }
  // 房子還完整時，後面的窗火與巨獸發光不能透到房子前面
  const maskHouse = (fn: () => void) => {
    if (k >= firstHit + 0.04) return fn()
    ctx.save(); ctx.beginPath(); ctx.rect(-20, -20, w + 40, h + 40); ctx.rect(hx - hw / 2 + 12, base - hh + 8, hw - 24, hh - 8); ctx.clip('evenodd'); fn(); ctx.restore()
  }
  // 煙塵：從房子位置擴散，最後整片變亮後淡出
  if (k > 0.5) {
    const p = Math.min(1, (k - 0.5) / 0.5)
    for (let i = 0; i < 12; i++) {
      const cx = hx + (i - 5.5) * hw * 0.12, cy = base - hh * 0.2 - p * hh * 0.2
      const r = hh * (0.22 + p * 0.6) * (0.7 + (i % 3) * 0.15)
      const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, r)
      g.addColorStop(0, `rgba(140,120,96,${0.55 * (1 - p * 0.7)})`); g.addColorStop(1, 'rgba(140,120,96,0)')
      ctx.fillStyle = g; ctx.fillRect(cx - r, cy - r, r * 2, r * 2)
    }
  }
  ctx.drawImage(L.near, 0, 0)
  grade(ctx, w, h)
  fireGlow(ctx, w, h, t, k > 0.5 ? 1.5 : 1)
  maskHouse(() => { windowFires(ctx, L.fires, t); if (gl3) eyeGlow(ctx, ks, t, roar ? 1.5 : 1); else drawKaijuGlow(ctx, kx, kb, ks, pose, t, roar ? 1.6 : 1) })
  ctx.restore()
  ash(ctx, w, h, t, 110)
  film(ctx, L, t, 1.6)
  // 新聞片字卡
  if (k < 0.3) {
    const a = k < 0.04 ? k / 0.04 : k > 0.24 ? (0.3 - k) / 0.06 : 1
    ctx.fillStyle = `rgba(12,8,4,${0.7 * a})`; ctx.fillRect(0, h * 0.1, w, h * 0.17)
    ctx.fillStyle = `rgba(240,225,195,${a})`; ctx.font = `${Math.round(Math.min(w, h) / 14)}px "Noto Serif TC", "PingFang TC", serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
    ctx.fillText('巨 獸 警 報', w / 2, h * 0.185)
  }
}
