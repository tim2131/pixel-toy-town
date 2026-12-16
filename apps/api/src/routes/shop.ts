// 前台（不需登入）：首頁、主題館、商品列表與搜尋、商品頁、圖片
import { Router } from 'express'
import { z } from 'zod'
import { cartMergeSchema, HALL_INFO, HALLS, isHall, SORTS, type Hall } from '@ptt/shared'
import { body } from '../middleware/validate'
import { pool, q } from '../db/pool'
import { badRequest, notFound } from '../lib/errors'
import { CARD_COLS, like, optionsFor, previewLines, PRICE_SQL, toCard, toDetail, totals, typeList, typeOfCode } from '../services/shop'
import { boxSummaries } from '../services/kuji'

export const shopRouter = Router()

const listQuery = z.object({
  hall: z.string().optional(),
  series: z.string().max(30).optional(),
  q: z.string().trim().max(40).optional(),
  sort: z.enum(Object.keys(SORTS) as [keyof typeof SORTS]).optional(),
  sale: z.enum(['1']).optional(),
  featured: z.enum(['1']).optional(),
  badge: z.enum(['new', 'limited', 'preorder', 'hot']).optional(),
  type: z.string().regex(/^[a-z][a-z0-9_]{1,15}$/).optional(),
  instock: z.enum(['1']).optional(),
  min: z.coerce.number().int().min(0).max(99999).optional(),
  max: z.coerce.number().int().min(0).max(99999).optional(),
  page: z.coerce.number().int().min(1).max(500).default(1),
  per: z.coerce.number().int().min(4).max(48).default(12),
})

const ORDER: Record<string, string> = {
  hot: 'p.featured DESC, p.sold DESC, p.id',
  new: 'p.created_at DESC, p.id DESC',
  price_asc: `${PRICE_SQL} ASC, p.id`,
  price_desc: `${PRICE_SQL} DESC, p.id`,
}

shopRouter.get('/products', async (req, res) => {
  const r = listQuery.safeParse(req.query)
  if (!r.success) throw badRequest('篩選條件格式不正確')
  const f = r.data
  if (f.hall && !isHall(f.hall)) throw badRequest('沒有這個主題館')
  const where = ["p.sandbox_id = ?", "p.status = 'active'"]
  const args: unknown[] = [req.sandbox!.id]
  if (f.hall) { where.push('p.hall = ?'); args.push(f.hall) }
  if (f.series) { where.push('p.series = ?'); args.push(f.series) }
  if (f.q) { where.push('(p.name LIKE ? OR p.series LIKE ? OR p.summary LIKE ?)'); args.push(like(f.q), like(f.q), like(f.q)) }
  if (f.sale) where.push('p.sale_price IS NOT NULL AND (p.sale_ends_at IS NULL OR p.sale_ends_at > UTC_TIMESTAMP())')
  if (f.featured) where.push('p.featured = 1')
  if (f.badge) { where.push('p.badge = ?'); args.push(f.badge) }
  if (f.type) { where.push('p.type = ?'); args.push(f.type) }
  if (f.instock) where.push("(p.stock > 0 OR p.badge = 'preorder')")
  if (f.min !== undefined) { where.push(`${PRICE_SQL} >= ?`); args.push(f.min) }
  if (f.max !== undefined) { where.push(`${PRICE_SQL} <= ?`); args.push(f.max) }
  const w = where.join(' AND ')
  const [{ n }] = await q<{ n: number }>(pool, `SELECT COUNT(*) AS n FROM products p WHERE ${w}`, args)
  const total = Number(n)
  const pages = Math.max(1, Math.ceil(total / f.per))
  const page = Math.min(f.page, pages)
  const rows = await q(pool, `SELECT ${CARD_COLS} FROM products p WHERE ${w} ORDER BY ${ORDER[f.sort ?? 'hot']} LIMIT ? OFFSET ?`, [...args, f.per, (page - 1) * f.per])
  res.json({ data: rows.map(toCard), total, page, pages, per: f.per })
})

/** 商品類型（前台篩選、標籤名稱用）：只回傳有上架商品的類型 */
shopRouter.get('/types', async (req, res) => {
  res.setHeader('Cache-Control', 'private, max-age=60')
  res.json({ data: await typeList(pool, req.sandbox!.id) })
})

/** 首頁：主打、特價中、每館件數、開抽中的一番賞 */
shopRouter.get('/home', async (req, res) => {
  const sbx = req.sandbox!.id
  const featured = await q(pool, `SELECT ${CARD_COLS} FROM products p WHERE p.sandbox_id = ? AND p.status = 'active' AND p.featured = 1 ORDER BY p.sold DESC LIMIT 8`, [sbx])
  const sale = await q(pool, `SELECT ${CARD_COLS} FROM products p WHERE p.sandbox_id = ? AND p.status = 'active' AND p.sale_price IS NOT NULL AND (p.sale_ends_at IS NULL OR p.sale_ends_at > UTC_TIMESTAMP()) ORDER BY p.sale_ends_at IS NULL, p.sale_ends_at LIMIT 8`, [sbx])
  const counts = await q<{ hall: string; n: number; sale: number }>(pool, `SELECT p.hall, COUNT(*) AS n, SUM(p.sale_price IS NOT NULL AND (p.sale_ends_at IS NULL OR p.sale_ends_at > UTC_TIMESTAMP())) AS sale FROM products p WHERE p.sandbox_id = ? AND p.status = 'active' GROUP BY p.hall`, [sbx])
  res.json({
    halls: HALLS.map((h) => { const c = counts.find((x) => x.hall === h); return { hall: h, count: Number(c?.n ?? 0), sale: Number(c?.sale ?? 0) } }),
    featured: featured.map(toCard), sale: sale.map(toCard), kuji: await boxSummaries(sbx),
  })
})

/** 主題館：系列與件數、主打商品、本館一番賞 */
shopRouter.get('/halls/:hall', async (req, res) => {
  const hall = req.params.hall
  if (!isHall(hall)) throw notFound('沒有這個主題館')
  const sbx = req.sandbox!.id
  const series = await q<{ series: string; n: number }>(pool, "SELECT series, COUNT(*) AS n FROM products WHERE sandbox_id = ? AND hall = ? AND status = 'active' GROUP BY series", [sbx, hall])
  const order = HALL_INFO[hall as Hall].series
  series.sort((a, b) => (order.indexOf(a.series) + 99) % 99 - (order.indexOf(b.series) + 99) % 99)
  const featured = await q(pool, `SELECT ${CARD_COLS} FROM products p WHERE p.sandbox_id = ? AND p.hall = ? AND p.status = 'active' ORDER BY p.featured DESC, p.sold DESC LIMIT 3`, [sbx, hall])
  const [price] = await q(pool, `SELECT MIN(${PRICE_SQL}) AS lo, MAX(${PRICE_SQL}) AS hi FROM products p WHERE p.sandbox_id = ? AND p.hall = ? AND p.status = 'active'`, [sbx, hall])
  res.json({
    hall, series: series.map((s) => ({ name: s.series, count: Number(s.n) })), featured: featured.map(toCard),
    priceRange: [Number(price?.lo ?? 0), Number(price?.hi ?? 0)], kuji: (await boxSummaries(sbx)).filter((b) => b.hall === hall),
  })
})

shopRouter.get('/products/:id', async (req, res) => {
  const id = Number(req.params.id)
  if (!Number.isInteger(id) || id <= 0) throw notFound('找不到這個商品')
  const sbx = req.sandbox!.id
  const [r] = await q(pool, `SELECT ${CARD_COLS}, p.age, p.size, p.material, p.description, p.stats, p.specs, p.custom_specs, p.status FROM products p WHERE p.sandbox_id = ? AND p.id = ? AND p.status = 'active'`, [sbx, id])
  if (!r) throw notFound('找不到這個商品，可能已經下架了')
  const p = toDetail(r)
  p.options = await optionsFor(pool, id)
  p.typeInfo = (await typeOfCode(pool, sbx, p.type)) ?? undefined
  if (req.user) {
    const u = req.user.id
    p.favorite = !!(await q(pool, 'SELECT 1 FROM favorites WHERE user_id = ? AND product_id = ?', [u, id]))[0]
    p.alert = !!(await q(pool, 'SELECT 1 FROM restock_alerts WHERE user_id = ? AND product_id = ? AND notified_at IS NULL', [u, id]))[0]
    p.canReview = !!(await q(pool, "SELECT 1 FROM orders o JOIN order_items i ON i.order_id = o.id WHERE o.sandbox_id = ? AND o.user_id = ? AND i.product_id = ? AND o.status IN ('paid','shipped','delivered') LIMIT 1", [sbx, u, id]))[0]
  }
  const related = await q(pool, `SELECT ${CARD_COLS} FROM products p WHERE p.sandbox_id = ? AND p.hall = ? AND p.id <> ? AND p.status = 'active' ORDER BY p.series = ? DESC, p.sold DESC LIMIT 4`, [sbx, r.hall, id, r.series])
  res.json({ product: p, related: related.map(toCard) })
})

/** 上傳的商品圖片：內容不會變（換圖會產生新 id），可以長期快取 */
shopRouter.get('/img/:id', async (req, res) => {
  const id = Number(req.params.id)
  if (!Number.isInteger(id) || id <= 0) throw notFound()
  const [r] = await q(pool, 'SELECT mime, bytes FROM images WHERE id = ? AND sandbox_id = ?', [id, req.sandbox!.id])
  if (!r) throw notFound('找不到圖片')
  res.setHeader('Content-Type', r.mime as string)
  res.setHeader('Cache-Control', 'private, max-age=31536000, immutable')
  res.setHeader('X-Content-Type-Options', 'nosniff')
  res.send(r.bytes as Buffer)
})

/** 未登入的購物車：瀏覽器送來商品清單，回傳明細與金額（不需登入） */
shopRouter.post('/cart/preview', async (req, res) => {
  const { items } = body(req, cartMergeSchema)
  const method = req.query.ship === 'store' ? 'store' : 'home'
  const lines = await previewLines(pool, req.sandbox!.id, items)
  res.json({ lines, ...totals(lines, method), coupon: null, couponError: '', count: lines.reduce((s, l) => s + l.qty, 0) })
})
