// 帳號：進站、登入登出、註冊、改密碼、個人資料、重設示範資料
import { Router, type Request } from 'express'
import bcrypt from 'bcryptjs'
import { changePasswordSchema, DEMO_ACCOUNTS, DEMO_PASSWORD, loginSchema, profileSchema, registerSchema, type Me } from '@ptt/shared'
import { exec, pool, q, type Row } from '../db/pool'
import { conflict, HttpError, unauthorized } from '../lib/errors'
import { clearSession, issueSession, requireAuth } from '../middleware/auth'
import { issueCsrf } from '../middleware/csrf'
import { loginLimiter, sandboxLimiter } from '../middleware/rateLimit'
import { ensureSandbox, requireSandbox, sandboxCookieMs } from '../middleware/sandbox'
import { COOKIE, httpOnly } from '../lib/cookies'
import { config } from '../config'
import { clientIp } from '../lib/ip'
import { body } from '../middleware/validate'
import { BCRYPT_COST, createSandbox, ownerSandbox, ownerUser, resetSandbox } from '../services/sandbox'
import { cartCount } from '../services/shop'

export const MAX_FAILED = 5
export const LOCK_MINUTES = 15
const DUMMY_HASH = bcrypt.hashSync('timing-equalizer-not-a-password', 4)
const dt = (v: unknown) => new Date(String(v).replace(' ', 'T') + 'Z')

export const toMe = (u: Row): Me => ({
  email: u.email as string, name: u.name as string, phone: u.phone as string, address: u.address as string,
  role: (u.role as Me['role']) || 'member', createdAt: dt(u.created_at).toISOString(),
})
const userById = async (req: Request) => (await q(pool, 'SELECT * FROM users WHERE id = ?', [req.user!.id]))[0]

export async function log(req: Request, action: string, target: string, detail: string) {
  await exec(pool, 'INSERT INTO admin_logs (sandbox_id, user_id, action, target, detail) VALUES (?, ?, ?, ?, ?)', [req.sandbox!.id, req.user?.id ?? null, action.slice(0, 16), target.slice(0, 60), detail.slice(0, 200)])
}

export const authRouter = Router()

/** 進站：建立（或沿用）訪客沙盒、發 CSRF token、回傳目前登入者、購物車件數與示範帳號 */
authRouter.get('/session', sandboxLimiter, ensureSandbox, async (req, res) => {
  const csrf = issueCsrf(req, res)
  const me = req.user ? toMe(await userById(req)) : null
  await exec(pool, "INSERT INTO counters (k, n) VALUES ('views', 1) ON DUPLICATE KEY UPDATE n = n + 1")
  const [v] = await q(pool, "SELECT n FROM counters WHERE k = 'views'")
  const owner = req.sandbox!.permanent
  res.json({
    csrf, me, visits: Number(v?.n ?? 0), cart: req.user ? await cartCount(req.sandbox!.id, req.user.id) : 0,
    unread: req.user ? Number((await q(pool, 'SELECT COUNT(*) AS n FROM notifications WHERE user_id = ? AND read_at IS NULL', [req.user.id]))[0]?.n ?? 0) : 0,
    password: owner ? '' : DEMO_PASSWORD, accounts: owner ? [] : DEMO_ACCOUNTS,
    mode: owner ? 'owner' : 'demo', ownerLogin: !!config.ownerPassword, ownerEmail: config.ownerPassword ? config.OWNER_EMAIL : '',
  })
})

authRouter.post('/auth/login', loginLimiter, requireSandbox, async (req, res) => {
  const { email, password, remember, owner } = body(req, loginSchema)
  if (owner) req.sandbox = await ownerSandbox()
  else if (req.sandbox!.permanent) req.sandbox = await createSandbox(clientIp(req))
  const [u] = await q(pool, 'SELECT * FROM users WHERE sandbox_id = ? AND email = ?', [req.sandbox!.id, email])
  const locked = u?.locked_until ? dt(u.locked_until) : null
  if (u && locked && locked.getTime() > Date.now()) throw new HttpError(423, `密碼錯誤次數過多，請 ${Math.ceil((locked.getTime() - Date.now()) / 60e3)} 分鐘後再試`, 'LOCKED')
  const ok = await bcrypt.compare(password, (u?.password_hash as string) ?? DUMMY_HASH)
  if (!u || !ok) {
    if (u) {
      const n = (u.failed_attempts as number) + 1
      if (n >= MAX_FAILED) {
        await exec(pool, 'UPDATE users SET failed_attempts = 0, locked_until = ? WHERE id = ?', [new Date(Date.now() + LOCK_MINUTES * 60e3), u.id])
        throw new HttpError(423, `密碼連續錯誤 ${MAX_FAILED} 次，帳號已鎖定 ${LOCK_MINUTES} 分鐘`, 'LOCKED')
      }
      await exec(pool, 'UPDATE users SET failed_attempts = ? WHERE id = ?', [n, u.id])
      throw unauthorized(`帳號或密碼錯誤（再錯 ${MAX_FAILED - n} 次將暫時鎖定）`)
    }
    throw unauthorized('帳號或密碼錯誤')
  }
  if (u.status !== 'active') throw new HttpError(403, '這個帳號已被停權', 'SUSPENDED')
  await exec(pool, 'UPDATE users SET failed_attempts = 0, locked_until = NULL, last_login_at = ? WHERE id = ?', [new Date(), u.id])
  req.user = { id: u.id as number, email: u.email as string, name: u.name as string, role: u.role as 'member' | 'admin' }
  if (u.role === 'admin') await log(req, '登入', u.name as string, '後台登入')
  issueSession(res, { id: u.id as number, token_version: u.token_version as number }, req.sandbox!.id, !!remember)
  res.cookie(COOKIE.sandbox, req.sandbox!.id, httpOnly(sandboxCookieMs(req.sandbox!.permanent)))
  res.json({ me: toMe(u), cart: await cartCount(req.sandbox!.id, u.id as number), mode: req.sandbox!.permanent ? 'owner' : 'demo' })
})

authRouter.post('/auth/logout', (req, res) => {
  clearSession(res)
  if (req.sandbox?.permanent) res.clearCookie(COOKIE.sandbox, { path: '/' })
  res.json({ ok: true })
})

/** 註冊後直接登入（示範環境不寄驗證信） */
authRouter.post('/auth/register', loginLimiter, requireSandbox, async (req, res) => {
  if (req.sandbox!.permanent) throw new HttpError(403, '正式資料模式不開放註冊，請改用示範帳號體驗', 'OWNER_MODE')
  const d = body(req, registerSchema)
  const [dup] = await q(pool, 'SELECT 1 FROM users WHERE sandbox_id = ? AND email = ?', [req.sandbox!.id, d.email])
  if (dup) throw conflict('這個信箱已經註冊過了，請直接登入', { email: '這個信箱已經註冊過了' })
  const r = await exec(pool, 'INSERT INTO users (sandbox_id, email, name, password_hash, last_login_at) VALUES (?, ?, ?, ?, ?)', [
    req.sandbox!.id, d.email, d.name, await bcrypt.hash(d.password, BCRYPT_COST), new Date(),
  ])
  issueSession(res, { id: r.insertId, token_version: 0 }, req.sandbox!.id, false)
  const [u] = await q(pool, 'SELECT * FROM users WHERE id = ?', [r.insertId])
  res.status(201).json({ me: toMe(u), cart: 0 })
})

authRouter.post('/auth/password', requireSandbox, requireAuth, async (req, res) => {
  const d = body(req, changePasswordSchema)
  const u = await userById(req)
  if (req.sandbox!.permanent && (await ownerUser(req.sandbox!.id))?.id === u.id) {
    throw new HttpError(400, '站長帳號的密碼以主機的環境變數 OWNER_PASSWORD 為準，請到主機設定修改', 'OWNER_PASSWORD')
  }
  if (!(await bcrypt.compare(d.current, u.password_hash as string))) throw new HttpError(400, '目前密碼不正確', 'BAD_PASSWORD', { current: '目前密碼不正確' })
  await exec(pool, 'UPDATE users SET password_hash = ?, token_version = token_version + 1 WHERE id = ?', [await bcrypt.hash(d.next, BCRYPT_COST), u.id])
  clearSession(res)
  res.json({ ok: true })
})

authRouter.put('/me', requireSandbox, requireAuth, async (req, res) => {
  const d = body(req, profileSchema)
  await exec(pool, 'UPDATE users SET name = ?, phone = ?, address = ? WHERE id = ?', [d.name, d.phone, d.address, req.user!.id])
  res.json({ me: toMe(await userById(req)) })
})

/** 把自己的示範環境恢復成初始資料 */
authRouter.post('/demo/reset', requireSandbox, async (req, res) => {
  await resetSandbox(req.sandbox!.id)
  clearSession(res)
  res.json({ ok: true })
})
