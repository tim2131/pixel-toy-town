// 首頁：可以玩的像素街道＋「不玩也能逛」的四館入口、一番賞、主打與特價
import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router'
import { HALL_INFO, type Hall, type KujiBox, type ProductCard as Card } from '@ptt/shared'
import { Town } from '../map/Town'
import { api } from '../lib/api'
import { useFetch } from '../lib/hooks'
import { useGo } from '../components/Transition'
import { HALL_COLOR } from '../components/Pico'
import { ErrorBox, Loading, ProductCard } from '../components/ui'
import { HallIcon } from '../halls/HallIcon'
import { money } from '../lib/format'

interface HomeData { halls: { hall: Hall; count: number; sale: number }[]; featured: Card[]; sale: Card[]; kuji: KujiBox[] }

export default function Home() {
  const go = useGo()
  const { data, error, loading, reload } = useFetch(() => api.get<HomeData>('/home'), [])
  useEffect(() => { document.title = '8 Bit 玩具｜走進像素小鎮逛玩具' }, [])
  // 「直接進館」預設收起來：按地圖上的「直接進館」才展開並捲過去
  const [quick, setQuick] = useState(false)
  const quickRef = useRef<HTMLElement>(null)
  const openQuick = () => { setQuick(true); requestAnimationFrame(() => quickRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })) }
  // 還沒按「直接進館」時，首頁只有滿版的遊戲畫面（頁尾也先藏起來，不會捲到下面）
  useEffect(() => { document.body.classList.toggle('home-game', !quick); return () => document.body.classList.remove('home-game') }, [quick])

  return (
    <div className="home">
      <h1 className="sr-only">8 Bit 玩具：操控人偶走進主題館逛玩具</h1>
      <Town onQuick={openQuick} />

      <section ref={quickRef} className="home-sec home-quick" aria-labelledby="h-halls" hidden={!quick}>
        <div className="sec-head"><h2 id="h-halls" className="px-title">直接進館</h2><p>不想走路？點一下就傳送過去。</p></div>
        <div className="hall-cards">
          {(data?.halls ?? (['kaiju', 'mecha', 'space', 'gacha'] as Hall[]).map((h) => ({ hall: h, count: 0, sale: 0 }))).map((h) => (
            <button key={h.hall} type="button" className={`hall-card hall-${h.hall}`}
              onClick={() => go(`/hall/${h.hall}`, { label: `${HALL_INFO[h.hall].name}・${HALL_INFO[h.hall].place}`, sub: HALL_INFO[h.hall].en, color: HALL_COLOR[h.hall] })}>
              <HallIcon hall={h.hall} />
              <span className="hall-card-text">
                <small>{HALL_INFO[h.hall].en}</small>
                <b>{HALL_INFO[h.hall].name}<em>・{HALL_INFO[h.hall].place}</em></b>
                <span>{HALL_INFO[h.hall].desc}</span>
                <span className="hall-card-meta">{h.count} 件商品{h.sale > 0 && <i>{h.sale} 件特價中</i>}</span>
              </span>
              <span className="hall-card-go" aria-hidden>▶</span>
            </button>
          ))}
        </div>
      </section>

      {quick && loading && !data && <Loading />}
      {quick && error && <ErrorBox message={error} onRetry={reload} />}
      {quick && data && (
        <>
          <section className="home-sec" aria-labelledby="h-kuji">
            <div className="sec-head"><h2 id="h-kuji" className="px-title">一番賞・開抽中</h2><Link to="/kuji" className="sec-more">全部一番賞 ▶</Link></div>
            <div className="kuji-strip">
              {data.kuji.filter((k) => k.status === 'open').map((k) => (
                <Link key={k.id} to={`/kuji/${k.id}`} className={`kuji-mini hall-${k.hall}`}>
                  <small>{HALL_INFO[k.hall].name}</small><b>{k.name}</b>
                  <span className="kuji-mini-bar" aria-hidden><i style={{ width: `${(k.left / k.total) * 100}%` }} /></span>
                  <span className="kuji-mini-meta">剩 <strong>{k.left}</strong> / {k.total} 籤・每抽 {money(k.price)}</span>
                  <span className="kuji-mini-a">{k.prizes.filter((p) => p.tier === 'A' && p.qtyLeft > 0).length ? 'A 賞還在！' : 'A 賞已抽出'}</span>
                </Link>
              ))}
            </div>
          </section>

          {data.sale.length > 0 && (
            <section className="home-sec" aria-labelledby="h-sale">
              <div className="sec-head"><h2 id="h-sale" className="px-title sale-title">限時特價</h2><Link to="/shop?sale=1" className="sec-more">看全部特價 ▶</Link></div>
              <div className="p-grid">{data.sale.slice(0, 4).map((p) => <ProductCard key={p.id} p={p} />)}</div>
            </section>
          )}

          <section className="home-sec" aria-labelledby="h-feat">
            <div className="sec-head"><h2 id="h-feat" className="px-title">店長主打</h2><Link to="/shop?featured=1" className="sec-more">更多主打 ▶</Link></div>
            <div className="p-grid">{data.featured.slice(0, 8).map((p) => <ProductCard key={p.id} p={p} />)}</div>
          </section>
        </>
      )}
    </div>
  )
}
