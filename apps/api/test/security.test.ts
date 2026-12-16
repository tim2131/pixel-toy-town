// 資安：CSRF、來源檢查、權限、沙盒隔離、帳號鎖定、停權、輸入限制、安全標頭
import request from 'supertest'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { DEMO_PASSWORD } from '@ptt/shared'
import { exec, pool, q } from '../src/db/pool'
import { buy, client, closeDb, inStock, pair, setupApp, useSandbox } from './helpers'

beforeAll(async () => { await setupApp() })
afterAll(closeDb)

describe('CSRF 與來源', () => {
  it('沒有 CSRF token 或 token 不符的寫入一律 403', async () => {
    const c = await client()
    await c.agent.post('/api/auth/login').send({ email: 'member@example.com', password: DEMO_PASSWORD }).expect(403)
    await c.agent.post('/api/auth/login').set('x-csrf-token', 'x'.repeat(43)).send({ email: 'member@example.com', password: DEMO_PASSWORD }).expect(403)
    await c.agent.post('/api/contact').set('x-csrf-token', c.csrf.slice(0, 20)).send({}).expect(403)
  })

  it('外部網站來源的請求即使帶了 token 也拒絕', async () => {
    const c = await client()
    const r = await c.agent.post('/api/auth/login').set('x-csrf-token', c.csrf).set('origin', 'https://evil.example').send({ email: 'member@example.com', password: DEMO_PASSWORD })
    expect(r.status).toBe(403)
    expect(r.body.error.code).toBe('BAD_ORIGIN')
  })

  it('GET 不需要 token（不會改資料）', async () => {
    const c = await client()
    await c.agent.get('/api/news').expect(200)
  })
})

describe('權限', () => {
  it('訪客打會員或後台 API 回 401；會員打後台回 403', async () => {
    const g = await client()
    await g.get('/my/orders').expect(401)
    await g.get('/admin/dashboard').expect(401)
    const m = await client('member')
    await m.get('/admin/dashboard').expect(403)
    await m.get('/admin/orders').expect(403)
    await m.patch('/admin/orders/PT0000000000/status', { status: 'shipped' }).expect(403)
    await m.post('/admin/coupons', { code: 'FREE999', kind: 'amount', value: 999, active: true }).expect(403)
    await m.get('/admin/messages').expect(403)
  })

  it('沒有沙盒 cookie 的請求回 401（不會讀到任何資料）', async () => {
    const app = await setupApp()
    const r = await request(app).get('/api/products')
    expect(r.status).toBe(401)
    expect(r.body.error.code).toBe('NO_SANDBOX')
  })

  it('偽造或格式錯誤的沙盒 cookie 被忽略', async () => {
    const app = await setupApp()
    await request(app).get('/api/products').set('Cookie', "ptt_sbx=' OR 1=1 --").expect(401)
    await request(app).get('/api/products').set('Cookie', 'ptt_sbx=AAAAAAAAAAAAAAAAAAAAAA').expect(401)
  })
})

describe('沙盒隔離（不能看別人的資料）', () => {
  it('會員看不到也付不了別人的訂單', async () => {
    const { member, sbx } = await pair()
    const p = await inStock(sbx)
    const no = await buy(member, p.id)
    const other = await client('member') // 另一個訪客沙盒裡的同名示範帳號
    await other.get(`/my/orders/${no}`).expect(404)
    await other.post(`/orders/${no}/pay`, { card: 'test' }).expect(404)
    await other.post(`/orders/${no}/cancel`).expect(404)
    const admin = await client('admin') // 別的沙盒的管理者
    await admin.get(`/admin/orders/${no}`).expect(404)
    await admin.patch(`/admin/orders/${no}/status`, { status: 'shipped' }).expect(404)
  })

  it('JWT 換到別的沙盒就失效', async () => {
    const a = await client('member'), b = await client()
    useSandbox(a, b.sbx) // 帶著 A 的登入 cookie、B 的沙盒
    await a.get('/my/orders').expect(401)
  })
})

describe('帳號保護', () => {
  it('密碼連錯 5 次鎖定 15 分鐘，鎖定期間正確密碼也進不去', async () => {
    const c = await client()
    for (let i = 0; i < 4; i++) await c.post('/auth/login', { email: 'member@example.com', password: 'wrong-pass-1' }).expect(401)
    await c.post('/auth/login', { email: 'member@example.com', password: 'wrong-pass-1' }).expect(423)
    await c.post('/auth/login', { email: 'member@example.com', password: DEMO_PASSWORD }).expect(423)
  })

  it('不存在的帳號與密碼錯誤回同樣訊息（不洩漏帳號是否存在）', async () => {
    const c = await client()
    const a = await c.post('/auth/login', { email: 'nobody@example.com', password: 'x' }).expect(401)
    expect(a.body.error.message).toBe('帳號或密碼錯誤')
  })

  it('被停權的會員立刻登出，也不能再登入', async () => {
    const { member, admin, sbx } = await pair()
    const [u] = await q<{ id: number }>(pool, "SELECT id FROM users WHERE sandbox_id = ? AND email = 'member@example.com'", [sbx])
    await member.get('/my/orders').expect(200)
    await admin.patch(`/admin/members/${u.id}/status`, { status: 'suspended' }).expect(200)
    await member.get('/my/orders').expect(401)
    await member.post('/auth/login', { email: 'member@example.com', password: DEMO_PASSWORD }).expect(403)
  })

  it('改密碼後舊的登入全部失效', async () => {
    const c = await client('member')
    const twin = await client()
    useSandbox(twin, c.sbx)
    await twin.login('member@example.com')
    await c.post('/auth/password', { current: DEMO_PASSWORD, next: 'NewPass2026', confirm: 'NewPass2026' }).expect(200)
    await twin.get('/my/orders').expect(401)
  })

  it('登入 cookie 是 HttpOnly + SameSite', async () => {
    const c = await client()
    const r = await c.post('/auth/login', { email: 'member@example.com', password: DEMO_PASSWORD }).expect(200)
    const sid = ([] as string[]).concat(r.headers['set-cookie'] ?? []).find((x) => x.startsWith('ptt_sid='))!
    expect(sid).toMatch(/HttpOnly/i)
    expect(sid).toMatch(/SameSite=Lax/i)
  })
})

describe('輸入限制', () => {
  it('JSON 格式錯誤 400、超過 100KB 413', async () => {
    const c = await client()
    await c.agent.post('/api/contact').set('x-csrf-token', c.csrf).set('content-type', 'application/json').send('{"name":').expect(400)
    await c.agent.post('/api/contact').set('x-csrf-token', c.csrf).send({ name: 'x'.repeat(120_000) }).expect(413)
  })

  it('HTML 內容原樣存成文字，由前端以文字顯示（不會變成標籤）', async () => {
    const { member, admin } = await pair()
    const evil = '<img src=x onerror=alert(1)> 請問這是什麼？'
    await member.post('/contact', { name: '林小樂', email: 'member@example.com', topic: 'other', body: evil }).expect(201)
    const r = await admin.get('/admin/messages').expect(200)
    expect(r.headers['content-type']).toMatch(/application\/json/)
    expect(r.body.data.some((m: { body: string }) => m.body === evil)).toBe(true)
  })

  it('數量、價格類欄位不能用負數或小數鑽漏洞', async () => {
    const m = await client('member')
    const p = await inStock(m.sbx)
    await m.put('/cart', { productId: p.id, qty: -5 }).expect(400)
    await m.put('/cart', { productId: p.id, qty: 1.5 }).expect(400)
    await m.put('/cart', { productId: p.id, qty: 9999 }).expect(400)
    const [{ n }] = await q<{ n: number }>(pool, 'SELECT COUNT(*) AS n FROM cart_items WHERE sandbox_id = ? AND product_id = ?', [m.sbx, p.id])
    expect(Number(n)).toBe(0)
  })

  it('付款只接受模擬卡（不會收真的卡號）', async () => {
    const { member, sbx } = await pair()
    const p = await inStock(sbx)
    await member.put('/cart', { productId: p.id, qty: 1 }).expect(200)
    const { body } = await member.post('/checkout', { shipMethod: 'home', recipient: '林小樂', phone: '0912345678', address: '台北市大同區迪化街一段 1 號' }).expect(201)
    await member.post(`/orders/${body.no}/pay`, { card: '4111111111111111' }).expect(400)
  })

  it('結帳時庫存不足不能下單（不會超賣）', async () => {
    const m = await client('member')
    const p = await inStock(m.sbx)
    await m.put('/cart', { productId: p.id, qty: 2 }).expect(200)
    await exec(pool, 'UPDATE products SET stock = 1 WHERE id = ?', [p.id])
    await m.post('/checkout', { shipMethod: 'home', recipient: '林小樂', phone: '0912345678', address: '台北市大同區迪化街一段 1 號' }).expect(409)
  })
})

describe('安全標頭', () => {
  it('CSP、禁止被嵌入、nosniff、不洩漏 Express', async () => {
    const c = await client()
    const r = await c.get('/news').expect(200)
    expect(r.headers['content-security-policy']).toMatch(/frame-ancestors 'none'/)
    expect(r.headers['content-security-policy']).toMatch(/object-src 'none'/)
    expect(r.headers['x-content-type-options']).toBe('nosniff')
    expect(r.headers['x-powered-by']).toBeUndefined()
  })
  it('不存在的 API 回 JSON 404，不回 HTML', async () => {
    const c = await client()
    const r = await c.get('/nope').expect(404)
    expect(r.body.error.code).toBe('NOT_FOUND')
  })
})

describe('圖片上傳', () => {
  const png = Buffer.from('89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000d4944415478da63f8ffff3f0005fe02fea7d6a4a00000000049454e44ae426082', 'hex')
  const up = (c: Awaited<ReturnType<typeof client>>, buf: Buffer, type: string) => c.agent.post('/api/admin/images').set('x-csrf-token', c.csrf).set('content-type', type).send(buf)

  it('只收真的圖片：看檔案內容，不看副檔名或宣稱的類型', async () => {
    const admin = await client('admin')
    const r = await up(admin, png, 'image/png').expect(201)
    const img = await admin.get(r.body.url.replace('/api', '')).expect(200)
    expect(img.headers['content-type']).toBe('image/png')
    expect(img.headers['x-content-type-options']).toBe('nosniff')
    await up(admin, Buffer.from('<svg onload=alert(1)></svg>'), 'image/png').expect(400)
    await up(admin, Buffer.from('<html><script>alert(1)</script></html>'), 'image/jpeg').expect(400)
    await up(admin, Buffer.from('<svg></svg>'), 'image/svg+xml').expect(400)
  })

  it('一般會員不能上傳；別人沙盒的圖片拿不到', async () => {
    const admin = await client('admin'), m = await client('member')
    await up(m, png, 'image/png').expect(403)
    const r = await up(admin, png, 'image/png').expect(201)
    await m.get(r.body.url.replace('/api', '')).expect(404)
  })
})
