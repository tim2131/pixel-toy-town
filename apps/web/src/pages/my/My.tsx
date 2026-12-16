// 會員中心：總覽、訂單、賞品櫃（合併出貨）、集章冊、收藏、到貨通知、站內通知、客服留言、個人資料
import { useEffect, useState, type FormEvent } from 'react'
import { Link, NavLink, Route, Routes, useNavigate, useParams } from 'react-router'
import {
  changePasswordSchema, HALL_INFO, MESSAGE_TOPICS, ORDER_STATUS, PRIZE_SHIP_FEE, profileSchema, SHIP_METHODS, shipPrizesSchema, tierLabel,
  type Art, type MessageTopic, type Notice, type OrderStatus, type ProductCard as Card, type ShipMethod,
} from '@ptt/shared'
import { api, ApiError } from '../../lib/api'
import { useFetch, useTitle } from '../../lib/hooks'
import { useSession } from '../../lib/session'
import { useToast } from '../../lib/toast'
import { ago, dt, money, ymd } from '../../lib/format'
import { sfx } from '../../lib/sound'
import { artUrl } from '../../pixel/art'
import { Btn, Empty, ErrorBox, Field, Loading, Modal, ProductArt, ProductCard } from '../../components/ui'
import NotFound from '../NotFound'

interface OrderItem { productId: number | null; hall: string; name: string; option: string; price: number; qty: number; art: Art | null }
interface Order {
  no: string; kind: 'shop' | 'kuji' | 'ship'; status: OrderStatus; statusLabel: string; subtotal: number; shippingFee: number; discount: number; total: number; coupon: string
  shipMethod: string; recipient: string; phone: string; address: string; note: string; trackingNo: string
  createdAt: string; paidAt: string | null; shippedAt: string | null; deliveredAt: string | null; cancelledAt: string | null; items: OrderItem[]
  prizes?: { tier: string; name: string; art: Art | null }[]
}
const KIND = { shop: '購物', kuji: '一番賞', ship: '賞品出貨' } as const

const NAV = [
  ['', '總覽'], ['orders', '我的訂單'], ['prizes', '賞品櫃'], ['stamps', '集章冊'], ['favorites', '收藏'], ['alerts', '到貨通知'], ['notifications', '通知'], ['messages', '客服留言'], ['profile', '帳號設定'],
] as const

export default function My() {
  const { me, logout, unread } = useSession()
  const nav = useNavigate()
  return (
    <div className="page my-page">
      <div className="my-layout">
        <aside className="my-side">
          <div className="my-hello px-box">
            <span className="my-avatar" aria-hidden>{me?.name.slice(0, 1)}</span>
            <div><b>{me?.name}</b><small>{me?.email}</small></div>
          </div>
          <nav className="my-nav" aria-label="會員中心">
            {NAV.map(([to, label]) => <NavLink key={to} to={to ? `/my/${to}` : '/my'} end={!to}>{label}{to === 'notifications' && unread > 0 && <b className="my-dot">{unread}</b>}</NavLink>)}
            {me?.role === 'admin' && <Link to="/admin">管理後台 ▶</Link>}
            <button type="button" onClick={async () => { await logout(); nav('/') }}>登出</button>
          </nav>
        </aside>
        <div className="my-main">
          <Routes>
            <Route index element={<Overview />} />
            <Route path="orders" element={<Orders />} />
            <Route path="orders/:no" element={<OrderDetail />} />
            <Route path="prizes" element={<Prizes />} />
            <Route path="stamps" element={<Stamps />} />
            <Route path="favorites" element={<Favorites />} />
            <Route path="alerts" element={<Alerts />} />
            <Route path="notifications" element={<Notices />} />
            <Route path="messages" element={<Messages />} />
            <Route path="profile" element={<Profile />} />
            <Route path="*" element={<NotFound />} />
          </Routes>
        </div>
      </div>
    </div>
  )
}

function Head({ title, children }: { title: string; children?: React.ReactNode }) {
  useTitle(title)
  return <header className="my-head"><h1 className="px-title">{title}</h1>{children}</header>
}

/* ------------------------------------------------------------ 總覽 */
function Overview() {
  const { me } = useSession()
  const o = useFetch(() => api.get<{ data: Order[] }>('/my/orders'), [])
  const p = useFetch(() => api.get<{ data: { status: string }[] }>('/my/prizes'), [])
  const s = useFetch(() => api.get<{ stamps: { earnedAt: string | null }[] }>('/my/stamps'), [])
  const n = useFetch(() => api.get<{ data: Notice[]; unread: number }>('/my/notifications'), [])
  const todo = o.data?.data.filter((x) => x.status === 'pending') ?? []
  const shipping = o.data?.data.filter((x) => ['paid', 'shipped'].includes(x.status) && x.kind !== 'kuji') ?? []
  const kept = p.data?.data.filter((x) => x.status === 'kept').length ?? 0
  const got = s.data?.stamps.filter((x) => x.earnedAt).length ?? 0
  return (
    <>
      <Head title={`嗨，${me?.name}`} />
      <div className="my-tiles">
        <Link to="/my/orders" className="my-tile px-box"><small>待付款</small><b>{todo.length}</b><span>筆訂單</span></Link>
        <Link to="/my/orders" className="my-tile px-box"><small>出貨中</small><b>{shipping.length}</b><span>筆訂單</span></Link>
        <Link to="/my/prizes" className="my-tile px-box"><small>賞品櫃</small><b>{kept}</b><span>個待出貨</span></Link>
        <Link to="/my/stamps" className="my-tile px-box"><small>集章</small><b>{got}<em>/8</em></b><span>個章</span></Link>
      </div>
      {todo.length > 0 && <p className="my-alert">有 {todo.length} 筆訂單還沒付款：{todo.map((x) => <Link key={x.no} to={`/my/orders/${x.no}`}>{x.no}</Link>)}</p>}
      <section className="my-sec">
        <h2>最新通知</h2>
        {n.data?.data.length ? <NoticeList list={n.data.data.slice(0, 4)} /> : <p className="muted">目前沒有通知。</p>}
      </section>
      <section className="my-sec">
        <h2>最近的訂單</h2>
        {o.data ? <OrderList list={o.data.data.slice(0, 3)} /> : <Loading />}
      </section>
    </>
  )
}

/* ------------------------------------------------------------ 訂單 */
function OrderList({ list }: { list: Order[] }) {
  if (!list.length) return <Empty title="還沒有訂單" icon="0"><Link className="btn" to="/shop">去逛逛</Link></Empty>
  return (
    <ul className="order-list">
      {list.map((o) => (
        <li key={o.no}>
          <Link to={`/my/orders/${o.no}`} className="order-row px-box">
            <span className="or-arts" aria-hidden>{o.items.slice(0, 3).map((i, k) => i.art ? <img key={k} src={artUrl(i.art, 2)} alt="" width={40} height={40} /> : <span key={k} className="or-ticket">籤</span>)}</span>
            <span className="or-main"><b>{o.no}</b><small>{KIND[o.kind]}・{ymd(o.createdAt)}・{o.items.length} 項</small></span>
            <span className={`os os-${o.status}`}>{o.kind === 'kuji' ? '已開獎' : o.statusLabel}</span>
            <b className="or-total">{money(o.total)}</b>
          </Link>
        </li>
      ))}
    </ul>
  )
}

function Orders() {
  const [kind, setKind] = useState<'' | 'shop' | 'kuji' | 'ship'>('')
  const r = useFetch(() => api.get<{ data: Order[] }>('/my/orders', { kind }), [kind])
  return (
    <>
      <Head title="我的訂單" />
      <div className="chips" role="group" aria-label="訂單類型">
        {([['', '全部'], ['shop', '購物'], ['kuji', '一番賞'], ['ship', '賞品出貨']] as const).map(([k, l]) => <button key={k} type="button" className={kind === k ? 'chip on' : 'chip'} aria-pressed={kind === k} onClick={() => setKind(k)}>{l}</button>)}
      </div>
      {r.error && <ErrorBox message={r.error} onRetry={r.reload} />}
      {r.data ? <OrderList list={r.data.data} /> : <Loading />}
    </>
  )
}

const TIMELINE: [keyof Order, string][] = [['createdAt', '訂單成立'], ['paidAt', '付款完成'], ['shippedAt', '已出貨'], ['deliveredAt', '已送達']]
function OrderDetail() {
  const { no = '' } = useParams()
  const toast = useToast()
  const r = useFetch(() => api.get<{ order: Order }>(`/my/orders/${no}`), [no])
  const [busy, setBusy] = useState(false)
  const [ask, setAsk] = useState(false)
  if (r.notFound) return <Empty title="找不到這筆訂單" icon="?"><div className="empty-act"><Link className="btn" to="/my/orders">回我的訂單</Link></div></Empty>
  if (r.error) return <ErrorBox message={r.error} onRetry={r.reload} />
  if (!r.data) return <Loading />
  const o = r.data.order
  const act = async (path: string, ok: string) => {
    setBusy(true)
    try { await api.post(`/orders/${o.no}/${path}`, path === 'pay' ? { card: 'test' } : {}); toast({ text: ok, tone: 'ok' }); sfx(path === 'pay' ? 'win' : 'cancel'); r.reload() }
    catch (e) { toast({ text: e instanceof ApiError ? e.message : '操作失敗', tone: 'err' }) }
    finally { setBusy(false); setAsk(false) }
  }
  return (
    <>
      <Head title={`訂單 ${o.no}`}><Link to="/my/orders" className="sec-more">← 全部訂單</Link></Head>
      <div className="od-top px-box">
        <span className={`os os-${o.status}`}>{o.kind === 'kuji' ? '已開獎' : o.statusLabel}</span>
        <span>{KIND[o.kind]}</span>
        <span>成立於 {dt(o.createdAt)}</span>
        {o.status === 'pending' && <span className="od-acts"><Btn tone="ghost" size="sm" onClick={() => setAsk(true)} disabled={busy}>取消訂單</Btn><Btn tone="gold" size="sm" onClick={() => act('pay', '付款完成！')} disabled={busy}>模擬付款 {money(o.total)}</Btn></span>}
      </div>
      {o.kind !== 'kuji' && o.status !== 'cancelled' && (
        <ol className="od-timeline" aria-label="訂單進度">
          {TIMELINE.map(([k, l]) => <li key={k} className={o[k] ? 'done' : ''}><b>{o[k] ? '✓' : ''}</b><span>{l}</span><small>{o[k] ? dt(o[k] as string) : '—'}</small></li>)}
        </ol>
      )}
      {o.status === 'cancelled' && <p className="my-alert">這筆訂單已於 {dt(o.cancelledAt)} 取消，庫存與優惠碼已退回。</p>}
      <div className="od-grid">
        <section className="px-box od-items">
          <h2>明細</h2>
          <ul>
            {o.items.map((i, k) => (
              <li key={k}>
                {i.art ? <img src={artUrl(i.art, 2)} alt="" width={48} height={48} /> : <span className="or-ticket">籤</span>}
                <span>{i.productId ? <Link to={`/p/${i.productId}`}>{i.name}</Link> : i.name}{i.option && <small>規格：{i.option}</small>}<small>{money(i.price)} × {i.qty}</small></span>
                <b>{money(i.price * i.qty)}</b>
              </li>
            ))}
          </ul>
          {o.prizes && o.prizes.length > 0 && <p className="muted">出貨賞品：{o.prizes.map((p) => `${tierLabel(p.tier)} ${p.name}`).join('、')}</p>}
          <dl className="sum-list">
            <div><dt>小計</dt><dd>{money(o.subtotal)}</dd></div>
            {o.kind !== 'kuji' && <div><dt>運費</dt><dd>{o.shippingFee ? money(o.shippingFee) : '免運'}</dd></div>}
            {o.discount > 0 && <div className="disc"><dt>優惠 {o.coupon}</dt><dd>−{money(o.discount)}</dd></div>}
            <div className="total"><dt>合計</dt><dd>{money(o.total)}</dd></div>
          </dl>
        </section>
        {o.kind !== 'kuji' && (
          <section className="px-box od-ship">
            <h2>收件資訊</h2>
            <dl className="co-info">
              <div><dt>方式</dt><dd>{SHIP_METHODS[o.shipMethod as ShipMethod]?.label ?? o.shipMethod}</dd></div>
              <div><dt>收件人</dt><dd>{o.recipient}・{o.phone}</dd></div>
              <div><dt>地址</dt><dd>{o.address}</dd></div>
              {o.note && <div><dt>備註</dt><dd>{o.note}</dd></div>}
              {o.trackingNo && <div><dt>物流單號</dt><dd><code>{o.trackingNo}</code></dd></div>}
            </dl>
            <p className="muted od-help">訂單有問題？<Link to={`/contact?order=${o.no}`}>聯絡客服</Link></p>
          </section>
        )}
      </div>
      <Modal open={ask} onClose={() => setAsk(false)} title="取消這筆訂單？">
        <p>取消後保留的庫存會釋出，使用的優惠碼也會退回。</p>
        <div className="kd-confirm-act"><Btn tone="ghost" onClick={() => setAsk(false)}>不要取消</Btn><Btn tone="danger" onClick={() => act('cancel', '訂單已取消')} disabled={busy}>確定取消</Btn></div>
      </Modal>
    </>
  )
}

/* ------------------------------------------------------------ 賞品櫃 */
interface Prize { id: number; ticketNo: number; status: 'kept' | 'requested' | 'shipped'; tier: string; name: string; spec: string; art: Art | null; box: string; hall: string; shipNo: string | null; createdAt: string }
function Prizes() {
  const { me } = useSession()
  const toast = useToast()
  const r = useFetch(() => api.get<{ data: Prize[]; shipFee: number }>('/my/prizes'), [])
  const [pick, setPick] = useState<Set<number>>(new Set())
  const [open, setOpen] = useState(false)
  const [f, setF] = useState({ shipMethod: 'home' as ShipMethod, recipient: me?.name ?? '', phone: me?.phone ?? '', address: me?.address ?? '', note: '' })
  const [err, setErr] = useState<Record<string, string>>({})
  const [busy, setBusy] = useState(false)
  if (r.error) return <ErrorBox message={r.error} onRetry={r.reload} />
  if (!r.data) return <Loading />
  const kept = r.data.data.filter((p) => p.status === 'kept')
  const others = r.data.data.filter((p) => p.status !== 'kept')
  const toggle = (id: number) => setPick((s) => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n })
  const submit = async (e: FormEvent) => {
    e.preventDefault()
    const d = { ...f, ids: [...pick], address: f.shipMethod === 'store' ? (f.address.startsWith('超商取貨') ? f.address : `超商取貨：像素門市（台北市中正區像素路 8 號）`) : f.address }
    const v = shipPrizesSchema.safeParse(d)
    if (!v.success) { setErr(Object.fromEntries(v.error.issues.map((i) => [String(i.path[0]), i.message]))); return }
    setBusy(true)
    try { const res = await api.post<{ no: string; count: number }>('/my/prizes/ship', v.data); toast({ text: `已申請出貨 ${res.count} 個賞品（${res.no}）`, tone: 'ok' }); sfx('confirm'); setOpen(false); setPick(new Set()); r.reload() }
    catch (e2) { if (e2 instanceof ApiError) { setErr(e2.fields); toast({ text: e2.message, tone: 'err' }) } }
    finally { setBusy(false) }
  }
  return (
    <>
      <Head title="賞品櫃"><Link to="/kuji" className="sec-more">去抽一番賞 ▶</Link></Head>
      <p className="muted">抽到的賞品會先放在這裡，可以一次勾選多個合併出貨，每次出貨運費 {money(PRIZE_SHIP_FEE)}。</p>
      {kept.length ? (
        <>
          <div className="prize-bar">
            <label className="check"><input type="checkbox" checked={pick.size === kept.length} onChange={(e) => setPick(e.target.checked ? new Set(kept.map((p) => p.id)) : new Set())} />全選（{kept.length}）</label>
            <Btn tone="gold" disabled={!pick.size} onClick={() => { setErr({}); setOpen(true) }}>申請出貨 {pick.size ? `（${pick.size} 個）` : ''}</Btn>
          </div>
          <ul className="prize-grid">
            {kept.map((p) => (
              <li key={p.id}>
                <label className={`prize-card px-box${pick.has(p.id) ? ' on' : ''}`}>
                  <input type="checkbox" checked={pick.has(p.id)} onChange={() => toggle(p.id)} aria-label={`選擇 ${tierLabel(p.tier)} ${p.name}`} />
                  <span className={`kc-tier t-${p.tier}`}>{p.tier === 'LAST' ? 'LAST' : p.tier}</span>
                  {p.art && <img src={artUrl(p.art, 3)} alt="" width={72} height={72} />}
                  <b>{p.name}</b><small>{p.box}・第 {p.ticketNo} 籤</small>
                </label>
              </li>
            ))}
          </ul>
        </>
      ) : <Empty title="賞品櫃是空的" icon="✦"><p>去抽一番賞，抽到的賞品會出現在這裡。</p><Link className="btn" to="/kuji">看一番賞</Link></Empty>}
      {others.length > 0 && (
        <section className="my-sec">
          <h2>出貨中／已出貨</h2>
          <ul className="prize-done">{others.map((p) => <li key={p.id}><span className={`kc-tier t-${p.tier}`}>{p.tier === 'LAST' ? 'LAST' : p.tier}</span>{p.name}<small>{p.status === 'shipped' ? '已出貨' : '已申請出貨'}{p.shipNo && <>・<Link to={`/my/orders/${p.shipNo}`}>{p.shipNo}</Link></>}</small></li>)}</ul>
        </section>
      )}
      <Modal open={open} onClose={() => setOpen(false)} title={`申請出貨（${pick.size} 個賞品）`}>
        <form onSubmit={submit} noValidate>
          <fieldset className="ship-pick big"><legend>運送方式</legend>
            {(Object.keys(SHIP_METHODS) as ShipMethod[]).map((m) => <label key={m} className={f.shipMethod === m ? 'on' : ''}><input type="radio" checked={f.shipMethod === m} onChange={() => setF({ ...f, shipMethod: m })} />{SHIP_METHODS[m].label}</label>)}
          </fieldset>
          <div className="co-row">
            <Field label="收件人" error={err.recipient} required><input className="input" value={f.recipient} onChange={(e) => setF({ ...f, recipient: e.target.value })} /></Field>
            <Field label="手機" error={err.phone} required><input className="input" type="tel" value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} /></Field>
          </div>
          {f.shipMethod === 'home' && <Field label="地址" error={err.address} required><input className="input" value={f.address} onChange={(e) => setF({ ...f, address: e.target.value })} /></Field>}
          <p className="kd-total"><span>運費（模擬付款）</span><b>{money(PRIZE_SHIP_FEE)}</b></p>
          <div className="kd-confirm-act"><Btn tone="ghost" onClick={() => setOpen(false)}>取消</Btn><button type="submit" className="btn btn-gold" disabled={busy}>{busy ? '處理中…' : '確認出貨'}</button></div>
        </form>
      </Modal>
    </>
  )
}

/* ------------------------------------------------------------ 集章冊 */
interface StampBook { stamps: { code: string; label: string; hint: string; earnedAt: string | null }[]; reward: { code: string; value: number; minSpend: number; expiresAt: string; used: boolean } | null }
const STAMP_LINK: Record<string, string> = { hall_kaiju: '/hall/kaiju', hall_mecha: '/hall/mecha', hall_space: '/hall/space', hall_gacha: '/hall/gacha', kuji: '/kuji', egg_vending: '/', egg_sign: '/', egg_cat: '/' }
function Stamps() {
  const r = useFetch(() => api.get<StampBook>('/my/stamps'), [])
  if (!r.data) return r.error ? <ErrorBox message={r.error} /> : <Loading />
  const halls = r.data.stamps.filter((s) => s.code.startsWith('hall_'))
  const got = halls.filter((s) => s.earnedAt).length
  return (
    <>
      <Head title="集章冊" />
      <p className="muted">走進四棟主題館各蓋一個章，集滿就送一組個人優惠碼。地圖上還藏了幾個彩蛋章，靠近之後按「調查」就找得到。</p>
      <div className="stamp-book">
        {r.data.stamps.map((s) => (
          <Link key={s.code} to={STAMP_LINK[s.code]} className={`stamp${s.earnedAt ? ' got' : ''} st-${s.code}`}>
            <span className="stamp-ink" aria-hidden>{s.earnedAt ? s.label.slice(0, 2) : '?'}</span>
            <b>{s.label}</b><small>{s.earnedAt ? ymd(s.earnedAt) : s.hint}</small>
          </Link>
        ))}
      </div>
      <section className="my-sec reward px-box">
        <h2>四館獎勵 <small>{got}/4</small></h2>
        <span className="fb-track"><i style={{ width: `${(got / 4) * 100}%` }} /></span>
        {r.data.reward
          ? <p>你的優惠碼：<code className="coupon-code">{r.data.reward.code}</code> 滿 {money(r.data.reward.minSpend)} 折 {money(r.data.reward.value)}，{r.data.reward.used ? '已使用' : `${r.data.reward.expiresAt} 前有效`}</p>
          : <p>再集 {4 - got} 個館章，就能拿到滿 1,000 折 150 的優惠碼！</p>}
      </section>
    </>
  )
}

/* ------------------------------------------------------------ 收藏、到貨通知 */
function Favorites() {
  const r = useFetch(() => api.get<{ data: Card[] }>('/my/favorites'), [])
  return (
    <>
      <Head title="收藏" />
      {r.data ? (r.data.data.length ? <div className="p-grid">{r.data.data.map((p) => <ProductCard key={p.id} p={p} compact />)}</div> : <Empty title="還沒有收藏" icon="♡"><p>在商品頁按 ♡ 就能收藏。</p></Empty>) : <Loading />}
    </>
  )
}
function Alerts() {
  const toast = useToast()
  const r = useFetch(() => api.get<{ data: (Card & { alertAt: string; notifiedAt: string | null })[] }>('/my/alerts'), [])
  const remove = async (id: number) => { await api.del(`/products/${id}/alert`); toast({ text: '已取消到貨通知', tone: 'info' }); r.reload() }
  return (
    <>
      <Head title="到貨通知" />
      <p className="muted">售完的商品補貨時，會在站內通知你。</p>
      {r.data ? (r.data.data.length ? (
        <ul className="alert-list">
          {r.data.data.map((p) => (
            <li key={p.id} className="px-box">
              <ProductArt art={p.art} image={p.image} alt="" size="sm" />
              <span><Link to={`/p/${p.id}`}><b>{p.name}</b></Link><small>{HALL_INFO[p.hall].name}・登記於 {ymd(p.alertAt)}</small></span>
              <span className={`os ${p.notifiedAt ? 'os-shipped' : 'os-pending'}`}>{p.notifiedAt ? '已補貨' : '等待補貨'}</span>
              <button type="button" className="btn btn-plain btn-sm" onClick={() => void remove(p.id)}>取消</button>
            </li>
          ))}
        </ul>
      ) : <Empty title="沒有登記到貨通知" icon="!"><p>商品售完時，在商品頁按「補貨時通知我」。</p></Empty>) : <Loading />}
    </>
  )
}

/* ------------------------------------------------------------ 站內通知 */
const NOTE_ICON: Record<string, string> = { order: '▣', restock: '!', stamp: '★', news: '✉', reply: '…' }
function NoticeList({ list }: { list: Notice[] }) {
  return <ul className="notice-list">{list.map((n) => <li key={n.id} className={n.read ? '' : 'unread'}><span className="nl-ico" aria-hidden>{NOTE_ICON[n.kind] ?? '•'}</span>{n.link ? <Link to={n.link}>{n.text}</Link> : <span>{n.text}</span>}<time>{ago(n.createdAt)}</time></li>)}</ul>
}
function Notices() {
  const { setUnread } = useSession()
  const r = useFetch(() => api.get<{ data: Notice[]; unread: number }>('/my/notifications'), [])
  useEffect(() => { if (r.data?.unread) { void api.post('/my/notifications/read').then(() => setUnread(0)) } }, [r.data, setUnread])
  return <><Head title="通知" />{r.data ? (r.data.data.length ? <NoticeList list={r.data.data} /> : <Empty title="沒有通知" icon="✉" />) : <Loading />}</>
}

/* ------------------------------------------------------------ 客服留言紀錄 */
function Messages() {
  const r = useFetch(() => api.get<{ data: { id: number; topic: MessageTopic; orderNo: string; body: string; status: string; reply: string; repliedAt: string | null; createdAt: string }[] }>('/my/messages'), [])
  return (
    <>
      <Head title="客服留言"><Link to="/contact" className="sec-more">寫新留言 ▶</Link></Head>
      {r.data ? (r.data.data.length ? (
        <ul className="msg-list">
          {r.data.data.map((m) => (
            <li key={m.id} className="px-box">
              <header><span className="tag">{MESSAGE_TOPICS[m.topic]}</span>{m.orderNo && <small>{m.orderNo}</small>}<time>{dt(m.createdAt)}</time><span className={`os ${m.reply ? 'os-shipped' : 'os-paid'}`}>{m.reply ? '已回覆' : '處理中'}</span></header>
              <p>{m.body}</p>
              {m.reply && <blockquote><b>客服回覆</b>{m.reply}<small>{dt(m.repliedAt)}</small></blockquote>}
            </li>
          ))}
        </ul>
      ) : <Empty title="還沒有留言" icon="?"><Link className="btn" to="/contact">聯絡客服</Link></Empty>) : <Loading />}
    </>
  )
}

/* ------------------------------------------------------------ 帳號設定 */
function Profile() {
  const { me, setMe, refresh, mode } = useSession()
  const toast = useToast()
  const nav = useNavigate()
  const [f, setF] = useState({ name: me?.name ?? '', phone: me?.phone ?? '', address: me?.address ?? '' })
  const [pw, setPw] = useState({ current: '', next: '', confirm: '' })
  const [err, setErr] = useState<Record<string, string>>({})
  const [perr, setPerr] = useState<Record<string, string>>({})
  const [reset, setReset] = useState(false)
  const save = async (e: FormEvent) => {
    e.preventDefault()
    const v = profileSchema.safeParse(f)
    if (!v.success) { setErr(Object.fromEntries(v.error.issues.map((i) => [String(i.path[0]), i.message]))); return }
    try { const r = await api.put<{ me: typeof me }>('/me', v.data); setMe(r.me); setErr({}); toast({ text: '已儲存', tone: 'ok' }) }
    catch (e2) { if (e2 instanceof ApiError) setErr(e2.fields) }
  }
  const change = async (e: FormEvent) => {
    e.preventDefault()
    const v = changePasswordSchema.safeParse(pw)
    if (!v.success) { setPerr(Object.fromEntries(v.error.issues.map((i) => [String(i.path[0]), i.message]))); return }
    try { await api.post('/auth/password', v.data); toast({ text: '密碼已更新，請重新登入', tone: 'ok' }); await refresh(); nav('/login') }
    catch (e2) { if (e2 instanceof ApiError) { setPerr(e2.fields); toast({ text: e2.message, tone: 'err' }) } }
  }
  const doReset = async () => { await api.post('/demo/reset'); toast({ text: '示範資料已恢復成初始狀態', tone: 'ok' }); await refresh(); nav('/') }
  return (
    <>
      <Head title="帳號設定" />
      <div className="prof-grid">
        <form className="px-box co-card" onSubmit={save} noValidate>
          <h2>基本資料</h2>
          <Field label="電子信箱"><input className="input" value={me?.email ?? ''} disabled /></Field>
          <Field label="暱稱" error={err.name} required><input className="input" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} maxLength={20} /></Field>
          <Field label="手機" error={err.phone} hint="結帳時會自動帶入"><input className="input" type="tel" value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} /></Field>
          <Field label="常用地址" error={err.address}><input className="input" value={f.address} onChange={(e) => setF({ ...f, address: e.target.value })} /></Field>
          <button type="submit" className="btn btn-primary">儲存</button>
        </form>
        <form className="px-box co-card" onSubmit={change} noValidate>
          <h2>修改密碼</h2>
          <Field label="目前密碼" error={perr.current}><input className="input" type="password" autoComplete="current-password" value={pw.current} onChange={(e) => setPw({ ...pw, current: e.target.value })} /></Field>
          <Field label="新密碼" error={perr.next} hint="至少 8 個字元，需包含英文字母與數字"><input className="input" type="password" autoComplete="new-password" value={pw.next} onChange={(e) => setPw({ ...pw, next: e.target.value })} /></Field>
          <Field label="再輸入一次" error={perr.confirm}><input className="input" type="password" autoComplete="new-password" value={pw.confirm} onChange={(e) => setPw({ ...pw, confirm: e.target.value })} /></Field>
          <button type="submit" className="btn btn-ghost">更新密碼</button>
        </form>
        {mode === 'demo' && (
          <section className="px-box co-card">
            <h2>示範資料</h2>
            <p className="muted">把這份示範資料（商品、訂單、一番賞…）恢復成剛進站的樣子，只會影響你自己。</p>
            <Btn tone="danger" onClick={() => setReset(true)}>恢復初始資料</Btn>
          </section>
        )}
      </div>
      <Modal open={reset} onClose={() => setReset(false)} title="恢復初始資料？">
        <p>你在這份示範資料裡做的所有變更（訂單、抽籤、上架的商品…）都會清掉，並自動登出。</p>
        <div className="kd-confirm-act"><Btn tone="ghost" onClick={() => setReset(false)}>取消</Btn><Btn tone="danger" onClick={doReset}>確定恢復</Btn></div>
      </Modal>
    </>
  )
}
