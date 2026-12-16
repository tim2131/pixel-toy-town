// 加入購物車：登入後存在伺服器；未登入先存在瀏覽器，登入後自動合併。附「像素方塊飛進購物袋」動畫
import { useCallback } from 'react'
import { MAX_QTY } from '@ptt/shared'
import { api, ApiError } from './api'
import { useSession } from './session'
import { useToast } from './toast'
import { sfx } from './sound'
import { reducedMotion } from './prefs'

const KEY = 'ptt:guest-cart'
/** key 為「商品 id:選項 id」（沒有選項時選項 id 為 0） */
type Guest = Record<string, number>
export const guestKey = (productId: number, optionId = 0) => `${productId}:${optionId}`
export const guestCart = {
  read(): Guest { try { return JSON.parse(localStorage.getItem(KEY) || '{}') as Guest } catch { return {} } },
  write(g: Guest) { try { localStorage.setItem(KEY, JSON.stringify(g)) } catch { /* 忽略 */ } },
  count() { return Object.values(this.read()).reduce((s, n) => s + n, 0) },
  clear() { try { localStorage.removeItem(KEY) } catch { /* 忽略 */ } },
}

/** 登入後把瀏覽器裡的購物車合併到帳號 */
export async function mergeGuestCart(): Promise<number | null> {
  const g = guestCart.read()
  const items = Object.entries(g).map(([k, qty]) => { const [pid, oid] = k.split(':'); return { productId: Number(pid), optionId: Number(oid) || 0, qty } }).filter((x) => x.productId > 0 && x.qty > 0)
  if (!items.length) return null
  const r = await api.post<{ count: number }>('/cart/merge', { items })
  guestCart.clear()
  return r.count
}

/** 從按鈕位置飛一個像素方塊到 HUD 購物袋 */
export function flyToCart(from: Element | null, img?: string) {
  const target = document.querySelector('[data-cart-target]:not([hidden])') as HTMLElement | null
  const bag = [...document.querySelectorAll<HTMLElement>('[data-cart-target]')].find((el) => el.offsetParent !== null) ?? target
  if (!from || !bag || reducedMotion()) { bag?.classList.add('bump'); setTimeout(() => bag?.classList.remove('bump'), 400); return }
  const a = from.getBoundingClientRect(), b = bag.getBoundingClientRect()
  const el = document.createElement('div')
  el.className = 'fly-cube'
  if (img) el.style.backgroundImage = `url(${img})`
  el.style.left = `${a.left + a.width / 2 - 16}px`; el.style.top = `${a.top + a.height / 2 - 16}px`
  document.body.appendChild(el)
  const dx = b.left + b.width / 2 - (a.left + a.width / 2), dy = b.top + b.height / 2 - (a.top + a.height / 2)
  el.animate([
    { transform: 'translate(0,0) scale(1)' },
    { transform: `translate(${dx * 0.5}px, ${dy * 0.5 - 80}px) scale(0.8)`, offset: 0.5 },
    { transform: `translate(${dx}px, ${dy}px) scale(0.3)` },
  ], { duration: 650, easing: 'steps(12, end)' }).onfinish = () => {
    el.remove(); bag.classList.add('bump'); setTimeout(() => bag.classList.remove('bump'), 400)
  }
}

export function useAddToCart() {
  const { me, setCart } = useSession()
  const toast = useToast()
  return useCallback(async (p: { id: number; name: string }, qty: number, from?: Element | null, img?: string, option?: { id: number; label: string } | null) => {
    try {
      const optionId = option?.id ?? 0
      if (me) {
        const r = await api.put<{ count: number }>('/cart', { productId: p.id, optionId, qty, add: true })
        setCart(r.count)
      } else {
        const g = guestCart.read()
        const k = guestKey(p.id, optionId)
        const next = Math.min(MAX_QTY, (g[k] ?? 0) + qty)
        if (next === g[k]) throw new ApiError(400, `每樣商品最多買 ${MAX_QTY} 件`)
        g[k] = next; guestCart.write(g); setCart(guestCart.count())
      }
      sfx('coin'); flyToCart(from ?? null, img)
      toast({ text: `已加入購物車：${p.name}${option ? `（${option.label}）` : ''}${qty > 1 ? ` ×${qty}` : ''}`, to: '/cart', action: '去結帳' })
      return true
    } catch (e) {
      toast({ text: e instanceof Error ? e.message : '加入購物車失敗', tone: 'err' })
      return false
    }
  }, [me, setCart, toast])
}
