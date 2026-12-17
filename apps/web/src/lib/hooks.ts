// 清單共用：篩選條件寫在網址上（可分享、可上一頁），資料載入狀態
import { useCallback, useEffect, useRef, useState } from 'react'
import { useSearchParams } from 'react-router'

/** 網址查詢參數當作篩選狀態；改條件時自動回到第 1 頁 */
export function useQueryState<K extends string>(keys: readonly K[]) {
  const [sp, setSp] = useSearchParams()
  const q = Object.fromEntries(keys.map((k) => [k, sp.get(k) ?? ''])) as Record<K, string>
  const page = Math.max(1, Number(sp.get('page')) || 1)
  const set = useCallback((patch: Partial<Record<K | 'page', string | number>>) => {
    setSp((prev) => {
      const next = new URLSearchParams(prev)
      for (const [k, v] of Object.entries(patch)) { if (v === '' || v === undefined || v === null || (k === 'page' && Number(v) <= 1)) next.delete(k); else next.set(k, String(v)) }
      if (!('page' in patch)) next.delete('page')
      return next
    }, { replace: false })
  }, [setSp])
  const clear = useCallback(() => setSp(new URLSearchParams(), { replace: false }), [setSp])
  const active = keys.filter((k) => q[k] && k !== ('sort' as K)).length
  return { q, page, set, clear, active, key: sp.toString() }
}

/** 載入資料；deps 改變就重新抓，舊的回應會被丟棄 */
export function useFetch<T>(fn: () => Promise<T>, deps: unknown[]) {
  const [data, setData] = useState<T | null>(null)
  const [error, setError] = useState<string>('')
  const [status, setStatus] = useState(0)
  const [loading, setLoading] = useState(true)
  const seq = useRef(0)
  const load = useCallback(async () => {
    const id = ++seq.current
    setLoading(true); setError(''); setStatus(0)
    try { const d = await fn(); if (id === seq.current) setData(d) }
    catch (e) { if (id === seq.current) { setError(e instanceof Error ? e.message : '載入失敗'); setStatus((e as { status?: number })?.status ?? 0) } }
    finally { if (id === seq.current) setLoading(false) }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps)
  useEffect(() => { void load() }, [load])
  /** notFound：伺服器回 404（資料不存在或已下架），頁面應顯示「找不到」而不是「重新載入」 */
  return { data, error, loading, reload: load, setData, notFound: status === 404 }
}

export function useTitle(t: string) { useEffect(() => { document.title = t ? `${t}｜8 Bit 玩具` : '8 Bit 玩具｜8 BIT TOYS' }, [t]) }
