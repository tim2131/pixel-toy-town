// 後台商品列表：分館／類型／狀態／特價／主打／低庫存篩選、搜尋、排序；快速上下架、設主打、調庫存
import { useState } from 'react'
import { Link } from 'react-router'
import { HALL_INFO, HALLS, typeName, type Paged, type ProductCard as Card } from '@ptt/shared'
import { api, ApiError } from '../../lib/api'
import { useFetch, useQueryState } from '../../lib/hooks'
import { useToast } from '../../lib/toast'
import { ymd } from '../../lib/format'
import { Btn, ErrorBox, Loading, Modal, Pager, Price, ProductArt } from '../../components/ui'
import { AHead, Tabs } from './kit'
import { useTypes } from '../../lib/types'

type Row = Card & { status: string; updatedAt: string }
interface Opt { id: number; label: string; stock: number }

export default function Products() {
  const { q, page, set } = useQueryState(['hall', 'type', 'status', 'flag', 'q', 'sort'] as const)
  const types = useTypes()
  const toast = useToast()
  const [kw, setKw] = useState(q.q)
  const r = useFetch(() => api.get<Paged<Row> & { counts: Record<string, number> }>('/admin/products', { ...q, page }), [JSON.stringify(q), page])
  const [stockOf, setStockOf] = useState<Row | null>(null)

  const flag = async (p: Row, body: Record<string, unknown>, ok: string) => {
    try { await api.patch(`/admin/products/${p.id}/flags`, body); toast({ text: ok, tone: 'ok' }); r.reload() }
    catch (e) { toast({ text: e instanceof ApiError ? e.message : '更新失敗', tone: 'err' }) }
  }
  const c = r.data?.counts ?? {}
  const tab = q.flag || q.status || ''
  return (
    <>
      <AHead title="商品" sub="上架、特價、主打與庫存都在這裡管理"><Link className="btn btn-primary" to="/admin/products/new">＋ 上架商品</Link></AHead>
      <Tabs value={tab} onChange={(v) => set(['sale', 'featured', 'low'].includes(v) ? { flag: v, status: '' } : { status: v, flag: '' })}
        items={[['', '全部', c.total], ['active', '上架中', c.active], ['hidden', '未上架', c.hidden], ['sale', '特價中', c.sale], ['featured', '主打', c.featured], ['low', '庫存偏低', c.low]]} />
      <div className="a-filters">
        <form role="search" onSubmit={(e) => { e.preventDefault(); set({ q: kw.trim() }) }}><input className="input" type="search" placeholder="名稱、編號、系列" value={kw} onChange={(e) => setKw(e.target.value)} aria-label="搜尋商品" /></form>
        <select className="input" value={q.hall} onChange={(e) => set({ hall: e.target.value })} aria-label="主題館"><option value="">全部主題館</option>{HALLS.map((h) => <option key={h} value={h}>{HALL_INFO[h].name}</option>)}</select>
        <select className="input" value={q.type} onChange={(e) => set({ type: e.target.value })} aria-label="商品類型"><option value="">全部類型</option>{types.map((t) => <option key={t.code} value={t.code}>{t.name}</option>)}</select>
        <select className="input" value={q.sort} onChange={(e) => set({ sort: e.target.value })} aria-label="排序"><option value="">依館別</option><option value="new">最新</option><option value="sold">銷量</option><option value="stock">庫存少到多</option><option value="price">價格高到低</option></select>
      </div>
      {r.error && <ErrorBox message={r.error} onRetry={r.reload} />}
      {!r.data ? <Loading /> : (
        <div className="a-table-wrap">
          <table className="a-table">
            <thead><tr><th>商品</th><th>類型</th><th className="num">價格</th><th className="num">庫存</th><th className="num">已售</th><th>狀態</th><th>動作</th></tr></thead>
            <tbody>
              {r.data.data.map((p) => (
                <tr key={p.id} className={p.status === 'hidden' ? 'dim' : ''}>
                  <td><div className="a-prod"><ProductArt art={p.art} image={p.image} alt="" size="sm" /><span><Link to={`/admin/products/${p.id}`}><b>{p.name}</b></Link><small>{p.sku}・{HALL_INFO[p.hall].name}・{p.series}{p.releaseAt && p.badge === 'preorder' ? `・${ymd(p.releaseAt)} 發售` : ''}</small></span></div></td>
                  <td><span className={`type-chip t-${p.type}`}>{typeName(types, p.type)}</span>{p.hasOptions && <small className="a-sub">有選項</small>}</td>
                  <td className="num"><Price p={p} size="sm" /></td>
                  <td className="num"><button type="button" className={`a-stock${p.badge === 'preorder' ? ' pre' : p.stock <= 0 ? ' out' : p.stock <= 5 ? ' low' : ''}`} onClick={() => setStockOf(p)} aria-label={`調整 ${p.name} 庫存`}>{p.badge === 'preorder' ? '預購' : p.stock}</button></td>
                  <td className="num">{p.sold}</td>
                  <td>
                    <label className="a-switch"><input type="checkbox" checked={p.status === 'active'} onChange={() => void flag(p, { status: p.status === 'active' ? 'hidden' : 'active' }, p.status === 'active' ? '已下架' : '已上架')} /><span>{p.status === 'active' ? '上架' : '下架'}</span></label>
                    <label className="a-switch"><input type="checkbox" checked={p.featured} onChange={() => void flag(p, { featured: !p.featured }, p.featured ? '已取消主打' : '已設為主打')} /><span>主打</span></label>
                  </td>
                  <td className="a-acts"><Link className="btn btn-ghost btn-sm" to={`/admin/products/${p.id}`}>編輯</Link>{p.status === 'active' && <Link className="btn btn-plain btn-sm" to={`/p/${p.id}`} target="_blank">前台 ↗</Link>}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {!r.data.data.length && <p className="a-empty">沒有符合條件的商品。</p>}
          <Pager page={r.data.page} pages={r.data.pages} onPage={(n) => set({ page: n })} />
        </div>
      )}
      {stockOf && <StockModal p={stockOf} onClose={() => setStockOf(null)} onDone={() => { setStockOf(null); r.reload() }} />}
    </>
  )
}

/** 調整庫存：有購買選項時要選是哪個選項；補貨到大於 0 會自動通知登記到貨的會員 */
function StockModal({ p, onClose, onDone }: { p: Row; onClose: () => void; onDone: () => void }) {
  const toast = useToast()
  const opts = useFetch(() => (p.hasOptions ? api.get<{ product: { options: Opt[] } }>(`/admin/products/${p.id}`).then((x) => x.product.options) : Promise.resolve([] as Opt[])), [p.id])
  const [opt, setOpt] = useState(0)
  const [delta, setDelta] = useState(10)
  const [err, setErr] = useState('')
  const cur = opts.data?.find((o) => o.id === opt)
  const save = async () => {
    try {
      const r = await api.patch<{ stock: number; notified: number }>(`/admin/products/${p.id}/stock`, { delta, optionId: opt })
      toast({ text: `庫存已更新為 ${r.stock}${r.notified ? `，已通知 ${r.notified} 位登記到貨的會員` : ''}`, tone: 'ok' }); onDone()
    } catch (e) { setErr(e instanceof ApiError ? e.message : '更新失敗') }
  }
  return (
    <Modal open onClose={onClose} title={`調整庫存：${p.name}`}>
      {p.hasOptions && (opts.data ? (
        <fieldset className="ship-pick"><legend>選項</legend>{opts.data.map((o) => <label key={o.id} className={opt === o.id ? 'on' : ''}><input type="radio" checked={opt === o.id} onChange={() => setOpt(o.id)} />{o.label}<small>目前 {o.stock}</small></label>)}</fieldset>
      ) : <Loading />)}
      <div className="a-delta">
        {[-5, -1, 1, 5, 10, 20].map((n) => <button key={n} type="button" className={delta === n ? 'on' : ''} onClick={() => setDelta(n)}>{n > 0 ? `+${n}` : n}</button>)}
        <input className="input" type="number" value={delta} onChange={(e) => setDelta(Math.trunc(Number(e.target.value) || 0))} aria-label="自訂數量" />
      </div>
      <p className="muted">{p.hasOptions ? (cur ? `「${cur.label}」${cur.stock} → ${cur.stock + delta}` : '請先選擇選項') : `目前 ${p.stock} → ${p.stock + delta}`}{p.stock <= 0 && delta > 0 ? '（補貨後會通知登記到貨的會員）' : ''}</p>
      {err && <p className="field-error" role="alert">{err}</p>}
      <div className="kd-confirm-act"><Btn tone="ghost" onClick={onClose}>取消</Btn><Btn tone="primary" onClick={save} disabled={!delta || (p.hasOptions && !opt)}>確定調整</Btn></div>
    </Modal>
  )
}

