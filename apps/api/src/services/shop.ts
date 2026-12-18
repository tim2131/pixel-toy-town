// 商品、價格、購物車與優惠碼的共用邏輯：價格一律由伺服器計算（特價是否有效、運費、折扣）
import { FREE_SHIPPING, MAX_QTY, PHOTO_PATH, shippingFee, type Art, type Badge, type Hall, type ProductCard, type ProductDetail, type ProductType, type ShipMethod, type SpecField, type TypeDef, type TypeFamily } from '@ptt/shared'
import { exec, json, pool, q, type Db, type Row } from '../db/pool'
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
/** 沒有上傳圖片時，改用示範照片（只接受站內 /photos/*.webp，資料被竄改也不會指到外部） */
export const photoOf = (art: unknown): string | null => {
  const a = json<Art | null>(art, null)
  return a && typeof a.photo === 'string' && PHOTO_PATH.safeParse(a.photo).success ? a.photo : null
}

export const toCard = (r: Row): ProductCard => ({
  id: r.id as number, sku: r.sku as string, hall: r.hall as Hall, name: r.name as string, series: r.series as string,
  price: Number(r.price), salePrice: saleActive(r) ? Number(r.sale_price) : null, saleEndsAt: saleActive(r) ? iso(r.sale_ends_at) : null,
  featured: !!Number(r.featured), stock: Number(r.stock), sold: Number(r.sold), badge: (r.badge as Badge) || '', summary: r.summary as string,
  art: json<Art>(r.art, { kind: 'capsule', seed: Number(r.id) }), image: imgUrl(r.image_id) ?? photoOf(r.art),
  type: (r.type as ProductType) || 'other', releaseAt: r.release_at ? String(r.release_at).slice(0, 10) : null,
  rating: r.rating ? Number(r.rating) : 0, reviews: Number(r.review_count ?? 0), hasOptions: !!Number(r.has_options ?? 0),
})
export const toDetail = (r: Row): ProductDetail => ({
  ...toCard(r), age: r.age as string, size: r.size as string, material: r.material as string, description: r.description as string,
  stats: json<Record<string, string | number>>(r.stats, {}), status: r.status as string,
  specs: json<Record<string, string | number | boolean>>(r.specs, {}), options: [], customSpecs: json<[string, string][]>(r.custom_specs, []),
})

export const CARD_COLS = `p.id, p.sku, p.hall, p.type, p.name, p.series, p.price, p.sale_price, p.sale_ends_at, p.featured, p.stock, p.sold, p.badge, p.summary, p.art, p.image_id, p.release_at,
  (SELECT ROUND(AVG(rv.rating), 1) FROM reviews rv WHERE rv.product_id = p.id AND rv.status = 'visible') AS rating,
  (SELECT COUNT(*) FROM reviews rv WHERE rv.product_id = p.id AND rv.status = 'visible') AS review_count,
  EXISTS (SELECT 1 FROM product_options po WHERE po.product_id = p.id) AS has_options`

export async function cartCount(sbx: string, userId: number) {
  const [r] = await q(pool, 'SELECT COALESCE(SUM(c.qty), 0) AS n FROM cart_items c JOIN products p ON p.id = c.product_id WHERE c.sandbox_id = ? AND c.user_id = ? AND p.status = \'active\'', [sbx, userId])
  return Number(r?.n ?? 0)
}

export interface Line { product: ProductCard; option: { id: number; label: string; priceDelta: number } | null; qty: number; unit: number; amount: number; problem: string | null }

/** 購物車明細：同時檢查下架、缺貨、數量超過庫存；有購買選項時以選項的加價與庫存為準 */
export async function cartLines(db: Db, sbx: string, userId: number, lock = false): Promise<Line[]> {
  const rows = await q(db, `SELECT ${CARD_COLS}, p.status, c.qty, c.option_id, o.label AS opt_label, o.price_delta AS opt_delta, o.stock AS opt_stock
    FROM cart_items c JOIN products p ON p.id = c.product_id LEFT JOIN product_options o ON o.id = c.option_id AND o.product_id = c.product_id
    WHERE c.sandbox_id = ? AND c.user_id = ? ORDER BY c.added_at, p.id, c.option_id${lock ? ' FOR UPDATE' : ''}`, [sbx, userId])
  return rows.map((r) => {
    const qty = Number(r.qty)
    const hasOpt = Number(r.option_id) > 0
    const optGone = hasOpt && r.opt_label === null
    const card = toCard(r)
    const unit = unitPrice(r) + (hasOpt && !optGone ? Number(r.opt_delta) : 0)
    const stock = hasOpt ? Number(r.opt_stock ?? 0) : Number(r.stock)
    const needOpt = !hasOpt && card.hasOptions
    const problem = r.status !== 'active' ? '商品已下架' : optGone ? '這個選項已經停售' : needOpt ? '請重新選擇規格' : r.badge === 'preorder' ? null : stock <= 0 ? '已售完' : qty > stock ? `庫存只剩 ${stock} 件` : null
    return { product: card, option: hasOpt && !optGone ? { id: Number(r.option_id), label: String(r.opt_label), priceDelta: Number(r.opt_delta) } : null, qty, unit, amount: unit * qty, problem }
  })
}

/** 商品的購買選項 */
export async function optionsFor(db: Db, productId: number) {
  return (await q(db, 'SELECT id, label, price_delta, stock FROM product_options WHERE product_id = ? ORDER BY sort, id', [productId]))
    .map((o) => ({ id: Number(o.id), label: String(o.label), priceDelta: Number(o.price_delta), stock: Number(o.stock) }))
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

/** 取消訂單時把庫存加回去（含購買選項；預購商品不動庫存） */
export async function restock(db: Db, orderId: number) {
  const items = await q(db, 'SELECT i.product_id, i.option_id, i.qty, p.badge FROM order_items i LEFT JOIN products p ON p.id = i.product_id WHERE i.order_id = ?', [orderId])
  for (const it of items) {
    if (!it.product_id) continue
    await exec(db, "UPDATE products SET stock = CASE WHEN badge = 'preorder' THEN stock ELSE stock + ? END, sold = GREATEST(0, sold - ?) WHERE id = ?", [it.qty, it.qty, it.product_id])
    if (it.option_id) await exec(db, 'UPDATE product_options SET stock = IF(? = \'preorder\', stock, stock + ?), sold = GREATEST(0, sold - ?) WHERE id = ?', [it.badge, it.qty, it.qty, it.option_id])
  }
}

/** 類型清單（含每個類型的上架件數） */
export async function typeList(db: Db, sbx: string, activeOnly = true) {
  const rows = await q(db, `SELECT t.*, (SELECT COUNT(*) FROM products p WHERE p.sandbox_id = t.sandbox_id AND p.type = t.code${activeOnly ? " AND p.status = 'active'" : ''}) AS n FROM product_types t WHERE t.sandbox_id = ? ORDER BY t.sort, t.code`, [sbx])
  return rows.map((r): TypeDef => ({ code: r.code as string, name: r.name as string, family: r.family as TypeFamily, fields: json<SpecField[]>(r.fields, []), presets: json<TypeDef['presets']>(r.presets, []), note: r.note as string, count: Number(r.n) }))
}
export async function typeOfCode(db: Db, sbx: string, code: string) {
  return (await typeList(db, sbx, false)).find((t) => t.code === code) ?? null
}

/** 訪客購物車預覽：用瀏覽器存的商品與數量算出明細（不寫入資料庫） */
export async function previewLines(db: Db, sbx: string, items: { productId: number; optionId: number; qty: number }[]): Promise<Line[]> {
  if (!items.length) return []
  const ids = [...new Set(items.map((i) => i.productId))]
  const rows = await q(db, `SELECT ${CARD_COLS}, p.status FROM products p WHERE p.sandbox_id = ? AND p.id IN (?)`, [sbx, ids])
  const opts = await q(db, 'SELECT id, product_id, label, price_delta, stock FROM product_options WHERE product_id IN (?)', [ids])
  const out: Line[] = []
  for (const it of items) {
    const r = rows.find((x) => Number(x.id) === it.productId)
    if (!r) continue
    const card = toCard(r)
    const o = it.optionId ? opts.find((x) => Number(x.id) === it.optionId && Number(x.product_id) === it.productId) : null
    const optGone = !!it.optionId && !o
    const stock = o ? Number(o.stock) : Number(r.stock)
    const unit = unitPrice(r) + (o ? Number(o.price_delta) : 0)
    const qty = Math.min(MAX_QTY, it.qty)
    const problem = r.status !== 'active' ? '商品已下架' : optGone ? '這個選項已經停售' : (!o && card.hasOptions) ? '請重新選擇規格' : r.badge === 'preorder' ? null : stock <= 0 ? '已售完' : qty > stock ? `庫存只剩 ${stock} 件` : null
    out.push({ product: card, option: o ? { id: Number(o.id), label: String(o.label), priceDelta: Number(o.price_delta) } : null, qty, unit, amount: unit * qty, problem })
  }
  return out
}
