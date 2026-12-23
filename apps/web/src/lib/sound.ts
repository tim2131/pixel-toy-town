// 8-bit 音效：用 Web Audio 即時合成方波（不載入音檔）；預設關閉，HUD 可開啟
import { prefs } from './prefs'

let ctx: AudioContext | null = null
const ac = () => (ctx ??= new (window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)())

function tone(freq: number, dur: number, type: OscillatorType = 'square', vol = 0.06, at = 0, slide = 0) {
  const a = ac(); const t = a.currentTime + at
  const o = a.createOscillator(); const g = a.createGain()
  o.type = type; o.frequency.setValueAtTime(freq, t)
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t + dur)
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur)
  o.connect(g).connect(a.destination); o.start(t); o.stop(t + dur + 0.02)
}

const SFX = {
  step: () => tone(180, 0.04, 'triangle', 0.03),
  select: () => tone(880, 0.06),
  confirm: () => { tone(660, 0.07); tone(990, 0.1, 'square', 0.06, 0.07) },
  cancel: () => tone(330, 0.1, 'square', 0.05, 0, -120),
  door: () => { tone(220, 0.12, 'square', 0.05); tone(440, 0.18, 'square', 0.05, 0.1) },
  coin: () => { tone(988, 0.07); tone(1319, 0.2, 'square', 0.06, 0.07) },
  stomp: () => tone(90, 0.3, 'sawtooth', 0.09, 0, -50),
  roar: () => tone(140, 0.6, 'sawtooth', 0.07, 0, -80),
  laser: () => tone(1400, 0.25, 'square', 0.05, 0, -1200),
  launch: () => tone(120, 0.9, 'sawtooth', 0.05, 0, 600),
  pop: () => tone(520, 0.08, 'square', 0.06, 0, 400),
  win: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.14, 'square', 0.06, i * 0.1)),
  big: () => [523, 659, 784, 1047, 784, 1047, 1319].forEach((f, i) => tone(f, 0.16, 'square', 0.07, i * 0.09)),
  carDoor: () => { tone(260, 0.05, 'square', 0.05); tone(120, 0.09, 'triangle', 0.08, 0.05) },
  yank: () => tone(420, 0.22, 'square', 0.05, 0, 500),
  engine: () => { tone(70, 0.18, 'sawtooth', 0.06); tone(90, 0.5, 'sawtooth', 0.06, 0.16, 90) },
  bump: () => { tone(110, 0.12, 'sawtooth', 0.08, 0, -60); tone(392, 0.16, 'square', 0.04, 0.12) },
  bell: () => { tone(1760, 0.08, 'triangle', 0.07); tone(1760, 0.14, 'triangle', 0.07, 0.12) },
  stamp: () => { tone(300, 0.05, 'square', 0.08); tone(150, 0.12, 'triangle', 0.08, 0.05) },
} as const
export type Sfx = keyof typeof SFX

export function sfx(name: Sfx) {
  if (!prefs.sound) return
  try { SFX[name]() } catch { /* 瀏覽器不支援或尚未互動 */ }
}
