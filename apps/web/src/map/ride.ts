// 首頁彩蛋：按 F 開車門把駕駛拉下來、開走他的車；騎路邊的腳踏車
// - 汽車：用像素座標自由開，只能待在馬路上（車身任何一角都不能碰到人行道、建築、裂縫、別的車、被拉下車的人）
// - 停好的車、腳踏車會留在原地：進館再出來、換頁再回來、重新整理都還在（同一個分頁）
// - 腳踏車：跟走路一樣一格一格走，只是比較快；停車時放在旁邊的空格，不能停在馬路上、也不會把路堵死
import { boxOf, carBox, drawCar, hit, lanesOpen, laneSpan, makeActors, type Actors, type Box, type Car, type Facing, ONE_LANE, ZONE_H, ZONE_V } from './actors'
import { bikeSpots, findPath, groundAt, H, isChasm, setBlock, T, W, walkable, doorsReachable, doorAt, type BikeSpot } from './town'
import { OUT, r, type Ctx } from './paint'
import type { Dir } from '../pixel/sprites'

/** 一輛可以開的車：cx、cy 是車身中心（地圖像素） */
export interface Ride { cx: number; cy: number; f: Facing; v: number; color: string; lane: Car['lane']; speed: number; idle: number; bump: number; ox?: number; oy?: number }
/** 被拉下車的駕駛 */
interface Victim { x: number; y: number; t: number; hair: string; shirt: string; path: { x: number; y: number }[]; dir: Dir; gone: number; mark: 1 | -1 }
interface Jack { car: Ride; t: number; side: 1 | -1; pulled: boolean; from: { x: number; y: number } }
interface Puff { x: number; y: number; t: number }
export interface RideState { mode: 'walk' | 'jack' | 'car' | 'bike'; car: Ride | null; jack: Jack | null; parked: Ride[]; victims: Victim[]; puffs: Puff[]; bikes: BikeSpot[]; bike: BikeSpot | null; lost: Lost[]; spawn: number }
/** 被開走的車留下的空缺：從地圖外面再開一輛進來，路上的車才不會越來越少 */
interface Lost { lane: Car['lane']; speed: number; color: string }
export type ActionKind = 'car' | 'parked' | 'bike' | 'exit-car' | 'exit-bike'

export const WALK_MS = 150
export const BIKE_MS = 95           // 騎車一格的時間（走路 150）
const CAR_MAX = 0.215               // 汽車最高速（像素／毫秒）：走路 0.107 的兩倍
const CAR_ACC = 0.00055, CAR_BRAKE = 0.0011
const REACH = 25                    // 離車身這麼近就能開車門（站在人行道邊就碰得到最外側的車道）
const OPEN = 260, PULL = 420, ENTER = 380
const SIT = 1000, MAD = 3600, COOL = 1100   // 被拉下車的人：坐著、氣得跳腳到什麼時候、走掉後多久氣消
const PAINT = ['#ff4fa3', '#4ff0e0', '#ffd23f', '#7c3aed', '#f97316', '#e9ecef', '#7cf29c', '#5ab0ff']
const PEOPLE = [['#3a2416', '#4a7fd8'], ['#111111', '#e8434f'], ['#7a3a1a', '#7cf29c'], ['#d9d4e0', '#ffb347']] as const

export function makeRide(): RideState {
  const bikes = bikeSpots()
  for (const b of bikes) setBlock(b.x, b.y, true)
  return { mode: 'walk', car: null, jack: null, parked: [], victims: [], puffs: [], bikes, bike: null, lost: [], spawn: 0 }
}

/* ------------------------------------------------------------ 形狀與碰撞 */
const isH = (f: Facing) => f === 'left' || f === 'right'
export const rideBox = (cx: number, cy: number, f: Facing): Box => (isH(f) ? { x0: cx - 13, x1: cx + 13, y0: cy - 7, y1: cy + 7 } : { x0: cx - 7, x1: cx + 7, y0: cy - 13, y1: cy + 13 })
const manBox = (x: number, y: number): Box => ({ x0: x - 6, x1: x + 6, y0: y - 6, y1: y + 7 })
/** 這一格是不是汽車能開的路面 */
export function drivable(tx: number, ty: number) {
  if (tx < 1 || ty < 1 || tx > W - 2 || ty > H - 2) return false
  const g = groundAt(tx, ty)
  return (g === 'road' || g === 'cross') && !isChasm(tx, ty) && walkable(tx, ty)
}
function onRoad(b: Box) {
  const e = 1   // 容許 1 像素，貼著路邊開不會卡住
  for (let y = Math.floor((b.y0 + e) / T); y <= Math.floor((b.y1 - e - 0.01) / T); y++) for (let x = Math.floor((b.x0 + e) / T); x <= Math.floor((b.x1 - e - 0.01) / T); x++) if (!drivable(x, y)) return false
  return true
}
const others = (s: RideState, a: Actors, self: Ride | null) => [...a.cars.map((c) => boxOf(c)), ...s.parked.filter((p) => p !== self).map((p) => rideBox(p.cx, p.cy, p.f)), ...s.victims.map((v) => manBox(v.x, v.y))]
const free = (b: Box, block: Box[]) => onRoad(b) && !block.some((o) => hit(b, o))

/** 停著的車：車流會繞過去。玩家開著車停在路中間一陣子，也當成停著的車 */
export const parkedBoxes = (s: RideState): Box[] => [...s.parked, ...(s.car && s.car.idle > 1500 ? [s.car] : [])].map((p) => rideBox(p.cx, p.cy, p.f))
/** 玩家開的車（車流用） */
export const myBox = (s: RideState): Box | null => (s.car ? rideBox(s.car.cx, s.car.cy, s.car.f) : null)
/** 給車流用的障礙物（停下來等）：玩家（走路或車身）、正在被開門的車、被拉下車的人 */
export function obstacles(s: RideState, px: number, py: number): Box[] {
  const me = s.car ? (s.car.idle > 1500 ? [] : [rideBox(s.car.cx, s.car.cy, s.car.f)]) : [{ x0: px + 1, x1: px + 15, y0: py + 1, y1: py + 15 }]
  return [...me, ...(s.jack ? [rideBox(s.jack.car.cx, s.jack.car.cy, s.jack.car.f)] : []), ...s.victims.map((v) => manBox(v.x, v.y))]
}
/** 人站著不動時，旁邊碰得到的車會慢慢開過 */
export const slowZone = (s: RideState, px: number, py: number, moving: boolean): Box | null => (s.mode === 'walk' && !moving ? { x0: px + 8 - REACH, x1: px + 8 + REACH, y0: py + 8 - REACH, y1: py + 8 + REACH } : null)
/** 人要走到這一格時，有沒有停著的車擋住 */
export const rideOnTile = (s: RideState, tx: number, ty: number) => { const t: Box = { x0: tx * T + 2, x1: tx * T + 14, y0: ty * T + 2, y1: ty * T + 14 }; return s.parked.some((p) => hit(rideBox(p.cx, p.cy, p.f), t)) }

/* ------------------------------------------------------------ 現在按 F 會做什麼 */
const gap = (b: Box, x: number, y: number) => Math.hypot(Math.max(b.x0 - x, 0, x - b.x1), Math.max(b.y0 - y, 0, y - b.y1))
function nearestCar(s: RideState, a: Actors, x: number, y: number) {
  let best: { d: number; car?: Car; ride?: Ride } | null = null
  for (const p of s.parked) { const d = gap(rideBox(p.cx, p.cy, p.f), x, y); if (d <= REACH && (!best || d < best.d)) best = { d, ride: p } }
  for (const c of a.cars) {
    const b = boxOf(c); if (b.x0 < T || b.x1 > (W - 1) * T || b.y0 < T || b.y1 > (H - 1) * T) continue   // 正要開出地圖的車不算
    const d = gap(b, x, y); if (d <= REACH && (!best || d < best.d)) best = { d, car: c }
  }
  return best
}
const bikeNear = (s: RideState, tx: number, ty: number) => s.bikes.find((b) => Math.abs(b.x - tx) + Math.abs(b.y - ty) === 1)
/** 車和腳踏車都在旁邊時，選比較近的那個（隔壁格的腳踏車離人偶 8 像素） */
function pick(s: RideState, a: Actors, tx: number, ty: number) {
  const car = nearestCar(s, a, tx * T + 8, ty * T + 8), bike = bikeNear(s, tx, ty)
  return bike && (!car || car.d > 8) ? { car: null, bike } : { car, bike: null }
}
export function actionAt(s: RideState, a: Actors, tx: number, ty: number): ActionKind | null {
  if (s.mode === 'jack') return null
  if (s.mode === 'car') return 'exit-car'
  if (s.mode === 'bike') return 'exit-bike'
  const { car, bike } = pick(s, a, tx, ty)
  return car ? (car.ride ? 'parked' : 'car') : bike ? 'bike' : null
}

/* ------------------------------------------------------------ 上車、下車 */
/** 開車門：車子從車流裡拿出來，開始「開門 → 拉人 → 上車」的動畫 */
export function startJack(s: RideState, a: Actors, tx: number, ty: number, px = tx * T + 8, py = ty * T + 8): 'jack' | 'parked' | null {
  const n = nearestCar(s, a, tx * T + 8, ty * T + 8); if (!n) return null
  if (n.ride) {
    s.parked = s.parked.filter((p) => p !== n.ride); n.ride.v = 0
    s.jack = { car: n.ride, t: OPEN + PULL, side: sideOf(n.ride, px, py), pulled: true, from: { x: px, y: py } }; s.mode = 'jack'
    return 'parked'
  }
  const c = n.car!; const b = boxOf(c)
  a.cars.splice(a.cars.indexOf(c), 1)
  s.lost.push({ lane: c.lane, speed: c.speed, color: PAINT[(PAINT.indexOf(c.color) + 3) % PAINT.length] }); s.spawn = 0
  const car: Ride = { cx: (b.x0 + b.x1) / 2, cy: (b.y0 + b.y1) / 2, f: ({ e: 'right', w: 'left', s: 'down', n: 'up' } as const)[c.lane], v: 0, color: c.color, lane: c.lane, speed: c.speed, idle: 0, bump: 0 }
  s.jack = { car, t: 0, side: sideOf(car, px, py), pulled: false, from: { x: px, y: py } }; s.mode = 'jack'
  return 'jack'
}
const sideOf = (c: Ride, px: number, py: number): 1 | -1 => (isH(c.f) ? (py < c.cy ? -1 : 1) : (px < c.cx ? -1 : 1))
/** 車門外的位置（人站在這裡開門） */
const doorPos = (c: Ride, side: 1 | -1) => (isH(c.f) ? { x: c.cx, y: c.cy + side * 13 } : { x: c.cx + side * 13, y: c.cy })
/** 駕駛被拉出來後坐在哪裡：車門外再過去一點、站得住人、沒有車的地方 */
function landing(s: RideState, a: Actors, c: Ride, side: 1 | -1) {
  const d = doorPos(c, side), block = [...a.cars.map((o) => boxOf(o)), ...s.parked.map((p) => rideBox(p.cx, p.cy, p.f)), rideBox(c.cx, c.cy, c.f)]
  const along = isH(c.f) ? [1, 0] : [0, 1], out = isH(c.f) ? [0, side] : [side, 0]
  let fall = { x: d.x + along[0] * 15, y: d.y + along[1] * 15 }
  for (const o of [4, 10, 0, 16]) for (const k of [-15, 15, -22, 22]) {
    const x = d.x + along[0] * k + out[0] * o, y = d.y + along[1] * k + out[1] * o
    if (!walkable(Math.floor(x / T), Math.floor(y / T)) || block.some((b) => hit(b, manBox(x, y)))) continue
    return { x, y }
  }
  if (!walkable(Math.floor(fall.x / T), Math.floor(fall.y / T))) fall = { x: d.x, y: d.y }
  return fall
}
/** 氣到走掉的路線：先走回最近的人行道，再沿著人行道往離車子遠的方向走一段（不穿越馬路） */
function stormOff(x: number, y: number, c: Ride) {
  const first = sidewalkFrom(x, y), ax = Math.floor(first.x / T), ay = Math.floor(first.y / T)
  let best: { x: number; y: number }[] = [], score = -1
  for (let dy = -3; dy <= 3; dy++) for (let dx = -10; dx <= 10; dx++) {
    const tx = ax + (isH(c.f) ? dx : dy), ty = ay + (isH(c.f) ? dy : dx)
    if (Math.abs(dx) < 4 || !walkable(tx, ty) || groundAt(tx, ty) !== 'walk') continue
    const far = Math.hypot(tx * T + 8 - c.cx, ty * T + 8 - c.cy)
    if (far <= score) continue
    const path = findPath(ax, ay, tx, ty)
    if (!path.length || path.length > 14 || path.some((p) => { const g = groundAt(p.x, p.y); return g === 'road' || g === 'cross' })) continue
    best = path; score = far
  }
  return [first, ...best.map((p) => ({ x: p.x * T + 8, y: p.y * T + 8 }))]
}
/** 走到最近的人行道 */
function sidewalkFrom(x: number, y: number) {
  const cx = Math.floor(x / T), cy = Math.floor(y / T)
  for (let q = 1; q < 6; q++) for (let dy = -q; dy <= q; dy++) for (let dx = -q; dx <= q; dx++) {
    if (Math.max(Math.abs(dx), Math.abs(dy)) !== q || !walkable(cx + dx, cy + dy)) continue
    const g = groundAt(cx + dx, cy + dy); if (g === 'walk' || g === 'lot') return { x: (cx + dx) * T + 8, y: (cy + dy) * T + 8 }
  }
  return { x, y }
}
/**
 * 停車的位置：車身擺正、一律先靠到最外側的路邊停車線，前後排成一列，中間留給其他車開（不會東一台西一台要左閃右閃）；
 * 路邊滿了才停內側。斑馬線、路口、裂縫旁的單線道盡量不停。任何位置都要讓四條車道全程過得去；附近都不行就回傳 null（這裡不能下車）
 */
function parkSpot(s: RideState, a: Actors, c: Ride): { cx: number; cy: number; f: Facing } | null {
  const onH = c.cy > 20 * T && c.cy < 24 * T, onV = c.cx > 30 * T && c.cx < 34 * T
  // 橫向大道上車身要橫的、縱向大道上要直的；路口裡維持原來的方向
  const f: Facing = onH && onV ? c.f : onH ? (isH(c.f) ? c.f : c.cy < 21.5 * T ? 'left' : 'right') : isH(c.f) ? (c.cx < 31.5 * T ? 'down' : 'up') : c.f
  const slots = isH(f) ? [328, 343, 361.6, 377] : [488, 503, 521.6, 537], at = isH(f) ? c.cy : c.cx, near = at < (slots[1] + slots[2]) / 2 ? 0 : 3
  const block = others(s, a, c), rest = s.parked.filter((p) => p !== c).map((p) => rideBox(p.cx, p.cy, p.f))
  const list: { cx: number; cy: number; b: Box; cost: number }[] = []
  for (let d = -72; d <= 72; d += 6) slots.forEach((q, i) => {
    const cx = isH(f) ? c.cx + d : q, cy = isH(f) ? q : c.cy + d, b = rideBox(cx, cy, f)
    const curb = i === near ? 0 : i === 3 - near ? 90 : 70   // 自己這一側的路邊 → 內側 → 對面路邊
    list.push({ cx, cy, b, cost: Math.abs(d) + curb + (hit(b, ZONE_H) || hit(b, ZONE_V) ? 200 : 0) + (isH(f) && b.x1 > ONE_LANE.x0 - 40 && b.x0 < ONE_LANE.x1 + 40 ? 150 : 0) })
  })
  for (const o of list.sort((p, q) => p.cost - q.cost)) if (free(o.b, block) && lanesOpen([...rest, o.b])) return { cx: o.cx, cy: o.cy, f }
  return null
}
/** 下車：車子靠邊停好（停幾台留幾台，之後一直在那裡；parkSpot 保證四條車道都還過得去，不會塞死），人站到車子旁邊能走的格子；會把路塞死、或四周站不了人就不能下車 */
export function exitCar(s: RideState, a: Actors): { x: number; y: number } | null {
  const c = s.car!, spot = parkSpot(s, a, c)
  if (!spot) return null
  const me = rideBox(spot.cx, spot.cy, spot.f), block = [...others(s, a, c), me]
  const order: [number, number][] = isH(spot.f) ? [[0, 1], [0, -1], [-1, 1], [1, 1], [-1, -1], [1, -1]] : [[-1, 0], [1, 0], [-1, 1], [1, 1], [-1, -1], [1, -1]]
  for (const far of [16, 24]) for (const [dx, dy] of order) {
    const tx = Math.floor((spot.cx + dx * far) / T), ty = Math.floor((spot.cy + dy * far) / T)
    const t: Box = { x0: tx * T + 2, x1: tx * T + 14, y0: ty * T + 2, y1: ty * T + 14 }
    if (!walkable(tx, ty) || block.some((b) => hit(b, t))) continue
    // 停車線離現在的位置有幾像素：畫面上滑過去，不要瞬間跳
    s.parked.push({ ...c, ...spot, v: 0, idle: 0, bump: 0, ox: c.cx - spot.cx, oy: c.cy - spot.cy }); s.car = null; s.mode = 'walk'
    return { x: tx, y: ty }
  }
  return null
}
export function takeBike(s: RideState, tx: number, ty: number) {
  const b = bikeNear(s, tx, ty); if (!b) return null
  s.bikes = s.bikes.filter((x) => x !== b); setBlock(b.x, b.y, false); s.bike = b; s.mode = 'bike'
  return { x: b.x, y: b.y }
}
/** 停腳踏車：放在旁邊的空格。馬路上、門口、會把路堵死的位置都不行 */
export function dropBike(s: RideState, tx: number, ty: number): boolean {
  if (groundAt(tx, ty) === 'road') return false
  // 先找緊鄰的四格，都不行再找旁邊兩格內的位置
  for (const [dx, dy] of [[1, 0], [-1, 0], [0, -1], [0, 1], [1, 1], [-1, 1], [1, -1], [-1, -1], [2, 0], [-2, 0], [0, 2], [0, -2]]) {
    const x = tx + dx, y = ty + dy, g = groundAt(x, y)
    if (!walkable(x, y) || g === 'road' || g === 'cross' || doorAt(x, y) || doorAt(x, y - 1)) continue
    setBlock(x, y, true)
    if (!doorsReachable(tx, ty)) { setBlock(x, y, false); continue }
    s.bikes.push({ ...s.bike!, x, y }); s.bike = null; s.mode = 'walk'
    return true
  }
  return false
}

/* ------------------------------------------------------------ 每一格的更新 */
/** 開車：方向鍵決定車頭方向，放開慢慢停；碰到路邊、別的車就停下來。回傳這一格有沒有撞到東西 */
function drive(s: RideState, a: Actors, dt: number, held: Dir | ''): boolean {
  const c = s.car!, block = others(s, a, c)
  if (held && held !== c.f) {
    if (isH(held) === isH(c.f)) { c.f = held; c.v *= 0.2 }   // 掉頭
    else {
      // 轉彎：車身換方向要放得下，放不下就在 12 像素內找最近的位置
      let best: [number, number, number] | null = null
      for (let dy = -12; dy <= 12; dy += 2) for (let dx = -12; dx <= 12; dx += 2) { const d = Math.abs(dx) + Math.abs(dy); if ((!best || d < best[2]) && free(rideBox(c.cx + dx, c.cy + dy, held), block)) best = [dx, dy, d] }
      if (best) { c.cx += best[0]; c.cy += best[1]; c.f = held; c.v *= 0.6 }
    }
  }
  const go = held && held === c.f
  c.v = go ? Math.min(CAR_MAX, c.v + CAR_ACC * dt) : Math.max(0, c.v - CAR_BRAKE * dt)
  let left = c.v * dt, bumped = false
  const ux = c.f === 'right' ? 1 : c.f === 'left' ? -1 : 0, uy = c.f === 'down' ? 1 : c.f === 'up' ? -1 : 0
  while (left > 0.01) {
    const m = Math.min(1, left); left -= m
    if (free(rideBox(c.cx + ux * m, c.cy + uy * m, c.f), block)) { c.cx += ux * m; c.cy += uy * m; continue }
    // 前面擋住一點點（車道變窄、裂縫旁）：自動往旁邊讓，最多讓 12 像素
    let slide = 0
    for (let k = 1; k <= 12 && !slide; k++) for (const sg of [1, -1]) if (free(rideBox(c.cx + ux * 2 + (uy ? sg * k : 0), c.cy + uy * 2 + (ux ? sg * k : 0), c.f), block)) { slide = sg; break }
    const nx = c.cx + (uy ? slide : 0), ny = c.cy + (ux ? slide : 0)
    if (slide && free(rideBox(nx, ny, c.f), block)) { c.cx = nx; c.cy = ny; continue }
    if (c.v > 0.1) { bumped = true; c.bump = 180 }
    c.v = 0; break
  }
  c.bump = Math.max(0, c.bump - dt); c.idle = c.v > 0 ? 0 : c.idle + dt
  return bumped
}
/** 繞不過去、離開的車：冒個煙，之後從地圖外面再開一輛進來 */
export function giveUp(s: RideState, quit: Car[]) {
  for (const c of quit) { const b = boxOf(c); s.puffs.push({ x: (b.x0 + b.x1) / 2, y: (b.y0 + b.y1) / 2, t: 0 }); s.lost.push({ lane: c.lane, speed: c.speed, color: c.color }) }
}
/** 補一輛車：從這條車道的起點（地圖外面）開進來；起點附近有車就先等等 */
function refill(s: RideState, a: Actors) {
  const l = s.lost[0], span = laneSpan(l.lane), start = l.lane === 'e' || l.lane === 's' ? 0 : span
  if (a.cars.some((o) => o.lane === l.lane && Math.min(Math.abs(o.pos - start), span - Math.abs(o.pos - start)) < 60)) return
  const b = carBox(l.lane, start); if (s.parked.some((p) => hit(b, rideBox(p.cx, p.cy, p.f)))) return
  a.cars.push({ lane: l.lane, pos: start, speed: l.speed, color: l.color, wait: 0, off: 0 }); s.lost.shift()
}
export type RideEvent = 'open' | 'pull' | 'in' | 'bump' | null
export function updateRide(s: RideState, a: Actors, dt: number, held: Dir | ''): RideEvent {
  let ev: RideEvent = null
  const j = s.jack
  if (j) {
    const t0 = j.t; j.t += dt
    if (t0 === 0) ev = 'open'
    if (!j.pulled && j.t >= OPEN) {
      j.pulled = true; ev = 'pull'
      const L = landing(s, a, j.car, j.side), pick = Math.floor(j.car.cx + j.car.cy), who = PEOPLE[pick % PEOPLE.length]
      s.victims.push({ x: L.x, y: L.y, t: -PULL, hair: who[0], shirt: who[1], path: stormOff(L.x, L.y, j.car), dir: 'down', gone: 0, mark: L.x < j.car.cx ? -1 : 1 })
    }
    if (j.t >= OPEN + PULL + ENTER) { s.car = j.car; s.jack = null; s.mode = 'car'; ev = 'in' }
  }
  if (s.car && drive(s, a, dt, held)) ev = 'bump'
  for (const v of s.victims) {
    v.t += dt
    // 坐在地上 1 秒 → 站起來氣得跳腳 2.6 秒 → 頭也不回地跺腳走掉（不會把車搶回去）
    if (v.t <= MAD) continue
    let left = 0.045 * dt
    while (left > 0 && v.path.length) {
      const p = v.path[0], dx = p.x - v.x, dy = p.y - v.y, d = Math.hypot(dx, dy), m = Math.min(d, left)
      if (d > 0.5) { v.dir = Math.abs(dx) >= Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up'); v.x += (dx / d) * m; v.y += (dy / d) * m }
      if (d - m < 0.5) v.path.shift()
      left -= Math.max(m, 0.01)
    }
    if (!v.path.length) v.gone += dt
  }
  s.victims = s.victims.filter((v) => v.gone < 700)
  if (s.lost.length && (s.spawn += dt) > 2500) { s.spawn = 1500; refill(s, a) }
  for (const p of s.parked) if (p.ox || p.oy) { const k = Math.exp(-dt / 90); p.ox = Math.abs(p.ox! * k) < 0.3 ? 0 : p.ox! * k; p.oy = Math.abs(p.oy! * k) < 0.3 ? 0 : p.oy! * k }
  for (const p of s.puffs) p.t += dt
  s.puffs = s.puffs.filter((p) => p.t < 600)
  return ev
}

/* ------------------------------------------------------------ 畫圖 */
function person(g: Ctx, x: number, y: number, hair: string, shirt: string, pose: 'sit' | 'angry' | 'storm' | 'fly', t: number, dir: Dir = 'down', heat = 1) {
  x = Math.round(x) - 6; y = Math.round(y) - 7
  const step = Math.floor(t / 160) % 2, RED = heat > 0.35 ? '#f0805f' : '#f2c9a0'
  if (pose === 'fly') {   // 被拉出來：橫著飛
    r(g, x, y + 4, 6, 6, OUT); r(g, x + 1, y + 5, 4, 4, '#f2c9a0'); r(g, x, y + 4, 2, 6, hair); r(g, x + 6, y + 4, 5, 6, OUT); r(g, x + 6, y + 5, 4, 4, shirt); r(g, x + 11, y + 4 + step, 3, 2, OUT); r(g, x + 11, y + 8 - step, 3, 2, OUT)
    return
  }
  r(g, x + 1, y + 13, 10, 2, 'rgba(0,0,0,.3)')
  if (pose === 'sit') {   // 一屁股坐在地上，眼冒金星
    r(g, x + 3, y + 3, 6, 6, OUT); r(g, x + 4, y + 4, 4, 4, '#f2c9a0'); r(g, x + 3, y + 3, 6, 2, hair); r(g, x + 4, y + 6, 1, 1, OUT); r(g, x + 7, y + 6, 1, 1, OUT); r(g, x + 5, y + 7, 2, 1, '#8a3b2a')
    r(g, x + 2, y + 9, 8, 4, OUT); r(g, x + 3, y + 9, 6, 3, shirt); r(g, x + 10, y + 11, 3, 2, OUT); r(g, x + 10, y + 13, 3, 1, OUT)
    for (let i = 0; i < 3; i++) { const q = t / 180 + i * 2.1; r(g, x + 5 + Math.round(Math.cos(q) * 6), y + Math.round(Math.sin(q) * 2), 2, 2, '#ffd23f') }
    return
  }
  // 站著：滿臉通紅、倒八字眉；生氣時原地跳、雙手揮拳；走掉時先跺幾步，氣消了臉色和步伐就恢復正常
  const mad = pose === 'angry', hop = mad ? Math.round(Math.abs(Math.sin(t / 90)) * 4) : step
  if (!mad && step && heat > 0) r(g, x + (dir === 'left' ? 11 : -1), y + 13, 2, 1, 'rgba(255,255,255,.55)')   // 跺腳揚起的灰塵
  y -= hop
  r(g, x + 3, y, 6, 6, OUT); r(g, x + 3, y, 6, 2, hair)
  if (!mad && dir === 'up') r(g, x + 4, y + 1, 4, 4, hair)
  else {
    const f = mad || dir === 'down' ? 0 : dir === 'right' ? 1 : -1
    r(g, x + 4, y + 2, 4, 3, RED)
    if (heat > 0.35) {
      if (f <= 0) { r(g, x + 4, y + 2, 1, 1, OUT); r(g, x + 5, y + 3, 1, 1, OUT) }
      if (f >= 0) { r(g, x + 7, y + 2, 1, 1, OUT); r(g, x + 6, y + 3, 1, 1, OUT) }
    } else { if (f <= 0) r(g, x + 4, y + 3, 1, 1, OUT); if (f >= 0) r(g, x + 7, y + 3, 1, 1, OUT) }
    if (mad && step) r(g, x + 5, y + 4, 2, 1, '#7a1410')   // 張嘴大叫
  }
  r(g, x + 2, y + 6, 8, 5, OUT); r(g, x + 3, y + 6, 6, 4, shirt)
  if (mad) { r(g, x, y + 2 + step * 2, 2, 5, OUT); r(g, x, y + 1 + step * 2, 2, 2, RED); r(g, x + 10, y + 4 - step * 2, 2, 5, OUT); r(g, x + 10, y + 3 - step * 2, 2, 2, RED) }
  else { r(g, x + 1, y + 7 + step, 2, 3, OUT); r(g, x + 9, y + 8 - step, 2, 3, OUT) }
  r(g, x + 3 + step, y + 11, 2, 2 + hop * (mad ? 0 : 1), OUT); r(g, x + 7 - step, y + 11, 2, 2, OUT)
}
/** 頭上冒的火氣：漫畫的青筋記號＋兩邊噴出來的白煙；k 是還剩多少火氣（走掉之後慢慢變 0，記號就消失） */
function fume(g: Ctx, x: number, y: number, t: number, k: number, side: 1 | -1) {
  if (k <= 0) return
  x = Math.round(x); y = Math.round(y)
  const a0 = g.globalAlpha
  for (const sg of [-1, 1]) for (let i = 0; i < 2; i++) { const q = (t / 520 + i / 2) % 1, z = q < 0.5 ? 2 : 3; g.globalAlpha = a0 * k * (1 - q) * 0.9; r(g, x + sg * Math.round(5 + q * 7) - 1, y - 6 - Math.round(q * 6), z, z, '#ffffff') }
  // 青筋：四個往外彎的轉角，一縮一放；放在離車子遠的那一邊，不會疊在車身上看不清楚
  g.globalAlpha = a0 * k
  const o = Math.floor(t / 200) % 2, cx = x + side * 12, cy = y - 9
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) { const ix = cx + sx * (1 + o), iy = cy + sy * (1 + o); r(g, sx > 0 ? ix : ix - 3, sy > 0 ? iy : iy - 1, 4, 2, '#ff3b30'); r(g, sx > 0 ? ix : ix - 1, sy > 0 ? iy : iy - 3, 2, 4, '#ff3b30') }
  g.globalAlpha = a0
}
/** 還沒騎走的腳踏車：畫在夜色之前（晚上跟其他街景一樣暗） */
export function drawBikes(g: Ctx, s: RideState, one: (g: Ctx, b: BikeSpot) => void) { for (const b of s.bikes) one(g, b) }
/** 停著的車、正在被開門的車、玩家的車、被拉下車的人 */
export function drawRide(g: Ctx, s: RideState, t: number, night: boolean) {
  for (const p of s.parked) drawCar(g, p.cx + (p.ox ?? 0), p.cy + (p.oy ?? 0), p.f, p.color, false)
  const j = s.jack
  if (j) {
    drawCar(g, j.car.cx, j.car.cy, j.car.f, j.car.color, false)
    // 打開的車門：貼著車身往外伸
    const k = j.t < OPEN ? j.t / OPEN : j.t > OPEN + PULL + ENTER * 0.7 ? Math.max(0, (OPEN + PULL + ENTER - j.t) / (ENTER * 0.3)) : 1, len = Math.round(8 * k)
    if (len > 0) { if (isH(j.car.f)) { const x = Math.round(j.car.cx + (j.car.f === 'right' ? 3 : -5)), y = j.side < 0 ? Math.round(j.car.cy - 7 - len) : Math.round(j.car.cy + 7); r(g, x, y, 3, len, OUT); r(g, x + 1, y, 1, len, j.car.color) } else { const y = Math.round(j.car.cy + (j.car.f === 'down' ? 3 : -5)), x = j.side < 0 ? Math.round(j.car.cx - 7 - len) : Math.round(j.car.cx + 7); r(g, x, y, len, 3, OUT); r(g, x, y + 1, len, 1, j.car.color) } }
  }
  if (s.car) {
    const c = s.car, sh = c.bump > 0 ? Math.round(Math.sin(t / 18)) : 0
    drawCar(g, c.cx + (isH(c.f) ? sh : 0), c.cy + (isH(c.f) ? 0 : sh), c.f, c.color, night, true)
    // 開快一點車尾冒煙
    if (c.v > 0.12) for (let i = 0; i < 3; i++) { const q = ((t / 260 + i / 3) % 1), back = 14 + q * 9; const bx = c.cx - (c.f === 'right' ? back : c.f === 'left' ? -back : 0), by = c.cy - (c.f === 'down' ? back : c.f === 'up' ? -back : 0); g.globalAlpha = 0.45 * (1 - q); r(g, Math.round(bx) - 1, Math.round(by) - 1 + (i % 2) * 2, 3, 3, '#cfd3e0'); g.globalAlpha = 1 }
  }
  for (const v of s.victims) {
    if (v.t < 0 && j) { const k = 1 + v.t / PULL, e = k * k * (3 - 2 * k), sx = j.car.cx, sy = j.car.cy; person(g, sx + (v.x - sx) * e, sy + (v.y - sy) * e - Math.sin(Math.PI * k) * 12, v.hair, v.shirt, 'fly', t); continue }
    g.globalAlpha = Math.max(0, 1 - v.gone / 700)
    const pose = v.t < SIT ? 'sit' : v.t < MAD ? 'angry' : 'storm'
    const heat = pose === 'sit' ? 0 : Math.max(0, 1 - Math.max(0, v.t - MAD) / COOL)
    person(g, v.x, v.y, v.hair, v.shirt, pose, t, v.dir, heat)
    fume(g, v.x, v.y, t || v.t, heat, v.mark)
    g.globalAlpha = 1
  }
  for (const p of s.puffs) { const k = p.t / 600; g.globalAlpha = 1 - k; for (let i = 0; i < 6; i++) { const q = (i / 6) * Math.PI * 2, d = 4 + k * 14, z = Math.round(6 - k * 3); r(g, Math.round(p.x + Math.cos(q) * d - z / 2), Math.round(p.y + Math.sin(q) * d * 0.7 - z / 2 - k * 6), z, z, i % 2 ? '#e9ecef' : '#b9c0d0') } g.globalAlpha = 1 }
}
/** 人偶在「開車門」動畫裡的位置：走到車門邊 → 拉人 → 鑽進車裡（回傳 null 表示已經在車裡，不用畫） */
export function jackPose(s: RideState): { x: number; y: number; dir: Dir } | null {
  const j = s.jack; if (!j) return null
  const d = doorPos(j.car, j.side), dir: Dir = isH(j.car.f) ? (j.side < 0 ? 'down' : 'up') : (j.side < 0 ? 'right' : 'left')
  if (j.t < OPEN) { const k = j.t / OPEN; return { x: j.from.x + (d.x - j.from.x) * k, y: j.from.y + (d.y - j.from.y) * k, dir } }
  if (j.t < OPEN + PULL) { const back = Math.sin(((j.t - OPEN) / PULL) * Math.PI) * 3 * j.side; return { x: d.x + (isH(j.car.f) ? 0 : back), y: d.y + (isH(j.car.f) ? back : 0), dir } }
  const k = (j.t - OPEN - PULL) / ENTER
  if (k > 0.6) return null
  const e = k / 0.6, sx = j.t < OPEN ? j.from.x : d.x, sy = j.t < OPEN ? j.from.y : d.y
  return { x: sx + (j.car.cx - sx) * e, y: sy + (j.car.cy - sy) * e, dir }
}
/** 騎車的人偶腳下那台車（人偶左上角座標） */
export function drawBikeUnder(g: Ctx, x: number, y: number, dir: Dir, color: string, t: number, moving: boolean) {
  const sp = moving ? Math.floor(t / 70) % 2 : 0
  x = Math.round(x); y = Math.round(y)
  if (dir === 'left' || dir === 'right') {
    for (const wx of [2, 14]) { g.strokeStyle = OUT; g.lineWidth = 2; g.beginPath(); g.arc(x + wx, y + 13, 3.5, 0, Math.PI * 2); g.stroke(); r(g, x + wx - 1 + sp, y + 12 + sp, 1, 1, '#cfd3e0') }
    const f = dir === 'right' ? 1 : -1, bx = x + 8
    r(g, x + 2, y + 12, 12, 1, color); r(g, bx - f * 3, y + 8, 1, 5, color); r(g, bx + f * 5, y + 6, 1, 7, color); r(g, bx + f * 4, y + 6, 3, 1, OUT)
  } else {
    r(g, x + 7, y + 9, 3, 8, OUT); r(g, x + 8, y + 10 + sp, 1, 5, '#cfd3e0'); r(g, x + 3, y + 8, 11, 1, OUT); r(g, x + 7, y + 7, 3, 2, color)
  }
}
/** 可以開的車、腳踏車上面浮一個 F 鍵帽（只有電腦） */
export function drawKeyHint(g: Ctx, s: RideState, a: Actors, tx: number, ty: number, t: number) {
  if (s.mode !== 'walk') return
  const { car: c, bike: k } = pick(s, a, tx, ty)
  if (!c && !k) return
  const b = c ? (c.ride ? rideBox(c.ride.cx, c.ride.cy, c.ride.f) : boxOf(c.car!)) : { x0: k!.x * T, x1: k!.x * T + 16, y0: k!.y * T, y1: k!.y * T + 16 }
  const x = Math.round((b.x0 + b.x1) / 2) - 6, y = Math.round(b.y0) - 15 + (t ? Math.round(Math.sin(t / 180) * 1.5) : 0)
  r(g, x, y, 12, 13, OUT); r(g, x + 1, y + 1, 10, 9, '#fffdf4'); r(g, x + 1, y + 10, 10, 2, '#ffd23f')
  r(g, x + 4, y + 2, 2, 7, OUT); r(g, x + 4, y + 2, 5, 2, OUT); r(g, x + 4, y + 5, 4, 1, OUT)
}
export const BIKE_COLOR = ['#8a8577', '#ff4fa3', '#4ff0e0']

/* ------------------------------------------------------------ 記住街上的樣子 */
/** 人偶的位置、停著的車、騎走的腳踏車：離開首頁（進館、換頁）時原封不動留著，回來接著玩 */
export interface World { ride: RideState; actors: Actors; x: number; y: number; dir: Dir }
const KEY = 'ptt:town'
let world: World | null = null
export function openWorld(start: { x: number; y: number }): World {
  if (world) { world.ride.victims = []; world.ride.puffs = []; return world }
  world = restore(start) ?? { ride: makeRide(), actors: makeActors(), x: start.x, y: start.y, dir: 'up' }
  return world
}
/** 離開網站再回來也還在（存在這個分頁裡）；按 F5 重新整理就把街道復原，只留下人偶站的位置 */
const reloaded = () => (performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined)?.type === 'reload'
export function saveWorld() {
  if (!world) return
  const { ride: s, x, y, dir } = world
  try { sessionStorage.setItem(KEY, JSON.stringify({ x, y, dir, cars: [...s.parked, ...(s.car ? [s.car] : [])].map((c) => ({ cx: c.cx, cy: c.cy, f: c.f, color: c.color, lane: c.lane, speed: c.speed })), bikes: s.bikes, bike: s.bike })) } catch { /* 無痕模式存不了就算了 */ }
}
const num = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v)
function restore(start: { x: number; y: number }): World | null {
  try {
    const d = JSON.parse(sessionStorage.getItem(KEY) ?? 'null'); if (!d) return null
    if (reloaded()) { d.cars = []; d.bikes = []; d.bike = null }
    const ride = makeRide(), actors = makeActors()
    const x = num(d.x) && num(d.y) && walkable(d.x, d.y) ? d.x : start.x, y = x === d.x ? d.y : start.y
    // 腳踏車：三台都要對得上、位置站得住才用存的
    const saved: BikeSpot[] = [...(Array.isArray(d.bikes) ? d.bikes : []), ...(d.bike ? [d.bike] : [])]
    for (const b of ride.bikes) {
      const v = saved.find((q) => q?.id === b.id); if (!v || (v.x === b.x && v.y === b.y)) continue
      if (!Number.isInteger(v.x) || !Number.isInteger(v.y) || (v.x === x && v.y === y) || !walkable(v.x, v.y) || groundAt(v.x, v.y) === 'road') continue
      setBlock(b.x, b.y, false); setBlock(v.x, v.y, true)
      if (doorsReachable(x, y)) { b.x = v.x; b.y = v.y } else { setBlock(v.x, v.y, false); setBlock(b.x, b.y, true) }
    }
    for (const c of (Array.isArray(d.cars) ? d.cars : []).slice(0, 99)) {
      if (!num(c?.cx) || !num(c?.cy) || !num(c?.speed) || !/^(left|right|up|down)$/.test(c.f) || !/^[ewsn]$/.test(c.lane) || !/^#[0-9a-f]{6}$/.test(c.color)) continue
      const p: Ride = { cx: c.cx, cy: c.cy, f: c.f, v: 0, color: c.color, lane: c.lane, speed: c.speed, idle: 0, bump: 0 }, b = rideBox(p.cx, p.cy, p.f)
      if (!onRoad(b) || !lanesOpen([...ride.parked.map((q) => rideBox(q.cx, q.cy, q.f)), b])) continue
      ride.parked.push(p)
      for (const o of actors.cars.filter((o) => hit(boxOf(o), b))) { actors.cars.splice(actors.cars.indexOf(o), 1); ride.lost.push({ lane: o.lane, speed: o.speed, color: o.color }) }
    }
    return { ride, actors, x, y, dir: /^(left|right|up|down)$/.test(d.dir) ? d.dir : 'down' }
  } catch { return null }
}
/** 騎著腳踏車進館：先把車停在門口旁邊（停不下就先留著，出來繼續騎） */
export const parkBikeAtDoor = (s: RideState, tx: number, ty: number) => { if (s.mode === 'bike') dropBike(s, tx, ty) }
