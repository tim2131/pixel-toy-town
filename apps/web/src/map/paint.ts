// 首頁地圖的像素繪製工具與地面、街道物件（全部用程式畫，粗描邊＋霓虹夜色）
import { rng } from '../pixel/grid'
import { CHASM, districtAt, groundAt, H, T, W, type Prop } from './town'

export type Ctx = CanvasRenderingContext2D
export type Mode = 'day' | 'night'
export const OUT = '#0b0716'

export const r = (g: Ctx, x: number, y: number, w: number, h: number, c: string) => { g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)) }
export const px = (g: Ctx, x: number, y: number, c: string) => r(g, x, y, 1, 1, c)
/** 有描邊的方塊（描邊 1px、底部多一條陰影） */
export function box(g: Ctx, x: number, y: number, w: number, h: number, c: string, hi?: string, lo?: string) {
  r(g, x, y, w, h, OUT); r(g, x + 1, y + 1, w - 2, h - 2, c)
  if (hi) r(g, x + 1, y + 1, w - 2, 1, hi)
  if (lo) r(g, x + 1, y + h - 2, w - 2, 1, lo)
}
export function hline(g: Ctx, x: number, y: number, w: number, c: string) { r(g, x, y, w, 1, c) }
export function vline(g: Ctx, x: number, y: number, h: number, c: string) { r(g, x, y, 1, h, c) }
/** 像素字（3×5 小字），只用在招牌的英數 */
const FONT: Record<string, string> = {
  A: '010101111101101', B: '110101110101110', C: '011100100100011', D: '110101101101110', E: '111100110100111', F: '111100110100100', G: '011100101101011', H: '101101111101101',
  I: '111010010010111', K: '101101110101101', L: '100100100100111', M: '101111111101101', N: '110101101101101', O: '010101101101010', P: '110101110100100', R: '110101110101101',
  S: '011100010001110', T: '111010010010010', U: '101101101101111', V: '101101101101010', W: '101101111111101', Y: '101101010010010', X: '101101010101101', Z: '111001010100111',
  '0': '111101101101111', '1': '010110010010111', '2': '110001010100111', '3': '110001010001110', '7': '111001010010010', '8': '111101111101111', ' ': '000000000000000', '-': '000000111000000', '!': '010010010000010',
}
export function text3(g: Ctx, s: string, x: number, y: number, c: string) {
  g.fillStyle = c
  ;[...s.toUpperCase()].forEach((ch, i) => { const f = FONT[ch] ?? FONT[' ']; for (let k = 0; k < 15; k++) if (f[k] === '1') g.fillRect(x + i * 4 + (k % 3), y + Math.floor(k / 3), 1, 1) })
}

/* ------------------------------------------------------------ 色票 */
export const PAL = {
  // 夜：底色本身就要看得清楚（路面、人行道、各街區分得開），再由 art.ts 的 NIGHT_TINT 蓋一層月光藍紫
  night: {
    road: '#4c4a74', roadDot: '#56547f', lane: '#d9d3f0', laneDim: '#9d97c8', arrow: '#7f7ab0', cross: '#c9c4ea',
    walk: '#8683b0', walkLine: '#726f9d', walkHi: '#9a97c2', curb: '#b9b5dc', curbSide: '#3a3860',
    crack: '#34325a', puddle: '#5f7cc0', puddleHi: '#8ff6ee',
    k: { lot: '#8a745c', lot2: '#957e65', dirt: '#745f49', rub: '#a58d70', rub2: '#c0a886' },
    m: { lot: '#737d94', lot2: '#8089a0', line: '#f0c53a', oil: '#576078' },
    s: { lot: '#5c68a4', lot2: '#6874b0', mark: '#a9b8ee' },
    g: { lot: '#93659f', lot2: '#a071ab', dot: '#d3a5de' },
  },
  day: {
    road: '#5c5870', roadDot: '#666279', lane: '#f2eee4', laneDim: '#c8c3b6', arrow: '#8d899c', cross: '#ece8dc',
    walk: '#cbc1ae', walkLine: '#b2a892', walkHi: '#ddd4c2', curb: '#e9e3d6', curbSide: '#8a8274',
    crack: '#3f3b4d', puddle: '#7ea6c9', puddleHi: '#e4f4ff',
    k: { lot: '#8c7558', lot2: '#978062', dirt: '#7a644a', rub: '#a89070', rub2: '#c4ad8a' },
    m: { lot: '#9aa1ad', lot2: '#a8afba', line: '#e0b324', oil: '#7d848f' },
    s: { lot: '#7c86b4', lot2: '#8790bd', mark: '#c9d2f5' },
    g: { lot: '#f4c6dc', lot2: '#f9d6e6', dot: '#fff2f8' },
  },
}
export type Pal = (typeof PAL)['night']

/* ------------------------------------------------------------ 地面 */
export function ground(g: Ctx, mode: Mode) {
  const P = PAL[mode], rand = rng(42)
  for (let ty = 0; ty < H; ty++) for (let tx = 0; tx < W; tx++) {
    const x = tx * T, y = ty * T, kind = groundAt(tx, ty), d = districtAt(tx, ty)
    if (kind === 'road' || kind === 'cross') {
      r(g, x, y, T, T, P.road)
      for (let i = 0; i < 4; i++) px(g, x + Math.floor(rand() * 16), y + Math.floor(rand() * 16), P.roadDot)
      if (kind === 'cross') {
        const vertical = tx >= 28 && tx <= 35 && (ty < 20 || ty > 23)
        for (let i = 2; i < 16; i += 5) vertical ? r(g, x + 1, y + i, 14, 3, P.cross) : r(g, x + i, y + 1, 3, 14, P.cross)
      }
    } else if (kind === 'walk') {
      r(g, x, y, T, T, P.walk); hline(g, x, y + 7, T, P.walkLine); hline(g, x, y + 15, T, P.walkLine); vline(g, x + (ty % 2 ? 7 : 15), y, 8, P.walkLine); vline(g, x + (ty % 2 ? 15 : 7), y + 8, 8, P.walkLine)
      hline(g, x, y, T, P.walkHi)
      if (rand() < 0.08) px(g, x + 3 + Math.floor(rand() * 10), y + 3 + Math.floor(rand() * 10), P.crack)
    } else {
      // 各街區的地面
      if (d === 'kaiju') {
        r(g, x, y, T, T, (tx + ty) % 3 ? P.k.lot : P.k.lot2)
        for (let i = 0; i < 5; i++) px(g, x + Math.floor(rand() * 16), y + Math.floor(rand() * 16), rand() < 0.5 ? P.k.dirt : P.k.rub)
        if (rand() < 0.25) r(g, x + Math.floor(rand() * 12), y + Math.floor(rand() * 12), 3, 2, P.k.rub2)
      } else if (d === 'mecha') {
        r(g, x, y, T, T, P.m.lot); r(g, x, y, T, 1, P.m.lot2); r(g, x, y, 1, T, P.m.lot2)
        if (rand() < 0.08) { g.fillStyle = P.m.oil; g.beginPath(); g.ellipse(x + 8, y + 8, 5, 3, 0, 0, Math.PI * 2); g.fill() }
        if (rand() < 0.15) r(g, x + 2, y + 13, 3, 1, P.m.lot2)
      } else if (d === 'space') {
        r(g, x, y, T, T, P.s.lot); r(g, x + 1, y + 1, 14, 14, P.s.lot2); px(g, x + 2, y + 2, P.s.mark); px(g, x + 13, y + 2, P.s.mark); px(g, x + 2, y + 13, P.s.mark); px(g, x + 13, y + 13, P.s.mark)
      } else if (d === 'gacha') {
        r(g, x, y, T, T, (tx + ty) % 2 ? P.g.lot : P.g.lot2); if ((tx + ty) % 2) { px(g, x + 4, y + 4, P.g.dot); px(g, x + 11, y + 11, P.g.dot) }
      } else r(g, x, y, T, T, P.walk)
    }
  }
  // 人行道緣石
  for (let tx = 0; tx < W; tx++) {
    if (tx < 28 || tx > 35) { r(g, tx * T, 20 * T - 2, T, 2, P.curb); r(g, tx * T, 20 * T, T, 1, P.curbSide); r(g, tx * T, 24 * T - 1, T, 1, P.curbSide); r(g, tx * T, 24 * T, T, 2, P.curb) }
  }
  for (let ty = 0; ty < H; ty++) {
    if (ty < 18 || ty > 25) { r(g, 30 * T - 2, ty * T, 2, T, P.curb); r(g, 34 * T, ty * T, 2, T, P.curb) }
  }
  // 車道線、箭頭、停止線
  for (let tx = 0; tx < W; tx++) if (tx < 28 || tx > 35) { if (tx % 3 === 0) r(g, tx * T + 2, 22 * T - 1, 10, 2, P.lane); if (tx % 3 === 1) { r(g, tx * T + 2, 21 * T - 1, 8, 1, P.laneDim); r(g, tx * T + 2, 23 * T - 1, 8, 1, P.laneDim) } }
  for (let ty = 0; ty < H; ty++) if (ty < 18 || ty > 25) { if (ty % 3 === 0) r(g, 32 * T - 1, ty * T + 2, 2, 10, P.lane) }
  r(g, 27 * T + 12, 22 * T, 2, 2 * T, P.lane); r(g, 36 * T + 2, 20 * T, 2, 2 * T, P.lane); r(g, 30 * T, 17 * T + 12, 2 * T, 2, P.lane); r(g, 32 * T, 26 * T + 2, 2 * T, 2, P.lane)
  const arrow = (cx: number, cy: number, dir: 'l' | 'r' | 'u' | 'd') => {
    g.fillStyle = P.arrow
    for (let i = 0; i < 12; i++) { const a = dir === 'l' || dir === 'r'; a ? g.fillRect(cx - 6 + i, cy - 1, 1, 2) : g.fillRect(cx - 1, cy - 6 + i, 2, 1) }
    for (let i = 0; i < 5; i++) {
      if (dir === 'r') g.fillRect(cx + 6 - i, cy - i, 1, i * 2 + 1); if (dir === 'l') g.fillRect(cx - 6 + i, cy - i, 1, i * 2 + 1)
      if (dir === 'd') g.fillRect(cx - i, cy + 6 - i, i * 2 + 1, 1); if (dir === 'u') g.fillRect(cx - i, cy - 6 + i, i * 2 + 1, 1)
    }
  }
  arrow(6 * T, 20.8 * T, 'l'); arrow(18 * T, 22.9 * T, 'r'); arrow(44 * T, 20.8 * T, 'l'); arrow(56 * T, 22.9 * T, 'r')
  arrow(30.8 * T, 8 * T, 'd'); arrow(32.9 * T, 12 * T, 'u'); arrow(30.8 * T, 33 * T, 'd'); arrow(32.9 * T, 38 * T, 'u')
  // 人孔蓋、排水溝、裂縫、積水
  const manhole = (x: number, y: number) => { g.fillStyle = OUT; g.beginPath(); g.ellipse(x, y, 6, 4, 0, 0, Math.PI * 2); g.fill(); g.fillStyle = P.laneDim; g.beginPath(); g.ellipse(x, y, 5, 3, 0, 0, Math.PI * 2); g.fill(); hline(g, x - 3, y, 6, OUT); vline(g, x, y - 2, 4, OUT) }
  manhole(23 * T, 21 * T + 8); manhole(40 * T, 22 * T + 8); manhole(31 * T + 8, 10 * T); manhole(32 * T + 8, 34 * T); manhole(53 * T, 21 * T + 8)
  for (const [x, y] of [[4, 23], [26, 20], [38, 23], [60, 20], [33, 3], [30, 40]]) { r(g, x * T, y * T + 12, 10, 3, OUT); for (let i = 1; i < 10; i += 2) px(g, x * T + i, y * T + 13, P.laneDim) }
  const crack = (x: number, y: number, n: number, seed: number) => { const rr = rng(seed); let cx = x, cy = y; for (let i = 0; i < n; i++) { px(g, cx, cy, P.crack); cx += rr() < 0.6 ? 1 : 0; cy += rr() < 0.5 ? 1 : -1 } }
  crack(4 * T, 21 * T, 40, 1); crack(46 * T, 22 * T, 34, 2); crack(31 * T, 5 * T, 30, 3); crack(32 * T, 36 * T, 28, 4); crack(58 * T, 21 * T, 30, 5)
  const puddle = (x: number, y: number, w: number) => { g.fillStyle = P.puddle; g.beginPath(); g.ellipse(x, y, w, w * 0.4, 0, 0, Math.PI * 2); g.fill(); hline(g, x - w * 0.5, y - 1, w * 0.4, P.puddleHi); hline(g, x + w * 0.1, y + 1, w * 0.3, P.puddleHi) }
  puddle(42 * T, 21 * T + 4, 10); puddle(32 * T, 30 * T, 8); puddle(20 * T, 22 * T + 8, 7); puddle(57 * T, 23 * T, 9)
  // 怪獸區那段大道還留著路面電車的軌道（被裂縫截斷、末端翹起）
  const rail = mode === 'night' ? '#8580a8' : '#8d899c', railHi = mode === 'night' ? '#c4bfe0' : '#d8d4e0'
  for (const ry of [20 * T + 22, 20 * T + 29]) for (const [a, b] of [[0, 9 * T + 4], [17 * T + 6, 28 * T]]) { hline(g, a, ry, b - a, OUT); hline(g, a, ry - 1, b - a, rail); for (let xx = a + 3; xx < b; xx += 9) hline(g, xx, ry - 1, 2, railHi) }
  for (let xx = 2; xx < 28 * T; xx += 7) if (xx < 9 * T || xx > 17 * T + 6) r(g, xx, 20 * T + 20, 2, 11, mode === 'night' ? '#5b577f' : '#6a667a')
  g.strokeStyle = rail; g.lineWidth = 2
  for (const [x0, y0, x1, y1] of [[9 * T + 4, 20 * T + 21, 9 * T + 12, 20 * T + 12], [9 * T + 4, 20 * T + 28, 9 * T + 10, 20 * T + 22], [17 * T + 6, 20 * T + 21, 16 * T + 14, 20 * T + 10]]) { g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke() }
  g.lineWidth = 1
  // 機甲區：黃色走道線與油槽區框線
  const yl = mode === 'night' ? '#d8b136' : P.m.line
  for (let yy = 0; yy < 15 * T; yy += 10) r(g, 42 * T + 7, yy, 2, 6, yl)
  for (const [bx, by, bw, bh] of [[36 * T + 6, 8 * T + 6, 4 * T + 4, 8 * T + 4]]) { hline(g, bx, by, bw, yl); hline(g, bx, by + bh, bw, yl); vline(g, bx, by, bh, yl); vline(g, bx + bw, by, bh, yl) }
  for (let i = 0; i < 12; i++) { r(g, 57 * T + 4 + i * 4, 14 * T + 4, 2, 6, i % 2 ? OUT : yl) }
  // 太空區：發射台前的導引線
  const cy = mode === 'night' ? '#6fd6d6' : '#e4f4ff'
  for (let xx = 6 * T; xx < 22 * T; xx += 12) r(g, xx, 38 * T - 3, 6, 2, cy)
  // 怪獸區：炸開的地面焦痕
  for (const [sx, sy, rr] of [[18 * T, 2 * T, 16], [4 * T, 9 * T + 8, 14], [24 * T, 10 * T, 12], [11 * T, 16 * T + 4, 10]] as const) { g.fillStyle = mode === 'night' ? 'rgba(10,6,4,.45)' : 'rgba(40,24,12,.35)'; g.beginPath(); g.ellipse(sx, sy, rr, rr * 0.6, 0, 0, Math.PI * 2); g.fill() }
  // 怪獸區：裂開塌陷的路面（深坑、碎石、鋼筋、底下透出熔岩光）
  chasm(g, mode)
}

function chasm(g: Ctx, mode: Mode) {
  const rand = rng(99)
  for (const [tx, ty] of CHASM) {
    const x = tx * T, y = ty * T
    r(g, x - 2, y - 2, T + 4, T + 4, mode === 'night' ? '#2a2119' : '#6a5640')
  }
  for (const [tx, ty] of CHASM) {
    const x = tx * T, y = ty * T
    r(g, x, y, T, T, '#07050a')
    for (let i = 0; i < 4; i++) px(g, x + rand() * 16, y + rand() * 16, '#1a120c')
  }
  // 深處的熔岩光
  for (const [tx, ty] of CHASM) if ((tx + ty) % 2 === 0) { const x = tx * T + 4 + rand() * 6, y = ty * T + 6 + rand() * 4; r(g, x, y, 6, 2, '#7a2a10'); r(g, x + 1, y, 3, 1, '#e0581c') }
  // 邊緣碎石與外露鋼筋
  for (let i = 0; i < 46; i++) {
    const [tx, ty] = CHASM[Math.floor(rand() * CHASM.length)]
    const x = tx * T + rand() * 16 - 4, y = ty * T + rand() * 16 - 4
    r(g, x, y, 2 + rand() * 3, 2 + rand() * 2, rand() < 0.5 ? '#5b4a3b' : '#3a2f26')
  }
  for (let i = 0; i < 10; i++) { const [tx, ty] = CHASM[Math.floor(rand() * CHASM.length)]; const x = tx * T + rand() * 14, y = ty * T + rand() * 6; g.strokeStyle = '#8a7a6a'; g.lineWidth = 1; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (rand() - 0.5) * 8, y + 6 + rand() * 6); g.stroke() }
}

/* ------------------------------------------------------------ 街道物件 */
export function prop(g: Ctx, p: Prop, mode: Mode) {
  const x = p.x * T, y = p.y * T, w = p.w * T, h = p.h * T, night = mode === 'night'
  switch (p.kind) {
    case 'lamp':
      r(g, x + 6, y + 15, 4, 2, 'rgba(0,0,0,.35)'); r(g, x + 7, y - 18, 2, 33, OUT); r(g, x + 7, y - 18, 1, 33, '#5a5478')
      r(g, x + 3, y - 22, 10, 5, OUT); r(g, x + 4, y - 21, 8, 3, night ? '#ffe39a' : '#d8d2c4'); r(g, x + 5, y + 10, 6, 6, OUT); r(g, x + 6, y + 11, 4, 4, '#3b3560'); break
    case 'cone': r(g, x + 4, y + 13, 9, 3, OUT); r(g, x + 5, y + 13, 7, 2, '#ff6a2b'); for (let i = 0; i < 9; i++) r(g, x + 8 - i / 2.5, y + 4 + i, 1 + i / 1.3, 1, i % 4 === 2 ? '#f4f1e8' : '#ff6a2b'); r(g, x + 7, y + 3, 3, 1, OUT); break
    case 'trash': box(g, x + 3, y + 3, 10, 12, '#3f5a6b', '#5b7f94', '#2a3c48'); r(g, x + 2, y + 2, 12, 3, OUT); r(g, x + 3, y + 3, 10, 1, '#6d93a8'); vline(g, x + 6, y + 6, 7, '#2a3c48'); vline(g, x + 9, y + 6, 7, '#2a3c48'); break
    case 'bags':
      for (const [bx, by, c] of [[1, 6, '#1d1a26'], [7, 5, '#252232'], [4, 9, '#14121c']] as const) { g.fillStyle = OUT; g.beginPath(); g.ellipse(x + bx + 4, y + by + 4, 5, 4.5, 0, 0, Math.PI * 2); g.fill(); g.fillStyle = c; g.beginPath(); g.ellipse(x + bx + 4, y + by + 4, 4, 3.5, 0, 0, Math.PI * 2); g.fill(); px(g, x + bx + 2, y + by + 2, '#4a4560') }
      break
    case 'bench': r(g, x + 2, y + 6, w - 4, 3, OUT); r(g, x + 3, y + 7, w - 6, 1, '#8a5a3a'); r(g, x + 2, y + 10, w - 4, 3, OUT); r(g, x + 3, y + 11, w - 6, 1, '#a46b45'); vline(g, x + 4, y + 13, 3, OUT); vline(g, x + w - 5, y + 13, 3, OUT); break
    case 'hydrant': r(g, x + 5, y + 5, 6, 10, OUT); r(g, x + 6, y + 6, 4, 8, '#d1352b'); r(g, x + 4, y + 8, 8, 3, OUT); r(g, x + 5, y + 9, 6, 1, '#e65b4f'); r(g, x + 6, y + 3, 4, 3, OUT); break
    case 'mailbox': r(g, x + 3, y + 2, 10, 13, OUT); r(g, x + 4, y + 3, 8, 11, '#1f8a4c'); r(g, x + 5, y + 5, 6, 1, OUT); r(g, x + 4, y + 3, 8, 1, '#35b56a'); break
    case 'phone': box(g, x + 1, y - 10, 14, h + 10, '#b83b5e', '#e25d84'); r(g, x + 3, y - 4, 10, 18, '#1a2c46'); r(g, x + 4, y - 3, 4, 7, night ? '#7fe3ff' : '#a9d8ef'); r(g, x + 2, y - 8, 12, 3, '#f4f1e8'); text3(g, 'TEL', x + 3, y - 8, '#b83b5e'); break
    case 'chevron':
      for (let i = 0; i < p.w; i++) { box(g, x + i * T + 1, y + 1, 14, 14, '#101a24'); for (let k = 0; k < 2; k++) for (let j = 0; j < 4; j++) { px(g, x + i * T + 4 + k * 5 + j, y + 4 + j, '#7cf2e0'); px(g, x + i * T + 4 + k * 5 + j, y + 11 - j, '#7cf2e0') } }
      break
    case 'barrier': for (let i = 0; i < p.w; i++) { r(g, x + i * T, y + 4, T, 6, OUT); for (let k = 0; k < 4; k++) r(g, x + i * T + k * 4, y + 5, 2, 4, k % 2 ? '#f4f1e8' : '#ff6a2b') } vline(g, x + 1, y + 10, 6, OUT); vline(g, x + w - 2, y + 10, 6, OUT); break
    case 'signal': r(g, x + 7, y - 14, 2, 30, OUT); box(g, x + 3, y - 22, 10, 10, '#1c1a26'); break
    case 'tree':
      r(g, x + 6, y + 9, 4, 7, OUT); r(g, x + 7, y + 9, 2, 6, '#6b4a2f')
      for (const [cx, cy, rr, c] of [[8, 4, 8, '#1f5c3e'], [5, 2, 5, '#2b7a52'], [11, 1, 4, '#2b7a52'], [7, 0, 3, '#3a9a68']] as const) { g.fillStyle = OUT; g.beginPath(); g.arc(x + cx, y + cy, rr + 1, 0, Math.PI * 2); g.fill(); g.fillStyle = night ? c : c; g.beginPath(); g.arc(x + cx, y + cy, rr, 0, Math.PI * 2); g.fill() }
      break
    case 'vending':
      box(g, x + 2, y - 10, w - 4, h + 10, '#1f6fb8', '#4aa3e8', '#164f84'); r(g, x + 5, y - 6, w - 14, 18, '#0c1e33')
      for (let row = 0; row < 3; row++) for (let i = 0; i < 4; i++) { r(g, x + 6 + i * 4, y - 5 + row * 6, 3, 4, ['#ff4fa3', '#ffd23f', '#4ff0e0', '#7cf29c'][(i + row) % 4]); }
      r(g, x + w - 8, y - 4, 4, 8, '#2a2a3a'); r(g, x + w - 7, y - 2, 2, 1, '#ff4766'); r(g, x + 6, y + 15, w - 12, 4, OUT); break
    case 'sign':
      r(g, x + 6, y + 14, 2, 18, OUT); r(g, x + w - 8, y + 14, 2, 18, OUT); box(g, x, y - 2, w, 18, '#160c24'); break
    case 'board': box(g, x + 2, y - 2, w - 4, 18, '#7a4f2e', '#9c6a40', '#5a3a22'); r(g, x + 5, y + 1, w - 10, 12, '#f1e6c8'); for (let i = 0; i < 4; i++) r(g, x + 7, y + 3 + i * 3, w - 16 - (i % 2) * 8, 1, '#8a7a5a'); r(g, x + w - 12, y + 2, 5, 5, '#ff4fa3'); vline(g, x + 6, y + 16, 15, OUT); vline(g, x + w - 7, y + 16, 15, OUT); break
    case 'busstop':
      r(g, x, y + 2, w, 4, OUT); r(g, x + 1, y + 3, w - 2, 2, '#4ff0e0'); r(g, x + 2, y + 6, w - 4, h - 8, 'rgba(120,200,255,.18)'); vline(g, x + 2, y + 6, h - 6, OUT); vline(g, x + w - 3, y + 6, h - 6, OUT)
      r(g, x + 6, y + h - 10, w - 12, 3, OUT); r(g, x + 7, y + h - 9, w - 14, 1, '#8a8fb0'); box(g, x + w - 18, y - 10, 15, 12, '#f4f1e8'); text3(g, 'BUS', x + w - 16, y - 7, '#1f6fb8'); break
    case 'rubble':
      for (let i = 0; i < 9; i++) { const rx = x + (i * 7) % w, ry = y + 6 + ((i * 5) % 8); r(g, rx, ry, 6, 5, OUT); r(g, rx + 1, ry + 1, 4, 3, i % 2 ? '#7a6550' : '#5b4a3b'); px(g, rx + 1, ry + 1, '#a08a70') }
      g.strokeStyle = '#8a7a6a'; g.beginPath(); g.moveTo(x + 4, y + 8); g.lineTo(x + 2, y - 2); g.moveTo(x + w - 6, y + 9); g.lineTo(x + w - 3, y); g.stroke(); break
    case 'pole':
      r(g, x + 6, y - 30, 4, 46, OUT); r(g, x + 7, y - 30, 2, 46, '#4a3a2c'); r(g, x - 4, y - 26, 24, 3, OUT); r(g, x - 3, y - 25, 22, 1, '#5a4634'); for (const ix of [-2, 3, 12, 17]) r(g, x + ix, y - 29, 2, 3, '#d8d0c0'); break
    case 'car_wreck':
      g.save(); g.translate(x + w / 2, y + 8); g.rotate(-0.25); r(g, -14, -6, 28, 12, OUT); r(g, -13, -5, 26, 10, '#3d3a34'); r(g, -8, -9, 14, 5, OUT); r(g, -7, -8, 12, 4, '#2a2824'); r(g, -12, 4, 6, 4, OUT); r(g, 6, 4, 6, 4, OUT); r(g, -13, -2, 3, 2, '#6a5a3a'); g.restore(); break
    case 'crate': box(g, x + 1, y + 1, 14, 14, '#9a6a3a', '#c08a50', '#6a4422'); r(g, x + 2, y + 7, 12, 1, '#6a4422'); g.strokeStyle = '#6a4422'; g.beginPath(); g.moveTo(x + 2, y + 2); g.lineTo(x + 14, y + 14); g.stroke(); break
    case 'fence':
      for (let i = 0; i <= p.w; i++) vline(g, x + i * T, y - 6, 20, OUT)
      r(g, x, y - 6, w, 1, OUT); r(g, x, y + 8, w, 1, OUT); g.fillStyle = 'rgba(150,170,190,.5)'
      for (let i = 0; i < w; i += 3) for (let j = -5; j < 8; j += 3) g.fillRect(x + i + ((j / 3) % 2 ? 1 : 0), y + j, 1, 1)
      r(g, x, y + 10, w, 3, '#c9a227'); for (let i = 0; i < w; i += 6) r(g, x + i, y + 10, 3, 3, OUT); break
    case 'forklift': box(g, x + 4, y - 4, 18, 14, '#e0a420', '#f5c84a', '#a8781a'); r(g, x + 6, y - 12, 10, 9, OUT); r(g, x + 7, y - 11, 8, 7, 'rgba(160,220,255,.4)'); r(g, x + 22, y - 10, 2, 20, OUT); r(g, x + 22, y + 8, 9, 2, OUT); for (const wx of [6, 16]) { g.fillStyle = OUT; g.beginPath(); g.arc(x + wx, y + 11, 3, 0, Math.PI * 2); g.fill() } break
    case 'balloon':
      for (const [bx, by, c] of [[3, -14, '#ff4fa3'], [10, -18, '#4ff0e0'], [7, -24, '#ffd23f']] as const) { g.strokeStyle = OUT; g.beginPath(); g.moveTo(x + 8, y + 12); g.lineTo(x + bx, y + by + 5); g.stroke(); g.fillStyle = OUT; g.beginPath(); g.ellipse(x + bx, y + by, 5, 6, 0, 0, Math.PI * 2); g.fill(); g.fillStyle = c; g.beginPath(); g.ellipse(x + bx, y + by, 4, 5, 0, 0, Math.PI * 2); g.fill(); px(g, x + bx - 2, y + by - 3, '#fff') }
      r(g, x + 6, y + 10, 4, 6, OUT); break
    case 'sandbag':
      for (let row = 0; row < 2; row++) for (let i = 0; i < p.w * 2 - row; i++) { const bx = x + i * 8 + row * 4, by = y + 9 - row * 5; r(g, bx, by, 9, 6, OUT); r(g, bx + 1, by + 1, 7, 4, (i + row) % 2 ? '#a08a62' : '#8f7a55'); hline(g, bx + 1, by + 1, 7, '#c2ac80'); px(g, bx + 4, by + 3, '#6a5a3e') }
      break
    case 'hedgehog':
      g.strokeStyle = OUT; g.lineWidth = 4
      for (const [a, b, c, d] of [[2, 14, 14, 2], [2, 2, 14, 14], [8, 0, 8, 16]]) { g.beginPath(); g.moveTo(x + a, y + b); g.lineTo(x + c, y + d); g.stroke() }
      g.strokeStyle = '#6a625a'; g.lineWidth = 2
      for (const [a, b, c, d] of [[2, 14, 14, 2], [2, 2, 14, 14], [8, 0, 8, 16]]) { g.beginPath(); g.moveTo(x + a, y + b); g.lineTo(x + c, y + d); g.stroke() }
      g.lineWidth = 1; px(g, x + 5, y + 5, '#8a8278'); break
    case 'searchlight':
      r(g, x + 3, y + 12, 10, 4, OUT); r(g, x + 4, y + 13, 8, 2, '#4a4a42'); r(g, x + 6, y + 6, 4, 7, OUT)
      g.fillStyle = OUT; g.beginPath(); g.arc(x + 8, y + 4, 6, 0, Math.PI * 2); g.fill(); g.fillStyle = '#5e5a50'; g.beginPath(); g.arc(x + 8, y + 4, 5, 0, Math.PI * 2); g.fill()
      g.fillStyle = night ? '#fff6d0' : '#c9c4b4'; g.beginPath(); g.arc(x + 8, y + 3, 3, 0, Math.PI * 2); g.fill(); break
    case 'crater': {
      const cx = x + w / 2, cy = y + h / 2
      g.fillStyle = mode === 'night' ? '#2a2119' : '#6a5640'; g.beginPath(); g.ellipse(cx, cy, w / 2, h / 2.4, 0, 0, Math.PI * 2); g.fill()
      g.fillStyle = OUT; g.beginPath(); g.ellipse(cx, cy + 1, w / 2 - 4, h / 2.4 - 4, 0, 0, Math.PI * 2); g.fill()
      g.fillStyle = 'rgba(255,255,255,.12)'; g.beginPath(); g.ellipse(cx - 3, cy - 3, w / 2 - 6, 2, 0, 0, Math.PI * 2); g.fill()
      break
    }
    case 'bike': {
      const c = ['#3d3a34', '#ff4fa3', '#4ff0e0'][p.v ?? 0]
      for (const wx of [3, 12]) { g.strokeStyle = OUT; g.lineWidth = 2; g.beginPath(); g.arc(x + wx, y + 11, 3.5, 0, Math.PI * 2); g.stroke() }
      g.lineWidth = 1; g.strokeStyle = c; g.beginPath(); g.moveTo(x + 3, y + 11); g.lineTo(x + 7, y + 6); g.lineTo(x + 11, y + 6); g.lineTo(x + 12, y + 11); g.moveTo(x + 7, y + 6); g.lineTo(x + 8, y + 11); g.lineTo(x + 3, y + 11); g.stroke()
      r(g, x + 5, y + 4, 4, 1, OUT); r(g, x + 10, y + 3, 3, 1, OUT); break
    }
    case 'planter': {
      const fl = [['#ff4fa3', '#ffd23f'], ['#7cf29c', '#4ff0e0'], ['#ffd23f', '#ff6a2b']][p.v ?? 0]
      box(g, x + 1, y + 7, 14, 9, '#6b4a2f', '#8a6240', '#4a321f'); for (let i = 0; i < 5; i++) { g.fillStyle = OUT; g.beginPath(); g.arc(x + 3 + i * 2.6, y + 6 - (i % 2) * 2, 3.2, 0, Math.PI * 2); g.fill() }
      for (let i = 0; i < 5; i++) { g.fillStyle = '#2b7a52'; g.beginPath(); g.arc(x + 3 + i * 2.6, y + 6 - (i % 2) * 2, 2.4, 0, Math.PI * 2); g.fill() }
      for (let i = 0; i < 4; i++) px(g, x + 3 + i * 3, y + 3 + (i % 2) * 2, fl[i % 2]); break
    }
    case 'barrels':
      for (let i = 0; i < p.w * 2 - 1; i++) { const bx = x + 1 + i * 10; box(g, bx, y + 2, 10, 13, p.v ? '#2f6fb8' : '#b8432f', p.v ? '#4a8fd8' : '#d8634f'); hline(g, bx + 1, y + 6, 8, OUT); hline(g, bx + 1, y + 11, 8, OUT); r(g, bx + 3, y + 3, 4, 1, 'rgba(255,255,255,.35)') }
      break
    case 'floodlight':
      if (p.v === 1) { r(g, x + 7, y - 40, 2, 56, OUT); for (let i = 0; i < 52; i += 6) { px(g, x + 6, y - 38 + i, '#8a92b0'); px(g, x + 9, y - 35 + i, '#8a92b0') } r(g, x + 3, y - 30, 10, 1, OUT); r(g, x + 4, y - 20, 8, 1, OUT); r(g, x + 4, y + 13, 8, 3, OUT); break }
      r(g, x + 7, y - 26, 2, 42, OUT); r(g, x + 2, y - 30, 12, 6, OUT); r(g, x + 3, y - 29, 4, 4, night ? '#fff6d0' : '#d8d2c4'); r(g, x + 9, y - 29, 4, 4, night ? '#fff6d0' : '#d8d2c4'); r(g, x + 4, y + 13, 8, 3, OUT); break
    case 'rover':
      box(g, x + 4, y + 1, 24, 10, '#e8ebf2', '#ffffff', '#b9c0d0'); r(g, x + 8, y - 6, 2, 7, OUT); r(g, x + 5, y - 9, 8, 4, OUT); r(g, x + 6, y - 8, 6, 2, '#ffd23f')
      for (const wx of [7, 16, 25]) { g.fillStyle = OUT; g.beginPath(); g.arc(x + wx, y + 13, 3.4, 0, Math.PI * 2); g.fill(); px(g, x + wx, y + 13, '#8a92b0') }
      r(g, x + 18, y + 3, 7, 4, '#0b0a20'); r(g, x + 19, y + 4, 2, 2, night ? '#4ff0e0' : '#1f6fb8'); break
    case 'icecart':
      r(g, x + 4, y - 12, 2, 16, OUT); g.fillStyle = OUT; g.beginPath(); g.ellipse(x + 13, y - 13, 15, 6, 0, Math.PI, 0); g.fill()
      for (let i = 0; i < 6; i++) { g.fillStyle = i % 2 ? '#fff2f8' : '#7fd8ff'; g.beginPath(); g.moveTo(x + 13, y - 18); g.lineTo(x + i * 5 - 1, y - 13); g.lineTo(x + i * 5 + 4, y - 13); g.fill() }
      box(g, x + 2, y + 1, 26, 11, '#ffd56b', '#fff2a8', '#d8a83a'); r(g, x + 6, y + 4, 4, 4, '#ff8fc8'); r(g, x + 12, y + 4, 4, 4, '#7fd8ff'); r(g, x + 18, y + 4, 4, 4, '#9be7a8')
      for (const wx of [7, 23]) { g.fillStyle = OUT; g.beginPath(); g.arc(x + wx, y + 14, 3, 0, Math.PI * 2); g.fill() } break
    default: break
  }
}
