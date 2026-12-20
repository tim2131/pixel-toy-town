// 資訊頁：最新消息（列表／內文）、發售行事曆、購物指南、常見問題、一番賞規則、關於我們、聯絡我們、素材來源、隱私權政策、服務條款
import { useMemo, useState, type ReactNode } from 'react'
import { Link, useParams, useSearchParams } from 'react-router'
import { contactSchema, HALL_INFO, MESSAGE_TOPICS, NEWS_CATEGORIES, type MessageTopic, type NewsCategory, type NewsItem, type Paged, type ProductCard as Card } from '@ptt/shared'
import { api, ApiError } from '../lib/api'
import { useFetch, useTitle } from '../lib/hooks'
import { useSession } from '../lib/session'
import { ymd } from '../lib/format'
import { MODEL_CREDITS, PHOTO_CREDITS } from '../lib/credits'
import { Btn, Crumbs, Empty, ErrorBox, Field, Loading, Pager, ProductCard } from '../components/ui'

function InfoPage({ title, en, crumbs, children, wide = false }: { title: string; en: string; crumbs?: { label: string; to?: string }[]; children: ReactNode; wide?: boolean }) {
  useTitle(title)
  return (
    <div className={`page info${wide ? ' wide' : ''}`}>
      <Crumbs items={[{ label: '首頁', to: '/' }, ...(crumbs ?? [{ label: title }])]} />
      <header className="info-head"><small className="px-title">{en}</small><h1>{title}</h1></header>
      {children}
    </div>
  )
}

/* ------------------------------------------------------------ 最新消息 */
export function NewsList() {
  const [sp, setSp] = useSearchParams()
  const cat = (sp.get('category') ?? '') as NewsCategory | ''
  const page = Math.max(1, Number(sp.get('page')) || 1)
  const r = useFetch(() => api.get<Paged<NewsItem>>('/news', { category: cat, page }), [cat, page])
  return (
    <InfoPage title="最新消息" en="NEWS">
      <div className="chips" role="tablist" aria-label="消息分類">
        {([['', '全部'], ...Object.entries(NEWS_CATEGORIES)] as [string, string][]).map(([k, l]) => (
          <button key={k} type="button" role="tab" aria-selected={cat === k} className={`chip${cat === k ? ' on' : ''}`} onClick={() => setSp(k ? { category: k } : {})}>{l}</button>
        ))}
      </div>
      {r.error && <ErrorBox message={r.error} onRetry={r.reload} />}
      {!r.data ? <Loading /> : r.data.data.length ? (
        <>
          <ul className="news-list">
            {r.data.data.map((n) => (
              <li key={n.id} className={n.pinned ? 'pinned' : ''}>
                <Link to={`/news/${n.id}`}>
                  <time dateTime={n.publishAt}>{ymd(n.publishAt)}</time>
                  <span className={`news-cat c-${n.category}`}>{NEWS_CATEGORIES[n.category]}</span>
                  {n.hall && <span className={`news-hall dot-${n.hall}`}>{HALL_INFO[n.hall].name}</span>}
                  <b>{n.pinned && <span className="news-pin" aria-label="置頂">▲</span>}{n.title}</b>
                  <p>{n.summary}</p>
                </Link>
              </li>
            ))}
          </ul>
          <Pager page={r.data.page} pages={r.data.pages} onPage={(p) => setSp({ ...(cat ? { category: cat } : {}), page: String(p) })} />
        </>
      ) : <Empty title="這個分類還沒有消息">晚點再回來看看，或先去 <Link to="/kuji">一番賞</Link> 逛逛。</Empty>}
    </InfoPage>
  )
}
export function NewsDetail() {
  const { id } = useParams()
  const r = useFetch(() => api.get<{ news: NewsItem; more: NewsItem[] }>(`/news/${id}`), [id])
  const n = r.data?.news
  return (
    <InfoPage title={n?.title ?? '最新消息'} en="NEWS" crumbs={[{ label: '最新消息', to: '/news' }, { label: n?.title ?? '…' }]}>
      {r.notFound ? <Empty title="找不到這則消息" icon="?"><p>可能已經下架，或網址打錯了。</p><div className="empty-act"><Link className="btn" to="/news">看全部消息</Link></div></Empty>
        : r.error ? <ErrorBox message={r.error} onRetry={r.reload} /> : !n ? <Loading /> : (
        <article className="news-article">
          <p className="news-meta"><time dateTime={n.publishAt}>{ymd(n.publishAt)}</time><span className={`news-cat c-${n.category}`}>{NEWS_CATEGORIES[n.category]}</span>{n.hall && <Link to={`/hall/${n.hall}`} className={`news-hall dot-${n.hall}`}>{HALL_INFO[n.hall].name}</Link>}</p>
          <div className="news-body">{(n.body ?? '').split(/\n{2,}/).map((p, i) => <p key={i}>{p}</p>)}</div>
          {n.link && <p><Link className="btn btn-primary" to={n.link}>前往看看 ▶</Link></p>}
          {r.data!.more.length > 0 && (
            <aside className="news-more"><h2>其他消息</h2><ul>{r.data!.more.map((m) => <li key={m.id}><Link to={`/news/${m.id}`}><time>{ymd(m.publishAt)}</time>{m.title}</Link></li>)}</ul></aside>
          )}
        </article>
      )}
    </InfoPage>
  )
}

/* ------------------------------------------------------------ 發售行事曆 */
export function Release() {
  const [month, setMonth] = useState('')
  const r = useFetch(() => api.get<{ from: string; to: string; today: string; data: Card[] }>('/release', { month }), [month])
  const groups = useMemo(() => {
    const m = new Map<string, Card[]>()
    for (const p of r.data?.data ?? []) { const k = (p.releaseAt ?? '').slice(0, 7); m.set(k, [...(m.get(k) ?? []), p]) }
    return [...m.entries()]
  }, [r.data])
  const shift = (d: number) => { const b = new Date(`${(month || r.data?.today || '').slice(0, 7)}-01T00:00:00`); b.setMonth(b.getMonth() + d); setMonth(`${b.getFullYear()}-${String(b.getMonth() + 1).padStart(2, '0')}`) }
  return (
    <InfoPage title="發售行事曆" en="RELEASE CALENDAR" wide>
      <p className="info-lead">新品與預購的上市日期一覽。預購商品可以先下單，到貨後依付款順序出貨；缺貨的商品可以按「到貨通知」。</p>
      <div className="rel-nav"><Btn tone="ghost" size="sm" onClick={() => shift(-1)}>◀ 上個月</Btn><span>{r.data ? `${r.data.from.slice(0, 7)} ～ ${r.data.to.slice(0, 7)}` : '…'}</span><Btn tone="ghost" size="sm" onClick={() => shift(1)}>下個月 ▶</Btn></div>
      {r.error && <ErrorBox message={r.error} onRetry={r.reload} />}
      {!r.data ? <Loading /> : groups.length ? groups.map(([m, list]) => (
        <section key={m} className="rel-month">
          <h2>{Number(m.slice(5))} 月<small>{m.slice(0, 4)}</small></h2>
          <ol className="rel-list">
            {list.map((p) => (
              <li key={p.id} className={p.releaseAt! <= r.data!.today ? 'out' : ''}>
                <time dateTime={p.releaseAt!}><b>{Number(p.releaseAt!.slice(8, 10))}</b><small>{p.releaseAt! <= r.data!.today ? '已發售' : '預定'}</small></time>
                <ProductCard p={p} compact />
              </li>
            ))}
          </ol>
        </section>
      )) : <Empty title="這段期間沒有排定的新品">換個月份看看。</Empty>}
    </InfoPage>
  )
}

/* ------------------------------------------------------------ 購物指南 */
export function Guide() {
  return (
    <InfoPage title="購物指南" en="SHOPPING GUIDE">
      <nav className="info-toc" aria-label="本頁目錄"><a href="#order">下單流程</a><a href="#pay">付款方式</a><a href="#shipping">運送方式與運費</a><a href="#preorder">預購說明</a><a href="#return">退換貨</a></nav>
      <section id="order"><h2>下單流程</h2><ol className="steps-list"><li>逛主題館或「全部商品」，選好規格加入購物車（不用登入也能先放）。</li><li>結帳時登入或註冊，訪客購物車會自動合併到會員帳號。</li><li>選擇配送方式、填寫收件資料，可以輸入優惠碼。</li><li>確認訂單後付款，就能在「我的訂單」看到進度。</li></ol></section>
      <section id="pay"><h2>付款方式</h2><p>信用卡、超商代碼、ATM 轉帳。<strong>本站為作品集示範，付款為模擬流程，不會產生任何實際扣款。</strong>待付款訂單保留 30 分鐘，逾時自動取消並釋出庫存。</p></section>
      <section id="shipping"><h2>運送方式與運費</h2>
        <div className="info-table"><table><thead><tr><th>方式</th><th>運費</th><th>時間</th></tr></thead><tbody>
          <tr><td>宅配到府</td><td>NT$120</td><td>出貨後 1～2 個工作天</td></tr><tr><td>超商取貨</td><td>NT$60</td><td>出貨後 2～3 個工作天</td></tr><tr><td>門市自取</td><td>免運</td><td>通知後 7 天內取件</td></tr>
        </tbody></table></div>
        <p>單筆滿 NT$1,500 免運（門市自取除外）。一番賞抽到的賞品會先放進「賞品櫃」，可以累積到一定數量再一起申請出貨。</p>
      </section>
      <section id="preorder"><h2>預購說明</h2><p>預購商品標示預定發售月份，可能因廠商排程延後，延期時會以站內通知與 Email 告知，你可以選擇繼續等待或取消退款。預購與現貨同時下單時，會等預購到貨後一起出貨，急用的話請分開下單。</p></section>
      <section id="return"><h2>退換貨</h2><ul><li>收到商品 7 天內可申請退貨（鑑賞期），商品與包裝需保持完整。</li><li>盒損、缺件、不良請於收到 48 小時內拍照聯絡客服，我們會優先處理換貨。</li><li>一番賞、盲盒與已拆封的收藏品屬於機率型或拆封即貶值商品，除不良品外恕不接受退換。</li></ul><p>需要協助請到 <Link to="/contact">聯絡我們</Link>。</p></section>
    </InfoPage>
  )
}

/* ------------------------------------------------------------ 常見問題 */
const FAQ: [string, [string, ReactNode][]][] = [
  ['購物與付款', [
    ['不登入可以買嗎？', '可以先把商品放進購物車，結帳時再登入或註冊，購物車會自動合併。'],
    ['優惠碼要在哪裡輸入？', '在購物車或結帳頁的「優惠碼」欄位輸入。每筆訂單限用一組，部分優惠碼有消費門檻與期限。'],
    ['付款會真的扣款嗎？', '不會。這是作品集示範網站，付款流程全部為模擬。'],
  ]],
  ['一番賞', [
    ['一番賞怎麼抽？', <>選一箱、決定抽數後付款，就會立刻開獎。每一籤都從剩下的籤裡隨機抽出，配率表即時更新。詳細規則請看 <Link to="/kuji-rules">一番賞規則</Link>。</>],
    ['Last One 賞是什麼？', '抽到整箱最後一籤的人，會額外得到 Last One 賞。'],
    ['抽到的賞品什麼時候出貨？', '賞品會先放進「賞品櫃」，你可以累積後一次申請出貨，運費只算一次。'],
  ]],
  ['會員與集章', [
    ['集章冊是什麼？', '在首頁地圖找到彩蛋、第一次逛各館、第一次抽賞等都能拿到印章，集滿可以兌換專屬優惠碼。'],
    ['缺貨商品可以預約嗎？', '在商品頁按「到貨通知」，補貨時會在通知中心提醒你。'],
  ]],
]
export function Faq() {
  return (
    <InfoPage title="常見問題" en="FAQ">
      {FAQ.map(([g, items]) => (
        <section key={g} className="faq-group"><h2>{g}</h2>
          {items.map(([q, a]) => <details key={q} className="faq"><summary>{q}</summary><div>{a}</div></details>)}
        </section>
      ))}
      <p className="info-lead">沒有找到答案？<Link to="/contact">寫信給客服</Link>，一般在 1 個工作天內回覆。</p>
    </InfoPage>
  )
}

/* ------------------------------------------------------------ 一番賞規則 */
export function KujiRules() {
  return (
    <InfoPage title="一番賞規則" en="KUJI RULES">
      <ol className="steps-list">
        <li><b>每一箱的籤數固定。</b>配率表會列出每個賞別的總數與剩餘數，所有人看到的都是即時數字。</li>
        <li><b>每一籤都從剩餘的籤中隨機抽出。</b>某個賞的機率＝該賞剩餘數 ÷ 全部剩餘籤數，抽掉一籤後立刻重新計算。</li>
        <li><b>Last One 賞</b>：抽到整箱最後一籤的人額外獲得，不佔用一般籤數。</li>
        <li><b>單次最多抽 10 籤</b>，付款完成後立即開獎，結果會留在訂單與賞品櫃。</li>
        <li><b>補籤與結束</b>：店家補籤時，配率表與機率會同步更新，並在最新消息公告；結束販售的箱子會保留剩餘數，之後可能重新開抽。</li>
        <li><b>機率型商品</b>，開獎後除商品瑕疵外恕不退換。</li>
      </ol>
      <p className="info-note">本站為作品集示範網站，抽賞與付款皆為模擬，不涉及真實金錢。</p>
    </InfoPage>
  )
}

/* ------------------------------------------------------------ 關於我們 */
export function About() {
  return (
    <InfoPage title="關於 8 Bit 玩具" en="ABOUT">
      <p className="info-lead">8 Bit 玩具是一座可以「走進去逛」的玩具城：四棟主題館各自有自己的世界觀與畫風，從二戰新聞片色調的怪獸廢墟，到動畫格納庫、復古太空海報、糖果扭蛋街。</p>
      <div className="about-grid">
        {(['kaiju', 'mecha', 'space', 'gacha'] as const).map((h) => <Link key={h} to={`/hall/${h}`} className={`about-hall dot-${h}`}><b>{HALL_INFO[h].name}</b><small>{HALL_INFO[h].place}</small><span>{HALL_INFO[h].desc}</span></Link>)}
      </div>
      <section><h2>門市資訊（虛構）</h2><dl className="info-dl"><div><dt>地址</dt><dd>像素市玩具大道 8 號 1F</dd></div><div><dt>營業時間</dt><dd>週二至週日 12:00–21:00（週一公休）</dd></div><div><dt>客服</dt><dd>線上客服留言，1 個工作天內回覆</dd></div></dl></section>
      <p className="info-note">這是一個作品集示範網站。所有品牌、角色、商品與店家資訊皆為原創虛構，與任何真實公司或作品無關；商品示意照片與部分 3D 模型為第三方免費授權素材，見<Link to="/credits">素材來源</Link>。</p>
    </InfoPage>
  )
}

/* ------------------------------------------------------------ 素材來源 */
const ext = { target: '_blank', rel: 'noopener noreferrer' } as const
export function Credits() {
  return (
    <InfoPage title="素材來源" en="CREDITS" wide>
      <p className="info-lead">這個網站的角色、品牌、商品與程式都是原創虛構；下面這些第三方素材都是免費授權，依授權條款標示作者與出處。網站由 Tim 與 AI（Claude）協作完成。</p>
      <section>
        <h2>3D 模型</h2>
        <ul className="credit-list">
          {MODEL_CREDITS.map((m) => <li key={m.title}><a href={m.url} {...ext}>〈{m.title}〉</a> by {m.author}・<a href={m.licenseUrl} {...ext}>{m.license}</a><small>{m.use}</small></li>)}
        </ul>
      </section>
      <section>
        <h2>商品示意照片</h2>
        <p className="info-note">商品都是虛構的，照片只用來示意「這類商品大概的樣子」，不代表照片作者或任何品牌與本店有關。照片皆經去背，合成到本站各館的場景裡做成宣傳圖。</p>
        <div className="credit-table-wrap">
          <table className="credit-table">
            <thead><tr><th>商品</th><th>照片</th><th>作者</th><th>來源・授權</th></tr></thead>
            <tbody>
              {PHOTO_CREDITS.map((c) => (
                <tr key={c.file}>
                  <td>{c.product}</td>
                  <td><img src={`/photos/${c.file}-400.webp`} alt="" width={56} height={56} loading="lazy" decoding="async" /></td>
                  <td>{c.author}</td>
                  <td>{c.url ? <a href={c.url} {...ext}>{c.source}</a> : c.source}・{c.licenseUrl ? <a href={c.licenseUrl} {...ext}>{c.license}</a> : c.license}{c.note && <small>{c.note}</small>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </InfoPage>
  )
}

/* ------------------------------------------------------------ 聯絡我們 */
export function Contact() {
  const { me } = useSession()
  const [sp] = useSearchParams()
  const [f, setF] = useState({ name: me?.name ?? '', email: me?.email ?? '', topic: (sp.get('order') ? 'order' : '') as MessageTopic | '', orderNo: sp.get('order') ?? '', body: '', website: '' })
  const [err, setErr] = useState<Record<string, string>>({})
  const [busy, setBusy] = useState(false)
  const [done, setDone] = useState(false)
  const send = async (e: React.FormEvent) => {
    e.preventDefault()
    const v = contactSchema.safeParse(f)
    if (!v.success) { setErr(Object.fromEntries(v.error.issues.map((i) => [String(i.path[0]), i.message]))); return }
    setBusy(true); setErr({})
    try { await api.post('/contact', v.data); setDone(true) } catch (x) { setErr(x instanceof ApiError ? { ...x.fields, _: x.message } : { _: '送出失敗，請稍後再試' }) } finally { setBusy(false) }
  }
  return (
    <InfoPage title="聯絡我們" en="CONTACT">
      {done ? (
        <div className="contact-done" role="status"><b>已收到你的留言！</b><p>{me ? '客服回覆後，你會在「會員中心 › 客服留言」收到通知。' : '我們會用你留下的 Email 回覆。'}</p><Link className="btn btn-primary" to="/">回首頁</Link></div>
      ) : (
        <form className="contact-form" onSubmit={send} noValidate>
          <p className="info-lead">訂單、一番賞、商品問題都可以留言，一般在 1 個工作天內回覆。先看看 <Link to="/faq">常見問題</Link> 也許更快。</p>
          <div className="pf-row"><Field label="稱呼" required error={err.name}><input className="input" value={f.name} maxLength={20} autoComplete="name" onChange={(e) => setF({ ...f, name: e.target.value })} /></Field>
            <Field label="Email" required error={err.email}><input className="input" type="email" value={f.email} maxLength={120} autoComplete="email" onChange={(e) => setF({ ...f, email: e.target.value })} /></Field></div>
          <div className="pf-row"><Field label="問題類型" required error={err.topic}><select className="input" value={f.topic} onChange={(e) => setF({ ...f, topic: e.target.value as MessageTopic })}><option value="">請選擇</option>{Object.entries(MESSAGE_TOPICS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></Field>
            <Field label="訂單編號" hint="選填，例如 PT2612160001" error={err.orderNo}><input className="input mono" value={f.orderNo} maxLength={14} onChange={(e) => setF({ ...f, orderNo: e.target.value.toUpperCase() })} /></Field></div>
          <Field label="內容" required error={err.body} hint={`${f.body.length} / 1000`}><textarea className="input" rows={7} value={f.body} maxLength={1000} onChange={(e) => setF({ ...f, body: e.target.value })} /></Field>
          <div className="hp" aria-hidden="true"><label>網站<input tabIndex={-1} autoComplete="off" value={f.website} onChange={(e) => setF({ ...f, website: e.target.value })} /></label></div>
          {err._ && <p className="field-error" role="alert">{err._}</p>}
          <Btn tone="primary" type="submit" disabled={busy}>{busy ? '送出中…' : '送出留言'}</Btn>
        </form>
      )}
    </InfoPage>
  )
}

/* ------------------------------------------------------------ 隱私權政策、服務條款 */
const Legal = ({ title, en, items }: { title: string; en: string; items: [string, string][] }) => (
  <InfoPage title={title} en={en}>
    <p className="info-note">本站為作品集示範網站，以下條款為示範內容，最後更新：2026 年 12 月。</p>
    {items.map(([h, b], i) => <section key={h}><h2>{i + 1}. {h}</h2><p>{b}</p></section>)}
  </InfoPage>
)
export const Privacy = () => <Legal title="隱私權政策" en="PRIVACY" items={[
  ['蒐集的資料', '註冊與下單時提供的姓名、Email、電話與收件資料；瀏覽時產生的必要紀錄（例如登入狀態）。我們不蒐集信用卡號，示範付款不會輸入任何真實卡號。'],
  ['使用目的', '處理訂單與出貨、客服回覆、到貨與站內通知、防止濫用與資安維護。'],
  ['Cookie 與本機儲存', '登入使用 httpOnly Cookie；購物車、日夜模式等偏好儲存在你的瀏覽器，可隨時清除。本站不使用第三方廣告追蹤。'],
  ['資料保存與刪除', '示範資料依訪客分隔，可在會員中心一鍵重設。你可以來信要求查詢、更正或刪除個人資料。'],
  ['資料安全', '密碼以 bcrypt 雜湊儲存，所有寫入請求都有 CSRF 防護與速率限制。'],
]} />
export const Terms = () => <Legal title="服務條款" en="TERMS" items={[
  ['服務內容', '8 Bit 玩具提供玩具商品瀏覽、購買與一番賞抽籤服務。本站為作品集示範，所有交易皆為模擬，不會成立真實買賣契約。'],
  ['會員帳號', '請妥善保管帳號密碼。若發現帳號遭他人使用，請立即聯絡客服；違反條款的帳號可能被停權。'],
  ['商品與價格', '商品圖片與資訊以頁面為準，若有標示錯誤，本站保有取消訂單的權利並會通知你。'],
  ['一番賞', '一番賞為機率型商品，開獎結果以系統紀錄為準，詳見一番賞規則。'],
  ['智慧財產', '本站的角色、品牌與程式碼為原創，未經同意請勿轉載或商業使用。商品示意照片與部分 3D 模型為第三方免費授權素材，依各自授權使用，詳見「素材來源」頁。'],
]} />
