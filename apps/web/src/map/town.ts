// 首頁地圖資料：64×44 格（每格 16px）。十字大道把地圖分成四個街區，每區一棟主題館與該區的街景
// 西北：怪獸館（被破壞的 1940 年代街區）／東北：機甲館（格納庫與貨櫃場）／西南：太空館（發射台）／東南：扭蛋館（糖果街）
import type { Hall, StampCode } from '@ptt/shared'

export const T = 16
export const W = 64
export const H = 44

export type Ground = 'road' | 'walk' | 'cross' | 'lot'
export type District = Hall | 'street'
export interface Building { id: Hall; x: number; y: number; w: number; h: number; door: { x: number; y: number } }
export type PropKind =
  | 'vending' | 'lamp' | 'cone' | 'trash' | 'bags' | 'bench' | 'sign' | 'board' | 'tree' | 'hydrant' | 'mailbox' | 'phone' | 'chevron' | 'barrier' | 'signal' | 'busstop'
  | 'ruin' | 'woodhouse' | 'clocktower' | 'rubble' | 'pole' | 'car_wreck'
  | 'container' | 'crane' | 'tank' | 'forklift' | 'fence' | 'crate'
  | 'rocket' | 'dish' | 'kiosk' | 'globe'
  | 'gachapon' | 'arcade' | 'candy' | 'cotton' | 'balloon'
  | 'block'
  | 'guide'
  | 'sandbag' | 'hedgehog' | 'searchlight' | 'poster' | 'crater' | 'bike' | 'planter' | 'barrels' | 'floodlight' | 'mechhand' | 'rover' | 'astro' | 'carousel' | 'icecart' | 'tram'
export interface Prop { id: string; kind: PropKind; x: number; y: number; w: number; h: number; solid: boolean; egg?: StampCode; say?: string[]; v?: number }

export const BUILDINGS: Building[] = [
  { id: 'kaiju', x: 7, y: 4, w: 14, h: 10, door: { x: 14, y: 14 } },
  { id: 'mecha', x: 43, y: 4, w: 14, h: 10, door: { x: 50, y: 14 } },
  { id: 'space', x: 7, y: 28, w: 14, h: 9, door: { x: 14, y: 37 } },
  { id: 'gacha', x: 43, y: 28, w: 14, h: 9, door: { x: 50, y: 37 } },
]

const P = (id: string, kind: PropKind, x: number, y: number, w = 1, h = 1, solid = true, extra: Partial<Prop> = {}): Prop => ({ id, kind, x, y, w, h, solid, ...extra })

/** 各館門口的館員：頭上有驚嘆號，走到旁邊對話會介紹這個館（站在門的右邊兩格，不擋門也不擋路） */
export const GUIDES: (Prop & { hall: Hall })[] = [
  { id: 'guide_kaiju', hall: 'kaiju', kind: 'guide', x: 16, y: 14, w: 1, h: 1, solid: true, say: [
    '防空隊員：「站住！……啊，是客人啊，嚇我一跳。」',
    '「這裡是怪獸館・廢墟劇場。專賣軟膠怪獸、可動公仔，還有可以擺成戰場的廢墟場景組。」',
    '「系列有深海甦醒、火山巨獸、鋼鐵外殼、廢墟場景。每隻都標了體型、破壞力跟稀有度。」',
    '「進去的時候小心，巨獸的尾巴偶爾會掃過來。……我說真的。」',
  ] },
  { id: 'guide_mecha', hall: 'mecha', kind: 'guide', x: 52, y: 14, w: 1, h: 1, solid: true, say: [
    '整備員：「歡迎來到機甲館・第七格納庫！」',
    '「我們有組裝模型、合金機體和武裝配件。從一包零件組到可以出擊，全部都在這裡。」',
    '「商品頁會寫可動關節幾處、零件幾件、組裝難度幾顆星，新手先挑一到兩顆星的。」',
    '「系列分先鋒部隊、重裝工兵、高速偵察跟武裝配件。整備完畢，請出擊！」',
  ] },
  { id: 'guide_space', hall: 'space', kind: 'guide', x: 16, y: 37, w: 1, h: 1, solid: true, say: [
    '地勤人員：「軌道站地勤報告：發射窗口開啟中。」',
    '「太空館賣火箭、太空人，還有會發光、會轉動的宇宙玩具和觀星教具。」',
    '「系列有登月計畫、深空探測、星際艦隊、觀星教具。每件都有任務代號跟探索難度。」',
    '「倒數完畢就可以進站了。三、二、一……」',
  ] },
  { id: 'guide_gacha', hall: 'gacha', kind: 'guide', x: 52, y: 37, w: 1, h: 1, solid: true, say: [
    '糖果店員：「歡迎光臨扭蛋館・糖果扭蛋屋～」',
    '「這裡是一盒一驚喜：扭蛋、盲盒、迷你玩偶跟吊飾都有。」',
    '「系列有甜點小動物、夜市小吃、睡衣精靈、迷你家電。商品頁會寫一套幾款、有沒有隱藏款。」',
    '「想試手氣的話，上面選單的「一番賞」也很好玩喔！」',
  ] },
]

export const PROPS: Prop[] = [
  ...GUIDES,
  // ---------- 彩蛋（可調查）
  P('vending', 'vending', 36, 16, 2, 2, true, { egg: 'egg_vending', say: ['投了一枚硬幣……喀啦！', '掉出一瓶「像素汽水」。喝起來是 8-bit 的味道！'] }),
  P('sign', 'sign', 24, 15, 3, 2, true, { egg: 'egg_sign', say: ['霓虹招牌閃了三下……', '上面寫著：「今晚，所有玩具都醒著。」'] }),
  P('board', 'board', 36, 26, 3, 2, true, { say: ['【城鎮公告】', '四館都有一番賞！抽完會在店頭配率表上劃掉。', '怪獸館那一區請勿靠近裂開的路面。'] }),
  P('busstop', 'busstop', 22, 26, 4, 2, true, { say: ['公車站牌：「8 Bit 玩具 環城線」', '下一班車……8 分鐘後？好像一直都是 8 分鐘。'] }),

  // ---------- 怪獸區：被破壞的 1940 年代街區
  P('ruin1', 'ruin', 1, 2, 5, 7, true, { v: 1 }), P('clock', 'clocktower', 22, 1, 4, 9, true),
  P('wood1', 'woodhouse', 1, 11, 5, 5, true, { v: 1 }), P('wood2', 'woodhouse', 22, 11, 5, 5, true, { v: 2 }),
  P('rub1', 'rubble', 6, 15, 2, 1), P('rub2', 'rubble', 19, 2, 2, 1), P('rub3', 'rubble', 26, 8, 2, 2),
  P('wreck', 'car_wreck', 3, 17, 2, 1), P('kpole1', 'pole', 6, 2, 1, 1), P('kpole2', 'pole', 21, 16, 1, 1),
  P('sb1', 'sandbag', 8, 16, 3, 1), P('sb2', 'sandbag', 17, 16, 3, 1), P('hh1', 'hedgehog', 1, 10), P('hh2', 'hedgehog', 21, 10),
  P('sl1', 'searchlight', 12, 16), P('sl2', 'searchlight', 26, 16), P('crat1', 'crater', 2, 9, 2, 2, false), P('bike1', 'bike', 20, 17, 1, 1, true),
  P('tram', 'tram', 0, 0, 6, 2, true, { say: ['燒焦的路面電車，車頭牌子還看得到「3 系統」。', '車廂裡有一隻玩具兵，好像在等下一班車。'] }),
  P('poster', 'poster', 8, 1, 5, 2, true, { say: ['布告欄上貼滿號外：「巨獸出沒・市民請往南避難」', '角落一張小紙條：「怪獸館照常營業。」'] }),

  // ---------- 機甲區：格納庫、貨櫃、吊車
  P('cont1', 'container', 37, 2, 5, 2, true, { v: 0 }), P('cont2', 'container', 37, 4, 5, 2, true, { v: 1 }), P('cont3', 'container', 58, 2, 5, 2, true, { v: 2 }),
  P('crane', 'crane', 59, 7, 3, 7), P('tank1', 'tank', 37, 9, 3, 3), P('tank2', 'tank', 37, 13, 3, 3, true, { v: 1 }),
  P('fork', 'forklift', 58, 15, 2, 1), P('crate1', 'crate', 41, 14, 1, 1), P('crate2', 'crate', 41, 15, 1, 1), P('crate3', 'crate', 57, 15, 1, 1),
  P('fence1', 'fence', 43, 15, 6, 1, true), P('fence2', 'fence', 52, 15, 5, 1, true),
  P('mhand', 'mechhand', 44, 1, 5, 2, true, { say: ['一隻比人還大的機甲手掌，指節上寫著 VX-07。', '保養單：「關節上油・下週出庫」'] }),
  P('barr1', 'barrels', 37, 7, 2, 1), P('barr2', 'barrels', 52, 2, 2, 1, true, { v: 1 }), P('flood1', 'floodlight', 62, 16), P('flood2', 'floodlight', 36, 1),

  // ---------- 太空區：發射台與天線
  P('rocket', 'rocket', 23, 29, 4, 9), P('dish1', 'dish', 1, 27, 4, 4), P('kiosk', 'kiosk', 1, 34, 5, 4), P('globe', 'globe', 3, 40, 3, 3),
  P('dish2', 'dish', 24, 39, 3, 3, true, { v: 1 }),
  P('astro', 'astro', 9, 38, 2, 2, true, { say: ['太空人雕像的底座刻著：「第一位登上玩具月球的人」', '仔細看，頭盔裡是一隻扭蛋小熊。'] }),
  P('rover', 'rover', 17, 39, 2, 1), P('crat2', 'crater', 2, 31, 3, 2, false), P('mast', 'floodlight', 21, 38, 1, 1, true, { v: 1 }),

  // ---------- 扭蛋區：糖果街
  P('gp1', 'gachapon', 37, 28, 1, 2, true, { v: 0 }), P('gp2', 'gachapon', 38, 28, 1, 2, true, { v: 1 }), P('gp3', 'gachapon', 39, 28, 1, 2, true, { v: 2 }), P('gp4', 'gachapon', 40, 28, 1, 2, true, { v: 3 }),
  P('arcade', 'arcade', 58, 27, 5, 7), P('candy', 'candy', 37, 33, 5, 3), P('cot1', 'cotton', 58, 36, 2, 2), P('cot2', 'cotton', 60, 39, 2, 2, true, { v: 1 }),
  P('ball', 'balloon', 41, 39, 1, 1),
  P('carousel', 'carousel', 37, 39, 4, 3, true, { say: ['小小旋轉木馬，馬兒都是扭蛋殼做的。', '投幣口貼著：「一次一枚像素幣」'] }),
  P('icecart', 'icecart', 53, 39, 2, 1), P('pl1', 'planter', 42, 36), P('pl2', 'planter', 57, 37, 1, 1, true, { v: 1 }),

  // ---------- 大街：路燈、號誌、販賣機、垃圾、三角錐、導引牌
  ...[2, 9, 16, 23].map((x, i) => P(`lampn${i}`, 'lamp', x, 18)), ...[40, 47, 54, 61].map((x, i) => P(`lampne${i}`, 'lamp', x, 18)),
  ...[2, 9, 16].map((x, i) => P(`lamps${i}`, 'lamp', x, 25)), ...[47, 54, 61].map((x, i) => P(`lampse${i}`, 'lamp', x, 25)),
  ...[3, 10, 40].map((y, i) => P(`lampw${i}`, 'lamp', 28, y)), ...[6, 33, 41].map((y, i) => P(`lampe${i}`, 'lamp', 35, y)),
  P('sig1', 'signal', 29, 19), P('sig2', 'signal', 34, 24), P('sig3', 'signal', 34, 19), P('sig4', 'signal', 29, 24),
  P('cone1', 'cone', 8, 18), P('cone2', 'cone', 20, 18), P('cone3', 'cone', 44, 25), P('cone4', 'cone', 45, 25),
  P('chev1', 'chevron', 21, 18, 2, 1), P('chev2', 'chevron', 7, 18, 1, 1), P('bar1', 'barrier', 11, 18, 3, 1),
  P('trash1', 'trash', 28, 13), P('bags1', 'bags', 35, 9, 1, 1), P('bags2', 'bags', 28, 34), P('trash2', 'trash', 35, 37),
  P('hyd1', 'hydrant', 42, 18), P('hyd2', 'hydrant', 19, 25), P('mail', 'mailbox', 57, 25), P('phone', 'phone', 28, 29, 1, 2),
  P('bench1', 'bench', 5, 25, 2, 1), P('bench2', 'bench', 50, 18, 2, 1),
  P('pl3', 'planter', 12, 25, 1, 1, true, { v: 2 }), P('pl4', 'planter', 44, 18, 1, 1, true, { v: 1 }), P('bike2', 'bike', 57, 18, 1, 1, true, { v: 1 }), P('bike3', 'bike', 26, 25, 1, 1, true, { v: 2 }),
  P('tree1', 'tree', 35, 29, 1, 1), P('tree2', 'tree', 28, 37, 1, 1), P('tree3', 'tree', 61, 25, 1, 1),

  // ---------- 地圖邊緣的街屋（填滿畫面，有霓虹與屋頂設備）
  P('blkS1', 'block', 6, 41, 6, 3, true, { v: 0 }), P('blkS2', 'block', 13, 41, 8, 3, true, { v: 1 }), P('blkS3', 'block', 43, 41, 7, 3, true, { v: 2 }), P('blkS4', 'block', 51, 41, 6, 3, true, { v: 3 }),
]

/** 屋頂上的貓（彩蛋）：站在機甲館屋頂邊 */
export const CAT = { x: 56, y: 3, egg: 'egg_cat' as StampCode, say: ['喵～（貓咪在屋頂上看月亮）', '牠好像一直盯著西北邊冒煙的地方……'], near: { x: 57, y: 3 } }

/** 怪獸區裂開塌陷的路面（不能走） */
export const CHASM: [number, number][] = [
  [10, 19], [11, 19], [12, 19], [13, 19], [11, 20], [12, 20], [13, 20], [14, 20], [12, 21], [13, 21], [14, 21], [15, 21], [16, 21], [13, 22], [14, 22], [15, 22],
]
const chasmSet = new Set(CHASM.map(([x, y]) => y * W + x))
export const isChasm = (x: number, y: number) => chasmSet.has(y * W + x)

export const START = { x: 34, y: 25 }

export function groundAt(x: number, y: number): Ground {
  const roadH = y >= 20 && y <= 23, roadV = x >= 30 && x <= 33
  if (roadH && (x === 28 || x === 29 || x === 34 || x === 35)) return 'cross'
  if (roadV && (y === 18 || y === 19 || y === 24 || y === 25)) return 'cross'
  if (roadH || roadV) return 'road'
  if (y === 18 || y === 19 || y === 24 || y === 25 || x === 28 || x === 29 || x === 34 || x === 35) return 'walk'
  return 'lot'
}
export function districtAt(x: number, y: number): District {
  if (x < 28 && y < 18) return 'kaiju'
  if (x > 35 && y < 18) return 'mecha'
  if (x < 28 && y > 25) return 'space'
  if (x > 35 && y > 25) return 'gacha'
  return 'street'
}

const solid = new Uint8Array(W * H)
for (const b of BUILDINGS) for (let y = b.y; y < b.y + b.h; y++) for (let x = b.x; x < b.x + b.w; x++) solid[y * W + x] = 1
for (const p of PROPS) if (p.solid) for (let y = p.y; y < p.y + p.h; y++) for (let x = p.x; x < p.x + p.w; x++) solid[y * W + x] = 1
for (const [x, y] of CHASM) solid[y * W + x] = 1
for (let x = 0; x < W; x++) { solid[x] = 1; solid[(H - 1) * W + x] = 1 }
for (let y = 0; y < H; y++) { solid[y * W] = 1; solid[y * W + W - 1] = 1 }

/** 腳踏車（可以騎走）：畫面和碰撞都由 ride.ts 管，不畫在靜態圖層 */
export interface BikeSpot { id: string; x: number; y: number; v: number }
export const bikeSpots = (): BikeSpot[] => { for (const p of PROPS) if (p.kind === 'bike') solid[p.y * W + p.x] = 0; for (const k of parkedAt) solid[k] = 0; parkedAt.clear(); return PROPS.filter((p) => p.kind === 'bike').map((p) => ({ id: p.id, x: p.x, y: p.y, v: p.v ?? 0 })) }
const parkedAt = new Set<number>()
/** 停一台腳踏車／騎走：這一格變成不能走／可以走 */
export function setBlock(x: number, y: number, on: boolean) { const k = y * W + x; solid[k] = on ? 1 : 0; if (on) parkedAt.add(k); else parkedAt.delete(k) }
/** 從這裡出發，四館門口都還走得到嗎（停腳踏車時用：不能把路堵死） */
export const doorsReachable = (x: number, y: number) => BUILDINGS.every((b) => (b.door.x === x && b.door.y === y) || findPath(x, y, b.door.x, b.door.y).length > 0)

export const walkable = (x: number, y: number) => x >= 0 && y >= 0 && x < W && y < H && !solid[y * W + x]

export function nearestWalkable(x: number, y: number) {
  if (walkable(x, y)) return { x, y }
  for (let r = 1; r < 10; r++) for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
    if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue
    if (walkable(x + dx, y + dy)) return { x: x + dx, y: y + dy }
  }
  return null
}

/** 廣度優先搜尋找路徑（四方向），回傳不含起點的路徑 */
export function findPath(sx: number, sy: number, tx: number, ty: number): { x: number; y: number }[] {
  if (sx === tx && sy === ty) return []
  const prev = new Int32Array(W * H).fill(-1)
  const q = new Int32Array(W * H); let qh = 0, qt = 0
  q[qt++] = sy * W + sx; prev[sy * W + sx] = sy * W + sx
  while (qh < qt) {
    const cur = q[qh++]
    const cx = cur % W, cy = Math.floor(cur / W)
    if (cx === tx && cy === ty) break
    for (const [dx, dy] of [[0, 1], [1, 0], [0, -1], [-1, 0]]) {
      const nx = cx + dx, ny = cy + dy, ni = ny * W + nx
      if (walkable(nx, ny) && prev[ni] === -1) { prev[ni] = cur; q[qt++] = ni }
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
export function adjacentProp(x: number, y: number) {
  for (const [dx, dy] of [[0, -1], [0, 1], [-1, 0], [1, 0]]) { const p = propAt(x + dx, y + dy); if (p?.say) return p }
  return null
}

/** 目前位置的地名（左上角顯示） */
export function placeName(x: number, y: number) {
  const d = doorAt(x, y)
  if (d) return { kaiju: '怪獸館門口', mecha: '機甲館門口', space: '太空館門口', gacha: '扭蛋館門口' }[d.id]
  if (x >= 28 && x <= 35 && y >= 18 && y <= 25) return '十字路口'
  const dist = districtAt(x, y)
  if (dist === 'kaiju') return '廢墟街區'
  if (dist === 'mecha') return '第七格納庫'
  if (dist === 'space') return '發射台廣場'
  if (dist === 'gacha') return '糖果街'
  return y >= 20 && y <= 23 ? '像素大道' : x >= 30 && x <= 33 ? '玩具大道' : '人行道'
}
