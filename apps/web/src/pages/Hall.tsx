// 主題館：開場動畫 → 館內場景頁首 → 系列與篩選 → 商品 → 本館一番賞
import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useLocation, useParams } from 'react-router'
import { BADGES, HALL_INFO, isHall, SORTS, type Hall as HallId, type KujiBox, type Paged, type ProductCard as Card } from '@ptt/shared'
import { api } from '../lib/api'
import { useFetch, useQueryState, useTitle } from '../lib/hooks'
import { useSession } from '../lib/session'
import { useToast } from '../lib/toast'
import { useHallTheme } from '../components/Layout'
import { Crumbs, Empty, ErrorBox, Loading, Pager, ProductCard } from '../components/ui'
import '../halls/fonts'
import { HallIntro, HallScene, shouldPlayIntro } from '../halls/SceneCanvas'
import { PlateIntro, PlateScene, isPlateHall } from '../halls/PlateStage'
import { KujiCard } from '../components/KujiCard'
import { usePico } from '../components/Pico'
import NotFound from './NotFound'

interface HallData { hall: HallId; series: { name: string; count: number }[]; featured: Card[]; priceRange: [number, number]; kuji: KujiBox[] }
const KEYS = ['series', 'q', 'sort', 'sale', 'featured', 'badge', 'instock', 'max'] as const
const BUDGETS = [['', '不限預算'], ['500', '500 元以下'], ['1000', '1,000 元以下'], ['2000', '2,000 元以下']] as const
const stamped = new Set<string>()

export default function Hall() {
  const { hall = '' } = useParams()
  if (!isHall(hall)) return <NotFound />
  return <HallPage key={hall} hall={hall} />
}

function HallPage({ hall }: { hall: HallId }) {
  const info = HALL_INFO[hall]
  useTitle(`${info.name}・${info.place}`)
  useHallTheme(hall)
  const loc = useLocation()
  const { me } = useSession()
  const toast = useToast()
  const pico = usePico()
  const [intro, setIntro] = useState(() => shouldPlayIntro() && !loc.hash)
  const [arrive, setArrive] = useState(false)
  const { q, page, set, clear, active } = useQueryState(KEYS)
  const [kw, setKw] = useState(q.q)
  const listTop = useRef<HTMLDivElement>(null)

  const meta = useFetch(() => api.get<HallData>(`/halls/${hall}`), [hall])
  const list = useFetch(() => api.get<Paged<Card>>('/products', { hall, ...q, page, per: 12 }), [hall, JSON.stringify(q), page])

  // 走進館內蓋章（登入才記錄；同一次瀏覽只送一次）
  useEffect(() => {
    if (!me || stamped.has(hall)) return
    stamped.add(hall)
    api.post<{ isNew: boolean; reward: { code: string } | null }>('/stamps', { code: `hall_${hall}` }).then((r) => {
      if (r.isNew) toast({ text: `蓋到「${info.name}」的章了！`, to: '/my/stamps', action: '集章冊' })
      if (r.isNew && r.reward) toast({ text: `四館集滿！獲得優惠碼 ${r.reward.code}`, to: '/my/stamps', action: '查看' })
    }).catch(() => {})
  }, [me, hall, info.name, toast])

  // 從皮可或連結帶 #kuji 進來時，捲到一番賞區塊
  useEffect(() => { if (loc.hash === '#kuji' && meta.data) document.getElementById('kuji')?.scrollIntoView({ behavior: 'smooth' }) }, [loc.hash, meta.data])

  const go = useCallback((p: number) => { set({ page: p }); listTop.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }) }, [set])
  const toggle = (k: 'sale' | 'featured' | 'instock') => set({ [k]: q[k] ? '' : '1' })
  const d = meta.data
  const kuji = d?.kuji.find((b) => b.status === 'open') ?? d?.kuji[0]

  return (
    <div className={`hall-page hall-${hall}`}>
      {intro && (isPlateHall(hall)
        ? <PlateIntro hall={hall} onDone={() => setIntro(false)} onReveal={() => setArrive(true)} pageReady={!meta.loading && !list.loading} />
        : <HallIntro hall={hall} onDone={() => setIntro(false)} onReveal={() => setArrive(true)} pageReady={!meta.loading && !list.loading} />)}

      <header className={arrive ? 'hall-hero arrive' : 'hall-hero'}>
        {isPlateHall(hall) ? <PlateScene hall={hall} play={arrive || !intro} /> : <HallScene hall={hall} />}
        <div className="hall-hero-inner">
          <Crumbs items={[{ label: '地圖', to: '/' }, { label: info.name }]} />
          <small className="hall-en">{info.en}</small>
          <h1 className="hall-title">{info.name}<span>{info.place}</span></h1>
          <p className="hall-desc">{info.desc}</p>
          <div className="hall-hero-actions">
            {kuji ? <a className="btn btn-gold" href="#kuji">{kuji.left > 0 ? `抽${info.name}一番賞・剩 ${kuji.left} 籤` : `${info.name}一番賞已完抽・看獎項`}</a>
              : meta.loading && <span className="btn btn-gold btn-ph" aria-hidden>抽{info.name}一番賞・剩 00 籤</span>}
            <button type="button" className="btn btn-ghost" onClick={pico.open}>叫皮可幫我挑</button>
          </div>
        </div>
      </header>

      <div className="page hall-body">
        <div className="hall-tools" ref={listTop}>
          <div className="chips" role="group" aria-label="系列">
            <button type="button" className={!q.series ? 'chip on' : 'chip'} aria-pressed={!q.series} onClick={() => set({ series: '' })}>全部<small>{d?.series.reduce((s, x) => s + x.count, 0) ?? ''}</small></button>
            {d?.series.map((s) => (
              <button key={s.name} type="button" className={q.series === s.name ? 'chip on' : 'chip'} aria-pressed={q.series === s.name} onClick={() => set({ series: q.series === s.name ? '' : s.name })}>{s.name}<small>{s.count}</small></button>
            ))}
          </div>
          <div className="filters">
            <div className="toggles" role="group" aria-label="篩選">
              <button type="button" className={q.sale ? 'chip on sale' : 'chip'} aria-pressed={!!q.sale} onClick={() => toggle('sale')}>特價中</button>
              <button type="button" className={q.featured ? 'chip on' : 'chip'} aria-pressed={!!q.featured} onClick={() => toggle('featured')}>★ 主打</button>
              <button type="button" className={q.badge === 'new' ? 'chip on' : 'chip'} aria-pressed={q.badge === 'new'} onClick={() => set({ badge: q.badge === 'new' ? '' : 'new' })}>{BADGES.new}</button>
              <button type="button" className={q.instock ? 'chip on' : 'chip'} aria-pressed={!!q.instock} onClick={() => toggle('instock')}>有現貨</button>
            </div>
            <form className="hall-search" role="search" onSubmit={(e) => { e.preventDefault(); set({ q: kw.trim() }) }}>
              <label className="sr-only" htmlFor="hall-q">在{info.name}搜尋</label>
              <input id="hall-q" className="input" type="search" placeholder={`在${info.name}搜尋`} value={kw} onChange={(e) => setKw(e.target.value)} />
            </form>
            <label className="sel"><span className="sr-only">預算</span>
              <select className="input" value={q.max} onChange={(e) => set({ max: e.target.value })}>{BUDGETS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
            </label>
            <label className="sel"><span className="sr-only">排序</span>
              <select className="input" value={q.sort || 'hot'} onChange={(e) => set({ sort: e.target.value === 'hot' ? '' : e.target.value })}>{Object.entries(SORTS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
            </label>
          </div>
          <div className="result-line" aria-live="polite">
            {list.data && <span>共 <b>{list.data.total}</b> 件{q.q && <>・關鍵字「{q.q}」</>}</span>}
            {active > 0 && <button type="button" className="btn btn-plain btn-sm" onClick={() => { clear(); setKw('') }}>清除全部條件 ✕</button>}
          </div>
        </div>

        {list.error && <ErrorBox message={list.error} onRetry={list.reload} />}
        {list.loading && !list.data && <Loading />}
        {list.data && (list.data.data.length
          ? <div className={`p-grid${list.loading ? ' is-loading' : ''}`}>{list.data.data.map((p) => <ProductCard key={p.id} p={p} />)}</div>
          : <Empty title="沒有符合條件的玩具" icon="?"><p>試試看放寬預算、取消篩選，或叫皮可幫你挑。</p><button type="button" className="btn btn-primary" onClick={() => { clear(); setKw('') }}>清除條件</button></Empty>)}
        {list.data && <Pager page={list.data.page} pages={list.data.pages} onPage={go} />}

        <section id="kuji" className="hall-kuji" aria-labelledby="kuji-title">
          <div className="sec-head"><h2 id="kuji-title" className="px-title">{info.name}一番賞</h2><Link to="/kuji" className="sec-more">其他館的一番賞 ▶</Link></div>
          {meta.loading && !d && <Loading />}
          {d && (d.kuji.length ? <div className="kc-grid">{d.kuji.map((b) => <KujiCard key={b.id} box={b} />)}</div> : <Empty title="這一館目前沒有一番賞" icon="✦" />)}
        </section>
      </div>
    </div>
  )
}
