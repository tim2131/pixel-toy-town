// 怪獸館開場的前景：1940 年代兩層木造街屋「玩具舖」（黑瓦屋頂、雨淋板、格子窗、騎樓、門板、招牌）
// 先畫成一張高解析度圖，被尾巴掃到時切成不規則碎塊，依尾巴經過的先後順序飛出去，另外噴出木板、瓦片、玻璃碎片。
import { rng } from '../pixel/grid'

type Ctx = CanvasRenderingContext2D
// 設計座標：寬 640（含兩側屋簷各 20）、高 480（屋頂 110＋牆面 370）
const DW = 640, DH = 480

function shophouse(g: Ctx) {
  const rand = rng(1938)
  g.translate(20, 0)
  // ---------- 二樓：雨淋板
  const wall = g.createLinearGradient(0, 110, 0, 290)
  wall.addColorStop(0, '#5e4834'); wall.addColorStop(1, '#4a3828')
  g.fillStyle = wall; g.fillRect(0, 110, 600, 180)
  for (let y = 112; y < 290; y += 12) {
    g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(0, y + 10, 600, 2)
    g.fillStyle = 'rgba(255,230,190,.08)'; g.fillRect(0, y, 600, 1)
    for (let k = 0; k < 3; k++) { const kx = rand() * 600; g.fillStyle = 'rgba(30,18,10,.35)'; g.beginPath(); g.ellipse(kx, y + 5, 3 + rand() * 3, 1.6, 0, 0, Math.PI * 2); g.fill() }
    for (let k = 0; k < 2; k++) { const sx = rand() * 600; g.fillStyle = 'rgba(0,0,0,.4)'; g.fillRect(sx, y, 1, 11) } // 板與板的接縫
  }
  // 柱子
  for (const px of [0, 292, 584]) { g.fillStyle = '#33241a'; g.fillRect(px, 110, 16, 180); g.fillStyle = 'rgba(255,220,170,.12)'; g.fillRect(px + 2, 110, 2, 180) }
  // 格子窗（左窗亮著紙燈、右窗半毀）
  for (const [wx, lit] of [[48, true], [340, false]] as const) {
    g.fillStyle = '#21160e'; g.fillRect(wx, 136, 212, 116)
    if (lit) {
      const pg = g.createRadialGradient(wx + 106, 194, 4, wx + 106, 194, 130)
      pg.addColorStop(0, '#ffdca0'); pg.addColorStop(1, '#c98a4a')
      g.fillStyle = pg; g.fillRect(wx + 8, 144, 196, 100)
      g.fillStyle = 'rgba(40,24,12,.55)'; g.beginPath(); g.ellipse(wx + 70, 230, 22, 26, 0, Math.PI, 0); g.fill() // 窗後的人影
      g.beginPath(); g.arc(wx + 70, 196, 10, 0, Math.PI * 2); g.fill()
    } else {
      g.fillStyle = '#120b07'; g.fillRect(wx + 8, 144, 196, 100)
      g.fillStyle = 'rgba(210,200,180,.5)'; for (let i = 0; i < 9; i++) { if (i % 3 === 1) continue; g.fillRect(wx + 8 + (i % 7) * 28, 144 + Math.floor(i / 7) * 34, 28, 34) }
    }
    g.strokeStyle = '#2a1c12'; g.lineWidth = 3
    for (let x = wx + 8; x <= wx + 204; x += 28) { g.beginPath(); g.moveTo(x, 144); g.lineTo(x, 244); g.stroke() }
    for (let y = 144; y <= 244; y += 25) { g.beginPath(); g.moveTo(wx + 8, y); g.lineTo(wx + 204, y); g.stroke() }
    g.strokeStyle = '#6a5038'; g.lineWidth = 1; g.strokeRect(wx + 4, 140, 204, 108)
    // 窗台、窗下的煙燻痕
    g.fillStyle = '#2b1e14'; g.fillRect(wx - 6, 250, 224, 8); g.fillStyle = 'rgba(255,220,170,.15)'; g.fillRect(wx - 6, 250, 224, 1)
    if (!lit) { const sm = g.createLinearGradient(0, 120, 0, 140); sm.addColorStop(0, 'rgba(10,6,4,0)'); sm.addColorStop(1, 'rgba(10,6,4,.6)'); g.fillStyle = sm; g.fillRect(wx + 20, 112, 170, 28) }
  }
  // 腰簷：二樓與一樓之間的小瓦簷
  g.fillStyle = '#1e1b18'; g.beginPath(); g.moveTo(-14, 292); g.lineTo(614, 292); g.lineTo(600, 270); g.lineTo(0, 270); g.closePath(); g.fill()
  for (let x = -8; x < 612; x += 13) { g.fillStyle = '#3a3530'; g.fillRect(x, 271, 3, 20); g.fillStyle = '#2a2622'; g.beginPath(); g.arc(x + 6, 292, 5.5, 0, Math.PI); g.fill() }
  // ---------- 一樓：騎樓與店面
  const inside = g.createLinearGradient(0, 296, 0, 470)
  inside.addColorStop(0, '#0e0906'); inside.addColorStop(1, '#22170f')
  g.fillStyle = inside; g.fillRect(0, 296, 600, 174)
  // 店內：層架上的玩具剪影＋暖光
  const lamp = g.createRadialGradient(300, 330, 6, 300, 360, 230)
  lamp.addColorStop(0, 'rgba(255,200,120,.75)'); lamp.addColorStop(1, 'rgba(255,160,80,0)')
  g.fillStyle = lamp; g.fillRect(30, 296, 540, 174)
  for (let s = 0; s < 3; s++) {
    const sy = 352 + s * 36
    g.fillStyle = '#2a1a0f'; g.fillRect(40, sy, 250, 5)
    for (let i = 0; i < 9; i++) {
      const tx = 48 + i * 27, th = 12 + rand() * 16
      g.fillStyle = ['#3a2516', '#4a2f1c', '#2e1d12'][i % 3]
      if (i % 4 === 0) { g.beginPath(); g.arc(tx + 8, sy - th / 2, th / 2, 0, Math.PI * 2); g.fill() } // 球體（扭蛋）
      else if (i % 4 === 1) { g.fillRect(tx, sy - th, 16, th) } // 盒裝
      else { g.fillRect(tx + 4, sy - th, 8, th); g.beginPath(); g.arc(tx + 8, sy - th, 6, 0, Math.PI * 2); g.fill() } // 人偶
    }
  }
  // 吊燈
  g.strokeStyle = '#1a120c'; g.lineWidth = 2; g.beginPath(); g.moveTo(300, 296); g.lineTo(300, 318); g.stroke()
  g.fillStyle = '#ffe0a0'; g.beginPath(); g.moveTo(286, 330); g.lineTo(314, 330); g.lineTo(306, 318); g.lineTo(294, 318); g.closePath(); g.fill()
  // 右半邊：還關著的門板（直條木板）
  for (let i = 0; i < 9; i++) {
    const bx = 330 + i * 27, sh = i % 2 ? '#4a3626' : '#523d2b'
    g.fillStyle = sh; g.fillRect(bx, 336, 25, 122)
    g.fillStyle = 'rgba(0,0,0,.3)'; g.fillRect(bx + 23, 336, 2, 122)
    g.fillStyle = 'rgba(255,230,190,.08)'; g.fillRect(bx, 336, 1, 122)
    if (i === 4) { g.fillStyle = 'rgba(240,225,195,.85)'; g.fillRect(bx + 3, 360, 19, 30); g.fillStyle = '#2a1a10'; for (let k = 0; k < 4; k++) g.fillRect(bx + 6, 365 + k * 6, 13 - (k % 2) * 4, 2) } // 門上貼的告示
  }
  // 騎樓柱（紅磚）
  for (const px of [0, 288, 576]) {
    g.fillStyle = '#6b3f2e'; g.fillRect(px, 296, 24, 174)
    for (let y = 298; y < 470; y += 8) { g.fillStyle = 'rgba(0,0,0,.28)'; g.fillRect(px, y + 6, 24, 2); g.fillRect(px + ((y / 8) % 2 ? 12 : 4), y, 2, 6) }
    g.fillStyle = 'rgba(255,210,160,.14)'; g.fillRect(px + 2, 296, 3, 174)
  }
  // 橫招牌
  g.fillStyle = '#1e140c'; g.fillRect(150, 300, 300, 44)
  g.fillStyle = '#dcc8a0'; g.fillRect(156, 305, 288, 34)
  g.fillStyle = 'rgba(120,90,50,.25)'; for (let i = 0; i < 40; i++) g.fillRect(156 + rand() * 288, 305 + rand() * 34, 1 + rand() * 6, 1)
  g.fillStyle = '#2a1608'; g.font = '900 26px "Noto Serif TC", "PingFang TC", serif'; g.textAlign = 'center'; g.textBaseline = 'middle'
  g.fillText('玩　具　舖', 300, 323)
  g.font = '700 9px "Noto Serif TC", serif'; g.fillText('創業一九三八', 405, 333)
  // 直立招牌
  g.fillStyle = '#1e140c'; g.fillRect(30, 300, 38, 128); g.fillStyle = '#cbb48a'; g.fillRect(34, 304, 30, 120)
  g.fillStyle = '#3a1a0c'; g.font = '900 20px "Noto Serif TC", serif'
  ;['模', '型', '玩', '具'].forEach((ch, i) => g.fillText(ch, 49, 320 + i * 28))
  // 門檻與地面
  g.fillStyle = '#2a1f17'; g.fillRect(-10, 458, 620, 12); g.fillStyle = 'rgba(255,220,170,.1)'; g.fillRect(-10, 458, 620, 1)
  // ---------- 屋頂：黑瓦、瓦當、翹起的屋脊
  g.fillStyle = '#211e1b'; g.beginPath(); g.moveTo(-20, 112); g.lineTo(620, 112); g.lineTo(560, 26); g.lineTo(40, 26); g.closePath(); g.fill()
  g.save(); g.beginPath(); g.moveTo(-20, 112); g.lineTo(620, 112); g.lineTo(560, 26); g.lineTo(40, 26); g.closePath(); g.clip()
  for (let y = 30; y < 112; y += 9) { g.fillStyle = 'rgba(0,0,0,.45)'; g.fillRect(-20, y + 7, 640, 2) }
  for (let x = -20; x < 640; x += 12) {
    const k = (x - 300) / 300
    g.strokeStyle = '#3d3832'; g.lineWidth = 3; g.beginPath(); g.moveTo(300 + k * 260, 28); g.lineTo(300 + k * 320, 112); g.stroke()
    g.strokeStyle = 'rgba(255,240,220,.1)'; g.lineWidth = 1; g.beginPath(); g.moveTo(299 + k * 260, 28); g.lineTo(299 + k * 320, 112); g.stroke()
  }
  // 屋頂破了一塊、露出椽木
  g.fillStyle = '#0a0604'; g.beginPath(); g.moveTo(420, 40); g.lineTo(470, 36); g.lineTo(488, 70); g.lineTo(452, 84); g.lineTo(428, 66); g.closePath(); g.fill()
  g.strokeStyle = '#5a4030'; g.lineWidth = 3; for (const x of [436, 452, 468]) { g.beginPath(); g.moveTo(x, 40); g.lineTo(x + 6, 78); g.stroke() }
  g.restore()
  // 瓦當（屋簷一排圓頭）
  for (let x = -16; x < 620; x += 14) { g.fillStyle = '#2c2824'; g.beginPath(); g.arc(x, 113, 6.5, 0, Math.PI * 2); g.fill(); g.fillStyle = 'rgba(255,240,220,.16)'; g.beginPath(); g.arc(x - 1.5, 111.5, 2.4, 0, Math.PI * 2); g.fill() }
  // 屋脊與兩端翹起
  g.fillStyle = '#14110f'; g.fillRect(36, 14, 528, 16); g.fillStyle = 'rgba(255,240,220,.12)'; g.fillRect(36, 14, 528, 2)
  for (const d of [-1, 1]) { const ex = 300 + d * 264; g.beginPath(); g.moveTo(ex, 30); g.quadraticCurveTo(ex + d * 22, 22, ex + d * 30, -4); g.lineTo(ex + d * 20, 0); g.quadraticCurveTo(ex + d * 12, 14, ex - d * 4, 14); g.closePath(); g.fill() }
  // 整體髒污：下半部偏暗、雨水流痕、顆粒
  const dirt = g.createLinearGradient(0, 110, 0, 470)
  dirt.addColorStop(0, 'rgba(0,0,0,0)'); dirt.addColorStop(1, 'rgba(8,4,2,.35)')
  g.fillStyle = dirt; g.fillRect(-20, 110, 640, 360)
  for (let i = 0; i < 26; i++) { const x = rand() * 600, y = 110 + rand() * 100, len = 20 + rand() * 60; const st = g.createLinearGradient(0, y, 0, y + len); st.addColorStop(0, 'rgba(10,6,4,.35)'); st.addColorStop(1, 'rgba(10,6,4,0)'); g.fillStyle = st; g.fillRect(x, y, 2 + rand() * 3, len) }
  for (let i = 0; i < 1600; i++) { g.fillStyle = rand() < 0.5 ? 'rgba(0,0,0,.18)' : 'rgba(255,235,200,.06)'; g.fillRect(-20 + rand() * 640, rand() * 470, 1.5, 1.5) }
}

export interface House { c: HTMLCanvasElement; w: number; h: number; chunks: Chunk[]; bits: Bit[]; puffs: Puff[] }
interface Chunk { sx: number; sy: number; sw: number; sh: number; poly: number[]; vx: number; vy: number; vr: number; col: number; flip: number; heavy: number; solid: number }
interface Bit { kind: 0 | 1 | 2 | 3; x: number; y: number; vx: number; vy: number; vr: number; s: number; col: number }
interface Puff { col: number; x: number; y: number; vx: number; vy: number; r: number; dark: number }

/** w：房子（含屋簷）在畫面上的寬度（CSS px）。依螢幕像素比畫一張高解析度圖並預先切好碎塊。 */
export function makeHouse(w: number, dpr: number): House {
  const h = (w * DH) / DW, q = (w / DW) * dpr
  const c = document.createElement('canvas'); c.width = Math.round(w * dpr); c.height = Math.round(h * dpr)
  const g = c.getContext('2d')!; g.scale(q, q); shophouse(g)
  const rand = rng(77), COLS = 12, ROWS = 9, chunks: Chunk[] = [], bits: Bit[] = [], puffs: Puff[] = []
  // 不規則的格點（每個交點隨機偏移），每格再沿隨機對角線切成兩塊三角形 → 兩百多塊大小不一的碎片
  const gx = (i: number, j: number) => (i / COLS) * DW + (i > 0 && i < COLS ? (rng(i * 31 + j * 7)() - 0.5) * 38 : 0)
  const gy = (i: number, j: number) => (j / ROWS) * DH + (j > 0 && j < ROWS ? (rng(i * 13 + j * 29)() - 0.5) * 30 : 0)
  const add = (pts: number[], i: number, j: number) => {
    const poly = pts.map((v) => (v * w) / DW)
    const xs = poly.filter((_, k) => k % 2 === 0), ys = poly.filter((_, k) => k % 2 === 1)
    const sx = Math.min(...xs), sy = Math.min(...ys)
    chunks.push({ sx, sy, sw: Math.max(...xs) - sx, sh: Math.max(...ys) - sy, poly, vx: -(0.55 + rand() * 1.25), vy: -(0.1 + rand() * 0.7) * (1 - (j / ROWS) * 0.6), vr: (rand() - 0.5) * 9, col: (i + 0.5) / COLS, flip: 1 + rand() * 3.5, heavy: 0.7 + rand() * 0.8, solid: 1 })
  }
  for (let i = 0; i < COLS; i++) for (let j = 0; j < ROWS; j++) {
    const A = [gx(i, j), gy(i, j)], B = [gx(i + 1, j), gy(i + 1, j)], C = [gx(i + 1, j + 1), gy(i + 1, j + 1)], D = [gx(i, j + 1), gy(i, j + 1)]
    if (rand() < 0.5) { add([...A, ...B, ...C], i, j); add([...A, ...C, ...D], i, j) } else { add([...A, ...B, ...D], i, j); add([...B, ...C, ...D], i, j) }
  }
  // 每塊碎片實際有多少是房子（不是屋頂外的透明天空）：幾乎全透明的不畫，半透明的不描邊（白天才不會看到空中的三角線框）
  const px = g.getImageData(0, 0, c.width, c.height).data
  for (const ch of chunks) {
    let n = 0, hit = 0
    for (let a = 0.15; a < 1; a += 0.2) for (let b = 0.15; b < 1; b += 0.2) {
      // 三角形內的取樣點：重心座標
      if (a + b > 1) continue
      const X = ch.poly[0] + (ch.poly[2] - ch.poly[0]) * a + (ch.poly[4] - ch.poly[0]) * b, Y = ch.poly[1] + (ch.poly[3] - ch.poly[1]) * a + (ch.poly[5] - ch.poly[1]) * b
      const ix = Math.min(c.width - 1, Math.max(0, Math.round(X * dpr))), iy = Math.min(c.height - 1, Math.max(0, Math.round(Y * dpr)))
      n++; if (px[(iy * c.width + ix) * 4 + 3] > 128) hit++
    }
    ch.solid = n ? hit / n : 1
  }
  // 木條、瓦片、玻璃、木屑：數量加倍，大小差很多
  for (let i = 0; i < 340; i++) bits.push({ kind: (i % 7 === 0 ? 2 : i % 5 === 0 ? 3 : i % 2) as 0 | 1 | 2 | 3, x: rand(), y: rand() * 0.95, vx: -(0.4 + rand() * 1.8), vy: -(0.15 + rand() * 1.1), vr: (rand() - 0.5) * 18, s: 0.25 + rand() * 1.1, col: rand() })
  // 每一欄被打到時炸開的一團團塵土
  for (let i = 0; i < 70; i++) { const col = rand(); puffs.push({ col, x: Math.min(1, Math.max(0, col + (rand() - 0.5) * 0.12)), y: 0.25 + rand() * 0.75, vx: -(0.15 + rand() * 0.9), vy: -(0.1 + rand() * 0.5), r: 0.08 + rand() * 0.16, dark: rand() }) }
  return { c, w, h, chunks, bits, puffs }
}

const pathPoly = (ctx: Ctx, poly: number[], ox: number, oy: number) => { ctx.beginPath(); ctx.moveTo(poly[0] + ox, poly[1] + oy); for (let k = 2; k < poly.length; k += 2) ctx.lineTo(poly[k] + ox, poly[k + 1] + oy); ctx.closePath() }

/**
 * 畫房子：hit(col) 回傳這一欄被尾巴掃到後經過的秒數比例（<0 表示還沒掃到）。
 * x, y 是房子左上角（CSS px），gh 是重力（每單位時間平方的下墜距離）。
 * 被掃到前一瞬間牆面先龜裂、整片往內凹；被掃到後碎片翻滾飛出（有斷面亮邊與裂縫暗線），塵土一團團炸開。
 */
export function drawHouse(ctx: Ctx, H: House, x: number, y: number, hit: (col: number) => number, gh: number, dir = -1, split = false) {
  const q = H.c.width / H.w
  // 還沒被碰到的部分：合成一個路徑一次畫完（各塊分開裁切會在接縫露出細細的亮線）
  ctx.save(); ctx.beginPath()
  let intact = 0
  for (const ch of H.chunks) {
    if (hit(ch.col) > 0) continue
    intact++; ctx.moveTo(x + ch.poly[0], y + ch.poly[1]); for (let k = 2; k < ch.poly.length; k += 2) ctx.lineTo(x + ch.poly[k], y + ch.poly[k + 1]); ctx.closePath()
  }
  if (intact) { ctx.clip(); ctx.drawImage(H.c, 0, 0, H.c.width, H.c.height, x, y, H.w, H.h) }
  ctx.restore()
  for (const ch of H.chunks) {
    const p = hit(ch.col)
    if (p <= -0.05) continue
    if (ch.solid < 0.5) continue
    ctx.save()
    if (p <= 0) {
      // 快被打到：牆面先被震得微微錯位（-0.05～0）
      const pre = p > -0.05 ? 1 + p / 0.05 : 0
      const jx = pre ? (Math.sin(ch.vr * 37) * 1.2 + dir * 1.5) * pre : 0, jy = pre ? Math.cos(ch.vr * 53) * 1 * pre : 0
      pathPoly(ctx, ch.poly, x + jx, y + jy); ctx.save(); ctx.clip()
      ctx.drawImage(H.c, ch.sx * q, ch.sy * q, Math.max(1, ch.sw * q), Math.max(1, ch.sh * q), x + ch.sx + jx, y + ch.sy + jy, ch.sw, ch.sh)
      ctx.restore()
    } else {
      const cx = x + ch.sx + ch.sw / 2, cy = y + ch.sy + ch.sh / 2
      // 一出手就很快（爆開），之後被空氣拖慢，重的先掉
      const e = 1 - Math.pow(1 - Math.min(1, p * 1.4), 2.2)
      const dx = -dir * ch.vx * H.w * 0.85 * e, dy = ch.vy * H.h * 0.55 * e + gh * 1.6 * ch.heavy * p * p
      ctx.translate(cx + dx, cy + dy); ctx.rotate(-dir * ch.vr * p)
      ctx.scale(0.35 + 0.65 * Math.abs(Math.cos(ch.flip * p)), 1) // 翻滾（看起來有厚度在轉）
      ctx.globalAlpha = p < 0.35 ? 1 : Math.max(0, 1 - (p - 0.35) / 0.4)
      pathPoly(ctx, ch.poly, x - cx, y - cy); ctx.save(); ctx.clip()
      ctx.drawImage(H.c, ch.sx * q, ch.sy * q, Math.max(1, ch.sw * q), Math.max(1, ch.sh * q), x + ch.sx - cx, y + ch.sy - cy, ch.sw, ch.sh)
      // 翻到背面時變暗（木頭斷面、牆的背面）
      ctx.fillStyle = `rgba(20,12,6,${0.3 * (1 - Math.abs(Math.cos(ch.flip * p)))})`; ctx.fillRect(x + ch.sx - cx, y + ch.sy - cy, ch.sw, ch.sh)
      ctx.restore()
      // 斷面：暗色裂縫線＋淡色碎裂邊（只畫實心的碎片）
      if (ch.solid < 0.7) { ctx.restore(); continue }
      ctx.lineWidth = 1.1; ctx.strokeStyle = 'rgba(6,4,2,.7)'; pathPoly(ctx, ch.poly, x - cx, y - cy); ctx.stroke()
      ctx.lineWidth = 0.7; ctx.strokeStyle = 'rgba(235,205,160,.22)'; pathPoly(ctx, ch.poly, x - cx + 0.8, y - cy + 0.8); ctx.stroke()
    }
    ctx.restore()
  }
  // 斷掉的柱根
  const stub = H.h * 0.1
  if (hit(1) > 0) {
    ctx.save(); ctx.beginPath(); ctx.moveTo(x, y + H.h); for (let i = 0; i <= 16; i++) ctx.lineTo(x + (i / 16) * H.w, y + H.h - stub * (0.4 + ((i * 7) % 5) / 6)); ctx.lineTo(x + H.w, y + H.h); ctx.closePath(); ctx.clip()
    ctx.drawImage(H.c, 0, 0, H.c.width, H.c.height, x, y, H.w, H.h); ctx.fillStyle = 'rgba(10,6,4,.45)'; ctx.fillRect(x, y + H.h - stub, H.w, stub); ctx.restore()
  }
  drawBits(ctx, H, x, y, hit, gh, dir, split ? 1 : 0)
}

/**
 * 木條、瓦片、玻璃、木屑。layer：0＝全部、1＝後面那一層（畫在巨尾後面）、2＝前面那一層
 * （每四片挑一片，離鏡頭比較近：飛得比較快、看起來比較大，畫在巨尾前面，碎片才會「從尾巴前面」飛過去）
 */
export function drawBits(ctx: Ctx, H: House, x: number, y: number, hit: (col: number) => number, gh: number, dir = -1, layer: 0 | 1 | 2 = 0) {
  for (let i = 0; i < H.bits.length; i++) {
    const front = i % 4 === 0
    if ((layer === 1 && front) || (layer === 2 && !front)) continue
    const b = H.bits[i]
    const p = hit(b.col)
    if (p <= 0) continue
    const near = layer === 2 ? 1.3 : 1
    const e = 1 - Math.pow(1 - Math.min(1, p * 1.3), 2)
    const bx = x + b.x * H.w - dir * b.vx * H.w * 1.1 * near * e, by = y + b.y * H.h + b.vy * H.h * 0.6 * near * e + gh * 1.8 * near * p * p
    const s = b.s * H.w * 0.026 * near
    ctx.save(); ctx.globalAlpha = Math.max(0, 1 - p * 0.8)
    ctx.translate(bx, by); ctx.rotate(b.vr * p)
    if (b.kind === 0) { ctx.fillStyle = '#5a4330'; ctx.fillRect(-s * 2, -s * 0.25, s * 4, s * 0.5); ctx.fillStyle = 'rgba(255,230,190,.25)'; ctx.fillRect(-s * 2, -s * 0.25, s * 4, 1) }
    else if (b.kind === 1) { ctx.fillStyle = '#26221f'; ctx.beginPath(); ctx.ellipse(0, 0, s * 0.9, s * 0.5, 0, Math.PI, 0); ctx.fill() }
    else if (b.kind === 2) { ctx.fillStyle = 'rgba(200,210,214,.45)'; ctx.beginPath(); ctx.moveTo(0, -s * 0.7); ctx.lineTo(s * 0.4, s * 0.5); ctx.lineTo(-s * 0.3, s * 0.3); ctx.closePath(); ctx.fill() }
    else { ctx.fillStyle = '#7a6048'; ctx.fillRect(-s * 0.3, -s * 0.15, s * 0.6, s * 0.3) }
    ctx.restore()
  }
}

/** 每一欄被打到的瞬間炸開的塵土團（畫在碎片前面，越滾越大、越淡），再加一陣細碎的灰點噴出去 */
export function drawHouseDust(ctx: Ctx, H: House, x: number, y: number, hit: (col: number) => number, dir = -1) {
  for (const f of H.puffs) {
    const p = hit(f.col)
    if (p <= 0 || p > 1.6) continue
    const e = 1 - Math.pow(1 - Math.min(1, p / 1.2), 2.5)
    const cx = x + f.x * H.w - dir * f.vx * H.w * 0.9 * e, cy = y + f.y * H.h + f.vy * H.h * 0.8 * e
    const r = H.w * f.r * (0.35 + e * 1.6)
    const a = (p < 0.08 ? p / 0.08 : 1) * Math.max(0, 1 - p / 1.6) * 0.75
    const c0 = f.dark > 0.5 ? '96,80,62' : '150,132,108'
    const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, r)
    g.addColorStop(0, `rgba(${c0},${a})`); g.addColorStop(0.55, `rgba(${c0},${a * 0.5})`); g.addColorStop(1, `rgba(${c0},0)`)
    ctx.fillStyle = g; ctx.fillRect(cx - r, cy - r, r * 2, r * 2)
  }
  // 細灰點：被打到的那一刻像霰彈一樣噴出
  const rr = rng(9)
  ctx.fillStyle = 'rgba(60,46,34,.8)'
  for (let i = 0; i < 260; i++) {
    const col = rr(), p = hit(col), vx = 0.6 + rr() * 2.2, vy = -(rr() * 1.2), y0 = rr()
    if (p <= 0 || p > 0.9) { rr(); continue }
    const sz = 0.8 + rr() * 2.2
    ctx.globalAlpha = Math.max(0, 1 - p / 0.9)
    ctx.fillRect(x + col * H.w - dir * vx * H.w * p, y + y0 * H.h + vy * H.h * p + H.h * 1.2 * p * p, sz, sz)
  }
  ctx.globalAlpha = 1
}
