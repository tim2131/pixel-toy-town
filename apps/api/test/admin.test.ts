// 後台：訂單狀態轉換、商品類型、最新消息、客服信箱、優惠碼、評價審核
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { pool, q } from '../src/db/pool'
import { buy, client, closeDb, inStock, pair, SHIP, setupApp, useSandbox } from './helpers'

beforeAll(async () => { await setupApp() })
afterAll(closeDb)

const stockOf = async (id: number) => Number((await q<{ s: number }>(pool, 'SELECT stock AS s FROM products WHERE id = ?', [id]))[0].s)
const statusOf = async (no: string) => (await q<{ s: string }>(pool, 'SELECT status AS s FROM orders WHERE no = ?', [no]))[0].s

describe('訂單狀態轉換', () => {
  it('已付款 → 已出貨（自動產生物流單號）→ 已送達', async () => {
    const { member, admin, sbx } = await pair()
    const p = await inStock(sbx)
    const no = await buy(member, p.id)
    await admin.patch(`/admin/orders/${no}/status`, { status: 'shipped' }).expect(200)
    const d = await admin.get(`/admin/orders/${no}`).expect(200)
    expect(d.body.order.status).toBe('shipped')
    expect(d.body.order.trackingNo).toMatch(/^TW\d{9}$/)
    await admin.patch(`/admin/orders/${no}/status`, { status: 'delivered' }).expect(200)
    expect(await statusOf(no)).toBe('delivered')
    // 會員端看得到
    const mine = await member.get(`/my/orders/${no}`).expect(200)
    expect(mine.body.order?.status ?? mine.body.status).toBe('delivered')
  })

  it('不合法的轉換回 409：待付款不能出貨、已出貨不能取消、已送達不能再出貨', async () => {
    const { member, admin, sbx } = await pair()
    const p = await inStock(sbx)
    await member.put('/cart', { productId: p.id, qty: 1 }).expect(200)
    const { body } = await member.post('/checkout', SHIP).expect(201)
    await admin.patch(`/admin/orders/${body.no}/status`, { status: 'shipped' }).expect(409)
    await admin.patch(`/admin/orders/${body.no}/status`, { status: 'delivered' }).expect(409)
    await member.post(`/orders/${body.no}/pay`, { card: 'test' }).expect(200)
    await admin.patch(`/admin/orders/${body.no}/status`, { status: 'shipped', trackingNo: 'TW123456789' }).expect(200)
    await admin.patch(`/admin/orders/${body.no}/status`, { status: 'cancelled' }).expect(409)
    await admin.patch(`/admin/orders/${body.no}/status`, { status: 'delivered' }).expect(200)
    await admin.patch(`/admin/orders/${body.no}/status`, { status: 'shipped' }).expect(409)
  })

  it('取消已付款訂單會把庫存還回去', async () => {
    const { member, admin, sbx } = await pair()
    const p = await inStock(sbx)
    const before = await stockOf(p.id)
    const no = await buy(member, p.id, 2)
    expect(await stockOf(p.id)).toBe(before - 2)
    await admin.patch(`/admin/orders/${no}/status`, { status: 'cancelled' }).expect(200)
    expect(await stockOf(p.id)).toBe(before)
    expect(await statusOf(no)).toBe('cancelled')
  })

  it('狀態值與訂單編號驗證', async () => {
    const { admin } = await pair()
    await admin.patch('/admin/orders/PT0000000000/status', { status: 'paid' }).expect(400)
    await admin.patch('/admin/orders/PT0000000000/status', { status: 'shipped' }).expect(404)
  })

  it('批次出貨只處理已付款的單，其餘略過', async () => {
    const { member, admin, sbx } = await pair()
    const p = await inStock(sbx, 4)
    const paid = await buy(member, p.id)
    await member.put('/cart', { productId: p.id, qty: 1 }).expect(200)
    const pending = (await member.post('/checkout', SHIP).expect(201)).body.no
    const r = await admin.post('/admin/orders/ship', { nos: [paid, pending] }).expect(200)
    expect(r.body).toEqual({ shipped: 1, skipped: 1 })
    expect(await statusOf(paid)).toBe('shipped')
    expect(await statusOf(pending)).toBe('pending')
    await admin.post('/admin/orders/ship', { nos: ["PT1' OR '1'='1"] }).expect(400)
    await admin.post('/admin/orders/ship', { nos: [] }).expect(400)
  })

  it('列表依狀態篩選並回傳各狀態數量', async () => {
    const admin = await client('admin')
    const r = await admin.get('/admin/orders?status=paid').expect(200)
    expect(r.body.data.every((o: { status: string }) => o.status === 'paid')).toBe(true)
    expect(typeof r.body.counts).toBe('object')
  })
})

describe('商品類型', () => {
  const t = { code: 'keychain', name: '鑰匙圈', family: 'life', fields: [{ key: 'material', label: '材質', kind: 'select', options: ['壓克力', '金屬'] }], presets: [{ label: '單入', priceDelta: 0 }], note: '' }

  it('新增、重複代號 409、修改、代號不能改', async () => {
    const admin = await client('admin')
    await admin.post('/admin/types', t).expect(201, { code: 'keychain' })
    await admin.post('/admin/types', t).expect(409)
    await admin.put('/admin/types/keychain', { ...t, name: '壓克力吊飾' }).expect(200)
    const r = await admin.get('/admin/types').expect(200)
    expect(r.body.data.find((x: { code: string }) => x.code === 'keychain').name).toBe('壓克力吊飾')
    await admin.put('/admin/types/keychain', { ...t, code: 'other2' }).expect(400)
    await admin.put('/admin/types/nope', { ...t, code: 'nope' }).expect(404)
  })

  it('欄位驗證：單選至少 2 個選項、欄位代號不能重複、代號格式', async () => {
    const admin = await client('admin')
    await admin.post('/admin/types', { ...t, fields: [{ key: 'a', label: '甲', kind: 'select', options: ['只有一個'] }] }).expect(400)
    await admin.post('/admin/types', { ...t, fields: [{ key: 'a', label: '甲', kind: 'text' }, { key: 'a', label: '乙', kind: 'text' }] }).expect(400)
    await admin.post('/admin/types', { ...t, code: 'Bad-Code' }).expect(400)
    await admin.post('/admin/types', { ...t, code: '<script>' }).expect(400)
  })

  it('「其他」不能刪；還有商品的類型不能刪；空的類型可以刪', async () => {
    const admin = await client('admin')
    await admin.del('/admin/types/other').expect(400)
    const [used] = await q<{ type: string }>(pool, 'SELECT type FROM products WHERE sandbox_id = ? GROUP BY type LIMIT 1', [admin.sbx])
    await admin.del(`/admin/types/${used.type}`).expect(409)
    await admin.post('/admin/types', t).expect(201)
    await admin.del('/admin/types/keychain').expect(200)
    await admin.del('/admin/types/keychain').expect(404)
  })
})

describe('最新消息管理', () => {
  const news = { category: 'event', title: '週末怪獸市集', summary: '', body: '本週六在怪獸館前廣場舉辦軟膠交換市集。', hall: 'kaiju', link: '/hall/kaiju', pinned: false, status: 'published', publishAt: '2026-01-01T10:00' }

  it('發布後前台看得到；改成草稿就消失；刪除', async () => {
    const admin = await client('admin')
    const { body } = await admin.post('/admin/news', news).expect(201)
    let pub = await admin.get('/news').expect(200)
    expect(pub.body.data.map((n: { id: number }) => n.id)).toContain(body.id)
    // 摘要沒填就自動取內文前段
    expect(pub.body.data.find((n: { id: number }) => n.id === body.id).summary.length).toBeGreaterThan(0)
    await admin.put(`/admin/news/${body.id}`, { ...news, status: 'draft' }).expect(200)
    pub = await admin.get('/news').expect(200)
    expect(pub.body.data.map((n: { id: number }) => n.id)).not.toContain(body.id)
    await admin.del(`/admin/news/${body.id}`).expect(200)
    await admin.del(`/admin/news/${body.id}`).expect(404)
  })

  it('排程在未來的消息：後台標示未上線，前台看不到', async () => {
    const admin = await client('admin')
    const { body } = await admin.post('/admin/news', { ...news, publishAt: '2099-12-31T09:00' }).expect(201)
    const a = await admin.get('/admin/news').expect(200)
    expect(a.body.data.find((n: { id: number }) => n.id === body.id).live).toBe(false)
    await admin.get(`/news/${body.id}`).expect(404)
  })

  it('連結只能填站內路徑（擋 javascript: 與外部網址）', async () => {
    const admin = await client('admin')
    await admin.post('/admin/news', { ...news, link: 'javascript:alert(1)' }).expect(400)
    await admin.post('/admin/news', { ...news, link: 'https://evil.example' }).expect(400)
    await admin.post('/admin/news', { ...news, link: '//evil.example' }).expect(400) // 協定相對網址也會跳到外站
  })
})

describe('客服信箱', () => {
  it('回覆會員留言：狀態改為已處理、會員收到站內通知並看得到回覆', async () => {
    const { member, admin } = await pair()
    await member.post('/contact', { name: '林小樂', email: 'member@example.com', topic: 'other', body: '請問可以開發票統編嗎？謝謝' }).expect(201)
    const list = await admin.get('/admin/messages?status=new').expect(200)
    const m = list.body.data.find((x: { body: string }) => x.body.startsWith('請問可以開發票'))
    expect(m.member).toBe(true)
    await admin.patch(`/admin/messages/${m.id}`, { reply: '可以的，結帳時備註統編即可。', status: 'done' }).expect(200)
    const mine = await member.get('/my/messages').expect(200)
    expect(mine.body.data[0].reply).toBe('可以的，結帳時備註統編即可。')
    expect(mine.body.data[0].status).toBe('done')
    const n = await member.get('/my/notifications').expect(200)
    expect(n.body.data[0].kind).toBe('reply')
  })

  it('回覆內容太短 400；不存在 404', async () => {
    const admin = await client('admin')
    await admin.patch('/admin/messages/99999999', { reply: '好的，已處理', status: 'done' }).expect(404)
    await admin.patch('/admin/messages/1', { reply: 'x', status: 'done' }).expect(400)
  })
})

describe('優惠碼', () => {
  const cp = { code: 'kaiju100', kind: 'amount', value: 100, minSpend: 500, usageLimit: 10, expiresAt: '', active: true }

  it('新增（代號自動轉大寫）、重複 409、修改停用', async () => {
    const admin = await client('admin')
    const { body } = await admin.post('/admin/coupons', cp).expect(201)
    await admin.post('/admin/coupons', { ...cp, code: 'KAIJU100' }).expect(409)
    await admin.put(`/admin/coupons/${body.id}`, { ...cp, active: false }).expect(200)
    const r = await admin.get('/admin/coupons').expect(200)
    const c = r.body.data.find((x: { id: number }) => x.id === body.id)
    expect(c.code).toBe('KAIJU100')
    expect(c.active).toBe(false)
  })

  it('百分比最多 90%；代號格式；不存在 404', async () => {
    const admin = await client('admin')
    await admin.post('/admin/coupons', { ...cp, kind: 'percent', value: 95 }).expect(400)
    await admin.post('/admin/coupons', { ...cp, code: 'AB' }).expect(400)
    await admin.post('/admin/coupons', { ...cp, code: "X'; DROP--" }).expect(400)
    await admin.put('/admin/coupons/99999999', cp).expect(404)
  })

  it('停用的優惠碼結帳時不能用', async () => {
    const { member, admin, sbx } = await pair()
    const { body } = await admin.post('/admin/coupons', { ...cp, code: 'OFFNOW', minSpend: 0, active: false }).expect(201)
    expect(body.id).toBeGreaterThan(0)
    const p = await inStock(sbx)
    await member.put('/cart', { productId: p.id, qty: 1 }).expect(200)
    const r = await member.post('/coupon/check', { code: 'offnow' })
    expect(r.status).toBeGreaterThanOrEqual(400)
  })
})

describe('評價審核', () => {
  it('隱藏後前台其他人看不到，作者自己仍看得到', async () => {
    const { member, admin, sbx } = await pair()
    const p = await inStock(sbx, 3, true)
    await buy(member, p.id)
    await member.put(`/products/${p.id}/review`, { rating: 1, body: '不當內容測試' }).expect(200)
    const list = await admin.get('/admin/reviews').expect(200)
    const r = list.body.data.find((x: { productId: number }) => x.productId === p.id)
    await admin.patch(`/admin/reviews/${r.id}`, { status: 'hidden' }).expect(200)
    const guest = await client()
    useSandbox(guest, sbx)
    const pub = await guest.get(`/products/${p.id}/reviews`).expect(200)
    expect(pub.body.data.some((x: { id: number }) => x.id === r.id)).toBe(false)
    const own = await member.get(`/products/${p.id}/reviews`).expect(200)
    expect(own.body.data.find((x: { id: number }) => x.id === r.id).status).toBe('hidden')
  })
})

describe('操作紀錄', () => {
  it('後台動作都會留下紀錄', async () => {
    const admin = await client('admin')
    await admin.post('/admin/coupons', { code: 'LOGME1', kind: 'amount', value: 50, minSpend: 0, usageLimit: 0, expiresAt: '', active: true }).expect(201)
    const r = await admin.get('/admin/logs').expect(200)
    expect(r.body.data[0]).toMatchObject({ action: '新增優惠碼', target: 'LOGME1', who: '陳店長' })
  })
})

describe('商品示意照片', () => {
  it('種子商品都有站內 /photos/ 的示意照片', async () => {
    const guest = await client()
    const r = await guest.get('/products?per=48').expect(200)
    const items = r.body.data as { image: string | null; art: { photo?: string } }[]
    expect(items.length).toBeGreaterThan(0)
    for (const p of items) {
      expect(p.image).toMatch(/^\/photos\/[a-z0-9-]+\.webp$/)
      expect(p.art.photo).toBe(p.image)
    }
  })

  it('後台不能把示意照片設成外部網址或站外路徑', async () => {
    const admin = await client('admin')
    const base = { hall: 'kaiju', type: 'other', name: '測試商品', price: 100, stock: 1, summary: '一句話介紹', description: '這是測試用的商品介紹文字', status: 'active' }
    for (const photo of ['https://evil.example/x.webp', '//evil.example/x.webp', '/photos/../api/x.webp', '/photos/x.svg', 'javascript:alert(1)']) {
      await admin.post('/admin/products', { ...base, art: { kind: 'capsule', seed: 1, photo } }).expect(400)
    }
    await admin.post('/admin/products', { ...base, art: { kind: 'capsule', seed: 1, photo: '/photos/mug.webp' } }).expect(201)
  })
})
