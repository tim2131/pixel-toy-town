// 首頁地圖：四棟主題館、各街區的大型建物、靜態圖層合成、會動的東西（火、煙、霓虹、號誌、8-bit 怪獸）、夜間光照
import { rng } from '../pixel/grid'
import { box, ground, hline, OUT, prop, px, r, text3, vline, type Ctx, type Mode } from './paint'
import { BUILDINGS, CAT, H, PROPS, T, W, type Building, type Prop } from './town'
import { drawPixelKaiju, kaijuState, KS, pcircle } from './kaiju8'
import { signal } from './actors'

const byId = (id: string) => PROPS.find((p) => p.id === id)!

/* ------------------------------------------------------------ 共用：屋頂設備 */
function acUnit(g: Ctx, x: number, y: number) { box(g, x, y, 12, 9, '#8d93a8', '#b5bbcd', '#5d6378'); g.strokeStyle = OUT; g.beginPath(); g.arc(x + 6, y + 4.5, 3, 0, Math.PI * 2); g.stroke(); hline(g, x + 3, y + 4, 6, '#5d6378') }
function vent(g: Ctx, x: number, y: number) { box(g, x, y, 8, 8, '#5a5f73', '#7c8196'); for (let i = 0; i < 3; i++) hline(g, x + 2, y + 2 + i * 2, 4, OUT) }
function waterTank(g: Ctx, x: number, y: number) { box(g, x, y, 14, 12, '#5b7f94', '#7fa6bc', '#3e5a6b'); vline(g, x + 3, y + 12, 4, OUT); vline(g, x + 10, y + 12, 4, OUT); hline(g, x + 1, y + 5, 12, '#3e5a6b') }
function antenna(g: Ctx, x: number, y: number) { vline(g, x, y - 12, 14, OUT); hline(g, x - 4, y - 10, 9, OUT); hline(g, x - 3, y - 7, 7, OUT); px(g, x, y - 13, '#ff4766') }
function pipe(g: Ctx, x: number, y: number, w: number) { r(g, x, y, w, 4, OUT); r(g, x, y + 1, w, 2, '#6d7386'); for (let i = 6; i < w; i += 14) r(g, x + i, y - 1, 3, 6, OUT) }

/* ------------------------------------------------------------ 怪獸館：被巨獸撞穿的 1940 年代紅磚百貨（褐色調） */
function kaijuHall(g: Ctx, b: Building) {
  const x = b.x * T, y = b.y * T, w = b.w * T, h = b.h * T
  r(g, x + 4, y + h - 2, w, 6, 'rgba(0,0,0,.4)')
  box(g, x, y, w, 46, '#4a3d33', '#5c4d40', '#3a2f27')
  for (let i = 0; i < w; i += 8) px(g, x + i + 3, y + 10 + ((i / 8) % 3) * 9, '#3a2f27')
  waterTank(g, x + 12, y + 8); vent(g, x + 40, y + 12); acUnit(g, x + 60, y + 24)
  const fy = y + 44
  box(g, x, fy, w, h - 44, '#6b3f2e')
  g.fillStyle = 'rgba(0,0,0,.18)'
  for (let yy = fy + 3; yy < y + h - 2; yy += 4) for (let xx = x + 1 + ((yy / 4) % 2) * 4; xx < x + w - 2; xx += 8) g.fillRect(xx, yy, 7, 1)
  r(g, x - 2, fy, w + 4, 5, OUT); r(g, x - 1, fy + 1, w + 2, 3, '#8a6a52')
  for (let c = 0; c < 6; c++) for (let row = 0; row < 2; row++) {
    const wx = x + 22 + c * 32, wy = fy + 12 + row * 30
    if (c >= 3 && c <= 4 && row === 0) continue
    r(g, wx - 1, wy - 1, 14, 20, OUT); r(g, wx, wy + 4, 12, 15, row === 1 && c % 2 ? '#e0883a' : '#1a1210'); r(g, wx + 2, wy, 8, 4, row === 1 && c % 2 ? '#e0883a' : '#1a1210')
    hline(g, wx - 2, wy + 19, 16, '#a88a6a')
  }
  // 撞穿的大洞
  const hx = x + 112, hy = fy + 6
  g.fillStyle = OUT; g.beginPath(); g.moveTo(hx, hy + 30); g.lineTo(hx + 8, hy + 4); g.lineTo(hx + 26, hy - 2); g.lineTo(hx + 50, hy + 6); g.lineTo(hx + 62, hy + 26); g.lineTo(hx + 44, hy + 40); g.lineTo(hx + 14, hy + 42); g.closePath(); g.fill()
  g.fillStyle = '#120a08'; g.beginPath(); g.moveTo(hx + 4, hy + 30); g.lineTo(hx + 10, hy + 8); g.lineTo(hx + 26, hy + 2); g.lineTo(hx + 48, hy + 9); g.lineTo(hx + 58, hy + 26); g.lineTo(hx + 42, hy + 37); g.lineTo(hx + 16, hy + 38); g.closePath(); g.fill()
  g.strokeStyle = '#9a8a78'; g.lineWidth = 1
  for (const [a, bb, c, d] of [[hx + 10, hy + 8, hx + 4, hy - 2], [hx + 30, hy + 2, hx + 32, hy - 8], [hx + 50, hy + 9, hx + 58, hy + 2]]) { g.beginPath(); g.moveTo(a, bb); g.lineTo(c, d); g.stroke() }
  box(g, x + 6, fy + 8, 11, 34, '#d8c6a0'); g.fillStyle = '#2a1a10'; g.font = '9px "DotGothic16", monospace'; g.textAlign = 'center'; g.textBaseline = 'top'; ['怪', '獸', '館'].forEach((ch, i) => g.fillText(ch, x + 11.5, fy + 10 + i * 10))
  const ay = y + h - 26
  for (let c = 0; c < 7; c++) { const ax = x + 6 + c * 31; if (Math.abs(ax + 12 - (b.door.x * T + 8)) < 20) continue; r(g, ax, ay, 24, 26, OUT); r(g, ax + 1, ay + 6, 22, 20, '#120c0a'); g.fillStyle = OUT; g.beginPath(); g.arc(ax + 12, ay + 7, 11, Math.PI, 0); g.fill(); g.fillStyle = '#120c0a'; g.beginPath(); g.arc(ax + 12, ay + 7, 10, Math.PI, 0); g.fill() }
  const dx = b.door.x * T - 8
  r(g, dx - 2, y + h - 30, 36, 30, OUT); r(g, dx, y + h - 28, 32, 28, '#2a1810'); vline(g, dx + 15, y + h - 28, 28, OUT); r(g, dx - 4, y + h - 34, 40, 6, OUT); r(g, dx - 3, y + h - 33, 38, 4, '#a8361f'); text3(g, 'OPEN', dx + 8, y + h - 33, '#f1e6c8')
}

/* ------------------------------------------------------------ 機甲館：格納庫 */
function mechaHall(g: Ctx, b: Building) {
  const x = b.x * T, y = b.y * T, w = b.w * T, h = b.h * T
  r(g, x + 4, y + h - 2, w, 6, 'rgba(0,0,0,.4)')
  box(g, x, y, w, 50, '#3b4252', '#56607a', '#2a303c')
  for (let i = 4; i < w - 4; i += 6) vline(g, x + i, y + 3, 44, '#2f3644')
  pipe(g, x + 6, y + 40, w - 12); vent(g, x + 18, y + 10); vent(g, x + 30, y + 10); acUnit(g, x + w - 40, y + 12); antenna(g, x + w - 12, y + 14)
  box(g, x, y + 48, w, h - 48, '#2a3140', '#3c4558')
  for (let i = x + 4; i < x + w - 4; i += 12) vline(g, i, y + 56, h - 58, '#232936')
  for (let i = 0; i < w - 4; i += 8) { r(g, x + 2 + i, y + 50, 4, 5, '#facc15'); r(g, x + 6 + i, y + 50, 4, 5, '#111') }
  const gx = x + 40, gw = w - 80, gy = y + 60
  r(g, gx - 2, gy - 2, gw + 4, h - 60, OUT); r(g, gx, gy, gw, 30, '#5a6478'); for (let i = gy + 3; i < gy + 30; i += 3) hline(g, gx, i, gw, '#465062')
  r(g, gx, gy + 30, gw, h - 92, '#0c1016')
  const mx = gx + gw / 2 - 14, my = gy + 34
  box(g, mx, my, 28, 22, '#e9ecef', '#ffffff', '#b9c4d0'); r(g, mx + 4, my + 8, 20, 4, '#0d1b24'); r(g, mx + 6, my + 9, 16, 2, '#38f8dc'); r(g, mx + 12, my - 8, 4, 9, '#f97316'); r(g, mx - 6, my + 6, 7, 12, OUT); r(g, mx + 27, my + 6, 7, 12, OUT)
  box(g, x + 8, y + 62, 24, 12, '#101820'); text3(g, 'H-07', x + 11, y + 65, '#38f8dc')
  box(g, x + w - 32, y + 62, 24, 12, '#101820'); text3(g, 'BAY', x + w - 27, y + 65, '#facc15')
  const dx = b.door.x * T - 8
  r(g, dx - 2, y + h - 18, 36, 18, OUT); r(g, dx, y + h - 16, 32, 16, '#1b2330'); for (let i = 0; i < 32; i += 8) { r(g, dx + i, y + h - 20, 4, 3, '#facc15'); r(g, dx + i + 4, y + h - 20, 4, 3, '#111') }
}

/* ------------------------------------------------------------ 太空館：天文台 */
function spaceHall(g: Ctx, b: Building) {
  const x = b.x * T, y = b.y * T, w = b.w * T, h = b.h * T
  r(g, x + 4, y + h - 2, w, 6, 'rgba(0,0,0,.4)')
  box(g, x, y + 20, w, 30, '#2b3466', '#3c4a8a', '#1e2550')
  const cx = x + w / 2, cy = y + 44
  g.fillStyle = OUT; g.beginPath(); g.ellipse(cx, cy, 52, 42, 0, Math.PI, 0); g.fill()
  g.fillStyle = '#c9d2e8'; g.beginPath(); g.ellipse(cx, cy, 50, 40, 0, Math.PI, 0); g.fill()
  g.fillStyle = '#e8eefc'; g.beginPath(); g.ellipse(cx - 14, cy - 10, 26, 24, 0, Math.PI, 0); g.fill()
  for (let i = -3; i <= 3; i++) { g.strokeStyle = '#8f9bc2'; g.beginPath(); g.ellipse(cx, cy, Math.abs(i) * 14 + 2, 40, 0, Math.PI, 0); g.stroke() }
  r(g, cx - 6, cy - 40, 12, 40, '#1a1d3a'); g.save(); g.translate(cx, cy - 24); g.rotate(-0.5); box(g, -4, -26, 8, 30, '#9aa6cc', '#c9d2e8'); g.restore()
  box(g, x, y + 48, w, h - 48, '#1f2550', '#2b3466')
  for (let c = 0; c < 8; c++) { const wx = x + 10 + c * 27; box(g, wx, y + 66, 16, 16, '#0d1030'); r(g, wx + 2, y + 68, 12, 12, c % 3 ? '#11183a' : '#4ff0e0') }
  box(g, x + 8, y + 52, 58, 10, '#0b0a20'); text3(g, 'ORBIT', x + 12, y + 54, '#4ff0e0'); text3(g, 'STN', x + 38, y + 54, '#ff4fa3')
  const dx = b.door.x * T - 8
  r(g, dx - 2, y + h - 30, 36, 30, OUT); r(g, dx, y + h - 28, 32, 28, '#0b0f2a'); g.fillStyle = OUT; g.beginPath(); g.arc(dx + 16, y + h - 28, 16, Math.PI, 0); g.fill(); g.fillStyle = '#0b0f2a'; g.beginPath(); g.arc(dx + 16, y + h - 28, 14, Math.PI, 0); g.fill()
  vline(g, dx + 15, y + h - 40, 40, '#4ff0e0')
}

/* ------------------------------------------------------------ 扭蛋館：巨大扭蛋機 */
function gachaHall(g: Ctx, b: Building) {
  const x = b.x * T, y = b.y * T, w = b.w * T, h = b.h * T
  r(g, x + 4, y + h - 2, w, 6, 'rgba(0,0,0,.4)')
  const cx = x + w / 2, cy = y + 30
  g.fillStyle = OUT; g.beginPath(); g.arc(cx, cy, 42, 0, Math.PI * 2); g.fill()
  g.fillStyle = 'rgba(210,240,255,.85)'; g.beginPath(); g.arc(cx, cy, 40, 0, Math.PI * 2); g.fill()
  const cols = ['#ff8fc8', '#7fd8ff', '#ffd56b', '#9be7a8', '#c3a6ff']
  const rand = rng(8)
  for (let i = 0; i < 16; i++) { const a = rand() * Math.PI * 2, d = rand() * 28, bx = cx + Math.cos(a) * d, by = cy + 8 + Math.abs(Math.sin(a)) * d * 0.7; g.fillStyle = OUT; g.beginPath(); g.arc(bx, by, 8, 0, Math.PI * 2); g.fill(); g.fillStyle = cols[i % 5]; g.beginPath(); g.arc(bx, by, 7, Math.PI, 0); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(bx, by, 7, 0, Math.PI); g.fill() }
  g.fillStyle = 'rgba(255,255,255,.8)'; g.beginPath(); g.ellipse(cx - 16, cy - 20, 10, 5, -0.6, 0, Math.PI * 2); g.fill()
  box(g, x, y + 56, w, h - 56, '#e0418f', '#ff7cbc', '#b02a6e')
  for (let i = 0; i < w; i += 16) { r(g, x + i, y + 56, 8, 9, '#fff2f8'); r(g, x + i + 8, y + 56, 8, 9, '#ff8fc8') }
  r(g, x, y + 65, w, 2, OUT)
  for (let i = 0; i < w; i += 16) { g.fillStyle = OUT; g.beginPath(); g.arc(x + i + 8, y + 67, 8, 0, Math.PI); g.fill(); g.fillStyle = i % 32 ? '#ff8fc8' : '#fff2f8'; g.beginPath(); g.arc(x + i + 8, y + 67, 7, 0, Math.PI); g.fill() }
  g.fillStyle = OUT; g.beginPath(); g.arc(x + 30, y + 104, 14, 0, Math.PI * 2); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(x + 30, y + 104, 12, 0, Math.PI * 2); g.fill(); r(g, x + 20, y + 102, 20, 4, OUT)
  box(g, x + w - 54, y + 90, 38, 26, '#7a2a55'); r(g, x + w - 48, y + 96, 26, 14, '#3a1028')
  const dx = b.door.x * T - 8
  r(g, dx - 2, y + h - 30, 36, 30, OUT); r(g, dx, y + h - 28, 32, 28, '#5a1d3e'); r(g, dx + 2, y + h - 26, 12, 24, 'rgba(255,214,233,.25)')
}

/* ------------------------------------------------------------ 怪獸區的大型廢墟 */
function ruin(g: Ctx, p: Prop) {
  const x = p.x * T, y = p.y * T, w = p.w * T, h = p.h * T
  box(g, x, y + 10, w, h - 10, '#5a3a2c')
  g.fillStyle = 'rgba(0,0,0,.18)'; for (let yy = y + 12; yy < y + h; yy += 4) for (let xx = x + ((yy / 4) % 2) * 4; xx < x + w; xx += 8) g.fillRect(xx, yy, 7, 1)
  g.fillStyle = '#07050a'; g.beginPath(); g.moveTo(x - 1, y + 9); g.lineTo(x + 14, y + 26); g.lineTo(x + 30, y + 12); g.lineTo(x + 46, y + 34); g.lineTo(x + w + 1, y + 18); g.lineTo(x + w + 1, y + 8); g.lineTo(x - 1, y + 8); g.fill()
  for (let row = 0; row < 3; row++) for (let c = 0; c < 3; c++) { const wx = x + 8 + c * 24, wy = y + 40 + row * 22; if (row === 0 && c !== 1) continue; r(g, wx - 1, wy - 1, 12, 16, OUT); r(g, wx, wy, 10, 14, (row + c) % 3 === 1 ? '#d9822f' : '#140e0b') }
  g.strokeStyle = '#9a8a78'; for (let i = 0; i < 5; i++) { g.beginPath(); g.moveTo(x + 10 + i * 14, y + 20 + (i % 2) * 8); g.lineTo(x + 8 + i * 14, y + 8 + (i % 3) * 3); g.stroke() }
  for (let i = 0; i < 12; i++) { r(g, x + (i * 13) % w, y + h - 8 + (i % 3) * 2, 7, 6, OUT); r(g, x + 1 + (i * 13) % w, y + h - 7 + (i % 3) * 2, 5, 4, i % 2 ? '#7a6550' : '#5b4a3b') }
}
function woodhouse(g: Ctx, p: Prop) {
  const x = p.x * T, y = p.y * T, w = p.w * T, h = p.h * T
  const crushed = p.v === 1
  g.fillStyle = OUT
  if (crushed) { g.beginPath(); g.moveTo(x - 4, y + 30); g.lineTo(x + w * 0.35, y + 14); g.lineTo(x + w * 0.5, y + 34); g.lineTo(x + w * 0.7, y + 18); g.lineTo(x + w + 4, y + 32); g.closePath(); g.fill() }
  else { g.beginPath(); g.moveTo(x - 4, y + 30); g.lineTo(x + w / 2, y + 4); g.lineTo(x + w + 4, y + 30); g.closePath(); g.fill() }
  g.fillStyle = '#2e2a26'
  if (crushed) { g.beginPath(); g.moveTo(x - 2, y + 29); g.lineTo(x + w * 0.35, y + 16); g.lineTo(x + w * 0.5, y + 32); g.lineTo(x + w * 0.7, y + 20); g.lineTo(x + w + 2, y + 31); g.closePath(); g.fill() }
  else { g.beginPath(); g.moveTo(x - 2, y + 29); g.lineTo(x + w / 2, y + 6); g.lineTo(x + w + 2, y + 29); g.closePath(); g.fill() }
  if (!crushed) for (let i = 0; i < 6; i++) hline(g, x + 4 + i * 6, y + 26 - i * 3.6, w - 8 - i * 12, '#4a4540')
  box(g, x + 2, y + 30, w - 4, h - 30, '#5a4330')
  for (let yy = y + 33; yy < y + h - 2; yy += 3) hline(g, x + 3, yy, w - 6, '#4a3626')
  for (const fx of [0.12, 0.6]) { const wx = x + w * fx, wy = y + 42; r(g, wx - 1, wy - 1, 22, 14, OUT); r(g, wx, wy, 20, 12, p.v === 2 ? '#e0883a' : '#1a120c'); for (let k = 1; k < 4; k++) vline(g, wx + k * 5, wy, 12, '#5a4330'); hline(g, wx, wy + 6, 20, '#5a4330') }
  r(g, x + 10, y + h - 18, w - 20, 16, OUT); r(g, x + 11, y + h - 17, w - 22, 15, '#2a1d14'); vline(g, x + w / 2, y + h - 17, 15, '#5a4330')
  box(g, x + w / 2 - 15, y + 31, 30, 10, '#d8c6a0'); g.fillStyle = '#2a1a10'; g.font = '8px "DotGothic16", monospace'; g.textAlign = 'center'; g.textBaseline = 'top'; g.fillText(p.v === 2 ? '玩具舖' : '旅社', x + w / 2, y + 32)
  if (crushed) { g.strokeStyle = '#2a1d14'; g.lineWidth = 2; for (let i = 0; i < 4; i++) { g.beginPath(); g.moveTo(x + 10 + i * 18, y + 34); g.lineTo(x + 18 + i * 16, y + 20); g.stroke() } g.lineWidth = 1 }
}
function clocktower(g: Ctx, p: Prop) {
  const x = p.x * T, y = p.y * T, w = p.w * T, h = p.h * T
  box(g, x + 8, y + 24, w - 16, h - 24, '#6e6257', '#867868')
  for (let yy = y + 28; yy < y + h; yy += 6) hline(g, x + 9, yy, w - 18, 'rgba(0,0,0,.2)')
  g.fillStyle = OUT; g.beginPath(); g.moveTo(x + 6, y + 26); g.lineTo(x + 20, y + 4); g.lineTo(x + 30, y + 14); g.lineTo(x + w - 6, y + 26); g.closePath(); g.fill()
  g.fillStyle = '#3d3530'; g.beginPath(); g.moveTo(x + 9, y + 25); g.lineTo(x + 20, y + 7); g.lineTo(x + 29, y + 16); g.lineTo(x + w - 9, y + 25); g.closePath(); g.fill()
  const cx = x + w / 2, cy = y + 44
  g.fillStyle = OUT; g.beginPath(); g.arc(cx, cy, 13, 0, Math.PI * 2); g.fill(); g.fillStyle = '#efe6d0'; g.beginPath(); g.arc(cx, cy, 11, 0, Math.PI * 2); g.fill()
  for (let i = 0; i < 12; i++) px(g, cx + Math.cos((i / 12) * Math.PI * 2) * 9, cy + Math.sin((i / 12) * Math.PI * 2) * 9, OUT)
  g.strokeStyle = OUT; g.lineWidth = 1.5; g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx - 5, cy - 4); g.moveTo(cx, cy); g.lineTo(cx + 2, cy + 8); g.stroke(); g.lineWidth = 1
  g.beginPath(); g.moveTo(cx + 6, cy - 9); g.lineTo(cx + 10, cy + 4); g.lineTo(cx + 7, cy + 12); g.stroke()
  for (let row = 0; row < 3; row++) { r(g, cx - 6, y + 70 + row * 22, 12, 14, OUT); r(g, cx - 5, y + 71 + row * 22, 10, 12, row === 1 ? '#d9822f' : '#140e0b') }
}

/* ------------------------------------------------------------ 機甲區 */
function container(g: Ctx, p: Prop) {
  const x = p.x * T, y = p.y * T, w = p.w * T, h = p.h * T
  const c = ['#b8432f', '#2f6fb8', '#2f9e6a'][p.v ?? 0]
  box(g, x, y, w, h, c)
  for (let i = x + 4; i < x + w - 3; i += 4) vline(g, i, y + 2, h - 4, 'rgba(0,0,0,.25)')
  r(g, x + 1, y + 1, w - 2, 2, 'rgba(255,255,255,.25)'); box(g, x + w - 20, y + 8, 16, 11, '#f4f1e8'); text3(g, ['PTT', 'H07', 'VX7'][p.v ?? 0], x + w - 18, y + 11, OUT)
}
function crane(g: Ctx, p: Prop) {
  const x = p.x * T, y = p.y * T, h = p.h * T
  r(g, x + 10, y, 6, h, OUT); r(g, x + 11, y, 4, h, '#e0a420')
  for (let i = 0; i < h; i += 8) { g.strokeStyle = OUT; g.beginPath(); g.moveTo(x + 11, y + i); g.lineTo(x + 15, y + i + 8); g.stroke() }
  r(g, x - 50, y - 2, 70, 6, OUT); r(g, x - 49, y - 1, 68, 4, '#e0a420'); box(g, x + 4, y + 4, 18, 12, '#3a4252', '#56607a'); r(g, x + 7, y + 6, 12, 6, 'rgba(160,220,255,.5)')
  box(g, x + 2, y + h - 10, 24, 10, '#2a303c')
}
function tank(g: Ctx, p: Prop) {
  const x = p.x * T, y = p.y * T, w = p.w * T, h = p.h * T
  g.fillStyle = OUT; g.beginPath(); g.ellipse(x + w / 2, y + h / 2, w / 2, h / 2.2, 0, 0, Math.PI * 2); g.fill()
  g.fillStyle = p.v ? '#9aa6b8' : '#c7ccd6'; g.beginPath(); g.ellipse(x + w / 2, y + h / 2, w / 2 - 2, h / 2.2 - 2, 0, 0, Math.PI * 2); g.fill()
  g.fillStyle = '#e8ebf0'; g.beginPath(); g.ellipse(x + w / 2 - 6, y + h / 2 - 6, 10, 7, 0, 0, Math.PI * 2); g.fill()
  r(g, x + 6, y + h / 2 - 2, w - 12, 4, '#c9a227'); text3(g, p.v ? 'H2O' : 'FUEL', x + 12, y + h / 2 + 6, OUT)
}

/* ------------------------------------------------------------ 太空區 */
function rocket(g: Ctx, p: Prop) {
  const x = p.x * T, y = p.y * T, w = p.w * T, h = p.h * T
  for (const fx of [4, w - 8]) { r(g, x + fx, y + 10, 4, h - 10, OUT); for (let i = 14; i < h; i += 10) { g.strokeStyle = '#8a92b0'; g.beginPath(); g.moveTo(x + fx, y + i); g.lineTo(x + fx + 4, y + i + 6); g.stroke() } }
  box(g, x, y + h - 10, w, 10, '#3a4066', '#565e8a')
  const cx = x + w / 2
  g.fillStyle = OUT; g.beginPath(); g.moveTo(cx, y - 8); g.lineTo(cx + 13, y + 22); g.lineTo(cx + 13, y + h - 26); g.lineTo(cx - 13, y + h - 26); g.lineTo(cx - 13, y + 22); g.closePath(); g.fill()
  g.fillStyle = '#e8ebf2'; g.beginPath(); g.moveTo(cx, y - 5); g.lineTo(cx + 11, y + 22); g.lineTo(cx + 11, y + h - 27); g.lineTo(cx - 11, y + h - 27); g.lineTo(cx - 11, y + 22); g.closePath(); g.fill()
  r(g, cx - 11, y + 30, 22, 6, '#ef4444'); r(g, cx - 11, y + 90, 22, 6, '#ef4444'); r(g, cx + 4, y + 22, 7, h - 50, '#c4c9d6')
  g.fillStyle = OUT; g.beginPath(); g.arc(cx, y + 54, 7, 0, Math.PI * 2); g.fill(); g.fillStyle = '#4ff0e0'; g.beginPath(); g.arc(cx, y + 54, 5, 0, Math.PI * 2); g.fill(); px(g, cx - 2, y + 52, '#fff')
  for (const d of [-1, 1]) { g.fillStyle = OUT; g.beginPath(); g.moveTo(cx + d * 11, y + h - 50); g.lineTo(cx + d * 22, y + h - 24); g.lineTo(cx + d * 11, y + h - 28); g.fill(); g.fillStyle = '#ef4444'; g.beginPath(); g.moveTo(cx + d * 11, y + h - 46); g.lineTo(cx + d * 19, y + h - 26); g.lineTo(cx + d * 11, y + h - 29); g.fill() }
  text3(g, 'PTT', cx - 6, y + 70, '#1a1d3a')
}
function dish(g: Ctx, p: Prop) {
  const x = p.x * T, y = p.y * T, w = p.w * T, h = p.h * T
  box(g, x + w / 2 - 6, y + h - 14, 12, 14, '#3a4066'); r(g, x + w / 2 - 1, y + h / 2, 3, h / 2 - 12, OUT)
  g.save(); g.translate(x + w / 2, y + h / 2); g.rotate(-0.5)
  g.fillStyle = OUT; g.beginPath(); g.ellipse(0, 0, w / 2 - 2, h / 4, 0, 0, Math.PI); g.fill(); g.fillStyle = '#d7dcef'; g.beginPath(); g.ellipse(0, -1, w / 2 - 4, h / 4 - 2, 0, 0, Math.PI); g.fill()
  r(g, -1, -14, 2, 14, OUT); px(g, 0, -15, '#ff4766'); g.restore()
}
function kiosk(g: Ctx, p: Prop) {
  const x = p.x * T, y = p.y * T, w = p.w * T, h = p.h * T
  g.fillStyle = OUT; g.beginPath(); g.ellipse(x + w / 2, y + 20, w / 2, 20, 0, Math.PI, 0); g.fill(); g.fillStyle = '#7c3aed'; g.beginPath(); g.ellipse(x + w / 2, y + 20, w / 2 - 2, 18, 0, Math.PI, 0); g.fill()
  for (let i = 0; i < 9; i++) px(g, x + 8 + i * 8, y + 10 + (i % 3) * 3, '#ffd23f')
  box(g, x, y + 20, w, h - 20, '#1f2550', '#2b3466'); box(g, x + 8, y + 28, w - 16, 12, '#0b0a20'); text3(g, 'PLANET', x + w / 2 - 11, y + 31, '#ff4fa3')
  r(g, x + 10, y + 46, w - 20, 14, '#0b0f2a')
}
function globe(g: Ctx, p: Prop) {
  const x = p.x * T, y = p.y * T, w = p.w * T
  box(g, x + w / 2 - 8, y + 34, 16, 12, '#3a4066'); const cx = x + w / 2, cy = y + 20
  g.fillStyle = OUT; g.beginPath(); g.arc(cx, cy, 16, 0, Math.PI * 2); g.fill(); g.fillStyle = '#ff6f91'; g.beginPath(); g.arc(cx, cy, 14, 0, Math.PI * 2); g.fill()
  g.fillStyle = '#ffd08a'; g.beginPath(); g.arc(cx - 3, cy - 3, 8, 0, Math.PI * 2); g.fill()
  g.strokeStyle = OUT; g.lineWidth = 3; g.beginPath(); g.ellipse(cx, cy, 24, 6, -0.3, 0, Math.PI * 2); g.stroke(); g.strokeStyle = '#ffd56b'; g.lineWidth = 1.5; g.stroke(); g.lineWidth = 1
}

/* ------------------------------------------------------------ 扭蛋區 */
function gachapon(g: Ctx, p: Prop) {
  const x = p.x * T, y = p.y * T
  const c = ['#ff5fae', '#3fb6e8', '#ffc93c', '#7bd389'][p.v ?? 0]
  box(g, x + 1, y + 14, 14, 18, c); r(g, x + 4, y + 22, 8, 5, OUT); r(g, x + 5, y + 23, 6, 3, '#3a1028')
  g.fillStyle = OUT; g.beginPath(); g.arc(x + 8, y + 8, 8, 0, Math.PI * 2); g.fill(); g.fillStyle = 'rgba(220,245,255,.9)'; g.beginPath(); g.arc(x + 8, y + 8, 7, 0, Math.PI * 2); g.fill()
  for (const [bx, by, cc] of [[5, 10, '#ff8fc8'], [10, 11, '#ffd56b'], [8, 6, '#7fd8ff']] as const) { g.fillStyle = cc; g.beginPath(); g.arc(x + bx, y + by, 2.5, 0, Math.PI * 2); g.fill() }
  px(g, x + 5, y + 4, '#fff'); r(g, x + 10, y + 17, 3, 3, '#fff')
}
function arcade(g: Ctx, p: Prop) {
  const x = p.x * T, y = p.y * T, w = p.w * T, h = p.h * T
  box(g, x, y + 14, w, h - 14, '#2a1440', '#3d1f5c'); box(g, x - 2, y, w + 4, 18, '#16081f'); text3(g, 'ARCADE', x + w / 2 - 12, y + 7, '#ff4fa3')
  for (let c = 0; c < 3; c++) { const ax = x + 8 + c * 24; box(g, ax, y + 30, 18, 30, '#7c3aed'); r(g, ax + 3, y + 34, 12, 10, '#0b0a20'); r(g, ax + 4, y + 35, 10, 8, ['#4ff0e0', '#ffd23f', '#ff4fa3'][c]); r(g, ax + 5, y + 48, 3, 3, '#ff4766'); r(g, ax + 10, y + 48, 3, 3, '#4ff0e0') }
  for (let c = 0; c < 4; c++) for (let rr = 0; rr < 2; rr++) box(g, x + 6 + c * 18, y + 70 + rr * 14, 12, 10, (c + rr) % 2 ? '#ffd23f' : '#4ff0e0')
  r(g, x + w / 2 - 12, y + h - 22, 24, 22, OUT); r(g, x + w / 2 - 10, y + h - 20, 20, 20, '#140a20')
}
function candy(g: Ctx, p: Prop) {
  const x = p.x * T, y = p.y * T, w = p.w * T, h = p.h * T
  box(g, x, y + 14, w, h - 14, '#fff2f8', '#ffffff', '#f3c4dc')
  for (let i = 0; i < w; i += 10) { r(g, x + i, y + 4, 5, 12, '#ff5fae'); r(g, x + i + 5, y + 4, 5, 12, '#fff2f8') }
  r(g, x, y + 3, w, 2, OUT); r(g, x, y + 15, w, 1, OUT)
  for (let i = 0; i < 5; i++) { const cx = x + 10 + i * 14, cy = y + 28; vline(g, cx, cy, 12, '#d8c6a0'); g.fillStyle = OUT; g.beginPath(); g.arc(cx, cy, 6, 0, Math.PI * 2); g.fill(); g.fillStyle = ['#ff8fc8', '#7fd8ff', '#ffd56b', '#9be7a8', '#c3a6ff'][i]; g.beginPath(); g.arc(cx, cy, 5, 0, Math.PI * 2); g.fill(); g.strokeStyle = '#fff'; g.beginPath(); g.arc(cx, cy, 2.5, 0, Math.PI * 1.5); g.stroke() }
}
function cotton(g: Ctx, p: Prop) {
  const x = p.x * T, y = p.y * T, w = p.w * T
  r(g, x + w / 2 - 2, y + 14, 4, 18, OUT); r(g, x + w / 2 - 1, y + 14, 2, 18, '#c99a6a')
  for (const [cx, cy, rr] of [[w / 2, 6, 12], [w / 2 - 9, 10, 8], [w / 2 + 9, 10, 8]]) { g.fillStyle = OUT; g.beginPath(); g.arc(x + cx, y + cy, rr + 1, 0, Math.PI * 2); g.fill() }
  for (const [cx, cy, rr, c] of [[w / 2, 6, 12, p.v ? '#c3a6ff' : '#ff9fd0'], [w / 2 - 9, 10, 8, p.v ? '#d9c8ff' : '#ffc2e2'], [w / 2 + 9, 10, 8, p.v ? '#d9c8ff' : '#ffc2e2']] as const) { g.fillStyle = c; g.beginPath(); g.arc(x + cx, y + cy, rr, 0, Math.PI * 2); g.fill() }
}
function block(g: Ctx, p: Prop) {
  const x = p.x * T, y = p.y * T, w = p.w * T, h = p.h * T
  const c = ['#3a2f6b', '#2e3a6b', '#4a2a5e', '#2a4a5e'][p.v ?? 0]
  box(g, x, y, w, h, c, '#4c4088')
  acUnit(g, x + 6, y + 6); vent(g, x + 24, y + 8); if (w > 100) waterTank(g, x + w - 70, y + 6)
  pipe(g, x + 4, y + 28, w - 8)
  box(g, x + w - 40, y + 6, 32, 14, '#0b0716'); text3(g, ['OPEN', '24H', 'TOYS', 'BAR'][p.v ?? 0], x + w - 36, y + 10, ['#4ff0e0', '#ffd23f', '#ff4fa3', '#7cf29c'][p.v ?? 0])
  // 突出屋簷的直立霓虹招牌、晾衣繩、天窗
  const nc = ['#ff4fa3', '#4ff0e0', '#ffd23f', '#c084fc'][p.v ?? 0], word = ['TOY', 'PXL', 'KIT', 'TOY'][p.v ?? 0]
  box(g, x + 44, y - 18, 11, 26, '#0b0716'); r(g, x + 45, y - 17, 9, 1, nc); r(g, x + 45, y + 6, 9, 1, nc)
  ;[...word].forEach((ch, i) => text3(g, ch, x + 48, y - 14 + i * 6, nc))
  g.strokeStyle = '#8a8fb0'; g.beginPath(); g.moveTo(x + 4, y + 36); g.lineTo(x + 40, y + 38); g.stroke()
  ;['#ff8fc8', '#f4f1e8', '#7fd8ff', '#ffd56b'].forEach((c, i) => r(g, x + 8 + i * 8, y + 37, 5, 6, c))
  box(g, x + w - 30, y + 30, 18, 12, '#1a1d3a'); r(g, x + w - 28, y + 32, 6, 8, '#2b3466'); r(g, x + w - 20, y + 32, 6, 8, '#2b3466')
}


/* ------------------------------------------------------------ 新增的大型物件 */
/** 燒焦的路面電車（1940 年代、側面 3/4 視角） */
function tram(g: Ctx, p: Prop) {
  const x = p.x * T + 4, y = p.y * T + 2, w = p.w * T - 8
  r(g, x + 4, y + 28, w, 4, 'rgba(0,0,0,.4)')
  hline(g, x - 4, y + 29, w + 8, '#6a625a'); hline(g, x - 4, y + 31, w + 8, '#6a625a')
  box(g, x, y + 4, w, 24, '#6e5a3e', '#8a7350', '#4a3a28')
  r(g, x - 1, y + 1, w + 2, 5, OUT); r(g, x, y + 2, w, 3, '#4a4038')
  for (let i = 0; i < 7; i++) { const wx = x + 6 + i * 12; r(g, wx, y + 9, 9, 8, OUT); r(g, wx + 1, y + 10, 7, 6, i === 2 || i === 5 ? '#d9822f' : '#120c0a'); if (i % 3 === 1) { g.strokeStyle = '#9a8a78'; g.beginPath(); g.moveTo(wx + 1, y + 10); g.lineTo(wx + 7, y + 15); g.stroke() } }
  hline(g, x + 1, y + 20, w - 2, '#a8361f'); text3(g, '3', x + w - 10, y + 22, '#f1e6c8')
  g.fillStyle = '#120c0a'; g.beginPath(); g.moveTo(x + w * 0.55, y + 4); g.lineTo(x + w * 0.62, y + 12); g.lineTo(x + w * 0.72, y + 6); g.lineTo(x + w * 0.7, y + 4); g.fill()
  vline(g, x + 20, y - 8, 10, OUT); hline(g, x + 12, y - 8, 18, OUT)
  for (const wx of [10, w - 14]) { g.fillStyle = OUT; g.beginPath(); g.arc(x + wx, y + 28, 4, 0, Math.PI * 2); g.fill() }
}
/** 貼滿號外的布告圍籬 */
function poster(g: Ctx, p: Prop) {
  const x = p.x * T, y = p.y * T, w = p.w * T
  for (let i = 0; i <= p.w; i++) vline(g, x + i * T - (i === p.w ? 2 : 0), y + 2, 28, OUT)
  box(g, x, y + 4, w, 20, '#5a4330', '#6e5440', '#3e2e20')
  const papers = [[4, 6, 14, 15, '#e8dcc0'], [20, 5, 12, 12, '#d8c6a0'], [33, 7, 16, 14, '#efe6d0'], [51, 5, 10, 16, '#e0c890'], [63, 6, 14, 13, '#e8dcc0']] as const
  papers.forEach(([px0, py0, pw, ph, c], i) => {
    r(g, x + px0, y + py0, pw, ph, c); hline(g, x + px0 + 2, y + py0 + 2, pw - 4, '#2a1a10')
    for (let k = 0; k < 3; k++) hline(g, x + px0 + 2, y + py0 + 5 + k * 3, pw - 4 - (k % 2) * 3, '#8a7a5a')
    if (i === 2) { r(g, x + px0 + 3, y + py0 + 4, 6, 5, '#2a1a10'); g.fillStyle = '#a8361f'; g.fillRect(x + px0 + 10, y + py0 + 4, 3, 3) }
    if (i === 3) { g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(x + px0, y + py0 + ph - 4, pw, 4) }
  })
  g.fillStyle = '#2a1a10'; g.font = '7px "DotGothic16", monospace'; g.textAlign = 'left'; g.textBaseline = 'top'; g.fillText('號外', x + 35, y + 15)
}
/** 機甲的大手掌（維修中，躺在地上） */
function mechhand(g: Ctx, p: Prop) {
  const x = p.x * T, y = p.y * T
  r(g, x + 4, y + 26, 74, 5, 'rgba(0,0,0,.35)')
  box(g, x + 2, y + 10, 26, 18, '#c9ced8', '#eef1f6', '#8a92a6'); r(g, x + 6, y + 14, 18, 3, '#3b4252'); r(g, x + 8, y + 15, 14, 1, '#38f8dc')
  for (let i = 0; i < 4; i++) { const fy = y + 6 + i * 6; box(g, x + 28, fy, 20, 6, '#e9ecef', '#ffffff', '#b9c4d0'); box(g, x + 47, fy, 14, 6, '#c9ced8'); box(g, x + 60, fy + 1, 9, 5, '#9aa3b4'); px(g, x + 47, fy + 2, '#f97316') }
  box(g, x + 22, y + 26, 18, 6, '#c9ced8'); text3(g, 'VX-07', x + 4, y + 20, '#0b0716')
  r(g, x + 70, y + 4, 10, 26, OUT); r(g, x + 71, y + 5, 8, 24, '#facc15'); for (let i = 0; i < 24; i += 6) r(g, x + 71, y + 5 + i, 8, 3, '#111')
}
/** 太空人雕像 */
function astro(g: Ctx, p: Prop) {
  const x = p.x * T, y = p.y * T
  box(g, x + 2, y + 20, 28, 12, '#3a4066', '#565e8a', '#262b4a'); hline(g, x + 6, y + 25, 20, '#8a92b0')
  r(g, x + 9, y - 2, 14, 22, OUT); r(g, x + 10, y - 1, 12, 20, '#e8ebf2'); r(g, x + 10, y + 10, 12, 2, '#ef4444')
  g.fillStyle = OUT; g.beginPath(); g.arc(x + 16, y - 6, 9, 0, Math.PI * 2); g.fill(); g.fillStyle = '#e8ebf2'; g.beginPath(); g.arc(x + 16, y - 6, 8, 0, Math.PI * 2); g.fill()
  r(g, x + 11, y - 9, 10, 6, '#1a1d3a'); r(g, x + 12, y - 8, 3, 2, '#4ff0e0'); px(g, x + 17, y - 6, '#ffd08a')
  r(g, x + 22, y - 12, 2, 14, OUT); r(g, x + 24, y - 12, 9, 6, OUT); r(g, x + 25, y - 11, 7, 4, '#ff4fa3'); px(g, x + 27, y - 10, '#ffd23f')
  r(g, x + 5, y + 4, 5, 10, OUT); r(g, x + 6, y + 5, 3, 8, '#c9ced8')
}
/** 迷你旋轉木馬 */
function carousel(g: Ctx, p: Prop) {
  const x = p.x * T, y = p.y * T, w = p.w * T, cx = x + w / 2
  g.fillStyle = OUT; g.beginPath(); g.ellipse(cx, y + 40, w / 2, 8, 0, 0, Math.PI * 2); g.fill(); g.fillStyle = '#ffd56b'; g.beginPath(); g.ellipse(cx, y + 39, w / 2 - 2, 6, 0, 0, Math.PI * 2); g.fill()
  for (let i = 0; i < 5; i++) { const px0 = x + 6 + i * 12; vline(g, px0 + 2, y + 10, 26, '#f4f1e8'); box(g, px0 - 2, y + 22 + (i % 2) * 4, 10, 8, ['#ff8fc8', '#7fd8ff', '#ffd56b', '#9be7a8', '#c3a6ff'][i]); px(g, px0 + 6, y + 23 + (i % 2) * 4, OUT) }
  r(g, cx - 2, y + 2, 4, 36, OUT); r(g, cx - 1, y + 2, 2, 36, '#ff5fae')
  g.fillStyle = OUT; g.beginPath(); g.moveTo(cx, y - 14); g.lineTo(x - 2, y + 10); g.lineTo(x + w + 2, y + 10); g.closePath(); g.fill()
  for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? '#fff2f8' : '#ff5fae'; g.beginPath(); g.moveTo(cx, y - 11); g.lineTo(x + i * (w / 8), y + 8); g.lineTo(x + (i + 1) * (w / 8), y + 8); g.closePath(); g.fill() }
  for (let i = 0; i < 8; i++) { g.fillStyle = OUT; g.beginPath(); g.arc(x + 4 + i * (w / 8), y + 10, 4, 0, Math.PI); g.fill(); g.fillStyle = i % 2 ? '#ff5fae' : '#fff2f8'; g.beginPath(); g.arc(x + 4 + i * (w / 8), y + 10, 3, 0, Math.PI); g.fill() }
  px(g, cx, y - 16, '#ffd23f'); px(g, cx, y - 17, '#ffd23f')
}

/* ------------------------------------------------------------ 合成靜態圖層 */
const BIG: Partial<Record<Prop['kind'], (g: Ctx, p: Prop) => void>> = { ruin, woodhouse, clocktower, container, crane, tank, rocket, dish, kiosk, globe, gachapon, arcade, candy, cotton, block, tram, poster, mechhand, astro, carousel }
const HALLS = { kaiju: kaijuHall, mecha: mechaHall, space: spaceHall, gacha: gachaHall }

export function renderStatic(mode: Mode = 'night') {
  const cv = document.createElement('canvas')
  cv.width = W * T; cv.height = H * T
  const g = cv.getContext('2d')!
  g.imageSmoothingEnabled = false
  ground(g, mode)
  // 由上往下畫：越靠下面的物件越晚畫（3/4 俯視的前後關係）
  const items: { y: number; draw: () => void }[] = []
  for (const b of BUILDINGS) items.push({ y: b.y + b.h, draw: () => HALLS[b.id](g, b) })
  // 館員會動（驚嘆號上下跳），不畫在靜態圖層，由 drawGuides 每格畫
  // 紅綠燈也不畫在靜態圖層：要跟車子排前後（下排的燈桿在車子前面），由 drawSignals 每格畫
  for (const p of PROPS) if (p.kind !== 'guide' && p.kind !== 'signal') items.push({ y: p.y + p.h, draw: () => (BIG[p.kind] ? BIG[p.kind]!(g, p) : prop(g, p, mode)) })
  items.sort((a, b) => a.y - b.y).forEach((i) => i.draw())
  r(g, CAT.x * T + 1, CAT.y * T + 14, 14, 2, OUT)
  // 怪獸區整區改成舊照片的褐色調
  g.save(); g.beginPath(); g.rect(0, 0, 28 * T, 18 * T); g.clip()
  g.globalCompositeOperation = 'saturation'; g.globalAlpha = 0.85; g.fillStyle = 'rgb(128,128,128)'; g.fillRect(0, 0, 28 * T, 18 * T)
  g.globalAlpha = 1; g.globalCompositeOperation = 'multiply'; g.fillStyle = mode === 'night' ? 'rgba(214,176,128,.9)' : 'rgba(232,206,160,.85)'; g.fillRect(0, 0, 28 * T, 18 * T)
  g.restore()
  const rand = rng(5)
  for (let i = 0; i < 140; i++) { const onX = rand() < 0.5; const x = onX ? rand() * 28 * T : 28 * T - 2 - rand() * 6, y = onX ? 18 * T - 2 - rand() * 6 : rand() * 18 * T; r(g, x, y, 2 + rand() * 2, 2, rand() < 0.5 ? '#5b4a3b' : '#3a2f26') }
  return cv
}

/* ------------------------------------------------------------ 會動的東西 */
export interface FireSpot { x: number; y: number; s: number }
export const FIRES: FireSpot[] = [
  { x: 7 * T + 140, y: 4 * T + 80, s: 1.4 }, { x: 2 * T + 20, y: 2 * T + 48, s: 1 }, { x: 4 * T + 6, y: 2 * T + 70, s: 0.8 },
  { x: 23 * T + 30, y: 11 * T + 46, s: 1.2 }, { x: 22 * T + 12, y: 11 * T + 20, s: 0.9 },
  { x: 12 * T + 8, y: 19 * T + 10, s: 1.1 }, { x: 15 * T, y: 21 * T + 12, s: 0.9 }, { x: 4 * T, y: 17 * T + 6, s: 0.8 }, { x: 24 * T, y: 1 * T + 80, s: 0.7 },
]

function flame(g: Ctx, x: number, y: number, s: number, t: number, i: number) {
  const f = Math.floor(t / 110 + i) % 3
  const hgt = (10 + f * 2 + (i % 2) * 2) * s, wd = 8 * s
  const layer = (wm: number, hm: number, c: string) => {
    g.fillStyle = c; g.beginPath(); g.moveTo(Math.round(x - wd * wm), y)
    g.lineTo(x - wd * wm * 0.6, y - hgt * hm * 0.5); g.lineTo(x - wd * wm * 0.2 + (f - 1) * s, y - hgt * hm); g.lineTo(x + wd * wm * 0.3, y - hgt * hm * 0.6); g.lineTo(x + wd * wm * 0.5 - (f - 1) * s, y - hgt * hm * 0.85); g.lineTo(Math.round(x + wd * wm), y); g.closePath(); g.fill()
  }
  layer(1, 1, '#d1351f'); layer(0.7, 0.75, '#ff8a1f'); layer(0.4, 0.45, '#ffe05a')
}
/** 濃煙柱：一團一團像素圓往上飄、被風往右吹；夜裡下緣被火光照成橘色 */
function smoke(g: Ctx, x: number, y: number, s: number, t: number, i: number, night: boolean) {
  const n = s >= 1 ? 9 : 6
  for (let k = 0; k < n; k++) {
    const p = (t / (3600 + i * 300) + k / n + i * 0.13) % 1
    const rad = Math.round((3 + p * 13) * s)
    const cx = x + Math.sin(p * 4 + i + k) * 4 * s + p * p * 40 * s, cy = y - 8 * s - p * 92 * s
    const a = 0.85 * (1 - p) * Math.min(1, p * 6)
    g.globalAlpha = a
    g.fillStyle = night ? '#3b322d' : '#231d1a'; pcircle(g, cx, cy, rad)
    g.fillStyle = night ? '#5a4d45' : '#3d3430'; pcircle(g, cx - rad * 0.3, cy - rad * 0.35, Math.max(2, rad * 0.55))
    if (night && p < 0.35) { g.fillStyle = '#8a3a1a'; g.fillRect(Math.round(cx - rad * 0.6), Math.round(cy + rad * 0.5), Math.round(rad * 1.2), 2) }
  }
  g.globalAlpha = 1
}

/** 8-bit 怪獸（位置固定，給夜間光池用） */
/** 站在玩具舖（wood2）後面、跟怪獸館一樣高；腳底對齊怪獸館的地面（第 14 格） */
export const KAIJU_POS = { x: 17.5 * T, y: 14 * T - 39 * KS }

/** 怪獸破壞中：噴火時怪獸館右側屋頂的磚瓦往下掉、冒出火花；平常也有零星碎石從鐘樓掉下來 */
function kaijuDamage(g: Ctx, t: number) {
  const { breath } = kaijuState(t)
  const hall = BUILDINGS[0], rx = (hall.x + hall.w) * T, ry = hall.y * T
  if (breath >= 0.15) {
    for (let i = 0; i < 10; i++) {
      const q = ((t / 900) + i * 0.1) % 1
      const x = rx - 20 - (i * 23) % 120 + Math.sin(i) * 6, y = ry + 6 + q * q * 140
      r(g, Math.round(x), Math.round(y), 4, 3, OUT); r(g, Math.round(x) + 1, Math.round(y) + 1, 2, 1, i % 2 ? '#7a6550' : '#a0522d')
    }
    for (let i = 0; i < 8; i++) { const q = ((t / 400) + i * 0.125) % 1; px(g, rx - 40 - (i * 17) % 90, ry + 20 - q * 30, i % 2 ? '#ffd23f' : '#ff6a2b') }
  }
  const tower = byId('clock')
  for (let i = 0; i < 3; i++) {
    const q = ((t / 1700) + i / 3) % 1
    r(g, Math.round(tower.x * T + tower.w * T - 6 + i * 3), Math.round(tower.y * T + 40 + q * q * 100), 3, 3, '#5b4a3b')
  }
}

/**
 * 紅綠燈（燈桿＋燈箱＋燈號）。每支燈管「停在它旁邊的那個方向」（靠右行駛，停止線右手邊的那支）：
 * 左下 sig4（往東的車）、右上 sig3（往西的車）管東西向；左上 sig1（往南的車）、右下 sig2（往北的車）管南北向。
 * 前後關係（3/4 俯視）：上排兩支在大道後面 → 先畫、車子蓋過去；下排兩支在大道前面 → 車子畫完再畫，
 * 而且燈桿往下挪 8px，燈箱落在人行道邊緣，不會懸在車道上。
 */
export function drawSignals(ctx: Ctx, t: number, front: boolean) {
  for (const id of front ? ['sig2', 'sig4'] : ['sig1', 'sig3']) {
    const p = byId(id); const x = p.x * T, y = p.y * T + (front ? 8 : 0)
    r(ctx, x + 6, y + 15, 4, 2, 'rgba(0,0,0,.35)')
    r(ctx, x + 7, y - 14, 2, 30, OUT); box(ctx, x + 3, y - 22, 10, 10, '#1c1a26')
    const st = signal(t, id === 'sig3' || id === 'sig4'), on = st === 'r' ? 0 : st === 'y' ? 1 : 2
    ;['#ff4766', '#ffd23f', '#7cf29c'].forEach((c, k) => r(ctx, x + 5, y - 20 + k * 3, 6, 2, on === k ? c : '#2a2838'))
  }
}

export function renderLights(ctx: Ctx, t: number, night = true) {
  const blink = (period: number, phase = 0) => Math.floor((t + phase) / period) % 2 === 0
  FIRES.forEach((f, i) => smoke(ctx, f.x, f.y, f.s, t, i, night))
  FIRES.forEach((f, i) => flame(ctx, f.x, f.y, f.s, t, i))
  const rand = rng(Math.floor(t / 90))
  for (let i = 0; i < 18; i++) { const fx = rand() * 28 * T, fy = ((rand() * 18 * T) - (t / 30) % (18 * T) + 18 * T) % (18 * T); px(ctx, fx, fy, rand() < 0.5 ? '#ffb347' : '#ff6a2b') }
  drawPixelKaiju(ctx, KAIJU_POS.x, KAIJU_POS.y, t)
  // 玩具舖、招牌在怪獸前面（比較靠近鏡頭），蓋回去，怪獸的腳就像踩在玩具舖後面
  for (const id of ['wood2', 'sign', 'kpole2']) { const p = byId(id); if (BIG[p.kind]) BIG[p.kind]!(ctx, p); else prop(ctx, p, night ? 'night' : 'day') }
  kaijuDamage(ctx, t)
  const sign = byId('sign'), on = Math.floor(t / 180) % 14 > 2
  text3(ctx, 'OPEN', sign.x * T + 9, sign.y * T + 2, on ? '#ff4fa3' : '#5a1f45')
  text3(ctx, 'TOYS', sign.x * T + 25, sign.y * T + 8, on ? '#4ff0e0' : '#1f4f4a')
  const v = byId('vending'); if (blink(700)) r(ctx, v.x * T + v.w * T - 7, v.y * T - 2, 2, 1, '#7cf29c')
  const m = BUILDINGS[1]
  if (blink(500)) { r(ctx, m.x * T + 4, m.y * T + 50, 4, 4, '#ff4766'); r(ctx, m.x * T + m.w * T - 8, m.y * T + 50, 4, 4, '#ff4766') }
  const crane = byId('crane'), hook = Math.round((Math.sin(t / 2200) + 1) * 22)
  vline(ctx, crane.x * T - 36 + hook, crane.y * T + 4, 30, '#9ca3af'); r(ctx, crane.x * T - 40 + hook, crane.y * T + 34, 9, 6, OUT); r(ctx, crane.x * T - 39 + hook, crane.y * T + 35, 7, 4, '#e0a420')
  const sp = BUILDINGS[2]; if (blink(900, 200)) r(ctx, sp.x * T + sp.w * T / 2 - 1, sp.y * T + 2, 2, 2, '#ff4766')
  const g2 = BUILDINGS[3]
  for (let i = 0; i < g2.w * T; i += 8) if (Math.floor(t / 150 + i / 8) % 4 === 0) r(ctx, g2.x * T + i + 2, g2.y * T + 58, 3, 3, '#fff7a8')
  const ar = byId('arcade'); for (let i = 0; i < 13; i++) if (Math.floor(t / 120) % 13 === i) r(ctx, ar.x * T + i * 6, ar.y * T + 1, 4, 2, '#ffd23f')
  const cr = byId('carousel'); for (let i = 0; i < 8; i++) if ((Math.floor(t / 200) + i) % 3 === 0) r(ctx, cr.x * T + 3 + i * 8, cr.y * T + 13, 2, 2, '#fff7a8')
  const mast = byId('mast'); if (blink(800)) r(ctx, mast.x * T + 6, mast.y * T - 42, 4, 3, '#ff4766')
  const rk = byId('rocket')
  for (let k = 0; k < 4; k++) { const p = (t / 2000 + k / 4) % 1; const sz = 4 + p * 8; ctx.fillStyle = `rgba(230,235,250,${0.5 * (1 - p)})`; ctx.fillRect(rk.x * T + 28 + (k % 2 ? 1 : -1) * p * 30, rk.y * T + rk.h * T - 12 - p * 10, sz, sz) }
  for (const [mx, my] of [[23 * T, 21 * T + 8], [40 * T, 22 * T + 8], [32 * T + 8, 34 * T]]) for (let k = 0; k < 3; k++) { const p = (t / 2600 + k / 3) % 1; ctx.fillStyle = `rgba(200,200,220,${0.35 * (1 - p)})`; ctx.fillRect(mx - 2 + Math.sin(p * 6) * 3, my - p * 22, 3 + p * 5, 3 + p * 5) }
  if (night) for (const p of PROPS) if (p.kind === 'lamp') { if (p.id === 'lampne1' && Math.floor(t / 130) % 17 === 0) continue; r(ctx, p.x * T + 4, p.y * T - 21, 8, 3, '#fff3c4') }
}

/** 夜間：整張地圖蓋藍紫色暗幕，再用光池把每個光源周圍照亮 */
let GLOW: [number, number, number, number, string][] | null = null
export function renderNight(ctx: Ctx, t: number, mapW: number, mapH: number) {
  ctx.save()
  ctx.globalCompositeOperation = 'multiply'
  ctx.fillStyle = '#5c5aa6'; ctx.fillRect(0, 0, mapW, mapH)
  ctx.globalCompositeOperation = 'lighter'
  const pool = (x: number, y: number, rx: number, ry: number, rgb: string, a: number) => {
    const gr = ctx.createRadialGradient(x, y, 0, x, y, rx)
    gr.addColorStop(0, `rgba(${rgb},${a})`); gr.addColorStop(1, `rgba(${rgb},0)`)
    ctx.save(); ctx.translate(x, y); ctx.scale(1, ry / rx); ctx.translate(-x, -y); ctx.fillStyle = gr
    ctx.beginPath(); ctx.arc(x, y, rx, 0, Math.PI * 2); ctx.fill(); ctx.restore()
  }
  if (!GLOW) {
    GLOW = []
    for (const p of PROPS) if (p.kind === 'lamp') GLOW.push([p.x * T + 8, p.y * T + 6, 42, 24, '255,200,120'])
    GLOW.push([byId('vending').x * T + 16, byId('vending').y * T + 6, 34, 26, '79,240,224'], [byId('sign').x * T + 24, byId('sign').y * T + 6, 40, 22, '255,79,163'])
    for (const b of BUILDINGS) GLOW.push([b.door.x * T + 8, b.door.y * T, 40, 20, { kaiju: '255,140,70', mecha: '250,204,21', space: '79,240,224', gacha: '255,143,200' }[b.id]])
    GLOW.push([byId('arcade').x * T + 40, byId('arcade').y * T + 20, 60, 40, '168,85,247'], [byId('busstop').x * T + 30, byId('busstop').y * T + 8, 40, 18, '79,240,224'])
    for (const id of ['flood1', 'flood2']) GLOW.push([byId(id).x * T + 8, byId(id).y * T - 10, 54, 40, '255,246,208'])
    GLOW.push([byId('icecart').x * T + 14, byId('icecart').y * T + 4, 34, 20, '255,214,107'], [byId('carousel').x * T + 32, byId('carousel').y * T + 24, 50, 34, '255,143,200'], [byId('mast').x * T + 8, byId('mast').y * T - 40, 14, 14, '255,71,102'])
    for (const p of PROPS) if (p.kind === 'block') GLOW.push([p.x * T + 49, p.y * T - 4, 22, 26, ['255,79,163', '79,240,224', '255,210,63', '192,132,252'][p.v ?? 0]])
  }
  for (const [x, y, rx, ry, c] of GLOW) pool(x, y, rx, ry, c, 0.32)
  FIRES.forEach((f, i) => pool(f.x, f.y - 6, 46 * f.s, 34 * f.s, '255,120,40', 0.3 + Math.sin(t / 90 + i) * 0.06))
  // 怪獸：背鰭蓄力時發光、噴火時照亮整片屋頂與廢墟
  const ks = kaijuState(t)
  if (ks.glow > 0) pool(KAIJU_POS.x + 28 * KS, KAIJU_POS.y + 15 * KS, 30 * KS, 23 * KS, '255,150,60', 0.28 * ks.glow)
  if (ks.breath >= 0) { const b = Math.min(1, ks.breath * 4) * (ks.breath > 0.85 ? 1 - (ks.breath - 0.85) / 0.15 : 1); pool(KAIJU_POS.x - 50 * KS / 2, KAIJU_POS.y + 16 * KS, 60 * KS, 36 * KS, '255,140,50', 0.5 * b) }
  // 防空探照燈：兩道光柱在夜空來回掃
  for (const [id, ph] of [['sl1', 0], ['sl2', 2.1]] as const) {
    const b = byId(id), bx = b.x * T + 8, by = b.y * T + 3
    const a = -Math.PI / 2 + Math.sin(t / 2600 + ph) * 0.55, L = 300
    const ex = bx + Math.cos(a) * L, ey = by + Math.sin(a) * L, nx = -Math.sin(a), ny = Math.cos(a)
    const gr = ctx.createLinearGradient(bx, by, ex, ey)
    gr.addColorStop(0, 'rgba(255,246,208,.34)'); gr.addColorStop(0.6, 'rgba(255,246,208,.1)'); gr.addColorStop(1, 'rgba(255,246,208,0)')
    ctx.fillStyle = gr; ctx.beginPath(); ctx.moveTo(bx + nx * 3, by + ny * 3); ctx.lineTo(ex + nx * 30, ey + ny * 30); ctx.lineTo(ex - nx * 30, ey - ny * 30); ctx.lineTo(bx - nx * 3, by - ny * 3); ctx.fill()
    pool(bx, by, 16, 12, '255,246,208', 0.5)
  }
  ctx.restore()
}
