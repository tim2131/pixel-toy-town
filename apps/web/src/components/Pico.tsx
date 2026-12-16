// 導覽精靈「皮可」：GBA 風格對話框問 1～3 題，選完帶著人偶傳送到篩選好的頁面
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import { HALL_INFO, HALLS, type Hall } from '@ptt/shared'
import { useGo } from './Transition'
import { picoUrl } from '../pixel/sprites'
import { sfx } from '../lib/sound'
import { reducedMotion } from '../lib/prefs'

export const HALL_COLOR: Record<Hall, string> = { kaiju: '#2b2520', mecha: '#1c1f24', space: '#05060f', gacha: '#ffd6e8' }

interface Choice { label: string; value: string; note?: string }
interface Step { key: string; say: string; choices: Choice[] }

const WHERE: Step = {
  key: 'where', say: '嗨！我是導覽精靈皮可。今天想去哪裡逛逛呢？',
  choices: [
    ...HALLS.map((h) => ({ label: HALL_INFO[h].name, value: h, note: HALL_INFO[h].place })),
    { label: '抽一番賞', value: 'kuji', note: '四館都有' },
    { label: '全部商品', value: 'all', note: '用條件篩選' },
  ],
}
const WHAT: Step = {
  key: 'what', say: '好喔！想先看哪一種？',
  choices: [
    { label: '全部都看看', value: '' }, { label: '特價中', value: 'sale', note: '划算！' }, { label: '店長主打', value: 'featured' },
    { label: '新品', value: 'new' }, { label: '只看有現貨', value: 'instock' },
  ],
}
const BUDGET: Step = {
  key: 'budget', say: '最後一題！預算大概多少？',
  choices: [{ label: '不限', value: '' }, { label: '500 元以下', value: '500' }, { label: '1,000 元以下', value: '1000' }, { label: '2,000 元以下', value: '2000' }],
}
const KUJI_HALL: Step = {
  key: 'kujiHall', say: '一番賞每一館都不一樣，想抽哪一館的？',
  choices: HALLS.map((h) => ({ label: `${HALL_INFO[h].name}一番賞`, value: h })),
}

interface Ctx { open: () => void }
const C = createContext<Ctx>({ open: () => {} })

export function PicoProvider({ children }: { children: ReactNode }) {
  const [on, setOn] = useState(false)
  const open = useCallback(() => { sfx('confirm'); setOn(true) }, [])
  return <C.Provider value={{ open }}>{children}{on && <PicoDialog onClose={() => setOn(false)} />}</C.Provider>
}
export const usePico = () => useContext(C)

/** 打字機效果；按一下可以直接顯示全文 */
function useTyping(text: string) {
  const [n, setN] = useState(0)
  useEffect(() => {
    if (reducedMotion()) { setN(text.length); return }
    setN(0)
    const t = setInterval(() => setN((x) => { if (x >= text.length) { clearInterval(t); return x } return x + 1 }), 28)
    return () => clearInterval(t)
  }, [text])
  return { shown: text.slice(0, n), done: n >= text.length, skip: () => setN(text.length) }
}

function PicoDialog({ onClose }: { onClose: () => void }) {
  const go = useGo()
  const [steps, setSteps] = useState<Step[]>([WHERE])
  const [ans, setAns] = useState<Record<string, string>>({})
  const [cursor, setCursor] = useState(0)
  const [final, setFinal] = useState<{ say: string; url: string; label: string; sub: string; color: string } | null>(null)
  const step = steps[steps.length - 1]
  const say = final?.say ?? step.say
  const { shown, done, skip } = useTyping(say)
  const list = useRef<HTMLUListElement>(null)

  const finish = useCallback((a: Record<string, string>) => {
    const p = new URLSearchParams()
    if (a.what === 'sale') p.set('sale', '1')
    if (a.what === 'featured') p.set('featured', '1')
    if (a.what === 'new') p.set('badge', 'new')
    if (a.what === 'instock') p.set('instock', '1')
    if (a.budget) p.set('max', a.budget)
    const qs = p.toString() ? `?${p}` : ''
    const parts = [WHAT.choices.find((c) => c.value === a.what && c.value)?.label, BUDGET.choices.find((c) => c.value === a.budget && c.value)?.label].filter(Boolean).join('・')
    if (a.where === 'kuji') {
      const h = a.kujiHall as Hall
      setFinal({ say: `${HALL_INFO[h].name}的一番賞嗎？抓緊我，出發囉！`, url: `/hall/${h}#kuji`, label: `${HALL_INFO[h].name}・一番賞`, sub: HALL_INFO[h].place, color: HALL_COLOR[h] })
    } else if (a.where === 'all') {
      setFinal({ say: `幫你把${parts || '全部商品'}整理好了，出發囉！`, url: `/shop${qs}`, label: '全部商品', sub: parts, color: '#1a1033' })
    } else {
      const h = a.where as Hall
      setFinal({ say: `${HALL_INFO[h].name}${parts ? `的「${parts}」` : ''}，交給我！抓緊囉～`, url: `/hall/${h}${qs}`, label: `${HALL_INFO[h].name}・${HALL_INFO[h].place}`, sub: parts, color: HALL_COLOR[h] })
    }
  }, [])

  const choose = useCallback((c: Choice) => {
    sfx('confirm')
    const a = { ...ans, [step.key]: c.value }
    setAns(a); setCursor(0)
    const next = step.key === 'where' ? (c.value === 'kuji' ? KUJI_HALL : WHAT) : step.key === 'what' ? BUDGET : null
    if (next) setSteps((s) => [...s, next]); else finish(a)
  }, [ans, step, finish])

  const back = useCallback(() => {
    sfx('cancel')
    if (final) { setFinal(null); return }
    if (steps.length > 1) { setSteps((s) => s.slice(0, -1)); setCursor(0) } else onClose()
  }, [final, steps.length, onClose])

  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { e.preventDefault(); onClose(); return }
      if (!done) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); skip() } return }
      if (final) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onClose(); go(final.url, { label: final.label, sub: final.sub, color: final.color, withPico: true }) } return }
      const n = step.choices.length
      if (['ArrowDown', 'ArrowRight', 's', 'd'].includes(e.key)) { e.preventDefault(); sfx('select'); setCursor((c) => (c + 1) % n) }
      if (['ArrowUp', 'ArrowLeft', 'w', 'a'].includes(e.key)) { e.preventDefault(); sfx('select'); setCursor((c) => (c - 1 + n) % n) }
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); choose(step.choices[cursor]) }
      if (e.key === 'Backspace') { e.preventDefault(); back() }
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }, [done, skip, final, step, cursor, choose, back, onClose, go])

  useEffect(() => { list.current?.querySelector<HTMLButtonElement>(`[data-i="${cursor}"]`)?.focus({ preventScroll: true }) }, [cursor, step, done])

  return (
    <div className="pico-layer" role="dialog" aria-modal="true" aria-label="導覽精靈皮可">
      <div className="pico-back" onClick={onClose} />
      <div className="pico-wrap">
        <img className="pico-sprite" src={picoUrl(7, 0)} alt="" width={84} height={84} />
        <div className="gba-box" onClick={() => !done && skip()}>
          <p className="gba-text" aria-live="polite">{shown}{!done && <span className="gba-caret" aria-hidden>▌</span>}</p>
          {done && !final && (
            <ul className="gba-choices" ref={list} role="listbox" aria-label={step.say}>
              {step.choices.map((c, i) => (
                <li key={c.value + c.label}>
                  <button type="button" data-i={i} role="option" aria-selected={i === cursor} className={i === cursor ? 'on' : ''}
                    onMouseEnter={() => setCursor(i)} onFocus={() => setCursor(i)} onClick={() => choose(c)}>
                    <span className="gba-cursor" aria-hidden>{i === cursor ? '▶' : ''}</span>{c.label}{c.note && <small>{c.note}</small>}
                  </button>
                </li>
              ))}
            </ul>
          )}
          {done && final && (
            <div className="gba-go">
              <button type="button" className="btn btn-gold" autoFocus onClick={() => { onClose(); go(final.url, { label: final.label, sub: final.sub, color: final.color, withPico: true }) }}>▶ 出發！</button>
            </div>
          )}
          <div className="gba-foot">
            <button type="button" onClick={back}>{steps.length > 1 || final ? '◀ 上一步' : '取消'}</button>
            <span className="gba-step">{final ? '準備出發' : `${steps.length} / ${ans.where === 'kuji' || step.key === 'kujiHall' ? 2 : 3}`}</span>
            <button type="button" onClick={onClose} aria-label="關閉皮可">✕ 關閉</button>
          </div>
        </div>
      </div>
    </div>
  )
}
