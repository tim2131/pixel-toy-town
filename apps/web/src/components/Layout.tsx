// 全站框架：頂部 HUD（Logo、搜尋、分類、一番賞、音效、會員、購物袋）、手機底部導覽、皮可按鈕、頁尾
import { createContext, useContext, useEffect, useState, type FormEvent } from 'react'
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router'
import { HALL_INFO, HALLS, type Hall } from '@ptt/shared'
import { useSession } from '../lib/session'
import { guestCart } from '../lib/cart'
import { modePref, prefs, useMode, useSoundPref } from '../lib/prefs'
import { LogoMark } from './Brand'
import { sfx } from '../lib/sound'
import { usePico } from './Pico'
import { picoUrl } from '../pixel/sprites'
import { Px } from '../pixel/icons'
import { warmOnKaijuLinks } from '../lib/warm'
import { makeRoom } from '../lib/makeRoom'

/** 目前所在的主題館（決定整站配色）；主題館頁、商品頁、一番賞頁會設定 */
const ThemeCtx = createContext<(h: Hall | null) => void>(() => {})
export const useHallTheme = (h: Hall | null | undefined) => {
  const set = useContext(ThemeCtx)
  useEffect(() => { set(h ?? null); return () => set(null) }, [h, set])
}

function Logo() {
  return (
    <Link to="/" className="logo" aria-label="8 Bit 玩具 首頁">
      <span className="logo-mark" aria-hidden><LogoMark size={40} /></span>
      <span className="logo-text"><b>8 Bit 玩具</b><small>8 BIT TOYS</small></span>
    </Link>
  )
}

function Search({ onDone }: { onDone?: () => void }) {
  const nav = useNavigate()
  const loc = useLocation()
  const [v, setV] = useState(() => new URLSearchParams(loc.search).get('q') ?? '')
  const submit = (e: FormEvent) => { e.preventDefault(); const q = v.trim(); nav(q ? `/shop?q=${encodeURIComponent(q)}` : '/shop'); onDone?.() }
  return (
    <form className="search" role="search" onSubmit={submit}>
      <label className="sr-only" htmlFor="site-search">搜尋玩具</label>
      <input id="site-search" type="search" placeholder="搜尋玩具，例如：怪獸、扭蛋" value={v} onChange={(e) => setV(e.target.value)} enterKeyHint="search" />
      <button type="submit" aria-label="搜尋"><Px name="search" size={18} /></button>
    </form>
  )
}

/** 日夜圖示：太陽（8 道光芒）／彎月，切換時轉一下 */
function ModeIcon({ mode }: { mode: 'day' | 'night' }) {
  return (
    <svg className="mode-ico" viewBox="0 0 24 24" aria-hidden key={mode}>
      {mode === 'day'
        ? <g fill="currentColor"><circle cx="12" cy="12" r="5" />{Array.from({ length: 8 }, (_, i) => <rect key={i} x="11" y="1" width="2" height="4" rx="1" transform={`rotate(${i * 45} 12 12)`} />)}</g>
        : <path fill="currentColor" d="M15.5 2.5a9.5 9.5 0 1 0 6 16.8A8 8 0 0 1 15.5 2.5z" />}
    </svg>
  )
}

export function Layout() {
  const { me, cart, setCart, unread } = useSession()
  const sound = useSoundPref()
  const mode = useMode()
  const pico = usePico()
  useEffect(() => makeRoom('.pico-fab'), []) // 皮可按鈕不壓到內容
  const loc = useLocation()
  const [hall, setHall] = useState<Hall | null>(null)
  const [menu, setMenu] = useState(false)
  const [searchOpen, setSearchOpen] = useState(false)
  const isHome = loc.pathname === '/'

  // 未登入時，購物袋顯示瀏覽器裡暫存的件數
  useEffect(() => { if (!me) setCart(guestCart.count()) }, [me, setCart])
  // 滑到任何「怪獸館」連結就先暖身（下載館頁程式與開場影格），第一次進館不用等
  useEffect(() => warmOnKaijuLinks(), [])
  useEffect(() => { setMenu(false); setSearchOpen(false) }, [loc.pathname])

  return (
    <ThemeCtx.Provider value={setHall}>
      <div className={`app theme-${hall ?? 'town'}${isHome ? ' is-home' : ''}`}>
        <a className="skip" href="#main">跳到主要內容</a>
        <header className="hud">
          <div className="hud-inner">
            <Logo />
            <nav className="hud-nav" aria-label="主要分類">
              <div className={`hud-halls${menu ? ' open' : ''}`}>
                <button type="button" className="hud-link" aria-expanded={menu} onClick={() => { sfx('select'); setMenu((m) => !m) }}>主題館 ▾</button>
                <ul className="hud-menu px-box" hidden={!menu}>
                  {HALLS.map((h) => <li key={h}><Link to={`/hall/${h}`} className={`hall-dot dot-${h}`}><b>{HALL_INFO[h].name}</b><small>{HALL_INFO[h].place}</small></Link></li>)}
                  <li className="hud-menu-all"><Link to="/halls">四館一次看 ▶</Link></li>
                </ul>
              </div>
              <NavLink to="/kuji" className="hud-link">一番賞</NavLink>
              <Link to="/shop" className={`hud-link${loc.pathname === "/shop" && !new URLSearchParams(loc.search).has("sale") ? " active" : ""}`}>全部商品</Link>
              <Link to="/shop?sale=1" className={`hud-link hud-sale${loc.pathname === "/shop" && new URLSearchParams(loc.search).has("sale") ? " active" : ""}`}>特價</Link>
            </nav>
            <div className="hud-search"><Search /></div>
            <div className="hud-tools">
              <button type="button" className="hud-icon hud-search-btn" aria-label="搜尋" aria-expanded={searchOpen} onClick={() => setSearchOpen((s) => !s)}><Px name="search" /></button>
              <button type="button" className={`hud-icon${sound ? ' on' : ''}`} aria-pressed={sound} aria-label={sound ? '關閉音效' : '開啟 8-bit 音效'} title={sound ? '音效：開' : '音效：關'}
                onClick={() => { prefs.setSound(!sound); if (!sound) setTimeout(() => sfx('coin'), 30) }}><Px name={sound ? 'sound' : 'mute'} /></button>
              <button type="button" className="hud-icon mode-btn" aria-label={mode === 'day' ? '切換成夜間模式' : '切換成日間模式'} title={mode === 'day' ? '日間模式' : '夜間模式'}
                onClick={() => { sfx('select'); modePref.set(mode === 'day' ? 'night' : 'day') }}><ModeIcon mode={mode} /></button>
              {me
                ? <Link to={me.role === 'admin' ? '/admin' : '/my'} className="hud-icon hud-me" aria-label={`${me.role === 'admin' ? '管理後台' : '會員中心'}${unread ? `，${unread} 則未讀通知` : ''}`}><span>{me.name.slice(0, 1)}</span>{unread > 0 && <b className="hud-count">{unread > 9 ? '9+' : unread}</b>}</Link>
                : <Link to="/login" className="hud-link hud-login">登入</Link>}
              <Link to="/cart" className="hud-icon hud-cart" data-cart-target aria-label={`購物車，${cart} 件`}>
                <Px name="bag" />{cart > 0 && <b className="hud-count">{cart > 99 ? '99+' : cart}</b>}
              </Link>
            </div>
          </div>
          {searchOpen && <div className="hud-search-row"><Search onDone={() => setSearchOpen(false)} /></div>}
        </header>

        <main id="main" tabIndex={-1}><Outlet /></main>

        {!isHome && (
          <footer className="foot">
            <div className="foot-inner">
              <div><Logo /><p>走進每一棟樓，都是一個玩具世界。</p></div>
              <nav aria-label="頁尾連結">
                <b>逛逛</b><Link to="/halls">直接進館</Link>{HALLS.map((h) => <Link key={h} to={`/hall/${h}`}>{HALL_INFO[h].name}</Link>)}<Link to="/kuji">一番賞</Link>
              </nav>
              <nav aria-label="會員">
                <b>會員</b><Link to="/my/orders">我的訂單</Link><Link to="/my/prizes">賞品櫃</Link><Link to="/my/stamps">集章冊</Link><Link to="/cart">購物車</Link>
              </nav>
              <nav aria-label="資訊">
                <b>資訊</b><Link to="/news">最新消息</Link><Link to="/release">發售行事曆</Link><Link to="/kuji-rules">一番賞規則</Link><Link to="/guide">購物指南</Link>
              </nav>
              <nav aria-label="客服">
                <b>客服</b><Link to="/faq">常見問題</Link><Link to="/contact">聯絡我們</Link><Link to="/about">關於我們</Link><Link to="/privacy">隱私權政策</Link><Link to="/terms">服務條款</Link><Link to="/credits">素材來源</Link>
              </nav>
              <p className="foot-note">作品集示範網站：商品、角色與品牌皆為原創虛構，付款為模擬流程，不會產生任何費用。商品示意照片來自 Unsplash 與 Wikimedia Commons 的免費授權素材，作者與授權見<Link to="/credits">素材來源</Link>。</p>
              <p className="foot-note">怪獸館的荒頸獸改作自 3D 模型〈<a href="https://sketchfab.com/3d-models/tyrant-king-tyrannosaurus-6465a297fa784598adc49f6e0042d449" target="_blank" rel="noopener noreferrer">Tyrant King - Tyrannosaurus</a>〉by Marcel Schanz 與〈<a href="https://sketchfab.com/3d-models/muscular-lizardman-a4daa89bdf204a9cb04f23b18fa1e0c9" target="_blank" rel="noopener noreferrer">Muscular Lizardman</a>〉by Roch（手臂），皆為 <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener noreferrer">CC BY 4.0</a>（改成巨獸體型、移植手臂、加上背棘與白眼，重新綁定動畫與打光）。</p>
            </div>
          </footer>
        )}

        <button type="button" className="pico-fab" onClick={pico.open} aria-label="叫出導覽精靈皮可，幫你快速找到想逛的地方">
          <img src={picoUrl(4)} alt="" width={48} height={48} /><span>皮可帶路</span>
        </button>

        <nav className="tabbar" aria-label="手機導覽">
          <NavLink to="/" end><Px name="home" />地圖</NavLink>
          <NavLink to="/shop"><Px name="grid" />分類</NavLink>
          <NavLink to="/kuji"><Px name="ticket" />一番賞</NavLink>
          <NavLink to="/cart" data-cart-target><Px name="bag" />購物車{cart > 0 && <b className="tab-count">{cart > 99 ? '99+' : cart}</b>}</NavLink>
          <NavLink to={me ? (me.role === 'admin' ? '/admin' : '/my') : '/login'}><Px name="user" />{me ? '會員' : '登入'}</NavLink>
        </nav>
      </div>
    </ThemeCtx.Provider>
  )
}
