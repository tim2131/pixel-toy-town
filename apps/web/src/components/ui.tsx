// 共用介面元件：像素邊框、按鈕、價格（含特價效果）、標籤、商品卡、數量、分頁、對話框、表單欄位
import { useEffect, useId, useRef, type ButtonHTMLAttributes, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { Link } from 'react-router'
import { BADGES, discountPct, HALL_INFO, MAX_QTY, PHOTO_PATH, typeName, type Art, type ProductCard as Card } from '@ptt/shared'
import { useTypes } from '../lib/types'
import { artUrl } from '../pixel/art'
import { countdown, money } from '../lib/format'
import { useAddToCart } from '../lib/cart'
import { sfx } from '../lib/sound'

export function Btn({ tone = 'primary', size, block, children, className = '', ...rest }: ButtonHTMLAttributes<HTMLButtonElement> & { tone?: 'primary' | 'ghost' | 'danger' | 'gold' | 'plain'; size?: 'sm' | 'lg'; block?: boolean }) {
  return (
    <button type="button" className={`btn btn-${tone}${size ? ` btn-${size}` : ''}${block ? ' btn-block' : ''} ${className}`} {...rest}
      onClick={(e) => { sfx('select'); rest.onClick?.(e) }}>
      {children}
    </button>
  )
}

export function PixelBox({ children, className = '', as: Tag = 'div', ...rest }: { children: ReactNode; className?: string; as?: 'div' | 'section' | 'aside' | 'article' } & Record<string, unknown>) {
  return <Tag className={`px-box ${className}`} {...rest}>{children}</Tag>
}

/** 商品圖：有上傳照片用照片，其次用示範照片（站內 /photos/），都沒有才用像素圖 */
export function ProductArt({ art, image, alt, size = 'md', className = '' }: { art: Art; image?: string | null; alt: string; size?: 'sm' | 'md' | 'lg'; className?: string }) {
  const photo = image || (art && typeof art.photo === 'string' && PHOTO_PATH.safeParse(art.photo).success ? art.photo : null)
  // 站內示範照片有 400px 小圖：清單、購物車這類小尺寸用小圖，商品頁大圖才用 800px
  const demo = photo && PHOTO_PATH.safeParse(photo).success ? photo : null
  const sizes = size === 'sm' ? '72px' : size === 'lg' ? '(max-width: 760px) 92vw, 560px' : '(max-width: 760px) 46vw, 280px'
  return photo
    ? <img className={`p-art p-art-photo ${size} ${className}`} src={photo} srcSet={demo ? `${demo.replace(/\.webp$/, '-400.webp')} 400w, ${demo} 800w` : undefined} sizes={demo ? sizes : undefined} alt={alt} loading="lazy" decoding="async" />
    : <img className={`p-art ${size} ${className}`} src={artUrl(art, size === 'lg' ? 12 : 8)} alt={alt} width={32} height={32} />
}

/** 價格：特價時原價加刪除線、新價格放大強調，並顯示折扣與倒數 */
export function Price({ p, size = 'md', showCountdown = false }: { p: Pick<Card, 'price' | 'salePrice' | 'saleEndsAt'>; size?: 'sm' | 'md' | 'lg'; showCountdown?: boolean }) {
  if (!p.salePrice) return <span className={`price ${size}`}><b className="price-now">{money(p.price)}</b></span>
  return (
    <span className={`price ${size} on-sale`}>
      <span className="price-tag" aria-hidden>SALE −{discountPct(p)}%</span>
      <s className="price-was"><span className="sr-only">原價</span>{money(p.price)}</s>
      <b className="price-now"><span className="sr-only">特價</span>{money(p.salePrice)}</b>
      {showCountdown && p.saleEndsAt && <small className="price-ends">特價{countdown(p.saleEndsAt)}</small>}
    </span>
  )
}

export function Tags({ p }: { p: Pick<Card, 'badge' | 'featured' | 'salePrice' | 'stock'> }) {
  return (
    <span className="tags">
      {p.featured && <span className="tag tag-featured">★ 主打</span>}
      {p.salePrice && <span className="tag tag-sale">特價</span>}
      {p.badge && <span className={`tag tag-${p.badge}`}>{BADGES[p.badge]}</span>}
      {p.stock <= 0 && p.badge !== 'preorder' && <span className="tag tag-out">售完</span>}
    </span>
  )
}

export function stockLabel(p: Pick<Card, 'stock' | 'badge'>) {
  if (p.badge === 'preorder') return { text: '預購中', tone: 'info' }
  if (p.stock <= 0) return { text: '已售完', tone: 'out' }
  if (p.stock <= 5) return { text: `剩 ${p.stock} 件`, tone: 'low' }
  return { text: '現貨', tone: 'ok' }
}

/** 商品卡：圖、名稱、價格、庫存、加入購物車（各館風格只改外框配色，結構一致） */
export function ProductCard({ p, compact = false }: { p: Card; compact?: boolean }) {
  const add = useAddToCart()
  const types = useTypes()
  const btn = useRef<HTMLButtonElement>(null)
  const st = stockLabel(p)
  const out = st.tone === 'out'
  return (
    <article className={`p-card hall-${p.hall}${compact ? ' compact' : ''}`}>
      <Link to={`/p/${p.id}`} className="p-card-link" aria-label={`${p.name}，${p.salePrice ? `特價 ${money(p.salePrice)}，原價 ${money(p.price)}` : money(p.price)}`}>
        <div className="p-card-art"><ProductArt art={p.art} image={p.image} alt="" /><Tags p={p} /></div>
        <div className="p-card-body">
          <small className="p-card-series"><span className={`type-chip t-${p.type}`}>{typeName(types, p.type)}</span><span className="nw">{HALL_INFO[p.hall].name}・{p.series}</span></small>
          <h3 className="p-card-name">{p.name}</h3>
          {!compact && <p className="p-card-sum">{p.summary}</p>}
          {p.reviews > 0 && <Stars value={p.rating} count={p.reviews} small />}
          <Price p={p} size="sm" />
        </div>
      </Link>
      <div className="p-card-foot">
        <span className={`stock stock-${st.tone}`}>{st.text}</span>
        {p.hasOptions
          ? <Link to={`/p/${p.id}#buy`} className="btn btn-ghost btn-sm" aria-label={`${p.name} 有多種規格，到商品頁選擇`}>{out ? '看看' : '選規格'}</Link>
          : <button ref={btn} type="button" className="btn btn-primary btn-sm" disabled={out} onClick={() => void add(p, 1, btn.current, p.image ?? artUrl(p.art, 2))}
            aria-label={out ? `${p.name} 已售完` : `把 ${p.name} 加入購物車`}>
            {out ? '售完' : '+ 購物車'}
          </button>}
      </div>
    </article>
  )
}

/** 星等：整顆／半顆，用文字星號＋螢幕閱讀器說明 */
export function Stars({ value, count, small = false }: { value: number; count?: number; small?: boolean }) {
  const full = Math.round(value * 2) / 2
  return (
    <span className={`stars${small ? ' sm' : ''}`} aria-label={`${value.toFixed(1)} 顆星${count !== undefined ? `，${count} 則評價` : ''}`}>
      <span className="stars-bar" aria-hidden style={{ ['--v' as string]: `${(full / 5) * 100}%` }}>★★★★★</span>
      <b aria-hidden>{value.toFixed(1)}</b>{count !== undefined && <small aria-hidden>（{count}）</small>}
    </span>
  )
}

export function Qty({ value, onChange, max = MAX_QTY, label = '數量' }: { value: number; onChange: (n: number) => void; max?: number; label?: string }) {
  const top = Math.max(1, Math.min(MAX_QTY, max))
  return (
    <div className="qty" role="group" aria-label={label}>
      <button type="button" onClick={() => onChange(Math.max(1, value - 1))} disabled={value <= 1} aria-label="減少">−</button>
      <output aria-live="polite">{value}</output>
      <button type="button" onClick={() => onChange(Math.min(top, value + 1))} disabled={value >= top} aria-label="增加">＋</button>
    </div>
  )
}

/** 數值長條（例如破壞力 ★★★☆☆），用像素方塊呈現 */
export function StatBar({ label, value, max }: { label: string; value: number; max: number }) {
  return (
    <div className="stat">
      <span className="stat-label">{label}</span>
      <span className="stat-bar" role="meter" aria-valuenow={value} aria-valuemin={0} aria-valuemax={max} aria-label={label}>
        {Array.from({ length: max }, (_, i) => <i key={i} className={i < value ? 'on' : ''} />)}
      </span>
      <span className="stat-num">{value}/{max}</span>
    </div>
  )
}

export function Pager({ page, pages, onPage }: { page: number; pages: number; onPage: (p: number) => void }) {
  if (pages <= 1) return null
  const list: (number | '…')[] = []
  for (let i = 1; i <= pages; i++) if (i === 1 || i === pages || Math.abs(i - page) <= 1) list.push(i); else if (list[list.length - 1] !== '…') list.push('…')
  return (
    <nav className="pager" aria-label="分頁">
      <button type="button" disabled={page <= 1} onClick={() => onPage(page - 1)} aria-label="上一頁">◀</button>
      {list.map((x, i) => x === '…' ? <span key={`e${i}`}>…</span> : <button type="button" key={x} className={x === page ? 'on' : ''} aria-current={x === page ? 'page' : undefined} onClick={() => onPage(x)}>{x}</button>)}
      <button type="button" disabled={page >= pages} onClick={() => onPage(page + 1)} aria-label="下一頁">▶</button>
    </nav>
  )
}

/** 資料不存在（404）：說清楚找不到什麼，並給下一步可以去的地方 */
export function Gone({ title, children }: { title: string; children?: ReactNode }) {
  return <div className="page"><Empty title={title} icon="?">{children}</Empty></div>
}
export function Empty({ title, children, icon = '?' }: { title: string; children?: ReactNode; icon?: string }) {
  return <div className="empty px-box"><div className="empty-icon" aria-hidden>{icon}</div><h3>{title}</h3>{children}</div>
}
export function Loading({ text = '讀取中' }: { text?: string }) {
  return <div className="loading" role="status"><span className="loading-dots" aria-hidden><i /><i /><i /></span>{text}…</div>
}
export function ErrorBox({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return <div className="error-box px-box" role="alert"><b>發生問題</b><p>{message}</p>{onRetry && <Btn tone="ghost" size="sm" onClick={onRetry}>重新載入</Btn>}</div>
}

/** 彈出層掛在 .app 底下：跳出 sticky／clip-path 父層，但保留各館主題與日夜配色 */
export const portalRoot = () => document.querySelector('.app') ?? document.body

/** 對話框：Esc 關閉、焦點鎖在框內、關閉後焦點回到原本的按鈕 */
export function Modal({ open, onClose, title, children, wide = false, className = '' }: { open: boolean; onClose: () => void; title: string; children: ReactNode; wide?: boolean; className?: string }) {
  const ref = useRef<HTMLDivElement>(null)
  const id = useId()
  useEffect(() => {
    if (!open) return
    const prev = document.activeElement as HTMLElement | null
    const el = ref.current
    el?.querySelector<HTMLElement>('button, [href], input, select, textarea')?.focus()
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { e.stopPropagation(); onClose() }
      if (e.key === 'Tab' && el) {
        const f = [...el.querySelectorAll<HTMLElement>('button:not([disabled]), [href], input:not([disabled]), select, textarea')]
        if (!f.length) return
        if (e.shiftKey && document.activeElement === f[0]) { e.preventDefault(); f[f.length - 1].focus() }
        else if (!e.shiftKey && document.activeElement === f[f.length - 1]) { e.preventDefault(); f[0].focus() }
      }
    }
    document.addEventListener('keydown', key, true)
    document.body.classList.add('modal-open')
    return () => { document.removeEventListener('keydown', key, true); document.body.classList.remove('modal-open'); prev?.focus?.() }
  }, [open, onClose])
  if (!open) return null
  // 掛到 body 底下，避免被 sticky／clip-path 的父層困住
  return createPortal(
    <div className="modal-back" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose() }}>
      <div ref={ref} className={`modal px-box dialog${wide ? ' wide' : ''} ${className}`} role="dialog" aria-modal="true" aria-labelledby={id}>
        <header className="modal-head"><h2 id={id}>{title}</h2><button type="button" className="modal-x" onClick={onClose} aria-label="關閉">✕</button></header>
        <div className="modal-body">{children}</div>
      </div>
    </div>,
    portalRoot(),
  )
}

export function Field({ label, error, hint, children, required }: { label: string; error?: string; hint?: string; children: ReactNode; required?: boolean }) {
  return (
    <label className={`field${error ? ' has-error' : ''}`}>
      <span className="field-label">{label}{required && <em aria-hidden> *</em>}</span>
      {children}
      {error ? <span className="field-error" role="alert">{error}</span> : hint ? <span className="field-hint">{hint}</span> : null}
    </label>
  )
}

export function Crumbs({ items }: { items: { label: string; to?: string }[] }) {
  return (
    <nav className="crumbs" aria-label="目前位置">
      <ol>{items.map((it, i) => <li key={i}>{it.to ? <Link to={it.to}>{it.label}</Link> : <span aria-current="page">{it.label}</span>}</li>)}</ol>
    </nav>
  )
}
