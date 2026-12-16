// 首頁地圖上的 8-bit 怪獸「荒頸獸 RUDO」：
// 先用幾何形狀在 48×40 的小畫布上做出各部位遮罩，再逐格上色（受光面、背光面、鱗片顆粒、粗描邊），
// 所以放大之後是乾淨的像素圖。動作：呼吸、甩尾、背鰭由尾到頭逐片發光 → 張嘴噴出火柱。
import { OUT } from './paint'

const KW = 48, KH = 40
export const KS = 2 // 放大倍率
type Ctx = CanvasRenderingContext2D

// 部位編號
const BODY = 1, BELLY = 2, PLATE = 3, EYE = 4, MOUTH = 5, TOOTH = 6, CLAW = 7, FAR = 8

function mask(draw: (g: Ctx) => void) {
  const c = document.createElement('canvas'); c.width = KW; c.height = KH
  const g = c.getContext('2d', { willReadFrequently: true })!
  g.fillStyle = '#fff'; g.strokeStyle = '#fff'; g.lineCap = 'round'
  draw(g)
  const d = g.getImageData(0, 0, KW, KH).data, m = new Uint8Array(KW * KH)
  for (let i = 0; i < m.length; i++) m[i] = d[i * 4 + 3] > 110 ? 1 : 0
  return m
}
const poly = (g: Ctx, pts: number[]) => { g.beginPath(); g.moveTo(pts[0], pts[1]); for (let i = 2; i < pts.length; i += 2) g.lineTo(pts[i], pts[i + 1]); g.closePath(); g.fill() }

/** 背脊的曲線（背鰭沿著它排） */
const SPINE: [number, number][] = [[14, 7], [18, 9], [22, 11], [26, 14], [29, 17], [32, 21], [35, 24], [38, 26]]

function build(tail: number, open: boolean, glow: number) {
  const lab = new Uint8Array(KW * KH)
  const put = (m: Uint8Array, v: number, only?: number[]) => { for (let i = 0; i < m.length; i++) if (m[i] && (!only || only.includes(lab[i]))) lab[i] = v }
  // 遠側的腳（暗一點，畫在最底）
  put(mask((g) => { g.beginPath(); g.ellipse(29, 29, 5, 5, 0, 0, Math.PI * 2); g.fill(); g.fillRect(28, 30, 5, 6); g.fillRect(28, 35, 8, 3) }), FAR)
  // 尾巴：沿二次曲線排一串越來越小的圓
  put(mask((g) => {
    const p0 = [28, 26], p1 = [40, 24 + tail * 3], p2 = [46, 33 + tail * 2]
    for (let k = 0; k <= 24; k++) {
      const u = k / 24, a = (1 - u) * (1 - u), b = 2 * (1 - u) * u, c = u * u
      g.beginPath(); g.arc(a * p0[0] + b * p1[0] + c * p2[0], a * p0[1] + b * p1[1] + c * p2[1], 5.5 - u * 4.6, 0, Math.PI * 2); g.fill()
    }
  }), BODY)
  // 身體、頸、頭、吻部
  put(mask((g) => {
    g.beginPath(); g.ellipse(24, 22, 8.5, 10.5, -0.38, 0, Math.PI * 2); g.fill()
    g.beginPath(); g.ellipse(16, 13, 5.5, 5.5, 0, 0, Math.PI * 2); g.fill()
    g.beginPath(); g.ellipse(12, 10, 6, 4.6, -0.1, 0, Math.PI * 2); g.fill()
    poly(g, [3, 10, 9, 7.5, 14, 9, 14, 13.5, 3.5, 13.5])
    // 前腳（近側）
    g.beginPath(); g.ellipse(23, 29, 6, 5.5, 0, 0, Math.PI * 2); g.fill(); g.fillRect(20, 30, 6, 6)
  }), BODY)
  put(mask((g) => { g.fillRect(17, 35, 9, 3) }), BODY)
  // 下顎（張嘴時往下轉開）
  if (open) {
    put(mask((g) => poly(g, [4, 13, 13, 12.5, 13, 16, 6, 17])), MOUTH)
    put(mask((g) => poly(g, [5, 16.5, 13.5, 14.5, 14, 17.5, 7, 20.5])), BODY)
  } else put(mask((g) => poly(g, [4, 13, 13.5, 13, 13.5, 15.5, 5, 15.5])), BODY)
  // 肚皮（只蓋在身體上）
  put(mask((g) => { g.beginPath(); g.ellipse(20.5, 24, 3.6, 8, -0.38, 0, Math.PI * 2); g.fill(); g.beginPath(); g.ellipse(15, 16, 2.6, 4, -0.2, 0, Math.PI * 2); g.fill() }), BELLY, [BODY])
  // 小手＋爪
  put(mask((g) => { g.lineWidth = 3; g.beginPath(); g.moveTo(17.5, 19); g.lineTo(13.5, 22.5); g.stroke() }), BODY)
  put(mask((g) => { g.fillRect(11, 23, 1, 2); g.fillRect(13, 24, 1, 2) }), CLAW)
  put(mask((g) => { g.fillRect(17, 37, 1, 1); g.fillRect(19, 37, 1, 1) }), CLAW)
  // 背鰭：沿背脊排七片三角形，往右上方翹
  // 招牌：脖子一圈岩石般的尖棘（往上、往後放射），背上只留一排較小的骨突
  for (const [a, len] of [[-1.9, 8], [-1.35, 10], [-0.8, 9.5], [-0.25, 8], [0.3, 6]] as const) {
    const cx = 18, cy = 13.5, bx0 = cx + Math.cos(a) * 4.2, by0 = cy + Math.sin(a) * 4.2
    put(mask((g) => poly(g, [bx0 + Math.cos(a + 1.57) * 1.2, by0 + Math.sin(a + 1.57) * 1.2, cx + Math.cos(a) * len, cy + Math.sin(a) * len, bx0 + Math.cos(a - 1.57) * 1.2, by0 + Math.sin(a - 1.57) * 1.2])), PLATE + 16)
  }
  const sizes = [0, 0, 3, 3.5, 3, 2.5, 2]
  for (let i = 2; i < 7; i++) {
    const [ax, ay] = SPINE[i], [bx, by] = SPINE[i + 1]
    const nx = (by - ay), ny = -(bx - ax), len = Math.hypot(nx, ny), s = sizes[i]
    const tx = (ax + bx) / 2 + (nx / len) * s, ty = (ay + by) / 2 + (ny / len) * s
    put(mask((g) => poly(g, [ax, ay + 1, tx + 1, ty - 1, bx, by + 1])), PLATE + 16 * (i + 1))
  }
  lab[9 * KW + 10] = EYE; lab[9 * KW + 11] = EYE
  for (const x of [9, 10, 11, 12]) lab[8 * KW + x] = FAR // 眉骨的陰影
  if (open) for (const [x, y] of [[5, 13], [7, 13], [9, 13], [11, 13], [7, 16], [9, 15], [11, 15]]) lab[y * KW + x] = TOOTH

  // ---------- 上色
  const img = new ImageData(KW, KH), d = img.data
  const at = (x: number, y: number) => (x < 0 || y < 0 || x >= KW || y >= KH ? 0 : lab[y * KW + x])
  const solid = (v: number) => v !== 0
  const hex = (h: string) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)]
  const C = {
    body: hex('#433f36'), bodyHi: hex('#655f50'), bodyLo: hex('#2b2822'), scale: hex('#3a362e'), far: hex('#2e2b25'), farHi: hex('#3f3b33'),
    belly: hex('#8f7f62'), bellyLo: hex('#6f634c'), plate: hex('#cbbb9a'), plateHi: hex('#efe2c2'), plateLo: hex('#9a8b6c'),
    glow: hex('#ffb347'), glowHi: hex('#fff1a8'), glowLo: hex('#e0601f'),
    eye: hex(glow > 0.5 ? '#fff1a8' : '#ffd23f'), mouth: hex('#7a1c10'), tooth: hex('#f1e6c8'), claw: hex('#d8cdb4'), out: hex(OUT),
  }
  for (let y = 0; y < KH; y++) for (let x = 0; x < KW; x++) {
    const v = at(x, y), i = (y * KW + x) * 4
    let c: number[] | null = null
    if (!v) { if (solid(at(x - 1, y)) || solid(at(x + 1, y)) || solid(at(x, y - 1)) || solid(at(x, y + 1))) c = C.out }
    else if (v === BODY) {
      const up = at(x, y - 1), left = at(x - 1, y), down = at(x, y + 1)
      c = (!solid(up) || up === PLATE || up >= 16) || !solid(left) ? C.bodyHi : !solid(down) || down === FAR ? C.bodyLo : (x * 3 + y * 5) % 7 === 0 || ((x + y) % 4 === 0 && y % 2 === 0) ? C.scale : C.body
    } else if (v === FAR) c = !solid(at(x, y - 1)) ? C.farHi : C.far
    else if (v === BELLY) c = y % 2 === 0 ? C.belly : C.bellyLo
    else if (v >= 16) {
      // 背鰭：從尾巴往頭逐片亮起（glow 0~1）
      const idx = Math.floor(v / 16) - 1, lit = glow > 0 && 6 - idx < glow * 7.5
      const edge = !solid(at(x, y - 1)) || !solid(at(x - 1, y))
      c = lit ? (edge ? C.glowHi : !solid(at(x, y + 1)) ? C.glowLo : C.glow) : edge ? C.plateHi : !solid(at(x + 1, y)) ? C.plateLo : C.plate
    }
    else if (v === EYE) c = C.eye
    else if (v === MOUTH) c = C.mouth
    else if (v === TOOTH) c = C.tooth
    else if (v === CLAW) c = C.claw
    if (c) { d[i] = c[0]; d[i + 1] = c[1]; d[i + 2] = c[2]; d[i + 3] = 255 }
  }
  const cv = document.createElement('canvas'); cv.width = KW; cv.height = KH
  cv.getContext('2d')!.putImageData(img, 0, 0)
  return cv
}

const cache = new Map<string, HTMLCanvasElement>()
function frame(tail: number, open: boolean, glow: number) {
  const key = `${tail}|${open}|${glow}`
  let c = cache.get(key)
  if (!c) { c = build(tail, open, glow); cache.set(key, c) }
  return c
}

/** 像素圓（一列一列填，邊緣是階梯狀） */
export function pcircle(g: Ctx, cx: number, cy: number, rad: number, q = 2) {
  const x0 = Math.round(cx / q) * q, y0 = Math.round(cy / q) * q
  for (let dy = -rad; dy <= rad; dy += q) {
    const w = Math.floor(Math.sqrt(Math.max(0, rad * rad - dy * dy)) / q) * q
    if (w > 0) g.fillRect(x0 - w, Math.round(y0 + dy), w * 2, q)
  }
}

export const KAIJU_CYCLE = 7000
const CHARGE = [0, 1100], BREATH = [1100, 2900]
export function kaijuState(t: number) {
  const k = t % KAIJU_CYCLE
  const glow = k < CHARGE[1] ? k / CHARGE[1] : k < BREATH[1] ? 1 : Math.max(0, 1 - (k - BREATH[1]) / 600)
  const breath = k >= BREATH[0] && k < BREATH[1] ? (k - BREATH[0]) / (BREATH[1] - BREATH[0]) : -1
  return { glow, breath }
}

/**
 * 在 (x, y) 畫出怪獸（x, y 是精靈圖左上角），面向左。
 * 回傳嘴巴的位置，給火柱與夜間光池用。
 */
export function drawPixelKaiju(g: Ctx, x: number, y: number, t: number) {
  const { glow, breath } = kaijuState(t)
  const tail = [0, 1, 0, -1][Math.floor(t / 380) % 4]
  const bob = breath >= 0 ? (Math.floor(t / 60) % 2) : Math.floor(t / 650) % 2
  const glowStep = Math.round(glow * 6) / 6
  const smooth = g.imageSmoothingEnabled
  g.imageSmoothingEnabled = false
  // 影子
  g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(x + 14 * KS, y + 38 * KS, 26 * KS, 3 * KS)
  g.drawImage(frame(tail, breath >= 0, glowStep), Math.round(x), Math.round(y + bob * KS), KW * KS, KH * KS)
  g.imageSmoothingEnabled = smooth
  const mouth = { x: x + 4 * KS, y: y + 15 * KS + bob * KS }
  if (breath >= 0) breathFire(g, mouth.x, mouth.y, t, breath)
  return { mouth, glow, breath }
}

/** 火柱：往左下噴，越遠越粗、從白熱到暗紅再變成煙 */
function breathFire(g: Ctx, mx: number, my: number, t: number, p: number) {
  const grow = Math.min(1, p * 4), fade = p > 0.85 ? 1 - (p - 0.85) / 0.15 : 1
  const L = 172 * grow, dx = -0.93, dy = 0.37, nx = -dy, ny = dx
  const N = 34
  g.save(); g.globalAlpha = fade
  for (let i = N; i >= 0; i--) {
    const u = i / N, dist = u * L
    const wob = Math.sin(t / 45 + i * 1.7) * u * 7 + Math.sin(t / 90 + i) * u * 3
    const cx = mx + dx * dist + nx * wob, cy = my + dy * dist + ny * wob + u * u * 10
    const rad = 2 + u * 13 + (Math.sin(t / 30 + i * 3) > 0.6 ? 2 : 0)
    if (u > 0.82) { g.fillStyle = `rgba(48,36,30,${0.75 * (1 - (u - 0.82) / 0.18)})`; pcircle(g, cx, cy - (u - 0.82) * 40, rad + 2) }
    g.fillStyle = u < 0.12 ? '#fff6c8' : u < 0.35 ? '#ffd23f' : u < 0.6 ? '#ff8a1f' : u < 0.82 ? '#e0401f' : '#9a2a14'
    pcircle(g, cx, cy, rad)
    if (u < 0.7) { g.fillStyle = u < 0.3 ? '#ffffff' : '#ffe05a'; pcircle(g, cx, cy, Math.max(2, rad * 0.45)) }
  }
  // 飛濺的火星
  for (let k = 0; k < 14; k++) {
    const s = (t / 700 + k * 0.137) % 1, dist = L * (0.3 + s * 0.8)
    g.fillStyle = k % 3 ? '#ffd23f' : '#ff6a2b'
    g.fillRect(Math.round(mx + dx * dist + nx * (k % 2 ? 1 : -1) * (6 + s * 22)), Math.round(my + dy * dist - s * 18 + (k % 5) * 3), 2, 2)
  }
  g.restore()
}
