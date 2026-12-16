// 網站其他功能：最新消息、發售行事曆、商品評價、到貨通知、站內通知、聯絡我們
import { Router, type Request } from 'express'
import { contactSchema, reviewSchema, type Hall, type NewsCategory } from '@ptt/shared'
import { exec, pool, q, type Row } from '../db/pool'
import { badRequest, HttpError, notFound } from '../lib/errors'
import { requireRole } from '../middleware/auth'
import { contactLimiter } from '../middleware/rateLimit'
import { body } from '../middleware/validate'
import { CARD_COLS, iso, toCard } from '../services/shop'

export const siteRouter = Router()
const member = requireRole('member', 'admin')
const sbxOf = (req: Request) => req.sandbox!.id
const uid = (req: Request) => req.user!.id
const intParam = (v: unknown) => { const n = Number(v); if (!Number.isInteger(n) || n <= 0) throw notFound(); return n }
/** 遮名：林小樂 → 林**、Amy → A** */
const mask = (s: string) => (s ? s.slice(0, 1) + '＊'.repeat(Math.min(2, Math.max(1, s.length - 1))) : '玩家')

/* ------------------------------------------------------------ 最新消息（只顯示已發布且到了發布時間的） */
export const toNews = (r: Row, full = false) => ({
  id: Number(r.id), category: r.category as NewsCategory, title: r.title as string, summary: r.summary as string, ...(full ? { body: r.body as string } : {}),
  hall: (r.hall as Hall | '') || '', link: r.link as string, pinned: !!Number(r.pinned), publishAt: iso(r.publish_at) as string,
})
const LIVE = "status = 'published' AND publish_at <= UTC_TIMESTAMP()"

siteRouter.get('/news', async (req, res) => {
  const cat = typeof req.query.category === 'string' && /^[a-z]{3,10}$/.test(req.query.category) ? req.query.category : ''
  const page = Math.max(1, Math.min(50, Number(req.query.page) || 1)), per = 10
  const args: unknown[] = [sbxOf(req)]
  if (cat) args.push(cat)
  const w = `sandbox_id = ? AND ${LIVE}${cat ? ' AND category = ?' : ''}`
  const [{ n }] = await q<{ n: number }>(pool, `SELECT COUNT(*) AS n FROM news WHERE ${w}`, args)
  const rows = await q(pool, `SELECT * FROM news WHERE ${w} ORDER BY pinned DESC, publish_at DESC, id DESC LIMIT ? OFFSET ?`, [...args, per, (page - 1) * per])
  res.json({ data: rows.map((r) => toNews(r)), total: Number(n), page, pages: Math.max(1, Math.ceil(Number(n) / per)), per })
})
siteRouter.get('/news/:id', async (req, res) => {
  const id = intParam(req.params.id)
  const [r] = await q(pool, `SELECT * FROM news WHERE sandbox_id = ? AND id = ? AND ${LIVE}`, [sbxOf(req), id])
  if (!r) throw notFound('找不到這則消息')
  const more = await q(pool, `SELECT * FROM news WHERE sandbox_id = ? AND id <> ? AND ${LIVE} ORDER BY publish_at DESC LIMIT 3`, [sbxOf(req), id])
  res.json({ news: toNews(r, true), more: more.map((m) => toNews(m)) })
})

/* ------------------------------------------------------------ 發售行事曆：依月份列出新品與預購 */
siteRouter.get('/release', async (req, res) => {
  const m = typeof req.query.month === 'string' && /^\d{4}-\d{2}$/.test(req.query.month) ? req.query.month : null
  const now = new Date(Date.now() + 8 * 3600e3)
  const base = m ? new Date(m + '-01T00:00:00Z') : new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1))
  const from = new Date(Date.UTC(base.getUTCFullYear(), base.getUTCMonth() - 1, 1)).toISOString().slice(0, 10)
  const to = new Date(Date.UTC(base.getUTCFullYear(), base.getUTCMonth() + 3, 1)).toISOString().slice(0, 10)
  const rows = await q(pool, `SELECT ${CARD_COLS} FROM products p WHERE p.sandbox_id = ? AND p.status = 'active' AND p.release_at >= ? AND p.release_at < ? ORDER BY p.release_at, p.id`, [sbxOf(req), from, to])
  res.json({ from, to, today: now.toISOString().slice(0, 10), data: rows.map(toCard) })
})

/* ------------------------------------------------------------ 評價 */
siteRouter.get('/products/:id/reviews', async (req, res) => {
  const id = intParam(req.params.id)
  const rows = await q(pool, `SELECT r.id, r.rating, r.body, r.created_at, r.user_id, r.status, u.name FROM reviews r JOIN users u ON u.id = r.user_id
    WHERE r.sandbox_id = ? AND r.product_id = ? AND (r.status = 'visible' OR r.user_id = ?) ORDER BY r.created_at DESC LIMIT 50`, [sbxOf(req), id, req.user?.id ?? 0])
  const visible = rows.filter((r) => r.status === 'visible')
  const dist = [5, 4, 3, 2, 1].map((s) => visible.filter((r) => Number(r.rating) === s).length)
  res.json({
    data: rows.map((r) => ({ id: Number(r.id), rating: Number(r.rating), body: r.body as string, name: mask(String(r.name)), createdAt: iso(r.created_at), mine: req.user?.id === Number(r.user_id), status: r.status as string })),
    dist,
  })
})
/** 寫／改評價：只有買過（訂單已付款以上）的會員可以 */
siteRouter.put('/products/:id/review', member, async (req, res) => {
  const id = intParam(req.params.id)
  const d = body(req, reviewSchema)
  const [bought] = await q(pool, "SELECT 1 FROM orders o JOIN order_items i ON i.order_id = o.id WHERE o.sandbox_id = ? AND o.user_id = ? AND i.product_id = ? AND o.status IN ('paid','shipped','delivered') LIMIT 1", [sbxOf(req), uid(req), id])
  if (!bought) throw new HttpError(403, '購買過這個商品才能留下評價', 'NOT_BOUGHT')
  await exec(pool, "INSERT INTO reviews (sandbox_id, product_id, user_id, rating, body) VALUES (?, ?, ?, ?, ?) ON DUPLICATE KEY UPDATE rating = VALUES(rating), body = VALUES(body)", [sbxOf(req), id, uid(req), d.rating, d.body])
  res.json({ ok: true })
})
siteRouter.delete('/products/:id/review', member, async (req, res) => {
  await exec(pool, 'DELETE FROM reviews WHERE sandbox_id = ? AND product_id = ? AND user_id = ?', [sbxOf(req), intParam(req.params.id), uid(req)])
  res.json({ ok: true })
})

/* ------------------------------------------------------------ 到貨通知 */
siteRouter.put('/products/:id/alert', member, async (req, res) => {
  const id = intParam(req.params.id)
  const [p] = await q(pool, "SELECT stock, badge FROM products WHERE sandbox_id = ? AND id = ? AND status = 'active'", [sbxOf(req), id])
  if (!p) throw notFound('找不到這個商品')
  if (Number(p.stock) > 0 || p.badge === 'preorder') throw badRequest('這個商品目前可以直接購買，不需要登記到貨通知')
  await exec(pool, 'INSERT INTO restock_alerts (sandbox_id, product_id, user_id) VALUES (?, ?, ?) ON DUPLICATE KEY UPDATE notified_at = NULL', [sbxOf(req), id, uid(req)])
  res.json({ alert: true })
})
siteRouter.delete('/products/:id/alert', member, async (req, res) => {
  await exec(pool, 'DELETE FROM restock_alerts WHERE sandbox_id = ? AND product_id = ? AND user_id = ?', [sbxOf(req), intParam(req.params.id), uid(req)])
  res.json({ alert: false })
})
siteRouter.get('/my/alerts', member, async (req, res) => {
  const rows = await q(pool, `SELECT ${CARD_COLS}, a.created_at AS alert_at, a.notified_at FROM restock_alerts a JOIN products p ON p.id = a.product_id WHERE a.sandbox_id = ? AND a.user_id = ? ORDER BY a.created_at DESC`, [sbxOf(req), uid(req)])
  res.json({ data: rows.map((r) => ({ ...toCard(r), alertAt: iso(r.alert_at), notifiedAt: iso(r.notified_at) })) })
})

/* ------------------------------------------------------------ 站內通知 */
siteRouter.get('/my/notifications', member, async (req, res) => {
  const rows = await q(pool, 'SELECT * FROM notifications WHERE sandbox_id = ? AND user_id = ? ORDER BY created_at DESC, id DESC LIMIT 50', [sbxOf(req), uid(req)])
  res.json({ data: rows.map((r) => ({ id: Number(r.id), kind: r.kind as string, text: r.text as string, link: r.link as string, read: !!r.read_at, createdAt: iso(r.created_at) })), unread: rows.filter((r) => !r.read_at).length })
})
siteRouter.post('/my/notifications/read', member, async (req, res) => {
  await exec(pool, 'UPDATE notifications SET read_at = ? WHERE sandbox_id = ? AND user_id = ? AND read_at IS NULL', [new Date(), sbxOf(req), uid(req)])
  res.json({ ok: true })
})

/* ------------------------------------------------------------ 聯絡我們（訪客也可以；有隱藏欄位擋機器人＋頻率限制） */
siteRouter.post('/contact', contactLimiter, async (req, res) => {
  const d = body(req, contactSchema)
  if (d.website) { res.status(201).json({ ok: true }); return }
  if (d.orderNo) {
    const [o] = await q(pool, 'SELECT user_id FROM orders WHERE sandbox_id = ? AND no = ?', [sbxOf(req), d.orderNo])
    if (!o || (req.user && Number(o.user_id) !== req.user.id)) throw badRequest('找不到這個訂單編號，請再確認一次', { orderNo: '找不到這個訂單編號' })
  }
  await exec(pool, 'INSERT INTO messages (sandbox_id, user_id, name, email, topic, order_no, body) VALUES (?, ?, ?, ?, ?, ?, ?)', [sbxOf(req), req.user?.id ?? null, d.name, d.email, d.topic, d.orderNo, d.body])
  res.status(201).json({ ok: true })
})
siteRouter.get('/my/messages', member, async (req, res) => {
  const rows = await q(pool, 'SELECT * FROM messages WHERE sandbox_id = ? AND user_id = ? ORDER BY created_at DESC LIMIT 30', [sbxOf(req), uid(req)])
  res.json({ data: rows.map((r) => ({ id: Number(r.id), topic: r.topic, orderNo: r.order_no, body: r.body, status: r.status, reply: r.reply, repliedAt: iso(r.replied_at), createdAt: iso(r.created_at) })) })
})
