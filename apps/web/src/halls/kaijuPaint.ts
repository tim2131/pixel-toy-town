// 寫實巨獸「荒頸獸 RUDO」的繪製：先把尾巴、身體、頭頸三個部位各畫成一張高解析度圖
// （岩質鱗片紋理 → 形體明暗 → 邊緣內陰影 → 背光輪廓光），每一格只做旋轉／位移與動態發光，效能穩定
import { rng } from '../pixel/grid'

type Ctx = CanvasRenderingContext2D
const cvs = (w: number, h: number) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.ceil(w)); c.height = Math.max(1, Math.ceil(h)); return c }

/**
 * 皮膚紋理：多層平滑雜訊做出起伏的瘤狀厚皮，再用「脊線雜訊」刻出深溝與龜裂（像結痂的熔岩岩殼），可無縫重複。
 * 刻意不用整齊的鱗片，避免卡通感。
 */
let texCache: HTMLCanvasElement | null = null
function scaleTexture() {
  if (texCache) return texCache
  const S = 256, c = cvs(S, S), g = c.getContext('2d')!
  const rand = rng(77)
  const grid = (n: number) => { const a = new Float32Array(n * n); for (let i = 0; i < a.length; i++) a[i] = rand(); return a }
  const oct = [8, 16, 32, 64].map((n) => ({ n, v: grid(n) }))
  const smooth = (t: number) => t * t * (3 - 2 * t)
  const noise = (o: { n: number; v: Float32Array }, x: number, y: number) => {
    const fx = (x / S) * o.n, fy = (y / S) * o.n, ix = Math.floor(fx), iy = Math.floor(fy), tx = smooth(fx - ix), ty = smooth(fy - iy)
    const at = (i: number, j: number) => o.v[((j + o.n) % o.n) * o.n + ((i + o.n) % o.n)]
    const a = at(ix, iy), b = at(ix + 1, iy), cc = at(ix, iy + 1), d = at(ix + 1, iy + 1)
    return a + (b - a) * tx + (cc - a) * ty + (a - b - cc + d) * tx * ty
  }
  const img = g.createImageData(S, S)
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const n1 = noise(oct[0], x, y), n2 = noise(oct[1], x, y), n3 = noise(oct[2], x, y), n4 = noise(oct[3], x, y)
    const bump = n1 * 0.45 + n2 * 0.3 + n3 * 0.17 + n4 * 0.08
    const ridge = 1 - Math.abs(n2 * 2 - 1), ridge2 = 1 - Math.abs(n3 * 2 - 1)
    let L = 7 + bump * 26
    if (ridge > 0.9) L -= (ridge - 0.9) * 120 // 深溝
    if (ridge2 > 0.93) L -= (ridge2 - 0.93) * 140 // 細裂
    if (n4 > 0.78 && bump > 0.55) L += 8 // 瘤頂的濕亮點
    L = Math.max(2, L + (rand() - 0.5) * 3)
    const i = (y * S + x) * 4
    img.data[i] = L * 2.75; img.data[i + 1] = L * 2.5; img.data[i + 2] = L * 2.25; img.data[i + 3] = 255
  }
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
  pat.setTransform(new DOMMatrix().scale(0.55))
  P.g.fillStyle = pat; shape(P.g)
  P.g.setTransform(1, 0, 0, 1, 0, 0)
  P.g.globalCompositeOperation = 'source-atop'
  // 形體明暗：上方受光、下方背光（shadeDir 讓部位依朝向調整）
  // 由下往上打的火光：下緣暖亮、上半部沉進黑暗（恐怖片的底光）
  const lg = P.g.createLinearGradient(W * 0.1 * shadeDir, 0, 0, H)
  lg.addColorStop(0, 'rgba(0,0,0,.62)'); lg.addColorStop(0.55, 'rgba(0,0,0,.18)'); lg.addColorStop(1, 'rgba(255,150,80,.16)')
  P.g.fillStyle = lg; P.g.fillRect(0, 0, W, H)
  // 皺褶：一道暗溝＋下方一道淡淡的受光邊，順著身體橫向走
  const wr = rng(Math.round(W + H))
  for (let i = 0; i < (W * H) / (q * q * 260); i++) {
    const x = wr() * W, y = wr() * H, len = (10 + wr() * 26) * q, bend = (wr() - 0.5) * 10 * q, tilt = (wr() - 0.5) * 0.5
    P.g.lineWidth = q * (0.8 + wr() * 1.2)
    P.g.strokeStyle = 'rgba(0,0,0,.42)'; P.g.beginPath(); P.g.moveTo(x, y); P.g.quadraticCurveTo(x + len / 2, y + bend + len * tilt / 2, x + len, y + len * tilt); P.g.stroke()
    P.g.strokeStyle = 'rgba(255,225,190,.07)'; P.g.beginPath(); P.g.moveTo(x, y + q * 1.5); P.g.quadraticCurveTo(x + len / 2, y + q * 1.5 + bend + len * tilt / 2, x + len, y + q * 1.5 + len * tilt); P.g.stroke()
  }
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
  return { c: P.c, rimW: rim(3, 3, 'rgba(210,220,235,1)'), rimC: rim(-2, -3.5, 'rgba(255,140,60,1)'), x: x0, y: y0, q }
}

/* ------------------------------------------------------------ 形狀（單位座標，腳底 y = 0，面向左） */
// 造型方向：直立、駝背、肩膀與大腿極粗、頭小而低垂往前探、厚眉骨下是沒有瞳孔的白眼。
// 招牌是脖子一圈往外炸開的岩片尖棘，背上一排參差斷裂的岩片（不是整齊的背鰭）。
const TAIL_PIVOT: [number, number] = [70, -132]
const HEAD_PIVOT: [number, number] = [-84, -300]
const poly = (g: Ctx, pts: number[]) => { g.beginPath(); g.moveTo(pts[0], pts[1]); for (let i = 2; i < pts.length; i += 2) g.lineTo(pts[i], pts[i + 1]); g.closePath(); g.fill() }
/** 參差的岩片：底寬、側邊有缺口、尖端歪一點 */
function shard(g: Ctx, x: number, y: number, a: number, len: number, seed: number) {
  const r = rng(seed), w = len * (0.24 + r() * 0.1), ca = Math.cos(a), sa = Math.sin(a), nx = -sa, ny = ca
  const P = (u: number, v: number) => [x + ca * u + nx * v, y + sa * u + ny * v]
  const pts = [P(-4, -w), P(len * 0.45, -w * (0.5 + r() * 0.2)), P(len * 0.55, -w * 0.62), P(len, (r() - 0.5) * w * 0.5), P(len * 0.62, w * 0.45), P(len * 0.5, w * (0.62 + r() * 0.15)), P(-4, w)]
  poly(g, pts.flat())
}
function tailShape(g: Ctx) {
  // 尾根很粗，往右後方拖到地上
  g.beginPath(); g.moveTo(-12, -36)
  g.bezierCurveTo(90, -40, 210, -4, 322, 92); g.lineTo(330, 116)
  g.bezierCurveTo(214, 62, 110, 48, -12, 44); g.closePath(); g.fill()
  // 尾端岩錘
  g.beginPath(); g.ellipse(334, 104, 22, 15, 0.7, 0, Math.PI * 2); g.fill()
  for (let i = 0; i < 6; i++) shard(g, 334, 104, -1.6 + i * 0.55, 22 + (i % 3) * 8, 400 + i)
  // 尾巴上緣的斷裂岩片（越往尾端越小）
  for (let i = 0; i < 8; i++) { const t = 0.06 + i * 0.11, x = 320 * t, y = -36 + Math.pow(t, 1.6) * 120; shard(g, x, y + 2, -1.75 + t * 0.9, 26 - i * 2.4, 300 + i) }
}
function bodyShape(g: Ctx) {
  // 軀幹＋脖子：駝背、胸口厚
  g.beginPath(); g.moveTo(102, -128)
  g.bezierCurveTo(108, -200, 70, -258, 8, -274); g.bezierCurveTo(-22, -282, -44, -296, -58, -314)
  g.lineTo(-98, -300); g.bezierCurveTo(-96, -270, -82, -244, -72, -222)
  g.bezierCurveTo(-80, -186, -64, -140, -38, -110); g.bezierCurveTo(-6, -84, 64, -86, 102, -128); g.closePath(); g.fill()
  // 背上一排斷裂岩片
  const back: [number, number, number, number][] = [[-30, -292, -1.95, 38], [-8, -282, -1.7, 50], [18, -272, -1.45, 46], [42, -258, -1.2, 42], [64, -238, -1.0, 34], [82, -212, -0.8, 28], [96, -182, -0.6, 22]]
  back.forEach(([x, y, a, l], i) => shard(g, x, y, a, l, 100 + i))
  // 招牌：脖子一圈往外炸開的岩片
  const collar: [number, number][] = [[-2.75, 30], [-2.35, 44], [-2.0, 56], [-1.62, 62], [-1.25, 52], [-0.9, 40], [2.85, 26], [2.45, 20]]
  collar.forEach(([a, l], i) => shard(g, -66 + Math.cos(a) * 18, -286 + Math.sin(a) * 18, a, l, 200 + i))
  // 近側前肢：短而粗、往前垂，四根鉤爪
  poly(g, [-40, -240, -20, -224, -50, -184, -70, -196]); poly(g, [-70, -196, -50, -184, -80, -166, -94, -178])
  g.beginPath(); g.ellipse(-92, -170, 11, 9, 0.4, 0, Math.PI * 2); g.fill()
  for (let i = 0; i < 4; i++) { g.beginPath(); g.moveTo(-100 + i * 5, -168); g.quadraticCurveTo(-112 + i * 5, -158, -108 + i * 5, -146 + i); g.lineTo(-103 + i * 5, -160); g.closePath(); g.fill() }
  // 近側後腿：巨大的大腿、粗短小腿、扁平厚腳掌
  g.beginPath(); g.ellipse(34, -116, 52, 66, -0.2, 0, Math.PI * 2); g.fill()
  poly(g, [4, -80, 64, -74, 58, -16, 8, -14]); poly(g, [-28, -18, 66, -20, 74, 0, -36, 0])
  for (let i = 0; i < 3; i++) poly(g, [-34 + i * 13, -8, -46 + i * 13, 2, -26 + i * 13, -1])
}
function farShape(g: Ctx) {
  // 遠側的腿與手（整片壓暗，做出前後層次）
  g.beginPath(); g.ellipse(72, -112, 42, 56, -0.25, 0, Math.PI * 2); g.fill()
  poly(g, [54, -78, 96, -74, 92, -16, 58, -16]); poly(g, [34, -18, 100, -20, 108, 0, 28, 0])
  poly(g, [-16, -232, 2, -220, -26, -186, -42, -196]); poly(g, [-42, -196, -26, -186, -54, -170, -66, -180])
  for (let i = 0; i < 3; i++) { g.beginPath(); g.moveTo(-68 + i * 5, -172); g.quadraticCurveTo(-78 + i * 5, -162, -74 + i * 5, -152); g.lineTo(-70 + i * 5, -164); g.closePath(); g.fill() }
}
function headShape(g: Ctx, jaw = 0) {
  // 粗脖子接頭；顱頂低、眉骨厚、吻部短而深
  poly(g, [22, -18, 44, -8, 44, 26, 16, 22])
  g.beginPath(); g.moveTo(22, -18); g.bezierCurveTo(4, -32, -24, -34, -40, -27); g.lineTo(-52, -24)
  g.bezierCurveTo(-58, -20, -68, -16, -80, -10); g.bezierCurveTo(-88, -8, -91, 0, -85, 4)
  g.lineTo(-75, 8 + jaw * 2); g.lineTo(-20, 12); g.lineTo(24, 16); g.closePath(); g.fill()
  g.beginPath(); g.ellipse(-40, -24, 15, 7, -0.2, Math.PI, Math.PI * 2); g.fill() // 眉骨
  g.beginPath(); g.ellipse(-2, 4, 24, 17, 0, 0, Math.PI * 2); g.fill() // 咬肌
  // 下顎（jaw 0～1 張開）
  g.beginPath(); g.moveTo(-12, 12); g.lineTo(-72, 10 + jaw * 20); g.bezierCurveTo(-76, 16 + jaw * 22, -70, 22 + jaw * 24, -60, 23 + jaw * 22)
  g.bezierCurveTo(-36, 27 + jaw * 14, -6, 29, 20, 21); g.closePath(); g.fill()
  if (jaw > 0) poly(g, [-75, 8, -18, 12, -14, 14, -72, 10 + jaw * 20])
}

function darken(p: Part, a: number) { const g = p.c.getContext('2d')!; g.globalCompositeOperation = 'source-atop'; g.fillStyle = `rgba(0,0,0,${a})`; g.fillRect(0, 0, p.c.width, p.c.height); return p }
export interface KaijuArt { tail: Part; body: Part; far: Part; head: Part; headOpen: Part; q: number }
/** q：每個單位幾個像素（= 繪製縮放 × 裝置像素比） */
export function makeKaijuArt(q: number): KaijuArt {
  const qq = Math.min(3, Math.max(0.6, q))
  return {
    tail: paint(tailShape, [-24, -80, 372, 150], qq, 1),
    far: darken(paint(farShape, [-90, -250, 125, 6], qq, -1), 0.5),
    body: paint(bodyShape, [-130, -380, 140, 12], qq, -1),
    head: paint((g) => headShape(g, 0), [-100, -50, 52, 60], qq, -1),
    headOpen: paint((g) => headShape(g, 1), [-100, -50, 52, 80], qq, -1),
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
  const sh = ctx.createRadialGradient(20, 2, 0, 20, 2, 190)
  sh.addColorStop(0, 'rgba(0,0,0,.6)'); sh.addColorStop(1, 'rgba(0,0,0,0)')
  ctx.save(); ctx.scale(1, 0.16); ctx.fillStyle = sh; ctx.fillRect(-190, -190, 380, 380); ctx.restore()
  drawPart(ctx, art.far, lit * 0.4, warm * 0.5)
  if (!Number.isNaN(pose.tail)) { ctx.save(); ctx.translate(...TAIL_PIVOT); ctx.rotate(pose.tail); drawPart(ctx, art.tail, lit * 0.6, warm); ctx.restore() }
  ctx.save(); ctx.translate(0, pose.breathe * -1.5); ctx.scale(1, 1 + pose.breathe * 0.006); drawPart(ctx, art.body, lit, warm); ctx.restore()
  ctx.save(); ctx.translate(HEAD_PIVOT[0], HEAD_PIVOT[1] - pose.breathe * 2); ctx.rotate(pose.head)
  const jaw = pose.jaw > 0.5 ? 1 : 0
  drawPart(ctx, jaw ? art.headOpen : art.head, lit, warm)
  // 嘴裡、牙齒、鼻孔、深陷的眼窩
  if (jaw) {
    const mg = ctx.createLinearGradient(-70, 8, -20, 30); mg.addColorStop(0, '#2a0b06'); mg.addColorStop(1, '#0a0302')
    ctx.fillStyle = mg; ctx.beginPath(); ctx.moveTo(-74, 9); ctx.lineTo(-16, 13); ctx.lineTo(-70, 29); ctx.closePath(); ctx.fill()
  }
  const tooth = (x0: number, y0: number, len: number, dir: number) => { ctx.beginPath(); ctx.moveTo(x0 - 2.2, y0); ctx.lineTo(x0 + 0.6, y0 + len * dir); ctx.lineTo(x0 + 2.2, y0); ctx.closePath(); ctx.fill() }
  ctx.fillStyle = '#b8ab90'
  for (let i = 0; i < 9; i++) tooth(-72 + i * 6, 8.6 + i * 0.4, jaw ? 6 + (i % 3) * 2 : 3 + (i % 2), 1)
  if (jaw) for (let i = 0; i < 7; i++) tooth(-66 + i * 6.5, 28 - i * 2.2, 5 + (i % 2) * 2, -1)
  ctx.fillStyle = 'rgba(0,0,0,.7)'; ctx.beginPath(); ctx.ellipse(-81, -5, 2.6, 1.4, -0.3, 0, Math.PI * 2); ctx.fill()
  const eg = ctx.createRadialGradient(-44, -15, 0, -44, -15, 11); eg.addColorStop(0, 'rgba(0,0,0,.85)'); eg.addColorStop(1, 'rgba(0,0,0,0)')
  ctx.fillStyle = eg; ctx.fillRect(-56, -27, 24, 24)
  ctx.restore()
  ctx.restore()
}

/** 發光：只有沒有瞳孔的死白眼睛在暗處泛光（調色之後才畫）；咆哮時喉嚨深處有一點暗紅 */
export function drawKaijuGlow(ctx: Ctx, x: number, base: number, s: number, pose: Pose, t: number, boost = 1) {
  const flick = 0.9 + Math.sin(t / 340) * 0.06 + Math.sin(t / 77) * 0.03
  ctx.save(); ctx.translate(x, base); ctx.scale(s, s)
  ctx.translate(HEAD_PIVOT[0], HEAD_PIVOT[1] - pose.breathe * 2); ctx.rotate(pose.head)
  ctx.globalCompositeOperation = 'lighter'
  const bloom = ctx.createRadialGradient(-44, -15, 0, -44, -15, 22 * boost)
  bloom.addColorStop(0, `rgba(225,232,240,${0.38 * flick * boost})`); bloom.addColorStop(1, 'rgba(200,210,230,0)')
  ctx.fillStyle = bloom; ctx.fillRect(-70, -40, 52, 52)
  ctx.globalCompositeOperation = 'source-over'
  ctx.fillStyle = `rgba(246,246,238,${Math.min(1, 0.92 * flick)})`
  ctx.beginPath(); ctx.moveTo(-50, -15); ctx.quadraticCurveTo(-45, -19, -38, -15.5); ctx.quadraticCurveTo(-44, -12.5, -50, -15); ctx.fill()
  if (pose.jaw > 0.5) { ctx.globalCompositeOperation = 'lighter'; const mg = ctx.createRadialGradient(-40, 18, 0, -40, 18, 26); mg.addColorStop(0, `rgba(150,40,20,${0.35 * boost})`); mg.addColorStop(1, 'rgba(120,20,10,0)'); ctx.fillStyle = mg; ctx.fillRect(-70, -10, 60, 56) }
  ctx.restore()
}

/** 開場特寫用：單獨畫一條巨大的尾巴（含發光），角度 a */
/**
 * 會彎的尾巴：把尾巴圖沿長度切成 N 段，每一段接在前一段末端、再多轉 bends[i]（弧度，畫面方向）。
 * 以 (x, y) 為尾根，dir 為尾根指向的畫面角度；mirror 為 true 時尾巴朝 dir 方向延伸（圖本身朝右畫）。
 */
export const TAIL_SEGS = 28
export function tailSpan(art: KaijuArt) { const p = art.tail; return { x0: p.x, len: p.c.width / p.q } }
export function drawTailBend(ctx: Ctx, art: KaijuArt, x: number, y: number, s: number, dir: number, bends: number[], lit = 0.35, warm = 0.8) {
  const p = art.tail, N = TAIL_SEGS, H = p.c.height / p.q, len = p.c.width / p.q, seg = len / N
  ctx.save(); ctx.translate(x, y); ctx.rotate(dir - Math.PI); ctx.scale(-s, s)
  ctx.translate(p.x, 0)
  const layers: [HTMLCanvasElement, number, GlobalCompositeOperation][] = [[p.c, 1, 'source-over'], [p.rimC, warm, 'lighter'], [p.rimW, lit * 0.9, 'lighter']]
  for (let i = 0; i < N; i++) {
    ctx.rotate(-(bends[i] ?? 0))
    const sx = Math.max(0, i * seg - 1.5), sw = Math.min(len - sx, seg + 3)
    for (const [img, a, op] of layers) {
      if (a <= 0) continue
      ctx.globalAlpha = a; ctx.globalCompositeOperation = op
      ctx.drawImage(img, sx * p.q, 0, sw * p.q, H * p.q, sx - i * seg, p.y, sw, H)
    }
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'
    ctx.translate(seg, 0)
  }
  ctx.restore()
}

/** 立體甩尾用：每一段給畫面上的起點、方向、長度（px）與粗細倍率，逐段貼上尾巴圖（朝左時上下翻轉，背棘保持朝上） */
export interface TailStrip { x: number; y: number; ang: number; len: number; thick: number }
export const TAIL_PIVOT_PT = { x: TAIL_PIVOT[0], y: TAIL_PIVOT[1] }
export function drawTailStrips(ctx: Ctx, art: KaijuArt, strips: TailStrip[], lit = 0.35, warm = 0.8) {
  const p = art.tail, N = strips.length, H = p.c.height / p.q, len = p.c.width / p.q, seg = len / N
  const layers: [HTMLCanvasElement, number, GlobalCompositeOperation][] = [[p.c, 1, 'source-over'], [p.rimC, warm, 'lighter'], [p.rimW, lit * 0.9, 'lighter']]
  // 從尾端畫回尾根：靠近尾根的段落蓋在上面
  for (let i = N - 1; i >= 0; i--) {
    const st = strips[i]
    const sx = Math.max(0, i * seg - 2), sw = Math.min(len - sx, seg + 4)
    ctx.save(); ctx.translate(st.x, st.y); ctx.rotate(st.ang)
    const flip = Math.cos(st.ang) < 0 ? -1 : 1
    ctx.scale(Math.max(0.05, st.len / seg), st.thick * flip)
    for (const [img, a, op] of layers) {
      if (a <= 0) continue
      ctx.globalAlpha = a; ctx.globalCompositeOperation = op
      ctx.drawImage(img, sx * p.q, 0, sw * p.q, H * p.q, sx - i * seg + (i === 0 ? p.x - 0 : 0) * 0, p.y, sw, H)
    }
    ctx.restore()
  }
}

export function drawTailCloseup(ctx: Ctx, art: KaijuArt, x: number, y: number, s: number, a: number, t: number) {
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s); ctx.rotate(a)
  drawPart(ctx, art.tail, 0.35, 0.8)
  ctx.globalCompositeOperation = 'lighter'; ctx.shadowColor = 'rgba(255,110,30,.9)'; ctx.shadowBlur = 16 * s
  ctx.strokeStyle = `rgba(255,100,30,${0.75 + Math.sin(t / 90) * 0.15})`; ctx.lineWidth = 3; ctx.lineCap = 'round'
  ctx.beginPath(); ctx.moveTo(70, 4); ctx.lineTo(110, 12); ctx.lineTo(150, 26); ctx.lineTo(196, 44); ctx.stroke()
  ctx.restore()
}
