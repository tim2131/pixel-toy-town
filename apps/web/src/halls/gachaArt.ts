// 扭蛋館「糖果手繪 Q 版風」：粉彩漸層、圓點底紋、軟萌扭蛋機、光澤膠囊彈跳、閃亮星星
// 開場：巨大膠囊從上方掉落彈兩下 → 轉開 → 彩帶噴出
import { rng } from '../pixel/grid'

type Ctx = CanvasRenderingContext2D
const INK = '#5b3a5e'
const CAPS = [['#ff8fc8', '#ffd1e8'], ['#7fd8ff', '#d4f3ff'], ['#ffd56b', '#fff1c2'], ['#9be7a8', '#dcf8e1'], ['#c3a6ff', '#ece2ff']] as const

function bg(w: number, h: number, night: boolean) {
  const c = document.createElement('canvas'); c.width = Math.round(w); c.height = Math.round(h)
  const ctx = c.getContext('2d')!
  const g = ctx.createLinearGradient(0, 0, w, h)
  if (night) { g.addColorStop(0, '#2a1238'); g.addColorStop(0.55, '#3b1a4a'); g.addColorStop(1, '#1d1a45') }
  else { g.addColorStop(0, '#ffe3f1'); g.addColorStop(0.5, '#fff4dc'); g.addColorStop(1, '#dff3ff') }
  ctx.fillStyle = g; ctx.fillRect(0, 0, w, h)
  ctx.fillStyle = night ? 'rgba(255,143,200,.14)' : 'rgba(255,255,255,.65)'
  for (let y = 10; y < h; y += 28) for (let x = (y / 28) % 2 ? 14 : 0; x < w; x += 28) { ctx.beginPath(); ctx.arc(x, y, 3.5, 0, Math.PI * 2); ctx.fill() }
  // 雲朵
  const cloud = (x: number, y: number, s: number) => {
    ctx.fillStyle = night ? 'rgba(255,255,255,.1)' : '#fff'; ctx.strokeStyle = night ? 'rgba(255,200,230,.25)' : 'rgba(91,58,94,.18)'; ctx.lineWidth = 3
    ctx.beginPath()
    ctx.arc(x, y, 20 * s, Math.PI * 0.5, Math.PI * 1.5); ctx.arc(x + 22 * s, y - 16 * s, 22 * s, Math.PI, Math.PI * 1.9)
    ctx.arc(x + 50 * s, y - 6 * s, 18 * s, Math.PI * 1.3, Math.PI * 0.5); ctx.closePath(); ctx.fill(); ctx.stroke()
  }
  cloud(w * 0.08, h * 0.22, 1); cloud(w * 0.78, h * 0.16, 0.8); cloud(w * 0.55, h * 0.3, 0.6)
  // 地面：糖果色條紋桌布
  const fy = h * 0.8
  for (let x = 0; x < w; x += 36) { ctx.fillStyle = (x / 36) % 2 ? (night ? '#5a2c5e' : '#ffd1e8') : (night ? '#46224f' : '#fff'); ctx.fillRect(x, fy, 36, h - fy) }
  if (night) {
    // 夜晚：月亮與小星星
    ctx.fillStyle = '#fff3c4'; ctx.beginPath(); ctx.arc(w * 0.12, h * 0.2, Math.min(w, h) * 0.07, 0, Math.PI * 2); ctx.fill()
    ctx.fillStyle = '#3b1a4a'; ctx.beginPath(); ctx.arc(w * 0.12 + Math.min(w, h) * 0.03, h * 0.2 - Math.min(w, h) * 0.02, Math.min(w, h) * 0.06, 0, Math.PI * 2); ctx.fill()
  }
  ctx.fillStyle = 'rgba(91,58,94,.12)'; ctx.fillRect(0, fy, w, 4)
  return c
}

export function capsule(ctx: Ctx, x: number, y: number, r: number, ci: number, rot = 0, open = 0) {
  const [top, bot] = CAPS[ci % CAPS.length]
  ctx.save(); ctx.translate(x, y); ctx.rotate(rot)
  ctx.lineWidth = Math.max(2, r * 0.1); ctx.strokeStyle = INK
  // 下半（白色透明殼）
  ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI); ctx.closePath(); ctx.fillStyle = bot; ctx.fill(); ctx.stroke()
  // 上半（彩色殼）可以打開
  ctx.save(); ctx.translate(-r, 0); ctx.rotate(-open * 1.9); ctx.translate(r, 0)
  ctx.beginPath(); ctx.arc(0, 0, r, Math.PI, Math.PI * 2); ctx.closePath(); ctx.fillStyle = top; ctx.fill(); ctx.stroke()
  ctx.fillStyle = 'rgba(255,255,255,.75)'; ctx.beginPath(); ctx.ellipse(-r * 0.38, -r * 0.5, r * 0.22, r * 0.12, -0.6, 0, Math.PI * 2); ctx.fill()
  ctx.restore()
  ctx.fillStyle = 'rgba(255,255,255,.5)'; ctx.beginPath(); ctx.arc(r * 0.45, r * 0.35, r * 0.1, 0, Math.PI * 2); ctx.fill()
  ctx.restore()
}

function machine(ctx: Ctx, x: number, base: number, s: number, t: number) {
  ctx.save(); ctx.translate(x, base); ctx.scale(s, s)
  ctx.lineWidth = 4; ctx.strokeStyle = INK; ctx.lineJoin = 'round'
  const rr = (x0: number, y0: number, w0: number, h0: number, r0: number, fill: string) => { ctx.beginPath(); ctx.roundRect(x0, y0, w0, h0, r0); ctx.fillStyle = fill; ctx.fill(); ctx.stroke() }
  // 機身
  rr(-70, -120, 140, 120, 22, '#ff8fc8')
  ctx.fillStyle = 'rgba(255,255,255,.35)'; ctx.beginPath(); ctx.roundRect(-60, -112, 18, 100, 9); ctx.fill()
  // 出口
  rr(-28, -46, 56, 34, 12, '#7a4a7d'); ctx.fillStyle = '#3d2140'; ctx.beginPath(); ctx.roundRect(-20, -38, 40, 18, 8); ctx.fill()
  // 轉鈕（緩慢轉動）
  ctx.save(); ctx.translate(36, -86); ctx.rotate(Math.sin(t / 900) * 0.5)
  ctx.beginPath(); ctx.arc(0, 0, 16, 0, Math.PI * 2); ctx.fillStyle = '#fff'; ctx.fill(); ctx.stroke()
  ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(-10, 0); ctx.lineTo(10, 0); ctx.stroke(); ctx.restore()
  ctx.lineWidth = 4
  // 投幣口與愛心
  rr(-48, -96, 30, 22, 6, '#ffd56b'); ctx.fillStyle = INK; ctx.fillRect(-35, -91, 4, 12)
  // 玻璃罩
  ctx.beginPath(); ctx.arc(0, -190, 82, 0, Math.PI * 2); ctx.fillStyle = 'rgba(220,245,255,.55)'; ctx.fill()
  ctx.save(); ctx.beginPath(); ctx.arc(0, -190, 80, 0, Math.PI * 2); ctx.clip()
  const rand = rng(12)
  for (let i = 0; i < 16; i++) {
    const cx = -60 + rand() * 120, cy = -170 + rand() * 60 - (i > 9 ? 50 : 0)
    capsule(ctx, cx + Math.sin(t / 700 + i) * 1.5, cy + Math.cos(t / 800 + i) * 1.5, 18, i, rand() * 3)
  }
  ctx.restore()
  ctx.beginPath(); ctx.arc(0, -190, 82, 0, Math.PI * 2); ctx.stroke()
  ctx.fillStyle = 'rgba(255,255,255,.8)'; ctx.beginPath(); ctx.ellipse(-36, -236, 22, 10, -0.7, 0, Math.PI * 2); ctx.fill()
  // 頂蓋
  rr(-30, -284, 60, 20, 10, '#7fd8ff')
  // 機身上的臉
  ctx.fillStyle = INK; ctx.beginPath(); ctx.arc(-16, -64, 4, 0, Math.PI * 2); ctx.arc(16, -64, 4, 0, Math.PI * 2); ctx.fill()
  ctx.fillStyle = 'rgba(255,90,140,.45)'; ctx.beginPath(); ctx.ellipse(-30, -56, 8, 4, 0, 0, Math.PI * 2); ctx.ellipse(30, -56, 8, 4, 0, 0, Math.PI * 2); ctx.fill()
  ctx.restore()
}

function sparkle(ctx: Ctx, x: number, y: number, r: number, a: number, c = '#ffd56b') {
  ctx.save(); ctx.globalAlpha = a; ctx.fillStyle = c; ctx.translate(x, y)
  ctx.beginPath(); ctx.moveTo(0, -r); ctx.quadraticCurveTo(0, 0, r, 0); ctx.quadraticCurveTo(0, 0, 0, r); ctx.quadraticCurveTo(0, 0, -r, 0); ctx.quadraticCurveTo(0, 0, 0, -r); ctx.fill()
  ctx.restore()
}

export function createGacha(w: number, h: number, night = false) {
  const back = bg(w, h, night)
  const fy = h * 0.8
  const s = Math.min(1.15, (h * 0.78) / 300)
  const balls = Array.from({ length: Math.max(5, Math.round(w / 150)) }, (_, i) => ({ x: (i + 0.5) / Math.max(5, Math.round(w / 150)), ph: i * 0.7, ci: i }))
  const stars = Array.from({ length: 14 }, (_, i) => { const r = rng(40 + i); return [r() * w, r() * h * 0.7, r() * 3000, 6 + r() * 8] as const })
  const scene = (ctx: Ctx, t: number) => {
    ctx.drawImage(back, 0, 0)
    for (const [x, y, ph, r] of stars) sparkle(ctx, x, y, r, (Math.sin((t + ph) / 400) + 1) / 2)
    const mx = w < 600 ? w * 0.5 : w * 0.7
    machine(ctx, mx, fy + 4, s, t)
    // 地上彈跳的膠囊（避開扭蛋機）
    const r = Math.max(14, Math.min(26, h * 0.06))
    for (const b of balls) {
      const bx = b.x * w
      if (Math.abs(bx - mx) < 100 * s) continue
      const p = ((t / 900 + b.ph) % 1)
      const hop = Math.abs(Math.sin(p * Math.PI)) * h * 0.12
      const squash = p < 0.08 || p > 0.92 ? 0.85 : 1
      ctx.fillStyle = 'rgba(91,58,94,.15)'; ctx.beginPath(); ctx.ellipse(bx, fy + r * 0.9, r * (1.1 - hop / (h * 0.3)), r * 0.25, 0, 0, Math.PI * 2); ctx.fill()
      ctx.save(); ctx.translate(bx, fy + r * 0.6 - hop); ctx.scale(1 / squash, squash)
      capsule(ctx, 0, -r * 0.6, r, b.ci, Math.sin(p * Math.PI * 2) * 0.3)
      ctx.restore()
    }
  }
  return {
    hero: scene,
    intro: (ctx: Ctx, k: number, t: number) => {
      scene(ctx, t)
      if (k > 0.92) return
      ctx.fillStyle = night ? `rgba(31,16,41,${k < 0.75 ? 0.82 : 0.82 * (1 - (k - 0.75) / 0.17)})` : `rgba(255,240,248,${k < 0.75 ? 0.82 : 0.82 * (1 - (k - 0.75) / 0.17)})`; ctx.fillRect(0, 0, w, h)
      const m = Math.min(w, h), R = m * 0.2, cx = w / 2, floor = h * 0.62
      // 掉落＋兩次彈跳
      let y: number
      if (k < 0.18) y = -R + (floor + R) * Math.pow(k / 0.18, 2)
      else if (k < 0.3) { const p = (k - 0.18) / 0.12; y = floor - Math.sin(p * Math.PI) * m * 0.16 }
      else if (k < 0.38) { const p = (k - 0.3) / 0.08; y = floor - Math.sin(p * Math.PI) * m * 0.05 }
      else y = floor
      const twist = k > 0.4 && k < 0.55 ? Math.sin((k - 0.4) / 0.15 * Math.PI * 4) * 0.25 : 0
      const open = k < 0.55 ? 0 : Math.min(1, (k - 0.55) / 0.12)
      const squash = (k > 0.17 && k < 0.2) || (k > 0.29 && k < 0.31) ? 0.86 : 1
      ctx.fillStyle = 'rgba(91,58,94,.18)'; ctx.beginPath(); ctx.ellipse(cx, floor + R, R * 0.9, R * 0.18, 0, 0, Math.PI * 2); ctx.fill()
      ctx.save(); ctx.translate(cx, y + R); ctx.scale(1 / squash, squash); capsule(ctx, 0, -R, R, 0, twist, open); ctx.restore()
      // 彩帶與星星
      if (open > 0) {
        const p = Math.min(1, (k - 0.55) / 0.3)
        const rand = rng(3)
        for (let i = 0; i < 60; i++) {
          const a = -Math.PI / 2 + (rand() - 0.5) * 2.6, v = m * (0.3 + rand() * 0.5)
          const px = cx + Math.cos(a) * v * p, py = y + Math.sin(a) * v * p + m * 0.5 * p * p
          ctx.save(); ctx.translate(px, py); ctx.rotate(p * 10 + i)
          ctx.fillStyle = CAPS[i % CAPS.length][0]; ctx.globalAlpha = 1 - p * 0.6
          if (i % 3 === 0) sparkle(ctx, 0, 0, 9, 1 - p * 0.5, '#ffd56b'); else ctx.fillRect(-5, -2, 10, 4)
          ctx.restore()
        }
      }
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
      ctx.font = `400 ${Math.round(m / 13)}px Huninn, "Noto Sans TC", sans-serif`
      ctx.lineWidth = 8; ctx.strokeStyle = night ? '#1f1029' : '#fff'; ctx.fillStyle = night ? '#ffeaf6' : INK
      const label = open > 0 ? '歡迎光臨！' : k > 0.4 ? '轉轉轉…' : '扭蛋來囉～'
      ctx.strokeText(label, cx, h * 0.18); ctx.fillText(label, cx, h * 0.18)
    },
  }
}
