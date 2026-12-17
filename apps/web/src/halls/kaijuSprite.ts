/**
 * 荒頸獸主視覺：Blender 預先算好的影格（透明背景 webp），一次只畫一張完整的影格（不交叉淡入，不會有殘影）。
 * 整隻怪獸是同一套骨架算出來的（髖、膝、踝用 IK 走路，脖子、下顎、一節一節的尾巴），每格都有真的動態模糊。
 * - hero：主畫面循環 144 張（每秒 15 張、9.6 秒）：走路（重心起伏、左右晃、扭腰、尾巴反向擺）＋中間一段噴火
 *         （頭先往後上仰蓄力 → 猛力往前下探噴出 → 頭順著火柱慢慢抬起，火柱就從腳前一路掃向遠方）
 * - roar：現身時的咆哮 32 張（每秒 20 張、1.6 秒），結束的姿勢＝hero 第 0 張
 * - 開場掃尾（每秒 30 張）：只用尾巴那一層（身體一直在畫面外），尾巴畫在玩具舖前面；
 *   橫式螢幕與直式手機各有一套鏡頭（直式的鏡頭比較廣，手機上看得到整段尾巴，不會只剩背棘特寫）
 * 全部是 3D 模型算出來、再做成 2D 動漫上色（乾淨的明暗色塊＋描線；牙齒、爪子、趾甲另外畫成象牙白）
 * 每一格都附上白眼、嘴巴、下顎關節、兩腳在畫面上的位置（Blender 算出來的）：火柱一定從嘴裡、順著頭的方向噴出來。
 * 模型：〈Tyrant King - Tyrannosaurus〉by Marcel Schanz、手臂取自〈Muscular Lizardman〉by Roch（皆為 Sketchfab，CC BY 4.0），改造成原創的荒頸獸
 */
type Ctx = CanvasRenderingContext2D
export type KaijuAnim = 'hero' | 'roar'
type Pt = [number, number]
type Manifest = {
  v: number
  w: number; h: number
  /** 腳底在影格裡的高度比例（0＝頂、1＝底）、身體中心的水平比例 */
  foot: number; cx: number
  fps: Record<KaijuAnim, number>
  n: Record<KaijuAnim, number>
  eyes: Record<KaijuAnim, Pt[]>
  mouths: Record<KaijuAnim, Pt[]>
  /** 下顎關節：從這裡到嘴巴＝上下顎張開的中線，就是頭朝的方向 */
  hinges: Record<KaijuAnim, Pt[]>
  /** 每格兩隻腳踩地的位置 [近側x, 近側y, 遠側x, 遠側y] */
  feet: Record<KaijuAnim, number[][]>
  /** 走路時踩地那隻腳在畫面上每秒往右移多少（影格寬度為單位）：整隻往左平移同樣的速度，腳就不會滑 */
  walk: number
  loopMs: number
  /** hero 循環裡火柱噴出來的時段（毫秒） */
  fireWin: [number, number]
  /** 火柱比上下顎中線再往下偏幾度（火從張大的下顎往下噴） */
  beamBias: number
  /** hero 循環裡腳踩下去的時間點（毫秒） */
  steps: number[]
  /** 開場掃尾（橫式）／tailP（直式手機）：第 first～end-1 格有影格（之前尾巴還在畫面外）；cut＝影格往左推出畫面的比例；
   *  gx/gy＝玩具舖地面在影格裡的位置；lead[i][r]＝第 i 格、第 r 列（共 24 列）尾巴最右邊的位置（-1＝這列沒有尾巴） */
  tail?: TailSet
  tailP?: TailSet
}
type TailSet = { w: number; h: number; first: number; end: number; fps: number; gx: number; gy: number; cut: number; lead: number[][] }
const BASE = '/kaiju/'
let M: Manifest | null = null
const frames: Record<KaijuAnim, HTMLImageElement[]> = { hero: [], roar: [] }
const tailT: (HTMLImageElement | null)[] = []
let tailSet: TailSet | null = null
let started = false
let tailDone: () => void = () => {}
/** 開場掃尾的影格載好（或載入失敗、或等太久）時完成；開場要等它，免得尾巴還沒載到就掃過去了 */
export const kaijuTailReady = new Promise<void>((ok) => { tailDone = ok })

const pad = (n: number, d = 2) => String(n).padStart(d, '0')
function img(src: string) {
  const i = new Image()
  i.decoding = 'async'
  i.src = src
  return (i.decode ? i.decode() : new Promise((ok, no) => { i.onload = ok; i.onerror = no })).then(() => i)
}
/** 載入一整段影格；萬一某一張解不開，就用前一張（或後一張）補上，不會整段都不見 */
async function loadSeq(name: (i: number) => string, n: number) {
  const r = await Promise.all(Array.from({ length: n }, (_, i) => img(BASE + name(i)).catch(() => null)))
  for (let i = 0; i < n; i++) if (!r[i]) r[i] = r[i - 1] ?? r.slice(i + 1).find((x) => x) ?? null
  if (r.some((x) => !x)) throw new Error('frames')
  return r as HTMLImageElement[]
}

/** 第一次進到怪獸館時才開始下載（不擋首屏）：開場掃尾 → 咆哮 → 主畫面循環 */
export function loadKaijuSprite() {
  if (started || typeof Image === 'undefined') return
  started = true
  // 網路太慢時最多等 8 秒，之後開場照樣播（尾巴載到哪就畫到哪）
  setTimeout(() => tailDone(), 8000)
  fetch(BASE + 'manifest.json')
    .then((r) => (r.ok ? r.json() : Promise.reject(new Error('manifest'))))
    .then(async (m: Manifest) => {
      if (m.v !== 5) throw new Error('manifest version')
      M = m
      // 直式螢幕（手機）用直式鏡頭那一套；只下載用得到的那一套
      const portrait = typeof window !== 'undefined' && window.innerHeight > window.innerWidth * 1.15
      const set = portrait && m.tailP ? m.tailP : m.tail
      if (set) {
        // 開場只看得到尾巴（身體一直在畫面外），所以只下載尾巴那一層
        const tag = set === m.tailP ? 'tp' : 'tt'
        const t = await loadSeq((i) => `${tag}_${pad(set.first + i, 3)}.webp`, set.end - set.first).catch(() => [] as HTMLImageElement[])
        if (t.length) { tailT.push(...Array<null>(set.first).fill(null), ...t); tailSet = set }
      }
      tailDone()
      frames.roar = await loadSeq((i) => `roar_${pad(i)}.webp`, m.n.roar)
      frames.hero = await loadSeq((i) => `hero_${pad(i, 3)}.webp`, m.n.hero)
    })
    .catch(() => { tailDone() /* 載不到就用平面版 */ })
}
export const kaijuSpriteReady = () => !!M && (frames.hero.length > 0 || frames.roar.length > 0)
/** 走路速度、循環長度、噴火時段等（還沒載到 manifest 時回傳 null） */
export const kaijuMeta = () => M
/** 開場掃尾的影格（還沒載好時回傳 null）；tail[i] 在 first 之前是 null（尾巴還在畫面外） */
export const kaijuTailSeq = () => (tailSet && tailT.length === tailSet.end ? { tail: tailT, n: tailSet.end, ...tailSet } : null)

/** ang＝火柱方向（畫面座標的弧度，0＝往右、π/2＝往下）：順著這一格頭朝的方向（下顎關節→嘴巴），再往下偏 beamBias 度 */
export type SpriteHit = { ex: number; ey: number; mx: number; my: number; ang: number; s: number; dw: number; feet: [number, number, number, number] }

/**
 * 畫巨獸：頭頂對齊 top、腳底對齊 foot（可以在畫面外），身體中心在 cx。
 * anim＝'hero' 時 ms 是循環裡的時間；'roar' 時 ms 是咆哮開始後經過的時間（播完停在最後一張＝hero 第 0 張的姿勢）。
 */
export function drawKaijuSprite(ctx: Ctx, cx: number, top: number, foot: number, anim: KaijuAnim, ms: number): SpriteHit | null {
  if (!M) return null
  let kind: KaijuAnim = anim
  let i: number
  if (kind === 'hero' && !frames.hero.length) { kind = 'roar'; i = M.n.roar - 1 }
  else if (kind === 'hero') { const n = frames.hero.length; i = ((Math.floor((ms / 1000) * M.fps.hero) % n) + n) % n }
  else { const n = M.n.roar; i = Math.min(n - 1, Math.max(0, Math.floor((ms / 1000) * M.fps.roar))) }
  const im = frames[kind][i]
  if (!im) return null
  const dh = (foot - top) / M.foot, dw = dh * (M.w / M.h)
  const x = cx - M.cx * dw, y = top
  // 影格通常是縮小畫的：用高品質縮放（不然牙齒、描線這種細小的黑白細節在移動時會一閃一閃）
  const q0 = ctx.imageSmoothingQuality, e0 = ctx.imageSmoothingEnabled
  ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(im, x, y, dw, dh)
  ctx.imageSmoothingQuality = q0; ctx.imageSmoothingEnabled = e0
  const [ex, ey] = M.eyes[kind][i], [mx, my] = M.mouths[kind][i], f = M.feet[kind][i]
  // 頭朝的方向：這一格和下一格之間依時間內插（影格每秒 15 張，火柱的轉動要更順）
  const headAng = (j: number) => {
    const [hx, hy] = M!.hinges?.[kind]?.[j] ?? M!.eyes[kind][j], [qx, qy] = M!.mouths[kind][j]
    return Math.atan2((qy - hy) * dh, (qx - hx) * dw)
  }
  const fps = M.fps[kind], nn = M.n[kind], fr = (ms / 1000) * fps
  const j = kind === 'hero' ? (i + 1) % nn : Math.min(nn - 1, i + 1), u = kind === 'hero' || fr < nn - 1 ? Math.min(1, Math.max(0, fr - Math.floor(fr))) : 0
  let a0 = headAng(i), a1 = headAng(j)
  if (a1 - a0 > Math.PI) a1 -= 2 * Math.PI; else if (a0 - a1 > Math.PI) a1 += 2 * Math.PI
  // 巨獸面向左邊：往下偏＝角度往 π/2 轉（減掉 bias）
  const ang = a0 + (a1 - a0) * u - ((M.beamBias ?? 0) * Math.PI) / 180
  return { ex: x + ex * dw, ey: y + ey * dh, mx: x + mx * dw, my: y + my * dh, ang, s: dh / 900, dw, feet: [x + f[0] * dw, y + f[1] * dh, x + f[2] * dw, y + f[3] * dh] }
}
