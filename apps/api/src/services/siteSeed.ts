// 示範資料（續）：最新消息、商品評價、到貨通知、站內通知、客服信箱
import type { PoolConnection } from 'mysql2/promise'
import { exec, q } from '../db/pool'
import { rand } from './sandbox'

const DAY = 86400e3
const at = (days: number, h = 10) => { const d = new Date(Date.now() - days * DAY); d.setUTCHours(h - 8, 0, 0, 0); return days >= 0 ? new Date(Math.min(+d, Date.now() - 60e3)) : d }

/** 幾天後的「月/日」（台灣時間）：公告裡的日期跟著建立的那天走，示範資料才不會過期 */
const md = (days: number) => { const d = new Date(Date.now() + 8 * 3600e3 + days * DAY); return `${d.getUTCMonth() + 1}/${d.getUTCDate()}` }

/** [分類, 館別, 標題, 摘要, 內文, 連結, 置頂, 幾天前（負數＝排程未來）] */
const news = (): [string, string, string, string, string, string, boolean, number][] => [
  ['event', '', '四館集章活動開跑：集滿四個章送 150 元購物金', '走進四棟主題館各蓋一個章，集滿立刻拿到個人專屬優惠碼。', '活動期間走進怪獸館、機甲館、太空館、扭蛋館各蓋一個章（需登入），四章集滿後系統會自動發送一組個人專屬優惠碼：滿 1,000 折 150，30 天內有效。\n\n小提示：地圖上還藏了幾個彩蛋章，找看看吧！', '/my/stamps', true, 3],
  ['release', 'kaiju', '店長看板怪獸「荒頸獸 RUDO」軟膠正式發售', '岩刺項圈、長吻、尾端骨錘，熔岩裂縫使用夜光軟膠。', '從廢墟大樓後面探出頭的那隻，終於做成軟膠了。全長 32 公分，頭、雙手、尾巴可轉動；身上的熔岩裂縫使用夜光材質，關燈後會透出橘色微光。\n\n首批附贈瓦礫地台與號外報紙小卡，送完為止。', '/hall/kaiju', true, 6],
  ['kuji', 'mecha', '機甲館一番賞「VX 先鋒出擊」A 賞剩最後 1 個', '配率表即時更新，抽完最後一籤可以拿到 Last One 賞。', '「VX 先鋒出擊」一番賞的 A 賞（VX-07 1/60 大比例模型）只剩最後一個，Last One 賞為夜戰塗裝版胸像。\n\n店裡的配率表會即時劃掉已抽出的賞品，抽之前可以先看看還剩什麼。', '/kuji', false, 2],
  ['restock', 'space', '「星雲投影燈」第二批補貨到店', '上一批兩週內完售，這次補了 30 台。', '可以投影旋轉星雲的夜燈第二批補貨完成，有登記到貨通知的會員已經收到站內通知。', '/hall/space', false, 5],
  ['news', '', '倉庫盤點出貨公告', `${md(2)}～${md(3)} 倉庫盤點，期間訂單將於 ${md(4)} 起依序出貨。`, `倉庫預計在 ${md(2)}～${md(3)} 盤點，這兩天成立的訂單，將於 ${md(4)} 起依付款順序出貨。一番賞賞品申請出貨的時程相同。\n\n造成不便敬請見諒！`, '/guide#shipping', false, 1],
  ['event', 'gacha', '扭蛋館本季限定：睡衣精靈夜光版隱藏款', '「睡衣精靈盲盒」加入夜光隱藏款，抽中機率約 1/48。', '睡衣精靈盲盒這一季加入夜光版隱藏款，外盒沒有任何標示，打開才知道。', '/hall/gacha', false, 9],
  ['release', 'mecha', '預購開始：格納庫整備架（附 4 位整備員）', '可以同時停放兩台 1/100 機體，預計一個月後出貨。', '雙層整備架，附階梯、吊臂與 4 位 1/100 整備員人偶。預購商品不需要先付全額，訂單成立後出貨前再付款即可（示範網站為模擬付款）。', '/release', false, 12],
  ['news', '', '網站開幕：歡迎來到8 Bit 玩具', '操控小人走進四棟主題館，或叫皮可帶你直達想逛的地方。', '8 Bit 玩具正式開幕！首頁是一座可以走動的小鎮，每棟建築都是一個主題館。不想走路的話，右下角的皮可會問你幾個問題，帶你直接到想看的頁面。\n\n新會員可以使用 WELCOME100 優惠碼。', '/', false, 40],
  ['kuji', 'space', '太空館一番賞下週一開抽（預告）', '「軌道站補給」一番賞，A 賞為可發光的空間站模型。', '下週一中午 12 點開抽，配率表當天公開。', '/kuji', false, -4],
]

const REVIEW_TEXT: Record<string, string[]> = {
  kaiju: ['軟膠質感很好，上色比照片還細。', '放在書桌上超有壓迫感，朋友來都會拿起來看。', '關節有點緊，玩幾次就順了。', '地台的碎石細節很棒，拍照很好看。', '尺寸比想像中大，包裝也很用心。'],
  mecha: ['零件分色很清楚，不上色也很好看。', '說明書很好懂，第一次組也沒問題。', '關節可動範圍大，擺帥氣姿勢不會倒。', '貼紙有點多，但完成後很有成就感。', '水口位置設計得不錯，好修整。'],
  space: ['燈光效果很夢幻，小孩每天都要開。', '做工紮實，小朋友玩也不怕壞。', '送禮很適合，包裝很漂亮。', '模型比例很漂亮，放在客廳很有氣氛。', '電池蓋要用螺絲起子開，有點麻煩但安全。'],
  gacha: ['太可愛了，一抽就停不下來。', '盒子裡的小卡也很可愛。', '抽到隱藏款！開心！', '尺寸剛好放在桌上，療癒。', '顏色比照片再淡一點，但很好看。'],
}

export async function seedSite(conn: PoolConnection, sbx: string, ids: { member: number; admin: number; others: number[] }) {
  const { member, others } = ids
  // ---- 最新消息
  await exec(conn, 'INSERT INTO news (sandbox_id, category, title, summary, body, hall, link, pinned, status, publish_at, created_at) VALUES ?', [
    news().map(([cat, hall, title, summary, body, link, pinned, d], i) => [sbx, cat, title, summary, body, hall, link, pinned ? 1 : 0, 'published', at(d, 10 + (i % 6)), at(Math.max(d, 0) + 1)]),
  ])

  // ---- 評價：只從「已收貨」訂單裡挑會員與商品，跟真的流程一樣
  const bought = await q<{ user_id: number; product_id: number; hall: string; delivered_at: Date }>(conn,
    // 不用 DISTINCT（重複的會員＋商品在下面用 seen 濾掉）：TiDB／MySQL 8 不允許 DISTINCT 搭配沒選出來的 ORDER BY 欄位
    `SELECT o.id AS order_id, o.user_id, i.product_id, i.hall, o.delivered_at FROM orders o JOIN order_items i ON i.order_id = o.id
     WHERE o.sandbox_id = ? AND o.status = 'delivered' AND i.product_id IS NOT NULL ORDER BY o.id, i.id`, [sbx])
  const seen = new Set<string>()
  const rows: unknown[][] = []
  bought.forEach((b, i) => {
    const key = `${b.user_id}-${b.product_id}`
    if (seen.has(key) || rand(i, 41) < 0.35) return
    seen.add(key)
    const texts = REVIEW_TEXT[b.hall] ?? REVIEW_TEXT.gacha
    const rating = rand(i, 42) < 0.62 ? 5 : rand(i, 43) < 0.75 ? 4 : 3
    const when = new Date(Math.min(Date.now() - 60e3, +new Date(b.delivered_at) + (1 + Math.floor(rand(i, 44) * 4)) * DAY))
    rows.push([sbx, b.product_id, b.user_id, rating, texts[Math.floor(rand(i, 45) * texts.length)], when, when])
  })
  // 一則被後台隱藏的（示範審核功能）
  if (rows.length) rows[rows.length - 1] = [...rows[rows.length - 1].slice(0, 4), '這是廣告連結，請加 LINE 領取優惠…', ...rows[rows.length - 1].slice(5)]
  if (rows.length) await exec(conn, 'INSERT INTO reviews (sandbox_id, product_id, user_id, rating, body, created_at, updated_at) VALUES ?', [rows])
  if (rows.length) await exec(conn, "UPDATE reviews SET status = 'hidden' WHERE sandbox_id = ? AND body LIKE '這是廣告連結%'", [sbx])

  // ---- 到貨通知：已售完的商品
  const soldOut = await q<{ id: number; name: string }>(conn, "SELECT id, name FROM products WHERE sandbox_id = ? AND stock = 0 AND badge <> 'preorder' ORDER BY id", [sbx])
  if (soldOut.length) {
    await exec(conn, 'INSERT INTO restock_alerts (sandbox_id, product_id, user_id, created_at) VALUES ?', [
      soldOut.flatMap((p, pi) => [member, ...others.slice(pi * 3, pi * 3 + 5)].map((u, i) => [sbx, p.id, u, at(3 + i)])),
    ])
  }

  // ---- 站內通知（示範會員）
  const [shipped] = await q<{ no: string }>(conn, "SELECT no FROM orders WHERE sandbox_id = ? AND user_id = ? AND status = 'shipped' ORDER BY id DESC LIMIT 1", [sbx, member])
  const notes: unknown[][] = [
    [sbx, member, 'stamp', '已經集到 2 個館章，再逛太空館和扭蛋館就能拿到優惠碼', '/my/stamps', null, at(4, 22)],
    [sbx, member, 'news', '荒頸獸 RUDO 軟膠正式發售', '/news', at(5), at(6)],
  ]
  if (shipped) notes.push([sbx, member, 'order', `訂單 ${shipped.no} 已出貨，可以查看物流單號`, `/my/orders/${shipped.no}`, null, at(3, 15)])
  await exec(conn, 'INSERT INTO notifications (sandbox_id, user_id, kind, text, link, read_at, created_at) VALUES ?', [notes])

  // ---- 客服信箱
  const M: [number, string, string, string, string, number, string][] = [
    [0, 'order', '請問我上週的訂單可以改成超商取貨嗎？', '', 'new', 0, ''],
    [3, 'kuji', '一番賞抽到的賞品可以一次合併寄送嗎？', '', 'done', 2, '可以的！在「賞品櫃」勾選多個賞品後按「申請出貨」，就會合併成一筆出貨，運費只收一次 80 元。'],
    [6, 'product', '荒頸獸會再出別的配色嗎？', '', 'new', 1, ''],
    [9, 'other', '網站的小鎮地圖好可愛，請問是誰設計的？', '', 'done', 5, '謝謝喜歡！地圖和角色都是本店原創設計，之後還會加入更多彩蛋。'],
  ]
  const userRows = await q<{ id: number; name: string; email: string }>(conn, 'SELECT id, name, email FROM users WHERE id IN (?)', [M.map(([i]) => others[i])])
  await exec(conn, 'INSERT INTO messages (sandbox_id, user_id, name, email, topic, order_no, body, status, reply, replied_at, created_at) VALUES ?', [
    M.map(([i, topic, body, no, status, d, reply]) => {
      const u = userRows.find((x) => x.id === others[i])!
      return [sbx, u.id, u.name, u.email, topic, no, body, status, reply, reply ? at(Math.max(0, d - 1), 16) : null, at(d, 11 + i)]
    }),
  ])
}
