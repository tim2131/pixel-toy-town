// 一番賞：賞池資料與抽籤（伺服器端密碼學亂數＋交易鎖定，從剩下的籤裡抽，不會超抽）
import { randomBytes, randomInt } from 'node:crypto'
import type { Art, DrawResult, Hall, KujiBox, KujiPrize, KujiStatus, KujiTier } from '@ptt/shared'
import { exec, json, pool, q, tx, type Db, type Row } from '../db/pool'
import { HttpError, notFound } from '../lib/errors'
import { liveOrderNo } from './sandbox'
import { addStamp } from './stamps'

const toPrize = (r: Row): KujiPrize => ({
  id: r.id as number, tier: r.tier as KujiTier, name: r.name as string, spec: r.spec as string,
  qtyTotal: Number(r.qty_total), qtyLeft: Number(r.qty_left), art: json<Art>(r.art, { kind: 'capsule', seed: Number(r.id) }),
})

function toBox(b: Row, prizes: KujiPrize[]): KujiBox {
  const tickets = prizes.filter((p) => p.tier !== 'LAST')
  const total = tickets.reduce((s, p) => s + p.qtyTotal, 0)
  const left = tickets.reduce((s, p) => s + p.qtyLeft, 0)
  return {
    id: b.id as number, hall: b.hall as Hall, name: b.name as string, tagline: b.tagline as string, price: Number(b.price),
    status: b.status as KujiStatus, maxPerDraw: Number(b.max_per_draw), version: Number(b.version), total, left, prizes,
  }
}

export async function loadBox(db: Db, sbx: string, id: number, lock = false) {
  const [b] = await q(db, `SELECT * FROM kuji_boxes WHERE sandbox_id = ? AND id = ?${lock ? ' FOR UPDATE' : ''}`, [sbx, id])
  if (!b) return null
  const prizes = (await q(db, `SELECT * FROM kuji_prizes WHERE box_id = ? ORDER BY sort, id${lock ? ' FOR UPDATE' : ''}`, [id])).map(toPrize)
  return toBox(b, prizes)
}

/** 前台用：所有非草稿的賞池（開抽中排前面） */
export async function boxSummaries(sbx: string, includeDraft = false) {
  const boxes = await q(pool, `SELECT * FROM kuji_boxes WHERE sandbox_id = ?${includeDraft ? '' : " AND status <> 'draft'"} ORDER BY status = 'open' DESC, id`, [sbx])
  if (!boxes.length) return []
  const prizes = await q(pool, 'SELECT * FROM kuji_prizes WHERE box_id IN (?) ORDER BY sort, id', [boxes.map((b) => b.id)])
  return boxes.map((b) => toBox(b, prizes.filter((p) => p.box_id === b.id).map(toPrize)))
}

/** 最近的抽籤紀錄（賞池頁的「剛剛有人抽到」跑馬燈），只顯示姓氏 */
export async function recentDraws(sbx: string, boxId: number) {
  const rows = await q(pool, 'SELECT d.ticket_no, d.created_at, p.tier, p.name, u.name AS who FROM kuji_draws d JOIN kuji_prizes p ON p.id = d.prize_id JOIN users u ON u.id = d.user_id WHERE d.sandbox_id = ? AND d.box_id = ? ORDER BY d.id DESC LIMIT 12', [sbx, boxId])
  return rows.map((r) => ({ ticketNo: Number(r.ticket_no), tier: r.tier as string, prize: r.name as string, who: String(r.who).slice(0, 1) + '○○', at: new Date(String(r.created_at).replace(' ', 'T') + 'Z').toISOString() }))
}

export async function draw(sbx: string, userId: number, boxId: number, count: number) {
  return tx(async (conn) => {
    const box = await loadBox(conn, sbx, boxId, true)
    if (!box) throw notFound('找不到這個一番賞')
    if (box.status !== 'open') throw new HttpError(409, box.status === 'soldout' ? '這個一番賞已經抽完了' : '這個一番賞目前沒有開放抽籤', 'KUJI_CLOSED')
    if (count > box.maxPerDraw) throw new HttpError(400, `一次最多抽 ${box.maxPerDraw} 籤`, 'BAD_COUNT')
    if (count > box.left) throw new HttpError(409, `只剩 ${box.left} 籤了，請重新選擇抽數`, 'NOT_ENOUGH', { left: box.left })

    const tickets = box.prizes.filter((p) => p.tier !== 'LAST')
    const lastPrize = box.prizes.find((p) => p.tier === 'LAST' && p.qtyLeft > 0)
    let left = box.left
    const results: DrawResult[] = []
    for (let i = 0; i < count; i++) {
      // 在「剩下的籤」裡抽一張：每張籤機率相同，賞別機率等於該賞剩餘數量／剩餘總籤數
      let n = randomInt(left)
      const prize = tickets.find((p) => (n -= p.qtyLeft) < 0)!
      prize.qtyLeft--
      results.push({ ticketNo: box.total - left + 1, prize: { ...prize } })
      left--
    }
    if (left === 0 && lastPrize) {
      lastPrize.qtyLeft--
      results.push({ ticketNo: box.total, prize: { ...lastPrize }, lastOne: true })
    }

    const now = new Date()
    const amount = count * box.price
    const order = await exec(conn, "INSERT INTO orders (sandbox_id, no, user_id, kind, status, subtotal, total, paid_at) VALUES (?, ?, ?, 'kuji', 'delivered', ?, ?, ?)", [sbx, 'TMP' + randomBytes(6).toString('hex'), userId, amount, amount, now])
    await exec(conn, 'UPDATE orders SET no = ? WHERE id = ?', [liveOrderNo(now, order.insertId), order.insertId])
    await exec(conn, 'INSERT INTO order_items (sandbox_id, order_id, hall, name, price, qty) VALUES (?, ?, ?, ?, ?, ?)', [sbx, order.insertId, box.hall, `${box.name} 抽籤`, box.price, count])
    const batch = randomBytes(9).toString('base64url')
    await exec(conn, 'INSERT INTO kuji_draws (sandbox_id, box_id, prize_id, user_id, order_id, ticket_no, batch) VALUES ?', [results.map((r) => [sbx, boxId, r.prize.id, userId, order.insertId, r.ticketNo, batch])])
    for (const p of box.prizes) await exec(conn, 'UPDATE kuji_prizes SET qty_left = ? WHERE id = ?', [p.qtyLeft, p.id])
    await exec(conn, `UPDATE kuji_boxes SET version = version + 1${left === 0 ? ", status = 'soldout', closed_at = ?" : ''} WHERE id = ?`, left === 0 ? [now, boxId] : [boxId])
    await addStamp(conn, sbx, userId, 'kuji')
    const after = await loadBox(conn, sbx, boxId)
    return { results, box: after!, orderNo: liveOrderNo(now, order.insertId), amount }
  })
}
