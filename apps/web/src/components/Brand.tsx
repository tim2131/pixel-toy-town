// 品牌標誌：一片模型零件框（runner），裡面的零件拼成原創怪獸「荒頸獸」的側面剪影
// 頭／身體／尾巴／腳／手是分開的五個零件，各自用湯口連在框上；左上角是零件框的編號牌 A
// 單色塑膠感，顏色吃 currentColor，各館與日夜模式只要改 color
import { useId } from 'react'

export const MARK = {
  frame: 'M28 6h72a22 22 0 0 1 22 22v72a22 22 0 0 1 -22 22h-72a22 22 0 0 1 -22 -22v-72a22 22 0 0 1 22 -22zM28 13h72a15 15 0 0 1 15 15v72a15 15 0 0 1 -15 15h-72a15 15 0 0 1 -15 -15v-72a15 15 0 0 1 15 -15z',
  tag: 'M15 18h13a3 3 0 0 1 3 3v11a3 3 0 0 1 -3 3h-13a3 3 0 0 1 -3 -3v-11a3 3 0 0 1 3 -3z M17.5 31.5l3.2-10h2.6l3.2 10h-2.8l-.6-2h-3.2l-.6 2z M21.2 27.2h2.2l-1.1-3.6z',
  body: 'M78 23 L90 19 L102 22 L109 28 L105 33 L92 35 L105 40 L103 45 L88 46 L88 56 L98 58 L103 56 L105 60 L102 66 L91 66 L86 69 L80 80 L84 90 L81 101 L91 107 L91 112 L66 112 L67 103 L63 92 L52 92 L36 100 L24 107 L17 107 L18 102 L30 92 L46 78 L47.1 76.2 L41.3 72.2 L51.1 69.3 L53.2 65.8 L44 59.7 L58 57.6 L59.8 54.6 L49.7 48 L64.6 46.3 L66.9 42.5 L59.4 37.5 L70.9 35.6 Z',
  gates: 'M108 25h8v3h-8zM86.5 10h3v11h-3zM48.2 10h3v39.0h-3zM10 104h8v3h-8zM76 111h3v6h-3zM104 60h12v3h-12z',
  cuts: [[70.0, 16.0, 92.0, 52.0], [89.0, 52.0, 90.0, 70.0], [58.0, 85.0, 85.0, 77.0], [38.0, 74.0, 57.0, 97.0]] as [number, number, number, number][],
  eye: [93, 27, 2.6] as const,
}

export function LogoMark({ size = 36, title }: { size?: number; title?: string }) {
  const id = useId().replace(/:/g, '')
  return (
    <svg className="logo-svg" viewBox="0 0 128 128" width={size} height={size} role={title ? 'img' : undefined} aria-hidden={title ? undefined : true} aria-label={title}>
      <defs>
        <mask id={`m${id}`} maskUnits="userSpaceOnUse">
          <rect width="128" height="128" fill="#fff" />
          <g stroke="#000" strokeWidth="3.2">{MARK.cuts.map(([a, b, c, d], i) => <line key={i} x1={a} y1={b} x2={c} y2={d} />)}</g>
          <circle cx={MARK.eye[0]} cy={MARK.eye[1]} r={MARK.eye[2]} fill="#000" />
        </mask>
      </defs>
      <g fill="currentColor">
        <path fillRule="evenodd" d={MARK.frame} />
        <path fillRule="evenodd" d={MARK.tag} />
        <path d={MARK.gates} />
        <path d={MARK.body} mask={`url(#m${id})`} />
      </g>
    </svg>
  )
}

/** 產生靜態 SVG 字串（favicon、PWA 圖示用） */
export function markSvg(color: string, bg?: string, pad = 0) {
  const s = 128 + pad * 2
  const cuts = MARK.cuts.map(([a, b, c, d]) => `<line x1="${a}" y1="${b}" x2="${c}" y2="${d}"/>`).join('')
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${-pad} ${-pad} ${s} ${s}">${bg ? `<rect x="${-pad}" y="${-pad}" width="${s}" height="${s}" fill="${bg}"/>` : ''}<defs><mask id="k" maskUnits="userSpaceOnUse" x="${-pad}" y="${-pad}" width="${s}" height="${s}"><rect x="${-pad}" y="${-pad}" width="${s}" height="${s}" fill="#fff"/><g stroke="#000" stroke-width="3.2">${cuts}</g><circle cx="93" cy="27" r="2.6" fill="#000"/></mask></defs><g fill="${color}"><path fill-rule="evenodd" d="${MARK.frame}"/><path fill-rule="evenodd" d="${MARK.tag}"/><path d="${MARK.gates}"/><path d="${MARK.body}" mask="url(#k)"/></g></svg>`
}
