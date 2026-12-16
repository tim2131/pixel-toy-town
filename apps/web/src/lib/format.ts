// 日期、數字格式
const pad = (n: number) => String(n).padStart(2, '0')
export const money = (v: number) => 'NT$' + v.toLocaleString('zh-TW')
export const n = (v: number) => v.toLocaleString('zh-TW')
export const ymd = (s?: string | null) => {
  if (!s) return '—'
  const d = new Date(s.length === 10 ? `${s}T00:00:00` : s)
  return `${d.getFullYear()}/${pad(d.getMonth() + 1)}/${pad(d.getDate())}`
}
export const dt = (s?: string | null) => {
  if (!s) return '—'
  const d = new Date(s)
  return `${ymd(s)} ${pad(d.getHours())}:${pad(d.getMinutes())}`
}
export const md = (s: string) => { const d = new Date(s.length === 10 ? `${s}T00:00:00` : s); return `${d.getMonth() + 1}/${d.getDate()}` }
export const ago = (s: string) => {
  const m = Math.round((Date.now() - new Date(s).getTime()) / 60000)
  if (m < 1) return '剛剛'
  if (m < 60) return `${m} 分鐘前`
  const h = Math.round(m / 60)
  if (h < 24) return `${h} 小時前`
  const d = Math.round(h / 24)
  return d < 30 ? `${d} 天前` : ymd(s)
}
/** 特價倒數：剩幾天幾小時 */
export const countdown = (iso: string) => {
  const ms = new Date(iso).getTime() - Date.now()
  if (ms <= 0) return '已結束'
  const h = Math.floor(ms / 3600e3)
  return h >= 24 ? `剩 ${Math.floor(h / 24)} 天 ${h % 24} 小時` : h >= 1 ? `剩 ${h} 小時` : `剩 ${Math.max(1, Math.floor(ms / 60e3))} 分鐘`
}
