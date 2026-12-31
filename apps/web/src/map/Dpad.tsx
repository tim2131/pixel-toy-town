// 觸控方向鍵：整塊是同一個控制面，按著滑到另一邊就轉向，不用抬起手指重按
import { useEffect, useRef, useState } from 'react'
import type { Dir } from '../pixel/sprites'

const KEYS: [Dir, string, string][] = [['up', '上', '▲'], ['left', '左', '◀'], ['right', '右', '▶'], ['down', '下', '▼']]
const DEAD = 12   // 正中間這個範圍不改方向（px）
const TURN = 1.25 // 靠近斜角時維持原本的方向，免得左右來回跳

export function Dpad({ onDir }: { onDir: (d: Dir | '') => void }) {
  const box = useRef<HTMLDivElement>(null)
  const finger = useRef<number | null>(null)
  const now = useRef<Dir | ''>('')
  const [on, setOn] = useState<Dir | ''>('')
  const send = useRef(onDir)
  send.current = onDir

  const set = (d: Dir | '') => { if (now.current === d) return; now.current = d; setOn(d); send.current(d) }
  const aim = (e: React.PointerEvent) => {
    const r = box.current!.getBoundingClientRect()
    const dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height / 2)
    if (Math.hypot(dx, dy) < DEAD) return
    const was = now.current
    const flat = Math.abs(dx) * (was === 'left' || was === 'right' ? TURN : 1) > Math.abs(dy) * (was === 'up' || was === 'down' ? TURN : 1)
    set(flat ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up'))
  }
  const off = (e: React.PointerEvent) => { if (e.pointerId === finger.current) { finger.current = null; set('') } }

  useEffect(() => {
    // iPhone 長按會選取附近的文字、連點會放大：只有取消 touchstart 才擋得住（React 的事件是 passive，要自己綁）
    const el = box.current!, stop = (e: TouchEvent) => { if (e.cancelable) e.preventDefault() }
    el.addEventListener('touchstart', stop, { passive: false })
    return () => { el.removeEventListener('touchstart', stop); if (now.current) send.current('') }   // 按著的時候方向鍵收起來：人要停下來
  }, [])

  return (
    <div className="dpad" ref={box} role="group" aria-label="方向鍵"
      onPointerDown={(e) => { if (finger.current !== null) return; finger.current = e.pointerId; try { box.current!.setPointerCapture(e.pointerId) } catch { /* 模擬的觸控沒有 pointerId */ } aim(e) }}
      onPointerMove={(e) => { if (e.pointerId === finger.current) aim(e) }} onPointerUp={off} onPointerCancel={off} onLostPointerCapture={off}>
      {KEYS.map(([d, label, mark]) => (
        // 手指由外層處理；onClick 是給螢幕閱讀器和鍵盤用的，按一次走一步
        <button key={d} type="button" className={`dpad-${d}${on === d ? ' on' : ''}`} aria-label={label}
          onClick={(e) => { if (e.detail === 0) { send.current(d); setTimeout(() => send.current(''), 140) } }}>{mark}</button>
      ))}
      <i aria-hidden />
    </div>
  )
}
