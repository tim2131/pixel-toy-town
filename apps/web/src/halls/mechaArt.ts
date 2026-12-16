// 機甲館「動畫機甲風」：冷鋼格納庫、賽璐璐雙色上色、天花板投光、HUD 儀表與焊接火花
// 機體為原創「VX-07 先鋒號」：橫向光帶護目鏡、單片後掠頭冠、白＋青綠＋橘配色
import { rng } from '../pixel/grid'

type Ctx = CanvasRenderingContext2D
const LINE = '#0b0f16'

function poly(ctx: Ctx, pts: number[], fill: string, stroke = true) {
  ctx.beginPath(); ctx.moveTo(pts[0], pts[1])
  for (let i = 2; i < pts.length; i += 2) ctx.lineTo(pts[i], pts[i + 1])
  ctx.closePath(); ctx.fillStyle = fill; ctx.fill()
  if (stroke) { ctx.strokeStyle = LINE; ctx.lineWidth = 2; ctx.lineJoin = 'round'; ctx.stroke() }
}

/** 原創機體（正面、站在整備架上），s 為縮放；visor 0～1 為護目鏡亮度 */
export function drawMech(ctx: Ctx, cx: number, base: number, s: number, t: number, visor = 1) {
  ctx.save(); ctx.translate(cx, base); ctx.scale(s, s)
  const W = '#eef2f6', Ws = '#b9c4d0', TE = '#0f9b8e', TEs = '#0a6f66', OR = '#f97316', ORs = '#c2560f', GR = '#4b5563', GRs = '#323a46'
  const sym = (pts: number[], fill: string, shade?: { pts: number[]; c: string }) => {
    poly(ctx, pts, fill); if (shade) poly(ctx, shade.pts, shade.c, false)
    const m = pts.map((v, i) => (i % 2 === 0 ? -v : v)); poly(ctx, m, fill)
    if (shade) poly(ctx, shade.pts.map((v, i) => (i % 2 === 0 ? -v : v)), shade.c, false)
  }
  // 腿
  sym([10, -150, 44, -150, 50, -70, 40, -8, 14, -8, 12, -70], W, { pts: [32, -150, 44, -150, 50, -70, 40, -8, 30, -8, 34, -70], c: Ws })
  sym([8, -10, 52, -10, 60, 0, 4, 0], GR)
  sym([16, -112, 46, -112, 46, -92, 16, -92], TE, { pts: [34, -112, 46, -112, 46, -92, 34, -92], c: TEs })
  // 腰部
  poly(ctx, [-34, -170, 34, -170, 30, -148, -30, -148], GR); poly(ctx, [-12, -168, 12, -168, 10, -150, -10, -150], OR)
  // 胸甲
  poly(ctx, [-56, -262, 56, -262, 48, -176, -48, -176], W)
  poly(ctx, [0, -262, 56, -262, 48, -176, 0, -176], Ws, false)
  poly(ctx, [-56, -262, 56, -262, 48, -176, -48, -176], 'rgba(0,0,0,0)')
  poly(ctx, [-40, -250, 40, -250, 34, -210, -34, -210], TE); poly(ctx, [0, -250, 40, -250, 34, -210, 0, -210], TEs, false)
  poly(ctx, [-10, -206, 10, -206, 8, -182, -8, -182], OR)
  for (const d of [-1, 1]) { poly(ctx, [d * 22, -244, d * 34, -244, d * 30, -228, d * 18, -228], GRs) }
  // 肩甲（圓弧大肩）與手臂
  for (const d of [-1, 1]) {
    ctx.beginPath(); ctx.ellipse(d * 80, -248, 34, 26, 0, 0, Math.PI * 2); ctx.fillStyle = W; ctx.fill(); ctx.strokeStyle = LINE; ctx.lineWidth = 2; ctx.stroke()
    ctx.beginPath(); ctx.ellipse(d * 80, -240, 30, 16, 0, 0, Math.PI); ctx.fillStyle = Ws; ctx.fill()
    poly(ctx, [d * 64, -248, d * 96, -248, d * 92, -238, d * 68, -238], OR)
    poly(ctx, [d * 66, -228, d * 94, -228, d * 98, -170, d * 70, -170], GR); poly(ctx, [d * 68, -172, d * 100, -172, d * 104, -120, d * 72, -120], W)
    poly(ctx, [d * 72, -120, d * 104, -120, d * 100, -96, d * 76, -96], GRs)
  }
  // 頭：橫向光帶護目鏡＋單片後掠頭冠
  poly(ctx, [-26, -300, 26, -300, 30, -266, -30, -266], W); poly(ctx, [0, -300, 26, -300, 30, -266, 0, -266], Ws, false)
  poly(ctx, [-24, -292, 24, -292, 22, -282, -22, -282], '#0d1b24')
  const vg = ctx.createLinearGradient(-22, 0, 22, 0)
  const sweep = (Math.sin(t / 500) + 1) / 2
  vg.addColorStop(0, `rgba(56,248,220,${0.35 * visor})`); vg.addColorStop(Math.max(0.01, Math.min(0.99, sweep)), `rgba(200,255,250,${visor})`); vg.addColorStop(1, `rgba(56,248,220,${0.35 * visor})`)
  ctx.fillStyle = vg; ctx.fillRect(-21, -290, 42, 6)
  poly(ctx, [-4, -300, 4, -300, 16, -338, 10, -340], OR)
  poly(ctx, [-30, -276, -40, -270, -40, -258, -30, -262], GR); poly(ctx, [30, -276, 40, -270, 40, -258, 30, -262], GR)
  ctx.restore()
}

function hangar(ctx: Ctx, w: number, h: number) {
  // 後牆：鋼板與鉚釘
  const g = ctx.createLinearGradient(0, 0, 0, h)
  g.addColorStop(0, '#0f141c'); g.addColorStop(0.7, '#1b2330'); g.addColorStop(1, '#121821')
  ctx.fillStyle = g; ctx.fillRect(0, 0, w, h)
  ctx.strokeStyle = 'rgba(80,100,130,.18)'; ctx.lineWidth = 1
  for (let x = 0; x < w; x += 64) { ctx.beginPath(); ctx.moveTo(x + 0.5, 0); ctx.lineTo(x + 0.5, h * 0.8); ctx.stroke() }
  for (let y = 40; y < h * 0.8; y += 48) { ctx.beginPath(); ctx.moveTo(0, y + 0.5); ctx.lineTo(w, y + 0.5); ctx.stroke() }
  ctx.fillStyle = 'rgba(120,140,170,.25)'
  for (let x = 6; x < w; x += 32) for (let y = 46; y < h * 0.8; y += 48) ctx.fillRect(x, y, 2, 2)
  // 鋼樑桁架
  ctx.strokeStyle = '#2a3445'; ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(0, h * 0.1); ctx.lineTo(w, h * 0.1); ctx.stroke()
  ctx.lineWidth = 2
  for (let x = 0; x < w; x += 40) { ctx.beginPath(); ctx.moveTo(x, h * 0.1 - 10); ctx.lineTo(x + 20, h * 0.1 + 10); ctx.lineTo(x + 40, h * 0.1 - 10); ctx.stroke() }
  // 兩側黃色整備鷹架
  for (const sx of [w * 0.18, w * 0.82]) {
    ctx.fillStyle = '#c9971a'; ctx.fillRect(sx - 4, h * 0.2, 8, h * 0.62)
    for (let y = h * 0.28; y < h * 0.8; y += 44) { ctx.fillRect(sx - 60 * Math.sign(sx - w / 2) - (sx < w / 2 ? 0 : 0), y, sx < w / 2 ? 64 : -64, 5); ctx.fillStyle = '#8a6810'; ctx.fillRect(sx < w / 2 ? sx : sx - 64, y + 5, 64, 2); ctx.fillStyle = '#c9971a' }
  }
  // 地板：反光與黃黑警戒線
  const fy = h * 0.82
  const fg = ctx.createLinearGradient(0, fy, 0, h)
  fg.addColorStop(0, '#2a3341'); fg.addColorStop(1, '#141a22')
  ctx.fillStyle = fg; ctx.fillRect(0, fy, w, h - fy)
  for (let x = -20; x < w + 20; x += 28) { ctx.fillStyle = '#facc15'; ctx.beginPath(); ctx.moveTo(x, fy); ctx.lineTo(x + 14, fy); ctx.lineTo(x + 6, fy + 8); ctx.lineTo(x - 8, fy + 8); ctx.fill() }
  ctx.fillStyle = '#111'; ctx.fillRect(0, fy + 8, w, 2)
}

function lightCones(ctx: Ctx, w: number, h: number, t: number) {
  ctx.save(); ctx.globalCompositeOperation = 'lighter'
  const xs = [0.3, 0.5, 0.7]
  xs.forEach((fx, i) => {
    const flick = i === 2 && Math.floor(t / 90) % 23 === 0 ? 0.2 : 1
    const x = w * fx, y = h * 0.1 + 8
    const g = ctx.createLinearGradient(0, y, 0, h * 0.86)
    g.addColorStop(0, `rgba(200,230,255,${0.32 * flick})`); g.addColorStop(1, 'rgba(200,230,255,0)')
    ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(x - 10, y); ctx.lineTo(x + 10, y); ctx.lineTo(x + w * 0.09, h * 0.86); ctx.lineTo(x - w * 0.09, h * 0.86); ctx.fill()
    ctx.fillStyle = `rgba(230,245,255,${0.9 * flick})`; ctx.fillRect(x - 12, y - 4, 24, 4)
  })
  ctx.restore()
}

function sparks(ctx: Ctx, x: number, y: number, t: number) {
  const burst = Math.floor(t / 1400)
  const p = (t % 1400) / 1400
  if (p > 0.5) return
  const rand = rng(burst)
  ctx.save(); ctx.globalCompositeOperation = 'lighter'
  for (let i = 0; i < 18; i++) {
    const a = -Math.PI / 2 + (rand() - 0.5) * 2.4, v = 40 + rand() * 80, k = p * 2
    const sx = x + Math.cos(a) * v * k, sy = y + Math.sin(a) * v * k + 120 * k * k
    ctx.fillStyle = `rgba(255,${200 + rand() * 55},120,${1 - k})`; ctx.fillRect(sx, sy, 2, 2)
  }
  const g = ctx.createRadialGradient(x, y, 0, x, y, 26); g.addColorStop(0, `rgba(160,220,255,${0.9 - p * 1.6})`); g.addColorStop(1, 'rgba(160,220,255,0)')
  ctx.fillStyle = g; ctx.fillRect(x - 26, y - 26, 52, 52)
  ctx.restore()
}

function hud(ctx: Ctx, w: number, h: number, t: number, mx: number, my: number) {
  ctx.save()
  ctx.strokeStyle = 'rgba(134,239,172,.75)'; ctx.fillStyle = 'rgba(134,239,172,.85)'; ctx.lineWidth = 1.5
  // 鎖定框
  const r = 46 + Math.sin(t / 400) * 4
  for (const [dx, dy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    ctx.beginPath(); ctx.moveTo(mx + dx * r, my + dy * (r - 14)); ctx.lineTo(mx + dx * r, my + dy * r); ctx.lineTo(mx + dx * (r - 14), my + dy * r); ctx.stroke()
  }
  ctx.font = '600 11px "Chakra Petch", monospace'; ctx.textBaseline = 'top'
  ctx.fillText('VX-07 VANGUARD', mx + r + 8, my - r)
  ctx.fillText(`SYNC ${String(88 + Math.floor((t / 160) % 12)).padStart(3, '0')}%`, mx + r + 8, my - r + 14)
  // 左上狀態列
  ctx.fillText('HANGAR 07 / BAY A', 16, 14)
  const bars = 12
  for (let i = 0; i < bars; i++) { const on = i < 6 + Math.floor((Math.sin(t / 300) + 1) * 3); ctx.fillStyle = on ? 'rgba(134,239,172,.85)' : 'rgba(134,239,172,.2)'; ctx.fillRect(16 + i * 7, 30, 5, 8) }
  // 掃描線
  const sy = (t / 14) % (h + 40) - 20
  ctx.fillStyle = 'rgba(134,239,172,.06)'; ctx.fillRect(0, sy, w, 10)
  ctx.restore()
}

export function createMecha(w: number, h: number) {
  const bg = document.createElement('canvas'); bg.width = Math.round(w); bg.height = Math.round(h)
  hangar(bg.getContext('2d')!, w, h)
  const scale = Math.min(1.2, (h * 0.78) / 340)
  // 寬螢幕時機體靠右，讓出左側給標題文字
  const mx = w >= 900 ? w * 0.68 : w / 2
  const draw = (ctx: Ctx, t: number) => {
    ctx.drawImage(bg, 0, 0)
    // 起重機吊臂來回移動
    const cx = w * (0.5 + Math.sin(t / 3000) * 0.3)
    ctx.fillStyle = '#d4a017'; ctx.fillRect(cx - 24, h * 0.1 - 6, 48, 12); ctx.fillStyle = '#9ca3af'; ctx.fillRect(cx - 1, h * 0.1 + 6, 2, h * 0.16); ctx.fillStyle = '#6b7280'; ctx.fillRect(cx - 9, h * 0.26, 18, 8)
    lightCones(ctx, w, h, t)
    const mb = h * 0.82
    drawMech(ctx, mx, mb, scale, t)
    // 地板倒影
    ctx.save(); ctx.globalAlpha = 0.12; ctx.translate(0, mb * 2); ctx.scale(1, -1); drawMech(ctx, mx, mb, scale, t); ctx.restore()
    sparks(ctx, mx + 70 * scale, mb - 220 * scale, t)
    hud(ctx, w, h, t, mx, mb - 284 * scale)
  }
  return {
    hero: (ctx: Ctx, t: number) => draw(ctx, t),
    /** 開場：警報燈旋轉、鎖扣轉開、閘門上下分開並噴出蒸氣 */
    intro: (ctx: Ctx, k: number, t: number) => {
      draw(ctx, t)
      const ease = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : 1 - Math.pow(1 - x, 3))
      const open = ease((k - 0.5) / 0.38)
      const half = (h / 2) * (1 - open)
      for (const top of [true, false]) {
        const y0 = top ? half - h / 2 : h - half
        const g = ctx.createLinearGradient(0, y0, 0, y0 + h / 2)
        g.addColorStop(0, '#3a4556'); g.addColorStop(1, '#262f3c')
        ctx.fillStyle = g; ctx.fillRect(0, y0, w, h / 2)
        ctx.strokeStyle = 'rgba(10,14,20,.6)'; ctx.lineWidth = 2
        for (let x = 40; x < w; x += 120) { ctx.beginPath(); ctx.moveTo(x, y0 + 10); ctx.lineTo(x, y0 + h / 2 - 10); ctx.stroke() }
        const edge = top ? y0 + h / 2 - 16 : y0
        for (let x = -20; x < w + 20; x += 32) { ctx.fillStyle = '#facc15'; ctx.beginPath(); ctx.moveTo(x, edge); ctx.lineTo(x + 16, edge); ctx.lineTo(x + 32, edge + 16); ctx.lineTo(x + 16, edge + 16); ctx.fill() }
        ctx.fillStyle = '#111'; for (let x = -4; x < w + 20; x += 32) { ctx.beginPath(); ctx.moveTo(x + 16, edge); ctx.lineTo(x + 32, edge); ctx.lineTo(x + 48, edge + 16); ctx.lineTo(x + 32, edge + 16); ctx.fill() }
      }
      if (k < 0.55) {
        // 中央鎖扣轉開
        ctx.save(); ctx.translate(w / 2, h / 2); ctx.rotate(ease(k / 0.45) * Math.PI * 1.5)
        ctx.fillStyle = '#4b5563'; ctx.beginPath(); ctx.arc(0, 0, Math.min(w, h) * 0.09, 0, Math.PI * 2); ctx.fill()
        ctx.strokeStyle = '#facc15'; ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(-Math.min(w, h) * 0.07, 0); ctx.lineTo(Math.min(w, h) * 0.07, 0); ctx.stroke()
        ctx.restore()
        ctx.fillStyle = '#86efac'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
        ctx.font = `700 ${Math.round(Math.min(w, h) / 16)}px "Chakra Petch", monospace`
        ctx.fillText('HANGAR 07', w / 2, h / 2 - Math.min(w, h) * 0.17)
        ctx.font = `700 ${Math.round(Math.min(w, h) / 26)}px "Noto Sans TC", sans-serif`
        ctx.fillText(Math.floor(t / 280) % 2 ? '閘門解鎖中' : '出庫準備', w / 2, h / 2 + Math.min(w, h) * 0.16)
      }
      // 旋轉警報燈光
      if (k < 0.85) {
        ctx.save(); ctx.globalCompositeOperation = 'lighter'
        for (const [lx, ly] of [[w * 0.08, h * 0.12], [w * 0.92, h * 0.12]]) {
          const a = t / 160
          ctx.fillStyle = 'rgba(255,60,50,.22)'; ctx.beginPath(); ctx.moveTo(lx, ly); ctx.arc(lx, ly, Math.max(w, h), a, a + 0.5); ctx.fill()
          ctx.fillStyle = Math.floor(t / 160) % 2 ? '#ff4b3e' : '#a3170f'; ctx.beginPath(); ctx.arc(lx, ly, 10, 0, Math.PI * 2); ctx.fill()
        }
        ctx.restore()
      }
      // 開門瞬間的蒸氣
      if (k > 0.48 && k < 1) {
        const p = (k - 0.48) / 0.52
        for (let i = 0; i < 14; i++) {
          const x = (i / 13) * w, r = 30 + p * 90
          const g = ctx.createRadialGradient(x, h / 2, 0, x, h / 2, r)
          g.addColorStop(0, `rgba(220,230,240,${0.5 * (1 - p)})`); g.addColorStop(1, 'rgba(220,230,240,0)')
          ctx.fillStyle = g; ctx.fillRect(x - r, h / 2 - r, r * 2, r * 2)
        }
      }
    },
  }
}
