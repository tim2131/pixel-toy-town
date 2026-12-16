// 結帳：收件資訊（自動帶入會員資料）→ 確認金額建立訂單（保留庫存）→ 模擬付款 → 完成
import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router'
import { checkoutSchema, SHIP_METHODS, type ShipMethod } from '@ptt/shared'
import { api, ApiError } from '../lib/api'
import { useTitle } from '../lib/hooks'
import { useSession } from '../lib/session'
import { useToast } from '../lib/toast'
import { money } from '../lib/format'
import { sfx } from '../lib/sound'
import { Btn, Crumbs, ErrorBox, Field, Loading, ProductArt } from '../components/ui'
import { savedCoupon, type CartView } from './Cart'

/** 示範用的門市清單（虛構） */
const STORES = ['像素門市（台北市中正區像素路 8 號）', '格納庫門市（新北市板橋區文化路 77 號）', '軌道站門市（台中市西屯區星空街 12 號）', '糖果屋門市（高雄市左營區甜點路 3 號）']
const STEPS = ['收件資訊', '確認訂單', '付款', '完成']

export default function Checkout() {
  useTitle('結帳')
  const { me, setCart } = useSession()
  const toast = useToast()
  const nav = useNavigate()
  const [sp] = useSearchParams()
  const [ship, setShip] = useState<ShipMethod>(sp.get('ship') === 'store' ? 'store' : 'home')
  const [store, setStore] = useState(STORES[0])
  const [f, setF] = useState({ recipient: me?.name ?? '', phone: me?.phone ?? '', address: me?.address ?? '', note: '' })
  const [err, setErr] = useState<Record<string, string>>({})
  const [v, setV] = useState<CartView | null>(null)
  const [loadErr, setLoadErr] = useState('')
  const [step, setStep] = useState(0)
  const [order, setOrder] = useState<{ no: string; total: number } | null>(null)
  const [busy, setBusy] = useState(false)
  const coupon = useMemo(() => savedCoupon.get(), [])

  useEffect(() => {
    if (order) return
    api.get<CartView>('/cart', { ship, coupon }).then((r) => { setV(r); if (!r.lines.length) nav('/cart', { replace: true }) }).catch((e) => setLoadErr(e.message))
  }, [ship, coupon, nav, order])

  const address = ship === 'store' ? `超商取貨：${store}` : f.address
  const next = (e: FormEvent) => {
    e.preventDefault()
    const r = checkoutSchema.safeParse({ ...f, address, shipMethod: ship, coupon: v?.coupon?.code ?? '' })
    if (!r.success) { setErr(Object.fromEntries(r.error.issues.map((i) => [String(i.path[0]), i.message]))); sfx('cancel'); return }
    setErr({}); setStep(1); sfx('select'); window.scrollTo({ top: 0, behavior: 'smooth' })
  }
  const create = async () => {
    setBusy(true)
    try {
      const r = await api.post<{ no: string; total: number }>('/checkout', { ...f, address, shipMethod: ship, coupon: v?.coupon?.code ?? '' })
      setOrder(r); setCart(0); savedCoupon.set(''); setStep(2); sfx('confirm')
    } catch (e) { toast({ text: e instanceof ApiError ? e.message : '建立訂單失敗', tone: 'err' }); if (e instanceof ApiError && e.code === 'CART_PROBLEM') nav('/cart') }
    finally { setBusy(false) }
  }
  const pay = async () => {
    if (!order) return
    setBusy(true)
    try { await api.post(`/orders/${order.no}/pay`, { card: 'test' }); setStep(3); sfx('win') }
    catch (e) { toast({ text: e instanceof ApiError ? e.message : '付款失敗', tone: 'err' }) }
    finally { setBusy(false) }
  }

  if (loadErr) return <div className="page"><ErrorBox message={loadErr} /></div>
  if (!v) return <div className="page"><Loading /></div>
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setF((p) => ({ ...p, [k]: e.target.value }))

  return (
    <div className="page checkout-page">
      <Crumbs items={[{ label: '購物車', to: '/cart' }, { label: '結帳' }]} />
      <ol className="steps" aria-label="結帳步驟">
        {STEPS.map((s, i) => <li key={s} className={i === step ? 'on' : i < step ? 'done' : ''} aria-current={i === step ? 'step' : undefined}><b>{i < step ? '✓' : i + 1}</b>{s}</li>)}
      </ol>

      <div className="co-grid">
        <div className="co-main">
          {step === 0 && (
            <form className="px-box co-card" onSubmit={next} noValidate>
              <h2>收件資訊</h2>
              <fieldset className="ship-pick big"><legend>運送方式</legend>
                {(Object.keys(SHIP_METHODS) as ShipMethod[]).map((m) => (
                  <label key={m} className={ship === m ? 'on' : ''}><input type="radio" name="ship" checked={ship === m} onChange={() => setShip(m)} />{SHIP_METHODS[m].label}<small>{v.subtotal >= 1500 ? '免運' : money(SHIP_METHODS[m].fee)}</small></label>
                ))}
              </fieldset>
              <div className="co-row">
                <Field label="收件人" error={err.recipient} required><input className="input" autoComplete="name" value={f.recipient} onChange={set('recipient')} maxLength={20} /></Field>
                <Field label="手機" error={err.phone} hint="例如 0912-345-678" required><input className="input" type="tel" autoComplete="tel" inputMode="tel" value={f.phone} onChange={set('phone')} maxLength={12} /></Field>
              </div>
              {ship === 'home'
                ? <Field label="收件地址" error={err.address} required><input className="input" autoComplete="street-address" value={f.address} onChange={set('address')} maxLength={120} /></Field>
                : <Field label="取貨門市" hint="示範用的虛構門市"><select className="input" value={store} onChange={(e) => setStore(e.target.value)}>{STORES.map((s) => <option key={s}>{s}</option>)}</select></Field>}
              <Field label="備註（選填）" error={err.note}><textarea className="input" value={f.note} onChange={set('note')} maxLength={120} placeholder="例如：請放管理室" /></Field>
              <button type="submit" className="btn btn-primary btn-lg btn-block">下一步：確認訂單</button>
            </form>
          )}
          {step === 1 && (
            <section className="px-box co-card">
              <h2>確認訂單</h2>
              <dl className="co-info">
                <div><dt>收件人</dt><dd>{f.recipient}・{f.phone}</dd></div>
                <div><dt>{SHIP_METHODS[ship].label}</dt><dd>{address}</dd></div>
                {f.note && <div><dt>備註</dt><dd>{f.note}</dd></div>}
              </dl>
              <p className="muted co-hint">按下「建立訂單」後會先保留庫存，30 分鐘內完成付款即可。</p>
              <div className="co-act"><Btn tone="ghost" onClick={() => setStep(0)}>← 修改資料</Btn><Btn tone="primary" size="lg" onClick={create} disabled={busy}>{busy ? '建立中…' : `建立訂單・${money(v.total)}`}</Btn></div>
            </section>
          )}
          {step === 2 && order && (
            <section className="px-box co-card pay-card">
              <h2>付款</h2>
              <p>訂單 <b>{order.no}</b> 已建立，應付 <b className="pay-amt">{money(order.total)}</b></p>
              <div className="fake-card" aria-hidden>
                <span className="fc-chip" /><span className="fc-no">TEST CARD</span><span className="fc-name">PIXEL TOY TOWN</span>
              </div>
              <p className="muted co-hint">這是作品集示範網站，沒有串接真實金流，按下按鈕就會模擬付款成功，不會產生任何費用，也不需要輸入卡號。</p>
              <div className="co-act"><Link className="btn btn-ghost" to={`/my/orders/${order.no}`}>稍後再付</Link><Btn tone="gold" size="lg" onClick={pay} disabled={busy}>{busy ? '付款中…' : '模擬付款'}</Btn></div>
            </section>
          )}
          {step === 3 && order && (
            <section className="px-box co-card done-card" role="status">
              <div className="done-burst" aria-hidden>★</div>
              <h2>付款完成！</h2>
              <p>訂單 <b>{order.no}</b> 已付款，我們會盡快出貨。出貨後會在<Link to="/my/notifications">站內通知</Link>告訴你。</p>
              <div className="co-act"><Link className="btn btn-primary" to={`/my/orders/${order.no}`}>查看訂單</Link><Link className="btn btn-ghost" to="/">回地圖繼續逛</Link></div>
            </section>
          )}
        </div>

        {step < 2 && (
          <aside className="px-box co-sum" aria-label="訂單摘要">
            <h2>訂單摘要</h2>
            <ul className="co-lines">
              {v.lines.map((l) => (
                <li key={`${l.product.id}-${l.option?.id ?? 0}`}>
                  <ProductArt art={l.product.art} image={l.product.image} alt="" size="sm" />
                  <span><b>{l.product.name}</b>{l.option && <small>{l.option.label}</small>}<small>{money(l.unit)} × {l.qty}</small></span>
                  <b>{money(l.amount)}</b>
                </li>
              ))}
            </ul>
            <dl className="sum-list">
              <div><dt>商品小計</dt><dd>{money(v.subtotal)}</dd></div>
              <div><dt>運費</dt><dd>{v.shippingFee ? money(v.shippingFee) : '免運'}</dd></div>
              {v.discount > 0 && <div className="disc"><dt>優惠（{v.coupon?.code}）</dt><dd>−{money(v.discount)}</dd></div>}
              <div className="total"><dt>應付金額</dt><dd>{money(v.total)}</dd></div>
            </dl>
          </aside>
        )}
      </div>
    </div>
  )
}
