// 管理後台：營運總覽、商品（含特價、主打、圖片）、訂單出貨、一番賞賞池、優惠碼、會員、操作紀錄
import express, { Router, type Request } from 'express'
import { createHash } from 'node:crypto'
import { z } from 'zod'
import {
  couponSchema, HALL_INFO, HALLS, KUJI_TIERS, kujiBoxStatusSchema, kujiRestockSchema, ORDER_STATUS, orderStatusSchema, productSchema, stockSchema, tierLabel,
  userStatusSchema, type Art, type Hall, type OrderStatus,
} from '@ptt/shared'
import { exec, json, pool, q, tx, type Row } from '../db/pool'
import { badRequest, conflict, HttpError, notFound } from '../lib/errors'
import { requireRole } from '../middleware/auth'
import { body } from '../middleware/validate'
import { log } from './auth'
import { CARD_COLS, iso, like, PRICE_SQL, saleActive, toCard, toDetail } from '../services/shop'
import { boxSummaries, loadBox } from '../services/kuji'

export const adminRouter = Router()
adminRouter.use(requireRole('admin'))
const sbxOf = (req: Request) => req.sandbox!.id
const intParam = (v: unknown) => { const n = Number(v); if (!Number.isInteger(n) || n <= 0) throw notFound(); return n }
const money = (n: number) => n.toLocaleString('zh-TW')
const PAID = "('paid','shipped','delivered')"
const pageOf = (req: Request, per = 20) => {
  const page = Math.max(1, Math.min(500, Number(req.query.page) || 1))
  return { page, per, offset: (page - 1) * per }
}
const str = (v: unknown, max = 40) => (typeof v === 'string' ? v.trim().slice(0, max) : '')

/* ------------------------------------------------------------ 營運總覽 */
adminRouter.get('/dashboard', async (req, res) => {
  const sbx = sbxOf(req)
  const tw = "DATE(CONVERT_TZ(created_at, '+00:00', '+08:00'))"
  const [today] = await q(pool, `SELECT COALESCE(SUM(total), 0) AS rev, COUNT(*) AS n FROM orders WHERE sandbox_id = ? AND status IN ${PAID} AND ${tw} = DATE(CONVERT_TZ(UTC_TIMESTAMP(), '+00:00', '+08:00'))`, [sbx])
  const [month] = await q(pool, `SELECT COALESCE(SUM(total), 0) AS rev, COUNT(*) AS n FROM orders WHERE sandbox_id = ? AND status IN ${PAID} AND created_at >= UTC_TIMESTAMP() - INTERVAL 30 DAY`, [sbx])
  const [toShip] = await q(pool, "SELECT COUNT(*) AS n FROM orders WHERE sandbox_id = ? AND status = 'paid' AND kind IN ('shop','ship')", [sbx])
  const [pending] = await q(pool, "SELECT COUNT(*) AS n FROM orders WHERE sandbox_id = ? AND status = 'pending'", [sbx])
  const daily = await q(pool, `SELECT ${tw} AS d, kind, SUM(total) AS rev FROM orders WHERE sandbox_id = ? AND status IN ${PAID} AND created_at >= UTC_TIMESTAMP() - INTERVAL 14 DAY GROUP BY d, kind ORDER BY d`, [sbx])
  const halls = await q(pool, `SELECT i.hall, SUM(i.price * i.qty) AS rev FROM order_items i JOIN orders o ON o.id = i.order_id WHERE o.sandbox_id = ? AND o.status IN ${PAID} AND o.created_at >= UTC_TIMESTAMP() - INTERVAL 30 DAY AND i.hall <> '' GROUP BY i.hall`, [sbx])
  const top = await q(pool, `SELECT i.product_id, i.name, SUM(i.qty) AS qty, SUM(i.price * i.qty) AS rev FROM order_items i JOIN orders o ON o.id = i.order_id WHERE o.sandbox_id = ? AND o.kind = 'shop' AND o.status IN ${PAID} AND o.created_at >= UTC_TIMESTAMP() - INTERVAL 30 DAY GROUP BY i.product_id, i.name ORDER BY qty DESC LIMIT 5`, [sbx])
  const low = await q(pool, `SELECT ${CARD_COLS} FROM products p WHERE p.sandbox_id = ? AND p.status = 'active' AND p.badge <> 'preorder' AND p.stock <= 5 ORDER BY p.stock, p.sold DESC LIMIT 8`, [sbx])
  const recent = await q(pool, 'SELECT o.no, o.kind, o.status, o.total, o.created_at, u.name FROM orders o JOIN users u ON u.id = o.user_id WHERE o.sandbox_id = ? ORDER BY o.id DESC LIMIT 8', [sbx])
  const logs = await q(pool, 'SELECT l.action, l.target, l.detail, l.created_at, u.name FROM admin_logs l LEFT JOIN users u ON u.id = l.user_id WHERE l.sandbox_id = ? ORDER BY l.id DESC LIMIT 8', [sbx])
  // 近 14 天每日營收（沒有訂單的日子補 0）
  const days: { date: string; shop: number; kuji: number }[] = []
  for (let i = 13; i >= 0; i--) {
    const d = new Date(Date.now() + 8 * 3600e3 - i * 86400e3).toISOString().slice(0, 10)
    const rows = daily.filter((r) => String(r.d).slice(0, 10) === d)
    days.push({ date: d, shop: rows.filter((r) => r.kind !== 'kuji').reduce((s, r) => s + Number(r.rev), 0), kuji: rows.filter((r) => r.kind === 'kuji').reduce((s, r) => s + Number(r.rev), 0) })
  }
  res.json({
    today: { revenue: Number(today.rev), orders: Number(today.n) }, month: { revenue: Number(month.rev), orders: Number(month.n) },
    toShip: Number(toShip.n), pending: Number(pending.n), daily: days,
    halls: HALLS.map((h) => ({ hall: h, revenue: Number(halls.find((x) => x.hall === h)?.rev ?? 0) })),
    top: top.map((t) => ({ productId: t.product_id as number | null, name: t.name as string, qty: Number(t.qty), revenue: Number(t.rev) })),
    lowStock: low.map(toCard), kuji: await boxSummaries(sbx, true),
    recent: recent.map((r) => ({ no: r.no as string, kind: r.kind as string, status: r.status as string, total: Number(r.total), name: r.name as string, createdAt: iso(r.created_at) })),
    logs: logs.map((l) => ({ action: l.action as string, target: l.target as string, detail: l.detail as string, who: (l.name as string) ?? '', at: iso(l.created_at) })),
  })
})

/* ------------------------------------------------------------ 商品 */
adminRouter.get('/products', async (req, res) => {
  const { page, per, offset } = pageOf(req)
  const where = ['p.sandbox_id = ?']; const args: unknown[] = [sbxOf(req)]
  const hall = str(req.query.hall, 8); if ((HALLS as readonly string[]).includes(hall)) { where.push('p.hall = ?'); args.push(hall) }
  const status = str(req.query.status, 8); if (['active', 'hidden'].includes(status)) { where.push('p.status = ?'); args.push(status) }
  const kw = str(req.query.q); if (kw) { where.push('(p.name LIKE ? OR p.sku LIKE ? OR p.series LIKE ?)'); args.push(like(kw), like(kw), like(kw)) }
  const flag = str(req.query.flag, 10)
  if (flag === 'sale') where.push('p.sale_price IS NOT NULL AND (p.sale_ends_at IS NULL OR p.sale_ends_at > UTC_TIMESTAMP())')
  if (flag === 'featured') where.push('p.featured = 1')
  if (flag === 'low') where.push("p.badge <> 'preorder' AND p.stock <= 5")
  const w = where.join(' AND ')
  const sortKey = str(req.query.sort, 12)
  const order = ({ stock: 'p.stock ASC', sold: 'p.sold DESC', price: `${PRICE_SQL} DESC`, new: 'p.id DESC' } as Record<string, string>)[sortKey] ?? 'p.hall, p.id'
  const [{ n }] = await q<{ n: number }>(pool, `SELECT COUNT(*) AS n FROM products p WHERE ${w}`, args)
  const rows = await q(pool, `SELECT ${CARD_COLS}, p.status, p.updated_at FROM products p WHERE ${w} ORDER BY ${order} LIMIT ? OFFSET ?`, [...args, per, offset])
  const counts = await q(pool, "SELECT COUNT(*) AS total, SUM(status = 'active') AS active, SUM(status = 'hidden') AS hidden, SUM(sale_price IS NOT NULL AND (sale_ends_at IS NULL OR sale_ends_at > UTC_TIMESTAMP())) AS sale, SUM(featured) AS featured, SUM(badge <> 'preorder' AND stock <= 5) AS low FROM products WHERE sandbox_id = ?", [sbxOf(req)])
  res.json({
    data: rows.map((r) => ({ ...toCard(r), status: r.status as string, updatedAt: iso(r.updated_at) })), total: Number(n), page, pages: Math.max(1, Math.ceil(Number(n) / per)), per,
    counts: Object.fromEntries(Object.entries(counts[0] ?? {}).map(([k, v]) => [k, Number(v ?? 0)])),
  })
})

adminRouter.get('/products/:id', async (req, res) => {
  const [r] = await q(pool, 'SELECT * FROM products WHERE sandbox_id = ? AND id = ?', [sbxOf(req), intParam(req.params.id)])
  if (!r) throw notFound('找不到這個商品')
  // 後台編輯要看到原始的特價設定（即使已過期）
  res.json({ product: { ...toDetail(r), rawSalePrice: r.sale_price === null ? null : Number(r.sale_price), rawSaleEndsAt: iso(r.sale_ends_at), imageId: r.image_id ?? null } })
})

/** 特價截止時間：表單送的是台灣時間 YYYY-MM-DDTHH:mm */
const twToUtc = (s: string) => (s ? new Date(s + ':00+08:00') : null)

async function checkImage(req: Request, id: number | null) {
  if (!id) return null
  const [img] = await q(pool, 'SELECT id FROM images WHERE sandbox_id = ? AND id = ?', [sbxOf(req), id])
  if (!img) throw badRequest('圖片不存在，請重新上傳', { imageId: '圖片不存在' })
  return id
}

function productValues(d: z.infer<typeof productSchema>) {
  const sale = d.salePrice === '' ? null : d.salePrice
  const ends = sale === null ? null : twToUtc(d.saleEndsAt)
  if (ends && ends.getTime() <= Date.now()) throw badRequest('特價截止時間要在現在之後', { saleEndsAt: '特價截止時間要在現在之後' })
  return { sale, ends }
}

adminRouter.post('/products', async (req, res) => {
  const d = body(req, productSchema)
  const { sale, ends } = productValues(d)
  const imageId = await checkImage(req, d.imageId)
  const [{ n }] = await q<{ n: number }>(pool, 'SELECT COUNT(*) AS n FROM products WHERE sandbox_id = ? AND hall = ?', [sbxOf(req), d.hall])
  let sku = `${d.hall.slice(0, 2).toUpperCase()}-${String(201 + Number(n)).padStart(3, '0')}`
  while ((await q(pool, 'SELECT 1 FROM products WHERE sandbox_id = ? AND sku = ?', [sbxOf(req), sku])).length) sku = sku.replace(/\d+$/, (x) => String(Number(x) + 1).padStart(3, '0'))
  const r = await exec(pool, 'INSERT INTO products (sandbox_id, sku, hall, name, series, price, sale_price, sale_ends_at, featured, stock, badge, age, size, material, summary, description, stats, art, image_id, status) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)', [
    sbxOf(req), sku, d.hall, d.name, d.series, d.price, sale, ends, d.featured ? 1 : 0, d.stock, d.badge, d.age, d.size, d.material, d.summary, d.description, JSON.stringify(d.stats), JSON.stringify(d.art), imageId, d.status,
  ])
  await log(req, '新增商品', d.name, `${HALL_INFO[d.hall].name}・${d.status === 'active' ? '上架' : '未上架'}${sale ? `・特價 ${money(sale)}` : ''}`)
  res.status(201).json({ id: r.insertId, sku })
})

adminRouter.put('/products/:id', async (req, res) => {
  const id = intParam(req.params.id)
  const d = body(req, productSchema)
  const [old] = await q(pool, 'SELECT * FROM products WHERE sandbox_id = ? AND id = ?', [sbxOf(req), id])
  if (!old) throw notFound('找不到這個商品')
  const { sale, ends } = productValues(d)
  const imageId = await checkImage(req, d.imageId)
  await exec(pool, 'UPDATE products SET hall = ?, name = ?, series = ?, price = ?, sale_price = ?, sale_ends_at = ?, featured = ?, stock = ?, badge = ?, age = ?, size = ?, material = ?, summary = ?, description = ?, stats = ?, art = ?, image_id = ?, status = ? WHERE id = ?', [
    d.hall, d.name, d.series, d.price, sale, ends, d.featured ? 1 : 0, d.stock, d.badge, d.age, d.size, d.material, d.summary, d.description, JSON.stringify(d.stats), JSON.stringify(d.art), imageId, d.status, id,
  ])
  const changes: string[] = []
  if (Number(old.price) !== d.price) changes.push(`原價 ${money(Number(old.price))} → ${money(d.price)}`)
  const oldSale = saleActive(old) ? Number(old.sale_price) : null
  if (oldSale !== sale) changes.push(sale ? `特價 ${money(sale)}` : '取消特價')
  if (!!Number(old.featured) !== d.featured) changes.push(d.featured ? '設為主打' : '取消主打')
  if (old.status !== d.status) changes.push(d.status === 'active' ? '上架' : '下架')
  if (Number(old.stock) !== d.stock) changes.push(`庫存 ${old.stock} → ${d.stock}`)
  await log(req, sale && oldSale !== sale ? '設定特價' : '修改商品', d.name, changes.join('、') || '更新內容')
  res.json({ ok: true })
})

adminRouter.patch('/products/:id/stock', async (req, res) => {
  const id = intParam(req.params.id)
  const { delta } = body(req, stockSchema)
  const [p] = await q(pool, 'SELECT name, stock FROM products WHERE sandbox_id = ? AND id = ?', [sbxOf(req), id])
  if (!p) throw notFound('找不到這個商品')
  const next = Number(p.stock) + delta
  if (next < 0) throw badRequest(`庫存只有 ${p.stock} 件，不能扣到負數`)
  await exec(pool, 'UPDATE products SET stock = ? WHERE id = ?', [next, id])
  await log(req, '調整庫存', p.name as string, `${delta > 0 ? '+' : ''}${delta}（${p.stock} → ${next}）`)
  res.json({ stock: next })
})

/** 快速切換：上下架、主打 */
adminRouter.patch('/products/:id/flags', async (req, res) => {
  const id = intParam(req.params.id)
  const d = body(req, z.object({ status: z.enum(['active', 'hidden']).optional(), featured: z.boolean().optional() }))
  const [p] = await q(pool, 'SELECT name FROM products WHERE sandbox_id = ? AND id = ?', [sbxOf(req), id])
  if (!p) throw notFound('找不到這個商品')
  if (d.status) await exec(pool, 'UPDATE products SET status = ? WHERE id = ?', [d.status, id])
  if (d.featured !== undefined) await exec(pool, 'UPDATE products SET featured = ? WHERE id = ?', [d.featured ? 1 : 0, id])
  await log(req, d.status ? (d.status === 'active' ? '上架' : '下架') : d.featured ? '設為主打' : '取消主打', p.name as string, '')
  res.json({ ok: true })
})

adminRouter.delete('/products/:id', async (req, res) => {
  const id = intParam(req.params.id)
  const [p] = await q(pool, 'SELECT name FROM products WHERE sandbox_id = ? AND id = ?', [sbxOf(req), id])
  if (!p) throw notFound('找不到這個商品')
  const [used] = await q(pool, 'SELECT 1 FROM order_items WHERE sandbox_id = ? AND product_id = ? LIMIT 1', [sbxOf(req), id])
  if (used) throw conflict('這個商品已經有訂單紀錄，不能刪除；可以改成「下架」')
  await exec(pool, 'DELETE FROM products WHERE id = ?', [id])
  await log(req, '刪除商品', p.name as string, '')
  res.json({ ok: true })
})

/** 上傳商品圖片：直接送圖片的原始內容（不是 JSON），用檔頭判斷格式，最大 1.5 MB */
const IMAGE_MAX = 1.5 * 1024 * 1024
adminRouter.post('/images', express.raw({ type: ['image/jpeg', 'image/png', 'image/webp'], limit: IMAGE_MAX }), async (req, res) => {
  const buf = req.body as Buffer
  if (!Buffer.isBuffer(buf) || !buf.length) throw badRequest('請選擇 JPG、PNG 或 WebP 圖片（最大 1.5 MB）')
  const mime = buf.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff])) ? 'image/jpeg'
    : buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) ? 'image/png'
      : buf.subarray(0, 4).toString('latin1') === 'RIFF' && buf.subarray(8, 12).toString('latin1') === 'WEBP' ? 'image/webp' : ''
  if (!mime) throw badRequest('檔案內容不是 JPG、PNG 或 WebP 圖片')
  const [{ n }] = await q<{ n: number }>(pool, 'SELECT COUNT(*) AS n FROM images WHERE sandbox_id = ?', [sbxOf(req)])
  if (Number(n) >= 60) throw new HttpError(429, '示範環境最多上傳 60 張圖片，可以先到「重設示範資料」清空', 'TOO_MANY_IMAGES')
  const r = await exec(pool, 'INSERT INTO images (sandbox_id, mime, bytes, size, sha) VALUES (?, ?, ?, ?, ?)', [sbxOf(req), mime, buf, buf.length, createHash('sha256').update(buf).digest('hex').slice(0, 16)])
  res.status(201).json({ id: r.insertId, url: `/api/img/${r.insertId}` })
})

/* ------------------------------------------------------------ 訂單 */
adminRouter.get('/orders', async (req, res) => {
  const { page, per, offset } = pageOf(req)
  const where = ['o.sandbox_id = ?']; const args: unknown[] = [sbxOf(req)]
  const kind = str(req.query.kind, 6); if (['shop', 'kuji', 'ship'].includes(kind)) { where.push('o.kind = ?'); args.push(kind) }
  const status = str(req.query.status, 10); if (status in ORDER_STATUS) { where.push('o.status = ?'); args.push(status) }
  const kw = str(req.query.q); if (kw) { where.push('(o.no LIKE ? OR u.name LIKE ? OR o.recipient LIKE ? OR u.email LIKE ?)'); args.push(like(kw), like(kw), like(kw), like(kw)) }
  const w = where.join(' AND ')
  const [{ n }] = await q<{ n: number }>(pool, `SELECT COUNT(*) AS n FROM orders o JOIN users u ON u.id = o.user_id WHERE ${w}`, args)
  const rows = await q(pool, `SELECT o.*, u.name AS member, u.email, (SELECT SUM(qty) FROM order_items i WHERE i.order_id = o.id) AS qty FROM orders o JOIN users u ON u.id = o.user_id WHERE ${w} ORDER BY o.created_at DESC, o.id DESC LIMIT ? OFFSET ?`, [...args, per, offset])
  const counts = await q(pool, "SELECT status, COUNT(*) AS n FROM orders WHERE sandbox_id = ? AND (? = '' OR kind = ?) GROUP BY status", [sbxOf(req), kind, kind])
  res.json({
    data: rows.map((o) => ({
      no: o.no as string, kind: o.kind as string, status: o.status as OrderStatus, total: Number(o.total), qty: Number(o.qty ?? 0), member: o.member as string, email: o.email as string,
      recipient: o.recipient as string, shipMethod: o.ship_method as string, trackingNo: o.tracking_no as string, createdAt: iso(o.created_at),
    })),
    total: Number(n), page, pages: Math.max(1, Math.ceil(Number(n) / per)), per, counts: Object.fromEntries(counts.map((c) => [c.status as string, Number(c.n)])),
  })
})

adminRouter.get('/orders/:no', async (req, res) => {
  const [o] = await q(pool, 'SELECT o.*, u.name AS member, u.email FROM orders o JOIN users u ON u.id = o.user_id WHERE o.sandbox_id = ? AND o.no = ?', [sbxOf(req), str(req.params.no, 20)])
  if (!o) throw notFound('找不到這筆訂單')
  const items = await q(pool, 'SELECT i.*, p.art FROM order_items i LEFT JOIN products p ON p.id = i.product_id WHERE i.order_id = ? ORDER BY i.id', [o.id])
  const prizes = o.kind === 'ship' ? await q(pool, 'SELECT p.tier, p.name, p.art FROM kuji_draws d JOIN kuji_prizes p ON p.id = d.prize_id WHERE d.ship_order_id = ?', [o.id])
    : o.kind === 'kuji' ? await q(pool, 'SELECT p.tier, p.name, p.art, d.ticket_no FROM kuji_draws d JOIN kuji_prizes p ON p.id = d.prize_id WHERE d.order_id = ? ORDER BY d.ticket_no', [o.id]) : []
  res.json({
    order: {
      no: o.no, kind: o.kind, status: o.status, member: o.member, email: o.email, subtotal: Number(o.subtotal), shippingFee: Number(o.shipping_fee), discount: Number(o.discount), total: Number(o.total),
      coupon: o.coupon_code, shipMethod: o.ship_method, recipient: o.recipient, phone: o.phone, address: o.address, note: o.note, trackingNo: o.tracking_no,
      createdAt: iso(o.created_at), paidAt: iso(o.paid_at), shippedAt: iso(o.shipped_at), deliveredAt: iso(o.delivered_at), cancelledAt: iso(o.cancelled_at),
      items: items.map((i) => ({ productId: i.product_id, hall: i.hall, name: i.name, price: Number(i.price), qty: Number(i.qty), art: json<Art | null>(i.art, null) })),
      prizes: prizes.map((p) => ({ tier: p.tier as string, name: p.name as string, ticketNo: p.ticket_no ? Number(p.ticket_no) : null, art: json<Art | null>(p.art, null) })),
    },
  })
})

/** 訂單狀態：待出貨 → 已出貨（填物流單號）→ 已送達；待付款／待出貨可取消（還原庫存） */
adminRouter.patch('/orders/:no/status', async (req, res) => {
  const d = body(req, orderStatusSchema)
  await tx(async (conn) => {
    const [o] = await q(conn, 'SELECT * FROM orders WHERE sandbox_id = ? AND no = ? FOR UPDATE', [sbxOf(req), str(req.params.no, 20)])
    if (!o) throw notFound('找不到這筆訂單')
    if (o.kind === 'kuji') throw badRequest('一番賞抽籤訂單不需要出貨；賞品出貨請到「賞品出貨」訂單處理')
    const from = o.status as OrderStatus
    const ok = (d.status === 'shipped' && from === 'paid') || (d.status === 'delivered' && from === 'shipped') || (d.status === 'cancelled' && (from === 'pending' || from === 'paid'))
    if (!ok) throw new HttpError(409, `「${ORDER_STATUS[from].label}」的訂單不能改成「${ORDER_STATUS[d.status].label}」`, 'BAD_TRANSITION')
    const now = new Date()
    if (d.status === 'shipped') {
      const tracking = d.trackingNo || `TW${String(Date.now()).slice(-9)}`
      await exec(conn, "UPDATE orders SET status = 'shipped', shipped_at = ?, tracking_no = ? WHERE id = ?", [now, tracking, o.id])
      if (o.kind === 'ship') await exec(conn, "UPDATE kuji_draws SET status = 'shipped' WHERE ship_order_id = ?", [o.id])
    } else if (d.status === 'delivered') {
      await exec(conn, "UPDATE orders SET status = 'delivered', delivered_at = ? WHERE id = ?", [now, o.id])
    } else {
      if (o.kind === 'shop') {
        const items = await q(conn, 'SELECT product_id, qty FROM order_items WHERE order_id = ?', [o.id])
        for (const it of items) if (it.product_id) await exec(conn, "UPDATE products SET stock = CASE WHEN badge = 'preorder' THEN stock ELSE stock + ? END, sold = GREATEST(0, sold - ?) WHERE id = ?", [it.qty, it.qty, it.product_id])
        if (o.coupon_code) await exec(conn, 'UPDATE coupons SET used = GREATEST(0, used - 1) WHERE sandbox_id = ? AND code = ?', [sbxOf(req), o.coupon_code])
      }
      if (o.kind === 'ship') await exec(conn, "UPDATE kuji_draws SET status = 'kept', ship_order_id = NULL WHERE ship_order_id = ?", [o.id])
      await exec(conn, "UPDATE orders SET status = 'cancelled', cancelled_at = ? WHERE id = ?", [now, o.id])
    }
  })
  await log(req, d.status === 'shipped' ? '出貨' : d.status === 'delivered' ? '確認送達' : '取消訂單', `訂單 ${str(req.params.no, 20)}`, d.trackingNo ? `物流單號 ${d.trackingNo}` : '')
  res.json({ ok: true })
})

/** 批次出貨：勾選多筆待出貨訂單一次出貨 */
adminRouter.post('/orders/ship', async (req, res) => {
  const { nos } = body(req, z.object({ nos: z.array(z.string().regex(/^PT\d{6,14}$/)).min(1, '請先勾選訂單').max(100) }))
  const rows = await q(pool, "SELECT id, kind FROM orders WHERE sandbox_id = ? AND no IN (?) AND status = 'paid' AND kind IN ('shop','ship')", [sbxOf(req), nos])
  const now = new Date()
  for (const [i, o] of rows.entries()) {
    await exec(pool, "UPDATE orders SET status = 'shipped', shipped_at = ?, tracking_no = ? WHERE id = ?", [now, `TW${String(Date.now() + i).slice(-9)}`, o.id])
    if (o.kind === 'ship') await exec(pool, "UPDATE kuji_draws SET status = 'shipped' WHERE ship_order_id = ?", [o.id])
  }
  await log(req, '出貨', `訂單 ${rows.length} 筆`, '批次出貨')
  res.json({ shipped: rows.length, skipped: nos.length - rows.length })
})

/* ------------------------------------------------------------ 一番賞 */
adminRouter.get('/kuji', async (req, res) => {
  const boxes = await boxSummaries(sbxOf(req), true)
  const stats = await q(pool, 'SELECT box_id, COUNT(*) AS n, COUNT(DISTINCT user_id) AS people FROM kuji_draws WHERE sandbox_id = ? GROUP BY box_id', [sbxOf(req)])
  res.json({ data: boxes.map((b) => { const s = stats.find((x) => x.box_id === b.id); return { ...b, drawn: Number(s?.n ?? 0), people: Number(s?.people ?? 0), revenue: (b.total - b.left) * b.price } }) })
})

adminRouter.get('/kuji/:id', async (req, res) => {
  const box = await loadBox(pool, sbxOf(req), intParam(req.params.id))
  if (!box) throw notFound('找不到這個一番賞')
  const draws = await q(pool, 'SELECT d.ticket_no, d.created_at, p.tier, p.name, u.name AS who FROM kuji_draws d JOIN kuji_prizes p ON p.id = d.prize_id JOIN users u ON u.id = d.user_id WHERE d.box_id = ? ORDER BY d.id DESC LIMIT 50', [box.id])
  res.json({ box, draws: draws.map((d) => ({ ticketNo: Number(d.ticket_no), tier: d.tier as string, prize: d.name as string, who: d.who as string, at: iso(d.created_at) })) })
})

const kujiCreateSchema = z.object({
  hall: z.enum(HALLS, { message: '請選擇主題館' }),
  name: z.string().trim().min(4, '名稱至少 4 個字').max(40),
  tagline: z.string().trim().max(60).default(''),
  price: z.coerce.number().int().min(50, '每抽至少 50 元').max(5000),
  status: z.enum(['draft', 'open']),
  prizes: z.array(z.object({
    tier: z.enum(KUJI_TIERS), name: z.string().trim().min(2, '請填賞品名稱').max(40), spec: z.string().trim().max(40).default(''),
    qty: z.coerce.number().int().min(1, '數量至少 1').max(500),
    art: z.object({ kind: z.string().max(16), seed: z.coerce.number().int().min(0).max(999999), palette: z.array(z.string().regex(/^#[0-9a-f]{6}$/i)).max(4).optional() }),
  })).min(2, '至少要有 2 個賞').max(8),
}).refine((d) => new Set(d.prizes.map((p) => p.tier)).size === d.prizes.length, { message: '賞別不能重複', path: ['prizes'] })
  .refine((d) => d.prizes.filter((p) => p.tier === 'LAST').every((p) => p.qty === 1), { message: 'Last One 賞只能有 1 個', path: ['prizes'] })
  .refine((d) => d.prizes.some((p) => p.tier !== 'LAST'), { message: '至少要有一個一般賞', path: ['prizes'] })

adminRouter.post('/kuji', async (req, res) => {
  const d = body(req, kujiCreateSchema)
  const id = await tx(async (conn) => {
    const r = await exec(conn, 'INSERT INTO kuji_boxes (sandbox_id, hall, name, tagline, price, status, opened_at) VALUES (?, ?, ?, ?, ?, ?, ?)', [sbxOf(req), d.hall, d.name, d.tagline, d.price, d.status, d.status === 'open' ? new Date() : null])
    const order = [...KUJI_TIERS]
    const prizes = [...d.prizes].sort((a, b) => order.indexOf(a.tier) - order.indexOf(b.tier))
    await exec(conn, 'INSERT INTO kuji_prizes (sandbox_id, box_id, tier, name, spec, qty_total, qty_left, art, sort) VALUES ?', [prizes.map((p, i) => [sbxOf(req), r.insertId, p.tier, p.name, p.spec, p.qty, p.qty, JSON.stringify(p.art), i])])
    return r.insertId
  })
  const tickets = d.prizes.filter((p) => p.tier !== 'LAST').reduce((s, p) => s + p.qty, 0)
  await log(req, d.status === 'open' ? '開抽一番賞' : '新增一番賞', d.name, `${tickets} 籤・每抽 ${money(d.price)} 元`)
  res.status(201).json({ id })
})

adminRouter.patch('/kuji/:id/status', async (req, res) => {
  const id = intParam(req.params.id)
  const { status } = body(req, kujiBoxStatusSchema)
  const box = await loadBox(pool, sbxOf(req), id)
  if (!box) throw notFound('找不到這個一番賞')
  if (status === 'open' && box.left === 0) throw conflict('已經抽完了，請先補籤再開抽')
  if (box.status === status) throw conflict(`這個一番賞已經是「${status === 'open' ? '開抽中' : '已結束'}」`)
  await exec(pool, `UPDATE kuji_boxes SET status = ?, version = version + 1, ${status === 'open' ? 'opened_at' : 'closed_at'} = ? WHERE id = ?`, [status, new Date(), id])
  await log(req, status === 'open' ? '開抽一番賞' : '結束一番賞', box.name, `剩餘 ${box.left} / ${box.total} 籤`)
  res.json({ ok: true })
})

/** 補籤：增加某個賞別的數量（總數與剩餘都增加） */
adminRouter.post('/kuji/:id/restock', async (req, res) => {
  const id = intParam(req.params.id)
  const d = body(req, kujiRestockSchema)
  const box = await loadBox(pool, sbxOf(req), id)
  if (!box) throw notFound('找不到這個一番賞')
  const prize = box.prizes.find((p) => p.id === d.prizeId)
  if (!prize) throw notFound('找不到這個賞別')
  if (prize.tier === 'LAST') throw badRequest('Last One 賞固定 1 個，不能補籤')
  await exec(pool, 'UPDATE kuji_prizes SET qty_total = qty_total + ?, qty_left = qty_left + ? WHERE id = ?', [d.qty, d.qty, prize.id])
  await exec(pool, "UPDATE kuji_boxes SET version = version + 1, status = IF(status = 'soldout', 'closed', status) WHERE id = ?", [id])
  await log(req, '補籤', box.name, `${tierLabel(prize.tier)} +${d.qty}`)
  res.json({ ok: true })
})

/* ------------------------------------------------------------ 優惠碼 */
adminRouter.get('/coupons', async (req, res) => {
  const rows = await q(pool, 'SELECT c.*, u.name AS owner FROM coupons c LEFT JOIN users u ON u.id = c.user_id WHERE c.sandbox_id = ? ORDER BY c.user_id IS NOT NULL, c.id DESC LIMIT 200', [sbxOf(req)])
  res.json({ data: rows.map((c) => ({ id: c.id as number, code: c.code as string, kind: c.kind as string, value: Number(c.value), minSpend: Number(c.min_spend), usageLimit: Number(c.usage_limit), used: Number(c.used), expiresAt: c.expires_at ? String(c.expires_at).slice(0, 10) : '', active: !!Number(c.active), owner: (c.owner as string) ?? null, createdAt: iso(c.created_at) })) })
})
adminRouter.post('/coupons', async (req, res) => {
  const d = body(req, couponSchema)
  const [dup] = await q(pool, 'SELECT 1 FROM coupons WHERE sandbox_id = ? AND code = ?', [sbxOf(req), d.code])
  if (dup) throw conflict('這個優惠碼已經存在', { code: '優惠碼已經存在' })
  const r = await exec(pool, 'INSERT INTO coupons (sandbox_id, code, kind, value, min_spend, usage_limit, expires_at, active) VALUES (?, ?, ?, ?, ?, ?, ?, ?)', [sbxOf(req), d.code, d.kind, d.value, d.minSpend, d.usageLimit, d.expiresAt || null, d.active ? 1 : 0])
  await log(req, '新增優惠碼', d.code, d.kind === 'percent' ? `${100 - d.value} 折` : `折 ${money(d.value)} 元`)
  res.status(201).json({ id: r.insertId })
})
adminRouter.put('/coupons/:id', async (req, res) => {
  const id = intParam(req.params.id)
  const d = body(req, couponSchema)
  const [c] = await q(pool, 'SELECT code FROM coupons WHERE sandbox_id = ? AND id = ?', [sbxOf(req), id])
  if (!c) throw notFound('找不到這個優惠碼')
  const [dup] = await q(pool, 'SELECT 1 FROM coupons WHERE sandbox_id = ? AND code = ? AND id <> ?', [sbxOf(req), d.code, id])
  if (dup) throw conflict('這個優惠碼已經存在', { code: '優惠碼已經存在' })
  await exec(pool, 'UPDATE coupons SET code = ?, kind = ?, value = ?, min_spend = ?, usage_limit = ?, expires_at = ?, active = ? WHERE id = ?', [d.code, d.kind, d.value, d.minSpend, d.usageLimit, d.expiresAt || null, d.active ? 1 : 0, id])
  await log(req, '修改優惠碼', d.code, d.active ? '啟用' : '停用')
  res.json({ ok: true })
})

/* ------------------------------------------------------------ 會員 */
adminRouter.get('/members', async (req, res) => {
  const { page, per, offset } = pageOf(req)
  const where = ["u.sandbox_id = ?", "u.role = 'member'"]; const args: unknown[] = [sbxOf(req)]
  const kw = str(req.query.q); if (kw) { where.push('(u.name LIKE ? OR u.email LIKE ? OR u.phone LIKE ?)'); args.push(like(kw), like(kw), like(kw)) }
  const w = where.join(' AND ')
  const [{ n }] = await q<{ n: number }>(pool, `SELECT COUNT(*) AS n FROM users u WHERE ${w}`, args)
  const rows = await q(pool, `SELECT u.id, u.name, u.email, u.phone, u.status, u.created_at, u.last_login_at,
      (SELECT COUNT(*) FROM orders o WHERE o.user_id = u.id AND o.status IN ${PAID}) AS orders,
      (SELECT COALESCE(SUM(total), 0) FROM orders o WHERE o.user_id = u.id AND o.status IN ${PAID}) AS spend,
      (SELECT COUNT(*) FROM kuji_draws d WHERE d.user_id = u.id) AS draws
    FROM users u WHERE ${w} ORDER BY spend DESC, u.id LIMIT ? OFFSET ?`, [...args, per, offset])
  res.json({
    data: rows.map((u) => ({ id: u.id as number, name: u.name as string, email: u.email as string, phone: u.phone as string, status: u.status as string, orders: Number(u.orders), spend: Number(u.spend), draws: Number(u.draws), createdAt: iso(u.created_at), lastLoginAt: iso(u.last_login_at) })),
    total: Number(n), page, pages: Math.max(1, Math.ceil(Number(n) / per)), per,
  })
})
adminRouter.patch('/members/:id/status', async (req, res) => {
  const id = intParam(req.params.id)
  const { status } = body(req, userStatusSchema)
  const [u] = await q(pool, "SELECT name FROM users WHERE sandbox_id = ? AND id = ? AND role = 'member'", [sbxOf(req), id])
  if (!u) throw notFound('找不到這位會員')
  await exec(pool, 'UPDATE users SET status = ?, token_version = token_version + 1 WHERE id = ?', [status, id])
  await log(req, status === 'active' ? '恢復會員' : '停權', u.name as string, '')
  res.json({ ok: true })
})

adminRouter.get('/logs', async (req, res) => {
  const { page, per, offset } = pageOf(req, 30)
  const [{ n }] = await q<{ n: number }>(pool, 'SELECT COUNT(*) AS n FROM admin_logs WHERE sandbox_id = ?', [sbxOf(req)])
  const rows = await q(pool, 'SELECT l.*, u.name FROM admin_logs l LEFT JOIN users u ON u.id = l.user_id WHERE l.sandbox_id = ? ORDER BY l.id DESC LIMIT ? OFFSET ?', [sbxOf(req), per, offset])
  res.json({ data: rows.map((l: Row) => ({ action: l.action as string, target: l.target as string, detail: l.detail as string, who: (l.name as string) ?? '', at: iso(l.created_at) })), total: Number(n), page, pages: Math.max(1, Math.ceil(Number(n) / per)), per })
})

export type { Hall }
