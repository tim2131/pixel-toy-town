/**
 * 荒頸獸主視覺：Blender 預先算好的寫實影格（透明背景 webp）
 * - idle：呼吸循環，相鄰兩張交叉淡入，任何幀率下都連續
 * - roar：張嘴抬頭，依 0..1 的咆哮進度挑影格並交叉淡入
 * 模型：〈Tyrant King - Tyrannosaurus〉by Marcel Schanz（Sketchfab，CC BY 4.0），改造成原創的荒頸獸
 */
type Ctx = CanvasRenderingContext2D
type Manifest = {
  w: number; h: number
  idle: number; roar: number
  /** 腳底在影格裡的高度比例（0＝頂、1＝底）、身體中心的水平比例 */
  foot: number; cx: number
  eyes: { idle: [number, number][]; roar: [number, number][] }
  /** 開場的巨尾特寫：lead[i] = 第 i% 高度那一列最右邊（最前緣）的位置比例 */
  tail?: { w: number; h: number; lead: number[] }
}
const BASE = '/kaiju/'
let M: Manifest | null = null
let idle: HTMLImageElement[] = []
let roar: HTMLImageElement[] = []
let tail: HTMLImageElement | null = null
let started = false

const pad = (n: number) => String(n).padStart(2, '0')
function img(src: string) {
  const i = new Image()
  i.decoding = 'async'
  i.src = src
  return (i.decode ? i.decode() : new Promise((ok) => (i.onload = ok))).then(() => i)
}

/** 第一次進到怪獸館時才開始下載（不擋首屏） */
export function loadKaijuSprite() {
  if (started || typeof Image === 'undefined') return
  started = true
  fetch(BASE + 'manifest.json')
    .then((r) => (r.ok ? r.json() : Promise.reject(new Error('manifest'))))
    .then(async (m: Manifest) => {
      M = m
      // 開場最先用到的是巨尾，先載它；主視覺的影格接著載
      if (m.tail) tail = await img(`${BASE}tail.webp`).catch(() => null)
      const a = await Promise.all(Array.from({ length: m.idle }, (_, i) => img(`${BASE}idle_${pad(i)}.webp`)))
      idle = a
      roar = await Promise.all(Array.from({ length: m.roar }, (_, i) => img(`${BASE}roar_${pad(i)}.webp`)))
    })
    .catch(() => { /* 載不到就繼續用即時運算的版本 */ })
}
export const kaijuSpriteReady = () => !!M && idle.length > 0
/** 巨尾特寫圖（還沒載好時回傳 null） */
export const kaijuTail = () => (M?.tail && tail ? { img: tail, ...M.tail } : null)

const lerp = (a: number, b: number, f: number) => a + (b - a) * f
export type SpriteHit = { ex: number; ey: number; s: number }

/**
 * 畫巨獸：頭頂對齊 top、腳底對齊 foot（可以在畫面外），身體中心在 cx。
 * roarP：0＝平常呼吸，1＝嘴張到最大
 */
export function drawKaijuSprite(ctx: Ctx, cx: number, top: number, foot: number, t: number, roarP: number): SpriteHit | null {
  if (!M || !idle.length) return null
  const dh = (foot - top) / M.foot, dw = dh * (M.w / M.h)
  const x = cx - M.cx * dw, y = top
  // 呼吸循環約 3.2 秒
  const ph = ((t / 3200) % 1) * M.idle
  const a = Math.floor(ph) % M.idle, b = (a + 1) % M.idle, f = ph - Math.floor(ph)
  ctx.drawImage(idle[a], x, y, dw, dh)
  if (f > 0.01) { ctx.save(); ctx.globalAlpha = f; ctx.drawImage(idle[b], x, y, dw, dh); ctx.restore() }
  let [ex, ey] = M.eyes.idle[a]
  const [ex2, ey2] = M.eyes.idle[b]
  ex = lerp(ex, ex2, f); ey = lerp(ey, ey2, f)
  if (roarP > 0.001 && roar.length === M.roar) {
    const rp = Math.min(1, roarP) * (M.roar - 1)
    const ra = Math.floor(rp), rb = Math.min(M.roar - 1, ra + 1), rf = rp - ra
    // 從呼吸接到咆哮：前 15% 用透明度接起來，不會一格跳過去
    const k = Math.min(1, roarP / 0.15)
    ctx.save(); ctx.globalAlpha = k; ctx.drawImage(roar[ra], x, y, dw, dh)
    if (rf > 0.01) { ctx.globalAlpha = k * rf; ctx.drawImage(roar[rb], x, y, dw, dh) }
    ctx.restore()
    const [rx, ry] = M.eyes.roar[ra], [rx2, ry2] = M.eyes.roar[rb]
    ex = lerp(ex, lerp(rx, rx2, rf), k); ey = lerp(ey, lerp(ry, ry2, rf), k)
  }
  return { ex: x + ex * dw, ey: y + ey * dh, s: dh / 900 }
}
