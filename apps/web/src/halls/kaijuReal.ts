// 怪獸館的「寫實新聞片」場景：高解析度繪製，濃霧、灰燼、探照燈光束、火光、膠片顆粒與暗角
// 巨獸為原創的「荒頸獸 RUDO」（以粗脖巨蜥為原型的雙足巨獸），不使用任何既有作品角色
import { rng } from '../pixel/grid'
import { buildCity, type Fire } from './kaijuCity'
import { drawHouse, makeHouse, type House } from './kaijuHouse'
import { drawKaijuBody, drawKaijuGlow, drawTailCloseup, idlePose, makeKaijuArt, type KaijuArt } from './kaijuPaint'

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
export function kaijuRealHero(ctx: Ctx, L: Layers, t: number) {
  const { w, h } = L
  sky(ctx, w, h, t)
  ctx.drawImage(L.far, 0, 0)
  fog(ctx, w, h, h * 0.62, h * 0.12, 0.35, t)
  const kx = (w < 700 ? w * 0.55 : w * 0.66) + Math.sin(t / 14000) * w * 0.05, s = Math.min(1.25, h / 330, w / 560)
  const ang = beams(ctx, w, h, t)
  // 光束角度接近巨獸方向時，巨獸輪廓被照亮
  const kAng = Math.atan2(h * 0.62 - h * 0.86, kx - w * 0.68)
  const lit = Math.max(0, 1 - Math.abs(ang[1] - kAng) * 4)
  const pose = idlePose(t)
  drawKaijuBody(ctx, L.art, kx, h * 0.8, s, pose, lit)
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
  drawKaijuGlow(ctx, kx, h * 0.8, s, pose, t)
  ash(ctx, w, h, t)
  film(ctx, L, t)
}

/** 開場：霧中巨影 → 地面震動 → 尾巴橫掃抹平前景的老房子 → 煙塵散去露出頁面（k 為 0～1 的進度） */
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
  const ks = Math.min(1.45, h / 300, w / (w < 700 ? 290 : 520)), kx = w * (w < 700 ? 0.84 : 0.72), kb = h * (w < 700 ? 0.74 : 0.84)
  const roar = k > 0.18 && k < 0.42
  const pose = { ...idlePose(t), head: roar ? -0.16 + Math.sin(t / 60) * 0.01 : idlePose(t).head, jaw: roar ? 1 : 0, tail: k > 0.36 && k < 0.6 ? -0.25 : idlePose(t).tail }
  drawKaijuBody(ctx, L.art, kx, kb, ks, pose, k > 0.12 ? 0.7 : 0.2)
  fog(ctx, w, h, h * 0.76, h * 0.12, 0.4, t)
  ctx.drawImage(L.mid, 0, 0)
  // 前景：1940 年代兩層木造街屋（擋住畫面中央），被尾巴依序掃碎
  const hx = w / 2, base = h * 0.93, hw = Math.min(w * (w < 700 ? 0.96 : 0.62), h * 1.05)
  const house = houseFor(L, hw), hh = house.h
  const sweep = Math.min(1, Math.max(0, (k - 0.42) / 0.2))
  // 尾巴從畫面右側（巨獸那邊）掃進來，尾錘在前、尾根留在畫面外
  const ts = Math.max(Math.min(3.2, h / 150), w / 250)
  const tipX = (sk: number) => w - sk * w * 1.05
  const hitAt = (col: number) => { const cx = hx - hw / 2 + col * hw; return 0.42 + ((w - cx) / (w * 1.05)) * 0.2 }
  const firstHit = hitAt(1)
  drawHouse(ctx, house, hx - hw / 2, base - hh, (col) => (k - hitAt(col)) / 0.45, h * 0.9)
  const drop = k > 0.62 ? ((k - 0.62) / 0.18) ** 1.6 * h * 0.9 : 0
  const tail = (sk: number) => { ctx.save(); ctx.translate(tipX(sk) + 318 * ts, drop); ctx.scale(-1, 1); drawTailCloseup(ctx, L.art, 0, base - hh * 0.42 - 60 * ts * 0.3, ts, -0.32 + sk * 0.06, t); ctx.restore() }
  if (k > 0.4 && k < 0.8) {
    const blur = 'filter' in ctx
    for (let ghost = 2; ghost >= 1; ghost--) {
      const sk = Math.max(0, sweep - ghost * 0.05)
      ctx.save(); ctx.globalAlpha = 0.22 / ghost; if (blur) ctx.filter = `blur(${6 * ghost}px) brightness(0.45)`
      tail(sk); ctx.restore()
    }
    // 尾巴掃過的地面捲起塵土
    const lx = tipX(sweep)
    for (let i = 0; i < 10; i++) {
      const dx = lx + i * w * 0.05, rr = h * (0.05 + i * 0.012), cy = base - rr * 0.4 - (i % 3) * 6
      const gd = ctx.createRadialGradient(dx, cy, 0, dx, cy, rr)
      gd.addColorStop(0, `rgba(120,100,78,${0.5 * (1 - i / 10)})`); gd.addColorStop(1, 'rgba(120,100,78,0)')
      ctx.fillStyle = gd; ctx.fillRect(dx - rr, cy - rr, rr * 2, rr * 2)
    }
    tail(sweep)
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
  maskHouse(() => { windowFires(ctx, L.fires, t); drawKaijuGlow(ctx, kx, kb, ks, pose, t, roar ? 1.6 : 1) })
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
