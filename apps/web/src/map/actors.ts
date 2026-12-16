// 地圖上會自己動的角色：大道上的車（遇到人偶會停）、人行道上散步的路人、廣場的鴿子
import { OUT, r, type Ctx } from './paint'
import { T, W, H } from './town'

interface Car { lane: 'e' | 'w' | 's' | 'n'; pos: number; speed: number; color: string; wait: number }
interface Npc { x0: number; y0: number; x1: number; y1: number; p: number; dir: 1 | -1; speed: number; hair: string; shirt: string }

const LANES = { w: 20.5 * T, e: 22.6 * T, s: 30.5 * T, n: 32.6 * T }
export function makeActors() {
  const cars: Car[] = [
    { lane: 'e', pos: 4 * T, speed: 0.06, color: '#ff4fa3', wait: 0 }, { lane: 'e', pos: 40 * T, speed: 0.05, color: '#4ff0e0', wait: 0 },
    { lane: 'w', pos: 50 * T, speed: 0.055, color: '#ffd23f', wait: 0 }, { lane: 'w', pos: 18 * T, speed: 0.065, color: '#7c3aed', wait: 0 },
    { lane: 's', pos: 3 * T, speed: 0.05, color: '#f97316', wait: 0 }, { lane: 'n', pos: 36 * T, speed: 0.06, color: '#e9ecef', wait: 0 },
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

/** 推進一格；人偶站在車前方時車子會停下來等 */
export function updateActors(a: Actors, dt: number, player: { x: number; y: number }) {
  for (const c of a.cars) {
    const len = c.lane === 'e' || c.lane === 'w' ? W * T : H * T
    const dirSign = c.lane === 'e' || c.lane === 's' ? 1 : -1
    const ahead = c.pos + dirSign * 26
    const px = player.x * T + 8, py = player.y * T + 8
    const blocked = c.lane === 'e' || c.lane === 'w'
      ? Math.abs(py - LANES[c.lane]) < 14 && (dirSign > 0 ? px > c.pos && px < ahead + 16 : px < c.pos && px > ahead - 16)
      : Math.abs(px - LANES[c.lane]) < 14 && (dirSign > 0 ? py > c.pos && py < ahead + 16 : py < c.pos && py > ahead - 16)
    if (blocked) { c.wait += dt; continue }
    c.wait = 0
    c.pos = (c.pos + dirSign * c.speed * dt + len + 60) % (len + 60)
  }
  for (const n of a.npcs) {
    n.p += n.dir * n.speed * dt
    if (n.p > 1) { n.p = 1; n.dir = -1 } else if (n.p < 0) { n.p = 0; n.dir = 1 }
  }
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

export function drawActors(g: Ctx, a: Actors, t: number, night: boolean) {
  for (const c of a.cars) {
    const horiz = c.lane === 'e' || c.lane === 'w'
    const x = horiz ? c.pos - 30 : LANES[c.lane] - 7, y = horiz ? LANES[c.lane] - 7 : c.pos - 30
    if (horiz) {
      r(g, x, y, 26, 14, OUT); r(g, x + 1, y + 1, 24, 12, c.color); r(g, x + 7, y + 2, 11, 10, 'rgba(20,24,50,.85)'); r(g, x + 8, y + 3, 4, 2, 'rgba(255,255,255,.5)')
      const front = c.lane === 'e' ? x + 24 : x
      r(g, front, y + 2, 2, 3, '#fff7c2'); r(g, front, y + 9, 2, 3, '#fff7c2')
      const back = c.lane === 'e' ? x : x + 24; r(g, back, y + 2, 2, 3, '#ff4766'); r(g, back, y + 9, 2, 3, '#ff4766')
      if (night) { const fx = c.lane === 'e' ? x + 26 : x, d = c.lane === 'e' ? 1 : -1; beam(g, fx, y + 7, d, 0) }
    } else {
      r(g, x, y, 14, 26, OUT); r(g, x + 1, y + 1, 12, 24, c.color); r(g, x + 2, y + 7, 10, 11, 'rgba(20,24,50,.85)')
      const front = c.lane === 's' ? y + 24 : y; r(g, x + 2, front, 3, 2, '#fff7c2'); r(g, x + 9, front, 3, 2, '#fff7c2')
      if (night) { const fy = c.lane === 's' ? y + 26 : y, d = c.lane === 's' ? 1 : -1; beam(g, x + 7, fy, 0, d) }
    }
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
