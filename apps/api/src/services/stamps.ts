// 集章：重複蓋章不會報錯；集滿四館自動發一組個人專屬優惠碼（存在資料庫，結帳可用）
import { randomBytes } from 'node:crypto'
import { STAMP_REWARD, STAMPS, type StampCode } from '@ptt/shared'
import { exec, q, type Db } from '../db/pool'

const HALL_STAMPS: StampCode[] = ['hall_kaiju', 'hall_mecha', 'hall_space', 'hall_gacha']

export async function addStamp(db: Db, sbx: string, userId: number, code: StampCode) {
  const r = await exec(db, 'INSERT IGNORE INTO stamps (sandbox_id, user_id, code) VALUES (?, ?, ?)', [sbx, userId, code])
  const isNew = r.affectedRows > 0
  let reward: string | null = null
  if (isNew && HALL_STAMPS.includes(code)) {
    const have = await q<{ code: string }>(db, 'SELECT code FROM stamps WHERE user_id = ? AND code IN (?)', [userId, HALL_STAMPS])
    if (have.length === HALL_STAMPS.length) {
      reward = 'TOWN' + randomBytes(4).toString('hex').toUpperCase()
      const expires = new Date(Date.now() + STAMP_REWARD.days * 86400e3 + 8 * 3600e3).toISOString().slice(0, 10)
      await exec(db, "INSERT INTO coupons (sandbox_id, code, user_id, kind, value, min_spend, usage_limit, expires_at, active) VALUES (?, ?, ?, 'amount', ?, ?, 1, ?, 1)", [sbx, reward, userId, STAMP_REWARD.value, STAMP_REWARD.minSpend, expires])
      await exec(db, 'INSERT INTO notifications (sandbox_id, user_id, kind, text, link) VALUES (?, ?, ?, ?, ?)', [sbx, userId, 'stamp', `四館章集滿！獲得優惠碼 ${reward}（滿 ${STAMP_REWARD.minSpend} 折 ${STAMP_REWARD.value}）`, '/my/stamps'])
    }
  }
  return { isNew, reward }
}

export async function stampBook(db: Db, userId: number) {
  const rows = await q<{ code: string; earned_at: string }>(db, 'SELECT code, earned_at FROM stamps WHERE user_id = ?', [userId])
  const coupon = (await q(db, "SELECT code, value, min_spend, expires_at, used FROM coupons WHERE user_id = ? AND code LIKE 'TOWN%' ORDER BY id DESC LIMIT 1", [userId]))[0]
  return {
    stamps: (Object.keys(STAMPS) as StampCode[]).map((k) => {
      const r = rows.find((x) => x.code === k)
      return { code: k, ...STAMPS[k], earnedAt: r ? new Date(String(r.earned_at).replace(' ', 'T') + 'Z').toISOString() : null }
    }),
    reward: coupon ? { code: coupon.code as string, value: Number(coupon.value), minSpend: Number(coupon.min_spend), expiresAt: String(coupon.expires_at).slice(0, 10), used: Number(coupon.used) > 0 } : null,
  }
}
