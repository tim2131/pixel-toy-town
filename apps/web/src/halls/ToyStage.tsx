// 商品頁的「試玩台」：每館兩個動作，點按鈕或點玩具就會動（吼叫、踩踏、出擊、發射、點燈、轉蛋…）
// 只用 CSS 動畫＋少量粒子，減少動態時改成靜態提示；不影響購買流程
import { useCallback, useRef, useState } from 'react'
import type { Art, Hall } from '@ptt/shared'
import { ProductArt } from '../components/ui'
import { sfx, type Sfx } from '../lib/sound'
import { reducedMotion } from '../lib/prefs'

interface Act { id: string; label: string; sfx: Sfx; text: string; parts: 'dust' | 'ring' | 'flame' | 'beam' | 'smoke' | 'stars' | 'spark' | 'heart' }
const ACTS: Record<Hall, Act[]> = {
  kaiju: [{ id: 'roar', label: '吼叫', sfx: 'roar', text: 'GRAAAH!!', parts: 'ring' }, { id: 'stomp', label: '踩踏', sfx: 'stomp', text: '轟！', parts: 'dust' }],
  mecha: [{ id: 'boost', label: '出擊', sfx: 'launch', text: 'LAUNCH', parts: 'flame' }, { id: 'fire', label: '發射', sfx: 'laser', text: 'FIRE!', parts: 'beam' }],
  space: [{ id: 'lift', label: '發射升空', sfx: 'launch', text: '3・2・1…', parts: 'smoke' }, { id: 'glow', label: '點燈', sfx: 'win', text: '✦', parts: 'stars' }],
  gacha: [{ id: 'spin', label: '轉一下', sfx: 'pop', text: '登登！', parts: 'spark' }, { id: 'shake', label: '搖一搖', sfx: 'select', text: '♡', parts: 'heart' }],
}

interface P { id: number; x: number; y: number; dx: number; dy: number; s: number; d: number }

export function ToyStage({ hall, art, image, name }: { hall: Hall; art: Art; image: string | null; name: string }) {
  const acts = ACTS[hall]
  const [act, setAct] = useState<Act | null>(null)
  const [run, setRun] = useState(0)
  const [parts, setParts] = useState<P[]>([])
  const [plays, setPlays] = useState(0)
  const timer = useRef(0)
  const still = reducedMotion()

  const play = useCallback((a: Act) => {
    sfx(a.sfx)
    setAct(a); setRun((n) => n + 1); setPlays((n) => n + 1)
    if (!still) {
      const n = a.parts === 'beam' ? 1 : a.parts === 'ring' ? 3 : 14
      setParts(Array.from({ length: n }, (_, i) => ({
        id: Date.now() + i, x: 50 + (Math.random() - 0.5) * (a.parts === 'dust' ? 60 : 30), y: a.parts === 'dust' || a.parts === 'smoke' || a.parts === 'flame' ? 82 : 45,
        dx: (Math.random() - 0.5) * 160, dy: -40 - Math.random() * 120, s: 0.6 + Math.random() * 0.9, d: i * (a.parts === 'ring' ? 160 : 25),
      })))
    }
    window.clearTimeout(timer.current)
    timer.current = window.setTimeout(() => { setAct(null); setParts([]) }, 1400)
  }, [still])

  return (
    <div className={`toy-stage stage-${hall}`}>
      <button type="button" className={`toy-hit${act ? ` do-${act.id}` : ''}`} key={run} onClick={() => play(acts[0])} aria-label={`讓 ${name} ${acts[0].label}`}>
        <ProductArt art={art} image={image} alt={name} size="lg" className="toy-art" />
        <span className="toy-shadow" aria-hidden />
      </button>
      {act && <span className={`toy-say say-${act.id}`} key={`s${run}`} aria-hidden>{act.text}</span>}
      <span className="toy-parts" aria-hidden key={`p${run}`}>
        {act && parts.map((p) => (
          <i key={p.id} className={`pt pt-${act.parts}`} style={{ left: `${p.x}%`, top: `${p.y}%`, ['--dx' as string]: `${p.dx}px`, ['--dy' as string]: `${p.dy}px`, ['--s' as string]: p.s, animationDelay: `${p.d}ms` }} />
        ))}
      </span>
      <div className="toy-ctrl" role="group" aria-label="試玩">
        <span className="toy-tip">{plays ? `已經玩了 ${plays} 次` : '點玩具或按鈕試玩看看'}</span>
        {acts.map((a) => <button key={a.id} type="button" className="btn btn-ghost btn-sm" onClick={() => play(a)}>{a.label}</button>)}
      </div>
    </div>
  )
}
