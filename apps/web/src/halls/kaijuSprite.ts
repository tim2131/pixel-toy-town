/**
 * 荒頸獸主視覺：Blender 預先算好的影格（透明背景 webp），一次只畫一張完整的影格（不交叉淡入，不會有殘影）。
 * 整隻怪獸是同一套骨架算出來的（髖、膝、踝用 IK 走路，脖子、下顎、一節一節的尾巴），每格都有真的動態模糊。
 * - hero：主畫面循環 144 張（每秒 15 張、9.6 秒）：走路（重心起伏、左右晃、扭腰、尾巴反向擺）＋中間一段噴火
 *         （頭先往後上仰蓄力 → 猛力往前下探噴出 → 頭順著火柱慢慢抬起，火柱就從腳前一路掃向遠方）
 * - roar：現身時的咆哮 32 張（每秒 20 張、1.6 秒），結束的姿勢＝hero 第 0 張
 * - 開場掃尾（每秒 30 張）：只用尾巴那一層（身體一直在畫面外），尾巴畫在玩具舖前面；
 *   橫式螢幕與直式手機各有一套鏡頭（直式的鏡頭比較廣，手機上看得到整段尾巴，不會只剩背棘特寫）
 * 全部是寫實材質的 3D 算圖（鱗片皮膚、琥珀色半透光背棘、牙爪各自的材質）；日夜的明暗由網頁端調色
 * 噴火前先蓄熱：背棘從尾巴往脖子一節一節亮起，接著喉嚨發光，噴完再慢慢冷卻（時間對齊 manifest 的 fireWin）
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
const BASE = '/kaiju/', VER = 6          // 換整套影格時 VER 加一：檔名不變，網址帶版本，瀏覽器不會拿到舊圖
const url = (name: string) => `${BASE}${name}?v=${VER}`
type Frame = ImageBitmap | HTMLImageElement
let M: Manifest | null = null
/**
 * 主畫面／咆哮的影格：壓縮檔（每張約 20KB）全部留著，解碼後的點陣圖只留「正在播的這一段」。
 * 全部解開來一張約 1～2MB、總共好幾百 MB，記憶體或顯示卡吃緊時瀏覽器會把畫布清空（畫面一閃一閃）；
 * 改成邊播邊解碼：往後先解 AHEAD 張，播過的馬上釋放，同時最多只有幾十張在記憶體裡。
 */
type Seq = { kind: KaijuAnim; n: number; name: (i: number) => string; blobs: (Promise<Blob> | undefined)[]; bm: (Frame | null)[]; busy: Set<number>; w: number; h: number; scale: number; keepAll: boolean }
const seqs: Partial<Record<KaijuAnim, Seq>> = {}
const AHEAD = 24
let decoding = 0
/** 壓縮檔快取：同一個檔只下載一次（首頁先預抓的、開場與主畫面要用的都從這裡拿），解碼後的點陣圖才會釋放 */
const BLOBS = new Map<string, Promise<Blob>>()
function getBlob(name: string, low = false): Promise<Blob> {
  let p = BLOBS.get(name)
  if (!p) {
    p = fetch(url(name), low ? ({ priority: 'low' } as RequestInit) : undefined).then((r) => (r.ok ? r.blob() : Promise.reject(new Error(String(r.status)))))
    p.catch(() => BLOBS.delete(name))
    BLOBS.set(name, p)
  }
  return p
}
/**
 * 開場動畫播放中先不要解碼：解碼（縮圖、配記憶體、上傳顯示卡）跟開場搶資源，第一次進館會卡一下。
 * 開場一開始播就暫停，收尾（粉塵散開）時再繼續；已經排隊的照順序等。
 */
let hold = false
let unhold: Promise<void> = Promise.resolve()
let release = () => {}
export function holdKaijuDecode(on: boolean) {
  if (on === hold) return
  hold = on
  if (on) unhold = new Promise<void>((r) => { release = r })
  else release()
}
function makeSeq(kind: KaijuAnim, name: (i: number) => string, n: number, w: number, h: number, scale: number, keepAll: boolean): Seq {
  // 開場要整段先備好的（掃尾、咆哮）一次全部發出下載；主畫面循環 144 張改成「播到哪、往後抓多少」，
  // 不然一百多個請求同時回來，手機的主執行緒光處理回應就會卡一下
  const blobs: (Promise<Blob> | undefined)[] = keepAll ? Array.from({ length: n }, (_, i) => getBlob(name(i))) : Array(n).fill(undefined)
  blobs.forEach((b) => b?.catch(() => {}))
  return { kind, n, name, blobs, bm: Array(n).fill(null), busy: new Set(), w, h, scale, keepAll }
}
function blobOf(q: Seq, i: number): Promise<Blob> {
  let b = q.blobs[i]
  if (!b) { b = q.blobs[i] = getBlob(q.name(i)); b.catch(() => { q.blobs[i] = undefined }) }
  return b
}
/** 解一張 */
async function decodeOne(q: Seq, i: number) {
  q.busy.add(i); decoding++
  try { if (hold) await unhold; q.bm[i] = await decode(blobOf(q, i), url(q.name(i)), q.w, q.h, q.scale) } catch { /* 解不開就留空，畫的時候用前一張 */ } finally { q.busy.delete(i); decoding-- }
}
/** 邊播邊解：同時最多 3 張在解，避免一口氣塞爆 */
function want(q: Seq, i: number) {
  if (q.bm[i] || q.busy.has(i) || decoding >= 3) return
  void decodeOne(q, i)
}
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))
/** 先把一整段解好（咆哮、主畫面開頭幾張）：照順序、3 張同時解 */
async function prefetch(q: Seq, from: number, count: number) {
  const idx = Array.from({ length: Math.min(count, q.n) }, (_, k) => (from + k) % q.n)
  let next = 0
  const worker = async () => {
    while (next < idx.length) {
      const i = idx[next++]
      while (q.busy.has(i)) await sleep(10)
      if (!q.bm[i]) await decodeOne(q, i)
    }
  }
  await Promise.all([worker(), worker(), worker()])
}
/** 播到第 i 張：往後排解碼、釋放已經播過的（只留後面 AHEAD 張和前面 2 張） */
function keepWindow(q: Seq, i: number, shown: number) {
  for (let k = 0; k < AHEAD; k++) want(q, (i + k) % q.n)
  // 下載比解碼再往前多抓一段（每往前播一格，最多只多發一個請求）
  if (!q.keepAll) for (let k = AHEAD; k < AHEAD * 2; k++) blobOf(q, (i + k) % q.n)
  if (q.keepAll) return
  for (let j = 0; j < q.n; j++) {
    const d = (j - i + q.n) % q.n
    if (j !== shown && d > AHEAD && d < q.n - 2 && q.bm[j]) { const f = q.bm[j]!; if ('close' in f) f.close(); q.bm[j] = null }
  }
}
/**
 * 第 i 張還沒解好時：用往前最近一張已經解好的（停一格，不會空白閃一下）。
 * 正在顯示的那一張一定留著，等下一張解好才釋放：慢的手機解碼追不上播放時只會變成少幾格，不會整隻不見。
 */
function frameAt(q: Seq, i: number): { f: Frame; i: number } | null {
  let hit: { f: Frame; i: number } | null = null
  for (let k = 0; k < q.n; k++) { const j = (i - k + q.n) % q.n, f = q.bm[j]; if (f) { hit = { f, i: j }; break } }
  keepWindow(q, i, hit ? hit.i : -1)
  return hit
}
let heroOk = false, roarOk = false
const tailT: (Frame | null)[] = []
let tailSet: TailSet | null = null
let started = false
let manifestP: Promise<Manifest | null> | null = null
let tailP: Promise<void> | null = null

const pad = (n: number, d = 2) => String(n).padStart(d, '0')
/**
 * 解碼一張影格：用 createImageBitmap 在背景執行緒解碼，並直接縮成實際要畫的大小
 * （影格常常是縮小畫的，原尺寸整套解開來要好幾百 MB，記憶體一吃緊瀏覽器會把畫布內容丟掉、畫面也會卡）
 */
async function decode(get: Promise<Blob>, src: string, w: number, h: number, scale: number): Promise<Frame> {
  if (typeof createImageBitmap === 'function') {
    const b = await get
    if (scale < 0.97) return createImageBitmap(b, { resizeWidth: Math.max(1, Math.round(w * scale)), resizeHeight: Math.max(1, Math.round(h * scale)), resizeQuality: 'high' })
    return createImageBitmap(b)
  }
  const i = new Image()
  i.decoding = 'async'
  i.src = src
  await (i.decode ? i.decode() : new Promise((ok, no) => { i.onload = ok; i.onerror = no }))
  return i
}
/**
 * 載入一整段影格：下載全部同時發出去（HTTP/2 很快），解碼一次最多 conc 張（不會一口氣塞爆）；
 * 萬一某一張解不開，就用前一張（或後一張）補上
 */
async function loadSeq(name: (i: number) => string, n: number, w: number, h: number, scale: number, conc = 3) {
  const bitmap = typeof createImageBitmap === 'function'
  const gets = Array.from({ length: n }, (_, i) => (bitmap ? getBlob(name(i)) : Promise.resolve(new Blob())))
  gets.forEach((g) => g.catch(() => {}))
  const r: (Frame | null)[] = Array(n).fill(null)
  let next = 0
  const worker = async () => { while (next < n) { const i = next++; r[i] = await decode(gets[i], url(name(i)), w, h, scale).catch(() => null) } }
  await Promise.all(Array.from({ length: Math.min(conc, n) }, worker))
  for (let i = 0; i < n; i++) if (!r[i]) r[i] = r[i - 1] ?? r.slice(i + 1).find((x) => x) ?? null
  if (r.some((x) => !x)) throw new Error('frames')
  return r as Frame[]
}
const getManifest = () => (manifestP ??= fetch(url('manifest.json'))
  .then((r) => (r.ok ? r.json() : Promise.reject(new Error('manifest'))))
  .then((m: Manifest) => { if (m.v !== VER) throw new Error('manifest version'); M = m; return m })
  .catch(() => null))
/** 頁首巨獸實際會畫多大（裝置像素）：影格只解到這個大小就好 */
function heroScale(m: Manifest) {
  if (typeof window === 'undefined') return 1
  const hh = document.querySelector('.hall-hero')?.getBoundingClientRect().height || window.innerHeight * 0.58
  const dpr = Math.min(window.devicePixelRatio || 1, 2, Math.sqrt(1_600_000 / Math.max(1, window.innerWidth * hh)))
  return Math.min(1, Math.max(0.4, (hh * 1.28 * dpr * 1.08) / m.h))
}
/** 開場掃尾的影格：開場要等它（免得尾巴還沒載到就掃過去）；播完會釋放，下次開場再重新解碼（瀏覽器已經快取，很快） */
export function loadKaijuTail(): Promise<void> {
  if (tailSet && tailT.length) return Promise.resolve()
  return (tailP ??= getManifest().then(async (m) => {
    if (!m) return
    // 直式螢幕（手機）用直式鏡頭那一套；只下載用得到的那一套
    const portrait = typeof window !== 'undefined' && window.innerHeight > window.innerWidth * 1.15
    const set = portrait && m.tailP ? m.tailP : m.tail
    if (!set) return
    const tag = set === m.tailP ? 'tp' : 'tt'
    const t = await loadSeq((i) => `${tag}_${pad(set.first + i, 3)}.webp`, set.end - set.first, set.w, set.h, 1, 4).catch(() => [] as Frame[])
    if (t.length) { tailT.length = 0; tailT.push(...Array<null>(set.first).fill(null), ...t); tailSet = set }
  }).finally(() => { tailP = null }))
}
/** 開場播完：尾巴的影格用不到了，馬上釋放記憶體 */
export function releaseKaijuTail() {
  for (const f of tailT) if (f && 'close' in f) f.close()
  tailT.length = 0; tailSet = null
}
let roarP: Promise<void> | null = null
/** 咆哮整段（網頁從粉塵裡露出來時巨獸正在咆哮）：跟開場掃尾同時下載、解碼，開場等這兩段都好了才開始播 */
export function loadKaijuRoar(): Promise<void> {
  if (typeof Image === 'undefined') return Promise.resolve()
  return (roarP ??= getManifest().then(async (m) => {
    if (!m) return
    const roar = (seqs.roar ??= makeSeq('roar', (i) => `roar_${pad(i)}.webp`, m.n.roar, m.w, m.h, heroScale(m), true))
    await prefetch(roar, 0, m.n.roar)
    roarOk = roar.bm.every((f) => f)
  }).catch(() => {}))
}
/** 第一次進到怪獸館時才開始下載（不擋首屏）：開場掃尾＋咆哮（整段解好）→ 主畫面循環（先解開頭幾張，其餘邊播邊解；開場播放中暫停） */
export function loadKaijuSprite(withTail = false) {
  if (started || typeof Image === 'undefined') return
  started = true
  // 沒有開場（直接連到 #list、減少動態）時不用掃尾那一段，省掉幾十張的下載與解碼；有開場時等掃尾下載完才開始抓主畫面
  void Promise.all([withTail ? loadKaijuTail() : (tailP ?? Promise.resolve()), loadKaijuRoar()]).then(async () => {
    const m = await getManifest()
    if (!m) return
    // 開場這時候正要開始播：主畫面的 144 張連下載都等收尾再開始（一百多個請求同時回來也會讓開場頓一下）
    await sleep(0)
    if (hold) await unhold
    const hero = (seqs.hero = makeSeq('hero', (i) => `hero_${pad(i, 3)}.webp`, m.n.hero, m.w, m.h, heroScale(m), false))
    await prefetch(hero, 0, AHEAD)
    heroOk = hero.bm.slice(0, AHEAD).some((f) => f)
  }).catch(() => {}).finally(() => { settled = true })
}
let pre = false
/**
 * 還在首頁、看起來快要進怪獸館的時候（走進怪獸區、滑鼠移到怪獸館、電腦網路順時閒置幾秒），
 * 先把開場要用的檔案抓下來（只下載、不解碼，約 2.5MB）：第一次進館就不用等網路。省流量模式不抓
 */
export function prefetchKaijuFiles() {
  if (pre || typeof window === 'undefined') return
  const c = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection
  if (c?.saveData) return
  pre = true
  void getManifest().then((m) => {
    if (!m) return
    const portrait = window.innerHeight > window.innerWidth * 1.15
    const set = portrait && m.tailP ? m.tailP : m.tail
    if (set) { const tag = set === m.tailP ? 'tp' : 'tt'; for (let i = set.first; i < set.end; i++) void getBlob(`${tag}_${pad(i, 3)}.webp`, true).catch(() => {}) }
    for (let i = 0; i < m.n.roar; i++) void getBlob(`roar_${pad(i)}.webp`, true).catch(() => {})
  })
}
let settled = false
/** 影格下載已經結束（成功或失敗）：失敗時才退回程式畫的巨獸；還在下載時什麼都不畫（不白算、也不會先閃一隻不一樣的） */
export const kaijuSpriteSettled = () => settled
/** 真的一張都載不到（離線、檔案被擋）：這時才退回程式畫的巨獸；只是還沒解好的話不換，免得閃一隻不一樣的 */
export const kaijuSpriteFailed = () => settled && !heroOk && !roarOk
export const kaijuSpriteReady = () => !!M && (heroOk || roarOk)
/** 走路速度、循環長度、噴火時段等（還沒載到 manifest 時回傳 null） */
export const kaijuMeta = () => M
/** 開場掃尾的影格（還沒載好時回傳 null）；tail[i] 在 first 之前是 null（尾巴還在畫面外） */
export const kaijuTailSeq = () => (tailSet && tailT.length === tailSet.end ? { tail: tailT, n: tailSet.end, ...tailSet } : null)

/** ang＝火柱方向（畫面座標的弧度，0＝往右、π/2＝往下）：順著這一格頭朝的方向（下顎關節→嘴巴），再往下偏 beamBias 度 */
export type SpriteHit = { ex: number; ey: number; mx: number; my: number; ang: number; s: number; dw: number; feet: [number, number, number, number]; /** 實際畫出來的那一格在循環裡的時間（毫秒） */ at: number }

/**
 * 融入場景的調色（寫實影格是用中性的天光算的，日、夜共用同一套檔案）：
 * mul＝由上到下的光色（相乘）、haze＝越靠近地面越濃的空氣透視（蓋在巨獸身上，不影響透明的地方）
 */
export type KaijuTone = { mul: [string, string, string]; haze: string; hazeTop: number; hazeBottom: number }
let toneC: HTMLCanvasElement | null = null
function toned(im: Frame, dw: number, dh: number, t: KaijuTone, k: number): HTMLCanvasElement | null {
  const w = Math.max(1, Math.round(Math.min(im.width, dw * k))), h = Math.max(1, Math.round((w * dh) / dw))
  const c = (toneC ??= document.createElement('canvas'))
  if (c.width !== w || c.height !== h) { c.width = w; c.height = h }
  const g = c.getContext('2d')
  if (!g || (g as Ctx & { isContextLost?: () => boolean }).isContextLost?.()) return null
  g.globalAlpha = 1; g.globalCompositeOperation = 'copy'; g.imageSmoothingQuality = 'high'
  g.drawImage(im, 0, 0, w, h)
  const m = g.createLinearGradient(0, 0, 0, h)
  m.addColorStop(0, t.mul[0]); m.addColorStop(0.45, t.mul[1]); m.addColorStop(1, t.mul[2])
  g.globalCompositeOperation = 'multiply'; g.fillStyle = m; g.fillRect(0, 0, w, h)
  const a = g.createLinearGradient(0, 0, 0, h)
  a.addColorStop(0.28, `rgba(${t.haze},${t.hazeTop})`); a.addColorStop(0.72, `rgba(${t.haze},${t.hazeBottom})`)
  g.globalCompositeOperation = 'source-over'; g.fillStyle = a; g.fillRect(0, 0, w, h)
  g.globalCompositeOperation = 'destination-in'; g.drawImage(im, 0, 0, w, h)
  g.globalCompositeOperation = 'source-over'
  return c
}

/**
 * 畫巨獸：頭頂對齊 top、腳底對齊 foot（可以在畫面外），身體中心在 cx。
 * anim＝'hero' 時 ms 是循環裡的時間；'roar' 時 ms 是咆哮開始後經過的時間（播完停在最後一張＝hero 第 0 張的姿勢）。
 */
export function drawKaijuSprite(ctx: Ctx, cx: number, top: number, foot: number, anim: KaijuAnim, ms: number, tone?: KaijuTone): SpriteHit | null {
  if (!M) return null
  let kind: KaijuAnim = anim
  let i: number
  if (kind === 'hero' && !heroOk) { kind = 'roar'; i = M.n.roar - 1 }
  else if (kind === 'hero') { const n = M.n.hero; i = ((Math.floor((ms / 1000) * M.fps.hero) % n) + n) % n }
  else { const n = M.n.roar; i = Math.min(n - 1, Math.max(0, Math.floor((ms / 1000) * M.fps.roar))) }
  const q = seqs[kind]
  const hit = q ? frameAt(q, i) : null
  if (!hit) return null
  const im = hit.f
  i = hit.i   // 眼睛的光、火柱的起點要對到「實際畫出來的那一格」
  const dh = (foot - top) / M.foot, dw = dh * (M.w / M.h)
  const x = cx - M.cx * dw, y = top
  // 影格通常是縮小畫的：用高品質縮放（不然牙齒、描線這種細小的黑白細節在移動時會一閃一閃）
  const q0 = ctx.imageSmoothingQuality, e0 = ctx.imageSmoothingEnabled
  ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high'
  const g = tone && toned(im, dw, dh, tone, (ctx.getTransform?.().a || 1))
  ctx.drawImage(g || im, x, y, dw, dh)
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
  return { ex: x + ex * dw, ey: y + ey * dh, mx: x + mx * dw, my: y + my * dh, ang, s: dh / 900, dw, feet: [x + f[0] * dw, y + f[1] * dh, x + f[2] * dw, y + f[3] * dh], at: (i / fps) * 1000 }
}
