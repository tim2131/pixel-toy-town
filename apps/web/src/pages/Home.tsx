// 首頁：只有滿版、可以玩的像素街道；不想走路的人按「直接進館」到 /halls
import { useEffect } from 'react'
import { Town } from '../map/Town'

export default function Home() {
  useEffect(() => { document.title = '8 Bit 玩具｜走進像素小鎮逛玩具' }, [])
  // 滿版地圖沒有頁尾也沒有捲軸（樣式看 body.home-game）
  useEffect(() => { document.body.classList.add('home-game'); return () => document.body.classList.remove('home-game') }, [])
  return (
    <div className="home">
      <h1 className="sr-only">8 Bit 玩具：操控人偶走進主題館逛玩具</h1>
      <Town />
    </div>
  )
}
