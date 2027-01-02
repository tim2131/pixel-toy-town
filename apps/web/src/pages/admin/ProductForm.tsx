// 上架／編輯商品：先選商品類型（選「一番賞」會切到抽獎箱流程）→ 依類型出現專屬欄位與預設購買選項
// 右側即時預覽商品卡；特價會看到原價刪除線效果；圖片可上傳照片或用像素圖產生器
import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import {
  BADGES, HALL_INFO, HALLS, productSchema, TYPE_FAMILIES,
  type Art, type Hall, type ProductCard as Card, type ProductDetail, type ProductOption, type TypeDef, type TypeFamily,
} from '@ptt/shared'
import { api, ApiError } from '../../lib/api'
import { useToast } from '../../lib/toast'
import { refreshTypes } from '../../lib/types'
import { money } from '../../lib/format'
import { ART_KINDS } from '../../pixel/art'
import { Btn, ErrorBox, Field, Loading, ProductCard } from '../../components/ui'
import { AHead, errMap, useConfirm } from './kit'

type Detail = ProductDetail & { options: ProductOption[]; rawSalePrice: number | null; rawSaleEndsAt: string | null; imageId: number | null }
interface Form {
  hall: Hall; type: string; name: string; series: string; summary: string; description: string
  price: number | ''; salePrice: number | ''; saleEndsAt: string; featured: boolean; status: 'active' | 'hidden'; badge: string
  stock: number | ''; age: string; size: string; material: string; releaseAt: string
  imageId: number | null; image: string | null; art: Art
  specs: Record<string, string | number | boolean>; options: { id?: number; label: string; priceDelta: number | ''; stock: number | '' }[]
  customSpecs: [string, string][]; stats: Record<string, string | number>
}
const KIND_FOR: Record<Hall, string> = { kaiju: 'kaiju', mecha: 'mech', space: 'rocket', gacha: 'capsule' }
const toTw = (iso: string | null) => (iso ? new Date(new Date(iso).getTime() + 8 * 3600e3).toISOString().slice(0, 16) : '')
const blank = (hall: Hall = 'kaiju', type = 'figure'): Form => ({
  hall, type, name: '', series: HALL_INFO[hall].series[0], summary: '', description: '', price: '', salePrice: '', saleEndsAt: '', featured: false, status: 'active', badge: '',
  stock: 10, age: '', size: '', material: '', releaseAt: '', imageId: null, image: null, art: { kind: KIND_FOR[hall], seed: Math.floor(Math.random() * 999), palette: ['#e76f51', '#2a9d8f', '#f4a261'] },
  specs: {}, options: [], customSpecs: [], stats: {},
})

export default function ProductForm() {
  const { id } = useParams()
  const isNew = !id
  const nav = useNavigate()
  const toast = useToast()
  const confirm = useConfirm()
  const [types, setTypes] = useState<TypeDef[] | null>(null)
  const [f, setF] = useState<Form | null>(isNew ? null : null)
  const [step, setStep] = useState<'type' | 'form'>(isNew ? 'type' : 'form')
  const [err, setErr] = useState<Record<string, string>>({})
  const [loadErr, setLoadErr] = useState('')
  const [busy, setBusy] = useState(false)
  const [uploading, setUploading] = useState(false)

  useEffect(() => { api.get<{ data: TypeDef[] }>('/admin/types').then((r) => setTypes(r.data)).catch((e) => setLoadErr(e.message)) }, [])
  useEffect(() => {
    if (isNew) return
    api.get<{ product: Detail }>(`/admin/products/${id}`).then(({ product: p }) => setF({
      hall: p.hall, type: p.type, name: p.name, series: p.series, summary: p.summary, description: p.description, price: p.price, salePrice: p.rawSalePrice ?? '', saleEndsAt: toTw(p.rawSaleEndsAt),
      featured: p.featured, status: p.status as 'active' | 'hidden', badge: p.badge, stock: p.stock, age: p.age, size: p.size, material: p.material, releaseAt: p.releaseAt ?? '',
      imageId: p.imageId, image: p.image, art: p.art, specs: p.specs, options: p.options.map((o) => ({ id: o.id, label: o.label, priceDelta: o.priceDelta, stock: o.stock })),
      customSpecs: p.customSpecs, stats: p.stats,
    })).catch((e) => setLoadErr(e.message))
  }, [id, isNew])

  const tdef = useMemo(() => types?.find((t) => t.code === f?.type), [types, f?.type])
  if (loadErr) return <ErrorBox message={loadErr} />
  if (!types) return <Loading />

  /* ---------- 第一步：選類型 */
  if (step === 'type' || !f) {
    const pick = (code: string) => { setF((p) => ({ ...(p ?? blank()), type: code, options: (types.find((t) => t.code === code)?.presets ?? []).map((x) => ({ ...x, stock: 5 })) })); setStep('form') }
    return (
      <>
        <AHead title="上架商品" sub="先選商品類型，表單會出現這個類型專屬的欄位與購買選項"><Link className="btn btn-ghost" to="/admin/products">← 商品列表</Link></AHead>
        <section className="a-card type-pick">
          <h2>一番賞（抽獎）</h2>
          <button type="button" className="type-card kuji" onClick={() => nav('/admin/kuji/new')}><b>建立一番賞</b><small>設定每抽價格、A～F 賞與 Last One，前台自動產生配率表</small></button>
          {(Object.keys(TYPE_FAMILIES) as TypeFamily[]).map((fam) => {
            const list = types.filter((t) => t.family === fam)
            if (!list.length) return null
            return (
              <div key={fam}>
                <h2>{TYPE_FAMILIES[fam]}</h2>
                <div className="type-grid">
                  {list.map((t) => (
                    <button key={t.code} type="button" className="type-card" onClick={() => pick(t.code)}>
                      <b>{t.name}</b>
                      <small>{t.fields.length ? t.fields.map((x) => x.label).join('、') : '無專屬欄位'}</small>
                      {t.presets.length > 0 && <em>預設選項：{t.presets.map((x) => x.label).join('／')}</em>}
                    </button>
                  ))}
                </div>
              </div>
            )
          })}
          <p className="muted">找不到合適的類型？到<Link to="/admin/types">商品類型</Link>新增一個（例如手機殼、水杯、鑰匙圈），可以自訂專屬欄位。</p>
        </section>
      </>
    )
  }

  const set = <K extends keyof Form>(k: K, v: Form[K]) => setF((p) => (p ? { ...p, [k]: v } : p))
  const setSpec = (k: string, v: string | number | boolean) => set('specs', { ...f.specs, [k]: v })
  const sumStock = f.options.reduce((s, o) => s + (Number(o.stock) || 0), 0)
  const priceNum = Number(f.price) || 0
  const saleNum = f.salePrice === '' ? null : Number(f.salePrice)

  const preview: Card = {
    id: 0, sku: 'PREVIEW', hall: f.hall, name: f.name || '商品名稱', series: f.series, price: priceNum, salePrice: saleNum && saleNum < priceNum ? saleNum : null,
    saleEndsAt: f.saleEndsAt ? new Date(f.saleEndsAt + ':00+08:00').toISOString() : null, featured: f.featured, stock: f.options.length ? sumStock : Number(f.stock) || 0, sold: 0,
    badge: f.badge as Card['badge'], summary: f.summary || '一句話介紹會顯示在這裡', art: f.art, image: f.image, type: f.type, releaseAt: f.releaseAt || null, rating: 0, reviews: 0, hasOptions: f.options.length > 0,
  }

  const upload = async (file: File | undefined) => {
    if (!file) return
    if (file.size > 1.5 * 1024 * 1024) { toast({ text: '圖片太大了，最大 1.5 MB', tone: 'err' }); return }
    setUploading(true)
    try { const r = await api.upload<{ id: number; url: string }>('/admin/images', file); setF((p) => (p ? { ...p, imageId: r.id, image: r.url } : p)) }
    catch (e) { toast({ text: e instanceof ApiError ? e.message : '上傳失敗', tone: 'err' }) }
    finally { setUploading(false) }
  }

  const save = async () => {
    const payload = {
      ...f, price: f.price, stock: f.options.length ? sumStock : f.stock,
      options: f.options.map((o) => ({ ...(o.id ? { id: o.id } : {}), label: o.label, priceDelta: Number(o.priceDelta) || 0, stock: Number(o.stock) || 0 })),
      customSpecs: f.customSpecs.filter(([k, v]) => k.trim() || v.trim()),
    }
    const v = productSchema.safeParse(payload)
    if (!v.success) { setErr(errMap(v.error.issues)); toast({ text: '有欄位需要修正，請看紅字', tone: 'err' }); document.querySelector('.has-error, .field-error')?.scrollIntoView({ block: 'center', behavior: 'smooth' }); return }
    setErr({}); setBusy(true)
    try {
      if (isNew) { const r = await api.post<{ id: number; sku: string }>('/admin/products', v.data); toast({ text: `已上架（編號 ${r.sku}）`, tone: 'ok' }); nav(`/admin/products/${r.id}`, { replace: true }) }
      else { const r = await api.put<{ notified: number }>(`/admin/products/${id}`, v.data); toast({ text: `已儲存${r.notified ? `，並通知 ${r.notified} 位登記到貨的會員` : ''}`, tone: 'ok' }) }
      refreshTypes()
    } catch (e) { if (e instanceof ApiError) { setErr(e.fields); toast({ text: e.message, tone: 'err' }) } }
    finally { setBusy(false) }
  }
  const remove = () => confirm.ask('刪除這個商品？', <p>「{f.name}」會永久刪除。已經有訂單的商品不能刪除，請改用下架。</p>, async () => {
    try { await api.del(`/admin/products/${id}`); toast({ text: '已刪除', tone: 'ok' }); nav('/admin/products') }
    catch (e) { toast({ text: e instanceof ApiError ? e.message : '刪除失敗', tone: 'err' }) }
  })

  const Sec = ({ title, sub, children }: { title: string; sub?: string; children: ReactNode }) => <section className="a-card pf-sec"><h2>{title}{sub && <small>{sub}</small>}</h2>{children}</section>

  return (
    <>
      <AHead title={isNew ? '上架商品' : `編輯：${f.name}`}>
        <Link className="btn btn-ghost" to="/admin/products">← 商品列表</Link>
        {!isNew && f.status === 'active' && <Link className="btn btn-plain" to={`/p/${id}`} target="_blank">看前台 ↗</Link>}
      </AHead>
      <div className="pf-grid">
        <div className="pf-main">
          <Sec title="商品類型" sub="決定下面會出現哪些專屬欄位">
            <div className="pf-row">
              <Field label="類型" error={err.type}>
                <select className="input" value={f.type} onChange={(e) => set('type', e.target.value)}>
                  {(Object.keys(TYPE_FAMILIES) as TypeFamily[]).map((fam) => <optgroup key={fam} label={TYPE_FAMILIES[fam]}>{types.filter((t) => t.family === fam).map((t) => <option key={t.code} value={t.code}>{t.name}</option>)}</optgroup>)}
                </select>
              </Field>
              <Field label="主題館" error={err.hall}>
                <select className="input" value={f.hall} onChange={(e) => { const h = e.target.value as Hall; setF({ ...f, hall: h, series: HALL_INFO[h].series[0] }) }}>{HALLS.map((h) => <option key={h} value={h}>{HALL_INFO[h].name}</option>)}</select>
              </Field>
            </div>
            {tdef?.note && <p className="pd-note">購買前提醒（會顯示在商品頁）：{tdef.note}</p>}
          </Sec>

          <Sec title="基本資料">
            <Field label="商品名稱" error={err.name} required><input className="input" value={f.name} maxLength={40} onChange={(e) => set('name', e.target.value)} /></Field>
            <div className="pf-row">
              <Field label="系列" error={err.series} hint="可以選既有的或輸入新的"><input className="input" list="series-list" value={f.series} maxLength={30} onChange={(e) => set('series', e.target.value)} /><datalist id="series-list">{HALL_INFO[f.hall].series.map((s) => <option key={s} value={s} />)}</datalist></Field>
              <Field label="發售日" error={err.releaseAt} hint="預購商品會出現在發售行事曆"><input className="input" type="date" value={f.releaseAt} onChange={(e) => set('releaseAt', e.target.value)} /></Field>
            </div>
            <Field label="一句話介紹" error={err.summary} hint={`${f.summary.length}/80，會顯示在商品卡`} required><input className="input" value={f.summary} maxLength={80} onChange={(e) => set('summary', e.target.value)} /></Field>
            <Field label="商品介紹" error={err.description} hint={`${f.description.length}/800，空一行會分段`} required><textarea className="input" rows={6} value={f.description} maxLength={800} onChange={(e) => set('description', e.target.value)} /></Field>
          </Sec>

          <Sec title="價格與特價" sub="特價會在前台顯示原價刪除線、新價格放大">
            <div className="pf-row three">
              <Field label="原價" error={err.price} required><input className="input" type="number" inputMode="numeric" min={10} value={f.price} onChange={(e) => set('price', e.target.value === '' ? '' : Number(e.target.value))} /></Field>
              <Field label="特價（選填）" error={err.salePrice} hint={saleNum && priceNum ? `約 ${Math.round((saleNum / priceNum) * 100) / 10} 折` : '留空代表不特價'}><input className="input" type="number" inputMode="numeric" value={f.salePrice} onChange={(e) => set('salePrice', e.target.value === '' ? '' : Number(e.target.value))} /></Field>
              <Field label="特價截止（台灣時間）" error={err.saleEndsAt} hint="留空代表不限期"><input className="input" type="datetime-local" value={f.saleEndsAt} disabled={f.salePrice === ''} onChange={(e) => set('saleEndsAt', e.target.value)} /></Field>
            </div>
          </Sec>

          {tdef && tdef.fields.length > 0 && (
            <Sec title={`${tdef.name}專屬欄位`} sub="會顯示在商品頁的規格表">
              <div className="pf-row">
                {tdef.fields.map((fd) => {
                  const v = f.specs[fd.key]
                  return (
                    <Field key={fd.key} label={`${fd.label}${fd.unit ? `（${fd.unit}）` : ''}`} hint={fd.hint} error={err[`specs.${fd.key}`]}>
                      {fd.kind === 'select' ? <select className="input" value={String(v ?? '')} onChange={(e) => setSpec(fd.key, e.target.value)}><option value="">（未填）</option>{fd.options?.map((o) => <option key={o}>{o}</option>)}</select>
                        : fd.kind === 'bool' ? <span className="pf-bool">{[['是', true], ['否', false]].map(([l, b]) => <label key={String(l)} className={v === b ? 'on' : ''}><input type="radio" checked={v === b} onChange={() => setSpec(fd.key, b as boolean)} />{l as string}</label>)}</span>
                          : <input className="input" type={fd.kind === 'number' ? 'number' : 'text'} value={v === undefined ? '' : String(v)} maxLength={40} onChange={(e) => setSpec(fd.key, fd.kind === 'number' ? (e.target.value === '' ? '' : Number(e.target.value)) : e.target.value)} />}
                    </Field>
                  )
                })}
              </div>
            </Sec>
          )}

          <Sec title="購買選項" sub="例如機型、顏色、白模／代工塗裝；每個選項有自己的加價和庫存">
            {f.options.length > 0 && (
              <div className="a-table-wrap">
                <table className="a-table opt-table">
                  <thead><tr><th>選項名稱</th><th className="num">加價（可負數）</th><th className="num">庫存</th><th className="num">售價</th><th /></tr></thead>
                  <tbody>
                    {f.options.map((o, i) => {
                      const upd = (patch: Partial<Form['options'][number]>) => set('options', f.options.map((x, k) => (k === i ? { ...x, ...patch } : x)))
                      return (
                        <tr key={o.id ?? `n${i}`}>
                          <td><input className="input" value={o.label} maxLength={30} onChange={(e) => upd({ label: e.target.value })} aria-label="選項名稱" /></td>
                          <td className="num" data-label="加價（可負數）"><input className="input" type="number" value={o.priceDelta} onChange={(e) => upd({ priceDelta: e.target.value === '' ? '' : Number(e.target.value) })} aria-label="加價" /></td>
                          <td className="num" data-label="庫存"><input className="input" type="number" min={0} value={o.stock} onChange={(e) => upd({ stock: e.target.value === '' ? '' : Number(e.target.value) })} aria-label="庫存" /></td>
                          <td className="num" data-label="售價">{money((saleNum ?? priceNum) + (Number(o.priceDelta) || 0))}</td>
                          <td><button type="button" className="cl-del" onClick={() => set('options', f.options.filter((_, k) => k !== i))} aria-label={`刪除選項 ${o.label}`}>✕</button></td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            )}
            {err.options && <p className="field-error">{err.options}</p>}
            <div className="pf-btns">
              <Btn tone="ghost" size="sm" onClick={() => set('options', [...f.options, { label: '', priceDelta: 0, stock: 5 }])}>＋ 新增選項</Btn>
              {tdef && tdef.presets.length > 0 && <Btn tone="ghost" size="sm" onClick={() => set('options', tdef.presets.map((x) => ({ ...x, stock: 5 })))}>套用「{tdef.name}」預設選項</Btn>}
            </div>
            {f.options.length ? <p className="muted">總庫存＝各選項庫存加總：<b>{sumStock}</b></p> : (
              <Field label="庫存" error={err.stock} hint="沒有選項時直接填總庫存；預購商品可填 0"><input className="input narrow" type="number" min={0} value={f.stock} onChange={(e) => set('stock', e.target.value === '' ? '' : Number(e.target.value))} /></Field>
            )}
          </Sec>

          <Sec title="自訂規格" sub="只有這件商品才有的資訊，例如「附贈收納袋」，最多 8 行">
            {f.customSpecs.map(([k, v], i) => (
              <div key={i} className="pf-custom">
                <input className="input" placeholder="名稱，例如：特典" value={k} maxLength={12} onChange={(e) => set('customSpecs', f.customSpecs.map((x, j) => (j === i ? [e.target.value, x[1]] : x)) as [string, string][])} aria-label="規格名稱" />
                <input className="input" placeholder="內容，例如：附贈收納袋" value={v} maxLength={60} onChange={(e) => set('customSpecs', f.customSpecs.map((x, j) => (j === i ? [x[0], e.target.value] : x)) as [string, string][])} aria-label="規格內容" />
                <button type="button" className="cl-del" onClick={() => set('customSpecs', f.customSpecs.filter((_, j) => j !== i))} aria-label="刪除這行">✕</button>
              </div>
            ))}
            {err.customSpecs && <p className="field-error">{err.customSpecs}</p>}
            {f.customSpecs.length < 8 && <Btn tone="ghost" size="sm" onClick={() => set('customSpecs', [...f.customSpecs, ['', '']])}>＋ 新增一行</Btn>}
            <div className="pf-row three mt">
              <Field label="尺寸"><input className="input" value={f.size} maxLength={30} onChange={(e) => set('size', e.target.value)} /></Field>
              <Field label="材質"><input className="input" value={f.material} maxLength={30} onChange={(e) => set('material', e.target.value)} /></Field>
              <Field label="建議年齡"><input className="input" value={f.age} maxLength={10} placeholder="例如 15+" onChange={(e) => set('age', e.target.value)} /></Field>
            </div>
          </Sec>

          <Sec title="商品圖片" sub="上傳照片，或用像素圖產生器做一張">
            <div className="pf-img">
              <div className="pf-img-up">
                {f.image ? <img src={f.image} alt="已上傳的商品照片" /> : <span className="muted">尚未上傳照片，前台會使用右邊的像素圖</span>}
                <label className="btn btn-ghost btn-sm">{uploading ? '上傳中…' : '上傳照片（JPG／PNG／WebP，1.5 MB 內）'}<input type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={(e) => void upload(e.target.files?.[0])} /></label>
                {f.image && <Btn tone="plain" size="sm" onClick={() => setF({ ...f, image: null, imageId: null })}>移除照片</Btn>}
              </div>
              <div className="pf-art">
                <Field label="造型"><select className="input" value={f.art.kind} onChange={(e) => set('art', { ...f.art, kind: e.target.value })}>{ART_KINDS.map((k) => <option key={k}>{k}</option>)}</select></Field>
                <div className="pf-colors">{[0, 1, 2].map((i) => <input key={i} type="color" value={f.art.palette?.[i] ?? '#888888'} onChange={(e) => { const p = [...(f.art.palette ?? ['#e76f51', '#2a9d8f', '#f4a261'])]; p[i] = e.target.value; set('art', { ...f.art, palette: p }) }} aria-label={`主色 ${i + 1}`} />)}</div>
                <Btn tone="ghost" size="sm" onClick={() => set('art', { ...f.art, seed: Math.floor(Math.random() * 99999) })}>換個細節 🎲</Btn>
              </div>
            </div>
          </Sec>

          <Sec title={`${HALL_INFO[f.hall].name}數值`} sub="商品頁的「玩具數值」">
            <div className="pf-row three">
              {HALL_INFO[f.hall].stats.map((s) => (
                <Field key={s.k} label={`${s.label}${s.max ? `（1～${s.max}）` : s.unit ? `（${s.unit}）` : ''}`}>
                  <input className="input" type={s.max || s.unit ? 'number' : 'text'} min={s.max ? 1 : 0} max={s.max} value={f.stats[s.k] ?? ''} onChange={(e) => set('stats', { ...f.stats, [s.k]: s.max || s.unit ? Number(e.target.value) : e.target.value })} />
                </Field>
              ))}
            </div>
          </Sec>
        </div>

        <aside className="pf-side">
          <div className="a-card">
            <h2>前台預覽</h2>
            <div className={`pf-preview theme-${f.hall}`} inert><ProductCard p={preview} /></div>
          </div>
          <div className="a-card pf-publish">
            <h2>發布設定</h2>
            <label className="a-switch big"><input type="checkbox" checked={f.status === 'active'} onChange={(e) => set('status', e.target.checked ? 'active' : 'hidden')} /><span>{f.status === 'active' ? '上架中（前台看得到）' : '未上架（前台看不到）'}</span></label>
            <label className="a-switch big"><input type="checkbox" checked={f.featured} onChange={(e) => set('featured', e.target.checked)} /><span>設為主打（首頁與館內優先顯示）</span></label>
            <Field label="標籤"><select className="input" value={f.badge} onChange={(e) => set('badge', e.target.value)}><option value="">無</option>{Object.entries(BADGES).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></Field>
            <Btn tone="primary" size="lg" block onClick={save} disabled={busy}>{busy ? '儲存中…' : isNew ? '上架' : '儲存變更'}</Btn>
            {!isNew && <Btn tone="plain" block onClick={remove}>刪除商品</Btn>}
          </div>
        </aside>
      </div>
      {confirm.node}
    </>
  )
}
