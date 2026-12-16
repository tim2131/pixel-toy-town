// 前台網站功能：最新消息、發售行事曆、聯絡我們、評價、到貨通知、站內通知
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { exec, pool, q } from '../src/db/pool'
import { buy, client, closeDb, inStock, pair, setupApp, useSandbox } from './helpers'

beforeAll(async () => { await setupApp() })
afterAll(closeDb)

describe('最新消息', () => {
  it('列表只顯示已發布且到了時間的消息，置頂在最前面', async () => {
    const c = await client()
    await exec(pool, "INSERT INTO news (sandbox_id, category, title, summary, body, status, publish_at) VALUES (?, 'news', '草稿不該出現', '', '這是一則還沒發布的草稿內容', 'draft', UTC_TIMESTAMP() - INTERVAL 1 DAY), (?, 'news', '排程不該出現', '', '這是一則排程在未來的消息內容', 'published', UTC_TIMESTAMP() + INTERVAL 3 DAY)", [c.sbx, c.sbx])
    const r = await c.get('/news').expect(200)
    expect(r.body.total).toBeGreaterThan(0)
    const titles = r.body.data.map((n: { title: string }) => n.title)
    expect(titles).not.toContain('草稿不該出現')
    expect(titles).not.toContain('排程不該出現')
    const pins = r.body.data.map((n: { pinned: boolean }) => n.pinned)
    expect(pins.indexOf(false) === -1 || pins.lastIndexOf(true) < pins.indexOf(false)).toBe(true)
  })

  it('依分類篩選；不合法的分類參數會被忽略', async () => {
    const c = await client()
    const all = await c.get('/news').expect(200)
    const kuji = await c.get('/news?category=kuji').expect(200)
    expect(kuji.body.data.every((n: { category: string }) => n.category === 'kuji')).toBe(true)
    const bad = await c.get("/news?category=x' OR 1=1 --").expect(200)
    expect(bad.body.total).toBe(all.body.total)
  })

  it('單則消息含內文與延伸閱讀；草稿、不存在、非數字 id 都是 404', async () => {
    const c = await client()
    const list = await c.get('/news').expect(200)
    const id = list.body.data[0].id
    const r = await c.get(`/news/${id}`).expect(200)
    expect(r.body.news.body.length).toBeGreaterThan(0)
    expect(r.body.more.length).toBeLessThanOrEqual(3)
    expect(r.body.more.map((m: { id: number }) => m.id)).not.toContain(id)
    const [d] = await q<{ id: number }>(pool, "SELECT id FROM news WHERE sandbox_id = ? LIMIT 1", [c.sbx])
    await exec(pool, "UPDATE news SET status = 'draft' WHERE id = ?", [d.id])
    await c.get(`/news/${d.id}`).expect(404)
    await c.get('/news/99999999').expect(404)
    await c.get('/news/abc').expect(404)
  })

  it('別人沙盒的消息看不到', async () => {
    const a = await client(), b = await client()
    const [n] = await q<{ id: number }>(pool, "SELECT id FROM news WHERE sandbox_id = ? AND status = 'published' LIMIT 1", [a.sbx])
    await b.get(`/news/${n.id}`).expect(404)
  })
})

describe('發售行事曆', () => {
  it('回傳前一個月到後三個月的區間', async () => {
    const c = await client()
    const r = await c.get('/release?month=2026-12').expect(200)
    expect(r.body.from).toBe('2026-11-01')
    expect(r.body.to).toBe('2027-03-01')
    for (const p of r.body.data) expect(p.releaseAt >= r.body.from && p.releaseAt < r.body.to).toBe(true)
  })
  it('月份格式錯誤時改用本月', async () => {
    const c = await client()
    const r = await c.get('/release?month=2026-1; DROP TABLE products').expect(200)
    expect(r.body.from).toMatch(/^\d{4}-\d{2}-01$/)
  })
})

describe('聯絡我們', () => {
  const msg = { name: '王小明', email: 'ming@example.com', topic: 'product', body: '請問怪獸館的軟膠什麼時候補貨呢？' }

  it('訪客可以留言', async () => {
    const c = await client()
    await c.post('/contact', msg).expect(201)
    const [r] = await q(pool, 'SELECT * FROM messages WHERE sandbox_id = ? AND email = ?', [c.sbx, 'ming@example.com'])
    expect(r.user_id).toBeNull()
    expect(r.status).toBe('new')
  })

  it('隱藏欄位有值（機器人）時假裝成功但不存', async () => {
    const c = await client()
    const count = async () => Number((await q<{ n: number }>(pool, 'SELECT COUNT(*) AS n FROM messages WHERE sandbox_id = ?', [c.sbx]))[0].n)
    const before = await count()
    await c.post('/contact', { ...msg, website: 'http://spam.example' }).expect(201, { ok: true })
    expect(await count()).toBe(before)
    await c.post('/contact', { ...msg, website: '' }).expect(201)
    expect(await count()).toBe(before + 1)
  })

  it('驗證欄位：信箱、內容長度、問題類型', async () => {
    const c = await client()
    const r = await c.post('/contact', { ...msg, email: 'not-an-email', body: '太短', topic: 'hack' }).expect(400)
    expect(Object.keys(r.body.error.details ?? {})).toEqual(expect.arrayContaining(['email', 'body', 'topic']))
  })

  it('訂單編號必須存在，而且是自己的', async () => {
    const { member, sbx } = await pair()
    await member.post('/contact', { ...msg, orderNo: 'PT2612169999' }).expect(400)
    const p = await inStock(sbx)
    const no = await buy(member, p.id)
    await member.post('/contact', { ...msg, topic: 'order', orderNo: no }).expect(201)
    // 另一個會員（同沙盒新註冊）不能拿別人的訂單編號
    const other = await client()
    useSandbox(other, sbx)
    await other.post('/auth/register', { email: 'other@example.com', password: 'Other1234', confirm: 'Other1234', name: '路人甲', agree: true }).expect(201)
    await other.post('/contact', { ...msg, topic: 'order', orderNo: no }).expect(400)
  })

  it('會員看得到自己的留言', async () => {
    const m = await client('member')
    await m.post('/contact', msg).expect(201)
    const r = await m.get('/my/messages').expect(200)
    expect(r.body.data[0].body).toBe(msg.body)
  })
})

describe('評價', () => {
  it('沒買過不能評價；買過（已付款）可以；再寫一次是修改', async () => {
    const { member, sbx } = await pair()
    const p = await inStock(sbx, 3, true)
    await member.put(`/products/${p.id}/review`, { rating: 5, body: '很棒' }).expect(403)
    await buy(member, p.id)
    await member.put(`/products/${p.id}/review`, { rating: 5, body: '做工很細緻' }).expect(200)
    await member.put(`/products/${p.id}/review`, { rating: 4, body: '改成四顆星' }).expect(200)
    const r = await member.get(`/products/${p.id}/reviews`).expect(200)
    const mine = r.body.data.filter((x: { mine: boolean }) => x.mine)
    expect(mine).toHaveLength(1)
    expect(mine[0].rating).toBe(4)
    expect(mine[0].name).toMatch(/^林＊+$/) // 名字遮罩
  })

  it('星數範圍 1～5', async () => {
    const m = await client('member')
    await m.put('/products/1/review', { rating: 6 }).expect(400)
    await m.put('/products/1/review', { rating: 0 }).expect(400)
  })

  it('訪客不能寫評價', async () => {
    const c = await client()
    await c.put('/products/1/review', { rating: 5 }).expect(401)
  })

  it('刪除自己的評價', async () => {
    const { member, sbx } = await pair()
    const p = await inStock(sbx)
    await buy(member, p.id)
    await member.put(`/products/${p.id}/review`, { rating: 3, body: '' }).expect(200)
    await member.del(`/products/${p.id}/review`).expect(200)
    const r = await member.get(`/products/${p.id}/reviews`).expect(200)
    expect(r.body.data.some((x: { mine: boolean }) => x.mine)).toBe(false)
  })
})

describe('到貨通知', () => {
  it('有庫存的商品不能登記；售完的可以；可以取消', async () => {
    const m = await client('member')
    const p = await inStock(m.sbx)
    await m.put(`/products/${p.id}/alert`).expect(400)
    await exec(pool, 'UPDATE products SET stock = 0 WHERE id = ?', [p.id])
    await m.put(`/products/${p.id}/alert`).expect(200, { alert: true })
    let r = await m.get('/my/alerts').expect(200)
    expect(r.body.data.map((x: { id: number }) => x.id)).toContain(p.id)
    await m.del(`/products/${p.id}/alert`).expect(200, { alert: false })
    r = await m.get('/my/alerts').expect(200)
    expect(r.body.data.map((x: { id: number }) => x.id)).not.toContain(p.id)
  })
  it('不存在或別人沙盒的商品回 404', async () => {
    const a = await client(), m = await client('member')
    const p = await inStock(a.sbx)
    await exec(pool, 'UPDATE products SET stock = 0 WHERE id = ?', [p.id])
    await m.put(`/products/${p.id}/alert`).expect(404)
    await m.put('/products/99999999/alert').expect(404)
  })
})

describe('站內通知', () => {
  it('全部標為已讀', async () => {
    const m = await client('member')
    const [u] = await q<{ id: number }>(pool, "SELECT id FROM users WHERE sandbox_id = ? AND email = 'member@example.com'", [m.sbx])
    await exec(pool, "INSERT INTO notifications (sandbox_id, user_id, kind, text, link) VALUES (?, ?, 'reply', '測試通知', '/my')", [m.sbx, u.id])
    let r = await m.get('/my/notifications').expect(200)
    expect(r.body.unread).toBeGreaterThan(0)
    await m.post('/my/notifications/read').expect(200)
    r = await m.get('/my/notifications').expect(200)
    expect(r.body.unread).toBe(0)
  })
})
