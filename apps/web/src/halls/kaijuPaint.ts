// 寫實巨獸「荒頸獸 RUDO」的繪製：先把尾巴、身體、頭頸三個部位各畫成一張高解析度圖
// （岩質鱗片紋理 → 形體明暗 → 邊緣內陰影 → 背光輪廓光），每一格只做旋轉／位移與動態發光，效能穩定
import { rng } from '../pixel/grid'

type Ctx = CanvasRenderingContext2D
const cvs = (w: number, h: number) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.ceil(w)); c.height = Math.max(1, Math.ceil(h)); return c }

/** 岩質鱗片紋理：大小不一的鱗片（上亮下暗、深色縫）＋裂紋＋雜點，可無縫重複 */
let texCache: HTMLCanvasElement | null = null
function scaleTexture() {
  if (texCache) return texCache
  const S = 256, c = cvs(S, S), g = c.getContext('2d')!
  g.fillStyle = '#1c1712'; g.fillRect(0, 0, S, S)
  const rand = rng(77)
  const scale = (x: number, y: number, r: number) => {
    for (const ox of [-S, 0, S]) for (const oy of [-S, 0, S]) {
      const cx = x + ox, cy = y + oy
      if (cx < -r || cx > S + r || cy < -r || cy > S + r) continue
      const gr = g.createRadialGradient(cx - r * 0.35, cy - r * 0.45, r * 0.1, cx, cy, r)
      const l = 34 + rand() * 18
      gr.addColorStop(0, `hsl(28, 12%, ${l}%)`); gr.addColorStop(0.7, `hsl(25, 14%, ${l * 0.55}%)`); gr.addColorStop(1, 'hsl(20, 18%, 7%)')
      g.fillStyle = gr
      g.beginPath(); g.ellipse(cx, cy, r, r * (0.7 + rand() * 0.25), rand() * Math.PI, 0, Math.PI * 2); g.fill()
    }
  }
  for (let i = 0; i < 900; i++) scale(rand() * S, rand() * S, 3 + rand() * 7)
  for (let i = 0; i < 60; i++) scale(rand() * S, rand() * S, 9 + rand() * 6)
  // 裂紋
  g.strokeStyle = 'rgba(8,6,4,.7)'; g.lineWidth = 1
  for (let i = 0; i < 26; i++) { let x = rand() * S, y = rand() * S; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 6; k++) { x += (rand() - 0.5) * 18; y += (rand() - 0.5) * 18; g.lineTo(x, y) } g.stroke() }
  // 雜點
  const img = g.getImageData(0, 0, S, S)
  for (let i = 0; i < img.data.length; i += 4) { const n = (rand() - 0.5) * 22; img.data[i] += n; img.data[i + 1] += n; img.data[i + 2] += n }
  g.putImageData(img, 0, 0)
  return (texCache = c)
}

interface Part { c: HTMLCanvasElement; rimW: HTMLCanvasElement; rimC: HTMLCanvasElement; x: number; y: number; q: number }

/** 把一個部位畫成圖：bbox 為部位的單位座標範圍，q 為每單位幾個像素 */
function paint(shape: (g: Ctx) => void, bbox: [number, number, number, number], q: number, shadeDir: number): Part {
  const [x0, y0, x1, y1] = bbox
  const W = (x1 - x0) * q, H = (y1 - y0) * q
  const mk = () => { const c = cvs(W, H), g = c.getContext('2d')!; g.setTransform(q, 0, 0, q, -x0 * q, -y0 * q); return { c, g } }
  // 遮罩
  const M = mk(); M.g.fillStyle = '#000'; shape(M.g)
  // 底色＋紋理
  const P = mk()
  const pat = P.g.createPattern(scaleTexture(), 'repeat')!
  pat.setTransform(new DOMMatrix().scale(0.42))
  P.g.fillStyle = pat; shape(P.g)
  P.g.setTransform(1, 0, 0, 1, 0, 0)
  P.g.globalCompositeOperation = 'source-atop'
  // 形體明暗：上方受光、下方背光（shadeDir 讓部位依朝向調整）
  const lg = P.g.createLinearGradient(0, 0, W * 0.2 * shadeDir, H)
  lg.addColorStop(0, 'rgba(255,238,215,.22)'); lg.addColorStop(0.45, 'rgba(0,0,0,0)'); lg.addColorStop(1, 'rgba(0,0,0,.72)')
  P.g.fillStyle = lg; P.g.fillRect(0, 0, W, H)
  // 邊緣內陰影：讓形體有圓度（不支援 filter 的瀏覽器會略過模糊，仍可用）
  P.g.filter = `blur(${Math.max(2, q * 5)}px)`
  P.g.globalCompositeOperation = 'source-atop'
  P.g.strokeStyle = 'rgba(0,0,0,.75)'; P.g.lineWidth = q * 16
  P.g.setTransform(q, 0, 0, q, -x0 * q, -y0 * q)
  // 用同一個形狀函式描邊：把 fill 換成 stroke，其他方法照常（Proxy 綁定原本的 context）
  const strokeOnly = new Proxy(P.g, { get: (o, k) => (k === 'fill' ? () => o.stroke() : typeof (o as never)[k] === 'function' ? ((o as never)[k] as (...a: unknown[]) => unknown).bind(o) : (o as never)[k]), set: (o, k, v) => { (o as unknown as Record<string | symbol, unknown>)[k] = v; return true } })
  shape(strokeOnly)
  P.g.filter = 'none'
  P.g.setTransform(1, 0, 0, 1, 0, 0)
  P.g.globalCompositeOperation = 'destination-in'; P.g.drawImage(M.c, 0, 0)
  // 輪廓光：遮罩減去位移後的遮罩，留下一側的細邊
  const rim = (dx: number, dy: number, color: string) => {
    const R = cvs(W, H), r = R.getContext('2d')!
    r.drawImage(M.c, 0, 0); r.globalCompositeOperation = 'destination-out'; r.drawImage(M.c, dx * q, dy * q)
    r.globalCompositeOperation = 'source-in'; r.fillStyle = color; r.fillRect(0, 0, W, H)
    return R
  }
  return { c: P.c, rimW: rim(3, 4, 'rgba(235,240,255,1)'), rimC: rim(-4, 2.5, 'rgba(255,140,60,1)'), x: x0, y: y0, q }
}

/* ------------------------------------------------------------ 形狀（單位座標，腳底 y = 0，面向左） */
const TAIL_PIVOT: [number, number] = [36, -138]
function tailShape(g: Ctx) {
  g.beginPath(); g.moveTo(-6, -24)
  g.bezierCurveTo(90, -30, 190, 0, 292, 78); g.lineTo(300, 96)
  g.bezierCurveTo(196, 46, 104, 34, -6, 34); g.closePath(); g.fill()
  // 尾端骨錘與骨刺
  g.beginPath(); g.ellipse(306, 92, 24, 16, 0.6, 0, Math.PI * 2); g.fill()
  for (let i = 0; i < 5; i++) { const a = -0.9 + i * 0.5; g.beginPath(); g.moveTo(306 + Math.cos(a) * 18, 92 + Math.sin(a) * 12); g.lineTo(306 + Math.cos(a + 0.18) * 40, 92 + Math.sin(a + 0.18) * 30); g.lineTo(306 + Math.cos(a + 0.36) * 18, 92 + Math.sin(a + 0.36) * 12); g.fill() }
  // 尾巴上緣的低矮骨瘤
  for (let i = 0; i < 6; i++) { const t = 0.1 + i * 0.14, x = 290 * t, y = -26 + t * t * 100; g.beginPath(); g.ellipse(x, y, 10 - i, 6 - i * 0.6, 0.2 + t, Math.PI, 0); g.fill() }
}
function bodyShape(g: Ctx) {
  // 遠側後腿（稍後退）
  g.beginPath(); g.moveTo(40, -165); g.bezierCurveTo(110, -150, 116, -86, 82, -62); g.lineTo(70, -14); g.lineTo(44, -10); g.lineTo(52, -66); g.bezierCurveTo(14, -96, 4, -140, 40, -165); g.closePath(); g.fill()
  g.beginPath(); g.moveTo(26, -14); g.lineTo(84, -14); g.lineTo(92, 0); g.lineTo(18, 0); g.closePath(); g.fill()
  // 軀幹：前傾、胸部厚
  g.beginPath(); g.moveTo(70, -176); g.bezierCurveTo(50, -238, -46, -262, -104, -228)
  g.bezierCurveTo(-124, -196, -96, -142, -44, -126); g.bezierCurveTo(8, -108, 64, -116, 80, -142); g.closePath(); g.fill()
  // 背上骨瘤（圓丘，不是背鰭）
  for (let i = 0; i < 7; i++) { const bx = 44 - i * 22, by = -220 - Math.sin((i / 6) * Math.PI) * 28; g.beginPath(); g.ellipse(bx, by, 12, 8, -0.3, Math.PI, 0); g.fill() }
  // 近側後腿：粗壯大腿＋趾行小腿＋腳掌三趾
  g.beginPath(); g.moveTo(4, -170); g.bezierCurveTo(78, -164, 92, -96, 56, -68); g.lineTo(36, -12); g.lineTo(6, -10); g.lineTo(18, -72); g.bezierCurveTo(-30, -100, -42, -148, 4, -170); g.closePath(); g.fill()
  g.beginPath(); g.moveTo(-14, -14); g.lineTo(46, -14); g.lineTo(54, 0); g.lineTo(-24, 0); g.closePath(); g.fill()
  for (let i = 0; i < 3; i++) { g.beginPath(); g.moveTo(-24 + i * 11, -2); g.lineTo(-38 + i * 11, 6); g.lineTo(-16 + i * 11, -1); g.fill() }
  // 前肢：粗短，三爪
  g.beginPath(); g.moveTo(-74, -200); g.bezierCurveTo(-116, -184, -124, -152, -116, -128); g.lineTo(-98, -126); g.bezierCurveTo(-96, -150, -82, -172, -50, -182); g.closePath(); g.fill()
  for (let i = 0; i < 3; i++) { g.beginPath(); g.moveTo(-118 + i * 7, -130); g.lineTo(-130 + i * 8, -110); g.lineTo(-108 + i * 7, -126); g.fill() }
}
const HEAD_PIVOT: [number, number] = [-84, -222]
function headShape(g: Ctx, jaw = 0) {
  // 粗脖子（帶皺褶）＋長吻；jaw 0～1 為張嘴程度
  g.beginPath(); g.moveTo(4, -14); g.bezierCurveTo(-34, -46, -70, -44, -96, -32)
  g.lineTo(-168, -16); g.bezierCurveTo(-176, -12, -176, -4, -168, 0)
  g.lineTo(-110, 4 + jaw * 4); g.lineTo(-160, 14 + jaw * 22); g.lineTo(-156, 22 + jaw * 26)
  g.bezierCurveTo(-110, 26 + jaw * 10, -68, 30, -36, 38); g.bezierCurveTo(-16, 30, -2, 18, 4, -14); g.closePath(); g.fill()
  // 眉骨
  g.beginPath(); g.ellipse(-104, -30, 16, 7, -0.15, Math.PI, 0); g.fill()
  // 招牌：頸部一圈岩石般的尖棘鱗甲
  const spikes: [number, number, number, number][] = [[-10, -18, -0.5, 28], [-26, -30, -0.9, 34], [-44, -36, -1.3, 36], [-62, -36, -1.7, 30], [-78, -32, -2.1, 22], [-20, 10, -2.6, 20], [-40, 18, -2.9, 18], [-4, 0, -0.2, 24]]
  for (const [sx, sy, a, len] of spikes) {
    g.beginPath(); g.moveTo(sx + Math.cos(a + 1.57) * 8, sy + Math.sin(a + 1.57) * 8)
    g.lineTo(sx + Math.cos(a) * len, sy + Math.sin(a) * len); g.lineTo(sx + Math.cos(a - 1.57) * 8, sy + Math.sin(a - 1.57) * 8); g.closePath(); g.fill()
  }
}

export interface KaijuArt { tail: Part; body: Part; head: Part; headOpen: Part; q: number }
/** q：每個單位幾個像素（= 繪製縮放 × 裝置像素比） */
export function makeKaijuArt(q: number): KaijuArt {
  const qq = Math.min(3, Math.max(0.6, q))
  return {
    tail: paint(tailShape, [-20, -70, 360, 140], qq, 1),
    body: paint(bodyShape, [-140, -275, 130, 12], qq, -1),
    head: paint((g) => headShape(g, 0), [-190, -75, 40, 60], qq, -1),
    headOpen: paint((g) => headShape(g, 1), [-190, -75, 40, 80], qq, -1),
    q: qq,
  }
}

function drawPart(ctx: Ctx, p: Part, lit: number, warm: number) {
  const w = p.c.width / p.q, h = p.c.height / p.q
  ctx.drawImage(p.c, p.x, p.y, w, h)
  ctx.save(); ctx.globalCompositeOperation = 'lighter'
  if (warm > 0) { ctx.globalAlpha = warm; ctx.drawImage(p.rimC, p.x, p.y, w, h) }
  if (lit > 0) { ctx.globalAlpha = lit * 0.9; ctx.drawImage(p.rimW, p.x, p.y, w, h) }
  ctx.restore()
}

export interface Pose { tail: number; head: number; jaw: number; breathe: number }
export const idlePose = (t: number): Pose => ({ tail: Math.sin(t / 1700) * 0.06, head: Math.sin(t / 1300) * 0.03, jaw: 0, breathe: Math.sin(t / 1100) })

/** 畫整隻巨獸（不含發光）；x, base 為畫面座標，s 為縮放 */
export function drawKaijuBody(ctx: Ctx, art: KaijuArt, x: number, base: number, s: number, pose: Pose, lit = 0, warm = 0.55) {
  ctx.save(); ctx.translate(x, base); ctx.scale(s, s)
  // 地面接觸陰影
  const sh = ctx.createRadialGradient(10, 2, 0, 10, 2, 170)
  sh.addColorStop(0, 'rgba(0,0,0,.55)'); sh.addColorStop(1, 'rgba(0,0,0,0)')
  ctx.save(); ctx.scale(1, 0.18); ctx.fillStyle = sh; ctx.fillRect(-170, -160, 340, 320); ctx.restore()
  ctx.save(); ctx.translate(...TAIL_PIVOT); ctx.rotate(pose.tail); drawPart(ctx, art.tail, lit * 0.6, warm); ctx.restore()
  ctx.save(); ctx.translate(0, pose.breathe * -1.5); ctx.scale(1, 1 + pose.breathe * 0.006); drawPart(ctx, art.body, lit, warm); ctx.restore()
  ctx.save(); ctx.translate(HEAD_PIVOT[0], HEAD_PIVOT[1] - pose.breathe * 2); ctx.rotate(pose.head); drawPart(ctx, pose.jaw > 0.5 ? art.headOpen : art.head, lit, warm); ctx.restore()
  ctx.restore()
}

/** 發光（熔岩裂縫、喉嚨、眼睛）：在調色之後才畫，保持鮮豔 */
export function drawKaijuGlow(ctx: Ctx, x: number, base: number, s: number, pose: Pose, t: number, boost = 1) {
  const glow = (0.55 + Math.sin(t / 260) * 0.16 + Math.sin(t / 91) * 0.07) * boost
  ctx.save(); ctx.translate(x, base); ctx.scale(s, s)
  ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round'; ctx.lineJoin = 'round'
  const seam = (raw: [number, number][], w: number) => {
    // 裂縫不要是直線：每段細分並加上固定的抖動，看起來像岩縫
    const pts: [number, number][] = []
    raw.forEach(([px, py], i) => {
      if (i) { const [qx, qy] = raw[i - 1]; for (let k = 1; k < 4; k++) { const tt = k / 4, j = Math.sin(px * 1.7 + k * 2.3 + py) * 2.6; pts.push([qx + (px - qx) * tt + j * 0.5, qy + (py - qy) * tt + j]) } }
      pts.push([px, py])
    })
    w *= 0.7
    ctx.shadowColor = 'rgba(255,110,30,.9)'; ctx.shadowBlur = 14 * s
    ctx.strokeStyle = `rgba(255,96,28,${Math.min(1, glow)})`; ctx.lineWidth = w
    ctx.beginPath(); pts.forEach(([px, py], i) => (i ? ctx.lineTo(px, py) : ctx.moveTo(px, py))); ctx.stroke()
    ctx.shadowBlur = 0; ctx.strokeStyle = `rgba(255,214,140,${Math.min(1, glow * 0.8)})`; ctx.lineWidth = w * 0.35; ctx.stroke()
  }
  ctx.save(); ctx.translate(0, pose.breathe * -1.5)
  seam([[-60, -152], [-40, -140], [-20, -150], [4, -136], [26, -146]], 3)
  seam([[16, -206], [34, -190], [50, -198]], 2.2)
  seam([[-30, -214], [-12, -200]], 2)
  ctx.restore()
  ctx.save(); ctx.translate(TAIL_PIVOT[0], TAIL_PIVOT[1]); ctx.rotate(pose.tail)
  seam([[70, 4], [110, 12], [150, 26], [196, 44]], 2.4)
  ctx.restore()
  ctx.save(); ctx.translate(HEAD_PIVOT[0], HEAD_PIVOT[1] - pose.breathe * 2); ctx.rotate(pose.head)
  seam([[-114, 6 + pose.jaw * 8], [-150, 10 + pose.jaw * 18]], 3 + pose.jaw * 5)
  seam([[-30, 8], [-14, 18], [2, 10]], 2.5)
  // 眼睛
  const eg = ctx.createRadialGradient(-110, -20, 0, -110, -20, 14)
  eg.addColorStop(0, `rgba(255,236,170,${Math.min(1, 0.6 * glow + 0.35)})`); eg.addColorStop(0.35, `rgba(255,140,50,${0.5 * glow})`); eg.addColorStop(1, 'rgba(255,90,20,0)')
  ctx.fillStyle = eg; ctx.fillRect(-126, -36, 32, 32)
  if (pose.jaw > 0.5) { const mg = ctx.createRadialGradient(-140, 16, 0, -140, 16, 40); mg.addColorStop(0, `rgba(255,170,80,${0.7 * glow})`); mg.addColorStop(1, 'rgba(255,80,20,0)'); ctx.fillStyle = mg; ctx.fillRect(-180, -24, 80, 80) }
  ctx.restore()
  ctx.restore()
}

/** 開場特寫用：單獨畫一條巨大的尾巴（含發光），角度 a */
export function drawTailCloseup(ctx: Ctx, art: KaijuArt, x: number, y: number, s: number, a: number, t: number) {
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s); ctx.rotate(a)
  drawPart(ctx, art.tail, 0.35, 0.8)
  ctx.globalCompositeOperation = 'lighter'; ctx.shadowColor = 'rgba(255,110,30,.9)'; ctx.shadowBlur = 16 * s
  ctx.strokeStyle = `rgba(255,100,30,${0.75 + Math.sin(t / 90) * 0.15})`; ctx.lineWidth = 3; ctx.lineCap = 'round'
  ctx.beginPath(); ctx.moveTo(70, 4); ctx.lineTo(110, 12); ctx.lineTo(150, 26); ctx.lineTo(196, 44); ctx.stroke()
  ctx.restore()
}
