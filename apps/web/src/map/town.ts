// 首頁地圖資料：48×30 格（每格 16px），四棟主題館、道路、可調查的彩蛋與碰撞
import type { Hall, StampCode } from '@ptt/shared'

export const T = 16
export const W = 48
export const H = 30

export type Ground = 'road' | 'walk' | 'plaza' | 'curb'
export interface Building { id: Hall; x: number; y: number; w: number; h: number; door: { x: number; y: number } }
export interface Prop { id: string; kind: 'vending' | 'lamp' | 'cone' | 'trash' | 'bench' | 'sign' | 'fountain' | 'board' | 'tree'; x: number; y: number; w: number; h: number; solid: boolean; egg?: StampCode; say?: string[] }

/** 四棟主題館：門口都在建築下緣中間（3/4 俯視角看得到正面），門前一格是人偶要站的位置 */
export const BUILDINGS: Building[] = [
  { id: 'kaiju', x: 3, y: 1, w: 15, h: 10, door: { x: 10, y: 11 } },
  { id: 'mecha', x: 30, y: 1, w: 15, h: 10, door: { x: 37, y: 11 } },
  { id: 'space', x: 3, y: 19, w: 15, h: 8, door: { x: 10, y: 27 } },
  { id: 'gacha', x: 30, y: 19, w: 15, h: 8, door: { x: 37, y: 27 } },
]

export const PROPS: Prop[] = [
  { id: 'vending', kind: 'vending', x: 28, y: 8, w: 2, h: 2, solid: true, egg: 'egg_vending', say: ['投了一枚硬幣……喀啦！', '掉出一瓶「像素汽水」。喝起來是 8-bit 的味道！'] },
  { id: 'sign', kind: 'sign', x: 18, y: 8, w: 3, h: 2, solid: true, egg: 'egg_sign', say: ['霓虹招牌閃了三下……', '上面寫著：「今晚，所有玩具都醒著。」'] },
  { id: 'board', kind: 'board', x: 27, y: 18, w: 3, h: 2, solid: true, say: ['【城鎮公告】', '四館都有一番賞！抽完會在店頭配率表上劃掉。'] },
  { id: 'fountain', kind: 'fountain', x: 22, y: 13, w: 4, h: 3, solid: true, say: ['廣場中央的噴水池。', '水面倒映著四棟館的霓虹燈。'] },
  { id: 'lamp1', kind: 'lamp', x: 2, y: 12, w: 1, h: 1, solid: true }, { id: 'lamp2', kind: 'lamp', x: 19, y: 12, w: 1, h: 1, solid: true },
  { id: 'lamp3', kind: 'lamp', x: 28, y: 12, w: 1, h: 1, solid: true }, { id: 'lamp4', kind: 'lamp', x: 45, y: 12, w: 1, h: 1, solid: true },
  { id: 'lamp5', kind: 'lamp', x: 2, y: 17, w: 1, h: 1, solid: true }, { id: 'lamp6', kind: 'lamp', x: 45, y: 17, w: 1, h: 1, solid: true },
  { id: 'cone1', kind: 'cone', x: 14, y: 12, w: 1, h: 1, solid: true }, { id: 'cone2', kind: 'cone', x: 15, y: 12, w: 1, h: 1, solid: true },
  { id: 'cone3', kind: 'cone', x: 33, y: 17, w: 1, h: 1, solid: true },
  { id: 'trash1', kind: 'trash', x: 18, y: 17, w: 1, h: 1, solid: true }, { id: 'trash2', kind: 'trash', x: 29, y: 12, w: 1, h: 1, solid: true },
  { id: 'bench1', kind: 'bench', x: 5, y: 18, w: 2, h: 1, solid: true }, { id: 'bench2', kind: 'bench', x: 40, y: 12, w: 2, h: 1, solid: true },
  { id: 'tree1', kind: 'tree', x: 28, y: 25, w: 2, h: 2, solid: true }, { id: 'tree2', kind: 'tree', x: 28, y: 21, w: 2, h: 2, solid: true },
]

/** 屋頂上的貓（彩蛋）：站在怪獸館右側屋頂，點牠或站在旁邊調查 */
export const CAT = { x: 16, y: 1, egg: 'egg_cat' as StampCode, say: ['喵～（貓咪在屋頂上曬月亮）', '牠好像在看怪獸館裡面的什麼東西……'], near: { x: 18, y: 2 } }

export const START = { x: 24, y: 17 }

/** 地面：中間十字道路、人行道環繞、中央廣場 */
export function groundAt(x: number, y: number): Ground {
  const roadH = y >= 13 && y <= 16
  const roadV = x >= 21 && x <= 26
  if ((roadH || roadV) && x >= 21 && x <= 26 && y >= 12 && y <= 17) return 'plaza'
  if (roadH && (x < 20 || x > 27)) return 'road'
  if (roadV && (y < 11 || y > 18)) return 'road'
  if ((y === 12 || y === 17) && (x < 20 || x > 27)) return 'curb'
  return 'walk'
}

const solid = new Uint8Array(W * H)
for (const b of BUILDINGS) for (let y = b.y; y < b.y + b.h; y++) for (let x = b.x; x < b.x + b.w; x++) solid[y * W + x] = 1
for (const p of PROPS) if (p.solid) for (let y = p.y; y < p.y + p.h; y++) for (let x = p.x; x < p.x + p.w; x++) solid[y * W + x] = 1
// 地圖邊緣不能走出去
for (let x = 0; x < W; x++) { solid[x] = 1; solid[(H - 1) * W + x] = 1 }
for (let y = 0; y < H; y++) { solid[y * W] = 1; solid[y * W + W - 1] = 1 }

export const walkable = (x: number, y: number) => x >= 0 && y >= 0 && x < W && y < H && !solid[y * W + x]

/** 最近的可走格（點到建築或障礙物時，走到旁邊） */
export function nearestWalkable(x: number, y: number) {
  if (walkable(x, y)) return { x, y }
  for (let r = 1; r < 8; r++) for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
    if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue
    if (walkable(x + dx, y + dy)) return { x: x + dx, y: y + dy }
  }
  return null
}

/** 廣度優先搜尋找路徑（四方向），回傳不含起點的路徑 */
export function findPath(sx: number, sy: number, tx: number, ty: number): { x: number; y: number }[] {
  if (sx === tx && sy === ty) return []
  const prev = new Int32Array(W * H).fill(-1)
  const q = [sy * W + sx]; prev[sy * W + sx] = sy * W + sx
  while (q.length) {
    const cur = q.shift()!
    const cx = cur % W, cy = Math.floor(cur / W)
    if (cx === tx && cy === ty) break
    for (const [dx, dy] of [[0, 1], [1, 0], [0, -1], [-1, 0]]) {
      const nx = cx + dx, ny = cy + dy, ni = ny * W + nx
      if (walkable(nx, ny) && prev[ni] === -1) { prev[ni] = cur; q.push(ni) }
    }
  }
  if (prev[ty * W + tx] === -1) return []
  const path: { x: number; y: number }[] = []
  for (let i = ty * W + tx; i !== sy * W + sx; i = prev[i]) path.push({ x: i % W, y: Math.floor(i / W) })
  return path.reverse()
}

export const buildingAt = (x: number, y: number) => BUILDINGS.find((b) => x >= b.x && x < b.x + b.w && y >= b.y && y < b.y + b.h)
export const propAt = (x: number, y: number) => PROPS.find((p) => x >= p.x && x < p.x + p.w && y >= p.y && y < p.y + p.h)
export const doorAt = (x: number, y: number) => BUILDINGS.find((b) => b.door.x === x && b.door.y === y)
/** 站在某個可調查物旁邊（上下左右相鄰） */
export function adjacentProp(x: number, y: number) {
  for (const [dx, dy] of [[0, -1], [0, 1], [-1, 0], [1, 0]]) { const p = propAt(x + dx, y + dy); if (p?.say) return p }
  return null
}
