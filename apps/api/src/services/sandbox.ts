// 訪客沙盒：每位訪客第一次進站時建立一份完整的示範資料（商品、一番賞、會員、訂單…），超過期限自動清除
import { createHash, randomBytes } from 'node:crypto'
import bcrypt from 'bcryptjs'
import { DEMO_ACCOUNTS, DEMO_PASSWORD, shippingFee, type ShipMethod } from '@ptt/shared'
import type { PoolConnection } from 'mysql2/promise'
import { config } from '../config'
import { exec, pool, q, tx } from '../db/pool'
import { HttpError } from '../lib/errors'
import { logger } from '../lib/logger'
import { COUPONS, DEFAULT_TYPES, KUJI, optionsOf, PRODUCTS, releaseOf, specsOf, typeOf } from './content'
import { seedSite } from './siteSeed'

export const BCRYPT_COST = config.isTest ? 4 : 12
let demoHash: Promise<string> | null = null
const getDemoHash = () => (demoHash ??= bcrypt.hash(DEMO_PASSWORD, BCRYPT_COST))

const DAY = 86400e3
/** 固定亂數：每個沙盒的示範資料都一樣 */
export const rand = (n: number, salt: number) => { const x = Math.sin(n * 12.9898 + salt * 78.233) * 43758.5453; return x - Math.floor(x) }
/** 幾天前的某個時間（台灣時間 h 點），且一定在現在之前 */
const ago = (days: number, h = 14, k = 0) => {
  // 用台灣的日期去算（先加 8 小時），半夜到早上 8 點打開示範站時「今天」才不會變成昨天
  const d = new Date(Date.now() + 8 * 3600e3 - days * DAY); d.setUTCHours(h, Math.floor(rand(days, h + k) * 59), 0, 0)
  return new Date(Math.min(+d - 8 * 3600e3, Date.now() - (k + 1) * 60e3))
}
const ymd = (d: Date) => { const t = new Date(+d + 8 * 3600e3); return t.toISOString().slice(2, 10).replace(/-/g, '') }
export const orderNo = (d: Date, seq: number) => `PT${ymd(d)}${String(seq).padStart(4, '0')}`
/** 線上新訂單：日期＋6 碼流水號（取自資料庫自動編號，與示範資料的 4 碼不會重複） */
export const liveOrderNo = (d: Date, id: number) => `PT${ymd(d)}${String(id % 1e6).padStart(6, '0')}`

const SURNAMES = '陳林黃張李王吳劉蔡楊許鄭謝郭洪曾邱廖賴周徐蘇葉莊呂江何蕭羅高潘'.split('')
const GIVEN = ['宇翔', '雅婷', '冠廷', '佳穎', '承恩', '詩涵', '柏宇', '品妍', '家豪', '子晴', '彥廷', '思妤', '俊宏', '欣妤', '宥辰', '郁婷', '昱翔', '芷若', '浩宇', '亭妤']
const memberName = (i: number) => SURNAMES[(i * 7 + 3) % SURNAMES.length] + GIVEN[(i * 11 + 5) % GIVEN.length]
const CITIES = ['台北市大安區', '新北市板橋區', '桃園市中壢區', '台中市西屯區', '台南市東區', '高雄市左營區', '新竹市東區', '基隆市仁愛區']
const ROADS = ['和平東路', '中山路', '民生路', '復興路', '光明街', '文化路', '仁愛路', '自強街']
const addr = (i: number) => `${CITIES[i % CITIES.length]}${ROADS[(i * 3) % ROADS.length]}${(i % 7) + 1} 段 ${(i * 13) % 180 + 2} 號`
const phoneOf = (i: number) => `09${String(10 + (i * 37) % 89).padStart(2, '0')}-${String(100 + (i * 271) % 899)}-${String(100 + (i * 613) % 899)}`

const DEMO = DEMO_ACCOUNTS
const MEMBERS = 24

export async function seedSandbox(conn: PoolConnection, sbx: string) {
  const hash = await getDemoHash()
  const other = await bcrypt.hash(randomBytes(18).toString('base64url'), 4)

  // ---- 帳號：示範會員、管理者、24 位其他會員（其他會員密碼隨機，無法登入）
  const users: unknown[][] = [
    [sbx, DEMO[0].email, DEMO[0].name, '0912-345-678', '台北市中正區像素路 8 號 3 樓', hash, 'member', ago(120), ago(1, 21)],
    [sbx, DEMO[1].email, DEMO[1].name, '0922-000-111', '', hash, 'admin', ago(400), ago(0, 9)],
    ...Array.from({ length: MEMBERS }, (_, i) => [sbx, `member${i + 1}@example.com`, memberName(i), phoneOf(i), addr(i), other, 'member', ago(90 - i * 3), ago(i % 9, 20)]),
  ]
  await exec(conn, 'INSERT INTO users (sandbox_id, email, name, phone, address, password_hash, role, created_at, last_login_at) VALUES ?', [users])
  const uids = (await q<{ id: number }>(conn, 'SELECT id FROM users WHERE sandbox_id = ? ORDER BY id', [sbx])).map((r) => r.id)
  const [member, admin] = uids
  const others = uids.slice(2)

  // ---- 商品類型（後台可再新增）
  await exec(conn, 'INSERT INTO product_types (sandbox_id, code, name, family, fields, presets, note, sort) VALUES ?', [
    DEFAULT_TYPES.map((t, i) => [sbx, t.code, t.name, t.family, JSON.stringify(t.fields), JSON.stringify(t.presets), t.note, i]),
  ])

  // ---- 商品（特價截止時間依今天往後排）
  const dayStr = (d: number) => new Date(Date.now() + d * DAY + 8 * 3600e3).toISOString().slice(0, 10)
  const seedRows = PRODUCTS.map((p, i) => {
    const type = typeOf(p), opts = optionsOf(p, type)
    return { p, i, type, opts, stock: opts.length ? opts.reduce((s, o) => s + o[2], 0) : p.stock }
  })
  await exec(conn, 'INSERT INTO products (sandbox_id, sku, hall, type, name, series, price, sale_price, sale_ends_at, featured, stock, sold, badge, age, size, material, summary, description, stats, specs, art, release_at, created_at) VALUES ?', [
    seedRows.map(({ p, i, type, stock }) => [sbx, `${p.hall.slice(0, 2).toUpperCase()}-${String(101 + i).padStart(3, '0')}`, p.hall, type, p.name, p.series, p.price, p.sale ?? null,
      p.sale && p.saleDays ? new Date(Date.now() + p.saleDays * DAY) : null, p.featured ? 1 : 0, stock, p.sold, p.badge, p.age, p.size, p.material, p.summary, p.description,
      JSON.stringify(p.stats), JSON.stringify(specsOf(p, type)), JSON.stringify(p.art), dayStr(releaseOf(p, i)), ago(p.badge === 'new' ? 3 + (i % 5) : 30 + i * 2)]),
  ])
  const pidRows = await q<{ id: number }>(conn, 'SELECT id FROM products WHERE sandbox_id = ? ORDER BY id', [sbx])
  const optRows = seedRows.flatMap(({ opts }, i) => opts.map(([label, delta, stock], k) => [sbx, pidRows[i].id, label, delta, stock, Math.floor(rand(i * 7 + k, 31) * 40), k]))
  if (optRows.length) await exec(conn, 'INSERT INTO product_options (sandbox_id, product_id, label, price_delta, stock, sold, sort) VALUES ?', [optRows])
  const products = await q<{ id: number; hall: string; name: string; price: number; sale_price: number | null }>(conn, "SELECT id, hall, name, price, sale_price FROM products WHERE sandbox_id = ? AND badge <> 'preorder' AND release_at <= CURRENT_DATE() ORDER BY id", [sbx])

  // ---- 優惠碼
  await exec(conn, 'INSERT INTO coupons (sandbox_id, code, kind, value, min_spend, usage_limit, used, expires_at, active) VALUES ?', [
    COUPONS.map((c, i) => [sbx, c.code, c.kind, c.value, c.minSpend, c.usageLimit, [38, 21, 64][i] ?? 0, new Date(Date.now() + c.expires * DAY).toISOString().slice(0, 10), c.active ? 1 : 0]),
  ])

  // ---- 購物訂單：過去 30 天，其他會員約 50 筆，示範會員 3 筆
  let seq = 0
  const orders: { user: number; at: Date; status: string; items: { p: typeof products[number]; qty: number }[]; method: ShipMethod; coupon: string }[] = []
  for (let i = 0; i < 50; i++) {
    const days = Math.floor(rand(i, 1) * 30)
    const n = 1 + Math.floor(rand(i, 2) * 3)
    const items = Array.from({ length: n }, (_, k) => ({ p: products[Math.floor(rand(i * 5 + k, 3) * products.length)], qty: 1 + Math.floor(rand(i * 5 + k, 4) * 2) }))
      .filter((x, k, a) => a.findIndex((y) => y.p.id === x.p.id) === k)
    const status = days > 6 ? (rand(i, 5) < 0.08 ? 'cancelled' : 'delivered') : days > 2 ? 'shipped' : rand(i, 6) < 0.25 ? 'pending' : 'paid'
    orders.push({ user: others[i % others.length], at: ago(days, 10 + (i % 12), i), status, items, method: rand(i, 7) < 0.55 ? 'home' : 'store', coupon: rand(i, 8) < 0.2 ? 'WELCOME100' : '' })
  }
  const byName = (s: string) => products.find((p) => p.name.startsWith(s))!
  orders.push(
    { user: member, at: ago(18, 20), status: 'delivered', items: [{ p: byName('渦潮甲獸'), qty: 1 }, { p: byName('探照燈'), qty: 1 }], method: 'home', coupon: 'WELCOME100' },
    { user: member, at: ago(4, 22), status: 'shipped', items: [{ p: byName('VX-07 先鋒號'), qty: 1 }, { p: byName('重型光束砲'), qty: 2 }], method: 'store', coupon: '' },
    { user: member, at: ago(0, 9, 3), status: 'paid', items: [{ p: byName('布丁小熊'), qty: 3 }, { p: byName('星雲投影燈'), qty: 1 }], method: 'home', coupon: '' },
  )
  orders.sort((a, b) => +a.at - +b.at)
  for (const o of orders) {
    const subtotal = o.items.reduce((s, x) => s + (x.p.sale_price ?? x.p.price) * x.qty, 0)
    const fee = shippingFee(o.method, subtotal)
    const discount = o.coupon && subtotal >= 800 ? 100 : 0
    const u = users[uids.indexOf(o.user)]
    const paid = o.status !== 'pending' && o.status !== 'cancelled'
    const res = await exec(conn, 'INSERT INTO orders (sandbox_id, no, user_id, kind, status, subtotal, shipping_fee, discount, total, coupon_code, ship_method, recipient, phone, address, tracking_no, paid_at, shipped_at, delivered_at, cancelled_at, created_at) VALUES (?, ?, ?, \'shop\', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)', [
      sbx, orderNo(o.at, ++seq), o.user, o.status, subtotal, fee, discount ? 100 : 0, subtotal + fee - discount, discount ? o.coupon : '', o.method, u[2], u[3], o.method === 'store' ? '超商取貨：像素門市（台北市中正區）' : u[4],
      ['shipped', 'delivered'].includes(o.status) ? `TW${String(880000000 + seq * 7919).slice(0, 10)}` : '',
      paid || o.status === 'shipped' ? new Date(+o.at + 3 * 60e3) : null,
      ['shipped', 'delivered'].includes(o.status) ? new Date(+o.at + DAY) : null,
      o.status === 'delivered' ? new Date(+o.at + 3 * DAY) : null,
      o.status === 'cancelled' ? new Date(+o.at + 2 * 3600e3) : null, o.at,
    ])
    await exec(conn, 'INSERT INTO order_items (sandbox_id, order_id, product_id, hall, name, price, qty) VALUES ?', [o.items.map((x) => [sbx, res.insertId, x.p.id, x.p.hall, x.p.name, x.p.sale_price ?? x.p.price, x.qty])])
  }

  // ---- 一番賞：賞池、賞別，以及其他會員已經抽走的籤
  for (const [bi, k] of KUJI.entries()) {
    const box = await exec(conn, "INSERT INTO kuji_boxes (sandbox_id, hall, name, tagline, price, status, opened_at, created_at) VALUES (?, ?, ?, ?, ?, 'open', ?, ?)", [sbx, k.hall, k.name, k.tagline, k.price, ago(12 + bi * 3), ago(14 + bi * 3)])
    const boxId = box.insertId
    await exec(conn, 'INSERT INTO kuji_prizes (sandbox_id, box_id, tier, name, spec, qty_total, qty_left, art, sort) VALUES ?', [k.prizes.map((p, i) => [sbx, boxId, p.tier, p.name, p.spec, p.qty, p.qty, JSON.stringify(p.art), i])])
    const prizes = await q<{ id: number; tier: string; qty_left: number }>(conn, 'SELECT id, tier, qty_left FROM kuji_prizes WHERE box_id = ? ORDER BY sort', [boxId])
    const total = prizes.filter((p) => p.tier !== 'LAST').reduce((s, p) => s + p.qty_left, 0)
    // 示範資料只從 C 賞以下抽走，保留 A、B 賞讓訪客試抽時還有機會
    const pool: number[] = prizes.flatMap((p) => (['C', 'D', 'E', 'F'].includes(p.tier) ? Array(p.qty_left).fill(p.id) : []))
    const take = Math.round(total * k.drawn)
    const draws: unknown[][] = []
    const left = new Map(prizes.map((p) => [p.id, p.qty_left]))
    for (let t = 0; t < take && pool.length; t++) {
      const idx = Math.floor(rand(t + bi * 100, 9) * pool.length)
      const pid = pool.splice(idx, 1)[0]
      left.set(pid, left.get(pid)! - 1)
      const user = t % 7 === 3 && bi < 2 ? member : others[Math.floor(rand(t, bi + 11) * others.length)]
      draws.push([sbx, boxId, pid, user, null, t + 1, `seed${bi}${String(Math.floor(t / 3)).padStart(6, '0')}`.slice(0, 12), user === member ? 'kept' : 'shipped', ago(12 - Math.floor(t / (take / 12 + 1)), 11 + (t % 10), t)])
    }
    if (draws.length) await exec(conn, 'INSERT INTO kuji_draws (sandbox_id, box_id, prize_id, user_id, order_id, ticket_no, batch, status, created_at) VALUES ?', [draws])
    for (const [pid, n] of left) await exec(conn, 'UPDATE kuji_prizes SET qty_left = ? WHERE id = ?', [n, pid])
    // 抽籤收入記成一番賞訂單（每 3 抽一筆，讓營運數字有一番賞營收）
    const batches = new Map<string, { user: number; n: number; at: Date }>()
    for (const d of draws) {
      const b = batches.get(d[6] as string) ?? { user: d[3] as number, n: 0, at: d[8] as Date }
      b.n++; batches.set(d[6] as string, b)
    }
    for (const [batch, b] of batches) {
      const res = await exec(conn, "INSERT INTO orders (sandbox_id, no, user_id, kind, status, subtotal, total, paid_at, created_at) VALUES (?, ?, ?, 'kuji', 'delivered', ?, ?, ?, ?)", [sbx, orderNo(b.at, ++seq), b.user, b.n * k.price, b.n * k.price, b.at, b.at])
      await exec(conn, 'INSERT INTO order_items (sandbox_id, order_id, hall, name, price, qty) VALUES (?, ?, ?, ?, ?, ?)', [sbx, res.insertId, k.hall, `${k.name} 抽籤`, k.price, b.n])
      await exec(conn, 'UPDATE kuji_draws SET order_id = ? WHERE sandbox_id = ? AND batch = ?', [res.insertId, sbx, batch])
    }
  }

  // ---- 收藏與購物車（示範會員）
  const fav = ['熔岩犀角獸', '巡航艦', '睡衣精靈盲盒', '燕型偵察機'].map(byName)
  await exec(conn, 'INSERT INTO favorites (sandbox_id, user_id, product_id, created_at) VALUES ?', [fav.map((p, i) => [sbx, member, p.id, ago(10 - i * 2)])])
  const firstOpt = async (pid: number) => Number((await q(conn, 'SELECT id FROM product_options WHERE product_id = ? ORDER BY sort LIMIT 1', [pid]))[0]?.id ?? 0)
  const cartSeed = [[byName('燈籠鰭獸').id, 1, ago(1, 22)], [byName('迷你雞排攤').id, 2, ago(1, 22, 1)]] as const
  await exec(conn, 'INSERT INTO cart_items (sandbox_id, user_id, product_id, option_id, qty, added_at) VALUES ?', [await Promise.all(cartSeed.map(async ([pid, n, at]) => [sbx, member, pid, await firstOpt(pid), n, at]))])

  // ---- 集章（示範會員已經逛過兩館）
  await exec(conn, 'INSERT INTO stamps (sandbox_id, user_id, code, earned_at) VALUES ?', [[[sbx, member, 'hall_kaiju', ago(18, 20)], [sbx, member, 'hall_mecha', ago(4, 22)], [sbx, member, 'kuji', ago(4, 22, 1)]]])

  // ---- 操作紀錄
  const LOGS: [number, string, string, string][] = [
    [14, '開抽一番賞', '巨獸襲來一番賞', '80 籤'], [9, '新增商品', '鐵橋爬行獸 RAIL', '上架・新品'], [6, '設定特價', '星雲投影燈', '1,680 → 1,290'],
    [5, '出貨', '訂單 15 筆', '批次出貨'], [3, '調整庫存', 'VX-07 先鋒號', '+20'], [2, '新增優惠碼', '8BIT10', '滿 1,000 打 9 折'], [0, '登入', DEMO[1].name, '後台登入'],
  ]
  await exec(conn, 'INSERT INTO admin_logs (sandbox_id, user_id, action, target, detail, created_at) VALUES ?', [LOGS.map(([d, a, t, x], i) => [sbx, admin, a, t, x, ago(d, 9 + i, LOGS.length - i)])])

  // ---- 最新消息、評價、到貨通知、站內通知、客服信箱
  await seedSite(conn, sbx, { member, admin, others })
}

export interface Sandbox { id: string; lastSeenAt: Date; permanent: boolean }

const parseDt = (v: unknown) => new Date(String(v).replace(' ', 'T') + 'Z')

/** 鎖衝突（死結、等鎖逾時、TiDB 寫入衝突）：同時有很多新訪客進來時，清理舊沙盒的 DELETE 可能互相卡住 */
const isLockConflict = (e: unknown) => {
  const c = (e as { code?: string; errno?: number })?.code, n = (e as { errno?: number })?.errno
  return c === 'ER_LOCK_DEADLOCK' || c === 'ER_LOCK_WAIT_TIMEOUT' || n === 1213 || n === 1205 || n === 9007
}
/** 鎖衝突就隨機等一下再試一次；清理只是順手做的事，真的不行就跳過，絕對不能讓訪客的第一個請求失敗 */
async function tidyUp(label: string, fn: () => Promise<unknown>) {
  for (let i = 0; i < 2; i++) {
    try { await fn(); return } catch (e) {
      if (!isLockConflict(e)) { logger.warn({ err: e }, `${label}失敗（略過）`); return }
      await new Promise((r) => setTimeout(r, 30 + Math.random() * 120))
    }
  }
  logger.warn(`${label}遇到鎖衝突（略過，下次再清）`)
}
/** 同一台機器上同時有好幾個新訪客：清理只跑一次，大家共用同一個結果 */
let tidying: Promise<void> | null = null

export async function createSandbox(ip: string): Promise<Sandbox> {
  const count = async () => Number((await q<{ n: number }>(pool, 'SELECT COUNT(*) AS n FROM sandboxes WHERE permanent = 0'))[0].n)
  if ((await count()) >= config.MAX_SANDBOXES) {
    tidying ??= (async () => {
      await tidyUp('清除過期沙盒', purgeExpired)
      // 還是滿的：把最久沒用的訪客沙盒讓出來（站長的正式資料不會被動到）
      await tidyUp('清出舊沙盒', async () => {
        const over = (await count()) - config.MAX_SANDBOXES + 1
        if (over > 0) {
          const old = await q<{ id: string }>(pool, 'SELECT id FROM sandboxes WHERE permanent = 0 ORDER BY last_seen_at LIMIT ?', [Math.min(over, 50)])
          if (old.length) await exec(pool, 'DELETE FROM sandboxes WHERE permanent = 0 AND id IN (?)', [old.map((r) => r.id)])
          logger.info({ count: old.length }, '沙盒已滿，清出最久未使用的訪客沙盒')
        }
      })
    })().finally(() => { tidying = null })
    await tidying
  }
  const id = randomBytes(16).toString('base64url')
  const ipHash = createHash('sha256').update(ip + config.JWT_SECRET).digest('hex').slice(0, 16)
  await tx(async (conn) => {
    await exec(conn, 'INSERT INTO sandboxes (id, ip_hash) VALUES (?, ?)', [id, ipHash])
    await seedSandbox(conn, id)
  })
  await exec(pool, "INSERT INTO counters (k, n) VALUES ('visits', 1) ON DUPLICATE KEY UPDATE n = n + 1")
  logger.info({ sbx: id.slice(0, 6) }, '建立訪客沙盒')
  return { id, lastSeenAt: new Date(), permanent: false }
}

export async function findSandbox(id: string): Promise<Sandbox | null> {
  const [r] = await q(pool, 'SELECT id, created_at, last_seen_at, permanent FROM sandboxes WHERE id = ?', [id])
  if (!r) return null
  const last = parseDt(r.last_seen_at)
  const permanent = !!Number(r.permanent)
  // 從建立那天算起：常來的訪客也會換到新的一份，示範的訂單、公告才不會越放越舊
  if (!permanent && Date.now() - parseDt(r.created_at).getTime() > config.SANDBOX_TTL_HOURS * 3600e3) return null
  return { id: r.id as string, lastSeenAt: last, permanent }
}

export const touchSandbox = (id: string) => exec(pool, 'UPDATE sandboxes SET last_seen_at = ? WHERE id = ?', [new Date(), id])

/**
 * 站長的正式資料：第一次使用時以示範資料為底建立一份永久沙盒，
 * 其他示範帳號一律改成隨機密碼（無法登入），管理者帳號改成站長；之後以環境變數的信箱與密碼為準同步。
 */
export async function ownerSandbox(): Promise<Sandbox> {
  if (!config.ownerPassword) throw new HttpError(400, '這個網站沒有啟用站長登入', 'NO_OWNER')
  let [r] = await q(pool, 'SELECT id, last_seen_at FROM sandboxes WHERE permanent = 1 ORDER BY created_at, id LIMIT 1')
  if (!r) {
    const id = randomBytes(16).toString('base64url')
    await tx(async (conn) => {
      await exec(conn, "INSERT INTO sandboxes (id, ip_hash, permanent) VALUES (?, 'owner', 1)", [id])
      await seedSandbox(conn, id)
      const users = await q<{ id: number; role: string }>(conn, 'SELECT id, role FROM users WHERE sandbox_id = ? ORDER BY id', [id])
      const owner = users.find((u) => u.role === 'admin')!
      const locked = await bcrypt.hash(randomBytes(24).toString('base64url'), 4)
      await exec(conn, 'UPDATE users SET password_hash = ?, token_version = token_version + 1 WHERE sandbox_id = ? AND id <> ?', [locked, id, owner.id])
      await exec(conn, "UPDATE users SET email = ?, name = '站長', password_hash = ?, status = 'active' WHERE id = ?", [config.OWNER_EMAIL, await bcrypt.hash(config.ownerPassword, BCRYPT_COST), owner.id])
    })
    logger.info('已建立站長的正式資料')
    ;[r] = await q(pool, 'SELECT id, last_seen_at FROM sandboxes WHERE permanent = 1 ORDER BY created_at, id LIMIT 1')
  }
  const sbx = r.id as string
  const owner = await ownerUser(sbx)
  if (owner) {
    if (owner.email !== config.OWNER_EMAIL) {
      const [taken] = await q(pool, 'SELECT 1 FROM users WHERE sandbox_id = ? AND email = ? AND id <> ?', [sbx, config.OWNER_EMAIL, owner.id])
      if (!taken) await exec(pool, 'UPDATE users SET email = ? WHERE id = ?', [config.OWNER_EMAIL, owner.id])
    }
    if (!(await bcrypt.compare(config.ownerPassword, owner.password_hash))) {
      await exec(pool, 'UPDATE users SET password_hash = ?, token_version = token_version + 1, failed_attempts = 0, locked_until = NULL WHERE id = ?', [await bcrypt.hash(config.ownerPassword, BCRYPT_COST), owner.id])
    }
  }
  return { id: sbx, lastSeenAt: parseDt(r.last_seen_at), permanent: true }
}

export async function ownerUser(sbx: string) {
  const [u] = await q<{ id: number; email: string; password_hash: string }>(pool, "SELECT id, email, password_hash FROM users WHERE sandbox_id = ? AND role = 'admin' ORDER BY id LIMIT 1", [sbx])
  return u ?? null
}

/** 重設示範資料：刪掉整個沙盒的資料重新寫入（站長的正式資料不能重設） */
export async function resetSandbox(id: string) {
  const [r] = await q(pool, 'SELECT permanent FROM sandboxes WHERE id = ?', [id])
  if (r && Number(r.permanent)) throw new HttpError(403, '正式資料不能重設', 'FORBIDDEN')
  await tx(async (conn) => {
    for (const t of ['notifications', 'messages', 'restock_alerts', 'reviews', 'news', 'stamps', 'kuji_draws', 'kuji_prizes', 'kuji_boxes', 'order_items', 'orders', 'cart_items', 'favorites', 'coupons', 'product_options', 'products', 'product_types', 'images', 'admin_logs', 'users']) await exec(conn, `DELETE FROM ${t} WHERE sandbox_id = ?`, [id])
    await seedSandbox(conn, id)
    await exec(conn, 'UPDATE sandboxes SET created_at = ? WHERE id = ?', [new Date(), id])
  })
}

export async function purgeExpired() {
  const before = new Date(Date.now() - config.SANDBOX_TTL_HOURS * 3600e3)
  const res = await exec(pool, 'DELETE FROM sandboxes WHERE permanent = 0 AND created_at < ?', [before])
  if (res.affectedRows) logger.info({ count: res.affectedRows }, '已清除過期沙盒')
  return res.affectedRows
}
