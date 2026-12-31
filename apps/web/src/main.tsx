import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource/dotgothic16/400.css'
import '@fontsource/press-start-2p/400.css'
import './fonts/fusion-pixel.css'
import './styles/palette.css'
import './styles/main.scss'
import App from './App'
import { setupTouch } from './lib/touch'

setupTouch()

createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>)

// 輕量 PWA：正式環境註冊 Service Worker（快取地圖與圖片，斷線顯示離線畫面）
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => { navigator.serviceWorker.register('/sw.js').catch(() => {}) })
}
