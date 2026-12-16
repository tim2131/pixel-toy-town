// 首頁地圖的像素美術：夜晚霓虹街道、四棟主題館、街道物件（全部用程式繪製，原創造型）
import { BUILDINGS, groundAt, H, PROPS, T, W, type Building, type Prop } from './town'
import { rng } from '../pixel/grid'

type Ctx = CanvasRenderingContext2D
const INK = '#120b24'
const r = (ctx: Ctx, x: number, y: number, w: number, h: number, c: string) => { ctx.fillStyle = c; ctx.fillRect(x, y, w, h) }

/* ------------------------------------------------------------ 地面 */
const GROUND = {
  night: { road: '#271f3f', roadDot: '#2f2650', plazaA: '#3e3266', plazaB: '#43376d', plazaLine: '#4b3f78', curb: '#3a2d5e', curbLine: '#6b5aa6', gnd: '#33285a', gndLine: '#3c3066', gndDot: '#2a2049', mark: '#7a6bb8', arrow: '#4f4385', zebra: '#5a4d93', crack: '#17112a' },
  day: { road: '#5f5b6e', roadDot: '#6a6679', plazaA: '#efdfb4', plazaB: '#f5e7c0', plazaLine: '#fff3d0', curb: '#c8beb0', curbLine: '#ffffff', gnd: '#7cc455', gndLine: '#8bd162', gndDot: '#69ad45', mark: '#f6f2e6', arrow: '#8a8699', zebra: '#eeeae0', crack: '#45424f' },
}
function ground(ctx: Ctx, P: (typeof GROUND)['day']) {
  const rand = rng(42)
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const g = groundAt(x, y), px = x * T, py = y * T
    if (g === 'road') {
      r(ctx, px, py, T, T, P.road)
      for (let i = 0; i < 3; i++) r(ctx, px + Math.floor(rand() * 16), py + Math.floor(rand() * 16), 1, 1, P.roadDot)
    } else if (g === 'plaza') {
      r(ctx, px, py, T, T, (x + y) % 2 ? P.plazaA : P.plazaB); r(ctx, px, py, T, 1, P.plazaLine)
    } else if (g === 'curb') {
      r(ctx, px, py, T, T, P.curb); r(ctx, px, py + (y === 12 ? 13 : 0), T, 3, P.curbLine)
    } else {
      r(ctx, px, py, T, T, P.gnd); r(ctx, px, py, T, 1, P.gndLine); r(ctx, px, py, 1, T, P.gndLine); if (rand() < 0.05) r(ctx, px + 6, py + 7, 3, 2, P.gndDot)
    }
  }
  // 橫向道路：中線虛線與方向箭頭
  for (let x = 1; x < W - 1; x++) if (groundAt(x, 14) === 'road' && x % 3 === 0) r(ctx, x * T + 2, 15 * T - 1, 10, 2, P.mark)
  const arrow = (cx: number, cy: number, dir: 1 | -1) => {
    r(ctx, cx - 6 * dir - (dir < 0 ? 0 : 0), cy - 1, 10, 2, P.arrow)
    for (let i = 0; i < 4; i++) r(ctx, cx + (dir > 0 ? 4 - i : -4 + i) - (dir > 0 ? 0 : 1), cy - i, 1, i * 2 + 2, P.arrow)
  }
  arrow(7 * T, 13.6 * T, 1); arrow(14 * T, 16.3 * T, -1); arrow(35 * T, 13.6 * T, 1); arrow(42 * T, 16.3 * T, -1)
  // 直向道路中線
  for (let y = 1; y < H - 1; y++) if (groundAt(23, y) === 'road' && y % 2 === 0) r(ctx, 24 * T - 1, y * T + 3, 2, 9, P.mark)
  // 斑馬線
  for (let i = 0; i < 6; i++) { r(ctx, 21 * T + i * 16 + 3, 11 * T + 4, 10, 8, P.zebra); r(ctx, 21 * T + i * 16 + 3, 18 * T + 4, 10, 8, P.zebra) }
  for (let i = 0; i < 4; i++) { r(ctx, 19 * T + 4, 13 * T + i * 16 + 3, 8, 10, P.zebra); r(ctx, 27 * T + 4, 13 * T + i * 16 + 3, 8, 10, P.zebra) }
  // 裂縫
  const crack = (x: number, y: number, n: number) => { let cx = x, cy = y; for (let i = 0; i < n; i++) { r(ctx, cx, cy, 1, 1, P.crack); cx += rand() < 0.5 ? 1 : 0; cy += rand() < 0.6 ? 1 : -1 } }
  crack(9 * T, 13 * T + 2, 26); crack(23 * T + 4, 4 * T, 30); crack(36 * T, 15 * T, 20); crack(22 * T, 24 * T, 28)
}

/* ------------------------------------------------------------ 建築共用 */
function facade(ctx: Ctx, b: Building, wall: string, wallDk: string, roof: string, roofH = 3) {
  const x = b.x * T, y = b.y * T, w = b.w * T, h = b.h * T
  r(ctx, x + 4, y + h - 2, w, 6, 'rgba(0,0,0,.35)')
  r(ctx, x, y, w, roofH * T, roof)
  r(ctx, x, y + roofH * T - 3, w, 3, wallDk)
  r(ctx, x, y + roofH * T, w, h - roofH * T, wall)
  r(ctx, x, y + h - 4, w, 4, wallDk)
  r(ctx, x, y, w, 1, INK); r(ctx, x, y + h - 1, w, 1, INK); r(ctx, x, y, 1, h, INK); r(ctx, x + w - 1, y, 1, h, INK)
}
function door(ctx: Ctx, b: Building, frame: string, inside = '#0b0716') {
  const dx = b.door.x * T - 8, dy = (b.y + b.h) * T - 30
  r(ctx, dx - 3, dy - 3, 38, 33, frame)
  r(ctx, dx, dy, 32, 30, inside)
  r(ctx, dx + 15, dy, 2, 30, '#1f1838')
  r(ctx, dx - 3, (b.y + b.h) * T - 2, 38, 2, INK)
}
function windows(ctx: Ctx, x0: number, y0: number, cols: number, rows: number, gx: number, gy: number, lit: string, dark: string, seed: number, skip?: (c: number, rr: number) => boolean) {
  const rand = rng(seed)
  for (let rr = 0; rr < rows; rr++) for (let c = 0; c < cols; c++) {
    if (skip?.(c, rr)) continue
    const on = rand() < 0.55
    r(ctx, x0 + c * gx, y0 + rr * gy, gx - 6, gy - 6, on ? lit : dark)
    if (on) r(ctx, x0 + c * gx, y0 + rr * gy, gx - 6, 2, '#fff2c4')
  }
}

/* ------------------------------------------------------------ 怪獸館：被巨獸撞穿的大樓 */
function kaiju(ctx: Ctx, b: Building) {
  facade(ctx, b, '#5d5a70', '#45425a', '#4a4760', 2)
  const x = b.x * T, y = b.y * T, w = b.w * T
  windows(ctx, x + 10, y + 40, 12, 3, 19, 22, '#ffd36b', '#2a2838', 7, (c, rr) => c >= 7 && rr <= 1)
  // 右上角崩落的大洞（鋸齒邊）
  const hx = x + 128, hy = y + 6
  ctx.fillStyle = '#0d0a18'
  ctx.beginPath(); ctx.moveTo(hx, hy); ctx.lineTo(hx + 100, hy); ctx.lineTo(hx + 104, hy + 34); ctx.lineTo(hx + 92, hy + 48); ctx.lineTo(hx + 70, hy + 62); ctx.lineTo(hx + 52, hy + 54); ctx.lineTo(hx + 30, hy + 64); ctx.lineTo(hx + 12, hy + 46); ctx.lineTo(hx - 4, hy + 30); ctx.closePath(); ctx.fill()
  r(ctx, x + w - 26, y, 26, 18, '#120b24')
  // 從洞裡探出頭的原創甲殼巨獸（大鉗子＋珊瑚背殼）
  const kx = hx + 50, ky = hy + 28
  ctx.fillStyle = '#2f6f73'; ctx.beginPath(); ctx.ellipse(kx, ky, 40, 26, 0, 0, Math.PI * 2); ctx.fill()
  ctx.fillStyle = '#3f8a8e'; ctx.beginPath(); ctx.ellipse(kx - 4, ky - 8, 30, 14, 0, 0, Math.PI * 2); ctx.fill()
  for (const [cx, cy, c] of [[-20, -16, '#e0784a'], [-6, -20, '#f2d6a2'], [10, -18, '#e0784a'], [22, -12, '#f2d6a2'], [2, -10, '#e0784a']] as [number, number, string][]) { ctx.fillStyle = c; ctx.beginPath(); ctx.arc(kx + cx, ky + cy, 4, 0, Math.PI * 2); ctx.fill() }
  // 鉗子伸出牆外
  ctx.fillStyle = '#e0784a'; ctx.beginPath(); ctx.arc(hx - 12, hy + 46, 14, 0, Math.PI * 2); ctx.fill()
  r(ctx, hx - 26, hy + 40, 12, 6, '#0d0a18'); r(ctx, hx - 4, hy + 40, 18, 10, '#e0784a')
  // 礫石
  const rand = rng(9)
  for (let i = 0; i < 14; i++) r(ctx, x + 120 + rand() * 120, y + b.h * T - 10 + rand() * 12, 4 + rand() * 6, 3 + rand() * 4, rand() < 0.5 ? '#6b6880' : '#47445a')
  // 屋頂警示紅燈座
  r(ctx, x + 20, y + 4, 6, 6, '#2a2838'); r(ctx, x + 60, y + 4, 6, 6, '#2a2838')
  door(ctx, b, '#7a1f2b')
}

/* ------------------------------------------------------------ 機甲館：格納庫 */
function mecha(ctx: Ctx, b: Building) {
  facade(ctx, b, '#3b4049', '#2b2f36', '#2e333b', 3)
  const x = b.x * T, y = b.y * T, w = b.w * T, h = b.h * T
  // 屋頂起重機
  r(ctx, x + 18, y + 4, 6, 40, '#d4a017'); r(ctx, x + 18, y + 4, 120, 6, '#d4a017')
  for (let i = 0; i < 20; i++) r(ctx, x + 22 + i * 6, y + 5, 2, 4, '#8a6a0f')
  r(ctx, x + 132, y + 10, 2, 22, '#9ca3af'); r(ctx, x + 128, y + 32, 10, 6, '#6b7280')
  // 大閘門：黃黑斜紋邊框，半開露出機體頭部
  const gx = x + 40, gy = y + 54, gw = w - 80, gh = h - 58
  r(ctx, gx - 6, gy - 6, gw + 12, gh + 6, '#1c1f24')
  for (let i = 0; i < gw + 12; i += 12) { ctx.fillStyle = '#facc15'; ctx.beginPath(); ctx.moveTo(gx - 6 + i, gy - 6); ctx.lineTo(gx + i, gy - 6); ctx.lineTo(gx - 6 + i, gy); ctx.lineTo(gx - 12 + i, gy); ctx.fill() }
  r(ctx, gx, gy, gw, gh, '#101317')
  // 機體頭部（原創先鋒號）
  const mx = gx + gw / 2, my = gy + 22
  r(ctx, mx - 14, my - 8, 28, 24, '#e9ecef'); r(ctx, mx - 10, my, 20, 6, '#38bdf8'); r(ctx, mx - 3, my - 20, 6, 12, '#ef4444')
  r(ctx, mx - 20, my - 4, 6, 14, '#1d4ed8'); r(ctx, mx + 14, my - 4, 6, 14, '#1d4ed8'); r(ctx, mx - 26, my + 16, 52, 30, '#1d4ed8'); r(ctx, mx - 8, my + 20, 16, 10, '#e9ecef')
  // 閘門下半段（拉下來的鐵捲門）
  for (let i = 0; i < 5; i++) r(ctx, gx, gy + gh - 38 + i * 8, gw, 6, i % 2 ? '#4b5563' : '#565f6e')
  // 側邊窗與管線
  windows(ctx, x + 8, y + 60, 1, 4, 26, 22, '#86efac', '#1f2a24', 3)
  windows(ctx, x + w - 30, y + 60, 1, 4, 26, 22, '#86efac', '#1f2a24', 4)
  door(ctx, b, '#a16207')
}

/* ------------------------------------------------------------ 太空館：天文台 */
function space(ctx: Ctx, b: Building) {
  facade(ctx, b, '#1f2a4a', '#172038', '#121a30', 3)
  const x = b.x * T, y = b.y * T, w = b.w * T
  // 圓頂與望遠鏡
  const cx = x + w / 2 - 20, cy = y + 40
  ctx.fillStyle = '#cbd5e1'; ctx.beginPath(); ctx.arc(cx, cy, 40, Math.PI, 0); ctx.fill()
  ctx.fillStyle = '#94a3b8'; ctx.beginPath(); ctx.arc(cx, cy, 40, Math.PI, Math.PI * 1.25); ctx.lineTo(cx, cy); ctx.fill()
  r(ctx, cx - 5, cy - 40, 10, 40, '#0b1020')
  ctx.save(); ctx.translate(cx, cy - 20); ctx.rotate(-0.6); r(ctx, -4, -34, 10, 34, '#e2e8f0'); r(ctx, -6, -38, 14, 8, '#475569'); ctx.restore()
  r(ctx, cx - 44, cy - 2, 88, 6, '#64748b')
  // 碟形天線
  const ax = x + w - 50, ay = y + 30
  r(ctx, ax, ay, 4, 24, '#94a3b8'); ctx.fillStyle = '#e2e8f0'; ctx.beginPath(); ctx.ellipse(ax + 2, ay, 18, 8, -0.4, 0, Math.PI * 2); ctx.fill(); r(ctx, ax + 1, ay - 14, 2, 14, '#94a3b8')
  // 星星裝飾窗
  windows(ctx, x + 12, y + 58, 13, 2, 17, 20, '#67e8f9', '#0f172a', 21, (c) => c >= 5 && c <= 7)
  door(ctx, b, '#0e7490')
}

/* ------------------------------------------------------------ 扭蛋館：巨大扭蛋機造型 */
function gacha(ctx: Ctx, b: Building) {
  const x = b.x * T, y = b.y * T, w = b.w * T, h = b.h * T
  r(ctx, x + 4, y + h - 2, w, 6, 'rgba(0,0,0,.35)')
  // 透明圓頂與裡面的扭蛋
  const cx = x + w / 2, cy = y + 52
  ctx.fillStyle = '#ffd6ec'; ctx.beginPath(); ctx.arc(cx, cy, 58, Math.PI, 0); ctx.fill()
  ctx.fillStyle = '#e8f7ff'; ctx.beginPath(); ctx.arc(cx, cy, 52, Math.PI, 0); ctx.fill()
  const rand = rng(77); const cols = ['#ff6fae', '#ffd23f', '#4ff0e0', '#a78bfa', '#86efac', '#fb923c']
  for (let i = 0; i < 26; i++) {
    const a = Math.PI + rand() * Math.PI, d = rand() * 44
    const px = cx + Math.cos(a) * d, py = cy + Math.sin(a) * d * 0.95
    if (py > cy - 4) continue
    ctx.fillStyle = cols[i % cols.length]; ctx.beginPath(); ctx.arc(px, py, 7, 0, Math.PI * 2); ctx.fill()
    ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(px, py + 1, 7, 0, Math.PI); ctx.fill()
  }
  r(ctx, cx - 30, cy - 50, 10, 4, '#ffffff')
  // 機身
  r(ctx, x + 8, cy, w - 16, h - (cy - y), '#ff5c9d'); r(ctx, x + 8, cy, w - 16, 6, '#ff8fc0')
  for (let i = 0; i < w - 16; i += 16) r(ctx, x + 8 + i, cy + 8, 8, 6, '#ffd23f')
  // 旋鈕與投幣口
  ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(x + 56, cy + 46, 16, 0, Math.PI * 2); ctx.fill(); r(ctx, x + 42, cy + 43, 28, 6, '#ff5c9d')
  r(ctx, x + w - 72, cy + 32, 20, 30, '#c2185b'); r(ctx, x + w - 64, cy + 38, 4, 12, '#1b1726')
  r(ctx, x + 8, y + h - 4, w - 16, 4, '#c2185b')
  ctx.strokeStyle = INK; ctx.lineWidth = 1; ctx.strokeRect(x + 8.5, cy + 0.5, w - 17, h - (cy - y) - 1)
  door(ctx, b, '#ffd23f', '#3b1530')
}

/* ------------------------------------------------------------ 街道物件 */
function prop(ctx: Ctx, p: Prop) {
  const x = p.x * T, y = p.y * T
  switch (p.kind) {
    case 'vending':
      r(ctx, x + 2, y - 10, 28, 42, '#1e3a8a'); r(ctx, x + 5, y - 6, 22, 18, '#0b1734')
      for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) r(ctx, x + 7 + i * 7, y - 4 + j * 8, 5, 6, ['#ef4444', '#4ff0e0', '#ffd23f'][i])
      r(ctx, x + 6, y + 16, 20, 6, '#0b1734'); r(ctx, x + 22, y + 4, 3, 6, '#94a3b8'); break
    case 'sign':
      r(ctx, x + 6, y + 18, 4, 14, '#2a2049'); r(ctx, x + 38, y + 18, 4, 14, '#2a2049'); r(ctx, x, y - 4, 48, 24, '#1b1230'); break
    case 'board':
      r(ctx, x + 6, y + 20, 4, 12, '#5b3a1e'); r(ctx, x + 38, y + 20, 4, 12, '#5b3a1e'); r(ctx, x + 2, y, 44, 22, '#8b5e3c'); r(ctx, x + 5, y + 3, 38, 16, '#f4e4c1')
      for (let i = 0; i < 4; i++) r(ctx, x + 8, y + 6 + i * 3, 20 + (i % 2) * 8, 1, '#8b5e3c'); r(ctx, x + 32, y + 5, 8, 8, '#ff6fae'); break
    case 'fountain':
      ctx.fillStyle = '#5b4e96'; ctx.beginPath(); ctx.ellipse(x + 32, y + 26, 30, 18, 0, 0, Math.PI * 2); ctx.fill()
      ctx.fillStyle = '#1f6f8b'; ctx.beginPath(); ctx.ellipse(x + 32, y + 26, 25, 13, 0, 0, Math.PI * 2); ctx.fill()
      r(ctx, x + 28, y + 8, 8, 18, '#7a6bb8'); break
    case 'lamp':
      r(ctx, x + 6, y - 22, 3, 36, '#2a2049'); r(ctx, x + 3, y - 26, 9, 5, '#4b3f78'); r(ctx, x + 4, y + 12, 7, 3, '#2a2049'); break
    case 'cone':
      ctx.fillStyle = '#ff7a3d'; ctx.beginPath(); ctx.moveTo(x + 8, y + 1); ctx.lineTo(x + 13, y + 13); ctx.lineTo(x + 3, y + 13); ctx.fill(); r(ctx, x + 5, y + 7, 6, 2, '#fbf7ef'); r(ctx, x + 2, y + 13, 12, 2, '#c2410c'); break
    case 'trash':
      r(ctx, x + 3, y + 2, 10, 12, '#475569'); r(ctx, x + 2, y + 1, 12, 3, '#64748b'); for (let i = 0; i < 3; i++) r(ctx, x + 5 + i * 3, y + 5, 1, 8, '#334155'); break
    case 'bench':
      r(ctx, x + 2, y + 4, 28, 4, '#8b5e3c'); r(ctx, x + 2, y + 9, 28, 3, '#a47148'); r(ctx, x + 4, y + 12, 2, 4, '#2a2049'); r(ctx, x + 26, y + 12, 2, 4, '#2a2049'); break
    case 'tree':
      r(ctx, x + 14, y + 18, 5, 12, '#5b3a1e'); ctx.fillStyle = '#1f5f4a'; ctx.beginPath(); ctx.arc(x + 16, y + 12, 14, 0, Math.PI * 2); ctx.fill()
      ctx.fillStyle = '#2b7a5f'; ctx.beginPath(); ctx.arc(x + 12, y + 8, 7, 0, Math.PI * 2); ctx.fill(); break
  }
}

const DRAW: Record<Building['id'], (ctx: Ctx, b: Building) => void> = { kaiju, mecha, space, gacha }

/** 畫出不會動的部分（只畫一次，存成離屏畫布） */
export function renderStatic(mode: "day" | "night" = "night") {
  const cv = document.createElement('canvas')
  cv.width = W * T; cv.height = H * T
  const ctx = cv.getContext('2d')!
  ctx.imageSmoothingEnabled = false
  r(ctx, 0, 0, cv.width, cv.height, INK)
  ground(ctx, GROUND[mode])
  for (const b of BUILDINGS) DRAW[b.id](ctx, b)
  for (const p of PROPS) prop(ctx, p)
  return cv
}

/** 會動的光影：霓虹閃爍、警示燈、煙、噴水、星星（每幀畫在靜態圖上面） */
export function renderLights(ctx: Ctx, t: number, night = true) {
  const blink = (period: number, phase = 0) => Math.floor((t + phase) / period) % 2 === 0
  // 怪獸館：屋頂警示紅燈、洞裡巨獸眨眼、冒煙
  const k = BUILDINGS[0]
  if (blink(600)) { r(ctx, k.x * T + 21, k.y * T + 5, 4, 4, '#ff3b3b'); r(ctx, k.x * T + 61, k.y * T + 5, 4, 4, '#ff3b3b') }
  const ex = k.x * T + 178, ey = k.y * T + 30
  if (Math.floor(t / 2600) % 6 !== 0 || (t % 2600) > 180) { r(ctx, ex - 5, ey - 3, 10, 7, '#fbf7ef'); r(ctx, ex - 1, ey - 2, 4, 5, '#1b1726'); r(ctx, ex + 1, ey - 2, 1, 1, '#ffffff') } else r(ctx, ex - 5, ey, 10, 1, '#1b1726')
  for (let i = 0; i < 4; i++) {
    const p = ((t / 1600 + i / 4) % 1)
    ctx.fillStyle = `rgba(180,170,190,${0.45 * (1 - p)})`
    ctx.beginPath(); ctx.arc(k.x * T + 200 + Math.sin(p * 6 + i) * 6, k.y * T + 8 - p * 30, 4 + p * 8, 0, Math.PI * 2); ctx.fill()
  }
  // 機甲館：琥珀色旋轉燈、機體眼睛掃描
  const m = BUILDINGS[1]
  const sweep = (Math.sin(t / 300) + 1) / 2
  r(ctx, m.x * T + 140 - 10 + Math.floor(sweep * 20), m.y * T + 76, 4, 6, '#ffffff')
  if (blink(400)) { r(ctx, m.x * T + 34, m.y * T + 50, 5, 5, '#fbbf24'); r(ctx, m.x * T + m.w * T - 39, m.y * T + 50, 5, 5, '#fbbf24') }
  // 太空館：天線紅燈、門口青色霓虹呼吸
  const s = BUILDINGS[2]
  if (blink(900, 200)) r(ctx, s.x * T + s.w * T - 49, s.y * T + 14, 3, 3, '#ff3b3b')
  // 扭蛋館：圓頂閃光
  const g = BUILDINGS[3]
  if (blink(700)) { r(ctx, g.x * T + 108, g.y * T + 18, 3, 3, '#ffffff'); r(ctx, g.x * T + 150, g.y * T + 28, 2, 2, '#ffffff') }
  // 路燈光暈
  for (const p of PROPS) if (p.kind === 'lamp' && night) {
    const flick = p.id === 'lamp4' && Math.floor(t / 130) % 17 === 0
    if (flick) continue
    ctx.fillStyle = 'rgba(255,214,120,.16)'; ctx.beginPath(); ctx.ellipse(p.x * T + 8, p.y * T + 10, 22, 12, 0, 0, Math.PI * 2); ctx.fill()
    r(ctx, p.x * T + 4, p.y * T - 22, 7, 3, '#ffe39a')
  }
  // 霓虹招牌（彩蛋）文字閃爍
  const sign = PROPS.find((p) => p.id === 'sign')!
  const on = Math.floor(t / 180) % 14 > 2
  ctx.fillStyle = on ? '#ff4fa3' : '#5a1f45'
  ctx.font = '10px "Press Start 2P", monospace'; ctx.textBaseline = 'top'
  ctx.fillText('OPEN', sign.x * T + 8, sign.y * T + 3)
  ctx.fillStyle = on ? '#4ff0e0' : '#1f4f4a'; ctx.fillRect(sign.x * T + 4, sign.y * T + 15, 40, 2)
  // 自動販賣機發光
  const v = PROPS.find((p) => p.id === 'vending')!
  ctx.fillStyle = `rgba(79,240,224,${0.12 + 0.06 * Math.sin(t / 400)})`; ctx.fillRect(v.x * T - 4, v.y * T - 14, 40, 50)
  // 噴水池水花
  const f = PROPS.find((p) => p.id === 'fountain')!
  for (let i = 0; i < 6; i++) { const p = (t / 900 + i / 6) % 1; r(ctx, f.x * T + 32 + Math.cos(i) * p * 18, f.y * T + 8 + p * p * 18 - p * 10, 2, 2, '#9bf6ff') }
}

/** 夜間模式：整張地圖蓋一層藍色暗幕（multiply），再用 lighter 疊上路燈光池、門口燈、窗戶燈 */
const HALL_GLOW: Record<string, string> = { kaiju: '255,140,80', mecha: '250,204,21', space: '79,240,224', gacha: '255,143,200' }
export function renderNight(ctx: Ctx, t: number, mapW: number, mapH: number) {
  ctx.save()
  ctx.globalCompositeOperation = 'multiply'
  ctx.fillStyle = '#4a4f9a'; ctx.fillRect(0, 0, mapW, mapH)
  ctx.globalCompositeOperation = 'lighter'
  const pool = (x: number, y: number, rx: number, ry: number, rgb: string, a: number) => {
    const g = ctx.createRadialGradient(x, y, 0, x, y, rx)
    g.addColorStop(0, `rgba(${rgb},${a})`); g.addColorStop(1, `rgba(${rgb},0)`)
    ctx.fillStyle = g; ctx.save(); ctx.translate(x, y); ctx.scale(1, ry / rx); ctx.translate(-x, -y)
    ctx.beginPath(); ctx.arc(x, y, rx, 0, Math.PI * 2); ctx.fill(); ctx.restore()
  }
  for (const p of PROPS) if (p.kind === 'lamp') {
    if (p.id === 'lamp4' && Math.floor(t / 130) % 17 === 0) continue
    pool(p.x * T + 8, p.y * T + 12, 34, 20, '255,200,110', 0.34)
  }
  for (const b of BUILDINGS) {
    pool(b.door.x * T + 8, b.door.y * T + 4, 30, 16, HALL_GLOW[b.id], 0.4 + 0.08 * Math.sin(t / 500))
    // 窗戶燈：每棟固定幾格，偶爾有一格熄燈
    let seed = b.x * 31 + b.y * 17
    const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647)
    for (let i = 0; i < 7; i++) {
      const wx = b.x * T + 10 + rand() * (b.w * T - 26), wy = b.y * T + 26 + rand() * (b.h * T * 0.45)
      if (Math.floor(t / 4000 + i) % 9 === 0) continue
      ctx.fillStyle = `rgba(${HALL_GLOW[b.id]},.35)`; ctx.fillRect(Math.round(wx), Math.round(wy), 4, 3)
    }
  }
  const v = PROPS.find((p) => p.id === 'vending')
  if (v) pool(v.x * T + 12, v.y * T + 10, 30, 22, '79,240,224', 0.3)
  const sg = PROPS.find((p) => p.id === 'sign')
  if (sg) pool(sg.x * T + 24, sg.y * T + 8, 36, 18, '255,79,163', Math.floor(t / 180) % 14 > 2 ? 0.3 : 0.08)
  ctx.restore()
}
