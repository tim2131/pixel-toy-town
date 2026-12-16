// 各館開場長度與主色（開場前的底色、PWA 主題色都用這裡）
// 首次進館播完整版；同一次瀏覽再進來只播後半段（見 SceneCanvas）。都可以按任意鍵略過
import type { Hall } from '@ptt/shared'

export const INTRO_MS: Record<Hall, number> = { kaiju: 4200, mecha: 2400, space: 2500, gacha: 2300 }
export const HALL_BG: Record<Hall, string> = { kaiju: '#1f1a15', mecha: '#0f141c', space: '#07051a', gacha: '#ffe3f1' }
