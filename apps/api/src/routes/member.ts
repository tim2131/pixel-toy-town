// 會員：購物車、優惠碼、結帳與模擬付款、訂單、收藏、一番賞抽籤、賞品櫃出貨、集章
import { randomBytes } from 'node:crypto'
import { Router, type Request } from 'express'
import { z } from 'zod'
import {
  cartMergeSchema, cartSetSchema, checkoutSchema, couponCheckSchema, kujiDrawSchema, MAX_QTY, ORDER_STATUS, paySchema, PRIZE_SHIP_FEE,
  shipPrizesSchema, stampSchema, type Art, type OrderStatus,
} from '@ptt/shared'
import { exec, json, pool, q, tx, type Db, type Row } from '../db/pool'
import { badRequest, HttpError, notFound } from '../lib/errors'
import { requireRole } from '../middleware/auth'
import { body } from '../middleware/validate'
import { cartCount, cartLines, checkCoupon, iso, restock, totals } from '../services/shop'
import { boxSummaries, draw, loadBox, recentDraws } from '../services/kuji'
import { liveOrderNo } from '../services/sandbox'
import { addStamp, stampBook } from '../services/stamps'

export const memberRouter = Router()
const member = requireRole('member', 'admin')
const sbxOf = (req: Request) => req.sandbox!.id
const uid = (req: Request) => req.user!.id
const intParam = (v: unknown) => { const n = Number(v); if (!Number.isInteger(n) || n <= 0) throw notFound(); return n }

/* ------------------------------------------------------------ 購物車 */
async function cartView(req: Request, method: 'home' | 'store' = 'home', coupon = '') {
  const lines = await cartLines(pool, sbxOf(req), uid(req))
  let c: { code: string; discount: number; label: string } | null = null
  let couponError = ''
  const base = totals(lines, method)
  if (coupon) {
    try { c = await checkCoupon(pool, sbxOf(req), uid(req), coupon, base.subtotal) } catch (e) { couponError = (e as Error).message }
  }
  return { lines, ...totals(lines, method, c?.discount ?? 0), coupon: c, couponError, count: lines.reduce((s, l) => s + l.qty, 0) }
}

memberRouter.get('/cart', member, async (req, res) => {
  const method = req.query.ship === 'store' ? 'store' : 'home'
  const coupon = typeof req.query.coupon === 'string' ? req.query.coupon.trim().toUpperCase().slice(0, 20) : ''
  res.json(await cartView(req, method, coupon))
})

/** 商品（或選項）目前可賣的數量；有選項的商品一定要指定選項 */
async function sellable(db: Db, sbx: string, productId: number, optionId: number) {
  const [p] = await q(db, "SELECT p.id, p.stock, p.status, p.badge, EXISTS (SELECT 1 FROM product_options o WHERE o.product_id = p.id) AS has_options FROM products p WHERE p.sandbox_id = ? AND p.id = ?", [sbx, productId])
  if (!p || p.status !== 'active') return null
  const hasOptions = !!Number(p.has_options)
  if (hasOptions && !optionId) throw new HttpError(400, '請先選擇規格', 'NEED_OPTION', { option: '請先選擇規格' })
  if (!hasOptions && optionId) throw new HttpError(400, '這個商品沒有這個規格', 'BAD_OPTION')
  let stock = Number(p.stock)
  if (optionId) {
    const [o] = await q(db, 'SELECT stock FROM product_options WHERE id = ? AND product_id = ?', [optionId, productId])
    if (!o) throw new HttpError(400, '這個規格已經停售了', 'BAD_OPTION')
    stock = Number(o.stock)
  }
  return { preorder: p.badge === 'preorder', stock }
}

/** 設定某商品（某規格）的數量（0 = 移除）；add = true 時改為累加 */
memberRouter.put('/cart', member, async (req, res) => {
  const d = body(req, cartSetSchema.extend({ add: z.boolean().optional() }))
  const where = 'user_id = ? AND product_id = ? AND option_id = ?'
  const key = [uid(req), d.productId, d.optionId]
  if (d.qty === 0 && !d.add) {
    await exec(pool, `DELETE FROM cart_items WHERE ${where}`, key)
    res.json({ qty: 0, count: await cartCount(sbxOf(req), uid(req)) }); return
  }
  const p = await sellable(pool, sbxOf(req), d.productId, d.optionId)
  if (!p) throw notFound('找不到這個商品，可能已經下架了')
  const [cur] = await q(pool, `SELECT qty FROM cart_items WHERE ${where}`, key)
  let qty = d.add ? Number(cur?.qty ?? 0) + d.qty : d.qty
  if (qty > MAX_QTY) throw new HttpError(400, `每樣商品最多買 ${MAX_QTY} 件`, 'MAX_QTY')
  if (qty > 0 && !p.preorder) {
    if (p.stock <= 0) throw new HttpError(409, d.optionId ? '這個規格已經售完了' : '這個商品已經售完了', 'SOLD_OUT')
    if (qty > p.stock) { if (d.add) throw new HttpError(409, `庫存只剩 ${p.stock} 件，購物車裡已經有 ${cur?.qty ?? 0} 件`, 'NO_STOCK'); qty = p.stock }
  }
  if (qty <= 0) await exec(pool, `DELETE FROM cart_items WHERE ${where}`, key)
  else await exec(pool, 'INSERT INTO cart_items (sandbox_id, user_id, product_id, option_id, qty) VALUES (?, ?, ?, ?, ?) ON DUPLICATE KEY UPDATE qty = VALUES(qty)', [sbxOf(req), ...key, qty])
  res.json({ qty, count: await cartCount(sbxOf(req), uid(req)) })
})

/** 登入前放在瀏覽器的購物車，登入後合併進來（數量相加、超過庫存或上限自動調整；已失效的規格略過） */
memberRouter.post('/cart/merge', member, async (req, res) => {
  const { items } = body(req, cartMergeSchema)
  const skipped: number[] = []
  for (const it of items) {
    let p: Awaited<ReturnType<typeof sellable>> = null
    try { p = await sellable(pool, sbxOf(req), it.productId, it.optionId) } catch { p = null }
    if (!p) { skipped.push(it.productId); continue }
    const key = [uid(req), it.productId, it.optionId]
    const [cur] = await q(pool, 'SELECT qty FROM cart_items WHERE user_id = ? AND product_id = ? AND option_id = ?', key)
    const cap = p.preorder ? MAX_QTY : Math.min(MAX_QTY, p.stock)
    const qty = Math.min(cap, Number(cur?.qty ?? 0) + it.qty)
    if (qty > 0) await exec(pool, 'INSERT INTO cart_items (sandbox_id, user_id, product_id, option_id, qty) VALUES (?, ?, ?, ?, ?) ON DUPLICATE KEY UPDATE qty = VALUES(qty)', [sbxOf(req), ...key, qty])
  }
  res.json({ count: await cartCount(sbxOf(req), uid(req)), skipped: skipped.length })
})

memberRouter.post('/coupon/check', member, async (req, res) => {
  const { code } = body(req, couponCheckSchema)
  const lines = await cartLines(pool, sbxOf(req), uid(req))
  res.json(await checkCoupon(pool, sbxOf(req), uid(req), code, totals(lines, 'home').subtotal))
})

/* ------------------------------------------------------------ 結帳：建立待付款訂單並保留庫存 */
memberRouter.post('/checkout', member, async (req, res) => {
  const d = body(req, checkoutSchema)
  const out = await tx(async (conn) => {
    const lines = await cartLines(conn, sbxOf(req), uid(req), true)
    if (!lines.length) throw new HttpError(400, '購物車是空的', 'EMPTY_CART')
    const bad = lines.find((l) => l.problem)
    if (bad) throw new HttpError(409, `「${bad.product.name}」${bad.problem}，請先調整購物車`, 'CART_PROBLEM')
    const sub = totals(lines, d.shipMethod).subtotal
    const coupon = d.coupon ? await checkCoupon(conn, sbxOf(req), uid(req), d.coupon, sub, true) : null
    const t = totals(lines, d.shipMethod, coupon?.discount ?? 0)
    const now = new Date()
    const r = await exec(conn, "INSERT INTO orders (sandbox_id, no, user_id, kind, status, subtotal, shipping_fee, discount, total, coupon_code, ship_method, recipient, phone, address, note) VALUES (?, ?, ?, 'shop', 'pending', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)", [
      sbxOf(req), 'TMP' + randomBytes(6).toString('hex'), uid(req), t.subtotal, t.shippingFee, t.discount, t.total, coupon?.code ?? '', d.shipMethod, d.recipient, d.phone, d.address, d.note,
    ])
    const no = liveOrderNo(now, r.insertId)
    await exec(conn, 'UPDATE orders SET no = ? WHERE id = ?', [no, r.insertId])
    await exec(conn, 'INSERT INTO order_items (sandbox_id, order_id, product_id, option_id, option_label, hall, name, price, qty) VALUES ?', [lines.map((l) => [sbxOf(req), r.insertId, l.product.id, l.option?.id ?? null, l.option?.label ?? '', l.product.hall, l.product.name, l.unit, l.qty])])
    for (const l of lines) {
      await exec(conn, "UPDATE products SET stock = CASE WHEN badge = 'preorder' THEN stock ELSE stock - ? END, sold = sold + ? WHERE id = ?", [l.qty, l.qty, l.product.id])
      if (l.option) await exec(conn, "UPDATE product_options SET stock = IF(? = 'preorder', stock, stock - ?), sold = sold + ? WHERE id = ?", [l.product.badge, l.qty, l.qty, l.option.id])
    }
    if (coupon) await exec(conn, 'UPDATE coupons SET used = used + 1 WHERE sandbox_id = ? AND code = ?', [sbxOf(req), coupon.code])
    await exec(conn, 'DELETE FROM cart_items WHERE user_id = ?', [uid(req)])
    // 順手記下收件資料，下次結帳自動帶入
    await exec(conn, "UPDATE users SET phone = IF(phone = '', ?, phone), address = IF(address = '', ?, address) WHERE id = ?", [d.phone, d.shipMethod === 'home' ? d.address : '', uid(req)])
    return { no, total: t.total }
  })
  res.status(201).json(out)
})

async function ownOrder(req: Request, no: string, lock = false) {
  if (!/^PT\d{6,14}$/.test(no)) throw notFound('找不到這筆訂單')
  const [o] = await q(pool, `SELECT * FROM orders WHERE sandbox_id = ? AND user_id = ? AND no = ?${lock ? ' FOR UPDATE' : ''}`, [sbxOf(req), uid(req), no])
  if (!o) throw notFound('找不到這筆訂單')
  return o
}

/** 模擬付款：示範環境不串真實金流 */
memberRouter.post('/orders/:no/pay', member, async (req, res) => {
  body(req, paySchema)
  const o = await ownOrder(req, String(req.params.no))
  if (o.status !== 'pending') throw new HttpError(409, o.status === 'cancelled' ? '這筆訂單已經取消了' : '這筆訂單已經付款了', 'NOT_PENDING')
  await exec(pool, "UPDATE orders SET status = 'paid', paid_at = ? WHERE id = ? AND status = 'pending'", [new Date(), o.id])
  res.json({ ok: true })
})

/** 取消待付款訂單：庫存與優惠碼次數還原 */
memberRouter.post('/orders/:no/cancel', member, async (req, res) => {
  await tx(async (conn) => {
    const [o] = await q(conn, 'SELECT * FROM orders WHERE sandbox_id = ? AND user_id = ? AND no = ? FOR UPDATE', [sbxOf(req), uid(req), String(req.params.no)])
    if (!o) throw notFound('找不到這筆訂單')
    if (o.status !== 'pending') throw new HttpError(409, '只有待付款的訂單可以自行取消；已付款的訂單請聯絡客服', 'NOT_PENDING')
    await restock(conn, o.id)
    if (o.coupon_code) await exec(conn, 'UPDATE coupons SET used = GREATEST(0, used - 1) WHERE sandbox_id = ? AND code = ?', [sbxOf(req), o.coupon_code])
    await exec(conn, "UPDATE orders SET status = 'cancelled', cancelled_at = ? WHERE id = ?", [new Date(), o.id])
  })
  res.json({ ok: true })
})

const toOrder = (o: Row, items: Row[]) => ({
  no: o.no as string, kind: o.kind as string, status: o.status as OrderStatus, statusLabel: ORDER_STATUS[o.status as OrderStatus]?.label ?? '',
  subtotal: Number(o.subtotal), shippingFee: Number(o.shipping_fee), discount: Number(o.discount), total: Number(o.total), coupon: o.coupon_code as string,
  shipMethod: o.ship_method as string, recipient: o.recipient as string, phone: o.phone as string, address: o.address as string, note: o.note as string,
  trackingNo: o.tracking_no as string, createdAt: iso(o.created_at), paidAt: iso(o.paid_at), shippedAt: iso(o.shipped_at), deliveredAt: iso(o.delivered_at), cancelledAt: iso(o.cancelled_at),
  items: items.map((i) => ({ productId: i.product_id as number | null, hall: i.hall as string, name: i.name as string, option: (i.option_label as string) || '', price: Number(i.price), qty: Number(i.qty), art: json<Art | null>(i.art, null) })),
})

memberRouter.get('/my/orders', member, async (req, res) => {
  const kind = ['shop', 'kuji', 'ship'].includes(String(req.query.kind)) ? String(req.query.kind) : null
  const rows = await q(pool, `SELECT * FROM orders WHERE sandbox_id = ? AND user_id = ?${kind ? ' AND kind = ?' : ''} ORDER BY created_at DESC, id DESC LIMIT 100`, kind ? [sbxOf(req), uid(req), kind] : [sbxOf(req), uid(req)])
  const items = rows.length ? await q(pool, 'SELECT i.*, p.art FROM order_items i LEFT JOIN products p ON p.id = i.product_id WHERE i.order_id IN (?) ORDER BY i.id', [rows.map((r) => r.id)]) : []
  res.json({ data: rows.map((o) => toOrder(o, items.filter((i) => i.order_id === o.id))) })
})

memberRouter.get('/my/orders/:no', member, async (req, res) => {
  const o = await ownOrder(req, String(req.params.no))
  const items = await q(pool, 'SELECT i.*, p.art FROM order_items i LEFT JOIN products p ON p.id = i.product_id WHERE i.order_id = ? ORDER BY i.id', [o.id])
  const prizes = o.kind === 'ship' ? await q(pool, 'SELECT p.tier, p.name, p.art FROM kuji_draws d JOIN kuji_prizes p ON p.id = d.prize_id WHERE d.ship_order_id = ?', [o.id]) : []
  res.json({ order: { ...toOrder(o, items), prizes: prizes.map((p) => ({ tier: p.tier as string, name: p.name as string, art: json<Art | null>(p.art, null) })) } })
})

/* ------------------------------------------------------------ 收藏 */
memberRouter.get('/my/favorites', member, async (req, res) => {
  const { CARD_COLS, toCard } = await import('../services/shop')
  const rows = await q(pool, `SELECT ${CARD_COLS} FROM favorites f JOIN products p ON p.id = f.product_id WHERE f.user_id = ? AND p.status = 'active' ORDER BY f.created_at DESC`, [uid(req)])
  res.json({ data: rows.map(toCard) })
})
memberRouter.put('/favorites/:id', member, async (req, res) => {
  const id = intParam(req.params.id)
  const [p] = await q(pool, "SELECT id FROM products WHERE sandbox_id = ? AND id = ? AND status = 'active'", [sbxOf(req), id])
  if (!p) throw notFound('找不到這個商品')
  await exec(pool, 'INSERT IGNORE INTO favorites (sandbox_id, user_id, product_id) VALUES (?, ?, ?)', [sbxOf(req), uid(req), id])
  res.json({ favorite: true })
})
memberRouter.delete('/favorites/:id', member, async (req, res) => {
  await exec(pool, 'DELETE FROM favorites WHERE user_id = ? AND product_id = ?', [uid(req), intParam(req.params.id)])
  res.json({ favorite: false })
})

/* ------------------------------------------------------------ 一番賞 */
export const kujiPublicRouter = Router()
kujiPublicRouter.get('/kuji', async (req, res) => { res.json({ data: await boxSummaries(sbxOf(req)) }) })
kujiPublicRouter.get('/kuji/:id', async (req, res) => {
  const box = await loadBox(pool, sbxOf(req), intParam(req.params.id))
  if (!box || box.status === 'draft') throw notFound('找不到這個一番賞')
  res.json({ box, recent: await recentDraws(sbxOf(req), box.id) })
})

memberRouter.post('/kuji/:id/draw', member, async (req, res) => {
  const { count } = body(req, kujiDrawSchema)
  res.json(await draw(sbxOf(req), uid(req), intParam(req.params.id), count))
})

/** 賞品櫃：抽到的每一個賞品 */
memberRouter.get('/my/prizes', member, async (req, res) => {
  const rows = await q(pool, 'SELECT d.id, d.ticket_no, d.status, d.created_at, d.ship_order_id, p.tier, p.name, p.spec, p.art, b.name AS box, b.hall, o.no AS ship_no FROM kuji_draws d JOIN kuji_prizes p ON p.id = d.prize_id JOIN kuji_boxes b ON b.id = d.box_id LEFT JOIN orders o ON o.id = d.ship_order_id WHERE d.sandbox_id = ? AND d.user_id = ? ORDER BY d.status = \'kept\' DESC, d.id DESC LIMIT 300', [sbxOf(req), uid(req)])
  res.json({
    data: rows.map((r) => ({ id: r.id as number, ticketNo: Number(r.ticket_no), status: r.status as string, tier: r.tier as string, name: r.name as string, spec: r.spec as string, art: json<Art | null>(r.art, null), box: r.box as string, hall: r.hall as string, shipNo: (r.ship_no as string) ?? null, createdAt: iso(r.created_at) })),
    shipFee: PRIZE_SHIP_FEE,
  })
})

/** 賞品合併出貨：每筆出貨固定運費（模擬付款） */
memberRouter.post('/my/prizes/ship', member, async (req, res) => {
  const d = body(req, shipPrizesSchema)
  const out = await tx(async (conn) => {
    const rows = await q(conn, "SELECT d.id, p.name FROM kuji_draws d JOIN kuji_prizes p ON p.id = d.prize_id WHERE d.sandbox_id = ? AND d.user_id = ? AND d.id IN (?) AND d.status = 'kept' FOR UPDATE", [sbxOf(req), uid(req), d.ids])
    if (rows.length !== new Set(d.ids).size) throw new HttpError(409, '有賞品已經申請出貨了，請重新整理後再選一次', 'PRIZE_STATE')
    const now = new Date()
    const r = await exec(conn, "INSERT INTO orders (sandbox_id, no, user_id, kind, status, subtotal, shipping_fee, total, ship_method, recipient, phone, address, note, paid_at) VALUES (?, ?, ?, 'ship', 'paid', 0, ?, ?, ?, ?, ?, ?, ?, ?)", [
      sbxOf(req), 'TMP' + randomBytes(6).toString('hex'), uid(req), PRIZE_SHIP_FEE, PRIZE_SHIP_FEE, d.shipMethod, d.recipient, d.phone, d.address, d.note, now,
    ])
    const no = liveOrderNo(now, r.insertId)
    await exec(conn, 'UPDATE orders SET no = ? WHERE id = ?', [no, r.insertId])
    await exec(conn, 'INSERT INTO order_items (sandbox_id, order_id, hall, name, price, qty) VALUES ?', [rows.map((x) => [sbxOf(req), r.insertId, '', `一番賞賞品：${x.name}`, 0, 1])])
    await exec(conn, "UPDATE kuji_draws SET status = 'requested', ship_order_id = ? WHERE id IN (?)", [r.insertId, d.ids])
    return { no, count: rows.length, fee: PRIZE_SHIP_FEE }
  })
  res.status(201).json(out)
})

/* ------------------------------------------------------------ 集章 */
memberRouter.get('/my/stamps', member, async (req, res) => res.json(await stampBook(pool, uid(req))))
memberRouter.post('/stamps', member, async (req, res) => {
  const { code } = body(req, stampSchema)
  if (code === 'kuji') throw badRequest('抽一番賞後會自動蓋章')
  const r = await addStamp(pool, sbxOf(req), uid(req), code)
  res.json({ ...r, ...(await stampBook(pool, uid(req))) })
})
