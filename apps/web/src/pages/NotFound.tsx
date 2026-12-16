// 404：像素風的「迷路了」頁面，皮可帶你回去
import { Link, useLocation } from 'react-router'
import { HALL_INFO, HALLS } from '@ptt/shared'
import { useTitle } from '../lib/hooks'
import { picoUrl } from '../pixel/sprites'

export default function NotFound() {
  useTitle('找不到這一頁')
  const loc = useLocation()
  return (
    <div className="page nf">
      <div className="nf-box" role="alert">
        <p className="nf-code px-title" aria-hidden="true">404</p>
        <img src={picoUrl(6)} alt="" width={96} height={96} className="nf-pico" />
        <h1>這條路好像還沒蓋好</h1>
        <p>皮可找遍了整座城，也沒看到 <code>{loc.pathname}</code>。可能是網址打錯，或這個商品已經下架了。</p>
        <div className="nf-act"><Link className="btn btn-primary" to="/">回到城鎮地圖</Link><Link className="btn btn-ghost" to="/shop">逛全部商品</Link></div>
        <nav className="nf-halls" aria-label="主題館">{HALLS.map((h) => <Link key={h} to={`/hall/${h}`} className={`dot-${h}`}>{HALL_INFO[h].name}</Link>)}</nav>
      </div>
    </div>
  )
}
