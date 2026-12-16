// 怪獸館背景：1940 年代被破壞的城市（三層遠近：遠景剪影 → 中景建築立面 → 前景電線桿與瓦礫）
// 建築類型：紅磚洋樓（拱窗、山牆、騎樓）、黑瓦木造店屋（直式木招牌）、鐘樓、圓頂銀行、煙囪、水塔、燒剩的木骨架
import { rng } from '../pixel/grid'

type Ctx = CanvasRenderingContext2D
export interface Fire { x: number; y: number; s: number }

const SIGNS = ['玩具舖', '旅社', '寫真館', '書店', '理髮', '菓子', '商行', '鐘錶', '食堂', '藥房']

/** 在建築上咬出崩塌缺口（destination-out 的鋸齒多邊形） */
function bite(g: Ctx, x: number, y: number, w: number, h: number, rand: () => number) {
  g.save(); g.globalCompositeOperation = 'destination-out'; g.beginPath(); g.moveTo(x, y)
  const n = 5 + Math.floor(rand() * 4)
  for (let i = 1; i < n; i++) g.lineTo(x + (w * i) / n, y + rand() * h)
  g.lineTo(x + w, y); g.lineTo(x + w, y - 4); g.lineTo(x, y - 4); g.closePath(); g.fill(); g.restore()
}

/** 外露鋼筋／斷木 */
function rebar(g: Ctx, x: number, y: number, w: number, color: string, rand: () => number) {
  g.strokeStyle = color; g.lineWidth = 1
  for (let i = 0; i < 4; i++) { const rx = x + rand() * w; g.beginPath(); g.moveTo(rx, y); g.lineTo(rx + (rand() - 0.5) * 10, y - 6 - rand() * 14); g.stroke() }
}

/* ------------------------------------------------------------ 遠景：低細節剪影 */
function farSkyline(g: Ctx, w: number, h: number, base: number, color: string, seed: number) {
  const rand = rng(seed)
  g.fillStyle = color
  let x = -30
  while (x < w + 30) {
    const kind = rand()
    const bw = 30 + rand() * 70, bh = h * (0.06 + rand() * 0.14)
    if (kind < 0.12) { // 鐘樓
      const tw = 26 + rand() * 10, th = h * 0.3
      g.fillRect(x, base - th, tw, th); g.beginPath(); g.moveTo(x - 3, base - th); g.lineTo(x + tw / 2, base - th - tw * 0.9); g.lineTo(x + tw + 3, base - th); g.fill()
      g.fillRect(x - 6, base - bh, tw + 40, bh)
      x += tw + 44
    } else if (kind < 0.2) { // 圓頂
      g.fillRect(x, base - bh, bw, bh); g.beginPath(); g.ellipse(x + bw / 2, base - bh, bw * 0.28, bw * 0.24, 0, Math.PI, 0); g.fill()
      x += bw + 6
    } else if (kind < 0.3) { // 煙囪＋廠房
      g.fillRect(x, base - bh * 0.7, bw, bh * 0.7); g.fillRect(x + bw * 0.7, base - h * 0.32, 8, h * 0.32)
      x += bw + 4
    } else if (kind < 0.62) { // 斜屋頂木造房
      g.fillRect(x, base - bh * 0.7, bw, bh * 0.7)
      g.beginPath(); g.moveTo(x - 6, base - bh * 0.7); g.lineTo(x + bw * 0.5, base - bh * 1.05); g.lineTo(x + bw + 6, base - bh * 0.7); g.fill()
      x += bw + rand() * 4
    } else { // 平頂洋樓（有山牆）
      g.fillRect(x, base - bh, bw, bh); g.fillRect(x + bw * 0.35, base - bh - 8, bw * 0.3, 8)
      x += bw + rand() * 6
    }
    if (rand() < 0.4) bite(g, x - bw, base - bh, bw * 0.8, bh * 0.5, rand)
  }
  g.fillRect(0, base - 2, w, h - base + 2)
}

/* ------------------------------------------------------------ 中景：建築立面 */
function brickBlock(g: Ctx, x: number, base: number, bw: number, bh: number, rand: () => number, fires: Fire[]) {
  const top = base - bh
  g.fillStyle = '#3a2a22'; g.fillRect(x, top, bw, bh)
  // 磚縫紋理
  g.fillStyle = 'rgba(0,0,0,.18)'
  for (let y = top + 4; y < base; y += 5) for (let xx = x + ((y / 5) % 2 ? 0 : 5); xx < x + bw; xx += 10) g.fillRect(xx, y, 9, 1)
  // 山牆與簷口
  g.fillStyle = '#4b3a2f'; g.fillRect(x - 3, top, bw + 6, 6)
  g.beginPath(); g.moveTo(x + bw * 0.3, top); g.lineTo(x + bw * 0.5, top - bh * 0.12); g.lineTo(x + bw * 0.7, top); g.fill()
  // 拱窗（兩層）
  const cols = Math.max(2, Math.floor(bw / 28)), cw = bw / cols
  for (let r = 0; r < 2; r++) for (let c = 0; c < cols; c++) {
    const wx = x + c * cw + cw * 0.25, wy = top + 14 + r * bh * 0.3, ww = cw * 0.5, wh = bh * 0.17
    const lit = rand() < 0.18
    g.fillStyle = lit ? '#e0883a' : '#120d0a'
    g.beginPath(); g.moveTo(wx, wy + wh); g.lineTo(wx, wy + ww * 0.5); g.arc(wx + ww / 2, wy + ww * 0.5, ww / 2, Math.PI, 0); g.lineTo(wx + ww, wy + wh); g.closePath(); g.fill()
    if (lit) fires.push({ x: wx + ww / 2, y: wy + wh * 0.6, s: ww })
    g.fillStyle = '#4b3a2f'; g.fillRect(wx - 2, wy + wh, ww + 4, 2)
  }
  // 騎樓（亭仔腳）拱廊
  const ah = bh * 0.26, ay = base - ah
  g.fillStyle = '#0e0a08'
  for (let c = 0; c < cols; c++) { const ax = x + c * cw + 4, aw = cw - 8; g.beginPath(); g.moveTo(ax, base); g.lineTo(ax, ay + aw * 0.4); g.arc(ax + aw / 2, ay + aw * 0.4, aw / 2, Math.PI, 0); g.lineTo(ax + aw, base); g.closePath(); g.fill() }
  // 直式招牌
  if (rand() < 0.7) {
    const sx = x + bw - 14, sy = top + 16, sh = bh * 0.45
    g.fillStyle = '#d8c6a0'; g.fillRect(sx, sy, 11, sh); g.fillStyle = '#1a130e'
    g.font = '9px "Noto Serif TC", serif'; g.textAlign = 'center'; g.textBaseline = 'top'
    const t = SIGNS[Math.floor(rand() * SIGNS.length)]
    ;[...t].forEach((ch, i) => g.fillText(ch, sx + 5.5, sy + 4 + i * 11))
  }
  if (rand() < 0.55) { bite(g, x, top - bh * 0.12, bw, bh * 0.45, rand); rebar(g, x, top + bh * 0.1, bw, '#1a130e', rand) }
}

function woodHouse(g: Ctx, x: number, base: number, bw: number, bh: number, rand: () => number, fires: Fire[]) {
  const wallTop = base - bh * 0.62
  g.fillStyle = '#2b221b'; g.fillRect(x, wallTop, bw, bh * 0.62)
  // 雨淋板（橫向木板）
  g.fillStyle = 'rgba(0,0,0,.25)'; for (let y = wallTop + 3; y < base; y += 4) g.fillRect(x, y, bw, 1)
  // 黑瓦屋頂（有瓦溝線）＋出簷
  const ry = base - bh, collapsed = rand() < 0.35
  g.fillStyle = '#17120e'
  g.beginPath(); g.moveTo(x - 10, wallTop + 2); g.lineTo(x + bw * (collapsed ? 0.35 : 0.5), collapsed ? ry + bh * 0.2 : ry); g.lineTo(x + bw + 10, wallTop + 2); g.closePath(); g.fill()
  g.strokeStyle = 'rgba(120,110,95,.25)'; g.lineWidth = 1
  for (let i = 1; i < 6; i++) { const t = i / 6; g.beginPath(); g.moveTo(x - 10 + t * (bw * 0.5 + 10), wallTop + 2 - t * (wallTop - ry)); g.lineTo(x + bw + 10 - t * (bw * 0.5 + 10), wallTop + 2 - t * (wallTop - ry)); g.stroke() }
  // 格子窗與店面拉門
  const ww = bw * 0.3, wy = wallTop + bh * 0.1
  for (const fx of [0.12, 0.58]) {
    const lit = rand() < 0.2
    g.fillStyle = lit ? '#d9822f' : '#0f0b08'; g.fillRect(x + bw * fx, wy, ww, bh * 0.16)
    g.fillStyle = '#2b221b'; for (let k = 1; k < 4; k++) g.fillRect(x + bw * fx + (ww * k) / 4, wy, 1.5, bh * 0.16)
    if (lit) fires.push({ x: x + bw * fx + ww / 2, y: wy + bh * 0.08, s: ww * 0.8 })
  }
  g.fillStyle = '#0c0907'; g.fillRect(x + bw * 0.1, base - bh * 0.26, bw * 0.8, bh * 0.26)
  // 木招牌（橫掛）
  if (rand() < 0.6) {
    g.fillStyle = '#cdb98f'; g.fillRect(x + bw * 0.2, wallTop - 1, bw * 0.6, 11); g.fillStyle = '#1a130e'
    g.font = '9px "Noto Serif TC", serif'; g.textAlign = 'center'; g.textBaseline = 'middle'
    g.fillText(SIGNS[Math.floor(rand() * SIGNS.length)], x + bw / 2, wallTop + 4.5)
  }
  if (collapsed) rebar(g, x + bw * 0.4, ry + bh * 0.25, bw * 0.5, '#0c0907', rand)
}

function burntFrame(g: Ctx, x: number, base: number, bw: number, bh: number) {
  g.strokeStyle = '#0d0a08'; g.lineWidth = 3
  for (let i = 0; i <= 4; i++) { const px = x + (bw * i) / 4; g.beginPath(); g.moveTo(px, base); g.lineTo(px + (i % 2 ? 4 : -3), base - bh * (0.5 + (i % 3) * 0.2)); g.stroke() }
  g.lineWidth = 2; g.beginPath(); g.moveTo(x, base - bh * 0.5); g.lineTo(x + bw * 0.7, base - bh * 0.62); g.stroke()
}

function midStreet(g: Ctx, w: number, h: number, base: number, seed: number, fires: Fire[]) {
  const rand = rng(seed)
  let x = -20
  while (x < w + 20) {
    const k = rand()
    const bw = 70 + rand() * 70, bh = h * (0.2 + rand() * 0.16)
    if (k < 0.45) brickBlock(g, x, base, bw, bh, rand, fires)
    else if (k < 0.85) woodHouse(g, x, base, bw, bh * 0.8, rand, fires)
    else burntFrame(g, x, base, bw * 0.6, bh * 0.6)
    x += bw + 4 + rand() * 10
  }
  // 街面：碎石路與兩條電車軌道
  const gg = g.createLinearGradient(0, base, 0, h)
  gg.addColorStop(0, '#2a221c'); gg.addColorStop(1, '#120e0b')
  g.fillStyle = gg; g.fillRect(0, base, w, h - base)
  g.strokeStyle = 'rgba(160,150,130,.35)'; g.lineWidth = 1.5
  for (const y of [base + (h - base) * 0.35, base + (h - base) * 0.48]) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y + 6); g.stroke() }
}

/* ------------------------------------------------------------ 前景：電線桿、垂下的電線、瓦礫、焦木、倒下的路燈 */
function nearLayer(g: Ctx, w: number, h: number, seed: number) {
  const rand = rng(seed)
  const pole = (x: number, lean: number, tall: number) => {
    g.save(); g.translate(x, h * 0.98); g.rotate(lean)
    g.fillStyle = '#0d0a07'; g.fillRect(-3, -tall, 6, tall)
    for (const [y, wd] of [[0.94, 34], [0.86, 26]] as const) { g.fillRect(-wd, -tall * y, wd * 2, 3); for (let i = -2; i <= 2; i++) if (i) g.fillRect(i * wd * 0.42 - 1.5, -tall * y - 5, 3, 5) }
    g.restore()
  }
  const poles = [[w * 0.06, -0.08, h * 0.66], [w * 0.47, 0.03, h * 0.58], [w * 0.93, 0.12, h * 0.62]] as const
  poles.forEach(([x, l, t]) => pole(x, l, t))
  // 下垂的電線（一大把）
  g.strokeStyle = 'rgba(12,9,7,.85)'
  for (let i = 0; i < 6; i++) {
    g.lineWidth = 1 + (i % 2) * 0.4
    const y0 = h * 0.36 + i * 3, sag = h * (0.06 + i * 0.012)
    g.beginPath(); g.moveTo(poles[0][0] + 10, y0); g.quadraticCurveTo(w * 0.27, y0 + sag, poles[1][0], h * 0.42 + i * 3); g.quadraticCurveTo(w * 0.7, h * 0.44 + sag, poles[2][0] - 6, h * 0.4 + i * 3); g.stroke()
  }
  g.lineWidth = 1.2; g.beginPath(); g.moveTo(poles[1][0], h * 0.43); g.bezierCurveTo(w * 0.52, h * 0.6, w * 0.56, h * 0.78, w * 0.6, h * 0.95); g.stroke()
  // 瓦礫堆與焦木
  for (let i = 0; i < w / 4; i++) {
    const x = rand() * w, y = h * 0.86 + rand() * h * 0.12, s = 4 + rand() * 16
    g.fillStyle = ['#120d0a', '#21190f', '#2e241a'][Math.floor(rand() * 3)]
    g.beginPath(); g.moveTo(x, y + s); g.lineTo(x + s * 0.3, y); g.lineTo(x + s * 0.9, y + s * 0.2); g.lineTo(x + s * 1.1, y + s); g.closePath(); g.fill()
  }
  g.fillStyle = '#0a0806'
  for (let i = 0; i < 7; i++) { const x = rand() * w; g.save(); g.translate(x, h * 0.92); g.rotate((rand() - 0.5) * 1.6); g.fillRect(-22, -2, 44 + rand() * 30, 5); g.restore() }
  // 倒下的路燈
  g.save(); g.translate(w * 0.72, h * 0.95); g.rotate(-1.18); g.fillRect(-2, -h * 0.28, 4, h * 0.28); g.beginPath(); g.ellipse(0, -h * 0.29, 9, 5, 0, 0, Math.PI * 2); g.fill(); g.restore()
}

export function buildCity(w: number, h: number) {
  const mk = () => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c }
  const far = mk(), mid = mk(), near = mk(), fires: Fire[] = []
  farSkyline(far.getContext('2d')!, w, h, h * 0.66, '#615548', 3)
  farSkyline(far.getContext('2d')!, w, h, h * 0.7, '#4b4137', 11)
  midStreet(mid.getContext('2d')!, w, h, h * 0.84, 17, fires)
  nearLayer(near.getContext('2d')!, w, h, 9)
  return { far, mid, near, fires }
}
