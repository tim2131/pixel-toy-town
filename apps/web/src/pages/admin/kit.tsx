// 後台共用：頁首、篩選列、表格、狀態標籤、空狀態、確認框
import { useState, type ReactNode } from 'react'
import { ORDER_STATUS, type OrderStatus } from '@ptt/shared'
import { Btn, Modal } from '../../components/ui'
import { useTitle } from '../../lib/hooks'

export function AHead({ title, sub, children }: { title: string; sub?: string; children?: ReactNode }) {
  useTitle(`後台・${title}`)
  return (
    <header className="a-head">
      <div><h1>{title}</h1>{sub && <p>{sub}</p>}</div>
      {children && <div className="a-head-act">{children}</div>}
    </header>
  )
}

export function Tabs<T extends string>({ value, onChange, items }: { value: T; onChange: (v: T) => void; items: [T, string, number?][] }) {
  return (
    <div className="a-tabs" role="tablist">
      {items.map(([v, l, n]) => <button key={v} type="button" role="tab" aria-selected={value === v} className={value === v ? 'on' : ''} onClick={() => onChange(v)}>{l}{n !== undefined && <small>{n}</small>}</button>)}
    </div>
  )
}

export function StatusTag({ s, kuji }: { s: OrderStatus; kuji?: boolean }) {
  return <span className={`os os-${s}`}>{kuji ? '已開獎' : ORDER_STATUS[s]?.label ?? s}</span>
}

/** 危險操作的確認框 */
export function useConfirm() {
  const [st, setSt] = useState<{ title: string; body: ReactNode; ok: string; tone: 'danger' | 'primary' | 'gold'; run: () => Promise<void> | void } | null>(null)
  const [busy, setBusy] = useState(false)
  const ask = (title: string, body: ReactNode, run: () => Promise<void> | void, ok = '確定', tone: 'danger' | 'primary' | 'gold' = 'danger') => setSt({ title, body, ok, tone, run })
  const node = (
    <Modal open={!!st} onClose={() => !busy && setSt(null)} title={st?.title ?? ''}>
      <div className="a-confirm">{st?.body}</div>
      <div className="kd-confirm-act">
        <Btn tone="ghost" onClick={() => setSt(null)} disabled={busy}>取消</Btn>
        <Btn tone={st?.tone ?? 'danger'} disabled={busy} onClick={async () => { setBusy(true); try { await st?.run() } finally { setBusy(false); setSt(null) } }}>{busy ? '處理中…' : st?.ok}</Btn>
      </div>
    </Modal>
  )
  return { ask, node }
}

export const errMap = (issues: { path: PropertyKey[]; message: string }[]) => Object.fromEntries(issues.map((i) => [i.path.map(String).join('.'), i.message]))
