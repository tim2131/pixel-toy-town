// 一番賞抽籤頁：即時配率表（每 10 秒更新、有變動會閃）、店內實體配率海報（劃掉已抽出、完售章、可列印／存圖）、
// 選抽數 → 確認金額 → 各館專屬開獎動畫 → 結果；最近開獎紀錄
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Link, useNavigate, useParams } from 'react-router'
import { DRAW_COUNTS, HALL_INFO, KUJI_STATUS, tierLabel, type DrawResult, type KujiBox } from '@ptt/shared'
import '../halls/fonts'
import { api, ApiError } from '../lib/api'
import { useFetch, useTitle } from '../lib/hooks'
import { useSession } from '../lib/session'
import { useToast } from '../lib/toast'
import { ago, money } from '../lib/format'
import { sfx } from '../lib/sound'
import { reducedMotion } from '../lib/prefs'
import { artUrl } from '../pixel/art'
import { useHallTheme } from '../components/Layout'
import { Btn, Crumbs, ErrorBox, Gone, Loading, Modal, portalRoot, ProductArt } from '../components/ui'
import NotFound from './NotFound'

interface Recent { ticketNo: number; tier: string; prize: string; who: string; at: string }
interface KujiData { box: KujiBox; recent: Recent[] }
interface DrawResp { results: DrawResult[]; box: KujiBox; orderNo: string; amount: number }

const POLL_MS = 10_000
const pct = (n: number, d: number) => (d ? `${((n / d) * 100).toFixed(1)}%` : '—')

export default function Kuji() {
  const { id = '' } = useParams()
  const bid = Number(id)
  const r = useFetch(() => api.get<KujiData>(`/kuji/${bid}`), [bid])
  if (!Number.isInteger(bid) || bid <= 0) return <NotFound />
  if (r.notFound) return <Gone title="找不到這盒一番賞"><p>可能已經結束，或網址打錯了。</p><div className="empty-act"><Link className="btn" to="/kuji">看開抽中的一番賞</Link></div></Gone>
  if (r.error) return <div className="page"><ErrorBox message={r.error} onRetry={r.reload} /></div>
  if (!r.data) return <div className="page"><Loading /></div>
  return <KujiView key={bid} initial={r.data} />
}

function KujiView({ initial }: { initial: KujiData }) {
  const [data, setData] = useState(initial)
  const [flash, setFlash] = useState<Set<number>>(new Set())
  const [updatedAt, setUpdatedAt] = useState(Date.now())
  const [tab, setTab] = useState<'table' | 'poster'>('table')
  const box = data.box
  const info = HALL_INFO[box.hall]
  useTitle(box.name)
  useHallTheme(box.hall)

  /** 套用新資料：有變動的賞別閃一下 */
  const apply = useCallback((next: KujiData) => {
    setData((prev) => {
      const changed = new Set(next.box.prizes.filter((p) => prev.box.prizes.find((x) => x.id === p.id)?.qtyLeft !== p.qtyLeft).map((p) => p.id))
      if (changed.size) { setFlash(changed); window.setTimeout(() => setFlash(new Set()), 1600) }
      return next
    })
    setUpdatedAt(Date.now())
  }, [])

  // 每 10 秒更新配率表；分頁在背景時暫停
  useEffect(() => {
    let t = 0
    const tick = async () => {
      if (!document.hidden) { try { apply(await api.get<KujiData>(`/kuji/${box.id}`)) } catch { /* 下一輪再試 */ } }
      t = window.setTimeout(tick, POLL_MS)
    }
    t = window.setTimeout(tick, POLL_MS)
    return () => window.clearTimeout(t)
  }, [box.id, apply])

  return (
    <div className={`page kuji-page hall-${box.hall}`}>
      <Crumbs items={[{ label: '地圖', to: '/' }, { label: '一番賞', to: '/kuji' }, { label: info.name, to: `/hall/${box.hall}#kuji` }, { label: box.name }]} />
      <header className="kj-head">
        <div className="kj-title">
          <span className={`kc-status st-${box.status}`}>{KUJI_STATUS[box.status]}</span>
          <h1>{box.name}</h1>
          <p className="muted">{box.tagline}</p>
        </div>
        <div className="kj-meter-wrap">
          <div className="kc-meter big" role="meter" aria-valuemin={0} aria-valuemax={box.total} aria-valuenow={box.left} aria-label={`剩 ${box.left} 籤`}>
            <span style={{ width: `${(box.left / Math.max(1, box.total)) * 100}%` }} /><b>剩 {box.left} / {box.total} 籤</b>
          </div>
          <small className="kj-live" aria-live="polite"><i aria-hidden />即時更新・{new Date(updatedAt).toLocaleTimeString('zh-TW', { hour: '2-digit', minute: '2-digit', second: '2-digit' })}</small>
        </div>
      </header>

      <div className="kj-layout">
        <div className="kj-main">
          <div className="kj-tabs" role="tablist" aria-label="配率表顯示方式">
            <button type="button" role="tab" aria-selected={tab === 'table'} className={tab === 'table' ? 'on' : ''} onClick={() => setTab('table')}>即時配率表</button>
            <button type="button" role="tab" aria-selected={tab === 'poster'} className={tab === 'poster' ? 'on' : ''} onClick={() => setTab('poster')}>店內配率海報</button>
          </div>
          {tab === 'table' ? <OddsTable box={box} flash={flash} /> : <Poster box={box} />}
        </div>
        <aside className="kj-side">
          <DrawPanel box={box} onDone={(b) => apply({ ...data, box: b })} onRefresh={async () => apply(await api.get<KujiData>(`/kuji/${box.id}`))} />
          <section className="kj-recent px-box" aria-labelledby="kj-rec">
            <h2 id="kj-rec">最近開獎</h2>
            {data.recent.length ? (
              <ul>{data.recent.slice(0, 8).map((x) => <li key={`${x.ticketNo}-${x.at}`}><span className={`kc-tier t-${x.tier}`}>{x.tier === 'LAST' ? 'LAST' : x.tier}</span><span className="kr-who">{x.who} 抽到 {x.prize}</span><time>{ago(x.at)}</time></li>)}</ul>
            ) : <p className="muted">還沒有人抽，第一籤等你。</p>}
          </section>
        </aside>
      </div>
    </div>
  )
}

/* ------------------------------------------------------------ 即時配率表 */
function OddsTable({ box, flash }: { box: KujiBox; flash: Set<number> }) {
  return (
    <div className="odds-wrap">
      <table className="odds">
        <caption className="sr-only">{box.name} 各賞剩餘數量與目前機率</caption>
        <thead><tr><th scope="col">賞別</th><th scope="col">賞品</th><th scope="col" className="num">剩餘</th><th scope="col" className="num">目前機率</th></tr></thead>
        <tbody>
          {box.prizes.map((p) => {
            const last = p.tier === 'LAST'
            return (
              <tr key={p.id} className={`${p.qtyLeft === 0 ? 'out' : ''}${flash.has(p.id) ? ' flash' : ''}`}>
                <td><span className={`kc-tier t-${p.tier}`}>{last ? 'LAST' : p.tier}</span></td>
                <td><div className="odds-prize"><ProductArt art={p.art} alt="" size="sm" /><span><b>{p.name}</b><small>{p.spec}</small></span></div></td>
                <td className="num">{last ? (p.qtyLeft ? '最後一籤送' : '已送出') : <><b>{p.qtyLeft}</b> / {p.qtyTotal}</>}</td>
                <td className="num">{last ? '—' : pct(p.qtyLeft, box.left)}</td>
              </tr>
            )
          })}
        </tbody>
      </table>
      <p className="odds-note">機率＝該賞剩餘數量 ÷ 目前剩餘籤數，每抽一籤都會重新計算。Last One 賞不佔籤數，抽到最後一籤的人直接獲得。</p>
    </div>
  )
}

/* ------------------------------------------------------------ 店內配率海報（像店員手寫劃掉的那張） */
function Poster({ box }: { box: KujiBox }) {
  const soldout = box.left === 0
  const save = () => {
    const url = posterPng(box)
    const a = document.createElement('a'); a.href = url; a.download = `${box.name}-配率表.png`; a.click()
  }
  return (
    <div className="poster-wrap">
      <article className={`poster p-${box.hall}`} aria-label={`${box.name} 店內配率表`}>
        <header className="poster-head">
          <small>{HALL_INFO[box.hall].name}・一番賞</small>
          <h2>{box.name}</h2>
          <p>1 回 {money(box.price)}・全 {box.total} 籤</p>
        </header>
        <div className="poster-body">
          {box.prizes.map((p) => {
            const drawn = p.qtyTotal - p.qtyLeft
            return (
              <section key={p.id} className={`pp-row${p.qtyLeft === 0 ? ' gone' : ''}`}>
                <div className="pp-tier"><b>{p.tier === 'LAST' ? 'LAST ONE' : `${p.tier}賞`}</b><small>{p.tier === 'LAST' ? '最後一籤' : `${p.qtyTotal} 個`}</small></div>
                <img className="pp-art" src={artUrl(p.art, 4)} alt="" width={64} height={64} />
                <div className="pp-name"><b>{p.name}</b><small>{p.spec}</small>
                  <ol className="pp-slots" aria-label={`${p.qtyTotal} 個，已抽出 ${drawn} 個`}>
                    {Array.from({ length: p.qtyTotal }, (_, i) => <li key={i} className={i < drawn ? 'x' : ''} />)}
                  </ol>
                </div>
                {p.qtyLeft === 0 && <span className="pp-stamp" aria-hidden>完售</span>}
              </section>
            )
          })}
        </div>
        <footer className="poster-foot">剩餘 <b>{box.left}</b> 籤・抽完最後一籤送 Last One 賞</footer>
        {soldout && <span className="poster-stamp" aria-label="全部完售">完售御礼</span>}
      </article>
      <div className="poster-act">
        <Btn tone="ghost" size="sm" onClick={() => window.print()}>列印海報</Btn>
        <Btn tone="ghost" size="sm" onClick={save}>存成圖片</Btn>
      </div>
    </div>
  )
}

/** 把海報畫成 PNG（存圖用），版面與畫面上的海報一致 */
function posterPng(box: KujiBox) {
  const W = 900, rowH = 118, H = 220 + box.prizes.length * rowH + 90
  const c = document.createElement('canvas'); c.width = W; c.height = H
  const g = c.getContext('2d')!
  g.fillStyle = '#fbf3df'; g.fillRect(0, 0, W, H)
  g.strokeStyle = '#2a2018'; g.lineWidth = 6; g.strokeRect(18, 18, W - 36, H - 36)
  g.fillStyle = '#c8452c'; g.fillRect(18, 18, W - 36, 150)
  g.fillStyle = '#fff'; g.textAlign = 'center'
  g.font = '700 22px "Noto Sans TC", sans-serif'; g.fillText(`${HALL_INFO[box.hall].name}・一番賞`, W / 2, 62)
  g.font = '900 46px "Noto Serif TC", serif'; g.fillText(box.name, W / 2, 118)
  g.font = '700 20px "Noto Sans TC", sans-serif'; g.fillText(`1 回 ${money(box.price)}・全 ${box.total} 籤`, W / 2, 152)
  g.textAlign = 'left'
  box.prizes.forEach((p, i) => {
    const y = 190 + i * rowH, drawn = p.qtyTotal - p.qtyLeft
    g.strokeStyle = '#2a2018'; g.lineWidth = 2; g.beginPath(); g.moveTo(40, y + rowH - 6); g.lineTo(W - 40, y + rowH - 6); g.stroke()
    g.fillStyle = p.tier === 'A' ? '#c8452c' : p.tier === 'LAST' ? '#7c3aed' : '#2a2018'
    g.font = '900 34px "Noto Serif TC", serif'; g.fillText(p.tier === 'LAST' ? 'LAST' : `${p.tier}賞`, 44, y + 48)
    g.fillStyle = '#2a2018'; g.font = '700 22px "Noto Sans TC", sans-serif'; g.fillText(p.name, 190, y + 34)
    g.font = '16px "Noto Sans TC", sans-serif'; g.fillStyle = '#6a5940'; g.fillText(p.spec, 190, y + 58)
    const s = Math.min(22, Math.floor((W - 230) / Math.max(1, p.qtyTotal)) - 4)
    for (let k = 0; k < p.qtyTotal; k++) {
      const x = 190 + k * (s + 4), yy = y + 70
      g.strokeStyle = '#2a2018'; g.lineWidth = 2; g.strokeRect(x, yy, s, s)
      if (k < drawn) { g.strokeStyle = '#c8452c'; g.lineWidth = 3; g.beginPath(); g.moveTo(x + 3, yy + 3); g.lineTo(x + s - 3, yy + s - 3); g.moveTo(x + s - 3, yy + 3); g.lineTo(x + 3, yy + s - 3); g.stroke() }
    }
    if (p.qtyLeft === 0) {
      g.save(); g.translate(W - 120, y + 50); g.rotate(-0.25); g.strokeStyle = '#c8452c'; g.lineWidth = 4; g.strokeRect(-62, -26, 124, 52)
      g.fillStyle = '#c8452c'; g.font = '900 30px "Noto Serif TC", serif'; g.textAlign = 'center'; g.fillText('完售', 0, 11); g.restore(); g.textAlign = 'left'
    }
  })
  g.fillStyle = '#2a2018'; g.font = '700 20px "Noto Sans TC", sans-serif'; g.textAlign = 'center'
  g.fillText(`剩餘 ${box.left} 籤・抽完最後一籤送 Last One 賞`, W / 2, H - 46)
  return c.toDataURL('image/png')
}

/* ------------------------------------------------------------ 抽籤面板 */
function DrawPanel({ box, onDone, onRefresh }: { box: KujiBox; onDone: (b: KujiBox) => void; onRefresh: () => Promise<void> }) {
  const { me } = useSession()
  const toast = useToast()
  const nav = useNavigate()
  const counts = DRAW_COUNTS.filter((n) => n <= box.maxPerDraw)
  const [count, setCount] = useState<number>(1)
  const [confirm, setConfirm] = useState(false)
  const [busy, setBusy] = useState(false)
  const [show, setShow] = useState<DrawResp | null>(null)
  const open = box.status === 'open'
  useEffect(() => { if (count > box.left && box.left > 0) setCount(Math.max(...counts.filter((n) => n <= box.left), 1)) }, [box.left, count, counts])

  const go = async () => {
    setBusy(true)
    try {
      const r = await api.post<DrawResp>(`/kuji/${box.id}/draw`, { count, version: box.version })
      setConfirm(false); setShow(r); onDone(r.box)
    } catch (e) {
      setConfirm(false)
      toast({ text: e instanceof ApiError ? e.message : '抽籤失敗，請再試一次', tone: 'err' })
      void onRefresh()
    } finally { setBusy(false) }
  }

  return (
    <section className="kj-draw px-box" aria-labelledby="kj-draw">
      <h2 id="kj-draw">抽籤</h2>
      {!open ? <p className="muted">{box.status === 'soldout' ? '這套已經全部抽完了，謝謝大家！' : '目前沒有開放抽籤。'}</p> : (
        <>
          <div className="kd-counts" role="radiogroup" aria-label="抽數">
            {counts.map((n) => (
              <button key={n} type="button" role="radio" aria-checked={count === n} className={count === n ? 'on' : ''} disabled={n > box.left} onClick={() => { sfx('select'); setCount(n) }}>
                <b>{n}</b><small>抽</small>
              </button>
            ))}
          </div>
          <p className="kd-total"><span>合計</span><b>{money(count * box.price)}</b></p>
          {me
            ? <Btn tone="gold" size="lg" block onClick={() => setConfirm(true)} disabled={count > box.left}>抽 {count} 抽</Btn>
            : <Btn tone="gold" size="lg" block onClick={() => nav(`/login?next=/kuji/${box.id}`)}>登入後抽籤</Btn>}
          <p className="kd-hint">示範網站為模擬付款，不會產生費用。抽到的賞品會放進<Link to="/my/prizes">賞品櫃</Link>，可以合併出貨。</p>
        </>
      )}
      <Modal open={confirm} onClose={() => !busy && setConfirm(false)} title="確認抽籤">
        <dl className="kd-confirm">
          <div><dt>一番賞</dt><dd>{box.name}</dd></div>
          <div><dt>抽數</dt><dd>{count} 抽 × {money(box.price)}</dd></div>
          <div className="sum"><dt>付款金額</dt><dd>{money(count * box.price)}</dd></div>
        </dl>
        <p className="muted kd-note">按下確認後立即開獎，抽籤結果無法取消（示範網站為模擬付款）。</p>
        <div className="kd-confirm-act"><Btn tone="ghost" onClick={() => setConfirm(false)} disabled={busy}>再想想</Btn><Btn tone="gold" onClick={go} disabled={busy}>{busy ? '開獎中…' : '確認付款並開獎'}</Btn></div>
      </Modal>
      {show && <DrawShow hall={box.hall} resp={show} onClose={() => setShow(null)} onAgain={() => { setShow(null); setConfirm(true) }} canAgain={show.box.status === 'open'} />}
    </section>
  )
}

/* ------------------------------------------------------------ 開獎動畫：各館不同，可略過 */
const INTRO: Record<string, string> = { kaiju: '號外！號外！', mecha: 'SCANNING…', space: 'WARP IN', gacha: '轉轉轉～' }
function DrawShow({ hall, resp, onClose, onAgain, canAgain }: { hall: string; resp: DrawResp; onClose: () => void; onAgain: () => void; canAgain: boolean }) {
  const res = resp.results
  const [phase, setPhase] = useState<'intro' | 'reveal' | 'done'>(reducedMotion() ? 'done' : 'intro')
  const [shown, setShown] = useState(reducedMotion() ? res.length : 0)
  const best = useMemo(() => res.reduce((b, r) => ('LAST A B C D E F'.indexOf(r.prize.tier) < 'LAST A B C D E F'.indexOf(b.prize.tier) ? r : b), res[0]), [res])
  const big = best && ['A', 'B', 'LAST'].includes(best.prize.tier)
  const closeRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (phase === 'intro') { sfx(hall === 'kaiju' ? 'roar' : hall === 'mecha' ? 'laser' : hall === 'space' ? 'launch' : 'pop'); const t = window.setTimeout(() => setPhase('reveal'), 1300); return () => window.clearTimeout(t) }
    if (phase === 'reveal') {
      if (shown >= res.length) { const t = window.setTimeout(() => { setPhase('done'); sfx(big ? 'big' : 'win') }, 500); return () => window.clearTimeout(t) }
      const t = window.setTimeout(() => { setShown((n) => n + 1); sfx(['A', 'B', 'LAST'].includes(res[shown].prize.tier) ? 'coin' : 'select') }, res.length > 5 ? 260 : 480)
      return () => window.clearTimeout(t)
    }
    closeRef.current?.focus()
  }, [phase, shown, res, hall, big])

  const skip = () => { setShown(res.length); setPhase('done') }
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') { if (phase !== 'done') skip(); else onClose() } }
    window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k)
  }, [phase, onClose])

  return createPortal(
    <div className={`draw-show ds-${hall} ph-${phase}`} role="dialog" aria-modal="true" aria-label="開獎結果">
      <div className="ds-bg" aria-hidden />
      {phase === 'intro' && <div className="ds-intro" aria-hidden><span>{INTRO[hall]}</span></div>}
      {phase !== 'intro' && (
        <div className="ds-stage">
          {phase === 'done' && big && <p className="ds-big" role="status">{tierLabel(best.prize.tier)}！</p>}
          <ol className={`ds-cards n${Math.min(res.length, 11)}`}>
            {res.map((r, i) => (
              <li key={`${r.ticketNo}-${i}`} className={`ds-card t-${r.prize.tier}${i < shown ? ' open' : ''}`} style={{ ['--i' as string]: i }}>
                <div className="ds-flip">
                <div className="ds-face ds-back" aria-hidden>?</div>
                <div className="ds-face ds-front">
                  <span className={`kc-tier t-${r.prize.tier}`}>{r.prize.tier === 'LAST' ? 'LAST' : r.prize.tier}</span>
                  <img src={artUrl(r.prize.art, 4)} alt="" width={64} height={64} />
                  <b>{r.prize.name}</b><small>第 {r.ticketNo} 籤</small>
                </div>
                </div>
              </li>
            ))}
          </ol>
          {phase === 'done' && (
            <div className="ds-act">
              <p className="ds-sum">共 {res.length} 個賞品・訂單 {resp.orderNo}・{money(resp.amount)}</p>
              <div className="ds-btns">
                {canAgain && <Btn tone="gold" onClick={onAgain}>再抽一次</Btn>}
                <Link to="/my/prizes" className="btn btn-ghost">去賞品櫃</Link>
                <button ref={closeRef} type="button" className="btn btn-plain" onClick={onClose}>關閉</button>
              </div>
            </div>
          )}
        </div>
      )}
      {phase !== 'done' && <button type="button" className="intro-skip" onClick={skip}>略過 ▶▶</button>}
    </div>,
    portalRoot(),
  )
}

