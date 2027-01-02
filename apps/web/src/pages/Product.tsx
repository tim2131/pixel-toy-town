// 商品頁：試玩台、價格（特價刪除線）、規格選項、數量、加入購物車、收藏、到貨通知、規格表、評價、相關商品
import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import { Link, useLocation, useParams } from 'react-router'
import {
  BADGES, FREE_SHIPPING, HALL_INFO, MAX_QTY, priceOf, typeName,
  type ProductCard as Card, type ProductDetail, type ProductOption, type Review,
} from '@ptt/shared'
import '../halls/fonts'
import { api, ApiError } from '../lib/api'
import { useFetch, useTitle } from '../lib/hooks'
import { useSession } from '../lib/session'
import { useToast } from '../lib/toast'
import { useAddToCart } from '../lib/cart'
import { money, ymd } from '../lib/format'
import { artUrl } from '../pixel/art'
import { useHallTheme } from '../components/Layout'
import { Btn, Crumbs, Empty, ErrorBox, Gone, Loading, Price, ProductCard, Qty, StatBar, Stars, stockLabel, Tags } from '../components/ui'
import { ToyStage } from '../halls/ToyStage'
import NotFound from './NotFound'

export default function Product() {
  const { id = '' } = useParams()
  const pid = Number(id)
  const r = useFetch(() => api.get<{ product: ProductDetail; related: Card[] }>(`/products/${pid}`), [pid])
  if (!Number.isInteger(pid) || pid <= 0) return <NotFound />
  if (r.notFound) return <Gone title="找不到這個商品"><p>可能已經下架，或網址打錯了。</p><div className="empty-act"><Link className="btn" to="/shop">看全部商品</Link><Link className="btn btn-ghost" to="/">回地圖</Link></div></Gone>
  if (r.error) return <div className="page"><ErrorBox message={r.error} onRetry={r.reload} /></div>
  if (!r.data) return <div className="page"><Loading /></div>
  return <ProductView key={pid} p={r.data.product} related={r.data.related} reload={r.reload} />
}

function specText(v: string | number | boolean, unit?: string) {
  if (typeof v === 'boolean') return v ? '是' : '否'
  return unit ? `${v} ${unit}` : String(v)
}

function ProductView({ p, related, reload }: { p: ProductDetail; related: Card[]; reload: () => void }) {
  useTitle(p.name)
  useHallTheme(p.hall)
  const { me } = useSession()
  const toast = useToast()
  const add = useAddToCart()
  const loc = useLocation()
  const info = HALL_INFO[p.hall]
  const opts = p.options
  const firstOk = opts.find((o) => o.stock > 0 || p.badge === 'preorder')
  const [optId, setOptId] = useState<number>(firstOk?.id ?? 0)
  const opt: ProductOption | undefined = opts.find((o) => o.id === optId)
  const [qty, setQty] = useState(1)
  const [fav, setFav] = useState(!!p.favorite)
  const [alert, setAlert] = useState(!!p.alert)
  const [busy, setBusy] = useState(false)
  const btn = useRef<HTMLButtonElement>(null)
  const buyRef = useRef<HTMLDivElement>(null)

  const preorder = p.badge === 'preorder'
  const stock = opt ? opt.stock : p.stock
  const out = !preorder && (opts.length ? opts.every((o) => o.stock <= 0) : p.stock <= 0)
  const optOut = !preorder && !!opt && opt.stock <= 0
  const unit = priceOf(p) + (opt?.priceDelta ?? 0)
  const maxQty = preorder ? MAX_QTY : Math.max(1, Math.min(MAX_QTY, stock))
  const st = stockLabel({ stock, badge: p.badge })
  const tdef = p.typeInfo
  const tname = typeName(tdef ? [tdef] : undefined, p.type)
  // 尺寸、材質、年齡另外有固定欄位，分類欄位又填一次時只列一次
  const fixed = [p.size && '尺寸', p.material && '材質', p.age && '建議年齡']
  const specs = (tdef?.fields ?? []).filter((f) => p.specs[f.key] !== undefined && p.specs[f.key] !== '' && !fixed.includes(f.label))
  const img = p.image ?? artUrl(p.art, 2)

  useEffect(() => { if (loc.hash === '#buy') buyRef.current?.scrollIntoView({ block: 'center' }) }, [loc.hash])
  useEffect(() => { setQty((n) => Math.min(n, maxQty)) }, [maxQty])

  const doAdd = async () => {
    if (opts.length && !opt) { toast({ text: '請先選擇規格', tone: 'err' }); return }
    setBusy(true)
    await add(p, qty, btn.current, img, opt ? { id: opt.id, label: opt.label } : null)
    setBusy(false)
  }
  const toggleFav = async () => {
    if (!me) { toast({ text: '登入後才能收藏喔', to: `/login?next=/p/${p.id}`, action: '去登入' }); return }
    try { await (fav ? api.del(`/favorites/${p.id}`) : api.put(`/favorites/${p.id}`)); setFav(!fav); toast({ text: fav ? '已取消收藏' : '已加入收藏', tone: 'ok' }) }
    catch (e) { toast({ text: (e as Error).message, tone: 'err' }) }
  }
  const toggleAlert = async () => {
    if (!me) { toast({ text: '登入後才能登記到貨通知', to: `/login?next=/p/${p.id}`, action: '去登入' }); return }
    try {
      await (alert ? api.del(`/products/${p.id}/alert`) : api.put(`/products/${p.id}/alert`))
      setAlert(!alert); toast({ text: alert ? '已取消到貨通知' : '補貨時會在站內通知你', tone: 'ok' })
    } catch (e) { toast({ text: (e as Error).message, tone: 'err' }) }
  }

  return (
    <div className={`page product-page hall-${p.hall}`}>
      <Crumbs items={[{ label: '地圖', to: '/' }, { label: info.name, to: `/hall/${p.hall}` }, { label: p.series, to: `/hall/${p.hall}?series=${encodeURIComponent(p.series)}` }, { label: p.name }]} />
      <div className="pd-top">
        <div className="pd-stage">
          <ToyStage hall={p.hall} art={p.art} image={p.image} name={p.name} />
          <div className="pd-stage-tags"><Tags p={p} /></div>
          {p.art.photo && p.image === p.art.photo && <p className="pd-photo-note">示意照片：商品為虛構，照片只示意同類商品的外觀（<Link to="/credits">來源與授權</Link>）</p>}
        </div>

        <div className="pd-info" ref={buyRef} id="buy">
          <p className="pd-kicker"><Link className={`type-chip t-${p.type}`} to={`/shop?type=${p.type}`}>{tname}</Link><Link to={`/hall/${p.hall}`}>{info.name}</Link>・{p.series}<span className="pd-sku">{p.sku}</span></p>
          <h1 className="pd-name">{p.name}</h1>
          <p className="pd-sum">{p.summary}</p>
          {p.reviews > 0 && <a className="pd-rate" href="#reviews"><Stars value={p.rating} count={p.reviews} /></a>}

          <div className="pd-price"><Price p={{ ...p, price: p.price + (opt?.priceDelta ?? 0), salePrice: p.salePrice === null ? null : p.salePrice + (opt?.priceDelta ?? 0) }} size="lg" showCountdown /></div>
          {preorder && p.releaseAt && <p className="pd-pre">預購商品・預計 <b>{ymd(p.releaseAt)}</b> 發售，到貨後依訂單順序出貨。<Link to="/release">看發售行事曆 ▶</Link></p>}
          {tdef?.note && <p className="pd-note" role="note">{tdef.note}</p>}

          {opts.length > 0 && (
            <fieldset className="pd-opts">
              <legend>選擇規格</legend>
              {opts.map((o) => {
                const dis = !preorder && o.stock <= 0
                return (
                  <label key={o.id} className={`opt${o.id === optId ? ' on' : ''}${dis ? ' dis' : ''}`}>
                    <input type="radio" name="opt" value={o.id} checked={o.id === optId} onChange={() => { setOptId(o.id); setQty(1) }} />
                    <span className="opt-label">{o.label}</span>
                    <span className="opt-meta">
                      {o.priceDelta ? <b>{o.priceDelta > 0 ? '+' : '−'}{money(Math.abs(o.priceDelta)).replace('NT$', '')}</b> : <span>原價</span>}
                      <small>{preorder ? '預購' : o.stock <= 0 ? '已售完' : o.stock <= 5 ? `剩 ${o.stock}` : '現貨'}</small>
                    </span>
                  </label>
                )
              })}
            </fieldset>
          )}

          <div className="pd-buy">
            {!out && !optOut && <div className="pd-qty"><span>數量</span><Qty value={qty} onChange={setQty} max={maxQty} /><span className={`stock stock-${st.tone}`}>{st.text}</span></div>}
            <div className="pd-actions">
              {out || optOut
                ? <Btn tone={alert ? 'ghost' : 'gold'} size="lg" block onClick={toggleAlert}>{alert ? '✓ 已登記到貨通知（點一下取消）' : '已售完・補貨時通知我'}</Btn>
                : <button ref={btn} type="button" className={`btn btn-primary btn-lg btn-block${preorder ? ' btn-long' : ''}`} disabled={busy} onClick={doAdd}>{preorder ? '預購・加入購物車' : '加入購物車'}・{money(unit * qty)}</button>}
              <button type="button" className={`btn btn-ghost btn-lg pd-fav${fav ? ' on' : ''}`} aria-pressed={fav} onClick={toggleFav} aria-label={fav ? '取消收藏' : '加入收藏'}>{fav ? '♥' : '♡'}</button>
            </div>
            <ul className="pd-perks">
              <li>單筆滿 {money(FREE_SHIPPING)} 免運，超商取貨 60 元、宅配 100 元</li>
              <li>收到商品 7 天內可退換（GK 白模拆封後除外），<Link to="/guide#return">退換貨說明</Link></li>
            </ul>
          </div>
        </div>
      </div>

      <div className="pd-body">
        <section className="pd-sec pd-desc" aria-labelledby="pd-desc">
          <h2 id="pd-desc" className="px-title">商品介紹</h2>
          {p.description.split('\n').filter(Boolean).map((t, i) => <p key={i}>{t}</p>)}
        </section>
        <section className="pd-sec pd-spec" aria-labelledby="pd-spec">
          <h2 id="pd-spec" className="px-title">規格</h2>
          <table className="spec-table">
            <tbody>
              <tr><th>類型</th><td>{tname}</td></tr>
              {specs.map((f) => <tr key={f.key}><th>{f.label}</th><td>{specText(p.specs[f.key], f.unit)}</td></tr>)}
              {p.customSpecs.map(([k, v], i) => <tr key={`c${i}`}><th>{k}</th><td>{v}</td></tr>)}
              {p.size && <tr><th>尺寸</th><td>{p.size}</td></tr>}
              {p.material && <tr><th>材質</th><td>{p.material}</td></tr>}
              {p.age && <tr><th>建議年齡</th><td>{p.age}</td></tr>}
              {p.releaseAt && <tr><th>發售日</th><td>{ymd(p.releaseAt)}</td></tr>}
              {p.badge && <tr><th>標籤</th><td>{BADGES[p.badge as keyof typeof BADGES]}</td></tr>}
            </tbody>
          </table>
          {info.stats.length > 0 && (
            <div className="pd-stats">
              <h3>玩具數值</h3>
              {info.stats.map((s) => {
                const v = p.stats[s.k]
                if (v === undefined) return null
                return s.max ? <StatBar key={s.k} label={s.label} value={Number(v)} max={s.max} /> : <div key={s.k} className="stat"><span className="stat-label">{s.label}</span><b>{v}{s.unit ?? ''}</b></div>
              })}
            </div>
          )}
        </section>
      </div>

      <Reviews p={p} onChange={reload} />

      {related.length > 0 && (
        <section className="pd-related" aria-labelledby="pd-rel">
          <div className="sec-head"><h2 id="pd-rel" className="px-title">同館推薦</h2><Link to={`/hall/${p.hall}`} className="sec-more">逛{info.name} ▶</Link></div>
          <div className="p-grid">{related.map((c) => <ProductCard key={c.id} p={c} compact />)}</div>
        </section>
      )}

      {/* 手機：底部固定的購買列，捲到下面也能直接加入購物車 */}
      <div className="pd-sticky" aria-hidden={false}>
        <span className="pd-sticky-price">{money(unit)}{opt && <small>{opt.label}</small>}</span>
        {out || optOut
          ? <button type="button" className="btn btn-gold" onClick={toggleAlert}>{alert ? '已登記通知' : '到貨通知我'}</button>
          : <button type="button" className="btn btn-primary" onClick={() => { if (opts.length && !opt) buyRef.current?.scrollIntoView({ block: 'center' }); else void doAdd() }}>{preorder ? '預購' : '加入購物車'}</button>}
      </div>
    </div>
  )
}

function Reviews({ p, onChange }: { p: ProductDetail; onChange: () => void }) {
  const { me } = useSession()
  const toast = useToast()
  const r = useFetch(() => api.get<{ data: Review[]; dist: number[] }>(`/products/${p.id}/reviews`), [p.id, me?.email])
  const mine = r.data?.data.find((x) => x.mine)
  const [edit, setEdit] = useState(false)
  const [rating, setRating] = useState(0)
  const [text, setText] = useState('')
  const [err, setErr] = useState('')
  const total = useMemo(() => r.data?.dist.reduce((a, b) => a + b, 0) ?? 0, [r.data])

  const open = () => { setRating(mine?.rating ?? 5); setText(mine?.body ?? ''); setErr(''); setEdit(true) }
  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (!rating) { setErr('請選擇星數'); return }
    try { await api.put(`/products/${p.id}/review`, { rating, body: text }); setEdit(false); toast({ text: '謝謝你的評價！', tone: 'ok' }); r.reload(); onChange() }
    catch (e2) { setErr(e2 instanceof ApiError ? e2.message : '送出失敗') }
  }
  const remove = async () => { await api.del(`/products/${p.id}/review`); setEdit(false); r.reload(); onChange() }

  return (
    <section className="pd-sec pd-reviews" id="reviews" aria-labelledby="pd-rev">
      <div className="sec-head"><h2 id="pd-rev" className="px-title">玩家評價</h2></div>
      {r.loading && !r.data && <Loading />}
      {r.data && (
        <div className="rv-wrap">
          <div className="rv-sum px-box">
            {total ? <><b className="rv-avg">{p.rating.toFixed(1)}</b><Stars value={p.rating} /><small>{total} 則評價</small></> : <b className="rv-none">還沒有評價</b>}
            <ul className="rv-dist">
              {r.data.dist.map((n, i) => <li key={i}><span>{5 - i} ★</span><i><em style={{ width: total ? `${(n / total) * 100}%` : 0 }} /></i><small>{n}</small></li>)}
            </ul>
            {p.canReview
              ? <Btn tone="gold" block onClick={open}>{mine ? '修改我的評價' : '寫評價'}</Btn>
              : <p className="rv-hint">{me ? '購買過這個商品就可以留下評價。' : <><Link to={`/login?next=/p/${p.id}`}>登入</Link>並購買後可以留下評價。</>}</p>}
          </div>
          <div className="rv-list">
            {edit && (
              <form className="rv-form px-box" onSubmit={submit}>
                <fieldset className="rv-stars-input"><legend>給幾顆星？</legend>
                  {[1, 2, 3, 4, 5].map((s) => <label key={s} className={s <= rating ? 'on' : ''}><input type="radio" name="rating" value={s} checked={rating === s} onChange={() => setRating(s)} /><span aria-hidden>★</span><span className="sr-only">{s} 顆星</span></label>)}
                </fieldset>
                <label className="field"><span className="field-label">心得（選填，最多 400 字）</span><textarea className="input" maxLength={400} value={text} onChange={(e) => setText(e.target.value)} placeholder="做工、尺寸、好不好玩…" /></label>
                {err && <p className="field-error" role="alert">{err}</p>}
                <div className="rv-form-act"><button type="submit" className="btn btn-primary">送出評價</button><Btn tone="ghost" onClick={() => setEdit(false)}>取消</Btn>{mine && <Btn tone="plain" onClick={remove}>刪除我的評價</Btn>}</div>
              </form>
            )}
            {r.data.data.length === 0 && !edit && <Empty title="成為第一個留下評價的玩家吧" icon="★" />}
            {r.data.data.map((x) => (
              <article key={x.id} className={`rv-item${x.mine ? ' mine' : ''}`}>
                <header><Stars value={x.rating} small /><b>{x.name}</b>{x.mine && <span className="tag">我的評價{x.status === 'hidden' ? '・已被隱藏' : ''}</span>}<time dateTime={x.createdAt}>{ymd(x.createdAt)}</time></header>
                {x.body && <p>{x.body}</p>}
              </article>
            ))}
          </div>
        </div>
      )}
    </section>
  )
}
