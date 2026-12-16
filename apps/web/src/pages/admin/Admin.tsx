// 管理後台：左側選單（手機收合）、上方工具列；各功能頁延遲載入
import { lazy, Suspense, useEffect, useState } from 'react'
import { Link, NavLink, Route, Routes, useLocation, useNavigate } from 'react-router'
import { useSession } from '../../lib/session'
import { modePref, useMode } from '../../lib/prefs'
import { LogoMark } from '../../components/Brand'
import { Loading } from '../../components/ui'
import NotFound from '../NotFound'
import Dashboard from './Dashboard'

const Products = lazy(() => import('./Products'))
const ProductForm = lazy(() => import('./ProductForm'))
const Types = lazy(() => import('./Types'))
const Orders = lazy(() => import('./Orders'))
const KujiAdmin = lazy(() => import('./KujiAdmin'))
const Misc = lazy(() => import('./Misc'))

const NAV: [string, string, string?][] = [
  ['', '營運總覽'], ['products', '商品'], ['types', '商品類型'], ['orders', '訂單'], ['kuji', '一番賞'],
  ['coupons', '優惠碼'], ['members', '會員'], ['news', '最新消息'], ['reviews', '評價審核'], ['messages', '客服信箱'], ['logs', '操作紀錄'],
]

export default function Admin() {
  const { me, logout, mode: dataMode } = useSession()
  const mode = useMode()
  const nav = useNavigate()
  const loc = useLocation()
  const [open, setOpen] = useState(false)
  useEffect(() => { setOpen(false) }, [loc.pathname])
  return (
    <div className="admin">
      <a className="skip" href="#a-main">跳到主要內容</a>
      <aside className={`a-side${open ? ' open' : ''}`} aria-label="後台選單">
        <Link to="/admin" className="a-brand"><LogoMark size={34} /><span><b>PIXEL TOY TOWN</b><small>管理後台</small></span></Link>
        <nav>{NAV.map(([to, l]) => <NavLink key={to} to={to ? `/admin/${to}` : '/admin'} end={!to}>{l}</NavLink>)}</nav>
        <div className="a-side-foot">
          <Link to="/">← 回到前台</Link>
          {dataMode === 'demo' && <small>示範資料：每位訪客獨立，隨意操作不影響別人</small>}
        </div>
      </aside>
      {open && <button type="button" className="a-scrim" aria-label="關閉選單" onClick={() => setOpen(false)} />}
      <div className="a-body">
        <header className="a-top">
          <button type="button" className="a-burger" aria-label="開啟選單" aria-expanded={open} onClick={() => setOpen(true)}>☰</button>
          <span className="a-top-title">{NAV.find(([to]) => (to ? loc.pathname.startsWith(`/admin/${to}`) : loc.pathname === '/admin'))?.[1] ?? '管理後台'}</span>
          <button type="button" className="a-icon" onClick={() => modePref.set(mode === 'day' ? 'night' : 'day')} aria-label={mode === 'day' ? '切換成夜間模式' : '切換成日間模式'}>{mode === 'day' ? '☀' : '☾'}</button>
          <span className="a-me"><b>{me?.name}</b><small>店長</small></span>
          <button type="button" className="btn btn-ghost btn-sm" onClick={async () => { await logout(); nav('/') }}>登出</button>
        </header>
        <main id="a-main" className="a-main" tabIndex={-1}>
          <Suspense fallback={<Loading />}>
            <Routes>
              <Route index element={<Dashboard />} />
              <Route path="products" element={<Products />} />
              <Route path="products/new" element={<ProductForm />} />
              <Route path="products/:id" element={<ProductForm />} />
              <Route path="types" element={<Types />} />
              <Route path="orders" element={<Orders />} />
              <Route path="orders/:no" element={<Orders />} />
              <Route path="kuji/*" element={<KujiAdmin />} />
              <Route path=":section" element={<Misc />} />
              <Route path="*" element={<NotFound />} />
            </Routes>
          </Suspense>
        </main>
      </div>
    </div>
  )
}
