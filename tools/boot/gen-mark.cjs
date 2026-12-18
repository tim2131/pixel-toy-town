const { chromium } = require('playwright'); const fs = require('fs')
;(async () => {
  const b = await chromium.launch(); const p = await (await b.newContext()).newPage()
  await p.addInitScript(() => { try { sessionStorage.setItem('ptt:booted', '1') } catch {} })
  await p.goto('http://127.0.0.1:5174/terms'); await p.waitForTimeout(1000)
  const s = await p.evaluate(async () => (await import('/src/components/Brand.tsx')).markSvg('#8b5cf6'))
  fs.writeFileSync(__dirname + '/mark.svg', s); console.log(s.length)
  await b.close()
})()
