// 登入／註冊：一鍵用示範帳號登入（會員、店長），也可以自己註冊；登入後自動合併訪客購物車並回到原本的頁面
import { useState, type FormEvent } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router'
import { loginSchema, registerSchema } from '@ptt/shared'
import { api, ApiError } from '../lib/api'
import { useTitle } from '../lib/hooks'
import { useSession, type Account } from '../lib/session'
import { useToast } from '../lib/toast'
import { mergeGuestCart } from '../lib/cart'
import { sfx } from '../lib/sound'
import { picoUrl } from '../pixel/sprites'
import { Field } from '../components/ui'

/** 只允許站內路徑，避免被帶去別的網站 */
const safeNext = (s: string | null) => (s && /^\/(?!\/)[\w\-/?=&#.%]*$/.test(s) ? s : '')

export default function Auth({ mode }: { mode: 'login' | 'register' }) {
  useTitle(mode === 'login' ? '登入' : '註冊')
  const { accounts, password, refresh, setCart } = useSession()
  const toast = useToast()
  const nav = useNavigate()
  const [sp] = useSearchParams()
  const next = safeNext(sp.get('next'))
  const [f, setF] = useState({ email: '', password: '', name: '', confirm: '', agree: false, remember: true })
  const [err, setErr] = useState<Record<string, string>>({})
  const [msg, setMsg] = useState('')
  const [busy, setBusy] = useState<string>('')

  const done = async (role: string, name: string) => {
    await refresh()
    try { const n = await mergeGuestCart(); if (n !== null) { setCart(n); toast({ text: '已把登入前放進購物車的商品合併進來', tone: 'info' }) } } catch { /* 合併失敗不影響登入 */ }
    sfx('confirm')
    toast({ text: `歡迎回來，${name}！`, tone: 'ok' })
    nav(next || (role === 'admin' ? '/admin' : '/'), { replace: true })
  }

  const login = async (email: string, pw: string, tag = 'form') => {
    setBusy(tag); setMsg(''); setErr({})
    try {
      const r = await api.post<{ me: { role: string; name: string } }>('/auth/login', { email, password: pw, remember: f.remember })
      await done(r.me.role, r.me.name)
    } catch (e) { setMsg(e instanceof ApiError ? e.message : '登入失敗，請再試一次'); sfx('cancel') }
    finally { setBusy('') }
  }

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (mode === 'login') {
      const r = loginSchema.safeParse({ email: f.email, password: f.password })
      if (!r.success) { setErr(Object.fromEntries(r.error.issues.map((i) => [String(i.path[0]), i.message]))); return }
      await login(r.data.email, r.data.password)
      return
    }
    const r = registerSchema.safeParse(f)
    if (!r.success) { setErr(Object.fromEntries(r.error.issues.map((i) => [String(i.path[0]), i.message]))); return }
    setBusy('form'); setMsg(''); setErr({})
    try { const res = await api.post<{ me: { role: string; name: string } }>('/auth/register', r.data); await done(res.me.role, res.me.name) }
    catch (e2) { if (e2 instanceof ApiError) { setErr(e2.fields); setMsg(e2.message) } else setMsg('註冊失敗，請再試一次') }
    finally { setBusy('') }
  }

  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement>) => setF((p) => ({ ...p, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value }))

  return (
    <div className="page auth-page">
      <div className="auth-grid">
        <section className="auth-card px-box" aria-labelledby="auth-title">
          <h1 id="auth-title" className="px-title">{mode === 'login' ? '登入' : '建立帳號'}</h1>
          <p className="muted">{mode === 'login' ? '登入後才能結帳、抽一番賞與收集章。' : '註冊完成會自動登入，不需要收驗證信。'}</p>
          {next && <p className="auth-next">登入後會回到剛剛的頁面</p>}
          <form onSubmit={submit} noValidate>
            {mode === 'register' && <Field label="暱稱" error={err.name} required><input className="input" autoComplete="nickname" value={f.name} onChange={set('name')} maxLength={20} /></Field>}
            <Field label="電子信箱" error={err.email} required><input className="input" type="email" autoComplete="email" inputMode="email" value={f.email} onChange={set('email')} /></Field>
            <Field label="密碼" error={err.password} hint={mode === 'register' ? '至少 8 個字元，需包含英文字母與數字' : undefined} required>
              <input className="input" type="password" autoComplete={mode === 'login' ? 'current-password' : 'new-password'} value={f.password} onChange={set('password')} />
            </Field>
            {mode === 'register' && <Field label="再輸入一次密碼" error={err.confirm} required><input className="input" type="password" autoComplete="new-password" value={f.confirm} onChange={set('confirm')} /></Field>}
            {mode === 'login'
              ? <label className="check"><input type="checkbox" checked={f.remember} onChange={set('remember')} />記住我（30 天）</label>
              : <label className={`check${err.agree ? ' has-error' : ''}`}><input type="checkbox" checked={f.agree} onChange={set('agree')} /><span>我已閱讀並同意<Link to="/terms" target="_blank">服務條款</Link>與<Link to="/privacy" target="_blank">隱私權政策</Link></span></label>}
            {err.agree && <p className="field-error">{err.agree}</p>}
            {msg && <p className="auth-msg" role="alert">{msg}</p>}
            <button type="submit" className="btn btn-primary btn-lg btn-block" disabled={!!busy}>{busy === 'form' ? '處理中…' : mode === 'login' ? '登入' : '註冊並登入'}</button>
          </form>
          <p className="auth-switch">{mode === 'login' ? <>還沒有帳號？<Link to={`/register${next ? `?next=${encodeURIComponent(next)}` : ''}`}>免費註冊</Link></> : <>已經有帳號了？<Link to={`/login${next ? `?next=${encodeURIComponent(next)}` : ''}`}>直接登入</Link></>}</p>
        </section>

        <aside className="auth-demo gba-box" aria-labelledby="demo-title">
          <img src={picoUrl(6)} alt="" width={72} height={72} className="auth-pico" />
          <h2 id="demo-title">懶得註冊？用示範帳號</h2>
          <p>每位訪客都有一份獨立的示範資料，隨便玩都不會影響別人。</p>
          <div className="demo-list">
            {accounts.map((a: Account) => (
              <button key={a.role} type="button" className="demo-btn" disabled={!!busy} onClick={() => void login(a.email, password, a.role)}>
                <b>{busy === a.role ? '登入中…' : `以「${a.label}」登入`}</b>
                <span>{a.name}・{a.email}</span>
                <small>{a.hint}</small>
              </button>
            ))}
          </div>
          <p className="demo-pw">示範密碼：<code>{password}</code></p>
        </aside>
      </div>
    </div>
  )
}
