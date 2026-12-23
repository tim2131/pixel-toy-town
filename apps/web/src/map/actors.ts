// 地圖上會自己動的角色：大道上的車（遇到人偶會停）、人行道上散步的路人、廣場的鴿子
import { OUT, r, type Ctx } from './paint'
import { GUIDES, T, W, H } from './town'

export interface Car { lane: 'e' | 'w' | 's' | 'n'; pos: number; speed: number; color: string; wait: number; off: number; jam?: number }
interface Npc { x0: number; y0: number; x1: number; y1: number; p: number; dir: 1 | -1; speed: number; hair: string; shirt: string }

export type Facing = 'left' | 'right' | 'up' | 'down'
export const LANES = { w: 20.5 * T, e: 22.6 * T, s: 30.5 * T, n: 32.6 * T }
export function makeActors() {
  const cars: Car[] = [
    { lane: 'e', pos: 4 * T, speed: 0.06, color: '#ff4fa3', wait: 0, off: 0 }, { lane: 'e', pos: 40 * T, speed: 0.05, color: '#4ff0e0', wait: 0, off: 0 },
    { lane: 'w', pos: 50 * T, speed: 0.055, color: '#ffd23f', wait: 0, off: 0 }, { lane: 'w', pos: 18 * T, speed: 0.065, color: '#7c3aed', wait: 0, off: 0 },
    { lane: 's', pos: 3 * T, speed: 0.05, color: '#f97316', wait: 0, off: 0 }, { lane: 'n', pos: 36 * T, speed: 0.06, color: '#e9ecef', wait: 0, off: 0 },
  ]
  const npcs: Npc[] = [
    { x0: 38, y0: 18.6, x1: 60, y1: 18.6, p: 0.2, dir: 1, speed: 0.00006, hair: '#3a2416', shirt: '#4ff0e0' },
    { x0: 38, y0: 24.6, x1: 62, y1: 24.6, p: 0.7, dir: -1, speed: 0.00005, hair: '#ffd23f', shirt: '#ff4fa3' },
    { x0: 28.6, y0: 27, x1: 28.6, y1: 40, p: 0.4, dir: 1, speed: 0.00007, hair: '#111', shirt: '#7cf29c' },
    { x0: 35.4, y0: 2, x1: 35.4, y1: 15, p: 0.1, dir: 1, speed: 0.00006, hair: '#7a3a1a', shirt: '#facc15' },
    { x0: 40, y0: 38.5, x1: 56, y1: 38.5, p: 0.5, dir: 1, speed: 0.00005, hair: '#c084fc', shirt: '#fff2f8' },
  ]
  return { cars, npcs }
}
export type Actors = ReturnType<typeof makeActors>

/**
 * 怪獸踩裂的路面（CHASM，第 10～16 欄、第 19～22 列）把兩條橫向車道都截斷了，
 * 車子要在裂縫前慢慢切到最下面那一列（第 23 列）繞過去，變成單線道，兩個方向輪流通過。
 */
const DETOUR = { x0: 8.2 * T, x1: 10.2 * T, x2: 17.8 * T, x3: 19.8 * T, y: 23.5 * T }
const smooth = (u: number) => { const v = Math.min(1, Math.max(0, u)); return v * v * (3 - 2 * v) }
/** 橫向車道在某個車身中心位置的實際高度（繞過裂縫時往下切） */
function laneY(lane: Car['lane'], pos: number) {
  const base = LANES[lane]
  if (lane !== 'e' && lane !== 'w') return base
  const cx = pos - 17
  const k = cx < DETOUR.x1 ? smooth((cx - DETOUR.x0) / (DETOUR.x1 - DETOUR.x0)) : smooth((DETOUR.x3 - cx) / (DETOUR.x3 - DETOUR.x2))
  return base + (DETOUR.y - base) * k
}
/** 單線道（繞道）範圍：車身碰到這裡就算在繞道裡 */
export const ONE_LANE = { x0: DETOUR.x0 - 13, x1: DETOUR.x3 + 13 }
const inOneLane = (c: Car, pos = c.pos) => (c.lane === 'e' || c.lane === 'w') && pos - 4 > ONE_LANE.x0 && pos - 30 < ONE_LANE.x1

/** 車身的範圍（地圖像素）：橫向車道寬 26 高 14，縱向相反 */
export function carBox(lane: Car['lane'], pos: number, off = 0) {
  const ly = off ? Math.min(laneY(lane, pos) + off, horizontal(lane) ? 376.5 : 536.5) : laneY(lane, pos)
  return lane === 'e' || lane === 'w'
    ? { x0: pos - 30, x1: pos - 4, y0: ly - 7, y1: ly + 7 }
    : { x0: ly - 7, x1: ly + 7, y0: pos - 30, y1: pos - 4 }
}
export type Box = ReturnType<typeof carBox>
export const boxOf = (c: Car) => carBox(c.lane, c.pos, c.off)
export const hit = (a: Box, b: Box) => a.x0 < b.x1 && a.x1 > b.x0 && a.y0 < b.y1 && a.y1 > b.y0
/**
 * 紅綠燈：東西向（橫向車道）和南北向（縱向車道）輪流走。
 * 一輪 14 秒：東西向綠燈 5 秒 → 黃燈 1.5 秒 → 全紅 0.5 秒（讓路口淨空）→ 南北向綠燈 5 秒 → 黃燈 1.5 秒 → 全紅 0.5 秒。
 * 地圖上畫的燈號和車子看的是同一個時間（同一個函式），燈怎麼亮、車就怎麼走。
 */
export const SIGNAL_CYCLE = 14000
export function signal(t: number, horiz: boolean): 'g' | 'y' | 'r' {
  const v = ((t - (horiz ? 0 : SIGNAL_CYCLE / 2)) % SIGNAL_CYCLE + SIGNAL_CYCLE) % SIGNAL_CYCLE
  return v < 5000 ? 'g' : v < 6500 ? 'y' : 'r'
}
/** 大道十字路口（兩條橫向車道 × 兩條縱向車道交會的方塊） */
const CROSS: Box = { x0: LANES.s - 10, x1: LANES.n + 10, y0: LANES.w - 10, y1: LANES.e + 10 }
/**
 * 停止線：斑馬線外緣（橫向大道的斑馬線在第 28–29、34–35 欄；縱向大道在第 18–19、24–25 列）。
 * 紅燈、黃燈時車頭停在斑馬線前面，不會壓在斑馬線上，也不會開到紅綠燈旁邊。
 */
export const ZONE_H: Box = { x0: 28 * T - 2, x1: 36 * T + 2, y0: 20 * T - 2, y1: 24 * T + 2 }
export const ZONE_V: Box = { x0: 30 * T - 2, x1: 34 * T + 2, y0: 18 * T - 2, y1: 26 * T + 2 }
/** 這條車道一圈多長（車子開到底會從另一頭再出現） */
export const laneSpan = (l: Car['lane']) => (horizontal(l) ? W * T : H * T) + 60
export const horizontal = (l: Car['lane']) => l === 'e' || l === 'w'
const zoneOf = (l: Car['lane']) => (horizontal(l) ? ZONE_H : ZONE_V)

/**
 * 推進一格。車子跟真的一樣守規矩，但永遠不會擋住使用者：
 * - 人偶在車頭前方或站在車身範圍內：車子停下來等（人偶可以自由穿越馬路）
 * - 同車道前面有車：保持車距跟在後面，不會互相穿過去
 * - 十字路口：看紅綠燈，紅燈、黃燈停在斑馬線前，綠燈才走；已經過了停止線的車會先開出去
 */
/** 前面有停著的車：往旁邊讓這麼多像素開過去（橫向車道往下讓、縱向車道往右讓，都還在馬路上，也不會碰到隔壁車道） */
export const DODGE = 15
/**
 * 停了這些車之後，四條車道是不是都還過得去（不會把路塞死）。
 * 沿著車道走一遍：每個位置看「直走」和「往旁邊讓」哪個過得去，換邊需要一小段兩邊都空的路。
 */
export function lanesOpen(parked: Box[]) {
  return (['e', 'w', 's', 'n'] as const).every((l) => {
    const span = laneSpan(l), back = l === 'w' || l === 'n'
    let a = true, b = false, both = 0
    for (let i = 0; i <= span; i += 2) {
      const pos = back ? span - i : i
      const fa = !parked.some((p) => hit(carBox(l, pos), p)), fb = !parked.some((p) => hit(carBox(l, pos, DODGE), p))
      a = a && fa; b = b && fb; both = fa && fb ? both + 2 : 0
      if (both >= 36 && (a || b)) { a = true; b = true }
      if (!a && !b) return false
    }
    return true
  })
}
/** block：會擋路的東西（車子停下來等）；parked：停著的車（繞過去，繞不過才等）；mine：玩家開的車；slow：有人站在路邊的範圍（車子慢慢開過，才來得及開車門） */
export function updateActors(a: Actors, dt: number, block: Box[], t = 0, slow: Box | null = null, parked: Box[] = [], mine: Box | null = null): Car[] {
  // 玩家的車在裂縫旁的單線道裡：還沒進去的車先在外面等，已經在裡面、跟他面對面的車倒車讓路（不會兩邊卡死）
  const mineIn = !!mine && mine.x1 > ONE_LANE.x0 && mine.x0 < ONE_LANE.x1 && mine.y1 > 20 * T && mine.y0 < 24 * T
  for (const c of a.cars) {
    const horiz = horizontal(c.lane)
    const len = laneSpan(c.lane)
    const dirSign = c.lane === 'e' || c.lane === 's' ? 1 : -1
    const step = dirSign * c.speed * dt * (slow && hit(boxOf(c), slow) ? 0.35 : 1)
    const nextPos = (c.pos + step + len) % len
    // 前面有停著的車：沿著車道往前看 60 像素，直走和往旁邊讓哪個過得去就走哪個；方向盤慢慢打，不會瞬間橫移
    const run = (off: number) => { for (let d = 0; d <= 60; d += 5) { const b = carBox(c.lane, c.pos + dirSign * d, off); if (parked.some((p) => hit(b, p))) return d } return 99 }
    const r0 = parked.length ? run(0) : 99, goal = r0 === 99 || r0 >= run(DODGE) ? 0 : DODGE
    if (goal !== c.off) {
      const m = 0.035 * dt, off = goal > c.off ? Math.min(goal, c.off + m) : Math.max(goal, c.off - m), nb = carBox(c.lane, c.pos, off)
      if (!parked.some((p) => hit(nb, p)) && !block.some((b) => hit(nb, b))) c.off = off
    }
    const nextBox = carBox(c.lane, nextPos, c.off)
    // 車頭前方這一段有人偶、人偶開的車或被拉下車的人：停下來等；停著的車只要不碰到就好（正在繞過去）
    const now = boxOf(c)
    const zone: Box = horiz ? { x0: dirSign > 0 ? now.x1 : now.x0 - 35, x1: dirSign > 0 ? now.x1 + 35 : now.x0, y0: now.y0, y1: now.y1 } : { x0: now.x0, x1: now.x1, y0: dirSign > 0 ? now.y1 : now.y0 - 35, y1: dirSign > 0 ? now.y1 + 35 : now.y0 }
    // （停著的車容許 1 像素的擦邊，轉進繞道時才不會差一點點就卡住）
    const jam = parked.some((p) => hit(nextBox, { x0: p.x0 + 1, x1: p.x1 - 1, y0: p.y0 + 1, y1: p.y1 - 1 }))
    c.jam = jam ? (c.jam ?? 0) + dt : 0
    let stop = jam || block.some((b) => hit(zone, b) || hit(nextBox, b))
    if (mineIn && !inOneLane(c) && inOneLane(c, nextPos)) stop = true
    if (stop && mineIn && inOneLane(c) && hit(zone, mine!)) {
      const back = (c.pos - dirSign * c.speed * 1.4 * dt + len) % len, bb = carBox(c.lane, back, c.off)
      if (c.wait > 700 && !a.cars.some((o) => o !== c && hit(boxOf(o), bb)) && !parked.some((p) => hit(p, bb)) && !block.some((b) => b !== mine && hit(b, bb))) c.pos = back
      c.wait += dt; continue
    }
    // 同車道前車：保持至少 8px 車距
    if (!stop) for (const o of a.cars) {
      if (o === c || o.lane !== c.lane) continue
      const d = dirSign > 0 ? (o.pos - c.pos + len) % len : (c.pos - o.pos + len) % len
      if (d > 0 && d < 34) { stop = true; break }
    }
    // 十字路口：車頭還沒過停止線、下一步就要壓到斑馬線 → 看自己方向的燈：不是綠燈就停在斑馬線前（黃燈也停，這些車開得慢）；
    // 綠燈時另一個方向還有車在路口或斑馬線上沒開出去，也先等它過
    const Z = zoneOf(c.lane)
    if (!stop && !hit(boxOf(c), Z) && hit(nextBox, Z)) {
      if (signal(t, horiz) !== 'g') stop = true
      else for (const o of a.cars) if (horizontal(o.lane) !== horiz && (hit(boxOf(o), CROSS) || hit(boxOf(o), zoneOf(o.lane)))) { stop = true; break }
    }
    // 繞過裂縫的單線道：自己還沒進去、下一步會進去，而裡面有對向的車 → 在外面等
    if (!stop && !inOneLane(c) && inOneLane(c, nextPos)) {
      for (const o of a.cars) if (o !== c && horizontal(o.lane) && o.lane !== c.lane && inOneLane(o)) { stop = true; break }
    }
    // 單線道裡兩個方向的車互相保持距離（極少數同時進入的情況）
    if (!stop && inOneLane(c, nextPos)) {
      for (const o of a.cars) if (o !== c && horizontal(o.lane) && o.lane !== c.lane && hit(boxOf(o), nextBox)) { stop = true; break }
    }
    // （路口讓車只在「還沒進路口」時判斷，已經在路口裡的車會先開出去，不會兩邊互等卡死）
    if (stop) { c.wait += dt; continue }
    c.wait = 0
    c.pos = nextPos
  }
  // 真的繞不過去的（極少數）：等 12 秒就離開，回傳給上層從別的地方再開一輛進來
  const quit = a.cars.filter((c) => (c.jam ?? 0) > 12000)
  for (const c of quit) a.cars.splice(a.cars.indexOf(c), 1)
  for (const n of a.npcs) {
    n.p += n.dir * n.speed * dt
    if (n.p > 1) { n.p = 1; n.dir = -1 } else if (n.p < 0) { n.p = 0; n.dir = 1 }
  }
  return quit
}

/** 這一格（地圖格座標）有沒有被車身佔住：人偶不能穿過車子，撞到車就停下來 */
export function carOnTile(a: Actors, tx: number, ty: number) {
  const tile: Box = { x0: tx * T + 2, x1: tx * T + 14, y0: ty * T + 2, y1: ty * T + 14 }
  return a.cars.some((c) => hit(boxOf(c), tile))
}

/** 車頭燈：短、窄、往前淡出的光錐 */
function beam(g: Ctx, x: number, y: number, dx: number, dy: number) {
  const L = 30, ex = x + dx * L, ey = y + dy * L
  const gr = g.createLinearGradient(x, y, ex, ey)
  gr.addColorStop(0, 'rgba(255,244,200,.22)'); gr.addColorStop(1, 'rgba(255,244,200,0)')
  g.fillStyle = gr; g.beginPath()
  if (dx) { g.moveTo(x, y - 4); g.lineTo(ex, y - 9); g.lineTo(ex, y + 9); g.lineTo(x, y + 4) } else { g.moveTo(x - 4, y); g.lineTo(x - 9, ey); g.lineTo(x + 9, ey); g.lineTo(x + 4, y) }
  g.fill()
}

/** 畫一輛車（cx、cy 是車身中心）；mine 是玩家開的：擋風玻璃裡看得到粉紅帽子 */
export function drawCar(g: Ctx, cx: number, cy: number, f: Facing, color: string, lights: boolean, mine = false) {
  if (f === 'left' || f === 'right') {
    const x = Math.round(cx) - 13, y = Math.round(cy) - 7, e = f === 'right'
    r(g, x, y, 26, 14, OUT); r(g, x + 1, y + 1, 24, 12, color); r(g, x + 7, y + 2, 11, 10, 'rgba(20,24,50,.85)'); r(g, x + 8, y + 3, 4, 2, 'rgba(255,255,255,.5)')
    if (mine) { r(g, x + (e ? 11 : 9), y + 4, 5, 6, '#f2c9a0'); r(g, x + (e ? 10 : 9), y + 4, 6, 3, '#ff4fa3') }
    const front = e ? x + 24 : x, back = e ? x : x + 24
    r(g, front, y + 2, 2, 3, '#fff7c2'); r(g, front, y + 9, 2, 3, '#fff7c2'); r(g, back, y + 2, 2, 3, '#ff4766'); r(g, back, y + 9, 2, 3, '#ff4766')
    if (lights) beam(g, e ? x + 26 : x, y + 7, e ? 1 : -1, 0)
  } else {
    const x = Math.round(cx) - 7, y = Math.round(cy) - 13, d = f === 'down'
    r(g, x, y, 14, 26, OUT); r(g, x + 1, y + 1, 12, 24, color); r(g, x + 2, y + 7, 10, 11, 'rgba(20,24,50,.85)')
    if (mine) { r(g, x + 4, y + 9, 6, 6, '#f2c9a0'); r(g, x + 4, y + (d ? 9 : 11), 6, 4, '#ff4fa3') }
    const front = d ? y + 24 : y, back = d ? y : y + 24
    r(g, x + 2, front, 3, 2, '#fff7c2'); r(g, x + 9, front, 3, 2, '#fff7c2'); r(g, x + 2, back, 3, 2, '#ff4766'); r(g, x + 9, back, 3, 2, '#ff4766')
    if (lights) beam(g, x + 7, d ? y + 26 : y, 0, d ? 1 : -1)
  }
}

export function drawActors(g: Ctx, a: Actors, t: number, night: boolean) {
  for (const c of a.cars) {
    const b = boxOf(c)
    drawCar(g, (b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2, ({ e: 'right', w: 'left', s: 'down', n: 'up' } as const)[c.lane], c.color, night)
  }
  for (const n of a.npcs) {
    const x = Math.round((n.x0 + (n.x1 - n.x0) * n.p) * T), y = Math.round((n.y0 + (n.y1 - n.y0) * n.p) * T)
    const step = Math.floor(t / 180) % 2
    r(g, x + 2, y + 12, 8, 2, 'rgba(0,0,0,.3)')
    r(g, x + 3, y, 6, 6, OUT); r(g, x + 4, y + 1, 4, 4, '#f2c9a0'); r(g, x + 3, y, 6, 2, n.hair)
    r(g, x + 2, y + 6, 8, 5, OUT); r(g, x + 3, y + 6, 6, 4, n.shirt)
    r(g, x + 3 + step, y + 11, 2, 2, OUT); r(g, x + 7 - step, y + 11, 2, 2, OUT)
  }
  // 廣場的鴿子（偶爾跳一下）
  for (let i = 0; i < 3; i++) {
    const hop = Math.floor(t / 700 + i) % 5 === 0 ? 1 : 0
    const x = 36 * T + 20 + i * 7, y = 19 * T + 4 - hop
    r(g, x, y, 4, 3, OUT); r(g, x + 1, y + 1, 2, 1, '#9aa3b8'); r(g, x + 3, y, 1, 1, '#f97316')
  }
}

/** 館員的服裝（依館別）：帽子、衣服、褲子、配件 */
const LOOK = {
  kaiju: { hat: '#4a5236', hatTop: '#5f6a44', shirt: '#8a7a52', pants: '#4a4232', acc: '#d1352b' },   // 防空隊員：鋼盔、卡其制服、紅臂章
  mecha: { hat: '#f5c84a', hatTop: '#ffe08a', shirt: '#f97316', pants: '#c2560f', acc: '#9aa3b8' },   // 整備員：安全帽、橘色連身服、扳手
  space: { hat: '#e9ecef', hatTop: '#4ff0e0', shirt: '#f4f1e8', pants: '#c9ced6', acc: '#3b82f6' },   // 地勤：白色帽子與制服、藍色胸章
  gacha: { hat: '#ff4fa3', hatTop: '#ffb3e8', shirt: '#fff2f8', pants: '#ff8cc6', acc: '#ffd23f' },   // 糖果店員：粉紅髮帶與圍裙
} as const

/** 各館門口的館員，頭上的驚嘆號對話框會上下跳；靠近時面向人偶 */
export function drawGuides(g: Ctx, t: number, player: { x: number; y: number }) {
  for (const p of GUIDES) {
    const L = LOOK[p.hall], x = p.x * T + 2, y = p.y * T + 1
    const faceLeft = player.x < p.x
    // 影子
    r(g, x + 1, y + 13, 10, 2, 'rgba(0,0,0,.3)')
    // 頭與帽子
    r(g, x + 2, y + 1, 8, 7, OUT); r(g, x + 3, y + 2, 6, 5, '#f2c9a0')
    r(g, x + 2, y, 8, 3, OUT); r(g, x + 3, y + 1, 6, 2, L.hat); r(g, x + 4, y + 1, 4, 1, L.hatTop)
    r(g, faceLeft ? x + 4 : x + 7, y + 4, 1, 1, OUT)
    // 身體、配件、腿
    r(g, x + 1, y + 7, 10, 5, OUT); r(g, x + 2, y + 8, 8, 3, L.shirt); r(g, faceLeft ? x + 7 : x + 3, y + 8, 2, 2, L.acc)
    r(g, x + 3, y + 11, 6, 2, OUT); r(g, x + 4, y + 11, 4, 1, L.pants)
    // 驚嘆號對話框（上下跳）
    const bob = Math.round(Math.sin(t / 260 + p.x) * 1.5)
    const bx = x + 3, by = y - 12 + bob
    r(g, bx - 1, by - 1, 8, 10, OUT); r(g, bx, by, 6, 8, '#fff7c2'); r(g, bx + 2, by + 8, 2, 2, OUT)
    r(g, bx + 2, by + 1, 2, 4, '#e0a420'); r(g, bx + 2, by + 6, 2, 1, '#e0a420')
  }
}
