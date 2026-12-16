// 提示訊息：右上角像素風對話框，可附「前往」按鈕
import { createContext, useCallback, useContext, useState, type ReactNode } from 'react'
import { Link } from 'react-router'

interface Toast { id: number; text: string; tone?: 'ok' | 'err' | 'info'; to?: string; action?: string }
const C = createContext<(t: Omit<Toast, 'id'>) => void>(() => {})
let seq = 0

export function ToastProvider({ children }: { children: ReactNode }) {
  const [list, setList] = useState<Toast[]>([])
  const push = useCallback((t: Omit<Toast, 'id'>) => {
    const id = ++seq
    setList((l) => [...l.slice(-2), { ...t, id }])
    setTimeout(() => setList((l) => l.filter((x) => x.id !== id)), t.to ? 5000 : 3200)
  }, [])
  return (
    <C.Provider value={push}>
      {children}
      <div className="toasts" role="status" aria-live="polite">
        {list.map((t) => (
          <div key={t.id} className={`toast px-box ${t.tone ?? 'ok'}`}>
            <span>{t.text}</span>
            {t.to && <Link className="toast-go" to={t.to} onClick={() => setList((l) => l.filter((x) => x.id !== t.id))}>{t.action ?? '前往'} ▶</Link>}
          </div>
        ))}
      </div>
    </C.Provider>
  )
}
export const useToast = () => useContext(C)
