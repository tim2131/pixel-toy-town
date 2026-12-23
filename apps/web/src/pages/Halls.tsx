// 直接進館：不走地圖也能逛的四館入口、開抽中的一番賞、特價與店長主打（獨立一頁，有自己的網址 /halls）
import { Link } from 'react-router'
import { HALL_INFO, HALLS, type Hall, type KujiBox, type ProductCard as Card } from '@ptt/shared'
import { api } from '../lib/api'
import { useFetch, useTitle } from '../lib/hooks'
import { GoLink } from '../components/Transition'
import { HALL_COLOR } from '../components/Pico'
import { Crumbs, ErrorBox, Loading, ProductCard } from '../components/ui'
import { HallIcon } from '../halls/HallIcon'
import { money } from '../lib/format'

interface HomeData { halls: { hall: Hall; count: number; sale: number }[]; featured: Card[]; sale: Card[]; kuji: KujiBox[] }

export default function Halls() {
  useTitle('直接進館')
  const { data, error, loading, reload } = useFetch(() => api.get<HomeData>('/home'), [])
  const open = data?.kuji.filter((k) => k.status === 'open') ?? []

  return (
    <div className="page halls-page">
      <Crumbs items={[{ label: '地圖', to: '/' }, { label: '直接進館' }]} />
      <header className="sec-head halls-head">
        <h1 className="px-title">直接進館</h1>
        <GoLink to="/" className="sec-more">◀ 回小鎮地圖</GoLink>
        <p>不想走路？選一館，直接傳送過去。</p>
      </header>

      <ul className="hall-cards">
        {HALLS.map((h) => {
          const i = HALL_INFO[h], n = data?.halls.find((x) => x.hall === h)
          return (
            <li key={h}>
              <GoLink to={`/hall/${h}`} className={`hall-card hall-${h}`} by={{ label: `${i.name}・${i.place}`, sub: i.en, color: HALL_COLOR[h] }}>
                <span className="hall-card-pic">
                  <img src={`/photos/hall-${h}-1120.webp`} srcSet={`/photos/hall-${h}-560.webp 560w, /photos/hall-${h}-1120.webp 1120w`} sizes="(max-width: 767px) 92vw, 560px" width={1120} height={560} alt="" />
                  {!!n?.sale && <em className="hall-card-sale">{n.sale} 件特價中</em>}
                </span>
                <span className="hall-card-row">
                  <HallIcon hall={h} />
                  <span className="hall-card-text">
                    <small>{i.en}</small>
                    <b>{i.name}<em>{i.place}</em></b>
                    <span>{i.desc}</span>
                  </span>
                  <span className="hall-card-go"><i>{n ? `${n.count} 件商品` : '\u00a0'}</i><b aria-hidden>進館 ▶</b></span>
                </span>
              </GoLink>
            </li>
          )
        })}
      </ul>

      {loading && !data && <Loading />}
      {error && <ErrorBox message={error} onRetry={reload} />}
      {open.length > 0 && (
        <section className="halls-sec" aria-labelledby="h-kuji">
          <div className="sec-head"><h2 id="h-kuji" className="px-title">一番賞・開抽中</h2><Link to="/kuji" className="sec-more">全部一番賞 ▶</Link></div>
          <div className="kuji-strip">
            {open.map((k) => (
              <Link key={k.id} to={`/kuji/${k.id}`} className={`kuji-mini hall-${k.hall}`}>
                <small>{HALL_INFO[k.hall].name}</small><b>{k.name}</b>
                <span className="kuji-mini-bar" aria-hidden><i style={{ width: `${(k.left / k.total) * 100}%` }} /></span>
                <span className="kuji-mini-meta">剩 <strong>{k.left}</strong> / {k.total} 籤・每抽 {money(k.price)}</span>
                <span className="kuji-mini-a">{k.prizes.some((p) => p.tier === 'A' && p.qtyLeft > 0) ? 'A 賞還在！' : 'A 賞已抽出'}</span>
              </Link>
            ))}
          </div>
        </section>
      )}
      {!!data?.sale.length && (
        <section className="halls-sec" aria-labelledby="h-sale">
          <div className="sec-head"><h2 id="h-sale" className="px-title sale-title">限時特價</h2><Link to="/shop?sale=1" className="sec-more">看全部特價 ▶</Link></div>
          <div className="p-grid">{data.sale.slice(0, 4).map((p) => <ProductCard key={p.id} p={p} />)}</div>
        </section>
      )}
      {!!data?.featured.length && (
        <section className="halls-sec" aria-labelledby="h-feat">
          <div className="sec-head"><h2 id="h-feat" className="px-title">店長主打</h2><Link to="/shop?featured=1" className="sec-more">更多主打 ▶</Link></div>
          <div className="p-grid">{data.featured.slice(0, 4).map((p) => <ProductCard key={p.id} p={p} />)}</div>
        </section>
      )}
    </div>
  )
}
