// 像素圖示（10×10）：用 currentColor 的遮罩呈現，可以跟著文字變色
import { fromRows } from './grid'

const ROWS: Record<string, string[]> = {
  bag: ['...XXXX...', '..X....X..', '..X....X..', 'XXXXXXXXXX', 'X........X', 'X.X....X.X', 'X........X', 'X........X', 'X........X', 'XXXXXXXXXX'],
  user: ['...XXXX...', '..XXXXXX..', '..XXXXXX..', '..XXXXXX..', '...XXXX...', '..........', '.XXXXXXXX.', 'XXXXXXXXXX', 'XXXXXXXXXX', 'XXXXXXXXXX'],
  home: ['....XX....', '...XXXX...', '..XXXXXX..', '.XXXXXXXX.', 'XXXXXXXXXX', '.XXXXXXXX.', '.XX....XX.', '.XX.XX.XX.', '.XX.XX.XX.', '.XXXXXXXX.'],
  grid: ['XXXX..XXXX', 'XXXX..XXXX', 'XXXX..XXXX', 'XXXX..XXXX', '..........', '..........', 'XXXX..XXXX', 'XXXX..XXXX', 'XXXX..XXXX', 'XXXX..XXXX'],
  star: ['....XX....', '....XX....', '...XXXX...', 'XXXXXXXXXX', '.XXXXXXXX.', '..XXXXXX..', '..XXXXXX..', '.XXX..XXX.', '.XX....XX.', 'X........X'],
  search: ['..XXXX....', '.X....X...', 'X......X..', 'X......X..', 'X......X..', '.X....X...', '..XXXXXX..', '......XXX.', '.......XXX', '........XX'],
  sound: ['....X.....', '...XX..X..', 'XXXXX...X.', 'XXXXX.X.X.', 'XXXXX.X.X.', 'XXXXX.X.X.', 'XXXXX...X.', '...XX..X..', '....X.....', '..........'],
  mute: ['....X.....', '...XX.....', 'XXXXX.X..X', 'XXXXX..XX.', 'XXXXX..XX.', 'XXXXX.X..X', 'XXXXX.....', '...XX.....', '....X.....', '..........'],
  heart: ['..........', '.XX....XX.', 'XXXX..XXXX', 'XXXXXXXXXX', 'XXXXXXXXXX', '.XXXXXXXX.', '..XXXXXX..', '...XXXX...', '....XX....', '..........'],
  ticket: ['..........', 'XXXXXXXXXX', 'X..X.....X', '...X......', 'X..X..XX.X', 'X..X..XX.X', '...X......', 'X..X.....X', 'XXXXXXXXXX', '..........'],
  help: ['..XXXXXX..', '.XX....XX.', '.XX....XX.', '......XX..', '.....XX...', '....XX....', '....XX....', '..........', '....XX....', '....XX....'],
  close: ['XX......XX', 'XXX....XXX', '.XXX..XXX.', '..XXXXXX..', '...XXXX...', '...XXXX...', '..XXXXXX..', '.XXX..XXX.', 'XXX....XXX', 'XX......XX'],
  gift: ['.XX...XX..', 'X..X.X..X.', '.XXXXXXX..', 'XXXXXXXXXX', 'XXXXXXXXXX', '.XXXXXXXX.', '.XXXXXXXX.', '.XXXXXXXX.', '.XXXXXXXX.', '.XXXXXXXX.'],
  box: ['..XXXXXX..', '.X......X.', 'XXXXXXXXXX', 'X...XX...X', 'X...XX...X', 'X...XX...X', 'X........X', 'X........X', 'X........X', 'XXXXXXXXXX'],
  stamp: ['...XXXX...', '...XXXX...', '....XX....', '....XX....', '.XXXXXXXX.', 'XXXXXXXXXX', 'XXXXXXXXXX', '..........', 'XXXXXXXXXX', 'XXXXXXXXXX'],
  truck: ['..........', 'XXXXXX....', 'XXXXXXXXX.', 'XXXXXXX.XX', 'XXXXXXX..X', 'XXXXXXXXXX', 'XXXXXXXXXX', '.XX...XX..', '.XX...XX..', '..........'],
  logout: ['XXXXX.....', 'X.........', 'X.....X...', 'X.....XX..', 'X.XXXXXXX.', 'X.XXXXXXX.', 'X.....XX..', 'X.....X...', 'X.........', 'XXXXX.....'],
  menu: ['..........', 'XXXXXXXXXX', 'XXXXXXXXXX', '..........', 'XXXXXXXXXX', 'XXXXXXXXXX', '..........', 'XXXXXXXXXX', 'XXXXXXXXXX', '..........'],
}
export type IconName = keyof typeof ROWS

const cache: Record<string, string> = {}
const url = (name: IconName) => (cache[name] ??= fromRows(ROWS[name], { X: '#000' }).toCanvas(1).toDataURL())

export function Px({ name, size = 20, label }: { name: IconName; size?: number; label?: string }) {
  const u = url(name)
  return <i className="px-icon" role={label ? 'img' : undefined} aria-label={label} aria-hidden={label ? undefined : true}
    style={{ width: size, height: size, WebkitMaskImage: `url(${u})`, maskImage: `url(${u})` }} />
}
