// 一番賞卡片：剩餘籤數進度條、各賞剩餘一覽（抽完的劃掉）、單抽價格與前往抽籤
import { Link } from 'react-router'
import { KUJI_STATUS, tierLabel, type KujiBox } from '@ptt/shared'
import { money } from '../lib/format'
import { ProductArt } from './ui'

export function KujiCard({ box, compact = false }: { box: KujiBox; compact?: boolean }) {
  const pct = box.total ? Math.round((box.left / box.total) * 100) : 0
  const open = box.status === 'open'
  const top = box.prizes.filter((p) => p.tier === 'A' || p.tier === 'B' || p.tier === 'LAST')
  const show = compact ? top : box.prizes
  const aLeft = box.prizes.filter((p) => p.tier === 'A').reduce((s, p) => s + p.qtyLeft, 0)
  return (
    <article className={`kuji-card kc-${box.hall}${open ? '' : ' is-off'}`}>
      <div className="kc-head">
        <span className={`kc-status st-${box.status}`}>{KUJI_STATUS[box.status]}</span>
        <h3 className="kc-name">{box.name}</h3>
        <p className="kc-tag">{box.tagline}</p>
      </div>
      <div className="kc-meter" role="meter" aria-valuemin={0} aria-valuemax={box.total} aria-valuenow={box.left} aria-label={`剩 ${box.left} 籤，共 ${box.total} 籤`}>
        <span style={{ width: `${pct}%` }} />
        <b>剩 {box.left} / {box.total} 籤</b>
      </div>
      <ul className="kc-prizes">
        {show.map((p) => (
          <li key={p.id} className={p.qtyLeft === 0 ? 'out' : ''}>
            <ProductArt art={p.art} alt="" size="sm" />
            <span className={`kc-tier t-${p.tier}`}>{p.tier === 'LAST' ? 'LAST' : p.tier}</span>
            <span className="kc-pname">{p.name}</span>
            <span className="kc-left">{p.tier === 'LAST' ? (box.left > 0 ? '最後一籤' : '已送出') : `${p.qtyLeft}/${p.qtyTotal}`}</span>
            <span className="sr-only">{tierLabel(p.tier)}{p.qtyLeft === 0 ? '，已抽完' : ''}</span>
          </li>
        ))}
      </ul>
      <div className="kc-foot">
        <span className="kc-price"><small>每抽</small>{money(box.price)}</span>
        {open && aLeft > 0 && <span className="kc-hot">A 賞還有 {aLeft} 個</span>}
        <Link to={`/kuji/${box.id}`} className={`btn ${open ? 'btn-gold' : 'btn-ghost'}`}>{open ? '去抽籤' : '看配率表'}</Link>
      </div>
    </article>
  )
}
