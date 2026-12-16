// 商品類型清單：整個網站共用一份（第一次用到時抓，之後快取；後台改了類型會呼叫 refreshTypes）
import { useEffect, useState } from 'react'
import { DEFAULT_TYPES, type TypeDef } from '@ptt/shared'
import { api } from './api'

let cache: TypeDef[] | null = null
let inflight: Promise<TypeDef[]> | null = null
const subs = new Set<(t: TypeDef[]) => void>()

function load() {
  inflight ??= api.get<{ data: TypeDef[] }>('/types').then((r) => { cache = r.data; subs.forEach((f) => f(r.data)); return r.data }).finally(() => { inflight = null })
  return inflight
}
export function refreshTypes() { cache = null; void load() }

/** 還沒載入前先用預設類型，名稱不會閃一下空白 */
export function useTypes(): TypeDef[] {
  const [t, setT] = useState<TypeDef[]>(cache ?? DEFAULT_TYPES)
  useEffect(() => {
    subs.add(setT)
    if (!cache) load().catch(() => {})
    return () => { subs.delete(setT) }
  }, [])
  return t
}
