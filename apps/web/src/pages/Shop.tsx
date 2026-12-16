// 全部商品：搜尋、主題館、商品類型、特價／主打／新品／有現貨、預算、排序；條件都寫在網址上，可以分享與上一頁
import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router'
import { BADGES, HALL_INFO, HALLS, SORTS, TYPE_FAMILIES, typeName, type Paged, type ProductCard as Card, type TypeFamily } from '@ptt/shared'
import { useTypes } from '../lib/types'
import { api } from '../lib/api'
import { useFetch, useQueryState, useTitle } from '../lib/hooks'
import { Crumbs, Empty, ErrorBox, Loading, Pager, ProductCard } from '../components/ui'
import { usePico } from '../components/Pico'

const KEYS = ['q', 'hall', 'type', 'sale', 'featured', 'badge', 'instock', 'max', 'sort'] as const
const BUDGETS = [['', '不限預算'], ['500', '500 元以下'], ['1000', '1,000 元以下'], ['2000', '2,000 元以下'], ['5000', '5,000 元以下']] as const

export default function Shop() {
  const { q, page, set, clear, active } = useQueryState(KEYS)
  const pico = usePico()
  const types = useTypes().filter((t) => (t.count ?? 1) > 0)
  const [kw, setKw] = useState(q.q)
  const top = useRef<HTMLDivElement>(null)
  useEffect(() => { setKw(q.q) }, [q.q])
  const title = q.sale ? '特價中' : q.q ? `搜尋「${q.q}」` : q.type ? typeName(types, q.type) : '全部商品'
  useTitle(title)
  const list = useFetch(() => api.get<Paged<Card>>('/products', { ...q, page, per: 16 }), [JSON.stringify(q), page])
  const toggle = (k: 'sale' | 'featured' | 'instock') => set({ [k]: q[k] ? '' : '1' })

  return (
    <div className="page shop-page">
      <Crumbs items={[{ label: '地圖', to: '/' }, { label: title }]} />
      <header className="shop-head">
        <h1 className="px-title">{title}</h1>
        <p className="muted">四館所有玩具一次看。想用走的？回<Link to="/">地圖</Link>走進主題館；不知道挑什麼，<button type="button" className="linkish" onClick={pico.open}>叫皮可幫忙</button>。</p>
      </header>

      <div className="shop-layout">
        <aside className="shop-side" aria-label="篩選條件">
          <form className="hall-search" role="search" onSubmit={(e) => { e.preventDefault(); set({ q: kw.trim() }) }}>
            <label className="sr-only" htmlFor="shop-q">搜尋商品</label>
            <input id="shop-q" className="input" type="search" placeholder="名稱、系列、關鍵字" value={kw} onChange={(e) => setKw(e.target.value)} enterKeyHint="search" />
          </form>
          <fieldset className="side-group"><legend>主題館</legend>
            <div className="chips">
              <button type="button" className={!q.hall ? 'chip on' : 'chip'} aria-pressed={!q.hall} onClick={() => set({ hall: '' })}>全部</button>
              {HALLS.map((h) => <button key={h} type="button" className={q.hall === h ? 'chip on' : 'chip'} aria-pressed={q.hall === h} onClick={() => set({ hall: q.hall === h ? '' : h })}>{HALL_INFO[h].name}</button>)}
            </div>
          </fieldset>
          <fieldset className="side-group"><legend>商品類型</legend>
            <div className="chips">
              <button type="button" className={!q.type ? 'chip on' : 'chip'} aria-pressed={!q.type} onClick={() => set({ type: '' })}>全部</button>
              {(Object.keys(TYPE_FAMILIES) as TypeFamily[]).flatMap((f) => types.filter((t) => t.family === f)).map((t) => (
                <button key={t.code} type="button" className={q.type === t.code ? 'chip on' : 'chip'} aria-pressed={q.type === t.code} onClick={() => set({ type: q.type === t.code ? '' : t.code })}>{t.name}{t.count !== undefined && <small>{t.count}</small>}</button>
              ))}
            </div>
          </fieldset>
          <fieldset className="side-group"><legend>篩選</legend>
            <div className="chips">
              <button type="button" className={q.sale ? 'chip on sale' : 'chip'} aria-pressed={!!q.sale} onClick={() => toggle('sale')}>特價中</button>
              <button type="button" className={q.featured ? 'chip on' : 'chip'} aria-pressed={!!q.featured} onClick={() => toggle('featured')}>★ 主打</button>
              {(['new', 'preorder', 'limited'] as const).map((b) => <button key={b} type="button" className={q.badge === b ? 'chip on' : 'chip'} aria-pressed={q.badge === b} onClick={() => set({ badge: q.badge === b ? '' : b })}>{BADGES[b]}</button>)}
              <button type="button" className={q.instock ? 'chip on' : 'chip'} aria-pressed={!!q.instock} onClick={() => toggle('instock')}>有現貨</button>
            </div>
          </fieldset>
          <div className="side-row">
            <label className="sel"><span className="sr-only">預算</span><select className="input" value={q.max} onChange={(e) => set({ max: e.target.value })}>{BUDGETS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>
            <label className="sel"><span className="sr-only">排序</span><select className="input" value={q.sort || 'hot'} onChange={(e) => set({ sort: e.target.value === 'hot' ? '' : e.target.value })}>{Object.entries(SORTS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>
          </div>
          {active > 0 && <button type="button" className="btn btn-plain btn-sm" onClick={() => { clear(); setKw('') }}>清除全部條件 ✕</button>}
        </aside>

        <div className="shop-main" ref={top}>
          <div className="result-line" aria-live="polite">{list.data && <span>共 <b>{list.data.total}</b> 件</span>}</div>
          {list.error && <ErrorBox message={list.error} onRetry={list.reload} />}
          {list.loading && !list.data && <Loading />}
          {list.data && (list.data.data.length
            ? <div className={`p-grid${list.loading ? ' is-loading' : ''}`}>{list.data.data.map((p) => <ProductCard key={p.id} p={p} />)}</div>
            : <Empty title="找不到符合的玩具" icon="?"><p>換個關鍵字、放寬預算，或清除篩選條件。</p><button type="button" className="btn" onClick={() => { clear(); setKw('') }}>清除條件</button></Empty>)}
          {list.data && <Pager page={list.data.page} pages={list.data.pages} onPage={(n) => { set({ page: n }); top.current?.scrollIntoView({ behavior: 'smooth' }) }} />}
        </div>
      </div>
    </div>
  )
}
