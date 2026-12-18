// 在畫面出來之前先決定日／夜模式，避免閃一下錯的顏色（外部檔案，符合 CSP script-src 'self'）
(function () {
  var m = null
  try { m = localStorage.getItem('ptt:mode') } catch (e) {}
  if (m !== 'day' && m !== 'night') m = window.matchMedia && matchMedia('(prefers-color-scheme: light)').matches ? 'day' : 'night'
  document.documentElement.setAttribute('data-mode', m)
  // 這次要播開場 LOADING（自動化測試會設定 ptt:booted 跳過）→ 先標記，靜態外殼在畫面第一格就出現
  var boot = true
  try { boot = sessionStorage.getItem('ptt:booted') !== '1' } catch (e) {}
  if (boot) document.documentElement.setAttribute('data-boot', '')
  var c = document.querySelector('meta[name="theme-color"]')
  if (c) c.setAttribute('content', boot ? '#0a0612' : m === 'day' ? '#f6f0e2' : '#140c2b')
})()
