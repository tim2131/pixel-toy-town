// 在畫面出來之前先決定日／夜模式，避免閃一下錯的顏色（外部檔案，符合 CSP script-src 'self'）
(function () {
  var m = null
  try { m = localStorage.getItem('ptt:mode') } catch (e) {}
  if (m !== 'day' && m !== 'night') m = window.matchMedia && matchMedia('(prefers-color-scheme: light)').matches ? 'day' : 'night'
  document.documentElement.setAttribute('data-mode', m)
  var c = document.querySelector('meta[name="theme-color"]')
  if (c) c.setAttribute('content', m === 'day' ? '#f6f0e2' : '#140c2b')
})()
