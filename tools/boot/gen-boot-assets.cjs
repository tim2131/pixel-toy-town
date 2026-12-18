// 用法：先開前端開發伺服器（:5174），再 node tools/boot/gen-boot-assets.cjs
// 產生開場靜態素材：標誌、副標、主角跑步與皮可的兩格精靈圖（public/boot/）
const { chromium } = require('playwright'); const fs = require('fs')
const OUT = __dirname + '/'  // 產出後：logo／sub／mark 轉成 data URI 貼進 index.html，run／pico 放 src/assets/boot
;(async () => {
  const b = await chromium.launch(); const p = await (await b.newContext({ viewport: { width: 800, height: 600 } })).newPage()
  await p.addInitScript(() => { try { sessionStorage.setItem('ptt:booted', '1') } catch {} })
  await p.goto('http://127.0.0.1:5174/terms'); await p.waitForTimeout(1500)
  const r = await p.evaluate(async () => {
    await document.fonts.load('24px "Press Start 2P"'); await document.fonts.load('12px "Fusion Pixel TC"', '8 Bit 玩具')
    const S = await import('/src/pixel/sprites.ts')
    const out = {}
    // 標誌（跟 Boot.tsx 原本的 drawLogo 一樣）
    const W = 232, H = 64, c = document.createElement('canvas'); c.width = W; c.height = H
    const g = c.getContext('2d'); g.imageSmoothingEnabled = false
    const text = (ctx, y, size, s) => { ctx.font = `${size}px "Press Start 2P"`; ctx.textAlign = 'center'; ctx.textBaseline = 'top'; ctx.fillText(s, W / 2, y) }
    const lines = [[4, 24, '8 BIT'], [32, 22, 'TOYS']]
    for (let d = 6; d >= 1; d--) { g.fillStyle = d > 3 ? '#2b1260' : '#4a1f8f'; for (const [y, sz, s] of lines) { g.save(); g.translate(d, d); text(g, y, sz, s); g.restore() } }
    const face = document.createElement('canvas'); face.width = W; face.height = H; const f = face.getContext('2d')
    const bands = ['#ffe3f6', '#ffb3e8', '#f78ad8', '#e070de', '#bb62f2', '#9d5cf6', '#8346ec', '#c99cff']
    const band = (y0, h) => { for (let y = 0; y < h; y += 2) { f.fillStyle = bands[Math.floor((y / h) * bands.length)]; f.fillRect(0, y0 + y, W, 2) } }
    band(4, 26); band(32, 24)
    f.fillStyle = 'rgba(255,255,255,.3)'; for (let y = 1; y < H; y += 4) f.fillRect(0, y, W, 1)
    const mask = document.createElement('canvas'); mask.width = W; mask.height = H; const m = mask.getContext('2d')
    m.fillStyle = '#fff'; m.textAlign = 'center'; m.textBaseline = 'top'
    m.font = '24px "Press Start 2P"'; m.fillText('8 BIT', W / 2, 4); m.font = '22px "Press Start 2P"'; m.fillText('TOYS', W / 2, 32)
    f.globalCompositeOperation = 'destination-in'; f.drawImage(mask, 0, 0); g.drawImage(face, 0, 0)
    out.logo = c.toDataURL()
    // 副標「8 Bit 玩 具」：像素字原生 12px，字距 4px（顯示時整數倍放大）
    {
      const t = '8 Bit 玩具', sp = 4, sc = document.createElement('canvas'), x = sc.getContext('2d')
      x.font = '12px "Fusion Pixel TC"'; let w = 0; const ws = [...t].map((ch) => { const v = Math.round(x.measureText(ch).width); w += v + sp; return v }); w -= sp
      sc.width = w; sc.height = 14; const y = sc.getContext('2d'); y.font = '12px "Fusion Pixel TC"'; y.textBaseline = 'top'; y.fillStyle = '#ffd1f0'
      let cx = 0; [...t].forEach((ch, i) => { y.fillText(ch, cx, 1); cx += ws[i] + sp })
      // 去掉反鋸齒的半透明邊（像素字應該只有實心點）
      const im = y.getImageData(0, 0, sc.width, sc.height); for (let i = 3; i < im.data.length; i += 4) im.data[i] = im.data[i] > 110 ? 255 : 0; y.putImageData(im, 0, 0)
      out.sub = sc.toDataURL(); out.subW = sc.width
    }
    const sheet = (make, scale, n) => { const fr = [...Array(n)].map((_, i) => make(i).toCanvas(scale)); const sc = document.createElement('canvas'); sc.width = fr[0].width * n; sc.height = fr[0].height; const x = sc.getContext('2d'); fr.forEach((cv, i) => x.drawImage(cv, i * cv.width, 0)); return [sc.toDataURL(), fr[0].width, fr[0].height] }
    out.run = sheet((i) => S.playerGrid('right', i), 5, 2)
    out.pico = sheet((i) => S.picoGrid(i), 4, 2)
    return out
  })
  const save = (n, d) => fs.writeFileSync(OUT + n, Buffer.from(d.split(',')[1], 'base64'))
  save('logo.png', r.logo); save('sub.png', r.sub); save('run.png', r.run[0]); save('pico.png', r.pico[0])
  console.log('sub width', r.subW, 'run', r.run[1], r.run[2], 'pico', r.pico[1], r.pico[2])
  await b.close()
})()
