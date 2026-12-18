// 營運總覽：今日／30 天營收、待出貨、待付款、待辦提醒、14 天營收長條圖（購物＋一番賞）、各館占比、熱賣、低庫存、一番賞進度、最新訂單與操作紀錄
import { Link } from 'react-router'
import { HALL_INFO, type Hall, type KujiBox, type OrderStatus, type ProductCard as Card } from '@ptt/shared'
import { api } from '../../lib/api'
import { useFetch } from '../../lib/hooks'
import { ago, md, money, n } from '../../lib/format'
import { ErrorBox, Loading, ProductArt } from '../../components/ui'
import { AHead, StatusTag } from './kit'

interface Dash {
  today: { revenue: number; orders: number }; month: { revenue: number; orders: number }; toShip: number; pending: number
  daily: { date: string; shop: number; kuji: number }[]; halls: { hall: Hall; revenue: number }[]
  top: { productId: number | null; name: string; qty: number; revenue: number }[]; lowStock: Card[]; kuji: KujiBox[]
  recent: { no: string; kind: string; status: OrderStatus; total: number; name: string; createdAt: string }[]
  logs: { action: string; target: string; detail: string; who: string; at: string }[]
  inbox: number; alerts: number; otherType: number; reviews: number
}
const HALL_C: Record<Hall, string> = { kaiju: '#e0784a', mecha: '#eab308', space: '#22b8cf', gacha: '#ec6fb0' }

function Bars({ days }: { days: Dash['daily'] }) {
  const max = Math.max(1, ...days.map((d) => d.shop + d.kuji))
  const W = 700, H = 220, pad = 34, bw = (W - pad) / days.length
  const nice = Math.ceil(max / 1000) * 1000
  return (
    <figure className="a-chart">
      <svg viewBox={`0 0 ${W} ${H + 24}`} role="img" aria-label="近 14 天每日營收">
        {[0, 0.5, 1].map((t) => <g key={t}><line x1={pad} x2={W} y1={H - t * H * 0.9} y2={H - t * H * 0.9} className="grid" /><text x={pad - 6} y={H - t * H * 0.9 + 4} textAnchor="end">{t ? `${Math.round((nice * t) / 1000)}k` : 0}</text></g>)}
        {days.map((d, i) => {
          const hs = (d.shop / nice) * H * 0.9, hk = (d.kuji / nice) * H * 0.9
          const x = pad + i * bw + bw * 0.18, w = bw * 0.64
          return (
            <g key={d.date}>
              <title>{`${md(d.date)}：購物 ${money(d.shop)}、一番賞 ${money(d.kuji)}`}</title>
              <rect x={x} y={H - hs} width={w} height={hs} className="b-shop" />
              <rect x={x} y={H - hs - hk} width={w} height={hk} className="b-kuji" />
              {(i % 2 === 1 || days.length < 8) && <text x={x + w / 2} y={H + 16} textAnchor="middle">{md(d.date)}</text>}
            </g>
          )
        })}
      </svg>
      <figcaption><i className="k-shop" />購物 <i className="k-kuji" />一番賞</figcaption>
    </figure>
  )
}

export default function Dashboard() {
  const r = useFetch(() => api.get<Dash>('/admin/dashboard'), [])
  if (r.error) return <ErrorBox message={r.error} onRetry={r.reload} />
  if (!r.data) return <Loading />
  const d = r.data
  const hallSum = d.halls.reduce((s, h) => s + h.revenue, 0) || 1
  const todo = [
    d.toShip && { to: '/admin/orders?status=paid', text: `${d.toShip} 筆訂單待出貨`, tone: 'warn' },
    d.inbox && { to: '/admin/messages', text: `${d.inbox} 封客服留言未處理`, tone: 'warn' },
    d.lowStock.length && { to: '/admin/products?flag=low', text: `${d.lowStock.length} 件商品庫存偏低`, tone: 'info' },
    d.alerts && { to: '/admin/products?flag=low', text: `${d.alerts} 件售完商品有人登記到貨通知`, tone: 'info' },
    d.otherType && { to: '/admin/products?type=other', text: `${d.otherType} 件商品歸在「其他」，要不要整理成新類型？`, tone: 'info' },
  ].filter(Boolean) as { to: string; text: string; tone: string }[]
  return (
    <>
      <AHead title="營運總覽" sub="近 30 天的營收、訂單與一番賞狀況"><Link className="btn btn-primary" to="/admin/products/new">＋ 上架商品</Link></AHead>
      <div className="a-kpis">
        <div className="a-kpi"><small>今日營收</small><b>{money(d.today.revenue)}</b><span>{d.today.orders} 筆訂單</span></div>
        <div className="a-kpi"><small>近 30 天營收</small><b>{money(d.month.revenue)}</b><span>{d.month.orders} 筆訂單</span></div>
        <Link to="/admin/orders?status=paid" className="a-kpi hl"><small>待出貨</small><b>{d.toShip}</b><span>筆，點我去出貨</span></Link>
        <Link to="/admin/orders?status=pending" className="a-kpi"><small>待付款</small><b>{d.pending}</b><span>筆</span></Link>
      </div>
      {todo.length > 0 && <ul className="a-todo">{todo.map((t) => <li key={t.text} className={t.tone}><Link to={t.to}>{t.text} ▶</Link></li>)}</ul>}
      <div className="a-grid2">
        <section className="a-card"><h2>近 14 天營收</h2><Bars days={d.daily} /></section>
        <section className="a-card"><h2>各館營收占比 <small>近 30 天</small></h2>
          <ul className="a-halls">{d.halls.map((h) => <li key={h.hall}><span>{HALL_INFO[h.hall].name}</span><i><em style={{ width: `${(h.revenue / hallSum) * 100}%`, background: HALL_C[h.hall] }} /></i><b>{money(h.revenue)}</b></li>)}</ul>
          <h2 className="mt">熱賣前五名</h2>
          <ol className="a-top5">{d.top.map((t, i) => <li key={t.name}><i className="rk" aria-hidden>{i + 1}</i>{t.productId ? <Link to={`/admin/products/${t.productId}`}>{t.name}</Link> : t.name}<span>{n(t.qty)} 件・{money(t.revenue)}</span></li>)}</ol>
        </section>
      </div>
      <div className="a-grid3">
        <section className="a-card"><h2>一番賞進度</h2>
          <ul className="a-kuji-prog">{d.kuji.map((b) => <li key={b.id}><Link to={`/admin/kuji/${b.id}`}>{b.name}</Link><span className="kc-meter"><span style={{ width: `${(1 - b.left / Math.max(1, b.total)) * 100}%` }} /><b>已抽 {b.total - b.left}/{b.total}</b></span></li>)}</ul>
        </section>
        <section className="a-card"><h2>庫存偏低</h2>
          {d.lowStock.length ? <ul className="a-low">{d.lowStock.map((p) => <li key={p.id}><span className="a-thumb"><ProductArt art={p.art} image={p.image} alt="" size="sm" /></span><Link to={`/admin/products/${p.id}`}>{p.name}</Link><b className={p.stock ? 'low' : 'out'}>{p.stock ? `剩 ${p.stock}` : '售完'}</b></li>)}</ul> : <p className="muted">庫存都很充足。</p>}
        </section>
        <section className="a-card"><h2>最新訂單</h2>
          <ul className="a-recent">{d.recent.map((o) => <li key={o.no}><Link to={`/admin/orders/${o.no}`}>{o.no}</Link><span>{o.name}・{ago(o.createdAt)}</span><StatusTag s={o.status} kuji={o.kind === 'kuji'} /><b>{money(o.total)}</b></li>)}</ul>
        </section>
      </div>
      <section className="a-card"><h2>最近的操作 <Link to="/admin/logs" className="sec-more">全部 ▶</Link></h2>
        <ul className="a-logs">{d.logs.map((l, i) => <li key={i}><time>{ago(l.at)}</time><b>{l.action}</b><span>{l.target}{l.detail && `・${l.detail}`}</span><small>{l.who}</small></li>)}</ul>
      </section>
    </>
  )
}
