// 怪獸館的「寫實新聞片」場景：高解析度繪製，濃霧、灰燼、探照燈光束、火光、膠片顆粒與暗角
// 巨獸為原創的「荒頸獸 RUDO」（以粗脖巨蜥為原型的雙足巨獸），不使用任何既有作品角色
import { rng } from '../pixel/grid'
import { buildCity, type Fire } from './kaijuCity'
import { drawHouse, drawHouseDust, makeHouse, type House } from './kaijuHouse'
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
/** 沒有瞳孔的白眼：調色之後才畫，在霧裡泛著冷白光 */
function eyeGlow(ctx: Ctx, s: number, t: number, boost = 1) {
  const k = k3(); if (!k) return
  // 只是眼睛本身的冷光，不要變成一顆燈泡：半徑固定，咆哮時只加亮度
  const e = k.eye(), r = 9 * s * e.s, f = (0.85 + Math.sin(t / 330) * 0.08) * Math.min(1.35, boost)
  const g = ctx.createRadialGradient(e.x, e.y, 0, e.x, e.y, r)
  g.addColorStop(0, `rgba(245,248,255,${Math.min(0.9, 0.7 * f)})`); g.addColorStop(0.25, `rgba(220,230,245,${0.28 * f})`); g.addColorStop(1, 'rgba(200,210,230,0)')
  ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = g; ctx.fillRect(e.x - r, e.y - r, r * 2, r * 2); ctx.restore()
}

/** 開場結束的時間點：主視覺的巨獸從粉塵裡現身並咆哮 */
let REVEAL_AT = -1e9
/** 開場收尾時呼叫：主視覺的巨獸從這一刻起咆哮 */
export const markReveal = (t: number) => { REVEAL_AT = t }
/** 頭頂（含咆哮時抬頭、背棘）相對於身高的比例，用來保證頭不出畫面 */
const HEAD_TOP = 1.07
export function kaijuRealHero(ctx: Ctx, L: Layers, t: number) {
  const { w, h } = L
  sky(ctx, w, h, t)
  ctx.drawImage(L.far, 0, 0)
  fog(ctx, w, h, h * 0.62, h * 0.12, 0.35, t)
  // 仰角構圖：腳踩在中景建築後面（畫面底下），頭頂一定留在頁首畫面裡、不會被導覽列切到
  const kb = h * 1.18, top = h * 0.07
  const kx = (w < 700 ? w * 0.6 : w * 0.68) + Math.sin(t / 14000) * w * 0.035, s = Math.min((kb - top) / (HEAD_TOP * 330), (w * 0.9) / 330)
  const ang = beams(ctx, w, h, t)
  // 光束角度接近巨獸方向時，巨獸輪廓被照亮
  const kAng = Math.atan2(h * 0.62 - h * 0.86, kx - w * 0.68)
  const lit = Math.max(0, 1 - Math.abs(ang[1] - kAng) * 4)
  const pose = idlePose(t)
  // 咆哮：張嘴、抬頭都用緩動接起來，不會一格跳到底
  const since = t - REVEAL_AT
  const roar = since < 200 || since > 2700 ? 0 : since < 650 ? ease((since - 200) / 450) : since < 2100 ? 1 : 1 - ease((since - 2100) / 600)
  const idleHead = Math.sin(t / 2300) * 0.05 - 0.04
  const gl3 = draw3D(ctx, w, h, kx, kb, s, { jaw: roar, head: idleHead + (-0.2 - idleHead + Math.sin(t / 60) * 0.012) * roar, breathe: pose.breathe }, t, (u) => 0.18 + Math.sin(t / 1900 - u * 2.2) * 0.16 * u)
  if (!gl3) drawKaijuBody(ctx, L.art, kx, kb, s, pose, lit)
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
  if (gl3) eyeGlow(ctx, s, t, 1 + roar * 0.5); else drawKaijuGlow(ctx, kx, kb, s, pose, t)
  ash(ctx, w, h, t)
  film(ctx, L, t)
}

const ease = (u: number) => (u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2)
const clamp01 = (v: number) => Math.min(1, Math.max(0, v))
const HOUSES = new WeakMap<object, { house: House; fonts: boolean; w: number }>()
function houseFor(L: Layers, hw: number) {
  const fontsOk = typeof document !== 'undefined' && document.fonts?.check?.('900 26px "Noto Serif TC"')
  let e = HOUSES.get(L)
  if (!e || e.w !== hw || (!e.fonts && fontsOk)) { e = { house: makeHouse(hw, L.dpr), fonts: !!fontsOk, w: hw }; HOUSES.set(L, e) }
  return e.house
}

/**
 * 開場（新聞片鏡頭語言）：
 * 0～1.1 秒 寂靜的燃燒街道，前景是 1940 年代的玩具舖；地面低頻震動、屋簷落灰、吊燈晃，巨獸本身完全不入鏡。
 * 1.1 秒   毫無預警，一條佔滿大半個畫面的巨尾從畫面右側外砸進來（極近鏡頭、強烈動態模糊、鏡頭劇震、閃白），
 *          玩具舖照尾巴經過的位置被整排掃碎，碎片朝鏡頭噴來。
 * 1.6 秒起 尾巴已經離開畫面，只剩翻滾的塵土與落下的碎片；塵土裡遠遠亮起一對沒有瞳孔的白眼。
 */
const IMPACT = 0.34, GONE = 0.52
const TAILW = new Float32Array(48)
/** 特寫尾巴的位置：尾錘在左領頭，尾根往右後方（巨獸那邊）延伸、越遠越高 */
function closeTail(k: number) {
  const u = clamp01((k - (IMPACT - 0.035)) / (GONE - IMPACT + 0.035))
  // 從畫面「左邊」外面砸進來，往右掃過去（尾錘在右領頭，尾根往左後方延伸）
  const X = -6.2 + 22 * (u < 0.5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2) * 0.55 + 22 * u * 0.45
  for (let i = 0; i < 12; i++) {
    const s = i / 11 // 0 = 尾錘, 1 = 尾根
    const lag = Math.sin(u * 9 - s * 2.4) * 0.22 * (1 - s)
    TAILW[i * 4] = X - s * 10.5
    TAILW[i * 4 + 1] = 0.22 + s * s * 2.1 + lag
    TAILW[i * 4 + 2] = -2.7 - s * s * 7.5
    TAILW[i * 4 + 3] = 0.3 + Math.pow(s, 0.8) * 1.05
  }
  return TAILW
}
const tailTipX = (k: number, w: number) => { const t = closeTail(k); return w / 2 + (w * 0.87 * t[0]) / -t[2] }

export function kaijuRealIntro(ctx: Ctx, L: Layers, k: number, t: number) {
  const { w, h } = L
  const since = k - IMPACT
  // 鏡頭震動：撞擊前是越來越近的低頻悶震，撞擊瞬間劇震後衰減
  const rumble = k < IMPACT ? Math.max(0, (k - 0.08) / (IMPACT - 0.08)) : 0
  const hitShake = since > 0 ? Math.max(0, 1 - since / 0.36) ** 1.6 : 0
  const amp = rumble * (Math.floor(t / 420) % 3 === 0 ? 5 : 1.2) + hitShake * 26
  const sx = (Math.random() - 0.5) * amp, sy = (Math.random() - 0.5) * amp * 0.7
  ctx.save(); ctx.translate(sx, sy)
  // 遠景、中景加一點景深模糊，焦點在前景的玩具舖
  const dof = 'filter' in ctx && w > 600
  sky(ctx, w, h, t)
  if (dof) ctx.filter = 'blur(2.2px)'
  ctx.drawImage(L.far, 0, 0)
  ctx.filter = 'none'
  fog(ctx, w, h, h * 0.62, h * 0.14, 0.5, t)
  // 尾巴離開後：塵土深處，遠遠的巨獸只露出一點輪廓和白眼
  const K = k3()
  const revealA = 0 // 巨獸本體完全不入鏡，只看到尾巴
  if (K && revealA > 0) {
    ctx.save(); ctx.globalAlpha = revealA * 0.75
    draw3D(ctx, w, h, w * (w < 700 ? 0.7 : 0.74), h * 0.8, Math.min(0.95, h / 520), { jaw: 0, head: -0.1, breathe: 0 }, t, () => 0.15)
    ctx.restore()
    fog(ctx, w, h, h * 0.55, h * 0.3, 0.55, t)
  }
  if (dof) ctx.filter = 'blur(1px)'
  ctx.drawImage(L.mid, 0, 0)
  ctx.filter = 'none'
  fog(ctx, w, h, h * 0.78, h * 0.12, 0.35, t)
  // 前景：玩具舖（佔畫面中央）
  const hx = w / 2, base = h * 0.95, hw = Math.min(w * (w < 700 ? 0.98 : 0.64), h * 1.08)
  const house = houseFor(L, hw), hh = house.h
  // 撞擊前：屋簷落灰
  if (k < IMPACT + 0.02 && k > 0.1) {
    const rr = rng(Math.floor(t / 70))
    ctx.fillStyle = 'rgba(150,130,100,.55)'
    for (let i = 0; i < 26 * rumble; i++) { const x = hx - hw / 2 + rr() * hw, y = base - hh * (0.76 - rr() * 0.6) + ((t / 3) % 40); ctx.fillRect(x, y, 1.5, 2 + rr() * 3) }
  }
  // 每一欄被掃到的時間：尾錘（最左端）通過那一欄的瞬間
  const hitAt = (col: number) => { const cx = hx - hw / 2 + col * hw; let lo = IMPACT - 0.04, hi = GONE; for (let i = 0; i < 18; i++) { const m = (lo + hi) / 2; if (tailTipX(m, w) < cx) lo = m; else hi = m } return hi }
  drawHouse(ctx, house, hx - hw / 2, base - hh, (col) => (k - hitAt(col)) / 0.5, h * 1.1, 1)
  // 巨尾：極近鏡頭，從右側畫面外砸進來
  if (K && k > IMPACT - 0.04 && k < GONE + 0.02) {
    K.renderTail(w, h, closeTail(k), fireFlicker(t) * 1.1, Math.min(0.55, 760 / w))
    // 動態模糊：沿運動方向拖出幾層殘影
    const v = tailTipX(k - 0.006, w) - tailTipX(k, w)
    for (let i = 4; i >= 1; i--) { ctx.save(); ctx.globalAlpha = 0.16; if ('filter' in ctx) ctx.filter = 'blur(6px)'; ctx.drawImage(K.canvas, v * i * 0.45, 0, w, h); ctx.restore() }
    ctx.drawImage(K.canvas, 0, 0, w, h)
  }
  // 每一欄被打到時炸開的塵土團與噴出的細灰（蓋在尾巴與碎片前面）
  drawHouseDust(ctx, house, hx - hw / 2, base - hh, (col) => (k - hitAt(col)) / 0.5, 1)
  // 地面衝擊波：一道貼地的塵浪沿著尾巴掃過的方向滾過去
  if (since > 0 && since < 0.5) {
    const wv = clamp01(since / 0.32), fx = -w * 0.1 + wv * w * 1.25, a = 0.7 * (1 - clamp01((since - 0.2) / 0.3))
    const g = ctx.createRadialGradient(fx, base, 0, fx, base, h * 0.42)
    g.addColorStop(0, `rgba(120,102,80,${a})`); g.addColorStop(0.6, `rgba(110,92,72,${a * 0.45})`); g.addColorStop(1, 'rgba(110,92,72,0)')
    ctx.save(); ctx.scale(1, 0.45); ctx.translate(0, base / 0.45 - base); ctx.fillStyle = g; ctx.fillRect(fx - h * 0.42, base - h * 0.42, h * 0.84, h * 0.84); ctx.restore()
    ctx.fillStyle = `rgba(110,92,72,${a * 0.6})`; ctx.fillRect(0, base - h * 0.05, fx, h * 0.1)
  }
  // 塵土：撞擊點炸開，往兩側翻滾擴散，慢慢遮住整個畫面再散去
  if (since > 0) {
    const p = clamp01(since / 0.6)
    for (let i = 0; i < 22; i++) {
      const cx = hx + (i - 10.5) * hw * 0.085 - p * w * 0.1 * ((i % 3) - 1) + p * w * 0.06, cy = base - hh * (0.12 + (i % 4) * 0.12) - p * hh * 0.45
      const r = hh * (0.2 + p * 1.0) * (0.7 + (i % 3) * 0.2)
      const fade = since < 0.5 ? 1 : Math.max(0, 1 - (since - 0.5) / 0.25)
      const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, r)
      g.addColorStop(0, `rgba(118,100,80,${0.75 * fade})`); g.addColorStop(0.6, `rgba(100,84,66,${0.38 * fade})`); g.addColorStop(1, 'rgba(100,84,66,0)')
      ctx.fillStyle = g; ctx.fillRect(cx - r, cy - r, r * 2, r * 2)
    }
  }
  ctx.drawImage(L.near, 0, 0)
  grade(ctx, w, h)
  fireGlow(ctx, w, h, t, since > 0 ? 1.5 : 1)
  // 房子還沒碎之前，後面的窗火不能透到房子前面
  if (k < hitAt(0.9)) { ctx.save(); ctx.beginPath(); ctx.rect(-40, -40, w + 80, h + 80); ctx.rect(hx - hw / 2 + 12, base - hh + 8, hw - 24, hh - 8); ctx.clip('evenodd'); windowFires(ctx, L.fires, t); ctx.restore() }
  else windowFires(ctx, L.fires, t)
  if (K && revealA > 0) eyeGlow(ctx, Math.min(0.95, h / 520), t, 0.8 * revealA)
  ctx.restore()
  // 撞擊瞬間閃白
  if (since > 0 && since < 0.08) { ctx.fillStyle = `rgba(255,236,200,${0.4 * (1 - since / 0.08)})`; ctx.fillRect(0, 0, w, h) }
  ash(ctx, w, h, t, 120)
  film(ctx, L, t, 1.8)
  // 掃過之後：粉塵從地面翻湧上來、越來越濃，最後整個畫面變成一片霧白（接著淡出露出內容頁）
  if (k > GONE - 0.05) {
    const p = clamp01((k - (GONE - 0.05)) / 0.34), e = ease(p)
    for (let i = 0; i < 16; i++) {
      const drift = Math.sin(t / 900 + i * 1.7) * w * 0.02
      const cx = w * ((i + 0.5) / 16) + drift, cy = h * (1.02 - e * 0.55 - (i % 3) * 0.07)
      const r = h * (0.22 + e * 0.95) * (0.75 + (i % 4) * 0.12)
      const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, r)
      g.addColorStop(0, `rgba(214,200,176,${0.75 * Math.min(1, p * 1.6)})`); g.addColorStop(0.55, `rgba(200,184,158,${0.4 * Math.min(1, p * 1.6)})`); g.addColorStop(1, 'rgba(200,184,158,0)')
      ctx.fillStyle = g; ctx.fillRect(cx - r, cy - r, r * 2, r * 2)
    }
    const veil = clamp01((k - 0.62) / 0.3)
    if (veil > 0) dustVeil(ctx, w, h, ease(veil), ease(veil))
  }
  // 新聞片字卡
  if (k < 0.3) {
    const a = k < 0.04 ? k / 0.04 : k > 0.24 ? (0.3 - k) / 0.06 : 1
    ctx.fillStyle = `rgba(12,8,4,${0.7 * a})`; ctx.fillRect(0, h * 0.1, w, h * 0.17)
    ctx.fillStyle = `rgba(240,225,195,${a})`; ctx.font = `${Math.round(Math.min(w, h) / 14)}px "Noto Serif TC", "PingFang TC", serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
    ctx.fillText('巨 獸 警 報', w / 2, h * 0.185)
  }
}

/** 霧白的粉塵幕（開場最後一格與收尾第一格完全相同，接起來不會跳） */
function dustVeil(ctx: Ctx, w: number, h: number, aTop: number, aBottom: number) {
  const g = ctx.createLinearGradient(0, 0, 0, h)
  g.addColorStop(0, `rgba(232,224,208,${aTop})`); g.addColorStop(1, `rgba(220,208,186,${aBottom})`)
  ctx.fillStyle = g; ctx.fillRect(0, 0, w, h)
}

/**
 * 收尾：開場畫布變成透明的一層粉塵，蓋在真正的網頁上慢慢散開。
 * 上面先散（巨獸的頭和白眼最先露出來），地面的塵最後才落定；一團團的塵往上飄、往兩側推開，不是整片平均變淡。
 */
const PUFFS = (() => { const r = rng(77); return Array.from({ length: 18 }, (_, i) => ({ x: (i + 0.5) / 18 + (r() - 0.5) * 0.06, y: 0.35 + r() * 0.7, r: 0.28 + r() * 0.22, d: r() < 0.5 ? -1 : 1, v: 0.6 + r() * 0.8, life: 0.55 + r() * 0.45 })) })()
export function kaijuRealOutro(ctx: Ctx, L: Layers, p: number, t: number) {
  const { w, h } = L
  ctx.clearRect(0, 0, w, h)
  // 整片的霧白：頂端最先退、底部最慢
  const top = 1 - ease(clamp01(p / 0.5)), bottom = 1 - ease(clamp01((p - 0.08) / 0.62))
  if (bottom > 0) dustVeil(ctx, w, h, top, bottom)
  // 一團團還沒散的塵：往上飄、往兩側推開、慢慢變薄
  for (const f of PUFFS) {
    const q = clamp01(p / f.life), a = (1 - ease(q)) * 0.7 * clamp01(1.4 - f.y + 0.4) * clamp01(p / 0.12)
    if (a <= 0.003) continue
    const cx = w * f.x + f.d * q * w * 0.12 * f.v, cy = h * (f.y - q * 0.22 * f.v)
    const r = Math.max(w, h) * f.r * (1 + q * 0.5)
    const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, r)
    g.addColorStop(0, `rgba(226,216,198,${a})`); g.addColorStop(0.5, `rgba(222,210,190,${a * 0.45})`); g.addColorStop(1, 'rgba(222,210,190,0)')
    ctx.fillStyle = g; ctx.fillRect(cx - r, cy - r, r * 2, r * 2)
  }
  // 還在空中落下的細灰
  ctx.globalAlpha = Math.max(0, Math.min(1, p / 0.1) * (1 - p * 1.2))
  ash(ctx, w, h, t, 90)
  ctx.globalAlpha = 1
}
