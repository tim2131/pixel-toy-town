// 後台一番賞：總覽（進度、營收、參與人數）、開抽／結束、單一箱的配率與補籤、最近開獎紀錄；新增一番賞（賞別、數量、即時試算機率）
import { useState } from 'react'
import { Link, Route, Routes, useNavigate, useParams } from 'react-router'
import { HALL_INFO, HALLS, KUJI_STATUS, KUJI_TIERS, tierLabel, type Hall, type KujiBox, type KujiTier } from '@ptt/shared'
import { api, ApiError } from '../../lib/api'
import { useFetch } from '../../lib/hooks'
import { useToast } from '../../lib/toast'
import { ago, money, n } from '../../lib/format'
import { ART_KINDS } from '../../pixel/art'
import { Btn, Crumbs, ErrorBox, Field, Loading, Modal, ProductArt } from '../../components/ui'
import { AHead, errMap, useConfirm } from './kit'

type Box = KujiBox & { drawn: number; people: number; revenue: number }

export default function KujiAdmin() {
  return (
    <Routes>
      <Route index element={<KujiList />} />
      <Route path="new" element={<KujiNew />} />
      <Route path=":id" element={<KujiDetail />} />
    </Routes>
  )
}

function useStatus(reload: () => void) {
  const toast = useToast()
  const cf = useConfirm()
  const set = (b: KujiBox, status: 'open' | 'closed') => cf.ask(status === 'open' ? `開抽「${b.name}」` : `結束「${b.name}」`,
    <p>{status === 'open' ? '開抽後前台就能購買抽籤，配率表即時更新。' : `結束後前台不能再抽，剩下的 ${b.left} 籤會保留，之後可以再開抽。`}</p>,
    async () => {
      try { await api.patch(`/admin/kuji/${b.id}/status`, { status }); toast({ text: status === 'open' ? '已開抽' : '已結束', tone: 'ok' }); reload() }
      catch (e) { toast({ text: e instanceof ApiError ? e.message : '更新失敗', tone: 'err' }) }
    }, status === 'open' ? '開抽' : '結束', status === 'open' ? 'gold' : 'danger')
  return { set, node: cf.node }
}

function KujiList() {
  const r = useFetch(() => api.get<{ data: Box[] }>('/admin/kuji').then((x) => x.data), [])
  const st = useStatus(r.reload)
  const sum = (r.data ?? []).reduce((a, b) => ({ rev: a.rev + b.revenue, drawn: a.drawn + b.drawn, open: a.open + (b.status === 'open' ? 1 : 0) }), { rev: 0, drawn: 0, open: 0 })
  return (
    <>
      <AHead title="一番賞" sub="每一箱的剩餘籤數、配率與營收；抽完會自動變成「已抽完」"><Link className="btn btn-primary" to="/admin/kuji/new">＋ 新增一番賞</Link></AHead>
      {r.error && <ErrorBox message={r.error} onRetry={r.reload} />}
      {!r.data ? <Loading /> : (
        <>
          <div className="a-kpis three">
            <div><small>開抽中</small><b>{sum.open}</b><span>箱</span></div>
            <div><small>累計抽出</small><b>{n(sum.drawn)}</b><span>籤</span></div>
            <div><small>一番賞營收</small><b>{money(sum.rev)}</b></div>
          </div>
          <div className="a-kuji-grid">
            {r.data.map((b) => {
              const pct = b.total ? Math.round(((b.total - b.left) / b.total) * 100) : 0
              const top = b.prizes.filter((p) => p.tier === 'A' || p.tier === 'B')
              return (
                <article key={b.id} className={`a-kuji hall-${b.hall} s-${b.status}`}>
                  <header><span className={`a-kstat s-${b.status}`}>{KUJI_STATUS[b.status]}</span><small>{HALL_INFO[b.hall].name}・每抽 {money(b.price)}</small></header>
                  <h3><Link to={`/admin/kuji/${b.id}`}>{b.name}</Link></h3>
                  <div className="a-bar" role="img" aria-label={`已抽 ${pct}%`}><i style={{ width: `${pct}%` }} /></div>
                  <p className="a-kuji-n"><b>{b.left}</b> / {b.total} 籤剩餘<small>{pct}% 已抽</small></p>
                  <p className="a-kuji-top">{top.map((p) => <span key={p.id} className={p.qtyLeft ? '' : 'gone'}>{tierLabel(p.tier)} {p.qtyLeft}/{p.qtyTotal}</span>)}</p>
                  <dl><div><dt>營收</dt><dd>{money(b.revenue)}</dd></div><div><dt>參與</dt><dd>{b.people} 人</dd></div></dl>
                  <footer>
                    <Link className="btn btn-ghost btn-sm" to={`/admin/kuji/${b.id}`}>配率與補籤</Link>
                    {b.status === 'open' ? <Btn tone="plain" size="sm" onClick={() => st.set(b, 'closed')}>結束</Btn>
                      : b.left > 0 ? <Btn tone="gold" size="sm" onClick={() => st.set(b, 'open')}>開抽</Btn> : null}
                  </footer>
                </article>
              )
            })}
          </div>
        </>
      )}
      {st.node}
    </>
  )
}

function KujiDetail() {
  const { id } = useParams()
  const r = useFetch(() => api.get<{ box: KujiBox; draws: { ticketNo: number; tier: string; prize: string; who: string; at: string }[] }>(`/admin/kuji/${id}`), [id])
  const st = useStatus(r.reload)
  const [re, setRe] = useState<KujiBox['prizes'][number] | null>(null)
  const b = r.data?.box
  const normal = b ? b.prizes.filter((p) => p.tier !== 'LAST') : []
  return (
    <>
      <Crumbs items={[{ label: '一番賞', to: '/admin/kuji' }, { label: b?.name ?? '…' }]} />
      {r.error && <ErrorBox message={r.error} onRetry={r.reload} />}
      {!b ? <Loading /> : (
        <>
          <AHead title={b.name} sub={`${HALL_INFO[b.hall].name}・每抽 ${money(b.price)}・${KUJI_STATUS[b.status]}`}>
            <Link className="btn btn-plain" to={`/kuji/${b.id}`} target="_blank">前台 ↗</Link>
            {b.status === 'open' ? <Btn tone="ghost" onClick={() => st.set(b, 'closed')}>結束</Btn> : b.left > 0 && <Btn tone="gold" onClick={() => st.set(b, 'open')}>開抽</Btn>}
          </AHead>
          <div className="a-two">
            <section className="a-card">
              <h2>配率表 <small>剩 {b.left} / {b.total} 籤</small></h2>
              <div className="a-table-wrap"><table className="a-table">
                <thead><tr><th>賞別</th><th>賞品</th><th className="num">剩餘</th><th className="num">目前機率</th><th /></tr></thead>
                <tbody>{b.prizes.map((p) => (
                  <tr key={p.id} className={p.qtyLeft ? '' : 'dim'}>
                    <td><b className={`tier t-${p.tier}`}>{tierLabel(p.tier)}</b></td>
                    <td><div className="a-prod"><ProductArt art={p.art} alt="" size="sm" /><span>{p.name}<small>{p.spec}</small></span></div></td>
                    <td className="num">{p.qtyLeft} / {p.qtyTotal}</td>
                    <td className="num">{p.tier === 'LAST' ? '最後一籤' : b.left ? `${((p.qtyLeft / b.left) * 100).toFixed(1)}%` : '—'}</td>
                    <td>{p.tier !== 'LAST' && <Btn tone="ghost" size="sm" onClick={() => setRe(p)}>補籤</Btn>}</td>
                  </tr>
                ))}</tbody>
              </table></div>
              <p className="muted small">機率＝該賞剩餘數 ÷ 全部剩餘籤數（{normal.length} 個一般賞）。Last One 賞給抽到最後一籤的人。</p>
            </section>
            <section className="a-card">
              <h2>最近開獎</h2>
              {r.data!.draws.length ? <ul className="a-draws">{r.data!.draws.map((d) => <li key={d.ticketNo}><b className={`tier t-${d.tier}`}>{tierLabel(d.tier)}</b><span>{d.prize}<small>第 {d.ticketNo} 籤・{d.who}</small></span><time>{ago(d.at)}</time></li>)}</ul> : <p className="a-empty">還沒有人抽。</p>}
            </section>
          </div>
        </>
      )}
      {re && b && <Restock box={b} prize={re} onClose={() => setRe(null)} onDone={() => { setRe(null); r.reload() }} />}
      {st.node}
    </>
  )
}

function Restock({ box, prize, onClose, onDone }: { box: KujiBox; prize: KujiBox['prizes'][number]; onClose: () => void; onDone: () => void }) {
  const [qty, setQty] = useState(5)
  const [err, setErr] = useState('')
  const toast = useToast()
  const after = ((prize.qtyLeft + qty) / (box.left + qty)) * 100
  const save = async () => {
    try { await api.post(`/admin/kuji/${box.id}/restock`, { prizeId: prize.id, qty }); toast({ text: `${tierLabel(prize.tier)} 補了 ${qty} 籤`, tone: 'ok' }); onDone() }
    catch (e) { setErr(e instanceof ApiError ? e.message : '補籤失敗') }
  }
  return (
    <Modal open onClose={onClose} title={`補籤：${tierLabel(prize.tier)} ${prize.name}`}>
      <div className="a-delta">{[1, 3, 5, 10, 20].map((v) => <button key={v} type="button" className={qty === v ? 'on' : ''} onClick={() => setQty(v)}>+{v}</button>)}<input className="input" type="number" min={1} max={200} value={qty} onChange={(e) => setQty(Math.max(1, Math.min(200, Math.trunc(Number(e.target.value) || 1))))} aria-label="補籤數量" /></div>
      <p className="muted">剩餘 {prize.qtyLeft} → {prize.qtyLeft + qty}；這個賞的機率 {box.left ? ((prize.qtyLeft / box.left) * 100).toFixed(1) : 0}% → {after.toFixed(1)}%。前台配率表會立刻更新。</p>
      {err && <p className="field-error" role="alert">{err}</p>}
      <div className="kd-confirm-act"><Btn tone="ghost" onClick={onClose}>取消</Btn><Btn tone="primary" onClick={save}>確定補籤</Btn></div>
    </Modal>
  )
}

interface PrizeForm { tier: KujiTier; name: string; spec: string; qty: number; art: { kind: string; seed: number } }
const PRESET: PrizeForm[] = [
  { tier: 'A', name: '', spec: '約 30 cm', qty: 1, art: { kind: 'kaiju', seed: 11 } },
  { tier: 'B', name: '', spec: '約 18 cm', qty: 2, art: { kind: 'robot', seed: 22 } },
  { tier: 'C', name: '', spec: '壓克力立牌', qty: 6, art: { kind: 'egg', seed: 33 } },
  { tier: 'D', name: '', spec: '徽章（隨機）', qty: 20, art: { kind: 'egg', seed: 44 } },
  { tier: 'LAST', name: '', spec: '特別色', qty: 1, art: { kind: 'kaiju', seed: 55 } },
]

function KujiNew() {
  const nav = useNavigate()
  const toast = useToast()
  const [hall, setHall] = useState<Hall>('kaiju')
  const [name, setName] = useState('')
  const [tagline, setTagline] = useState('')
  const [price, setPrice] = useState(350)
  const [prizes, setPrizes] = useState<PrizeForm[]>(() => PRESET.map((p) => ({ ...p, art: { ...p.art, kind: ART_KINDS.includes(p.art.kind) ? p.art.kind : ART_KINDS[0] } })))
  const [err, setErr] = useState<Record<string, string>>({})
  const [busy, setBusy] = useState(false)
  const total = prizes.filter((p) => p.tier !== 'LAST').reduce((s, p) => s + (p.qty || 0), 0)
  const upd = (i: number, patch: Partial<PrizeForm>) => setPrizes((a) => a.map((p, k) => (k === i ? { ...p, ...patch } : p)))
  const used = new Set(prizes.map((p) => p.tier))
  const save = async (status: 'draft' | 'open') => {
    setBusy(true); setErr({})
    try {
      const r = await api.post<{ id: number }>('/admin/kuji', { hall, name, tagline, price, status, prizes })
      toast({ text: status === 'open' ? '已開抽！' : '已存成準備中', tone: 'ok' }); nav(`/admin/kuji/${r.id}`)
    } catch (e) { if (e instanceof ApiError) { setErr(e.fields ?? {}); toast({ text: e.message, tone: 'err' }) } } finally { setBusy(false) }
  }
  return (
    <>
      <Crumbs items={[{ label: '一番賞', to: '/admin/kuji' }, { label: '新增' }]} />
      <AHead title="新增一番賞" sub="設定賞別與數量，右邊會即時算出每個賞的機率與整箱營收" />
      <div className="a-two wide-left">
        <section className="a-card a-form">
          <div className="pf-row three">
            <Field label="主題館"><select className="input" value={hall} onChange={(e) => setHall(e.target.value as Hall)}>{HALLS.map((h) => <option key={h} value={h}>{HALL_INFO[h].name}</option>)}</select></Field>
            <Field label="名稱" required error={err.name}><input className="input" value={name} maxLength={40} onChange={(e) => setName(e.target.value)} placeholder="例如：廢墟巨獸 第二彈" /></Field>
            <Field label="每抽價格" required error={err.price}><input className="input" type="number" min={50} max={5000} value={price} onChange={(e) => setPrice(Math.trunc(Number(e.target.value) || 0))} /></Field>
          </div>
          <Field label="一句話介紹" error={err.tagline}><input className="input" value={tagline} maxLength={60} onChange={(e) => setTagline(e.target.value)} placeholder="A 賞是 30 cm 夜光巨獸！" /></Field>
          <h3 className="a-form-h">賞別 <small>Last One 賞固定 1 個，給抽到最後一籤的人</small></h3>
          {err.prizes && <p className="field-error" role="alert">{err.prizes}</p>}
          <div className="a-prizes">
            {prizes.map((p, i) => (
              <div key={i} className="a-prize-row">
                <select className="input" value={p.tier} aria-label="賞別" onChange={(e) => upd(i, { tier: e.target.value as KujiTier, qty: e.target.value === 'LAST' ? 1 : p.qty })}>{KUJI_TIERS.map((t) => <option key={t} value={t} disabled={t !== p.tier && used.has(t)}>{tierLabel(t)}</option>)}</select>
                <input className="input" value={p.name} maxLength={40} placeholder="賞品名稱" aria-label="賞品名稱" onChange={(e) => upd(i, { name: e.target.value })} />
                <input className="input" value={p.spec} maxLength={40} placeholder="規格" aria-label="規格" onChange={(e) => upd(i, { spec: e.target.value })} />
                <input className="input" type="number" min={1} max={500} value={p.qty} disabled={p.tier === 'LAST'} aria-label="數量" onChange={(e) => upd(i, { qty: Math.trunc(Number(e.target.value) || 0) })} />
                <select className="input" value={p.art.kind} aria-label="圖案造型" onChange={(e) => upd(i, { art: { ...p.art, kind: e.target.value } })}>{ART_KINDS.map((k) => <option key={k}>{k}</option>)}</select>
                <button type="button" className="a-art-btn" onClick={() => upd(i, { art: { ...p.art, seed: Math.floor(Math.random() * 99999) } })} aria-label="換個圖案"><ProductArt art={p.art} alt="" size="sm" /></button>
                <button type="button" className="a-x" onClick={() => setPrizes((a) => a.filter((_, k) => k !== i))} disabled={prizes.length <= 2} aria-label="刪除這個賞">✕</button>
                {(err[`prizes.${i}.name`] || err[`prizes.${i}.qty`]) && <p className="field-error">{err[`prizes.${i}.name`] || err[`prizes.${i}.qty`]}</p>}
              </div>
            ))}
            {prizes.length < 8 && used.size < KUJI_TIERS.length && <Btn tone="ghost" size="sm" onClick={() => { const t = KUJI_TIERS.find((x) => !used.has(x))!; setPrizes((a) => [...a, { tier: t, name: '', spec: '', qty: t === 'LAST' ? 1 : 10, art: { kind: ART_KINDS[0], seed: Math.floor(Math.random() * 99999) } }]) }}>＋ 加一個賞</Btn>}
          </div>
          <div className="a-form-act"><Btn tone="ghost" disabled={busy} onClick={() => save('draft')}>存成準備中</Btn><Btn tone="gold" disabled={busy} onClick={() => save('open')}>{busy ? '處理中…' : '立刻開抽'}</Btn></div>
        </section>
        <aside className="a-card a-odds">
          <h2>即時試算</h2>
          <p className="a-odds-total"><b>{total}</b> 籤・整箱營收 <b>{money(total * price)}</b></p>
          <ul>{prizes.slice().sort((a, b) => KUJI_TIERS.indexOf(a.tier) - KUJI_TIERS.indexOf(b.tier)).map((p) => {
            const pct = p.tier === 'LAST' ? 0 : total ? (p.qty / total) * 100 : 0
            return <li key={p.tier}><b className={`tier t-${p.tier}`}>{tierLabel(p.tier)}</b><span className="a-bar"><i style={{ width: `${Math.min(100, pct * 2)}%` }} /></span><span className="num">{p.tier === 'LAST' ? '最後一籤' : `${p.qty} 個・${pct.toFixed(1)}%`}</span></li>
          })}</ul>
          <p className="muted small">A＋B 賞合計 {(prizes.filter((p) => p.tier === 'A' || p.tier === 'B').reduce((s, p) => s + p.qty, 0) / Math.max(1, total) * 100).toFixed(1)}%，一般建議 5% 以內。</p>
        </aside>
      </div>
    </>
  )
}
