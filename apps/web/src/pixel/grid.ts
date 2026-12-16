// 像素畫布：在小格子上畫圖（點、矩形、圓、線、對稱），最後自動描邊並輸出成圖片網址
export type Color = string | null

/** 可重現的亂數：同一個 seed 每次畫出來都一樣 */
export function rng(seed: number) {
  let s = (seed * 2654435761) >>> 0 || 1
  return () => {
    s ^= s << 13; s >>>= 0; s ^= s >> 17; s ^= s << 5; s >>>= 0
    return s / 4294967296
  }
}

/** 調整顏色明暗：amt > 0 變亮，< 0 變暗 */
export function shade(hex: string, amt: number) {
  const n = parseInt(hex.slice(1), 16)
  const ch = (v: number) => Math.max(0, Math.min(255, Math.round(amt >= 0 ? v + (255 - v) * amt : v * (1 + amt))))
  const r = ch(n >> 16), g = ch((n >> 8) & 255), b = ch(n & 255)
  return '#' + ((r << 16) | (g << 8) | b).toString(16).padStart(6, '0')
}

export class Grid {
  px: Color[]
  constructor(public w: number, public h = w) { this.px = Array(w * h).fill(null) }
  get(x: number, y: number) { return x < 0 || y < 0 || x >= this.w || y >= this.h ? null : this.px[y * this.w + x] }
  set(x: number, y: number, c: Color) { x = Math.round(x); y = Math.round(y); if (x >= 0 && y >= 0 && x < this.w && y < this.h) this.px[y * this.w + x] = c }
  rect(x: number, y: number, w: number, h: number, c: Color) { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.set(x + i, y + j, c) }
  /** 實心橢圓 */
  ellipse(cx: number, cy: number, rx: number, ry: number, c: Color) {
    for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
      const dx = (x - cx) / (rx + 0.35), dy = (y - cy) / (ry + 0.35)
      if (dx * dx + dy * dy <= 1) this.set(x, y, c)
    }
  }
  circle(cx: number, cy: number, r: number, c: Color) { this.ellipse(cx, cy, r, r, c) }
  ring(cx: number, cy: number, rx: number, ry: number, c: Color) {
    for (let a = 0; a < Math.PI * 2; a += 0.04) this.set(cx + Math.cos(a) * rx, cy + Math.sin(a) * ry, c)
  }
  line(x0: number, y0: number, x1: number, y1: number, c: Color) {
    const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1)
    for (let i = 0; i <= n; i++) this.set(x0 + ((x1 - x0) * i) / n, y0 + ((y1 - y0) * i) / n, c)
  }
  /** 實心三角形 */
  tri(ax: number, ay: number, bx: number, by: number, cx: number, cy: number, c: Color) {
    const minX = Math.floor(Math.min(ax, bx, cx)), maxX = Math.ceil(Math.max(ax, bx, cx))
    const minY = Math.floor(Math.min(ay, by, cy)), maxY = Math.ceil(Math.max(ay, by, cy))
    const s = (x: number, y: number, x1: number, y1: number, x2: number, y2: number) => (x - x2) * (y1 - y2) - (x1 - x2) * (y - y2)
    for (let y = minY; y <= maxY; y++) for (let x = minX; x <= maxX; x++) {
      const d1 = s(x, y, ax, ay, bx, by), d2 = s(x, y, bx, by, cx, cy), d3 = s(x, y, cx, cy, ax, ay)
      if (!((d1 < 0 || d2 < 0 || d3 < 0) && (d1 > 0 || d2 > 0 || d3 > 0))) this.set(x, y, c)
    }
  }
  /** 左半邊鏡射到右半邊 */
  mirror() { for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w / 2; x++) { const c = this.get(x, y); if (c) this.set(this.w - 1 - x, y, c) } }
  /** 把空白但貼著圖形的格子塗上描邊色，讓像素圖輪廓清楚 */
  outline(c = '#1b1726') {
    const add: number[] = []
    for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) {
      if (this.get(x, y)) continue
      if (this.get(x + 1, y) || this.get(x - 1, y) || this.get(x, y + 1) || this.get(x, y - 1)) add.push(y * this.w + x)
    }
    for (const i of add) this.px[i] = c
    return this
  }
  /** 只把陰影區塊變暗（下半部），製造立體感 */
  shadeBelow(fromY: number, amt = -0.25) {
    for (let y = fromY; y < this.h; y++) for (let x = 0; x < this.w; x++) { const c = this.get(x, y); if (c && c !== '#1b1726' && c.startsWith('#')) this.set(x, y, shade(c, amt)) }
  }
  draw(ctx: CanvasRenderingContext2D, ox = 0, oy = 0, scale = 1) {
    for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) {
      const c = this.px[y * this.w + x]
      if (c) { ctx.fillStyle = c; ctx.fillRect(ox + x * scale, oy + y * scale, scale, scale) }
    }
  }
  toCanvas(scale = 1) {
    const cv = document.createElement('canvas')
    cv.width = this.w * scale; cv.height = this.h * scale
    this.draw(cv.getContext('2d')!, 0, 0, scale)
    return cv
  }
}

/** 文字陣列畫成像素圖：每個字元對應 palette 的一個顏色，「.」為透明 */
export function fromRows(rows: string[], palette: Record<string, string>) {
  const g = new Grid(Math.max(...rows.map((r) => r.length)), rows.length)
  rows.forEach((row, y) => [...row].forEach((ch, x) => { if (ch !== '.' && palette[ch]) g.set(x, y, palette[ch]) }))
  return g
}
