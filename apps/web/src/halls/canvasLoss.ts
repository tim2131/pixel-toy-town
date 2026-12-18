/**
 * 畫面外畫布被瀏覽器清空的偵測。
 * 記憶體或顯示卡吃緊時，瀏覽器會丟掉畫布內容（contextlost），之後自動恢復（contextrestored）——
 * 但恢復後畫布是全透明的，而且 isContextLost() 只在中間那一小段時間是 true，逐格去問常常問不到，
 * 結果城市、房子那幾層快取就一直是空的（「房子有時候在、有時候不見」）。
 * 改成在每一張快取畫布上聽這兩個事件：一發生就遞增世代號，畫的時候發現世代號變了就整組重畫。
 */
let gen = 0
export const lossGen = () => gen
export function watchLoss<T extends HTMLCanvasElement>(c: T): T {
  c.addEventListener('contextlost', () => { gen++ })
  c.addEventListener('contextrestored', () => { gen++ })
  return c
}
export function newCanvas(w: number, h: number) {
  const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h))
  return watchLoss(c)
}
