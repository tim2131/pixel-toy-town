// 怪獸館的「寫實新聞片」場景：高解析度繪製，濃霧、灰燼、探照燈光束、火光、膠片顆粒與暗角
// 巨獸為原創的「荒頸獸 RUDO」（以粗脖巨蜥為原型的雙足巨獸），不使用任何既有作品角色
import { lossGen, newCanvas } from './canvasLoss'
import { rng } from '../pixel/grid'
import { buildCity, type Fire } from './kaijuCity'
import { drawBits, drawHouse, drawHouseDust, makeHouse, type House } from './kaijuHouse'
import { drawKaijuSprite, kaijuMeta, kaijuSpriteFailed, kaijuTailSeq, loadKaijuSprite, type KaijuTone, type SpriteHit } from './kaijuSprite'
import { drawTailStrips, TAIL_PIVOT_PT, TAIL_SEGS, tailSpan, drawKaijuBody, drawKaijuGlow, drawTailCloseup, idlePose, makeKaijuArt, type KaijuArt } from './kaijuPaint'

type Ctx = CanvasRenderingContext2D
interface Layers { w: number; h: number; far: HTMLCanvasElement; mid: HTMLCanvasElement; near: HTMLCanvasElement; noise: HTMLCanvasElement; art: KaijuArt; dpr: number; fires: Fire[]; gen: number }

/** 日間模式：霧濛濛、滿天煙塵的白天（不是夜裡的火光） */
let DAY = false
export const setKaijuDay = (d: boolean) => { DAY = d }

const cvs = (w: number, h: number) => newCanvas(w, h)

/** 膠片顆粒（重複使用的雜訊圖） */
function makeNoise() {
  const noise = cvs(256, 256)
  const z = noise.getContext('2d')!, img = z.createImageData(256, 256)
  for (let i = 0; i < img.data.length; i += 4) { const v = Math.random() * 255; img.data[i] = img.data[i + 1] = img.data[i + 2] = v; img.data[i + 3] = Math.random() < 0.5 ? 26 : 0 }
  z.putImageData(img, 0, 0)
  return noise
}
export function makeLayers(w: number, h: number, dpr = 1): Layers {
  const noise = makeNoise()
  const { far, mid, near, fires } = buildCity(w, h)
  return { w, h, far, mid, near, noise, art: makeKaijuArt(Math.min(1.6, h / 330) * dpr), dpr, fires, gen: lossGen() }
}

function sky(ctx: Ctx, w: number, h: number, t: number) {
  const g = ctx.createLinearGradient(0, 0, 0, h)
  if (DAY) { g.addColorStop(0, '#a9a397'); g.addColorStop(0.45, '#cbc2b1'); g.addColorStop(0.72, '#ddd2bf'); g.addColorStop(1, '#a59885') }
  else { g.addColorStop(0, '#1d1a17'); g.addColorStop(0.45, '#4a3e33'); g.addColorStop(0.7, '#8a6a49'); g.addColorStop(1, '#3a2c20') }
  ctx.fillStyle = g; ctx.fillRect(0, 0, w, h)
  if (DAY) {
    // 白天：太陽被煙塵遮住，只剩一團發白的光暈
    const sg = ctx.createRadialGradient(w * 0.3, h * 0.22, 0, w * 0.3, h * 0.22, h * 0.6)
    sg.addColorStop(0, 'rgba(255,250,236,.55)'); sg.addColorStop(0.3, 'rgba(250,240,220,.2)'); sg.addColorStop(1, 'rgba(250,240,220,0)')
    ctx.fillStyle = sg; ctx.fillRect(0, 0, w, h)
    return
  }
  // 廢墟後面的火光（會閃動）
  for (const [x, s, ph] of [[0.18, 1, 0], [0.55, 1.3, 1.7], [0.86, 0.9, 3.1]] as const) {
    const f = 0.75 + Math.sin(t / 180 + ph) * 0.12 + Math.sin(t / 67 + ph) * 0.06
    const rg = ctx.createRadialGradient(w * x, h * 0.7, 0, w * x, h * 0.7, h * 0.5 * s)
    rg.addColorStop(0, `rgba(255,140,60,${0.55 * f})`); rg.addColorStop(0.4, `rgba(200,90,40,${0.22 * f})`); rg.addColorStop(1, 'rgba(0,0,0,0)')
    ctx.fillStyle = rg; ctx.fillRect(0, 0, w, h)
  }
}

function fog(ctx: Ctx, w: number, h: number, y: number, thick: number, alpha: number, t: number) {
  const fc = DAY ? '206,196,178' : '120,105,88', pc = DAY ? '214,204,186' : '140,122,100'
  if (DAY) alpha = Math.min(0.9, alpha * 1.35)
  const g = ctx.createLinearGradient(0, y - thick, 0, y + thick)
  g.addColorStop(0, `rgba(${fc},0)`); g.addColorStop(0.5, `rgba(${fc},${alpha})`); g.addColorStop(1, `rgba(${fc},0)`)
  ctx.fillStyle = g; ctx.fillRect(0, y - thick, w, thick * 2)
  // 緩慢飄動的霧團
  for (let i = 0; i < 6; i++) {
    const x = ((i / 6) * w + t * 0.008 * (i % 2 ? 1 : -1) + w) % (w + 200) - 100
    const rg = ctx.createRadialGradient(x, y, 0, x, y, thick * 1.6)
    rg.addColorStop(0, `rgba(${pc},${alpha * 0.6})`); rg.addColorStop(1, `rgba(${pc},0)`)
    ctx.fillStyle = rg; ctx.fillRect(x - thick * 1.6, y - thick * 1.6, thick * 3.2, thick * 3.2)
  }
}

/** 白天的空氣透視：越遠越淡、越白 */
function haze(ctx: Ctx, w: number, h: number, a: number) { if (!DAY) return; ctx.fillStyle = `rgba(214,204,186,${a})`; ctx.fillRect(0, 0, w, h) }

/** 探照燈光束（加亮疊色），回傳光束目前的角度，用來判斷是否照到巨獸 */
function beams(ctx: Ctx, w: number, h: number, t: number) {
  const out: number[] = []
  if (DAY) { for (const [, sp, ph] of [[0, 0.00045, 0], [0, 0.00038, 2.2], [0, 0.0006, 4.4]] as const) out.push(-Math.PI / 2 + Math.sin(t * sp + ph) * 0.6); return out }
  ctx.save(); ctx.globalCompositeOperation = 'lighter'
  for (const [bx, sp, ph, wid] of [[0.24, 0.00045, 0, 0.05], [0.68, 0.00038, 2.2, 0.06], [0.92, 0.0006, 4.4, 0.04]] as const) {
    const a = -Math.PI / 2 + Math.sin(t * sp + ph) * 0.6
    out.push(a)
    const x0 = w * bx, y0 = h * 0.86, len = h * 1.6
    const g = ctx.createLinearGradient(x0, y0, x0 + Math.cos(a) * len, y0 + Math.sin(a) * len)
    g.addColorStop(0, 'rgba(255,246,220,.42)'); g.addColorStop(0.5, 'rgba(255,240,210,.12)'); g.addColorStop(1, 'rgba(255,240,210,0)')
    ctx.fillStyle = g
    ctx.beginPath(); ctx.moveTo(x0 - 3, y0)
    ctx.lineTo(x0 + Math.cos(a - wid) * len, y0 + Math.sin(a - wid) * len)
    ctx.lineTo(x0 + Math.cos(a + wid) * len, y0 + Math.sin(a + wid) * len)
    ctx.lineTo(x0 + 3, y0); ctx.closePath(); ctx.fill()
  }
  ctx.restore()
  return out
}

function smokeColumn(ctx: Ctx, x: number, base: number, h: number, t: number, i: number) {
  for (let k = 0; k < 10; k++) {
    const p = (t / 5200 + k / 10 + i * 0.17) % 1
    const r = h * (0.03 + p * 0.12)
    const cx = x + Math.sin(p * 4 + i) * h * 0.04 + p * h * 0.08, cy = base - p * h * 0.6
    const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, r)
    const sc = DAY ? '96,88,78' : '34,28,23'
    g.addColorStop(0, `rgba(${sc},${(DAY ? 0.5 : 0.7) * (1 - p)})`); g.addColorStop(1, `rgba(${sc},0)`)
    ctx.fillStyle = g; ctx.fillRect(cx - r, cy - r, r * 2, r * 2)
  }
}

function ash(ctx: Ctx, w: number, h: number, t: number, n = 70) {
  const rand = rng(21)
  ctx.fillStyle = DAY ? 'rgba(70,62,52,.45)' : 'rgba(230,215,190,.55)'
  for (let i = 0; i < n; i++) {
    const sp = 0.012 + rand() * 0.02, x0 = rand() * w, y0 = rand() * h
    const y = (y0 + t * sp) % h, x = (x0 + Math.sin(t / 900 + i) * 12 + t * sp * 0.4) % w
    ctx.fillRect(x, y, rand() < 0.3 ? 2 : 1.2, rand() < 0.3 ? 2 : 1.2)
  }
}

/** 電影調色：大幅去飽和、偏冷灰、提高對比（火光與熔岩之後才畫，所以會是畫面裡唯一的暖色） */
function grade(ctx: Ctx, w: number, h: number) {
  ctx.save()
  // 二戰新聞片：先去掉顏色，再染上舊相紙的褐色，最後拉對比
  ctx.globalCompositeOperation = 'saturation'; ctx.fillStyle = 'rgb(128,128,128)'; ctx.fillRect(0, 0, w, h)
  if (DAY) {
    // 白天：淡淡的褪色暖灰，像曝光過度的老照片，不壓暗
    ctx.globalCompositeOperation = 'multiply'; ctx.fillStyle = 'rgba(238,226,204,.7)'; ctx.fillRect(0, 0, w, h)
    ctx.globalCompositeOperation = 'screen'; ctx.fillStyle = 'rgba(70,62,50,.25)'; ctx.fillRect(0, 0, w, h)
  } else {
    ctx.globalCompositeOperation = 'multiply'; ctx.fillStyle = 'rgba(226,196,150,.85)'; ctx.fillRect(0, 0, w, h)
    ctx.globalCompositeOperation = 'soft-light'; ctx.fillStyle = 'rgba(120,80,40,.45)'; ctx.fillRect(0, 0, w, h)
  }
  ctx.restore()
}

/** 窗內的殘火（逐格閃動），調色後才畫 */
function windowFires(ctx: Ctx, fires: Fire[], t: number) {
  ctx.save(); ctx.globalCompositeOperation = 'lighter'; if (DAY) ctx.globalAlpha = 0.3
  fires.forEach((f, i) => {
    const fl = 0.7 + Math.sin(t / 70 + i * 1.7) * 0.2 + Math.sin(t / 23 + i) * 0.1
    const r = f.s * 1.6 * fl
    const g = ctx.createRadialGradient(f.x, f.y, 0, f.x, f.y, r)
    g.addColorStop(0, `rgba(255,190,90,${0.8 * fl})`); g.addColorStop(0.4, `rgba(255,100,30,${0.45 * fl})`); g.addColorStop(1, 'rgba(255,60,10,0)')
    ctx.fillStyle = g; ctx.fillRect(f.x - r, f.y - r, r * 2, r * 2)
  })
  ctx.restore()
}

/** 火光：調色後再疊，保留橘紅色 */
function fireGlow(ctx: Ctx, w: number, h: number, t: number, power = 1) {
  if (DAY) power *= 0.35
  ctx.save(); ctx.globalCompositeOperation = 'lighter'
  for (const [x, s, ph] of [[0.18, 1, 0], [0.55, 1.3, 1.7], [0.86, 0.9, 3.1]] as const) {
    const f = (0.6 + Math.sin(t / 180 + ph) * 0.12 + Math.sin(t / 67 + ph) * 0.06) * power
    const rg = ctx.createRadialGradient(w * x, h * 0.74, 0, w * x, h * 0.74, h * 0.42 * s)
    rg.addColorStop(0, `rgba(255,120,40,${0.32 * f})`); rg.addColorStop(0.45, `rgba(180,60,20,${0.12 * f})`); rg.addColorStop(1, 'rgba(0,0,0,0)')
    ctx.fillStyle = rg; ctx.fillRect(0, 0, w, h)
  }
  ctx.restore()
}

/** 老新聞片效果：顆粒、刮痕、亮度閃爍、暗角 */
function film(ctx: Ctx, L: Layers, t: number, flicker = 1) {
  const { w, h } = L
  ctx.save()
  const ox = Math.floor(Math.random() * 256), oy = Math.floor(Math.random() * 256)
  const pat = ctx.createPattern(L.noise, 'repeat')!
  ctx.translate(-ox, -oy); ctx.fillStyle = pat; ctx.fillRect(ox, oy, w, h); ctx.translate(ox, oy)
  if (Math.random() < 0.12) { ctx.fillStyle = 'rgba(240,225,200,.18)'; ctx.fillRect(Math.random() * w, 0, 1, h) }
  ctx.fillStyle = `rgba(0,0,0,${(0.04 + Math.random() * 0.05) * flicker * (DAY ? 0.5 : 1)})`; ctx.fillRect(0, 0, w, h)
  const v = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.35, w / 2, h / 2, Math.max(w, h) * 0.75)
  v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, DAY ? 'rgba(60,50,38,.35)' : 'rgba(10,6,2,.7)')
  ctx.fillStyle = v; ctx.fillRect(0, 0, w, h)
  ctx.restore()
}

/** 頁首循環場景 */
/* ------------------------------------------------------------ 寫實巨獸（Blender 影格）；載入前先畫平面版 */
const fireFlicker = (t: number) => 0.82 + Math.sin(t / 170) * 0.09 + Math.sin(t / 61) * 0.05
/** 預先模糊好的遠景／中景（景深）：只算一次，不在每一格套濾鏡 */
const BLUR = new WeakMap<object, Record<string, HTMLCanvasElement>>()
function blurred(L: Layers, key: 'far' | 'mid', px: number) {
  let m = BLUR.get(L); if (!m) BLUR.set(L, (m = {}))
  if (!m[key]) {
    const src = L[key], c = newCanvas(src.width, src.height)
    const g = c.getContext('2d')!
    g.filter = `blur(${px * (src.width / L.w)}px)`; g.drawImage(src, 0, 0); g.filter = 'none'
    m[key] = c
  }
  return m[key]
}
/**
 * 畫面外的圖層（城市、模糊、調色後的圖層）在記憶體吃緊時可能被瀏覽器清空（畫布 context lost），
 * 結果就是房子整片不見、只剩窗火。每一格檢查一次，被清空就重畫城市、清掉快取重算。
 */
const lost = (c: HTMLCanvasElement | undefined) => !!c && !!(c.getContext('2d') as (CanvasRenderingContext2D & { isContextLost?: () => boolean }) | null)?.isContextLost?.()
function ensureLayers(L: Layers) {
  const g = GRADED.get(L), bl = BLUR.get(L)
  // 任何一張快取畫布被清空過（世代號變了），或剛好正在清空中 → 整組重畫
  const bad = L.gen !== lossGen() || lost(L.far) || lost(L.mid) || lost(L.near) || lost(L.noise) || lost(HOUSES.get(L)?.house.c) || (g && [...g.values()].some(lost)) || (bl && Object.values(bl).some(lost))
  if (!bad) return
  const c = buildCity(L.w, L.h)
  L.far = c.far; L.mid = c.mid; L.near = c.near; L.fires = c.fires; L.noise = makeNoise()
  L.art = makeKaijuArt(Math.min(1.6, L.h / 330) * L.dpr)
  GRADED.delete(L); BLUR.delete(L); HOUSES.delete(L); BG.delete(L)
  L.gen = lossGen()
}
/**
 * 背景（天空、遠景、霧、探照燈）＋整片調色，畫在一張「半解析度」的畫布上再放大貼上：
 * 調色用的混合模式（去飽和、色彩加深）每一格都要對整個畫面算一次，很吃效能；
 * 背景本來就是柔焦的，用半解析度看不出差別，但每一格的運算量只剩約四分之一（進館時不會卡）
 */
const BG = new WeakMap<object, HTMLCanvasElement>()
function bgLayer(L: Layers, draw: (g: Ctx) => void) {
  const q = Math.min(1, 0.55 * L.dpr)
  let c = BG.get(L)
  const cw = Math.max(1, Math.round(L.w * q)), ch = Math.max(1, Math.round(L.h * q))
  if (!c || c.width !== cw || c.height !== ch || lost(c)) { c = newCanvas(cw, ch); BG.set(L, c) }
  const g = c.getContext('2d')!
  g.setTransform(q, 0, 0, q, 0, 0); g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1
  draw(g)
  return c
}
/** 預先調色好的圖層（只算一次）：城市照舊新聞片調色，巨獸畫在調色之後，用自己的日夜調色 */
const GRADED = new WeakMap<object, Map<HTMLCanvasElement, HTMLCanvasElement>>()
function graded(L: Layers, src: HTMLCanvasElement) {
  let m = GRADED.get(L); if (!m) GRADED.set(L, (m = new Map()))
  let c = m.get(src) as (HTMLCanvasElement & { day?: boolean }) | undefined
  if (!c || c.day !== DAY) {
    c = newCanvas(src.width, src.height) as HTMLCanvasElement & { day?: boolean }
    const g = c.getContext('2d')!
    g.drawImage(src, 0, 0); grade(g, src.width, src.height)
    g.globalCompositeOperation = 'destination-in'; g.drawImage(src, 0, 0); g.globalCompositeOperation = 'source-over'
    c.day = DAY; m.set(src, c)
  }
  return c
}
/** 影格版的白眼冷光（調色之後才畫，才不會被壓暗） */
function spriteEye(ctx: Ctx, e: SpriteHit, t: number, boost = 1) {
  const r = 20 * e.s, f = (0.85 + Math.sin(t / 330) * 0.08) * Math.min(1.35, boost)
  const g = ctx.createRadialGradient(e.ex, e.ey, 0, e.ex, e.ey, r)
  g.addColorStop(0, `rgba(245,248,255,${Math.min(0.85, 0.6 * f)})`); g.addColorStop(0.3, `rgba(220,230,245,${0.22 * f})`); g.addColorStop(1, 'rgba(200,210,230,0)')
  ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = g; ctx.fillRect(e.ex - r, e.ey - r, r * 2, r * 2); ctx.restore()
}

/** 開場結束的時間點：主視覺的巨獸從粉塵裡現身並咆哮 */
let REVEAL_AT = -1e9
/** 開場收尾時呼叫：主視覺的巨獸從這一刻起咆哮 */
export const markReveal = (t: number) => { REVEAL_AT = t }
/** 頭頂（含咆哮時抬頭、背棘）相對於身高的比例，用來保證頭不出畫面 */
const HEAD_TOP = 1.07
/*
 * 頁首主視覺的動作時間軸（從開場結束、巨獸現身那一刻起算）：
 *   0～1.6 秒：咆哮
 *   之後一直播 hero 循環（Blender 算好的走路＋噴火）：整隻往左平移，速度＝踩地那隻腳往後移的速度（腳不會滑）。
 *   走了幾輪之後被濃煙吞沒，在煙最濃的時候回到右邊起點，煙散開後繼續走（影格本身不中斷，所以不會跳）。
 */
const ROAR_MS = 1600
type Hit = { x: number; y: number; t: number; r: number }
const HITS: Hit[] = []
let lastHitAt = 0
function heroTimeline(t: number, w: number, dw: number) {
  const since = REVEAL_AT > -1e8 ? t - REVEAL_AT : t + ROAR_MS
  const M = kaijuMeta()
  const loop = M?.loopMs ?? 9600
  // 一輪走多遠（像素）；窄螢幕上限制在畫面寬的 6 成以內（腳在建築後面看不到，稍微放慢不會穿幫）
  const perLoop = Math.min(Math.abs(M?.walk ?? 0.05) * dw * (loop / 1000), w * 0.6)
  const loops = Math.max(1, Math.min(3, Math.floor((w * 0.55) / Math.max(1, perLoop))))
  const span = loops * perLoop, cycle = loops * loop
  const xS = Math.min(w * 0.9, w * 0.5 + span / 2 + w * 0.06)
  if (since < ROAR_MS) return { anim: 'roar' as const, ms: Math.max(0, since), kx: xS, smoke: 0, beam: -1, lt: 0, since }
  const ht = since - ROAR_MS, wt = ht % cycle, lt = ht % loop
  const kx = xS - span * (wt / cycle)
  // 走到底前 2.5 秒煙越來越濃，換回起點後 2.5 秒內散開
  const smoke = wt > cycle - 2500 ? ease((wt - (cycle - 2500)) / 2500) : wt < 2500 && ht > cycle ? 1 - ease(wt / 2500) : 0
  const [f0, f1] = M?.fireWin ?? [3700, 5900]
  const beam = lt >= f0 && lt < f1 ? (lt - f0) / (f1 - f0) : -1
  return { anim: 'hero' as const, ms: ht, kx, smoke, beam, lt, since, fire: [f0, f1] as const }
}

/** 火柱：從嘴巴掃向城市，外層橘色光暈、中層火焰、核心白熱；沿路有亂流和飛散的火星 */
function fireBeam(ctx: Ctx, mx: number, my: number, tx: number, ty: number, sc: number, p: number, t: number) {
  const env = Math.min(1, p / 0.12) * Math.min(1, (1 - p) / 0.15)
  const N = 14, pts: [number, number][] = []
  for (let i = 0; i <= N; i++) {
    const u = i / N, jx = Math.sin(t / 37 + i * 1.7) * u * 10 * sc, jy = Math.sin(t / 53 + i * 2.3) * u * 8 * sc
    pts.push([mx + (tx - mx) * u + jx, my + (ty - my) * u + jy + Math.sin(u * Math.PI) * 18 * sc])
  }
  ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round'; ctx.lineJoin = 'round'
  const layer = (wd: number, col: string, a: number) => {
    for (let i = 0; i < N; i++) {
      const u = i / N
      ctx.strokeStyle = col; ctx.globalAlpha = a * env * (0.75 + 0.25 * Math.sin(t / 29 + i))
      ctx.lineWidth = wd * sc * (0.35 + u * 0.9)
      ctx.beginPath(); ctx.moveTo(pts[i][0], pts[i][1]); ctx.lineTo(pts[i + 1][0], pts[i + 1][1]); ctx.stroke()
    }
  }
  layer(70, 'rgb(255,90,20)', 0.18); layer(38, 'rgb(255,140,40)', 0.4); layer(18, 'rgb(255,210,110)', 0.7); layer(7, 'rgb(255,250,225)', 0.95)
  // 嘴邊的火光
  const g = ctx.createRadialGradient(mx, my, 0, mx, my, 60 * sc)
  g.addColorStop(0, `rgba(255,230,170,${0.8 * env})`); g.addColorStop(1, 'rgba(255,120,40,0)')
  ctx.globalAlpha = 1; ctx.fillStyle = g; ctx.fillRect(mx - 60 * sc, my - 60 * sc, 120 * sc, 120 * sc)
  // 飛散的火星
  const r = rng(Math.floor(t / 40))
  for (let i = 0; i < 26; i++) {
    const u = r(), q = Math.floor(u * N), x = pts[q][0] + (r() - 0.5) * 40 * sc * u, y = pts[q][1] + (r() - 0.5) * 30 * sc * u
    ctx.fillStyle = r() < 0.5 ? 'rgba(255,220,120,.9)' : 'rgba(255,120,40,.85)'; ctx.fillRect(x, y, 2 + r() * 2, 2 + r() * 2)
  }
  ctx.restore()
}

/** 被火柱打中的地方：爆炸閃光 → 持續燃燒的火焰 → 往上飄的黑煙（慢慢熄掉） */
function drawHits(ctx: Ctx, t: number, sc: number) {
  for (let i = HITS.length - 1; i >= 0; i--) if (t - HITS[i].t > 16000) HITS.splice(i, 1)
  ctx.save()
  for (const hh of HITS) {
    const age = t - hh.t, life = 1 - age / 16000
    // 黑煙
    for (let k = 0; k < 3; k++) {
      const q = ((age / 2600) + k / 3) % 1, rr = (10 + q * 46) * sc * hh.r
      ctx.globalAlpha = 0.35 * life * (1 - q)
      ctx.fillStyle = DAY ? 'rgb(90,80,70)' : 'rgb(30,24,20)'
      ctx.beginPath(); ctx.arc(hh.x + q * 30 * sc, hh.y - q * 120 * sc, rr, 0, Math.PI * 2); ctx.fill()
    }
  }
  ctx.globalCompositeOperation = 'lighter'
  for (const hh of HITS) {
    const age = t - hh.t, life = Math.max(0, 1 - age / 12000)
    if (age < 300) {
      // 爆炸閃光
      const f = 1 - age / 300, rr = (30 + (1 - f) * 70) * sc * hh.r
      const g = ctx.createRadialGradient(hh.x, hh.y, 0, hh.x, hh.y, rr)
      g.addColorStop(0, `rgba(255,245,200,${0.95 * f})`); g.addColorStop(0.4, `rgba(255,150,50,${0.6 * f})`); g.addColorStop(1, 'rgba(255,80,20,0)')
      ctx.globalAlpha = 1; ctx.fillStyle = g; ctx.fillRect(hh.x - rr, hh.y - rr, rr * 2, rr * 2)
    }
    if (life > 0) {
      // 持續燃燒的火焰（幾條上下跳動的火舌）
      for (let k = 0; k < 4; k++) {
        const fh = (14 + 10 * Math.sin(t / 90 + k * 2 + hh.x)) * sc * hh.r * life, fx = hh.x + (k - 1.5) * 7 * sc * hh.r
        const g = ctx.createLinearGradient(fx, hh.y, fx, hh.y - fh)
        g.addColorStop(0, `rgba(255,200,90,${0.85 * life})`); g.addColorStop(1, 'rgba(255,80,20,0)')
        ctx.globalAlpha = 1; ctx.fillStyle = g; ctx.fillRect(fx - 4 * sc, hh.y - fh, 8 * sc, fh)
      }
    }
  }
  ctx.restore()
}

/** 巨獸的調色：白天是煙塵裡的舊新聞片色調；夜裡壓暗，越靠近燃燒的街道越紅 */
const TONE_DAY: KaijuTone = { mul: ['rgb(224,214,196)', 'rgb(214,200,178)', 'rgb(206,188,160)'], haze: '176,166,148', hazeTop: 0, hazeBottom: 0.34 }
const TONE_NIGHT: KaijuTone = { mul: ['rgb(196,182,170)', 'rgb(214,162,120)', 'rgb(232,140,78)'], haze: '46,30,20', hazeTop: 0, hazeBottom: 0.36 }

export function kaijuRealHero(ctx: Ctx, L: Layers, t: number) {
  ensureLayers(L)
  const { w, h } = L
  // 仰角構圖：腳踩在中景建築後面（畫面底下），頭頂一定留在頁首畫面裡、不會被導覽列切到
  const kb = h * 1.25, top = h * 0.06
  const M = kaijuMeta()
  const dwGuess = M ? ((kb - top) / M.foot) * (M.w / M.h) : h
  const tl = heroTimeline(t, w, dwGuess)
  const kx = tl.kx, s = Math.min((kb - top) / (HEAD_TOP * 330), (w * 0.9) / 330)
  let ang: number[] = [0, 0]
  // 天空、遠景、霧、探照燈、巨獸背後的火光煙，全部畫在半解析度的背景畫布上並調色（巨獸之後才畫，用自己的日夜調色）
  ctx.drawImage(bgLayer(L, (g) => {
    sky(g, w, h, t)
    g.drawImage(L.far, 0, 0)
    haze(g, w, h, 0.5)
    fog(g, w, h, h * 0.62, h * 0.12, 0.35, t)
    ang = beams(g, w, h, t)
    // 盒繪式逆光：巨獸背後一團被火光照亮的煙，讓深色的身體從亮處浮出來
    if (!DAY) {
      const gx = kx + w * 0.04, gy = top + (kb - top) * 0.3, gr = (kb - top) * 0.55, fl = fireFlicker(t)
      const rg = g.createRadialGradient(gx, gy, 0, gx, gy, gr)
      rg.addColorStop(0, `rgba(255,150,70,${0.55 * fl})`); rg.addColorStop(0.45, `rgba(200,90,40,${0.26 * fl})`); rg.addColorStop(1, 'rgba(120,50,20,0)')
      g.save(); g.globalCompositeOperation = 'screen'; g.fillStyle = rg; g.fillRect(gx - gr, gy - gr, gr * 2, gr * 2); g.restore()
    }
    grade(g, w, h)
  }), 0, 0, w, h)
  const kAng = Math.atan2(h * 0.62 - h * 0.86, kx - w * 0.68)
  const lit = Math.max(0, 1 - Math.abs(ang[1] - kAng) * 4)
  const pose = idlePose(t)
  loadKaijuSprite()
  const sp = drawKaijuSprite(ctx, kx, top, kb, tl.anim, tl.ms, DAY ? TONE_DAY : TONE_NIGHT)
  if (!sp && kaijuSpriteFailed()) drawKaijuBody(ctx, L.art, kx, kb, s, pose, lit)
  // 走到底時被濃煙吞沒、再從煙裡走出來
  if (tl.smoke > 0.01) {
    const cy = top + (kb - top) * 0.32
    for (let i = 0; i < 7; i++) {
      const rr = (kb - top) * (0.22 + (i % 3) * 0.08), ox = (i - 3) * w * 0.035 + Math.sin(t / 900 + i) * 12, oy = (i % 2 ? -1 : 1) * (kb - top) * 0.1
      const g = ctx.createRadialGradient(kx + ox, cy + oy, 0, kx + ox, cy + oy, rr)
      const c = DAY ? '196,186,168' : '52,42,34'
      g.addColorStop(0, `rgba(${c},${0.95 * tl.smoke})`); g.addColorStop(0.6, `rgba(${c},${0.6 * tl.smoke})`); g.addColorStop(1, `rgba(${c},0)`)
      ctx.fillStyle = g; ctx.fillRect(kx + ox - rr, cy + oy - rr, rr * 2, rr * 2)
    }
  }
  // 空氣透視：巨獸在中景建築後面，蓋一層薄霧讓牠有距離感
  fog(ctx, w, h, h * 0.5, h * 0.3, sp ? 0.1 : 0.22, t)
  fog(ctx, w, h, h * 0.74, h * 0.1, 0.3, t)
  // 每一步踩下去：建築後面揚起一團塵土（踩地的時間點與那隻腳的位置都來自影格資料）
  if (sp && tl.anim === 'hero' && M) {
    M.steps.forEach((st, i) => {
      const age = tl.lt - st
      if (age < 0 || age > 900) return
      const q = age / 900, fx = i % 2 ? sp.feet[2] : sp.feet[0], fy = h * 0.8, rr = (24 + q * 70) * Math.max(0.6, s)
      const g = ctx.createRadialGradient(fx, fy, 0, fx, fy, rr)
      g.addColorStop(0, `rgba(120,102,80,${0.55 * (1 - q)})`); g.addColorStop(1, 'rgba(120,102,80,0)')
      ctx.fillStyle = g; ctx.fillRect(fx - rr, fy - rr, rr * 2, rr * 2)
    })
  }
  smokeColumn(ctx, w * 0.2, h * 0.72, h, t, 0); smokeColumn(ctx, w * 0.84, h * 0.75, h, t, 1); smokeColumn(ctx, w * 0.46, h * 0.74, h, t, 2)
  ctx.drawImage(graded(L, L.mid), 0, 0)
  haze(ctx, w, h, 0.22)
  fog(ctx, w, h, h * 0.84, h * 0.08, 0.28, t)
  ctx.drawImage(graded(L, L.near), 0, 0)
  fireGlow(ctx, w, h, t)
  windowFires(ctx, L.fires, t)
  // 噴火：火柱從嘴巴「順著頭朝的方向」噴出去，頭抬起來火就掃向遠方；打中的地方爆炸、起火、冒煙
  const sc = sp ? Math.max(0.5, sp.s * 1.1) : Math.max(0.5, s)
  // 影格還沒解開、暫時停在舊的那一格時（很慢的裝置），火柱跟著「畫面上那一格」走：身體已經冷卻就不會還在噴火
  let beam = tl.beam
  const fw = 'fire' in tl ? tl.fire : undefined
  if (sp && fw && Math.abs(sp.at - tl.lt) > 260) { const [f0, f1] = fw; beam = sp.at >= f0 && sp.at < f1 ? (sp.at - f0) / (f1 - f0) : -1 }
  if (beam >= 0 && sp) {
    // 從嘴巴沿著 sp.ang 射出去，打在街道那一條地面線上（太平的時候就打到畫面左邊外面的遠方）
    const gy = h * 0.74 + Math.sin(beam * 9) * h * 0.015
    const dx = Math.cos(sp.ang), dy = Math.max(0.06, Math.sin(sp.ang))
    const reach = (gy - sp.my) / dy
    const tx = Math.max(-w * 0.3, sp.mx + dx * reach), ty = sp.my + dy * ((tx - sp.mx) / (dx || -1e-3))
    // 整個畫面被火光照亮
    ctx.save(); ctx.globalCompositeOperation = 'screen'
    const g = ctx.createRadialGradient(tx, ty, 0, tx, ty, h * 0.9)
    const a = 0.35 * Math.min(1, beam / 0.1) * Math.min(1, (1 - beam) / 0.15)
    g.addColorStop(0, `rgba(255,150,60,${a})`); g.addColorStop(1, 'rgba(255,100,30,0)'); ctx.fillStyle = g; ctx.fillRect(0, 0, w, h); ctx.restore()
    fireBeam(ctx, sp.mx, sp.my, tx, ty, sc, beam, t)
    if (tx > 0 && t - lastHitAt > 90) { lastHitAt = t; HITS.push({ x: tx + (Math.random() - 0.5) * 30 * sc, y: ty + Math.random() * h * 0.04, t, r: 0.7 + Math.random() * 0.6 }); if (HITS.length > 90) HITS.shift() }
  }
  drawHits(ctx, t, sc)
  if (sp) spriteEye(ctx, sp, t, beam >= 0 || tl.anim === 'roar' ? 1.5 : 1); else if (kaijuSpriteFailed()) drawKaijuGlow(ctx, kx, kb, s, pose, t)
  ash(ctx, w, h, t)
  film(ctx, L, t)
}

const ease = (u: number) => (u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2)
const clamp01 = (v: number) => Math.min(1, Math.max(0, v))
const HOUSES = new WeakMap<object, { house: House; fonts: boolean; w: number }>()
function houseFor(L: Layers, hw: number) {
  const fontsOk = typeof document !== 'undefined' && document.fonts?.check?.('900 26px "Noto Serif TC"')
  let e = HOUSES.get(L)
  if (!e || e.w !== hw || (!e.fonts && fontsOk)) { e = { house: makeHouse(hw, L.dpr), fonts: !!fontsOk, w: hw }; HOUSES.set(L, e) }
  return e.house
}

/**
 * 開場（新聞片鏡頭語言，總長 INTRO_MS）：
 * 0～1.2 秒   寂靜的燃燒街道，前景是 1940 年代的玩具舖；字卡「巨獸警報」，地面越震越強、屋簷落灰，
 *             0.7 秒一聲看不見的巨大腳步（鏡頭一震）。巨獸本身完全不入鏡。
 * 1.2～2.3 秒 尾巴突然從畫面左邊外面甩進來，掃碎玩具舖：尾巴接身體的那一端一直在畫面左邊外面，
 *             看到的是從畫面外一路粗粗延伸進來、帶著扭腰弧線和甩鞭延遲的尾巴（不是獨立的一截）。
 *             房子高度範圍內，尾巴任何一段（包括貼地的尾尖）的最前緣經過哪一欄，那一欄就碎
 *             （時間由每一格算好的尾巴輪廓決定，跟畫面完全同步，由左到右依序倒）。
 * 2.1～3.1 秒 粉塵從地面翻湧上來，漸漸蓋滿變成霧白，只停一下就淡出露出內容頁（霧白不拖長）。
 */
const SEQ_AT = 0, INTRO_LEN = 3100
const TAIL_FALLBACK = (col: number) => SEQ_AT + 1500 + col * 550
type TailLayout = { x0: number; y0: number; dw: number; dh: number }
function tailLayout(w: number, h: number, base: number, hx: number): TailLayout | null {
  const T = kaijuTailSeq()
  if (!T) return null
  // 影格往左推，把尾巴接身體的那一帶（cut）推到畫面左邊外面；影格一定蓋滿畫面寬、頂端不露出邊
  const sc = Math.max(w / (T.w * (1 - T.cut)), base / (T.gy * T.h))
  const dw = T.w * sc, dh = T.h * sc
  const x0 = -T.cut * dw
  return { x0, y0: base - T.gy * dh, dw, dh }
}
/** 尾巴在開場第 ms 毫秒時，畫面高度 yTop～yBot 這一段裡最靠右的最前緣（畫面座標）；沒有尾巴回傳 -Infinity */
function tailLead(ms: number, yTop: number, yBot: number, Lo: TailLayout) {
  const T = kaijuTailSeq()!
  const f = ((ms - SEQ_AT) / 1000) * T.fps
  if (f < 0) return -Infinity
  const row = (y: number) => Math.min(23, Math.max(0, Math.floor(((y - Lo.y0) / Lo.dh) * 24)))
  const i0 = Math.min(T.n - 1, Math.floor(f)), i1 = Math.min(T.n - 1, i0 + 1), u = f - Math.floor(f)
  let best = -Infinity
  for (let r = row(yTop), r1 = row(yBot); r <= r1; r++) {
    const a = T.lead[i0][r], b = T.lead[i1][r]
    if (a < 0 && b < 0) continue
    const v = a < 0 ? b : b < 0 ? a : a + (b - a) * u
    best = Math.max(best, Lo.x0 + v * Lo.dw)
  }
  return best
}
const HIT_CACHE = new Map<string, number[]>()
const ASPECT = new WeakMap<object, number>()
export function kaijuRealIntro(ctx: Ctx, L: Layers, k: number, t: number) {
  ensureLayers(L)
  const { w, h } = L
  loadKaijuSprite(true)
  const ms = k * INTRO_LEN
  // 前景玩具舖的位置（佔畫面中央）
  const hx = w / 2, base = h * 0.95
  const T = kaijuTailSeq(), Lo = tailLayout(w, h, base, hx)
  const hw = Math.min(w * (w < 700 ? 0.98 : 0.64), h * 1.08)
  const house = houseFor(L, hw), hh = house.h
  // 房子的高度範圍：尾巴不論是上半段還是貼地的尾尖碰到那一欄，那一欄就碎
  const hTop = base - hh * 0.92, hBot = base - hh * 0.06
  // 每一欄被掃到的時間（毫秒）：尾巴最前緣通過那一欄的瞬間；每個版面只算一次
  const key = `${w}x${h}:${hw}:${T ? 1 : 0}`
  let hits = HIT_CACHE.get(key)
  if (!hits) {
    hits = []
    const lead: number[] = []
    if (T && Lo) for (let m = SEQ_AT; m < SEQ_AT + (T.n / T.fps) * 1000; m += 10) lead.push(tailLead(m, hTop, hBot, Lo))
    for (let c = 0; c <= 40; c++) {
      const cx = hx - hw / 2 + (c / 40) * hw
      const i = lead.findIndex((v) => v >= cx)
      // 尾巴真的碰到才碎；尾巴沒掃到的最後幾欄，被前一欄倒下來的瓦礫接著推倒（只會比前一欄晚，不會先碎）
      hits.push(i >= 0 ? SEQ_AT + i * 10 : c > 0 && lead.length ? hits[c - 1] + 35 : TAIL_FALLBACK(c / 40))
    }
    HIT_CACHE.set(key, hits)
  }
  const hitMs = (col: number) => hits![Math.min(40, Math.max(0, Math.round(col * 40)))]
  const HIT0 = hitMs(0.02), GONE = hitMs(0.98) + 250
  const since = (ms - HIT0) / 1000
  // 鏡頭震動：撞擊前越來越近的低頻悶震＋腳踩下去的一震；撞擊瞬間劇震後衰減
  const STOMP = SEQ_AT + 720
  const rumble = ms < HIT0 ? Math.max(0, (ms - 300) / (HIT0 - 300)) : 0
  const stomp = ms > STOMP ? Math.max(0, 1 - (ms - STOMP) / 380) ** 2 : 0
  const hitShake = since > 0 ? Math.max(0, 1 - since / 0.5) ** 1.6 : 0
  const amp = rumble * (Math.floor(t / 420) % 3 === 0 ? 4 : 1) + stomp * 14 + hitShake * 26
  const sx = (Math.random() - 0.5) * amp, sy = (Math.random() - 0.5) * amp * 0.7
  ctx.save(); ctx.translate(sx, sy)
  const dof = w > 600
  // 背景（天空、遠景、中景、霧）畫在半解析度的畫布上並調色；之後畫的玩具舖與巨尾保持清晰、不跟著背景調色
  ctx.drawImage(bgLayer(L, (g) => {
    sky(g, w, h, t)
    g.drawImage(dof ? blurred(L, 'far', 2.2) : L.far, 0, 0)
    haze(g, w, h, 0.5)
    fog(g, w, h, h * 0.62, h * 0.14, 0.5, t)
    g.drawImage(dof ? blurred(L, 'mid', 1) : L.mid, 0, 0)
    haze(g, w, h, 0.22)
    fog(g, w, h, h * 0.78, h * 0.12, 0.35, t)
    grade(g, w, h)
  }), 0, 0, w, h)
  const fi = T ? Math.min(T.n - 1, Math.max(0, Math.floor(((ms - SEQ_AT) / 1000) * T.fps))) : -1
  const END_MS = T ? (T.end / T.fps) * 1000 : 2800
  // 撞擊前：屋簷落灰
  if (ms < HIT0 + 100 && ms > 400) {
    const rr = rng(Math.floor(t / 70))
    ctx.fillStyle = 'rgba(150,130,100,.55)'
    for (let i = 0; i < 26 * Math.max(rumble, stomp); i++) { const x = hx - hw / 2 + rr() * hw, y = base - hh * (0.76 - rr() * 0.6) + ((t / 3) % 40); ctx.fillRect(x, y, 1.5, 2 + rr() * 3) }
  }
  const colAge = (col: number) => (ms - hitMs(col)) / 2000
  // 碎片分兩層：大部分在巨尾後面，每四片挑一片離鏡頭比較近、畫在巨尾前面（從尾巴前面飛過去才有前後的立體感）
  drawHouse(ctx, house, hx - hw / 2, base - hh, colAge, h * 1.1, 1, true)
  drawHouseDust(ctx, house, hx - hw / 2, base - hh, colAge, 1)
  // 地面衝擊波：一道貼地的塵浪沿著尾巴掃過的方向滾過去
  if (since > 0 && since < 0.8) {
    const wv = clamp01(since / 0.55), fx = -w * 0.1 + wv * w * 1.25, a = 0.7 * (1 - clamp01((since - 0.35) / 0.45))
    const g = ctx.createRadialGradient(fx, base, 0, fx, base, h * 0.42)
    g.addColorStop(0, `rgba(120,102,80,${a})`); g.addColorStop(0.6, `rgba(110,92,72,${a * 0.45})`); g.addColorStop(1, 'rgba(110,92,72,0)')
    ctx.save(); ctx.scale(1, 0.45); ctx.translate(0, base / 0.45 - base); ctx.fillStyle = g; ctx.fillRect(fx - h * 0.42, base - h * 0.42, h * 0.84, h * 0.84); ctx.restore()
    ctx.fillStyle = `rgba(110,92,72,${a * 0.6})`; ctx.fillRect(0, base - h * 0.05, fx, h * 0.1)
  }
  // 塵土：撞擊點炸開，往兩側翻滾擴散
  if (since > 0) {
    const p = clamp01(since / 1.1)
    const fade = since < 1.0 ? 1 : Math.max(0, 1 - (since - 1.0) / 0.5)
    for (let i = 0; i < 22; i++) {
      const cx = hx + (i - 10.5) * hw * 0.085 - p * w * 0.1 * ((i % 3) - 1) + p * w * 0.06, cy = base - hh * (0.12 + (i % 4) * 0.12) - p * hh * 0.45
      const r = hh * (0.2 + p * 1.0) * (0.7 + (i % 3) * 0.2)
      // 還沒被掃到的那幾欄不要先冒煙
      if (cx > tailLeadSafe(ms, hTop, hBot, Lo) + hw * 0.1) continue
      const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, r)
      g.addColorStop(0, `rgba(118,100,80,${0.75 * fade})`); g.addColorStop(0.6, `rgba(100,84,66,${0.38 * fade})`); g.addColorStop(1, 'rgba(100,84,66,0)')
      ctx.fillStyle = g; ctx.fillRect(cx - r, cy - r, r * 2, r * 2)
    }
  }
  // 巨尾的影子：火光從後面的城市照過來，尾巴在地上投下一片往鏡頭這邊拉長的暗影（尾巴才是「壓在」街上，不是浮在上面）
  const tim = T && Lo && fi >= 0 && fi < T.end ? T.tail[fi] : null
  if (tim && Lo) {
    const low = tailLeadSafe(ms, base - hh * 0.5, base - hh * 0.02, Lo)
    if (Number.isFinite(low) && low > 0) {
      const g = ctx.createLinearGradient(0, 0, low + hw * 0.08, 0)
      g.addColorStop(0, 'rgba(14,9,6,.5)'); g.addColorStop(Math.max(0, low / (low + hw * 0.08) - 0.12), 'rgba(14,9,6,.42)'); g.addColorStop(1, 'rgba(14,9,6,0)')
      ctx.save(); ctx.fillStyle = g
      for (let k = 0; k < 4; k++) { ctx.globalAlpha = 0.35 + k * 0.17; ctx.fillRect(0, base - h * (0.05 - k * 0.012), low + hw * 0.08, h) }
      ctx.restore()
    }
    // 巨尾（在玩具舖前面）
    ctx.drawImage(tim, Lo.x0, Lo.y0, Lo.dw, Lo.dh)
  }
  // 前面那一層碎片（從尾巴前面飛過）
  drawBits(ctx, house, hx - hw / 2, base - hh, colAge, h * 1.1, 1, 2)
  // 撞進燒著的玩具舖：一小撮火星從被打到的地方往掃的方向噴出去（發光的點＋短短的光痕），被重力拉下來、很快暗掉
  if (since > 0 && since < 1.2) {
    const rr = rng(41), u0 = Math.max(0.7, h / 700)
    ctx.save(); ctx.globalCompositeOperation = 'lighter'
    for (let i = 0; i < 34; i++) {
      const col = 0.15 + rr() * 0.7, t0 = (hitMs(col) - HIT0) / 1000 + rr() * 0.08
      const vx = (0.4 + rr() * 1.3) * hw * 0.5, vy = -(0.3 + rr() * 1.0) * hh * 0.8, life = 0.35 + rr() * 0.5, y0 = 0.25 + rr() * 0.5
      const r = (1.4 + rr() * rr() * 3.2) * u0   // 先抽完這一顆的亂數，每格才會是同一顆（不閃）
      const age = since - t0
      if (age <= 0 || age > life) continue
      const q = age / life, x = hx - hw / 2 + col * hw + vx * age, y = base - hh * y0 + vy * age + h * 0.8 * age * age
      const a = (1 - q) * (1 - q)
      const g = ctx.createRadialGradient(x, y, 0, x, y, r * 3.2)
      g.addColorStop(0, `rgba(255,236,170,${a})`); g.addColorStop(0.35, `rgba(255,150,50,${0.6 * a})`); g.addColorStop(1, 'rgba(255,90,20,0)')
      ctx.fillStyle = g; ctx.fillRect(x - r * 3.2, y - r * 3.2, r * 6.4, r * 6.4)
      ctx.globalAlpha = a * 0.8; ctx.strokeStyle = 'rgb(255,170,70)'; ctx.lineWidth = r * 0.8
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - vx * 0.03, y - (vy + h * 1.6 * age) * 0.03); ctx.stroke(); ctx.globalAlpha = 1
    }
    ctx.restore()
  }
  ctx.drawImage(graded(L, L.near), 0, 0)
  fireGlow(ctx, w, h, t, since > 0 ? 1.5 : 1)
  // 房子還沒碎之前，後面的窗火不能透到房子前面
  if (ms < hitMs(0.9)) { ctx.save(); ctx.beginPath(); ctx.rect(-40, -40, w + 80, h + 80); ctx.rect(hx - hw / 2 + 12, base - hh + 8, hw - 24, hh - 8); ctx.clip('evenodd'); windowFires(ctx, L.fires, t); ctx.restore() }
  else windowFires(ctx, L.fires, t)
  ctx.restore()
  // 撞擊瞬間閃白
  if (since > 0 && since < 0.1) { ctx.fillStyle = `rgba(255,236,200,${0.35 * (1 - since / 0.1)})`; ctx.fillRect(0, 0, w, h) }
  ash(ctx, w, h, t, 120)
  film(ctx, L, t, 1.8)
  // 掃過之後：粉塵從地面翻湧上來、越來越濃，最後整個畫面變成一片霧白（接著淡出露出內容頁）
  // 尾巴掃完玩具舖才起粉塵；不到一秒漸漸蓋滿，蓋滿後只停一下就接收尾（霧白不拖長）
  const g0 = Math.min(GONE - 150, END_MS - 600), g1 = Math.min(g0 + 900, INTRO_LEN - 60)
  if (ms > g0) {
    const p = clamp01((ms - g0) / (g1 - g0)), e = ease(p)
    for (let i = 0; i < 16; i++) {
      const drift = Math.sin(t / 900 + i * 1.7) * w * 0.02
      const cx = w * ((i + 0.5) / 16) + drift, cy = h * (1.02 - e * 0.55 - (i % 3) * 0.07)
      const r = h * (0.2 + e * 0.6) * (0.75 + (i % 4) * 0.12)
      const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, r)
      g.addColorStop(0, `rgba(214,200,176,${0.3 * Math.pow(e, 1.5)})`); g.addColorStop(0.55, `rgba(200,184,158,${0.15 * Math.pow(e, 1.5)})`); g.addColorStop(1, 'rgba(200,184,158,0)')
      ctx.fillStyle = g; ctx.fillRect(cx - r, cy - r, r * 2, r * 2)
    }
    // 一團團的塵很多層疊在一起，所以每團都淡；整片的霧白均勻地慢慢加深（地面先濃、上面後濃），到 g1 才完全蓋滿，不會一下子刷白
    if (p > 0) dustVeil(ctx, w, h, Math.pow(p, 1.7), Math.pow(p, 1.15))
  }
  // 新聞片字卡
  if (ms < 1300) {
    const a = ms < 170 ? ms / 170 : ms > 1000 ? (1300 - ms) / 300 : 1
    ctx.fillStyle = `rgba(12,8,4,${0.7 * a})`; ctx.fillRect(0, h * 0.1, w, h * 0.17)
    ctx.fillStyle = `rgba(240,225,195,${a})`; ctx.font = `${Math.round(Math.min(w, h) / 14)}px "Noto Serif TC", "PingFang TC", serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
    ctx.fillText('巨 獸 警 報', w / 2, h * 0.185)
  }
}
const tailLeadSafe = (ms: number, yTop: number, yBot: number, Lo: TailLayout | null) => (Lo && kaijuTailSeq() ? tailLead(ms, yTop, yBot, Lo) : Infinity)

/** 霧白的粉塵幕（開場最後一格與收尾第一格完全相同，接起來不會跳） */
function dustVeil(ctx: Ctx, w: number, h: number, aTop: number, aBottom: number) {
  const g = ctx.createLinearGradient(0, 0, 0, h)
  g.addColorStop(0, `rgba(232,224,208,${aTop})`); g.addColorStop(1, `rgba(220,208,186,${aBottom})`)
  ctx.fillStyle = g; ctx.fillRect(0, 0, w, h)
}

/**
 * 收尾：開場畫布變成透明的一層粉塵，蓋在真正的網頁上慢慢散開。
 * 上面先散（巨獸的頭和白眼最先露出來），地面的塵最後才落定；一團團的塵往上飄、往兩側推開，不是整片平均變淡。
 */
const PUFFS = (() => { const r = rng(77); return Array.from({ length: 18 }, (_, i) => ({ x: (i + 0.5) / 18 + (r() - 0.5) * 0.06, y: 0.35 + r() * 0.7, r: 0.28 + r() * 0.22, d: r() < 0.5 ? -1 : 1, v: 0.6 + r() * 0.8, life: 0.38 + r() * 0.34 })) })()
export function kaijuRealOutro(ctx: Ctx, L: Layers, p: number, t: number) {
  const { w, h } = L
  ctx.clearRect(0, 0, w, h)
  // 整片的霧白：頂端最先退、底部最慢
  // 一開始就馬上散（不在霧白裡多停）：頂端用先快後慢的曲線
  const out = (u: number) => 1 - (1 - u) * (1 - u)
  const top = 1 - out(clamp01(p / 0.5)), bottom = 1 - ease(clamp01((p - 0.02) / 0.5))
  if (bottom > 0) dustVeil(ctx, w, h, top, bottom)
  // 一團團還沒散的塵：往上飄、往兩側推開、慢慢變薄
  for (const f of PUFFS) {
    const q = clamp01(p / f.life), a = (1 - ease(q)) * 0.3 * clamp01(1.4 - f.y + 0.4) * clamp01(p / 0.06)
    if (a <= 0.003) continue
    const cx = w * f.x + f.d * q * w * 0.12 * f.v, cy = h * (f.y - q * 0.22 * f.v)
    const r = Math.max(w, h) * f.r * (1 + q * 0.5)
    const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, r)
    g.addColorStop(0, `rgba(226,216,198,${a})`); g.addColorStop(0.5, `rgba(222,210,190,${a * 0.45})`); g.addColorStop(1, 'rgba(222,210,190,0)')
    ctx.fillStyle = g; ctx.fillRect(cx - r, cy - r, r * 2, r * 2)
  }
  // 還在空中落下的細灰
  ctx.globalAlpha = Math.max(0, Math.min(1, p / 0.1) * (1 - p * 1.2))
  ash(ctx, w, h, t, 90)
  ctx.globalAlpha = 1
}
