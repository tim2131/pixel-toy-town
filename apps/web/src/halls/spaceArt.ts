// 太空館「復古科幻海報風」：星雲漸層、發光環狀行星、霓虹地平線網格、太空站剪影、細微 CRT 掃描線
// 開場：曲速星線 → 氣閘虹膜葉片旋開
import { rng } from '../pixel/grid'

type Ctx = CanvasRenderingContext2D
const ease = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : 1 - Math.pow(1 - x, 3))

function nebula(w: number, h: number) {
  const c = document.createElement('canvas'); c.width = Math.round(w); c.height = Math.round(h)
  const ctx = c.getContext('2d')!
  const g = ctx.createLinearGradient(0, 0, 0, h)
  g.addColorStop(0, '#07051a'); g.addColorStop(0.45, '#1b0b3d'); g.addColorStop(0.72, '#46145e'); g.addColorStop(0.86, '#a02a6b'); g.addColorStop(1, '#ff7a59')
  ctx.fillStyle = g; ctx.fillRect(0, 0, w, h)
  // 星雲團
  const rand = rng(77)
  ctx.globalCompositeOperation = 'lighter'
  for (let i = 0; i < 22; i++) {
    const x = rand() * w, y = rand() * h * 0.6, r = (0.1 + rand() * 0.25) * Math.max(w, h)
    const hue = rand() < 0.5 ? '255,79,163' : '79,240,224'
    const gg = ctx.createRadialGradient(x, y, 0, x, y, r); gg.addColorStop(0, `rgba(${hue},${0.05 + rand() * 0.06})`); gg.addColorStop(1, `rgba(${hue},0)`)
    ctx.fillStyle = gg; ctx.fillRect(x - r, y - r, r * 2, r * 2)
  }
  ctx.globalCompositeOperation = 'source-over'
  // 靜態星點
  for (let i = 0; i < (w * h) / 900; i++) {
    const a = rand() * 0.8 + 0.2
    ctx.fillStyle = `rgba(255,255,255,${a * (1 - (i % 3) * 0.2)})`
    const s = rand() < 0.06 ? 2 : 1
    ctx.fillRect(rand() * w, rand() * h * 0.75, s, s)
  }
  return c
}

function planet(ctx: Ctx, x: number, y: number, r: number, t: number) {
  const tilt = -0.32
  const ring = (front: boolean) => {
    ctx.save(); ctx.translate(x, y); ctx.rotate(tilt)
    ctx.beginPath()
    ctx.ellipse(0, 0, r * 2.05, r * 0.5, 0, front ? 0 : Math.PI, front ? Math.PI : Math.PI * 2)
    ctx.strokeStyle = 'rgba(255,214,140,.85)'; ctx.lineWidth = r * 0.12; ctx.stroke()
    ctx.beginPath(); ctx.ellipse(0, 0, r * 1.7, r * 0.4, 0, front ? 0 : Math.PI, front ? Math.PI : Math.PI * 2)
    ctx.strokeStyle = 'rgba(255,120,170,.6)'; ctx.lineWidth = r * 0.06; ctx.stroke()
    ctx.restore()
  }
  // 外光暈
  const glow = ctx.createRadialGradient(x, y, r * 0.8, x, y, r * 2.2)
  glow.addColorStop(0, 'rgba(255,140,190,.35)'); glow.addColorStop(1, 'rgba(255,140,190,0)')
  ctx.fillStyle = glow; ctx.fillRect(x - r * 2.2, y - r * 2.2, r * 4.4, r * 4.4)
  ring(false)
  // 星球本體：帶狀條紋＋晨昏線
  ctx.save(); ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.clip()
  const body = ctx.createLinearGradient(x - r, y - r, x + r, y + r)
  body.addColorStop(0, '#ffd08a'); body.addColorStop(0.5, '#ff6f91'); body.addColorStop(1, '#5b2a86')
  ctx.fillStyle = body; ctx.fillRect(x - r, y - r, r * 2, r * 2)
  const drift = (t / 9000) % 1
  for (let i = -2; i < 10; i++) {
    const by = y - r + ((i / 8 + drift * 0.125) % 1.25) * r * 2
    ctx.fillStyle = i % 2 ? 'rgba(255,255,255,.12)' : 'rgba(90,30,110,.18)'
    ctx.fillRect(x - r, by, r * 2, r * (0.08 + (i % 3) * 0.04))
  }
  const shade = ctx.createRadialGradient(x - r * 0.4, y - r * 0.4, r * 0.2, x, y, r * 1.1)
  shade.addColorStop(0, 'rgba(255,255,255,.18)'); shade.addColorStop(0.6, 'rgba(0,0,0,0)'); shade.addColorStop(1, 'rgba(20,0,40,.6)')
  ctx.fillStyle = shade; ctx.fillRect(x - r, y - r, r * 2, r * 2)
  ctx.restore()
  ring(true)
}

function horizon(ctx: Ctx, w: number, h: number, t: number) {
  const hy = h * 0.74
  // 遠山剪影
  ctx.fillStyle = '#2a0b3a'
  ctx.beginPath(); ctx.moveTo(0, hy)
  const rand = rng(5)
  for (let x = 0; x <= w; x += w / 14) ctx.lineTo(x, hy - 8 - rand() * h * 0.08)
  ctx.lineTo(w, hy); ctx.fill()
  // 霓虹網格地面
  const g = ctx.createLinearGradient(0, hy, 0, h); g.addColorStop(0, '#1a0628'); g.addColorStop(1, '#09020f')
  ctx.fillStyle = g; ctx.fillRect(0, hy, w, h - hy)
  ctx.save(); ctx.beginPath(); ctx.rect(0, hy, w, h - hy); ctx.clip()
  ctx.strokeStyle = 'rgba(79,240,224,.55)'; ctx.lineWidth = 1
  const vx = w / 2
  for (let i = -12; i <= 12; i++) { ctx.beginPath(); ctx.moveTo(vx + i * 6, hy); ctx.lineTo(vx + i * w * 0.14, h); ctx.stroke() }
  const off = (t / 1600) % 1
  for (let i = 0; i < 10; i++) {
    const p = (i + off) / 10, y = hy + Math.pow(p, 2.2) * (h - hy)
    ctx.globalAlpha = 0.25 + p * 0.6; ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke()
  }
  ctx.restore()
  ctx.fillStyle = 'rgba(255,79,163,.9)'; ctx.fillRect(0, hy - 1, w, 2)
}

function station(ctx: Ctx, x: number, y: number, s: number, t: number) {
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s)
  ctx.fillStyle = '#12081f'
  ctx.fillRect(-4, -110, 8, 110); ctx.fillRect(-26, -60, 52, 10); ctx.fillRect(-16, -96, 32, 8)
  ctx.beginPath(); ctx.arc(0, -118, 16, Math.PI, 0); ctx.fill()
  ctx.fillRect(-40, -8, 80, 8)
  // 碟形天線
  ctx.save(); ctx.translate(24, -78); ctx.rotate(-0.6 + Math.sin(t / 2400) * 0.2)
  ctx.beginPath(); ctx.ellipse(0, 0, 14, 5, 0, 0, Math.PI); ctx.fill(); ctx.restore()
  // 閃爍航行燈
  const on = Math.floor(t / 600) % 2 === 0
  ctx.fillStyle = on ? '#ff4fa3' : '#5a1440'; ctx.beginPath(); ctx.arc(0, -134, 3, 0, Math.PI * 2); ctx.fill()
  ctx.fillStyle = '#4ff0e0'; for (let i = -1; i <= 1; i++) ctx.fillRect(i * 10 - 2, -58, 4, 4)
  ctx.restore()
}

function ship(ctx: Ctx, w: number, h: number, t: number) {
  // 一艘小火箭沿弧線飛越
  const p = (t / 9000) % 1
  const x = -60 + p * (w + 120), y = h * 0.42 - Math.sin(p * Math.PI) * h * 0.18
  const a = Math.atan2(-Math.cos(p * Math.PI) * h * 0.18 * Math.PI, w + 120)
  ctx.save(); ctx.translate(x, y); ctx.rotate(a)
  ctx.globalCompositeOperation = 'lighter'
  const tr = ctx.createLinearGradient(-70, 0, 0, 0); tr.addColorStop(0, 'rgba(79,240,224,0)'); tr.addColorStop(1, 'rgba(79,240,224,.7)')
  ctx.fillStyle = tr; ctx.fillRect(-70, -2, 70, 4)
  ctx.globalCompositeOperation = 'source-over'
  ctx.fillStyle = '#f4eeff'; ctx.beginPath(); ctx.moveTo(16, 0); ctx.lineTo(-6, -5); ctx.lineTo(-10, 0); ctx.lineTo(-6, 5); ctx.fill()
  ctx.fillStyle = '#ff4fa3'; ctx.beginPath(); ctx.moveTo(-6, -5); ctx.lineTo(-12, -9); ctx.lineTo(-10, 0); ctx.moveTo(-6, 5); ctx.lineTo(-12, 9); ctx.lineTo(-10, 0); ctx.fill()
  ctx.restore()
}

function crt(ctx: Ctx, w: number, h: number) {
  ctx.fillStyle = 'rgba(0,0,0,.12)'
  for (let y = 0; y < h; y += 3) ctx.fillRect(0, y, w, 1)
  const v = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.35, w / 2, h / 2, Math.max(w, h) * 0.75)
  v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,.45)')
  ctx.fillStyle = v; ctx.fillRect(0, 0, w, h)
}

export function createSpace(w: number, h: number) {
  const bg = nebula(w, h)
  const twinkle = Array.from({ length: Math.round((w * h) / 18000) + 12 }, (_, i) => { const r = rng(300 + i); return [r() * w, r() * h * 0.7, r() * 6000] as const })
  const pr = Math.min(w * 0.13, h * 0.26)
  const scene = (ctx: Ctx, t: number) => {
    ctx.drawImage(bg, 0, 0)
    for (const [x, y, ph] of twinkle) {
      const a = (Math.sin((t + ph) / 500) + 1) / 2
      ctx.fillStyle = `rgba(255,255,255,${a})`; ctx.fillRect(x - 1, y, 3, 1); ctx.fillRect(x, y - 1, 1, 3)
    }
    planet(ctx, w * 0.72, h * 0.3 + Math.sin(t / 3000) * 4, pr, t)
    ship(ctx, w, h, t)
    horizon(ctx, w, h, t)
    station(ctx, w * 0.16, h * 0.745, Math.min(1.1, h / 300), t)
    crt(ctx, w, h)
  }
  return {
    hero: scene,
    intro: (ctx: Ctx, k: number, t: number) => {
      scene(ctx, t)
      const cx = w / 2, cy = h / 2, R = Math.hypot(w, h) / 2 + 10
      // 1) 曲速星線（虹膜後方）
      // 2) 虹膜葉片：k 0.45→0.9 旋開
      const open = ease((k - 0.45) / 0.45)
      if (open < 1) {
        ctx.save()
        const blades = 8
        const hole = open * R
        for (let i = 0; i < blades; i++) {
          const a = (i / blades) * Math.PI * 2 + open * 1.2
          ctx.save(); ctx.translate(cx, cy); ctx.rotate(a)
          const g = ctx.createLinearGradient(0, 0, R, 0); g.addColorStop(0, '#3b2c6e'); g.addColorStop(1, '#170f33')
          ctx.fillStyle = g
          ctx.beginPath(); ctx.moveTo(hole, -hole * 0.42 - 1); ctx.lineTo(R * 1.4, -R * 0.9); ctx.lineTo(R * 1.4, R * 0.6); ctx.lineTo(hole * 0.92, hole * 0.42 + 1); ctx.closePath(); ctx.fill()
          ctx.strokeStyle = 'rgba(79,240,224,.7)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(hole, -hole * 0.42); ctx.lineTo(R * 1.4, -R * 0.9); ctx.stroke()
          ctx.restore()
        }
        if (k < 0.45) {
          // 虹膜還關著時，中央顯示曲速
          ctx.save(); ctx.globalCompositeOperation = 'lighter'
          const sp = ease(k / 0.45)
          const rand = rng(9)
          for (let i = 0; i < 90; i++) {
            const a = rand() * Math.PI * 2, d0 = rand() * R * 0.5
            const d = d0 + sp * R * (0.4 + rand() * 0.8), len = 8 + sp * 80
            ctx.strokeStyle = rand() < 0.5 ? 'rgba(79,240,224,.6)' : 'rgba(255,140,200,.6)'; ctx.lineWidth = 1.5
            ctx.beginPath(); ctx.moveTo(cx + Math.cos(a) * d, cy + Math.sin(a) * d); ctx.lineTo(cx + Math.cos(a) * (d + len), cy + Math.sin(a) * (d + len)); ctx.stroke()
          }
          ctx.restore()
          const m = Math.min(w, h)
          ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
          ctx.fillStyle = '#4ff0e0'; ctx.font = `700 ${Math.round(m / 15)}px Orbitron, sans-serif`
          ctx.shadowColor = '#ff4fa3'; ctx.shadowBlur = 18
          ctx.fillText('ORBIT STATION', cx, cy - m * 0.05)
          ctx.shadowBlur = 0; ctx.fillStyle = '#f4eeff'; ctx.font = `700 ${Math.round(m / 28)}px "Noto Sans TC", sans-serif`
          ctx.fillText(`對接中…${Math.min(100, Math.round(k / 0.45 * 100))}%`, cx, cy + m * 0.07)
        }
        ctx.restore()
      }
      // 開門瞬間的白閃
      if (k > 0.45 && k < 0.6) { ctx.fillStyle = `rgba(255,255,255,${0.5 * (1 - (k - 0.45) / 0.15)})`; ctx.fillRect(0, 0, w, h) }
    },
  }
}
