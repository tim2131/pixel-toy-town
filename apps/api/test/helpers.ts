// 測試共用：每個 client 都是一個獨立的訪客（自己的沙盒、cookie、CSRF token）
import request from 'supertest'
import type { Express } from 'express'
import { createApp } from '../src/app'
import { migrate } from '../src/db/migrate'
import { pool, q } from '../src/db/pool'
import { DEMO_PASSWORD } from '@ptt/shared'

let app: Express | null = null
export async function setupApp() {
  if (!app) { await migrate(); app = createApp() }
  return app
}
export const closeDb = () => pool.end()

export type Client = Awaited<ReturnType<typeof client>>
export async function client(role?: 'member' | 'admin') {
  const a = request.agent(await setupApp())
  const s = await a.get('/api/session').expect(200)
  const csrf = s.body.csrf as string
  const sbx = /ptt_sbx=([^;]+)/.exec(String(s.headers['set-cookie']))![1]
  const call = (m: 'post' | 'put' | 'patch' | 'delete', url: string, body?: object) => a[m]('/api' + url).set('x-csrf-token', csrf).send(body ?? {})
  const c = {
    sbx: sbx as string, csrf, agent: a,
    get: (url: string) => a.get('/api' + url),
    post: (url: string, body?: object) => call('post', url, body),
    put: (url: string, body?: object) => call('put', url, body),
    patch: (url: string, body?: object) => call('patch', url, body),
    del: (url: string, body?: object) => call('delete', url, body),
    login: async (email: string) => { await call('post', '/auth/login', { email, password: DEMO_PASSWORD }).expect(200); return c },
  }
  if (role) await c.login(`${role}@example.com`)
  return c
}

/** 讓這個 client 改用指定的沙盒 */
export function useSandbox(c: Client, sbx: string) {
  c.agent.jar.setCookie(`ptt_sbx=${sbx}; Path=/; HttpOnly`, '127.0.0.1', '/')
  c.sbx = sbx
}

/** 同一個沙盒同時有會員與管理者（後台處理會員的訂單、留言時需要） */
export async function pair() {
  const member = await client('member')
  const admin = await client()
  // 管理者用同一個沙盒 cookie 登入
  useSandbox(admin, member.sbx)
  await admin.login('admin@example.com')
  return { member, admin, sbx: member.sbx }
}

/** 找一個有庫存、沒有規格的上架商品 */
export async function inStock(sbx: string, min = 3, unbought = false) {
  const nb = unbought ? ' AND NOT EXISTS (SELECT 1 FROM order_items i JOIN orders o ON o.id = i.order_id WHERE i.product_id = p.id)' : ''
  const [p] = await q<{ id: number; stock: number }>(pool, `SELECT p.id, p.stock FROM products p WHERE p.sandbox_id = ? AND p.status = 'active' AND p.stock >= ? AND p.badge <> 'preorder' AND NOT EXISTS (SELECT 1 FROM product_options o WHERE o.product_id = p.id)${nb} ORDER BY p.id LIMIT 1`, [sbx, min])
  return p
}

export const SHIP = { shipMethod: 'home', recipient: '林小樂', phone: '0912-345-678', address: '台北市大同區迪化街一段 1 號', note: '' }

/** 會員買一件商品並付款，回傳訂單編號與商品 */
export async function buy(member: Client, productId: number, qty = 1) {
  await member.put('/cart', { productId, qty }).expect(200)
  const r = await member.post('/checkout', SHIP).expect(201)
  const no = r.body.no ?? r.body.order?.no
  await member.post(`/orders/${no}/pay`, { card: 'test' }).expect(200)
  return no as string
}
