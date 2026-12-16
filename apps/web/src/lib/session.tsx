// 登入狀態：沙盒、目前使用者、購物車件數、示範帳號
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import type { Me, Role } from '@ptt/shared'
import { api, setCsrf } from './api'

export interface Account { role: Role; email: string; label: string; name: string; hint: string }
export type Mode = 'demo' | 'owner'
interface SessionRes { csrf: string; me: Me | null; cart: number; password: string; accounts: Account[]; visits: number; mode?: Mode; ownerLogin?: boolean; ownerEmail?: string }
interface Ctx {
  ready: boolean; me: Me | null; accounts: Account[]; password: string; visits: number; mode: Mode; ownerLogin: boolean; ownerEmail: string
  cart: number; setCart: (n: number) => void
  setMe: (m: Me | null) => void; refresh: () => Promise<void>; logout: () => Promise<void>
}
const C = createContext<Ctx | null>(null)
let first: Promise<SessionRes> | null = null

export function SessionProvider({ children, splash }: { children: ReactNode; splash: ReactNode }) {
  const [s, setS] = useState<SessionRes | null>(null)
  const refresh = useCallback(async (again = true) => {
    try {
      const r = await (!again && first ? first : (first = api.get<SessionRes>('/session')))
      setCsrf(r.csrf); setS(r)
    } catch { setS({ csrf: '', me: null, cart: 0, password: 'Demo1234!', accounts: [], visits: 0 }) }
  }, [])
  useEffect(() => { void refresh(false) }, [refresh])
  const setMe = useCallback((me: Me | null) => setS((p) => (p ? { ...p, me } : p)), [])
  const setCart = useCallback((cart: number) => setS((p) => (p ? { ...p, cart } : p)), [])
  const mode: Mode = s?.mode ?? 'demo'
  const logout = useCallback(async () => { try { await api.post('/auth/logout') } finally { setS((p) => (p ? { ...p, me: null, cart: 0 } : p)); if (mode === 'owner') await refresh() } }, [mode, refresh])
  const v = useMemo<Ctx>(() => ({
    ready: !!s, me: s?.me ?? null, accounts: s?.accounts ?? [], password: s?.password ?? '', visits: s?.visits ?? 0,
    mode, ownerLogin: !!s?.ownerLogin, ownerEmail: s?.ownerEmail ?? '', cart: s?.cart ?? 0, setCart, setMe, refresh, logout,
  }), [s, mode, setCart, setMe, refresh, logout])
  return <C.Provider value={v}>{s ? children : splash}</C.Provider>
}
export const useSession = () => { const c = useContext(C); if (!c) throw new Error('SessionProvider missing'); return c }
