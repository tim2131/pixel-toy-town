// 購物車：登入前存在瀏覽器、登入後存在帳號；改數量、移除、選運送方式看運費、優惠碼試算、免運進度條
import { useCallback, useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { FREE_SHIPPING, HALL_INFO, MAX_QTY, SHIP_METHODS, type ProductCard as Card, type ShipMethod } from '@ptt/shared'
import { api, ApiError } from '../lib/api'
import { useTitle } from '../lib/hooks'
import { useSession } from '../lib/session'
import { useToast } from '../lib/toast'
import { guestCart, guestKey } from '../lib/cart'
import { money } from '../lib/format'
import { sfx } from '../lib/sound'
import { Btn, Crumbs, Empty, ErrorBox, Loading, ProductArt, Qty } from '../components/ui'

export interface Line { product: Card; option: { id: number; label: string; priceDelta: number } | null; qty: number; unit: number; amount: number; problem: string | null }
export interface CartView { lines: Line[]; subtotal: number; shippingFee: number; discount: number; total: number; freeShippingGap: number; coupon: { code: string; discount: number; label: string } | null; couponError: string; count: number }

const COUPON_KEY = 'ptt:coupon'
export const savedCoupon = { get: () => { try { return sessionStorage.getItem(COUPON_KEY) ?? '' } catch { return '' } }, set: (c: string) => { try { if (c) sessionStorage.setItem(COUPON_KEY, c); else sessionStorage.removeItem(COUPON_KEY) } catch { /* 忽略 */ } } }

export function guestItems() {
  return Object.entries(guestCart.read()).map(([k, qty]) => { const [p, o] = k.split(':'); return { productId: Number(p), optionId: Number(o) || 0, qty } }).filter((x) => x.productId > 0 && x.qty > 0)
}

export default function Cart() {
  useTitle('購物車')
  const { me, setCart } = useSession()
  const toast = useToast()
  const nav = useNavigate()
  const [ship, setShip] = useState<ShipMethod>('home')
  const [coupon, setCoupon] = useState(savedCoupon.get())
  const [code, setCode] = useState(coupon)
  const [v, setV] = useState<CartView | null>(null)
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)

  const load = useCallback(async () => {
    setErr('')
    try {
      const r = me
        ? await api.get<CartView>('/cart', { ship, coupon })
        : await api.post<CartView>(`/cart/preview?ship=${ship}`, { items: guestItems() })
      setV(r); setCart(r.count)
      if (coupon && r.couponError) { toast({ text: r.couponError, tone: 'err' }); setCoupon(''); savedCoupon.set('') }
    } catch (e) { setErr(e instanceof Error ? e.message : '讀取購物車失敗') }
  }, [me, ship, coupon, setCart, toast])
  useEffect(() => { void load() }, [load])

  const setQty = async (l: Line, qty: number) => {
    setBusy(true)
    try {
      if (me) await api.put('/cart', { productId: l.product.id, optionId: l.option?.id ?? 0, qty })
      else { const g = guestCart.read(); const k = guestKey(l.product.id, l.option?.id ?? 0); if (qty <= 0) delete g[k]; else g[k] = Math.min(MAX_QTY, qty); guestCart.write(g) }
      if (qty <= 0) { sfx('cancel'); toast({ text: `已移除：${l.product.name}`, tone: 'info' }) }
      await load()
    } catch (e) { toast({ text: e instanceof ApiError ? e.message : '更新失敗', tone: 'err' }) }
    finally { setBusy(false) }
  }
  const apply = () => {
    const c = code.trim().toUpperCase()
    if (!me) { toast({ text: '登入後才能使用優惠碼', to: '/login?next=/cart', action: '去登入' }); return }
    setCoupon(c); savedCoupon.set(c)
    if (c) sfx('select')
  }

  if (err) return <div className="page"><ErrorBox message={err} onRetry={load} /></div>
  if (!v) return <div className="page"><Loading /></div>
  const problems = v.lines.filter((l) => l.problem)
  const progress = Math.min(100, (v.subtotal / FREE_SHIPPING) * 100)

  return (
    <div className="page cart-page">
      <Crumbs items={[{ label: '地圖', to: '/' }, { label: '購物車' }]} />
      <h1 className="px-title">購物車 <small className="muted">{v.count} 件</small></h1>
      {!v.lines.length ? (
        <Empty title="購物車是空的" icon="0"><p>去小鎮逛逛，看到喜歡的玩具就放進來吧。</p><div className="empty-act"><Link className="btn" to="/">回地圖</Link><Link className="btn btn-ghost" to="/shop?sale=1">看特價</Link></div></Empty>
      ) : (
        <div className="cart-grid">
          <section aria-label="商品明細" className={busy ? 'is-busy' : ''}>
            {!me && <p className="cart-guest">還沒登入：商品先存在這台裝置，<Link to="/login?next=/cart">登入</Link>後會自動合併到帳號。</p>}
            {problems.length > 0 && <p className="cart-warn" role="alert">有 {problems.length} 項商品需要調整才能結帳（售完、庫存不足或規格停售）。</p>}
            <ul className="cart-lines">
              {v.lines.map((l) => (
                <li key={`${l.product.id}-${l.option?.id ?? 0}`} className={`cart-line hall-${l.product.hall}${l.problem ? ' bad' : ''}`}>
                  <Link to={`/p/${l.product.id}`} className="cl-art" tabIndex={-1} aria-hidden><ProductArt art={l.product.art} image={l.product.image} alt="" size="sm" /></Link>
                  <div className="cl-info">
                    <small>{HALL_INFO[l.product.hall].name}・{l.product.series}</small>
                    <Link to={`/p/${l.product.id}`} className="cl-name">{l.product.name}</Link>
                    {l.option && <span className="cl-opt">規格：{l.option.label}</span>}
                    {l.product.badge === 'preorder' && <span className="cl-opt">預購・{l.product.releaseAt ?? ''} 發售</span>}
                    {l.problem && <span className="cl-problem">{l.problem}</span>}
                  </div>
                  <div className="cl-price">{l.product.salePrice && <s>{money(l.product.price + (l.option?.priceDelta ?? 0))}</s>}<b>{money(l.unit)}</b></div>
                  <Qty value={l.qty} onChange={(n) => void setQty(l, n)} label={`${l.product.name} 數量`} />
                  <b className="cl-amount">{money(l.amount)}</b>
                  <button type="button" className="cl-del" onClick={() => void setQty(l, 0)} aria-label={`移除 ${l.product.name}`}>✕</button>
                </li>
              ))}
            </ul>
          </section>

          <aside className="cart-sum px-box" aria-label="金額">
            <div className="free-bar" aria-label={v.freeShippingGap ? `再買 ${money(v.freeShippingGap)} 免運` : '已達免運'}>
              <p>{v.freeShippingGap ? <>再買 <b>{money(v.freeShippingGap)}</b> 就免運！</> : <b>★ 已達免運門檻 ★</b>}</p>
              <span className="fb-track"><i style={{ width: `${progress}%` }} /></span>
            </div>
            <fieldset className="ship-pick"><legend>運送方式</legend>
              {(Object.keys(SHIP_METHODS) as ShipMethod[]).map((m) => (
                <label key={m} className={ship === m ? 'on' : ''}><input type="radio" name="ship" checked={ship === m} onChange={() => setShip(m)} />{SHIP_METHODS[m].label}<small>{money(SHIP_METHODS[m].fee)}</small></label>
              ))}
            </fieldset>
            <form className="coupon-row" onSubmit={(e) => { e.preventDefault(); apply() }}>
              <label className="sr-only" htmlFor="coupon">優惠碼</label>
              <input id="coupon" className="input" placeholder="優惠碼，例如 WELCOME100" value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} maxLength={20} autoCapitalize="characters" />
              <button type="submit" className="btn btn-ghost">套用</button>
            </form>
            {v.coupon && <p className="coupon-ok">✓ {v.coupon.code}：{v.coupon.label} <button type="button" className="linkish" onClick={() => { setCoupon(''); setCode(''); savedCoupon.set('') }}>取消</button></p>}
            <dl className="sum-list">
              <div><dt>商品小計</dt><dd>{money(v.subtotal)}</dd></div>
              <div><dt>運費</dt><dd>{v.shippingFee ? money(v.shippingFee) : '免運'}</dd></div>
              {v.discount > 0 && <div className="disc"><dt>優惠折抵</dt><dd>−{money(v.discount)}</dd></div>}
              <div className="total"><dt>應付金額</dt><dd>{money(v.total)}</dd></div>
            </dl>
            <Btn tone="primary" size="lg" block disabled={problems.length > 0} onClick={() => nav(me ? `/checkout?ship=${ship}` : '/login?next=/checkout')}>{me ? '前往結帳' : '登入並結帳'}</Btn>
            <Link to="/shop" className="cart-more">← 繼續逛逛</Link>
          </aside>
        </div>
      )}
    </div>
  )
}
