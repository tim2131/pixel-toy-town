// 商品、價格、購物車與優惠碼的共用邏輯：價格一律由伺服器計算（特價是否有效、運費、折扣）
import { FREE_SHIPPING, MAX_QTY, shippingFee, type Art, type Badge, type Hall, type ProductCard, type ProductDetail, type ShipMethod } from '@ptt/shared'
import { json, pool, q, type Db, type Row } from '../db/pool'
import { HttpError } from '../lib/errors'

export const iso = (v: unknown) => (v ? new Date(String(v).replace(' ', 'T') + 'Z').toISOString() : null)
export const like = (s: string) => '%' + s.replace(/[\\%_]/g, (c) => '\\' + c) + '%'
export const today = () => new Date(Date.now() + 8 * 3600e3).toISOString().slice(0, 10)

/** 特價是否仍有效（有特價價格、且沒有截止或還沒到截止時間） */
export const saleActive = (r: Row) => r.sale_price !== null && r.sale_price !== undefined && (!r.sale_ends_at || new Date(String(r.sale_ends_at).replace(' ', 'T') + 'Z').getTime() > Date.now())
export const unitPrice = (r: Row) => (saleActive(r) ? Number(r.sale_price) : Number(r.price))
/** SQL 版的實際售價（排序、篩選價格區間用） */
export const PRICE_SQL = '(CASE WHEN p.sale_price IS NOT NULL AND (p.sale_ends_at IS NULL OR p.sale_ends_at > UTC_TIMESTAMP()) THEN p.sale_price ELSE p.price END)'
export const imgUrl = (id: unknown) => (id ? `/api/img/${id}` : null)

export const toCard = (r: Row): ProductCard => ({
  id: r.id as number, sku: r.sku as string, hall: r.hall as Hall, name: r.name as string, series: r.series as string,
  price: Number(r.price), salePrice: saleActive(r) ? Number(r.sale_price) : null, saleEndsAt: saleActive(r) ? iso(r.sale_ends_at) : null,
  featured: !!Number(r.featured), stock: Number(r.stock), sold: Number(r.sold), badge: (r.badge as Badge) || '', summary: r.summary as string,
  art: json<Art>(r.art, { kind: 'capsule', seed: Number(r.id) }), image: imgUrl(r.image_id),
})
export const toDetail = (r: Row): ProductDetail => ({
  ...toCard(r), age: r.age as string, size: r.size as string, material: r.material as string, description: r.description as string,
  stats: json<Record<string, string | number>>(r.stats, {}), status: r.status as string,
})

export const CARD_COLS = 'p.id, p.sku, p.hall, p.name, p.series, p.price, p.sale_price, p.sale_ends_at, p.featured, p.stock, p.sold, p.badge, p.summary, p.art, p.image_id'

export async function cartCount(sbx: string, userId: number) {
  const [r] = await q(pool, 'SELECT COALESCE(SUM(c.qty), 0) AS n FROM cart_items c JOIN products p ON p.id = c.product_id WHERE c.sandbox_id = ? AND c.user_id = ? AND p.status = \'active\'', [sbx, userId])
  return Number(r?.n ?? 0)
}

export interface Line { product: ProductCard; qty: number; unit: number; amount: number; problem: string | null }

/** 購物車明細：同時檢查下架、缺貨、數量超過庫存 */
export async function cartLines(db: Db, sbx: string, userId: number, lock = false): Promise<Line[]> {
  const rows = await q(db, `SELECT ${CARD_COLS}, p.status, c.qty FROM cart_items c JOIN products p ON p.id = c.product_id WHERE c.sandbox_id = ? AND c.user_id = ? ORDER BY c.added_at, p.id${lock ? ' FOR UPDATE' : ''}`, [sbx, userId])
  return rows.map((r) => {
    const qty = Number(r.qty)
    const unit = unitPrice(r)
    const stock = Number(r.stock)
    const problem = r.status !== 'active' ? '商品已下架' : r.badge === 'preorder' ? null : stock <= 0 ? '已售完' : qty > stock ? `庫存只剩 ${stock} 件` : null
    return { product: toCard(r), qty, unit, amount: unit * qty, problem }
  })
}

export interface CouponResult { code: string; discount: number; label: string }

/** 驗證優惠碼並計算折扣；不符合時丟出明確原因 */
export async function checkCoupon(db: Db, sbx: string, userId: number, code: string, subtotal: number, lock = false): Promise<CouponResult> {
  const [c] = await q(db, `SELECT * FROM coupons WHERE sandbox_id = ? AND code = ?${lock ? ' FOR UPDATE' : ''}`, [sbx, code])
  if (!c || !Number(c.active) || (c.user_id && Number(c.user_id) !== userId)) throw new HttpError(400, '找不到這個優惠碼', 'BAD_COUPON', { coupon: '找不到這個優惠碼' })
  if (c.expires_at && String(c.expires_at).slice(0, 10) < today()) throw new HttpError(400, '這個優惠碼已經過期了', 'BAD_COUPON', { coupon: '優惠碼已過期' })
  if (Number(c.usage_limit) && Number(c.used) >= Number(c.usage_limit)) throw new HttpError(400, '這個優惠碼已經被用完了', 'BAD_COUPON', { coupon: '優惠碼已被用完' })
  if (subtotal < Number(c.min_spend)) throw new HttpError(400, `還差 ${(Number(c.min_spend) - subtotal).toLocaleString()} 元才能使用這個優惠碼`, 'BAD_COUPON', { coupon: `滿 ${Number(c.min_spend).toLocaleString()} 元才能使用` })
  const discount = c.kind === 'percent' ? Math.floor((subtotal * Number(c.value)) / 100) : Math.min(Number(c.value), subtotal)
  const label = c.kind === 'percent' ? `${100 - Number(c.value)} 折`.replace(/0 折$/, ' 折') : `折 ${Number(c.value).toLocaleString()} 元`
  return { code: c.code as string, discount, label }
}

export function totals(lines: Line[], method: ShipMethod, discount = 0) {
  const subtotal = lines.reduce((s, l) => s + l.amount, 0)
  const fee = lines.length ? shippingFee(method, subtotal) : 0
  return { subtotal, shippingFee: fee, discount, total: Math.max(0, subtotal + fee - discount), freeShippingGap: Math.max(0, FREE_SHIPPING - subtotal) }
}

export const clampQty = (n: number) => Math.max(0, Math.min(MAX_QTY, Math.floor(n)))
