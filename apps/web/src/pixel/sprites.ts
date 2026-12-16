// 角色像素圖：玩家人偶（四方向、走路兩格）、導覽精靈皮可、路人與貓（全部原創）
import { fromRows, Grid } from './grid'

export type Dir = 'down' | 'up' | 'left' | 'right'

const PLAYER_PAL = { K: '#1b1726', C: '#ff4fa3', B: '#c2307a', H: '#3b2a5a', S: '#ffd6b0', E: '#1b1726', T: '#4ff0e0', D: '#25a99c', P: '#2b3a67', W: '#fbf7ef', O: '#ffcf4a' }

/** 玩家人偶 12×16：粉紅鴨舌帽、青色上衣 */
export function playerGrid(dir: Dir, frame: number) {
  const head = {
    down: ['....KKKK....', '...KCCCCK...', '..KCCOCCCK..', '..KBBBBBBK..', '..KHSSSSHK..', '..KSESSESK..', '..KSSSSSSK..', '...KSSSSK...'],
    up: ['....KKKK....', '...KCCCCK...', '..KCCCCCCK..', '..KBBBBBBK..', '..KHHHHHHK..', '..KHHHHHHK..', '..KHHHHHHK..', '...KHHHHK...'],
    right: ['....KKKK....', '...KCCCCK...', '...KCCCOCK..', '...KBBBBBBKK', '...KHHSSSK..', '...KHSSSEK..', '...KHSSSSK..', '....KSSSK...'],
    left: ['....KKKK....', '...KCCCCK...', '..KCOCCCK...', 'KKBBBBBBK...', '..KSSSHHK...', '..KESSSHK...', '..KSSSSHK...', '...KSSSK....'],
  }[dir]
  const arm = frame % 2 === 0
  const body = dir === 'down' || dir === 'up'
    ? ['..KTTTTTTK..', `.K${arm ? 'S' : 'T'}TTDDTT${arm ? 'T' : 'S'}K.`, `.K${arm ? 'T' : 'S'}TTTTTT${arm ? 'S' : 'T'}K.`, '..KPPPPPPK..']
    : ['...KTTTTK...', `...K${arm ? 'S' : 'T'}TTTK...`, `...KT${arm ? 'T' : 'S'}TTK...`, '...KPPPPK...']
  const legs = dir === 'down' || dir === 'up'
    ? frame % 2 === 0 ? ['..KPPKKPPK..', '..KPPK.KPPK.', '..KKK...KKK.', '............'] : ['..KPPKKPPK..', '.KPPK..KPPK.', '.KKK....KKK.', '............']
    : frame % 2 === 0 ? ['...KPPPPK...', '...KPKKPK...', '...KK..KK...', '............'] : ['...KPPPPK...', '..KPPK.KPK..', '..KKK...KK..', '............']
  return fromRows([...head, ...body, ...legs], PLAYER_PAL)
}

const PICO_PAL = { K: '#1b1726', Y: '#fff36b', L: '#ffb347', l: '#ff8c42', W: '#fbf7ef', P: '#ff6fae', F: '#4ff0e0', f: '#b8fff6' }
/** 導覽精靈「皮可」12×12：漂浮的小燈籠機器人，frame 0/1 噴射火焰閃爍 */
export function picoGrid(frame = 0, blink = false) {
  return fromRows([
    '.....YY.....',
    '.....KK.....',
    '...KKKKKK...',
    '..KLLLLLLK..',
    blink ? '.KLLLLLLLLK.' : '.KLWWLLWWLK.',
    blink ? '.KLKKLLKKLK.' : '.KLWKLLWKLK.',
    '.KLLLLLLLLK.',
    '.KllLPPLllK.',
    '..KllllllK..',
    '...KKKKKK...',
    '....K..K....',
    frame % 2 ? '....f..f....' : '....F..F....',
  ], PICO_PAL)
}

/** 屋頂上的貓 10×8（彩蛋） */
export function catGrid(frame = 0) {
  return fromRows([
    '.K...K....',
    'KGK.KGK...',
    'KGGGGGK...',
    'KGYGYGK..K',
    'KGGGGGK.KG',
    '.KGGGGGKGK',
    '.KGGGGGGK.',
    frame % 2 ? '.K.K.K.K..' : '..K.K.K.K.',
  ], { K: '#1b1726', G: '#4a3f6b', Y: '#fff36b' })
}

const gridCache = new Map<string, HTMLCanvasElement>()
/** 轉成可重複使用的離屏 canvas（地圖每格動畫直接 drawImage） */
export function spriteCanvas(key: string, make: () => Grid, scale = 1) {
  const k = `${key}@${scale}`
  let c = gridCache.get(k)
  if (!c) { c = make().toCanvas(scale); gridCache.set(k, c) }
  return c
}
export const picoUrl = (scale = 6, frame = 0) => spriteCanvas(`pico${frame}`, () => picoGrid(frame), scale).toDataURL()
export const playerUrl = (scale = 6, dir: Dir = 'down', frame = 0) => spriteCanvas(`pl-${dir}-${frame}`, () => playerGrid(dir, frame), scale).toDataURL()
