// 後台其他功能：優惠碼、會員、最新消息、評價審核、客服信箱、操作紀錄（以網址 /admin/:section 切換）
import { useState } from 'react'
import { useParams } from 'react-router'
import { couponSchema, HALL_INFO, HALLS, MESSAGE_TOPICS, NEWS_CATEGORIES, newsSchema, type NewsCategory, type Paged } from '@ptt/shared'
import { api, ApiError } from '../../lib/api'
import { useFetch, useQueryState } from '../../lib/hooks'
import { useToast } from '../../lib/toast'
import { ago, dt, money, ymd } from '../../lib/format'
import { Btn, ErrorBox, Field, Loading, Modal, Pager, Stars } from '../../components/ui'
import NotFound from '../NotFound'
import { AHead, errMap, Tabs, useConfirm } from './kit'

export default function Misc() {
  const { section } = useParams()
  switch (section) {
    case 'coupons': return <Coupons />
    case 'members': return <Members />
    case 'news': return <News />
    case 'reviews': return <Reviews />
    case 'messages': return <Messages />
    case 'logs': return <Logs />
    default: return <NotFound />
  }
}
const fail = (e: unknown, fallback: string) => (e instanceof ApiError ? e.message : fallback)

/* ------------------------------------------------------------ 優惠碼 */
interface Coupon { id: number; code: string; kind: 'amount' | 'percent'; value: number; minSpend: number; usageLimit: number; used: number; expiresAt: string; active: boolean; owner: string | null }
const couponLabel = (c: Pick<Coupon, 'kind' | 'value'>) => (c.kind === 'percent' ? `${(100 - c.value) / 10} 折`.replace('.0', '') : `折 ${money(c.value)}`)
function Coupons() {
  const r = useFetch(() => api.get<{ data: Coupon[] }>('/admin/coupons').then((x) => x.data), [])
  const [edit, setEdit] = useState<Coupon | null>(null)
  const toast = useToast()
  const toggle = async (c: Coupon) => {
    try { await api.put(`/admin/coupons/${c.id}`, { ...c, active: !c.active }); toast({ text: c.active ? '已停用' : '已啟用', tone: 'ok' }); r.reload() } catch (e) { toast({ text: fail(e, '更新失敗'), tone: 'err' }) }
  }
  const blank: Coupon = { id: 0, code: '', kind: 'amount', value: 100, minSpend: 1000, usageLimit: 0, used: 0, expiresAt: '', active: true, owner: null }
  return (
    <>
      <AHead title="優惠碼" sub="全站通用碼可以設門檻、次數與期限；集章冊兌換的是會員專屬碼"><Btn tone="primary" onClick={() => setEdit(blank)}>＋ 新增優惠碼</Btn></AHead>
      {r.error && <ErrorBox message={r.error} onRetry={r.reload} />}
      {!r.data ? <Loading /> : (
        <div className="a-table-wrap"><table className="a-table">
          <thead><tr><th>代碼</th><th>折扣</th><th className="num">門檻</th><th className="num">已用／上限</th><th>到期</th><th>對象</th><th>狀態</th><th /></tr></thead>
          <tbody>{r.data.map((c) => (
            <tr key={c.id} className={c.active ? '' : 'dim'}>
              <td className="mono"><b>{c.code}</b></td><td>{couponLabel(c)}</td><td className="num">{c.minSpend ? money(c.minSpend) : '—'}</td>
              <td className="num">{c.used} / {c.usageLimit || '不限'}</td><td>{c.expiresAt || '不限'}</td><td>{c.owner ?? '全站'}</td>
              <td><label className="a-switch"><input type="checkbox" checked={c.active} onChange={() => void toggle(c)} /><span>{c.active ? '啟用' : '停用'}</span></label></td>
              <td>{!c.owner && <Btn tone="ghost" size="sm" onClick={() => setEdit(c)}>編輯</Btn>}</td>
            </tr>
          ))}</tbody>
        </table>{!r.data.length && <p className="a-empty">還沒有優惠碼。</p>}</div>
      )}
      {edit && <CouponForm init={edit} onClose={() => setEdit(null)} onSaved={() => { setEdit(null); r.reload() }} />}
    </>
  )
}
function CouponForm({ init, onClose, onSaved }: { init: Coupon; onClose: () => void; onSaved: () => void }) {
  const [f, setF] = useState(init)
  const [err, setErr] = useState<Record<string, string>>({})
  const toast = useToast()
  const save = async () => {
    const v = couponSchema.safeParse(f)
    if (!v.success) { setErr(errMap(v.error.issues)); return }
    try { if (init.id) await api.put(`/admin/coupons/${init.id}`, v.data); else await api.post('/admin/coupons', v.data); toast({ text: '已儲存', tone: 'ok' }); onSaved() }
    catch (e) { if (e instanceof ApiError) setErr(e.fields ?? {}); toast({ text: fail(e, '儲存失敗'), tone: 'err' }) }
  }
  return (
    <Modal open onClose={onClose} title={init.id ? `編輯 ${init.code}` : '新增優惠碼'}>
      <div className="a-form">
        <Field label="代碼" required error={err.code} hint="英文字母或數字，3～20 碼"><input className="input mono" value={f.code} maxLength={20} onChange={(e) => setF({ ...f, code: e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '') })} /></Field>
        <div className="pf-row">
          <Field label="折扣方式"><select className="input" value={f.kind} onChange={(e) => setF({ ...f, kind: e.target.value as Coupon['kind'] })}><option value="amount">折抵金額</option><option value="percent">百分比</option></select></Field>
          <Field label={f.kind === 'amount' ? '折抵（元）' : '折扣（%）'} error={err.value} hint={f.kind === 'percent' ? `目前是 ${couponLabel(f)}` : undefined}><input className="input" type="number" min={1} value={f.value} onChange={(e) => setF({ ...f, value: Math.trunc(Number(e.target.value) || 0) })} /></Field>
        </div>
        <div className="pf-row">
          <Field label="消費門檻（元）" error={err.minSpend}><input className="input" type="number" min={0} value={f.minSpend} onChange={(e) => setF({ ...f, minSpend: Math.trunc(Number(e.target.value) || 0) })} /></Field>
          <Field label="使用上限" hint="0 為不限" error={err.usageLimit}><input className="input" type="number" min={0} value={f.usageLimit} onChange={(e) => setF({ ...f, usageLimit: Math.trunc(Number(e.target.value) || 0) })} /></Field>
        </div>
        <Field label="到期日" hint="留空為不限" error={err.expiresAt}><input className="input" type="date" value={f.expiresAt} onChange={(e) => setF({ ...f, expiresAt: e.target.value })} /></Field>
        <label className="a-switch"><input type="checkbox" checked={f.active} onChange={(e) => setF({ ...f, active: e.target.checked })} /><span>啟用</span></label>
        <div className="kd-confirm-act"><Btn tone="ghost" onClick={onClose}>取消</Btn><Btn tone="primary" onClick={save}>儲存</Btn></div>
      </div>
    </Modal>
  )
}

/* ------------------------------------------------------------ 會員 */
interface Member { id: number; name: string; email: string; phone: string; status: string; orders: number; spend: number; draws: number; createdAt: string; lastLoginAt: string | null }
function Members() {
  const { q, page, set, key } = useQueryState(['q'] as const)
  const [kw, setKw] = useState(q.q)
  const r = useFetch(() => api.get<Paged<Member>>('/admin/members', { ...q, page }), [key, page])
  const toast = useToast(); const cf = useConfirm()
  const toggle = (m: Member) => cf.ask(m.status === 'active' ? `停權 ${m.name}` : `恢復 ${m.name}`, <p>{m.status === 'active' ? '停權後這位會員會被登出，也不能再登入或下單。' : '恢復後會員可以重新登入。'}</p>, async () => {
    try { await api.patch(`/admin/members/${m.id}/status`, { status: m.status === 'active' ? 'suspended' : 'active' }); toast({ text: '已更新', tone: 'ok' }); r.reload() } catch (e) { toast({ text: fail(e, '更新失敗'), tone: 'err' }) }
  }, m.status === 'active' ? '停權' : '恢復', m.status === 'active' ? 'danger' : 'primary')
  return (
    <>
      <AHead title="會員" sub="依累計消費排序；停權會立刻讓對方登出" />
      <div className="a-filters"><form role="search" onSubmit={(e) => { e.preventDefault(); set({ q: kw.trim() }) }}><input className="input" type="search" placeholder="姓名、Email、電話" value={kw} onChange={(e) => setKw(e.target.value)} aria-label="搜尋會員" /></form></div>
      {r.error && <ErrorBox message={r.error} onRetry={r.reload} />}
      {!r.data ? <Loading /> : (
        <div className="a-table-wrap"><table className="a-table">
          <thead><tr><th>會員</th><th>電話</th><th className="num">訂單</th><th className="num">累計消費</th><th className="num">抽賞</th><th>加入</th><th>最近登入</th><th>狀態</th></tr></thead>
          <tbody>{r.data.data.map((m) => (
            <tr key={m.id} className={m.status === 'active' ? '' : 'dim'}>
              <td><b>{m.name}</b><small className="a-sub">{m.email}</small></td><td className="nw">{m.phone || '—'}</td><td className="num">{m.orders}</td><td className="num">{money(m.spend)}</td><td className="num">{m.draws}</td>
              <td className="nw">{ymd(m.createdAt)}</td><td className="nw">{m.lastLoginAt ? ago(m.lastLoginAt) : '—'}</td>
              <td><Btn tone={m.status === 'active' ? 'plain' : 'gold'} size="sm" onClick={() => toggle(m)}>{m.status === 'active' ? '正常・停權' : '已停權・恢復'}</Btn></td>
            </tr>
          ))}</tbody>
        </table>{!r.data.data.length && <p className="a-empty">找不到會員。</p>}<Pager page={r.data.page} pages={r.data.pages} onPage={(n) => set({ page: n })} /></div>
      )}
      {cf.node}
    </>
  )
}

/* ------------------------------------------------------------ 最新消息 */
interface News { id: number; category: NewsCategory; title: string; summary: string; body: string; hall: string; link: string; pinned: boolean; status: 'published' | 'draft'; publishAt: string; live: boolean }
const nowLocal = () => { const d = new Date(); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().slice(0, 16) }
function News() {
  const r = useFetch(() => api.get<{ data: News[] }>('/admin/news').then((x) => x.data), [])
  const [edit, setEdit] = useState<News | null>(null)
  const toast = useToast(); const cf = useConfirm()
  const del = (n: News) => cf.ask('刪除消息', <p>確定刪除「{n.title}」？刪除後不能復原。</p>, async () => { try { await api.del(`/admin/news/${n.id}`); toast({ text: '已刪除', tone: 'ok' }); r.reload() } catch (e) { toast({ text: fail(e, '刪除失敗'), tone: 'err' }) } }, '刪除')
  const blank: News = { id: 0, category: 'news', title: '', summary: '', body: '', hall: '', link: '', pinned: false, status: 'published', publishAt: nowLocal(), live: false }
  return (
    <>
      <AHead title="最新消息" sub="可以存草稿或排程發布；置頂的消息會出現在首頁"><Btn tone="primary" onClick={() => setEdit(blank)}>＋ 發布消息</Btn></AHead>
      {r.error && <ErrorBox message={r.error} onRetry={r.reload} />}
      {!r.data ? <Loading /> : (
        <div className="a-table-wrap"><table className="a-table">
          <thead><tr><th>標題</th><th>分類</th><th>主題館</th><th>發布時間</th><th>狀態</th><th /></tr></thead>
          <tbody>{r.data.map((n) => (
            <tr key={n.id} className={n.status === 'draft' ? 'dim' : ''}>
              <td><b>{n.pinned && '📌 '}{n.title}</b><small className="a-sub">{n.summary}</small></td><td className="nw">{NEWS_CATEGORIES[n.category]}</td><td className="nw">{n.hall ? HALL_INFO[n.hall as keyof typeof HALL_INFO]?.name : '全站'}</td>
              <td className="nw">{dt(n.publishAt)}</td><td><span className={`os ${n.status === 'draft' ? 'os-cancelled' : n.live ? 'os-delivered' : 'os-pending'}`}>{n.status === 'draft' ? '草稿' : n.live ? '已發布' : '排程中'}</span></td>
              <td className="a-acts"><Btn tone="ghost" size="sm" onClick={() => setEdit({ ...n, publishAt: n.publishAt.slice(0, 16) })}>編輯</Btn><Btn tone="plain" size="sm" onClick={() => del(n)}>刪除</Btn></td>
            </tr>
          ))}</tbody>
        </table>{!r.data.length && <p className="a-empty">還沒有消息。</p>}</div>
      )}
      {edit && <NewsForm init={edit} onClose={() => setEdit(null)} onSaved={() => { setEdit(null); r.reload() }} />}
      {cf.node}
    </>
  )
}
function NewsForm({ init, onClose, onSaved }: { init: News; onClose: () => void; onSaved: () => void }) {
  const [f, setF] = useState(init)
  const [err, setErr] = useState<Record<string, string>>({})
  const toast = useToast()
  const save = async () => {
    const v = newsSchema.safeParse(f)
    if (!v.success) { setErr(errMap(v.error.issues)); return }
    try { if (init.id) await api.put(`/admin/news/${init.id}`, v.data); else await api.post('/admin/news', v.data); toast({ text: '已儲存', tone: 'ok' }); onSaved() }
    catch (e) { if (e instanceof ApiError) setErr(e.fields ?? {}); toast({ text: fail(e, '儲存失敗'), tone: 'err' }) }
  }
  return (
    <Modal open onClose={onClose} title={init.id ? '編輯消息' : '發布消息'} wide>
      <div className="a-form">
        <Field label="標題" required error={err.title}><input className="input" value={f.title} maxLength={60} onChange={(e) => setF({ ...f, title: e.target.value })} /></Field>
        <div className="pf-row three">
          <Field label="分類"><select className="input" value={f.category} onChange={(e) => setF({ ...f, category: e.target.value as NewsCategory })}>{Object.entries(NEWS_CATEGORIES).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></Field>
          <Field label="主題館"><select className="input" value={f.hall} onChange={(e) => setF({ ...f, hall: e.target.value })}><option value="">全站</option>{HALLS.map((h) => <option key={h} value={h}>{HALL_INFO[h].name}</option>)}</select></Field>
          <Field label="發布時間" error={err.publishAt}><input className="input" type="datetime-local" value={f.publishAt} onChange={(e) => setF({ ...f, publishAt: e.target.value })} /></Field>
        </div>
        <Field label="摘要" hint="留空會自動取內文前 80 字" error={err.summary}><input className="input" value={f.summary} maxLength={140} onChange={(e) => setF({ ...f, summary: e.target.value })} /></Field>
        <Field label="內文" required error={err.body}><textarea className="input" rows={8} value={f.body} maxLength={3000} onChange={(e) => setF({ ...f, body: e.target.value })} /></Field>
        <Field label="站內連結" hint="例如 /hall/kaiju 或 /kuji" error={err.link}><input className="input mono" value={f.link} maxLength={120} onChange={(e) => setF({ ...f, link: e.target.value })} /></Field>
        <div className="a-filters">
          <label className="a-switch"><input type="checkbox" checked={f.pinned} onChange={(e) => setF({ ...f, pinned: e.target.checked })} /><span>置頂</span></label>
          <label className="a-switch"><input type="checkbox" checked={f.status === 'published'} onChange={(e) => setF({ ...f, status: e.target.checked ? 'published' : 'draft' })} /><span>{f.status === 'published' ? '發布' : '草稿'}</span></label>
        </div>
        <div className="kd-confirm-act"><Btn tone="ghost" onClick={onClose}>取消</Btn><Btn tone="primary" onClick={save}>儲存</Btn></div>
      </div>
    </Modal>
  )
}

/* ------------------------------------------------------------ 評價審核 */
interface Review { id: number; productId: number; product: string; hall: string; user: string; email: string; rating: number; body: string; status: 'visible' | 'hidden'; createdAt: string }
function Reviews() {
  const { q, page, set, key } = useQueryState(['status'] as const)
  const r = useFetch(() => api.get<Paged<Review>>('/admin/reviews', { ...q, page }), [key, page])
  const toast = useToast()
  const flip = async (v: Review) => { try { await api.patch(`/admin/reviews/${v.id}`, { status: v.status === 'visible' ? 'hidden' : 'visible' }); toast({ text: v.status === 'visible' ? '已隱藏' : '已恢復顯示', tone: 'ok' }); r.reload() } catch (e) { toast({ text: fail(e, '更新失敗'), tone: 'err' }) } }
  return (
    <>
      <AHead title="評價審核" sub="只有買過的會員能評價；廣告或不當內容可以隱藏" />
      <Tabs value={q.status as '' | 'visible' | 'hidden'} onChange={(v) => set({ status: v })} items={[['', '全部'], ['visible', '顯示中'], ['hidden', '已隱藏']]} />
      {r.error && <ErrorBox message={r.error} onRetry={r.reload} />}
      {!r.data ? <Loading /> : (
        <div className="a-table-wrap"><table className="a-table">
          <thead><tr><th>商品</th><th>會員</th><th>評分</th><th>內容</th><th>時間</th><th /></tr></thead>
          <tbody>{r.data.data.map((v) => (
            <tr key={v.id} className={v.status === 'hidden' ? 'dim' : ''}>
              <td><b>{v.product}</b><small className="a-sub">{HALL_INFO[v.hall as keyof typeof HALL_INFO]?.name}</small></td><td>{v.user}<small className="a-sub">{v.email}</small></td>
              <td><Stars value={v.rating} small /></td><td style={{ maxWidth: 360 }}>{v.body || <span className="muted">（只有星數）</span>}</td><td className="nw">{ago(v.createdAt)}</td>
              <td><Btn tone={v.status === 'visible' ? 'plain' : 'gold'} size="sm" onClick={() => void flip(v)}>{v.status === 'visible' ? '隱藏' : '恢復'}</Btn></td>
            </tr>
          ))}</tbody>
        </table>{!r.data.data.length && <p className="a-empty">沒有評價。</p>}<Pager page={r.data.page} pages={r.data.pages} onPage={(n) => set({ page: n })} /></div>
      )}
    </>
  )
}

/* ------------------------------------------------------------ 客服信箱 */
interface Msg { id: number; name: string; email: string; topic: keyof typeof MESSAGE_TOPICS; orderNo: string; body: string; status: 'new' | 'done'; reply: string | null; repliedAt: string | null; createdAt: string; member: boolean }
function Messages() {
  const [tab, setTab] = useState<'' | 'new' | 'done'>('new')
  const r = useFetch(() => api.get<{ data: Msg[]; counts: { new: number; total: number } }>('/admin/messages', { status: tab }), [tab])
  const [open, setOpen] = useState<Msg | null>(null)
  return (
    <>
      <AHead title="客服信箱" sub="會員的留言回覆後會收到站內通知；訪客請用 Email 另外回覆" />
      <Tabs value={tab} onChange={setTab} items={[['new', '待處理', r.data?.counts.new], ['done', '已處理'], ['', '全部', r.data?.counts.total]]} />
      {r.error && <ErrorBox message={r.error} onRetry={r.reload} />}
      {!r.data ? <Loading /> : (
        <div className="a-table-wrap"><table className="a-table">
          <thead><tr><th>來信</th><th>類型</th><th>內容</th><th>時間</th><th /></tr></thead>
          <tbody>{r.data.data.map((m) => (
            <tr key={m.id} className={m.status === 'done' ? 'dim' : ''}>
              <td><b>{m.name}</b>{m.member && <span className="a-kind">會員</span>}<small className="a-sub">{m.email}</small></td>
              <td>{MESSAGE_TOPICS[m.topic]}{m.orderNo && <small className="a-sub mono">{m.orderNo}</small>}</td>
              <td style={{ maxWidth: 380 }}>{m.body.length > 60 ? `${m.body.slice(0, 60)}…` : m.body}</td><td className="nw">{ago(m.createdAt)}</td>
              <td><Btn tone={m.status === 'new' ? 'primary' : 'ghost'} size="sm" onClick={() => setOpen(m)}>{m.status === 'new' ? '回覆' : '查看'}</Btn></td>
            </tr>
          ))}</tbody>
        </table>{!r.data.data.length && <p className="a-empty">{tab === 'new' ? '沒有待處理的留言，讚！' : '沒有留言。'}</p>}</div>
      )}
      {open && <Reply m={open} onClose={() => setOpen(null)} onDone={() => { setOpen(null); r.reload() }} />}
    </>
  )
}
function Reply({ m, onClose, onDone }: { m: Msg; onClose: () => void; onDone: () => void }) {
  const [reply, setReply] = useState(m.reply ?? '')
  const [err, setErr] = useState('')
  const toast = useToast()
  const save = async (status: 'new' | 'done') => {
    if (reply.trim().length < 2) { setErr('請輸入回覆內容'); return }
    try { await api.patch(`/admin/messages/${m.id}`, { reply: reply.trim(), status }); toast({ text: m.member ? '已回覆，會員會收到通知' : '已記錄回覆', tone: 'ok' }); onDone() } catch (e) { setErr(fail(e, '儲存失敗')) }
  }
  return (
    <Modal open onClose={onClose} title={`${MESSAGE_TOPICS[m.topic]}：${m.name}`} wide>
      <div className="a-form">
        <p className="muted small">{m.email}{m.orderNo && `・訂單 ${m.orderNo}`}・{dt(m.createdAt)}</p>
        <blockquote className="a-card" style={{ margin: 0, whiteSpace: 'pre-wrap' }}>{m.body}</blockquote>
        <Field label="回覆" error={err} hint={m.member ? '會員會在「客服留言」看到這段回覆' : '訪客沒有帳號，請另外用 Email 寄出這段內容'}><textarea className="input" rows={6} value={reply} maxLength={1000} onChange={(e) => setReply(e.target.value)} /></Field>
        {m.repliedAt && <p className="muted small">上次回覆：{dt(m.repliedAt)}</p>}
        <div className="kd-confirm-act"><Btn tone="ghost" onClick={() => void save('new')}>存檔（仍待處理）</Btn><Btn tone="primary" onClick={() => void save('done')}>回覆並標記已處理</Btn></div>
      </div>
    </Modal>
  )
}

/* ------------------------------------------------------------ 操作紀錄 */
function Logs() {
  const { page, set } = useQueryState([] as const)
  const r = useFetch(() => api.get<Paged<{ action: string; target: string; detail: string; who: string; at: string }>>('/admin/logs', { page }), [page])
  return (
    <>
      <AHead title="操作紀錄" sub="後台每一次上架、調庫存、出貨、改設定都會留下紀錄" />
      {r.error && <ErrorBox message={r.error} onRetry={r.reload} />}
      {!r.data ? <Loading /> : (
        <div className="a-table-wrap"><table className="a-table">
          <thead><tr><th>時間</th><th>人員</th><th>動作</th><th>對象</th><th>內容</th></tr></thead>
          <tbody>{r.data.data.map((l, i) => <tr key={i}><td>{dt(l.at)}</td><td>{l.who}</td><td><b>{l.action}</b></td><td>{l.target}</td><td className="muted">{l.detail}</td></tr>)}</tbody>
        </table>{!r.data.data.length && <p className="a-empty">還沒有紀錄。</p>}<Pager page={r.data.page} pages={r.data.pages} onPage={(n) => set({ page: n })} /></div>
      )}
    </>
  )
}
