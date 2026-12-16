// 商品與賞品的像素圖：依 kind 畫出不同玩具，seed 決定細節變化，palette 為主色（全部原創造型）
import type { Art } from '@ptt/shared'
import { Grid, rng, shade } from './grid'

const INK = '#1b1726'
const WHITE = '#fbf7ef'
type Pal = [string, string, string]
type Draw = (g: Grid, p: Pal, r: () => number, seed: number) => void

const eye = (g: Grid, x: number, y: number, big = false) => {
  if (big) { g.rect(x - 1, y - 1, 3, 3, WHITE); g.rect(x, y, 2, 2, INK) } else { g.set(x, y, WHITE); g.set(x + 1, y, INK) }
}

/* ------------------------------------------------------------ 怪獸館 */
const KAIJU: Draw[] = [
  // 0 甲殼巨獸：大鉗子＋珊瑚背殼
  (g, [a, b, c], r) => {
    for (let i = 0; i < 3; i++) { g.line(9 - i * 2, 21, 5 - i * 2, 27, shade(a, -0.3)); g.line(22 + i * 2, 21, 26 + i * 2, 27, shade(a, -0.3)) }
    g.ellipse(16, 18, 10, 7, a); g.ellipse(16, 16, 8, 4, shade(a, 0.15))
    for (let i = 0; i < 7; i++) g.circle(9 + r() * 14, 12 + r() * 4, r() < 0.5 ? 1 : 1.4, i % 2 ? b : c)
    g.line(12, 12, 11, 8, a); g.line(20, 12, 21, 8, a); eye(g, 10, 7, true); eye(g, 21, 7, true)
    g.circle(5, 16, 4, b); g.circle(27, 16, 4, b); g.rect(2, 14, 3, 2, null); g.rect(28, 14, 3, 2, null)
    g.rect(13, 21, 6, 1, WHITE)
  },
  // 1 燈籠鰭獸：頭頂發光燈籠
  (g, [a, b, c]) => {
    g.ellipse(16, 20, 10, 7, a); g.tri(4, 15, 9, 20, 4, 25, shade(a, 0.2)); g.tri(26, 13, 23, 20, 29, 18, b)
    g.line(16, 13, 17, 7, shade(a, -0.3)); g.line(17, 7, 22, 4, shade(a, -0.3))
    g.circle(23, 5, 3, shade(c, 0.4)); g.circle(23, 5, 2, c)
    eye(g, 20, 17, true)
    for (let x = 8; x <= 18; x += 2) { g.set(x, 23, WHITE); g.set(x + 1, 24, WHITE) }
    g.rect(7, 22, 13, 1, INK)
  },
  // 2 熔岩犀角獸：四足＋背部熔岩裂縫
  (g, [a, b, c]) => {
    g.rect(9, 22, 4, 6, shade(a, -0.2)); g.rect(21, 22, 4, 6, shade(a, -0.2)); g.rect(13, 23, 3, 5, a); g.rect(24, 23, 3, 5, a)
    g.ellipse(18, 18, 10, 6, a); g.ellipse(7, 16, 5, 4, a)
    g.tri(2, 15, 4, 8, 6, 14, c); g.tri(5, 12, 7, 7, 8, 12, shade(c, -0.2))
    g.line(13, 14, 16, 17, b); g.line(16, 17, 19, 13, b); g.line(19, 13, 23, 16, b); g.line(22, 16, 25, 13, c)
    g.line(27, 18, 30, 15, a); eye(g, 6, 15)
  },
  // 3 灰燼翼獸：大翅膀
  (g, [a, b, c]) => {
    g.tri(14, 14, 1, 6, 4, 22, b); g.tri(18, 14, 31, 6, 28, 22, b)
    g.line(14, 14, 1, 6, a); g.line(14, 15, 3, 14, a); g.line(18, 14, 31, 6, a); g.line(18, 15, 29, 14, a)
    g.ellipse(16, 17, 4, 7, a); g.circle(16, 9, 3, a); g.tri(15, 10, 17, 10, 16, 13, shade(c, 0.3))
    g.set(15, 8, c); g.set(17, 8, c); g.line(15, 23, 13, 28, a); g.line(17, 23, 19, 28, a)
  },
  // 4 鐵橋爬行獸：一節一節的長身
  (g, [a, b, c]) => {
    for (let i = 6; i >= 0; i--) {
      const x = 4 + i * 4, y = 18 + Math.sin(i * 0.9) * 4
      g.rect(x - 2, y - 3, 5, 7, i % 2 ? a : shade(a, 0.15)); g.set(x, y - 2, c); g.set(x, y + 2, c); g.rect(x - 2, y + 4, 1, 2, b); g.rect(x + 2, y + 4, 1, 2, b)
    }
    g.rect(1, 13, 6, 6, b); g.tri(0, 18, 3, 18, 1, 22, WHITE); eye(g, 3, 15)
  },
]
const kaiju: Draw = (g, p, r, seed) => KAIJU[seed % KAIJU.length](g, p, r, seed)

// 荒頸獸 RUDO（本店原創看板怪獸）：前傾雙足、粗脖子岩刺項圈、長吻、背部骨瘤、尾端骨錘、裂縫透出熔岩光
const rudo: Draw = (g, [a, b, c]) => {
  const dk = shade(a, -0.3), lt = shade(a, 0.22)
  g.tri(2, 25, 14, 16, 14, 23, a); g.tri(2, 25, 8, 21, 6, 26, dk)                 // 尾巴
  g.circle(3, 25, 3, dk); g.set(1, 22, lt); g.set(0, 25, lt); g.set(3, 28, lt)     // 尾端骨錘
  g.ellipse(14, 22, 4, 4, a); g.rect(13, 24, 4, 5, dk); g.rect(12, 28, 7, 2, a)   // 後腳
  g.ellipse(17, 17, 7, 5, a); g.ellipse(21, 15, 4, 4, a)                           // 前傾身體
  g.ellipse(20, 22, 3, 3, dk); g.rect(19, 24, 3, 5, a); g.rect(19, 28, 6, 2, dk)  // 前腳
  g.ellipse(24, 11, 4, 4, a)                                                        // 粗脖子
  g.rect(24, 7, 7, 4, a); g.tri(23, 7, 31, 7, 26, 5, lt); g.rect(26, 11, 5, 2, dk) // 長吻與下顎
  g.rect(27, 11, 4, 1, b)                                                           // 喉嚨熔岩光
  g.set(27, 8, c); g.set(28, 8, c)                                                  // 眼睛
  g.tri(20, 11, 19, 6, 23, 9, dk); g.tri(22, 9, 23, 4, 25, 8, dk); g.tri(18, 14, 15, 10, 20, 12, dk) // 岩刺項圈
  g.circle(10, 17, 1, lt); g.circle(13, 14, 1.2, lt); g.circle(16, 12, 1.2, lt)   // 背部骨瘤
  g.line(13, 18, 17, 16, b); g.line(17, 16, 19, 19, b); g.set(20, 13, b)           // 熔岩裂縫
  g.line(22, 16, 25, 19, dk); g.set(26, 19, lt)                                     // 短手
}

const beetle: Draw = (g, [a, b, c], r) => {
  for (let i = 0; i < 3; i++) { g.line(9, 15 + i * 4, 3, 13 + i * 6, INK); g.line(23, 15 + i * 4, 29, 13 + i * 6, INK) }
  g.ellipse(16, 18, 9, 9, a); g.ellipse(16, 17, 7, 7, shade(a, 0.2)); g.line(16, 9, 16, 27, INK)
  g.circle(16, 7, 4, b); g.line(14, 4, 11, 1, c); g.line(18, 4, 21, 1, c)
  for (let i = 0; i < 4; i++) { const x = 11 + r() * 10, y = 13 + r() * 9; g.circle(x, y, 1.5, c); g.set(x, y, INK) }
}

const ruin: Draw = (g, [a, b, c], r) => {
  g.rect(3, 27, 26, 3, shade(c, -0.3))
  g.rect(6, 8, 13, 20, a); g.rect(19, 14, 8, 14, b)
  for (let x = 6; x < 19; x++) g.rect(x, 8, 1, Math.floor(r() * 5), null)
  for (let y = 12; y < 26; y += 4) for (let x = 8; x < 18; x += 3) g.rect(x, y, 2, 2, r() < 0.3 ? '#f2cc8f' : INK)
  for (let y = 17; y < 26; y += 4) g.rect(21, y, 4, 2, INK)
  for (let i = 0; i < 6; i++) g.circle(4 + r() * 24, 26 + r() * 2, 1.5, shade(c, -0.1))
  g.circle(10, 4, 3, '#9a9a9a'); g.circle(14, 3, 2, '#bcbcbc')
}

const lamp: Draw = (g, [a, b, c]) => {
  g.tri(18, 10, 31, 0, 31, 12, shade(b, 0.55))
  g.rect(14, 18, 4, 9, a); g.rect(9, 26, 14, 3, shade(a, -0.2))
  g.circle(16, 12, 6, a); g.circle(18, 11, 3, b); g.rect(4, 22, 6, 5, c); g.rect(23, 23, 6, 4, c)
}

/* ------------------------------------------------------------ 機甲館 */
const mech: Draw = (g, [a, b, c], r, seed) => {
  // 只畫左半邊再鏡射，保持左右對稱
  const v = seed % 3
  g.rect(13, 3, 3, 6, a); g.rect(14, 5, 2, 2, v === 1 ? c : '#38bdf8')
  if (v === 0) { g.line(14, 3, 10, 0, c); g.line(15, 3, 12, 1, c) } else if (v === 1) g.rect(15, 0, 1, 3, c); else g.line(13, 3, 11, 1, b)
  g.rect(10, 10, 6, 7, b); g.rect(12, 11, 4, 3, shade(b, 0.3)); g.rect(13, 15, 3, 2, c)
  g.rect(5, 9, 5, 4, a); g.rect(5, 13, 3, 6, a); g.rect(4, 19, 4, 3, shade(a, -0.2))
  g.rect(11, 17, 5, 3, shade(a, -0.15))
  g.rect(10, 20, 4, 7, a); g.rect(9, 27, 6, 3, b)
  g.mirror()
  if (r() < 0.5) g.rect(26, 15, 2, 10, '#6b7280')
}
const bust: Draw = (g, [a, b, c], _r, seed) => {
  g.rect(4, 22, 24, 9, b); g.rect(8, 20, 16, 4, a)
  g.rect(9, 6, 7, 14, a); g.rect(11, 10, 5, 3, '#38bdf8'); g.rect(12, 15, 4, 3, shade(a, -0.2))
  if (seed % 2) { g.line(13, 6, 7, 0, c); g.line(14, 6, 10, 1, c) } else g.rect(15, 1, 1, 5, c)
  g.mirror(); g.rect(14, 24, 4, 4, c)
}
const tank: Draw = (g, [a, b, c]) => {
  g.rect(3, 22, 26, 7, b); for (let x = 4; x < 29; x += 3) g.rect(x, 24, 2, 3, shade(b, 0.3))
  g.rect(6, 13, 18, 9, a); g.rect(9, 9, 10, 5, shade(a, 0.15)); g.rect(11, 10, 4, 2, '#38bdf8')
  g.tri(24, 14, 31, 17, 24, 20, c); g.line(25, 16, 30, 17, shade(c, -0.3))
  g.rect(3, 15, 4, 2, a); g.rect(1, 12, 3, 6, c)
}
const drone: Draw = (g, [a, b, c]) => {
  const one = (x: number, y: number, col: string) => { g.rect(x - 3, y, 7, 3, col); g.rect(x - 1, y + 3, 3, 1, INK); g.rect(x - 6, y - 1, 4, 1, '#94a3b8'); g.rect(x + 3, y - 1, 4, 1, '#94a3b8'); g.set(x, y + 1, WHITE) }
  one(9, 8, a); one(23, 12, b); one(14, 21, c)
}
const cannon: Draw = (g, [a, b, c]) => {
  g.rect(2, 13, 24, 5, a); g.rect(26, 12, 4, 7, shade(a, -0.3)); g.rect(6, 12, 8, 2, b); g.rect(29, 14, 2, 3, b)
  g.line(10, 18, 6, 27, c); g.line(14, 18, 18, 27, c); g.rect(20, 22, 7, 5, shade(a, 0.2))
}
const rack: Draw = (g, [a, b]) => {
  g.rect(3, 4, 3, 25, a); g.rect(26, 4, 3, 25, a); g.rect(3, 4, 26, 3, a); g.rect(3, 16, 26, 2, a)
  for (let x = 3; x < 29; x += 4) { g.set(x, 5, b); g.set(x + 1, 5, b) }
  g.rect(13, 8, 6, 8, '#9ca3af'); g.rect(14, 18, 4, 10, '#9ca3af'); g.rect(1, 28, 30, 2, b)
}

/* ------------------------------------------------------------ 太空館 */
const rocket: Draw = (g, [a, b, c]) => {
  g.tri(16, 1, 11, 9, 21, 9, b)
  g.rect(11, 9, 10, 14, a); g.rect(12, 9, 2, 14, shade(a, 0.3)); g.circle(16, 14, 2.5, c); g.circle(16, 14, 1.2, shade(c, 0.5))
  g.tri(11, 16, 6, 25, 11, 23, b); g.tri(21, 16, 26, 25, 21, 23, b)
  g.rect(13, 23, 6, 2, '#6b7280'); g.tri(13, 25, 19, 25, 16, 31, '#fbbf24'); g.tri(14, 25, 18, 25, 16, 29, '#fde68a')
}
const astro: Draw = (g, [a, b, c]) => {
  g.rect(7, 13, 4, 9, shade(a, -0.15))
  g.circle(16, 10, 7, a); g.ellipse(17, 10, 4.5, 3.5, c); g.rect(18, 8, 2, 1, shade(c, 0.6))
  g.rect(10, 16, 13, 9, a); g.rect(13, 18, 6, 3, b); g.set(14, 19, '#ef4444'); g.set(17, 19, '#22c55e')
  g.rect(7, 17, 3, 7, a); g.rect(23, 17, 3, 7, a); g.rect(11, 25, 4, 5, a); g.rect(18, 25, 4, 5, a); g.rect(11, 28, 4, 2, b); g.rect(18, 28, 4, 2, b)
}
const satellite: Draw = (g, [a, b, c]) => {
  g.rect(1, 12, 10, 8, b); g.rect(21, 12, 10, 8, b)
  for (let x = 1; x < 11; x += 3) { g.rect(x, 12, 1, 8, shade(b, -0.35)); g.rect(x + 20, 12, 1, 8, shade(b, -0.35)) }
  g.rect(11, 15, 10, 2, '#9ca3af'); g.rect(12, 10, 8, 12, c); g.rect(13, 11, 2, 10, shade(c, 0.3))
  g.ellipse(16, 6, 5, 2, a); g.line(16, 6, 16, 10, a); g.set(16, 3, '#ef4444')
}
const planet: Draw = (g, [a, b, c], r) => {
  for (let i = 0; i < 10; i++) g.set(Math.floor(r() * 32), Math.floor(r() * 32), c)
  g.circle(16, 16, 9, a); g.ellipse(13, 13, 4, 3, shade(a, 0.3)); g.ellipse(19, 20, 3, 1, shade(a, -0.2))
  g.ring(16, 17, 14, 4, b); g.ring(16, 17, 13, 3.5, shade(b, 0.3))
  for (let x = 6; x < 26; x++) for (let y = 7; y < 16; y++) if (g.get(x, y) === b && Math.abs(x - 16) < 9) g.set(x, y, a)
}
const ship: Draw = (g, [a, b, c]) => {
  g.tri(2, 16, 22, 10, 22, 22, a); g.rect(22, 10, 7, 12, shade(a, -0.15)); g.rect(10, 14, 6, 3, b)
  g.tri(14, 10, 22, 4, 22, 10, c); g.tri(14, 22, 22, 28, 22, 22, c)
  g.rect(29, 12, 2, 3, '#38bdf8'); g.rect(29, 17, 2, 3, '#38bdf8'); g.set(6, 16, WHITE)
}
const orrery: Draw = (g, [a, b, c]) => {
  g.rect(14, 22, 4, 6, b); g.rect(9, 28, 14, 2, b)
  g.ring(16, 14, 13, 5, shade(b, 0.3)); g.ring(16, 14, 8, 3, shade(b, 0.3))
  g.circle(16, 14, 3, a); g.circle(3, 14, 1.5, '#60a5fa'); g.circle(24, 12, 1.5, '#ef4444'); g.circle(22, 18, 2, '#f59e0b'); g.set(10, 11, c)
}
const stars: Draw = (g, [a, b, c], r) => {
  g.rect(2, 2, 28, 28, a)
  const pts = Array.from({ length: 6 }, () => [5 + r() * 22, 5 + r() * 22] as const)
  for (let i = 0; i < pts.length - 1; i++) g.line(pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1], shade(c, -0.3))
  for (const [x, y] of pts) { g.set(x, y, b); g.set(x + 1, y, b); g.set(x, y + 1, b) }
  for (let i = 0; i < 14; i++) g.set(3 + r() * 26, 3 + r() * 26, shade(b, 0.4))
}
const moon: Draw = (g, [a, b, c]) => {
  g.circle(16, 15, 11, a); g.circle(12, 11, 3, b); g.circle(20, 18, 2, b); g.circle(14, 20, 1.5, b); g.circle(21, 10, 1, b)
  g.rect(11, 27, 10, 3, c)
}

/* ------------------------------------------------------------ 扭蛋館 */
const face = (g: Grid, cx: number, cy: number, blush: string) => {
  g.set(cx - 3, cy, INK); g.set(cx + 3, cy, INK); g.set(cx - 1, cy + 2, INK); g.set(cx, cy + 3, INK); g.set(cx + 1, cy + 2, INK)
  g.set(cx - 5, cy + 2, blush); g.set(cx + 5, cy + 2, blush)
}
const capsule: Draw = (g, [a, b, c]) => {
  g.ellipse(16, 16, 12, 12, shade(c, 0.4)); g.rect(4, 16, 25, 12, null); g.ellipse(16, 16, 12, 12, null)
  g.ellipse(16, 16, 12, 12, '#e6f4ff'); for (let y = 17; y < 30; y++) for (let x = 0; x < 32; x++) if (g.get(x, y)) g.set(x, y, b)
  g.ellipse(16, 14, 6, 5, a); g.rect(10, 13, 2, 2, a); g.circle(11, 9, 2, a); g.circle(21, 9, 2, a); face(g, 16, 13, b)
  g.rect(4, 16, 25, 1, shade(b, -0.3)); g.rect(9, 6, 3, 2, WHITE)
}
const plush: Draw = (g, [a, b, c], _r, seed) => {
  if (seed % 2) { g.ellipse(10, 6, 2.5, 6, a); g.ellipse(22, 6, 2.5, 6, a); g.ellipse(10, 6, 1, 4, b); g.ellipse(22, 6, 1, 4, b) }
  else { g.circle(8, 8, 3.5, a); g.circle(24, 8, 3.5, a); g.circle(8, 8, 1.8, b) ; g.circle(24, 8, 1.8, b) }
  g.ellipse(16, 22, 10, 8, a); g.circle(16, 14, 9, a); g.ellipse(16, 24, 6, 5, c); face(g, 16, 14, b)
  g.ellipse(7, 24, 3, 2, a); g.ellipse(25, 24, 3, 2, a)
  if (seed % 5 === 4) { g.tri(10, 4, 13, 0, 14, 5, '#ffd700'); g.tri(14, 5, 16, -1, 18, 5, '#ffd700'); g.tri(18, 5, 19, 0, 22, 4, '#ffd700') }
}
const food: Draw = (g, [a, b, c]) => {
  for (let x = 3; x < 29; x += 4) { g.rect(x, 4, 2, 6, b); g.rect(x + 2, 4, 2, 6, c) }
  g.rect(2, 10, 28, 2, shade(b, -0.3)); g.rect(5, 12, 2, 10, '#6b4f3a'); g.rect(25, 12, 2, 10, '#6b4f3a')
  g.rect(3, 21, 26, 8, '#8b5e3c'); g.rect(3, 21, 26, 2, '#a47148')
  g.ellipse(13, 19, 5, 2, a); g.ellipse(13, 18, 4, 1, shade(a, 0.3)); g.rect(19, 15, 6, 6, c); g.rect(20, 16, 4, 1, b)
}
const boba: Draw = (g, [a, b, c]) => {
  g.rect(19, 1, 2, 10, '#ef4444'); g.tri(7, 8, 25, 8, 22, 30, a); g.tri(7, 8, 10, 30, 22, 30, a)
  g.rect(6, 7, 20, 3, c)
  for (let i = 0; i < 9; i++) g.circle(11 + (i % 4) * 3, 25 + Math.floor(i / 4) * 2, 1.2, b)
  face(g, 16, 15, '#f9a8d4')
}
const cooker: Draw = (g, [a, b, c]) => {
  g.circle(12, 5, 2, '#e5e7eb'); g.circle(16, 3, 2, '#f3f4f6')
  g.ellipse(16, 12, 11, 4, b); g.rect(5, 12, 22, 14, a); g.ellipse(16, 26, 11, 3, a); g.rect(5, 12, 22, 2, shade(a, 0.25))
  g.rect(13, 17, 6, 4, b); g.set(14, 18, c); g.rect(14, 8, 4, 2, shade(b, -0.3)); g.rect(2, 15, 3, 3, shade(a, -0.2)); g.rect(27, 15, 3, 3, shade(a, -0.2))
}
const tv: Draw = (g, [a, b, c]) => {
  g.line(12, 7, 7, 1, '#9ca3af'); g.line(20, 7, 25, 1, '#9ca3af')
  g.rect(3, 7, 26, 19, a); g.rect(6, 10, 15, 13, b); g.rect(7, 11, 4, 2, shade(b, 0.4))
  g.circle(25, 13, 1.5, c); g.circle(25, 18, 1.5, c); g.rect(6, 26, 3, 3, a); g.rect(23, 26, 3, 3, a)
}

/* ------------------------------------------------------------ 一番賞小賞品 */
const charm: Draw = (g, [a, b, c]) => {
  g.ring(10, 6, 4, 4, '#cbd5e1'); g.line(13, 9, 16, 12, '#cbd5e1')
  g.rect(9, 12, 15, 17, shade(c, 0.6)); g.circle(16, 20, 6, a); g.set(14, 19, INK); g.set(18, 19, INK); g.rect(15, 22, 3, 1, b)
}
const badge: Draw = (g, [a, b, c]) => {
  g.circle(16, 16, 12, b); g.circle(16, 16, 10, c)
  g.tri(16, 8, 11, 22, 21, 22, a); g.tri(9, 13, 23, 13, 16, 21, a)
}
const sticker: Draw = (g, [a, b, c], r) => {
  g.rect(4, 4, 24, 24, c); g.tri(20, 28, 28, 28, 28, 20, null); g.tri(20, 28, 28, 20, 21, 21, shade(c, -0.15))
  g.circle(14, 14, 6, a); g.rect(20, 7, 4, 4, b); if (r() < 0.5) g.rect(8, 22, 8, 2, b)
}
const stand: Draw = (g, [a, b, c]) => {
  g.rect(6, 2, 20, 24, shade(c, 0.5)); g.rect(10, 6, 12, 18, a); g.rect(12, 8, 8, 4, b); g.rect(7, 26, 18, 4, '#cbd5e1')
}
const tag: Draw = (g, [a, b, c]) => {
  for (let i = 0; i < 8; i++) g.set(6 + i, 2 + i, '#9ca3af')
  g.rect(9, 10, 16, 20, a); g.rect(11, 12, 12, 16, shade(a, 0.25)); g.rect(13, 16, 8, 1, b); g.rect(13, 19, 6, 1, b); g.rect(13, 22, 8, 1, c)
}
const card: Draw = (g, [a, b, c]) => {
  g.rect(6, 2, 20, 28, a); g.rect(8, 4, 16, 18, shade(a, 0.2)); g.rect(14, 6, 4, 4, c); g.rect(12, 10, 8, 7, c); g.rect(13, 17, 2, 4, c); g.rect(17, 17, 2, 4, c)
  g.rect(8, 24, 16, 1, b); g.rect(8, 27, 10, 1, b)
}
const coaster: Draw = (g, [a, b, c]) => { g.circle(16, 16, 13, c); g.circle(16, 16, 11, shade(c, 0.6)); g.circle(16, 16, 6, a); g.ring(16, 16, 9, 3, b) }
const towel: Draw = (g, [a, b, c]) => {
  g.rect(4, 8, 24, 18, a); for (let x = 4; x < 28; x += 4) g.rect(x, 8, 2, 18, shade(a, 0.15))
  g.rect(4, 12, 24, 2, b); g.rect(4, 20, 24, 2, c); g.rect(4, 26, 24, 2, shade(a, -0.25))
}
const plate: Draw = (g, [a, b, c]) => {
  g.ellipse(16, 22, 14, 6, c); g.ellipse(16, 21, 11, 4, shade(c, -0.08))
  g.rect(11, 12, 10, 8, a); g.ellipse(16, 12, 5, 2, shade(a, 0.3)); g.ellipse(16, 11, 4, 1.5, b); g.circle(16, 8, 1.5, '#ef4444')
}

const KINDS: Record<string, Draw> = {
  kaiju, rudo, beetle, ruin, lamp, mech, bust, tank, drone, cannon, rack, rocket, astro, satellite, planet, ship, orrery, stars, moon,
  capsule, plush, food, boba, cooker, tv, charm, badge, sticker, stand, tag, card, coaster, towel, plate,
}
export const ART_KINDS = Object.keys(KINDS)
const DEFAULT_PAL: Pal = ['#e76f51', '#2a9d8f', '#f4a261']

const cache = new Map<string, string>()

/** 像素圖網址（32×32，放大 scale 倍）；同參數只畫一次 */
export function artUrl(art: Art, scale = 8) {
  const key = `${art.kind}|${art.seed}|${(art.palette ?? []).join(',')}|${scale}`
  const hit = cache.get(key)
  if (hit) return hit
  const g = new Grid(32)
  const pal = [0, 1, 2].map((i) => art.palette?.[i] ?? DEFAULT_PAL[i]) as Pal
  ;(KINDS[art.kind] ?? capsule)(g, pal, rng(art.seed + 7), art.seed)
  g.outline(INK)
  const url = g.toCanvas(scale).toDataURL('image/png')
  cache.set(key, url)
  return url
}
