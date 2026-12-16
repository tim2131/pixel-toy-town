// 怪獸館的「寫實新聞片」場景：高解析度繪製，濃霧、灰燼、探照燈光束、火光、膠片顆粒與暗角
// 巨獸為原創的「荒頸獸 RUDO」（以粗脖巨蜥為原型的雙足巨獸），不使用任何既有作品角色
import { rng } from '../pixel/grid'

type Ctx = CanvasRenderingContext2D
interface Layers { w: number; h: number; far: HTMLCanvasElement; mid: HTMLCanvasElement; near: HTMLCanvasElement; noise: HTMLCanvasElement }

const cvs = (w: number, h: number) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c }

/** 鋸齒狀的廢墟剪影（含窗洞、斷裂樓板與鋼筋） */
function ruins(ctx: Ctx, w: number, h: number, base: number, seed: number, minH: number, maxH: number, color: string, detail: string, holes = true) {
  const rand = rng(seed)
  let x = -20
  ctx.fillStyle = color
  while (x < w + 20) {
    const bw = 40 + rand() * 90, bh = minH + rand() * (maxH - minH)
    ctx.beginPath(); ctx.moveTo(x, h)
    ctx.lineTo(x, base - bh)
    // 崩落的屋頂：幾個不規則的缺口
    const steps = 4 + Math.floor(rand() * 5)
    for (let i = 1; i <= steps; i++) ctx.lineTo(x + (bw * i) / steps, base - bh + (rand() < 0.5 ? rand() * bh * 0.35 : -rand() * 6))
    ctx.lineTo(x + bw, h); ctx.closePath(); ctx.fill()
    if (holes) {
      ctx.fillStyle = detail
      for (let wy = base - bh + 14; wy < base - 8; wy += 16) for (let wx = x + 8; wx < x + bw - 12; wx += 14) if (rand() < 0.5) ctx.fillRect(wx, wy, 6, 9)
      // 露出的鋼筋
      ctx.strokeStyle = detail; ctx.lineWidth = 1
      for (let i = 0; i < 3; i++) { const rx = x + rand() * bw; ctx.beginPath(); ctx.moveTo(rx, base - bh + 4); ctx.lineTo(rx + (rand() - 0.5) * 8, base - bh - 8 - rand() * 10); ctx.stroke() }
      ctx.fillStyle = color
    }
    x += bw + rand() * 12
  }
}

export function makeLayers(w: number, h: number): Layers {
  const far = cvs(w, h), mid = cvs(w, h), near = cvs(w, h), noise = cvs(256, 256)
  ruins(far.getContext('2d')!, w, h, h * 0.66, 3, h * 0.08, h * 0.3, '#3b332c', 'rgba(255,170,90,.18)')
  const m = mid.getContext('2d')!
  ruins(m, w, h, h * 0.8, 17, h * 0.1, h * 0.34, '#231d18', 'rgba(10,8,6,.85)')
  const n = near.getContext('2d')!
  const rand = rng(9)
  // 地面與瓦礫
  const g = n.createLinearGradient(0, h * 0.84, 0, h)
  g.addColorStop(0, '#1a1511'); g.addColorStop(1, '#0c0907')
  n.fillStyle = g; n.fillRect(0, h * 0.86, w, h * 0.14)
  for (let i = 0; i < w / 5; i++) {
    const x = rand() * w, y = h * 0.84 + rand() * h * 0.1, s = 3 + rand() * 14
    n.fillStyle = rand() < 0.5 ? '#16110d' : '#2a221b'
    n.beginPath(); n.moveTo(x, y + s); n.lineTo(x + s * 0.4, y); n.lineTo(x + s, y + s * 0.3); n.lineTo(x + s * 1.1, y + s); n.closePath(); n.fill()
  }
  // 傾斜的電線桿與電線
  n.save(); n.translate(w * 0.12, h * 0.9); n.rotate(-0.12); n.fillStyle = '#0f0b08'; n.fillRect(-3, -h * 0.5, 6, h * 0.5); n.fillRect(-26, -h * 0.47, 52, 4); n.restore()
  n.save(); n.translate(w * 0.9, h * 0.9); n.rotate(0.06); n.fillStyle = '#0f0b08'; n.fillRect(-3, -h * 0.44, 6, h * 0.44); n.fillRect(-22, -h * 0.41, 44, 4); n.restore()
  n.strokeStyle = 'rgba(15,11,8,.9)'; n.lineWidth = 1.2
  n.beginPath(); n.moveTo(w * 0.1, h * 0.44); n.quadraticCurveTo(w * 0.5, h * 0.62, w * 0.9, h * 0.48); n.stroke()
  n.beginPath(); n.moveTo(w * 0.1, h * 0.46); n.quadraticCurveTo(w * 0.42, h * 0.66, w * 0.68, h * 0.86); n.stroke()
  // 膠片顆粒（重複使用的雜訊圖）
  const z = noise.getContext('2d')!, img = z.createImageData(256, 256)
  for (let i = 0; i < img.data.length; i += 4) { const v = Math.random() * 255; img.data[i] = img.data[i + 1] = img.data[i + 2] = v; img.data[i + 3] = Math.random() < 0.5 ? 26 : 0 }
  z.putImageData(img, 0, 0)
  return { w, h, far, mid, near, noise }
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

/**
 * 原創巨獸「荒頸獸 RUDO」：以粗脖巨蜥為原型誇張化的雙足巨獸。身體前傾、長尾平衡、
 * 粗壯脖子長著一圈岩石般的尖棘鱗甲、長吻、尾端骨錘；鱗縫與喉嚨透出熔岩光。lit 0～1 為被探照燈照到的程度
 */
export function drawKaiju(ctx: Ctx, x: number, base: number, s: number, t: number, lit = 0) {
  const body = '#15110d', dark = '#0d0a07'
  const ph = t / 900
  const breathe = Math.sin(t / 1100) * 3
  ctx.save()
  ctx.translate(x, base)
  ctx.scale(s, s)
  ctx.fillStyle = body
  // 尾巴：從髖部往右後方延伸，末端是骨錘
  const tw = Math.sin(ph * 0.8) * 10
  ctx.beginPath(); ctx.moveTo(30, -150); ctx.bezierCurveTo(130, -150, 230, -110 + tw, 330, -40 + tw)
  ctx.lineTo(338, -22 + tw); ctx.bezierCurveTo(240, -70 + tw, 140, -96, 40, -100); ctx.closePath(); ctx.fill()
  ctx.beginPath(); ctx.ellipse(342, -30 + tw, 22, 14, 0.5, 0, Math.PI * 2); ctx.fill()
  for (let i = 0; i < 4; i++) { const a = -0.6 + i * 0.5; ctx.beginPath(); ctx.moveTo(342 + Math.cos(a) * 16, -30 + tw + Math.sin(a) * 10); ctx.lineTo(342 + Math.cos(a) * 34, -30 + tw + Math.sin(a) * 26); ctx.lineTo(342 + Math.cos(a + 0.35) * 16, -30 + tw + Math.sin(a + 0.35) * 10); ctx.fill() }
  // 腿：粗壯的後肢，趾行，左右交替（遠的那隻顏色較暗）
  const leg = (phase: number, col: string, dx: number) => {
    const sw = Math.sin(ph + phase) * 16, lift = Math.max(0, Math.sin(ph + phase)) * 10
    ctx.fillStyle = col
    ctx.beginPath(); ctx.moveTo(dx - 10, -160); ctx.bezierCurveTo(dx + 60, -150, dx + 70, -90, dx + 40 + sw * 0.4, -64)
    ctx.lineTo(dx + 26 + sw, -14 - lift); ctx.lineTo(dx - 4 + sw, -10 - lift); ctx.lineTo(dx + 4 + sw * 0.4, -70); ctx.bezierCurveTo(dx - 30, -96, dx - 46, -130, dx - 10, -160); ctx.closePath(); ctx.fill()
    ctx.beginPath(); ctx.moveTo(dx - 26 + sw, -14 - lift); ctx.lineTo(dx + 34 + sw, -14 - lift); ctx.lineTo(dx + 40 + sw, 0 - lift); ctx.lineTo(dx - 36 + sw, 0 - lift); ctx.closePath(); ctx.fill()
    for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.moveTo(dx - 36 + sw + i * 10, -lift); ctx.lineTo(dx - 46 + sw + i * 10, 4 - lift); ctx.lineTo(dx - 30 + sw + i * 10, -2 - lift); ctx.fill() }
  }
  leg(Math.PI, dark, 50)
  // 軀幹：前傾，胸部厚實
  ctx.fillStyle = body
  ctx.beginPath(); ctx.moveTo(60, -170); ctx.bezierCurveTo(40, -230 - breathe, -50, -250 - breathe, -100, -222)
  ctx.bezierCurveTo(-118, -190, -90, -140, -40, -128); ctx.bezierCurveTo(10, -110, 60, -120, 70, -140); ctx.closePath(); ctx.fill()
  // 背上低矮的骨質鱗甲（圓丘狀，不是背鰭）
  for (let i = 0; i < 7; i++) { const bx = 40 - i * 22, by = -214 - Math.sin((i / 6) * Math.PI) * 26 - breathe; ctx.beginPath(); ctx.ellipse(bx, by, 11, 7, -0.3, Math.PI, 0); ctx.fill() }
  leg(0, body, 20)
  // 前肢：粗短有力，三爪
  ctx.beginPath(); ctx.moveTo(-70, -196); ctx.bezierCurveTo(-110, -180, -118, -150, -112, -128); ctx.lineTo(-96, -128); ctx.bezierCurveTo(-94, -150, -80, -170, -50, -178); ctx.closePath(); ctx.fill()
  for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.moveTo(-114 + i * 6, -130); ctx.lineTo(-124 + i * 7, -114); ctx.lineTo(-106 + i * 6, -126); ctx.fill() }
  // 粗脖子＋頭（長吻、微張的嘴）
  const nod = Math.sin(t / 1300) * 4
  ctx.beginPath(); ctx.moveTo(-80, -232 - breathe); ctx.bezierCurveTo(-120, -262, -150, -262 + nod, -176, -250 + nod)
  ctx.lineTo(-250, -236 + nod); ctx.lineTo(-252, -226 + nod); ctx.lineTo(-190, -222 + nod); ctx.lineTo(-246, -214 + nod); ctx.lineTo(-240, -206 + nod)
  ctx.bezierCurveTo(-190, -200 + nod, -150, -196, -118, -186); ctx.bezierCurveTo(-100, -190, -90, -200, -80, -232 - breathe); ctx.closePath(); ctx.fill()
  // 招牌：頸部一圈岩石般的尖棘鱗甲（粗脖巨蜥的頸鱗誇張化）
  const spikes: [number, number, number, number][] = [[-96, -238, -0.5, 26], [-110, -248, -0.9, 30], [-126, -254, -1.3, 32], [-142, -254, -1.7, 28], [-156, -250, -2.1, 22], [-104, -214, -2.6, 20], [-122, -206, -2.9, 18], [-90, -222, -0.2, 22]]
  for (const [sx, sy, a, len] of spikes) {
    const yy = sy - breathe * 0.6 + (sx < -140 ? nod * 0.5 : 0)
    ctx.beginPath(); ctx.moveTo(sx + Math.cos(a + 1.57) * 7, yy + Math.sin(a + 1.57) * 7)
    ctx.lineTo(sx + Math.cos(a) * len, yy + Math.sin(a) * len); ctx.lineTo(sx + Math.cos(a - 1.57) * 7, yy + Math.sin(a - 1.57) * 7); ctx.closePath(); ctx.fill()
  }
  // 熔岩光：喉嚨、口中、鱗縫、眼睛（疊加發光）
  ctx.globalCompositeOperation = 'lighter'
  const glow = 0.5 + Math.sin(t / 260) * 0.18 + Math.sin(t / 91) * 0.07
  const seam = (pts: [number, number][], wdt: number) => {
    ctx.strokeStyle = `rgba(255,100,35,${glow})`; ctx.lineWidth = wdt; ctx.lineCap = 'round'; ctx.lineJoin = 'round'
    ctx.beginPath(); pts.forEach(([px, py], i) => (i ? ctx.lineTo(px, py) : ctx.moveTo(px, py))); ctx.stroke()
    ctx.strokeStyle = `rgba(255,205,130,${glow * 0.75})`; ctx.lineWidth = wdt * 0.35; ctx.stroke()
  }
  seam([[-196, -222 + nod], [-232, -219 + nod]], 4)
  seam([[-120, -196], [-104, -186], [-86, -192]], 3)
  seam([[-60, -150], [-40, -140], [-18, -148], [6, -136]], 3)
  seam([[20, -200], [40, -186]], 2.5); seam([[100, -128], [140, -118], [180, -104]], 2.5)
  const eg = ctx.createRadialGradient(-188, -240 + nod, 0, -188, -240 + nod, 11)
  eg.addColorStop(0, `rgba(255,230,150,${0.85 * glow + 0.15})`); eg.addColorStop(1, 'rgba(255,120,40,0)')
  ctx.fillStyle = eg; ctx.fillRect(-200, -252 + nod, 24, 24)
  // 探照燈掃到時：頸部尖棘與背部的輪廓光
  if (lit > 0) {
    ctx.strokeStyle = `rgba(255,245,220,${0.45 * lit})`; ctx.lineWidth = 2.5
    ctx.beginPath(); ctx.moveTo(60, -170); ctx.bezierCurveTo(40, -230, -50, -250, -100, -222); ctx.stroke()
    for (const [sx, sy, a, len] of spikes.slice(0, 5)) { ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(sx + Math.cos(a) * len, sy + Math.sin(a) * len); ctx.stroke() }
  }
  ctx.restore()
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
    g.addColorStop(0, `rgba(40,33,27,${0.55 * (1 - p)})`); g.addColorStop(1, 'rgba(40,33,27,0)')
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

/** 老新聞片效果：褐色調、顆粒、刮痕、亮度閃爍、暗角 */
function film(ctx: Ctx, L: Layers, t: number, flicker = 1) {
  const { w, h } = L
  ctx.save()
  ctx.globalCompositeOperation = 'multiply'; ctx.fillStyle = 'rgba(214,180,130,.55)'; ctx.fillRect(0, 0, w, h)
  ctx.globalCompositeOperation = 'source-over'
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
  const kx = w * 0.58 + Math.sin(t / 14000) * w * 0.08, s = Math.min(1.05, h / 360)
  const ang = beams(ctx, w, h, t)
  // 光束角度接近巨獸方向時，巨獸輪廓被照亮
  const kAng = Math.atan2(h * 0.62 - h * 0.86, kx - w * 0.68)
  const lit = Math.max(0, 1 - Math.abs(ang[1] - kAng) * 4)
  drawKaiju(ctx, kx, h * 0.8, s, t, lit)
  smokeColumn(ctx, w * 0.2, h * 0.72, h, t, 0); smokeColumn(ctx, w * 0.84, h * 0.75, h, t, 1)
  ctx.drawImage(L.mid, 0, 0)
  fog(ctx, w, h, h * 0.84, h * 0.08, 0.28, t)
  ctx.drawImage(L.near, 0, 0)
  ash(ctx, w, h, t)
  film(ctx, L, t)
}

/** 開場：霧中巨影 → 地面震動 → 尾巴橫掃抹平前景的老房子 → 煙塵散去露出頁面（k 為 0～1 的進度） */
export function kaijuRealIntro(ctx: Ctx, L: Layers, k: number, t: number) {
  const { w, h } = L
  const shake = k > 0.22 && k < 0.7 ? (Math.random() - 0.5) * (k < 0.5 ? 6 : 12) : 0
  ctx.save(); ctx.translate(shake, shake * 0.4)
  sky(ctx, w, h, t)
  ctx.drawImage(L.far, 0, 0)
  fog(ctx, w, h, h * 0.62, h * 0.14, 0.45, t)
  drawKaiju(ctx, w * 0.7, h * 0.84, Math.min(1.3, h / 330), t, k > 0.15 ? 0.6 : 0)
  ctx.drawImage(L.mid, 0, 0)
  // 前景老房子（擋住畫面中央）
  const hx = w / 2, base = h * 0.92, hw = Math.min(w * 0.6, h * 1.2), hh = h * 0.58
  const sweep = Math.min(1, Math.max(0, (k - 0.42) / 0.2))
  const broken = k > 0.52
  if (!broken) {
    const top = base - hh
    const g = ctx.createLinearGradient(0, top, 0, base)
    g.addColorStop(0, '#4a3a2c'); g.addColorStop(1, '#2a2019')
    ctx.fillStyle = g; ctx.fillRect(hx - hw / 2, top, hw, hh)
    ctx.fillStyle = '#1b140f'; ctx.beginPath(); ctx.moveTo(hx - hw / 2 - 14, top + 4); ctx.lineTo(hx, top - hh * 0.22); ctx.lineTo(hx + hw / 2 + 14, top + 4); ctx.closePath(); ctx.fill()
    for (let r = 0; r < 2; r++) for (let c = 0; c < 4; c++) {
      const wx = hx - hw / 2 + hw * (0.08 + c * 0.235), wy = top + hh * (0.14 + r * 0.38)
      const lit = (r + c) % 3 === 0
      ctx.fillStyle = lit ? 'rgba(255,190,110,.75)' : '#140f0b'; ctx.fillRect(wx, wy, hw * 0.15, hh * 0.22)
      ctx.fillStyle = '#2a2019'; ctx.fillRect(wx + hw * 0.072, wy, 2, hh * 0.22)
    }
    ctx.fillStyle = '#d9c7a1'; ctx.fillRect(hx - hw * 0.2, top + hh * 0.08 - 2, hw * 0.4, hh * 0.09)
    ctx.fillStyle = '#2a2019'; ctx.font = `${Math.round(hh * 0.065)}px "Noto Serif TC", "PingFang TC", serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
    ctx.fillText('玩 具 舖', hx, top + hh * 0.125)
  } else {
    // 被抹平後的殘骸與碎塊
    const p = Math.min(1, (k - 0.52) / 0.48)
    const rand = rng(44)
    for (let i = 0; i < 70; i++) {
      const vx = (rand() - 0.78) * w * 1.1, vy = -rand() * h * 0.9, rot = (rand() - 0.5) * 8
      const x = hx + (rand() - 0.5) * hw + vx * p, y = base - rand() * hh + vy * p + h * 1.4 * p * p
      const sz = 4 + rand() * hw * 0.05
      ctx.save(); ctx.translate(x, y); ctx.rotate(rot * p); ctx.fillStyle = rand() < 0.5 ? '#3a2c21' : '#5a4634'; ctx.fillRect(-sz / 2, -sz / 3, sz, sz * 0.66); ctx.restore()
    }
    ctx.fillStyle = '#1a140f'; ctx.fillRect(hx - hw / 2, base - hh * 0.06, hw, hh * 0.06)
  }
  // 尾巴：從右邊橫掃過來，帶殘影
  if (k > 0.38 && k < 0.78) {
    const s = Math.min(1.6, h / 300)
    for (let ghost = 3; ghost >= 0; ghost--) {
      const sk = Math.max(0, sweep - ghost * 0.05)
      const tx = w * 1.3 - sk * w * 1.9
      ctx.globalAlpha = ghost ? 0.18 : 1
      ctx.save(); ctx.translate(tx, base - hh * 0.42); ctx.scale(s, s)
      ctx.fillStyle = '#120d0a'
      ctx.beginPath(); ctx.moveTo(-40, 0); ctx.bezierCurveTo(60, -50, 260, -40, 520, -10); ctx.lineTo(520, 50); ctx.bezierCurveTo(260, 40, 60, 50, -40, 30); ctx.closePath(); ctx.fill()
      ctx.beginPath(); ctx.ellipse(-52, 15, 34, 22, 0, 0, Math.PI * 2); ctx.fill()
      for (let i = 0; i < 5; i++) { const a = Math.PI * 0.6 + i * 0.32; ctx.beginPath(); ctx.moveTo(-52 + Math.cos(a) * 26, 15 + Math.sin(a) * 16); ctx.lineTo(-52 + Math.cos(a) * 54, 15 + Math.sin(a) * 40); ctx.lineTo(-52 + Math.cos(a + 0.3) * 26, 15 + Math.sin(a + 0.3) * 16); ctx.fill() }
      if (!ghost) {
        ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = 'rgba(255,110,40,.7)'; ctx.lineWidth = 4
        ctx.beginPath(); ctx.moveTo(10, 4); ctx.lineTo(60, -10); ctx.lineTo(110, 2); ctx.lineTo(170, -14); ctx.lineTo(240, 0); ctx.stroke()
      }
      ctx.restore(); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'
    }
  }
  // 煙塵：從房子位置擴散，最後整片變亮後淡出
  if (k > 0.5) {
    const p = Math.min(1, (k - 0.5) / 0.5)
    for (let i = 0; i < 12; i++) {
      const cx = hx + (i - 5.5) * hw * 0.12, cy = base - hh * 0.2 - p * hh * 0.2
      const r = hh * (0.3 + p * 0.9) * (0.7 + (i % 3) * 0.15)
      const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, r)
      g.addColorStop(0, `rgba(180,160,130,${0.7 * (1 - p * 0.6)})`); g.addColorStop(1, 'rgba(180,160,130,0)')
      ctx.fillStyle = g; ctx.fillRect(cx - r, cy - r, r * 2, r * 2)
    }
  }
  ctx.drawImage(L.near, 0, 0)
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
