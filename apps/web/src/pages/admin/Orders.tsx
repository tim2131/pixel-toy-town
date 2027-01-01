// 後台訂單：依狀態分頁、類型篩選、搜尋；勾選待出貨批次出貨；點開看明細、出貨（填物流單號）、確認送達、取消
import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { ORDER_STATUS, tierLabel, type Art, type Hall, type OrderStatus, type Paged } from '@ptt/shared'
import { api, ApiError } from '../../lib/api'
import { useFetch, useQueryState } from '../../lib/hooks'
import { useToast } from '../../lib/toast'
import { dt, money } from '../../lib/format'
import { Btn, ErrorBox, Field, Loading, Modal, Pager, ProductArt } from '../../components/ui'
import { AHead, StatusTag, Tabs, useConfirm } from './kit'

interface Row { no: string; kind: 'shop' | 'kuji' | 'ship'; status: OrderStatus; total: number; qty: number; member: string; email: string; recipient: string; shipMethod: string; trackingNo: string; createdAt: string }
interface Detail {
  no: string; kind: Row['kind']; status: OrderStatus; member: string; email: string; subtotal: number; shippingFee: number; discount: number; total: number
  coupon: string | null; shipMethod: string; recipient: string; phone: string; address: string; note: string; trackingNo: string
  createdAt: string; paidAt: string | null; shippedAt: string | null; deliveredAt: string | null; cancelledAt: string | null
  items: { productId: number; hall: Hall; name: string; option: string; price: number; qty: number; art: Art | null }[]
  prizes: { tier: string; name: string; ticketNo: number | null; art: Art | null }[]
}
const KIND = { shop: '商品', kuji: '一番賞抽籤', ship: '賞品出貨' } as const
const SHIP = { home: '宅配', store: '超商取貨', pickup: '門市自取' } as Record<string, string>

export default function Orders() {
  const { no } = useParams()
  const nav = useNavigate()
  const { q, page, set, key } = useQueryState(['status', 'kind', 'q'] as const)
  const [kw, setKw] = useState(q.q)
  const [pick, setPick] = useState<string[]>([])
  const toast = useToast()
  const cf = useConfirm()
  const r = useFetch(() => api.get<Paged<Row> & { counts: Record<string, number> }>('/admin/orders', { ...q, page }), [key, page])
  const c = r.data?.counts ?? {}
  const all = Object.values(c).reduce((s, v) => s + v, 0)
  const shippable = r.data?.data.filter((o) => o.status === 'paid' && o.kind !== 'kuji') ?? []
  const batch = () => cf.ask('批次出貨', <p>要把勾選的 <b>{pick.length}</b> 筆訂單改成「已出貨」嗎？系統會自動產生物流單號。</p>, async () => {
    try { const res = await api.post<{ shipped: number; skipped: number }>('/admin/orders/ship', { nos: pick }); toast({ text: `已出貨 ${res.shipped} 筆${res.skipped ? `，略過 ${res.skipped} 筆（狀態已變更）` : ''}`, tone: 'ok' }); setPick([]); r.reload() }
    catch (e) { toast({ text: e instanceof ApiError ? e.message : '出貨失敗', tone: 'err' }) }
  }, '確定出貨', 'primary')
  return (
    <>
      <AHead title="訂單" sub="付款後會出現在「待出貨」；一番賞抽籤的賞品要等會員申請出貨才會產生「賞品出貨」訂單" />
      <Tabs value={q.status as OrderStatus | ''} onChange={(v) => { setPick([]); set({ status: v }) }}
        items={[['', '全部', all], ['pending', '待付款', c.pending ?? 0], ['paid', '待出貨', c.paid ?? 0], ['shipped', '已出貨', c.shipped ?? 0], ['delivered', '已送達', c.delivered ?? 0], ['cancelled', '已取消', c.cancelled ?? 0]]} />
      <div className="a-filters">
        <form role="search" onSubmit={(e) => { e.preventDefault(); set({ q: kw.trim() }) }}><input className="input" type="search" placeholder="訂單編號、會員、收件人、Email" value={kw} onChange={(e) => setKw(e.target.value)} aria-label="搜尋訂單" /></form>
        <select className="input" value={q.kind} onChange={(e) => set({ kind: e.target.value })} aria-label="訂單類型"><option value="">全部類型</option>{Object.entries(KIND).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>
        {pick.length > 0 && <Btn tone="gold" onClick={batch}>勾選的 {pick.length} 筆一起出貨</Btn>}
      </div>
      {r.error && <ErrorBox message={r.error} onRetry={r.reload} />}
      {!r.data ? <Loading /> : (
        <div className="a-table-wrap">
          <table className="a-table">
            <thead><tr>
              <th className="chk">{shippable.length > 0 && <input type="checkbox" aria-label="全選待出貨" checked={shippable.every((o) => pick.includes(o.no))} onChange={(e) => setPick(e.target.checked ? shippable.map((o) => o.no) : [])} />}</th>
              <th>訂單</th><th>會員／收件人</th><th>類型</th><th className="num">件數</th><th className="num">金額</th><th>狀態</th><th>成立時間</th>
            </tr></thead>
            <tbody>
              {r.data.data.map((o) => (
                <tr key={o.no} className={o.status === 'cancelled' ? 'dim' : ''}>
                  <td className="chk">{o.status === 'paid' && o.kind !== 'kuji' && <input type="checkbox" aria-label={`勾選 ${o.no}`} checked={pick.includes(o.no)} onChange={(e) => setPick((p) => (e.target.checked ? [...p, o.no] : p.filter((x) => x !== o.no)))} />}</td>
                  <td><Link to={`/admin/orders/${o.no}`} className="mono"><b>{o.no}</b></Link>{o.trackingNo && <small className="a-sub mono">{o.trackingNo}</small>}</td>
                  <td>{o.member}<small className="a-sub">{o.kind === 'kuji' ? o.email : `${o.recipient}・${SHIP[o.shipMethod] ?? o.shipMethod}`}</small></td>
                  <td><span className={`a-kind k-${o.kind}`}>{KIND[o.kind]}</span></td>
                  <td className="num">{o.qty}</td>
                  <td className="num">{money(o.total)}</td>
                  <td><StatusTag s={o.status} kuji={o.kind === 'kuji' && o.status !== 'pending' && o.status !== 'cancelled'} /></td>
                  <td className="nw"><small>{dt(o.createdAt)}</small></td>
                </tr>
              ))}
            </tbody>
          </table>
          {!r.data.data.length && <p className="a-empty">沒有符合條件的訂單。</p>}
          <Pager page={r.data.page} pages={r.data.pages} onPage={(n) => set({ page: n })} />
        </div>
      )}
      {no && <OrderDrawer no={no} onClose={() => nav(`/admin/orders${location.search}`)} onChanged={r.reload} />}
      {cf.node}
    </>
  )
}

function OrderDrawer({ no, onClose, onChanged }: { no: string; onClose: () => void; onChanged: () => void }) {
  const d = useFetch(() => api.get<{ order: Detail }>(`/admin/orders/${no}`).then((x) => x.order), [no])
  const toast = useToast()
  const cf = useConfirm()
  const [ship, setShip] = useState(false)
  const [track, setTrack] = useState('')
  const act = async (status: 'shipped' | 'delivered' | 'cancelled', trackingNo?: string) => {
    try { await api.patch(`/admin/orders/${no}/status`, { status, trackingNo: trackingNo || undefined }); toast({ text: { shipped: '已出貨', delivered: '已確認送達', cancelled: '訂單已取消，庫存已還原' }[status], tone: 'ok' }); setShip(false); d.reload(); onChanged() }
    catch (e) { toast({ text: e instanceof ApiError ? e.message : '更新失敗', tone: 'err' }) }
  }
  const o = d.data
  const steps: [string, string | null][] = o ? [['成立', o.createdAt], ['付款', o.paidAt], ...(o.kind === 'kuji' ? [] : [['出貨', o.shippedAt], ['送達', o.deliveredAt]] as [string, string | null][]), ...(o.cancelledAt ? [['取消', o.cancelledAt]] as [string, string | null][] : [])] : []
  return (
    <Modal open onClose={onClose} title={`訂單 ${no}`} wide className="a-drawer">
      {d.error && <ErrorBox message={d.error} onRetry={d.reload} />}
      {!o ? <Loading /> : (
        <div className="a-order">
          <div className="a-order-head">
            <StatusTag s={o.status} kuji={o.kind === 'kuji' && o.status === 'paid'} /><span className={`a-kind k-${o.kind}`}>{KIND[o.kind]}</span>
            <span className="muted">{o.member}・{o.email}</span>
          </div>
          <ol className="a-steps">{steps.map(([l, at]) => <li key={l} className={at ? (l === '取消' ? 'x' : 'on') : ''}><b>{l}</b><small>{at ? dt(at) : '—'}</small></li>)}</ol>
          {o.items.length > 0 && (
            <ul className="a-lines">{o.items.map((i, k) => <li key={k}>{i.art && <ProductArt art={i.art} alt="" size="sm" />}<span>{i.productId ? <Link to={`/admin/products/${i.productId}`}>{i.name}</Link> : i.name}{i.option && <small>選項：{i.option}</small>}</span><span className="num">{money(i.price)} × {i.qty}</span><b className="num">{money(i.price * i.qty)}</b></li>)}</ul>
          )}
          {o.prizes.length > 0 && (
            <ul className="a-lines">{o.prizes.map((p, k) => <li key={k}>{p.art && <ProductArt art={p.art} alt="" size="sm" />}<span><b>{tierLabel(p.tier)}</b>　{p.name}</span>{p.ticketNo && <small className="num">第 {p.ticketNo} 籤</small>}</li>)}</ul>
          )}
          <dl className="a-sum">
            <div><dt>小計</dt><dd>{money(o.subtotal)}</dd></div>
            {o.shippingFee > 0 && <div><dt>運費</dt><dd>{money(o.shippingFee)}</dd></div>}
            {o.discount > 0 && <div><dt>折扣{o.coupon ? `（${o.coupon}）` : ''}</dt><dd>−{money(o.discount)}</dd></div>}
            <div className="total"><dt>合計</dt><dd>{money(o.total)}</dd></div>
          </dl>
          {o.kind !== 'kuji' && (
            <dl className="a-ship">
              <div><dt>配送</dt><dd>{SHIP[o.shipMethod] ?? o.shipMethod}</dd></div>
              <div><dt>收件人</dt><dd>{o.recipient}・{o.phone}</dd></div>
              <div><dt>地址／門市</dt><dd>{o.address}</dd></div>
              {o.note && <div><dt>備註</dt><dd>{o.note}</dd></div>}
              {o.trackingNo && <div><dt>物流單號</dt><dd className="mono">{o.trackingNo}</dd></div>}
            </dl>
          )}
          {ship && (
            <form className="a-shipform" onSubmit={(e) => { e.preventDefault(); void act('shipped', track.trim()) }}>
              <Field label="物流單號" hint="留空會自動產生"><input className="input" value={track} maxLength={20} onChange={(e) => setTrack(e.target.value)} autoFocus /></Field>
              <Btn tone="ghost" type="button" onClick={() => setShip(false)}>取消</Btn><Btn tone="gold" type="submit">確定出貨</Btn>
            </form>
          )}
          <div className="a-order-act">
            {o.status === 'paid' && o.kind !== 'kuji' && !ship && <Btn tone="gold" onClick={() => setShip(true)}>出貨</Btn>}
            {o.status === 'shipped' && <Btn tone="primary" onClick={() => cf.ask('確認送達', <p>確認這筆訂單已經送達？</p>, () => act('delivered'), '確認送達', 'primary')}>確認送達</Btn>}
            {(o.status === 'pending' || o.status === 'paid') && o.kind !== 'kuji' && <Btn tone="danger" onClick={() => cf.ask('取消訂單', <p>取消後{o.kind === 'shop' ? '商品庫存會還原、優惠碼次數會退回' : '賞品會回到會員的賞品櫃'}。這個動作不能復原。</p>, () => act('cancelled'), '取消訂單')}>取消訂單</Btn>}
          </div>
        </div>
      )}
      {cf.node}
    </Modal>
  )
}
