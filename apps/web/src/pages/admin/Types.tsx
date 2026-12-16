// 後台商品類型：玩具／生活用品／其他三大類；每個類型可以自訂專屬欄位（文字、數字、單選、是否）與常用購買選項
import { useState } from 'react'
import { TYPE_FAMILIES, typeSchema, type SpecField, type TypeDef, type TypeFamily } from '@ptt/shared'
import { api, ApiError } from '../../lib/api'
import { useFetch } from '../../lib/hooks'
import { useToast } from '../../lib/toast'
import { refreshTypes } from '../../lib/types'
import { Btn, ErrorBox, Field, Loading, Modal } from '../../components/ui'
import { AHead, errMap, useConfirm } from './kit'

const KINDS: Record<SpecField['kind'], string> = { text: '文字', number: '數字', select: '單選', bool: '是／否' }
const blank = (): TypeDef => ({ code: '', name: '', family: 'life', fields: [], presets: [], note: '' })

export default function Types() {
  const r = useFetch(() => api.get<{ data: TypeDef[] }>('/admin/types').then((x) => x.data), [])
  const [edit, setEdit] = useState<{ t: TypeDef; isNew: boolean } | null>(null)
  const toast = useToast()
  const cf = useConfirm()
  const del = (t: TypeDef) => cf.ask(`刪除「${t.name}」`, <p>刪除後就不能再選這個類型。{t.count ? '' : '目前沒有商品使用它。'}</p>, async () => {
    try { await api.del(`/admin/types/${t.code}`); toast({ text: '已刪除', tone: 'ok' }); refreshTypes(); r.reload() }
    catch (e) { toast({ text: e instanceof ApiError ? e.message : '刪除失敗', tone: 'err' }) }
  }, '刪除')
  const fam = (Object.keys(TYPE_FAMILIES) as TypeFamily[])
  return (
    <>
      <AHead title="商品類型" sub="手機殼、水杯這類非玩具商品也能自己開類型；真的分不出來就用「其他」，再用每件商品的「自訂規格」補充">
        <Btn tone="primary" onClick={() => setEdit({ t: blank(), isNew: true })}>＋ 新增類型</Btn>
      </AHead>
      {r.error && <ErrorBox message={r.error} onRetry={r.reload} />}
      {!r.data ? <Loading /> : fam.map((f) => (
        <section key={f} className="a-sec">
          <h2>{TYPE_FAMILIES[f]}</h2>
          <div className="a-types">
            {r.data!.filter((t) => t.family === f).map((t) => (
              <article key={t.code} className="a-type">
                <header><b>{t.name}</b><code>{t.code}</code><small>{t.count ?? 0} 件商品</small></header>
                <p className="muted">{t.note || '—'}</p>
                <ul className="a-type-fields">{t.fields.length ? t.fields.map((x) => <li key={x.key}>{x.label}<small>{KINDS[x.kind]}{x.unit ? `・${x.unit}` : ''}</small></li>) : <li className="muted">沒有專屬欄位</li>}</ul>
                {t.presets.length > 0 && <p className="a-type-presets">常用選項：{t.presets.map((p) => p.label).join('、')}</p>}
                <footer>
                  <Btn tone="ghost" size="sm" onClick={() => setEdit({ t: structuredClone(t), isNew: false })}>編輯</Btn>
                  {t.code !== 'other' && <Btn tone="plain" size="sm" onClick={() => del(t)} disabled={!!t.count} title={t.count ? '還有商品使用這個類型' : undefined}>刪除</Btn>}
                </footer>
              </article>
            ))}
          </div>
        </section>
      ))}
      {edit && <TypeForm init={edit.t} isNew={edit.isNew} onClose={() => setEdit(null)} onSaved={() => { setEdit(null); refreshTypes(); r.reload() }} />}
      {cf.node}
    </>
  )
}

function TypeForm({ init, isNew, onClose, onSaved }: { init: TypeDef; isNew: boolean; onClose: () => void; onSaved: () => void }) {
  const [t, setT] = useState(init)
  const [err, setErr] = useState<Record<string, string>>({})
  const [busy, setBusy] = useState(false)
  const toast = useToast()
  const setField = (i: number, patch: Partial<SpecField>) => setT((x) => ({ ...x, fields: x.fields.map((f, k) => (k === i ? { ...f, ...patch } : f)) }))
  const move = (i: number, d: -1 | 1) => setT((x) => { const a = [...x.fields]; const j = i + d; if (j < 0 || j >= a.length) return x; [a[i], a[j]] = [a[j], a[i]]; return { ...x, fields: a } })
  const save = async () => {
    const body = { ...t, fields: t.fields.map((f) => ({ ...f, options: f.kind === 'select' ? f.options?.filter(Boolean) : undefined, hint: f.hint || undefined, unit: f.unit || undefined })) }
    const v = typeSchema.safeParse(body)
    if (!v.success) { setErr(errMap(v.error.issues)); return }
    setBusy(true)
    try {
      if (isNew) await api.post('/admin/types', v.data); else await api.put(`/admin/types/${t.code}`, v.data)
      toast({ text: isNew ? `已新增「${t.name}」` : '已儲存', tone: 'ok' }); onSaved()
    } catch (e) { if (e instanceof ApiError) { setErr(e.fields ?? {}); toast({ text: e.message, tone: 'err' }) } } finally { setBusy(false) }
  }
  return (
    <Modal open onClose={onClose} title={isNew ? '新增商品類型' : `編輯「${init.name}」`} wide>
      <div className="a-form">
        <div className="pf-row three">
          <Field label="名稱" required error={err.name}><input className="input" value={t.name} maxLength={12} onChange={(e) => setT({ ...t, name: e.target.value })} placeholder="例如：鑰匙圈" /></Field>
          <Field label="代號" required error={err.code} hint={isNew ? '英文小寫，建立後不能改' : '建立後不能修改'}><input className="input mono" value={t.code} disabled={!isNew} maxLength={16} onChange={(e) => setT({ ...t, code: e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, '') })} placeholder="keychain" /></Field>
          <Field label="大類"><select className="input" value={t.family} onChange={(e) => setT({ ...t, family: e.target.value as TypeFamily })}>{Object.entries(TYPE_FAMILIES).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></Field>
        </div>
        <Field label="說明" hint="給上架的同事看：什麼商品該選這個類型"><input className="input" value={t.note} maxLength={200} onChange={(e) => setT({ ...t, note: e.target.value })} /></Field>

        <h3 className="a-form-h">專屬欄位 <small>上架時會多出這些欄位，商品頁的規格表也會顯示（最多 10 個）</small></h3>
        {err.fields && <p className="field-error" role="alert">{err.fields}</p>}
        <div className="a-fields">
          {t.fields.map((f, i) => (
            <div key={i} className="a-field-row">
              <input className="input" value={f.label} maxLength={12} placeholder="欄位名稱" aria-label="欄位名稱" onChange={(e) => setField(i, { label: e.target.value })} />
              <input className="input mono" value={f.key} maxLength={16} placeholder="代號" aria-label="欄位代號" onChange={(e) => setField(i, { key: e.target.value.replace(/[^a-zA-Z0-9]/g, '') })} />
              <select className="input" value={f.kind} aria-label="欄位類型" onChange={(e) => setField(i, { kind: e.target.value as SpecField['kind'], options: e.target.value === 'select' ? (f.options?.length ? f.options : ['', '']) : undefined })}>{Object.entries(KINDS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>
              {f.kind === 'number' ? <input className="input" value={f.unit ?? ''} maxLength={6} placeholder="單位" aria-label="單位" onChange={(e) => setField(i, { unit: e.target.value })} />
                : f.kind === 'select' ? <input className="input" value={(f.options ?? []).join('、')} placeholder="選項用頓號隔開" aria-label="選項" onChange={(e) => setField(i, { options: e.target.value.split(/[、,，]/).map((s) => s.trim()) })} />
                : <input className="input" value={f.hint ?? ''} maxLength={30} placeholder="提示（選填）" aria-label="提示" onChange={(e) => setField(i, { hint: e.target.value })} />}
              <span className="a-field-ops">
                <button type="button" onClick={() => move(i, -1)} aria-label="上移" disabled={!i}>↑</button>
                <button type="button" onClick={() => move(i, 1)} aria-label="下移" disabled={i === t.fields.length - 1}>↓</button>
                <button type="button" onClick={() => setT({ ...t, fields: t.fields.filter((_, k) => k !== i) })} aria-label="刪除欄位">✕</button>
              </span>
              {(err[`fields.${i}.key`] || err[`fields.${i}.label`] || err[`fields.${i}.options`]) && <p className="field-error">{err[`fields.${i}.label`] || err[`fields.${i}.key`] || err[`fields.${i}.options`]}</p>}
            </div>
          ))}
          {t.fields.length < 10 && <Btn tone="ghost" size="sm" onClick={() => setT({ ...t, fields: [...t.fields, { key: `f${t.fields.length + 1}`, label: '', kind: 'text' }] })}>＋ 加一個欄位</Btn>}
        </div>

        <h3 className="a-form-h">常用購買選項 <small>上架時可以一鍵帶入，例如手機殼的機型、水杯的顏色</small></h3>
        <div className="a-fields">
          {t.presets.map((p, i) => (
            <div key={i} className="a-field-row two">
              <input className="input" value={p.label} maxLength={30} placeholder="選項名稱" aria-label="選項名稱" onChange={(e) => setT({ ...t, presets: t.presets.map((x, k) => (k === i ? { ...x, label: e.target.value } : x)) })} />
              <input className="input" type="number" value={p.priceDelta} aria-label="加價" onChange={(e) => setT({ ...t, presets: t.presets.map((x, k) => (k === i ? { ...x, priceDelta: Math.trunc(Number(e.target.value) || 0) } : x)) })} />
              <span className="a-field-ops"><button type="button" onClick={() => setT({ ...t, presets: t.presets.filter((_, k) => k !== i) })} aria-label="刪除選項">✕</button></span>
            </div>
          ))}
          {t.presets.length < 12 && <Btn tone="ghost" size="sm" onClick={() => setT({ ...t, presets: [...t.presets, { label: '', priceDelta: 0 }] })}>＋ 加一個選項</Btn>}
        </div>
        <div className="kd-confirm-act"><Btn tone="ghost" onClick={onClose}>取消</Btn><Btn tone="primary" onClick={save} disabled={busy}>{busy ? '儲存中…' : '儲存'}</Btn></div>
      </div>
    </Modal>
  )
}
