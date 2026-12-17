/**
 * 荒頸獸主視覺：Blender 預先算好的寫實影格（透明背景 webp）
 * - idle：呼吸循環 32 張，逐格播放（不交叉淡入，不會有殘影）
 * - roar：張嘴抬頭 24 張，依 0..1 的咆哮進度挑最接近的影格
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
let tailDone: () => void = () => {}
/** 巨尾特寫圖載好（或載入失敗）時完成；開場要等它，免得尾巴還沒載到就掃過去了 */
export const kaijuTailReady = new Promise<void>((ok) => { tailDone = ok })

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
      tailDone()
      const a = await Promise.all(Array.from({ length: m.idle }, (_, i) => img(`${BASE}idle_${pad(i)}.webp`)))
      idle = a
      roar = await Promise.all(Array.from({ length: m.roar }, (_, i) => img(`${BASE}roar_${pad(i)}.webp`)))
    })
    .catch(() => { tailDone() /* 載不到就用平面版 */ })
}
export const kaijuSpriteReady = () => !!M && idle.length > 0
/** 巨尾特寫圖（還沒載好時回傳 null） */
export const kaijuTail = () => (M?.tail && tail ? { img: tail, ...M.tail } : null)

export type SpriteHit = { ex: number; ey: number; s: number }

/**
 * 畫巨獸：頭頂對齊 top、腳底對齊 foot（可以在畫面外），身體中心在 cx。
 * roarP：0＝平常呼吸，1＝嘴張到最大
 */
export function drawKaijuSprite(ctx: Ctx, cx: number, top: number, foot: number, t: number, roarP: number): SpriteHit | null {
  if (!M || !idle.length) return null
  const dh = (foot - top) / M.foot, dw = dh * (M.w / M.h)
  const x = cx - M.cx * dw, y = top
  // 一次只畫一張完整的影格（不交叉淡入，才不會出現兩張圖疊在一起的殘影）
  // 呼吸循環約 3.2 秒（32 張、每秒 10 張；動作幅度小，逐格播放看起來是連續的）
  let img = idle[Math.floor(((t / 3200) % 1) * M.idle) % M.idle]
  let [ex, ey] = M.eyes.idle[Math.floor(((t / 3200) % 1) * M.idle) % M.idle]
  if (roarP > 0.001 && roar.length === M.roar) {
    // 咆哮：依張嘴進度挑最接近的那一張
    const ri = Math.min(M.roar - 1, Math.round(Math.min(1, roarP) * (M.roar - 1)))
    img = roar[ri]; [ex, ey] = M.eyes.roar[ri]
  }
  ctx.drawImage(img, x, y, dw, dh)
  return { ex: x + ex * dw, ey: y + ey * dh, s: dh / 900 }
}
