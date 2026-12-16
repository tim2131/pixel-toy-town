// 主題館代表圖示（像素圖）
import type { Hall } from '@ptt/shared'
import { artUrl } from '../pixel/art'

export const HALL_ART = {
  kaiju: { kind: 'kaiju', seed: 10, palette: ['#2f6f73', '#e0784a', '#f2d6a2'] },
  mecha: { kind: 'mech', seed: 107, palette: ['#e9ecef', '#1d4ed8', '#ef4444'] },
  space: { kind: 'rocket', seed: 211, palette: ['#e5e7eb', '#ef4444', '#60a5fa'] },
  gacha: { kind: 'capsule', seed: 307, palette: ['#fbbf24', '#f472b6', '#fef3c7'] },
} as const

export function HallIcon({ hall, size = 64 }: { hall: Hall; size?: number }) {
  const a = HALL_ART[hall]
  return <img className="hall-icon" src={artUrl({ kind: a.kind, seed: a.seed, palette: [...a.palette] }, 4)} alt="" width={size} height={size} />
}
