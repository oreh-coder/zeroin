// Original, deterministic pixel artwork. Only pre-rendered PNGs ship.
import { PNG } from 'pngjs'
import { writeFileSync } from 'node:fs'

let seed = 513
const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647
const int = (n) => Math.floor(rand() * n)
const rgb = (h) => h.match(/../g).map((x) => parseInt(x, 16))
const mix = (a, b, t) => a.map((v, i) => Math.round(v * (1 - t) + b[i] * t))
let canvas, W, H
function init(w, h) {
  W = w
  H = h
  canvas = new PNG({ width: w, height: h })
}
function rect(x, y, w, h, color) {
  const c = typeof color === 'string' ? rgb(color) : color
  x = Math.round(x)
  y = Math.round(y)
  for (let i = Math.max(0, x); i < Math.min(W, x + w); i++)
    for (let j = Math.max(0, y); j < Math.min(H, y + h); j++)
      canvas.data.set([...c, 255], (j * W + i) * 4)
}
function ellipse(x, y, w, h, c) {
  for (let i = -h; i <= h; i++) {
    const width = Math.round(Math.sqrt(1 - (i * i) / h / h) * w)
    rect(x - width, y + i, width * 2 + 1, 1, c)
  }
}
function save(name, scale = 1) {
  const png = new PNG({ width: W * scale, height: H * scale })
  for (let y = 0; y < png.height; y++)
    for (let x = 0; x < png.width; x++) {
      const p = (Math.floor(y / scale) * W + Math.floor(x / scale)) * 4
      png.data.set(canvas.data.subarray(p, p + 4), (y * png.width + x) * 4)
    }
  writeFileSync(name + '.png', PNG.sync.write(png))
}
function star(x, y, c, size = 1) {
  rect(x - size, y, size * 2 + 1, 1, c)
  rect(x, y - size, 1, 2 * size + 1, c)
}
function sprite(x, y, rows, colors) {
  rows.forEach((row, j) =>
    [...row].forEach((v, i) => {
      if (colors[v]) rect(x + i, y + j, 1, 1, colors[v])
    }),
  )
}
function pine(x, y, h, c) {
  rect(x, y - h, 1, h, c)
  for (let i = 1; i < h; i++) {
    const w = Math.round((i * 0.18 + (i % 4) * 0.33) * (0.62 + rand() * 0.5))
    rect(x - w, y - h + i, 2 * w + 1, 1, c)
    if (rand() < 0.65) rect(x - w - 1, y - h + i + 1, 2 * w + 3, 1, c)
  }
}
function cloud(x, y, r, light, base, shadow) {
  for (let i = 0; i < 6; i++) {
    let cx = x + Math.round((rand() - 0.5) * r * 2.5)
    let n = 2 + int(r * 0.6)
    ellipse(cx, y - n, 2 * n, n, light)
    ellipse(cx + 1, y - n + 1, 2 * n, n, base)
    rect(cx - 2 * n, y, 4 * n, 1, shadow)
  }
  for (let i = 0; i < 6; i++)
    rect(x + int(4 * r) - 2 * r, y + int(4), 1 + int(r + 3), 1, i % 2 ? base : light)
}
function sky(stops) {
  let prev = 0
  for (let i = 1; i < stops.length; i++) {
    const [stop, hex] = stops[i]
    for (let y = prev; y < stop; y++) {
      const q = (y - prev) / (stop - prev)
      const a = rgb(stops[i - 1][1]),
        b = rgb(hex)
      rect(0, y, W, 1, mix(a, b, q))
      for (let k = 0; k < W / 6; k++) rect(int(W), y, int(5), 1, mix(a, b, Math.min(1, q + 0.04)))
    }
    prev = stop
  }
}
function ridge(points, c, rough = 2, trees = 0) {
  let noise = 0
  for (let i = 1; i < points.length; i++) {
    const [x1, y1] = points[i - 1],
      [x2, y2] = points[i]
    for (let x = x1; x < x2; x++) {
      noise = noise * 0.72 + (rand() - 0.5) * rough
      const y = Math.round(y1 + ((x - x1) / (x2 - x1)) * (y2 - y1) + noise)
      rect(x, y, 1, H - y, c)
      if (trees && rand() < 0.37) pine(x, y + 1, int(trees) + 2, c)
    }
  }
}
function lake(y, base, shine, xx) {
  for (let i = y; i < H; i++) {
    rect(0, i, W, 1, mix(rgb(base), rgb(shine), 1 - (i - y) / (H - y)))
    for (let j = 0; j < W / 14; j++) {
      let x = int(W)
      let bright = Math.abs(xx - x) < int(15) + 2
      rect(x, i, 1 + int(9), 1, bright ? 'ffe6af' : rand() < 0.6 ? shine : base)
    }
  }
}
// The popup's sunset. Clear sky high in the centre leaves space for the timer.
init(192, 102)
sky([
  [0, 'ee88b0'],
  [26, 'ffb2cb'],
  [51, 'ffd3bb'],
  [69, 'ffb681'],
  [102, 'ffe497'],
])
for (let i = 0; i < 53; i++) rect(int(W), int(50), 1, 1, 'ffe4cf')
for (let [x, y] of [
  [25, 16],
  [49, 8],
  [149, 19],
  [169, 8],
  [34, 36],
  [131, 38],
  [89, 10],
])
  star(x, y, 'fff6dc', 1)
ellipse(97, 62, 13, 13, 'ffcf92')
ellipse(97, 62, 11, 11, 'fff2b5')
for (const [x, y, r] of [
  [2, 26, 10],
  [179, 37, 16],
  [25, 48, 13],
  [153, 53, 6],
  [63, 55, 6],
  [108, 57, 4],
  [9, 60, 8],
]) {
  cloud(x, y, r, 'fff1da', 'ffccd1', 'f59cb6')
}
ridge(
  [
    [0, 50],
    [17, 58],
    [39, 51],
    [59, 61],
    [71, 58],
    [87, 68],
    [120, 65],
    [148, 56],
    [175, 61],
    [192, 51],
  ],
  'e285a5',
)
ridge(
  [
    [0, 52],
    [15, 60],
    [32, 57],
    [53, 66],
    [67, 63],
    [86, 70],
    [108, 68],
    [135, 61],
    [158, 66],
    [192, 54],
  ],
  'bc6892',
)
ridge(
  [
    [0, 59],
    [24, 62],
    [55, 68],
    [74, 72],
    [102, 72],
    [126, 70],
    [151, 64],
    [192, 60],
  ],
  '8f5383',
  1,
  3,
)
lake(72, 'a95581', 'ffb0ad', 96)
for (let i = 0; i < 9; i++) rect(96 - int(10), 72 + i, 2 + int(12), 1, 'ffdf9c')
ridge(
  [
    [0, 58],
    [27, 68],
    [48, 76],
    [80, 82],
    [100, 88],
    [132, 78],
    [192, 61],
  ],
  '683c6a',
  1,
  6,
)
ridge(
  [
    [0, 65],
    [36, 78],
    [72, 87],
    [111, 89],
    [136, 82],
    [165, 74],
    [192, 59],
  ],
  '46294f',
  1,
  8,
)
const navy = '311d39'
for (let i = 0; i < 18; i++) {
  pine(int(38), 87, 12 + int(20), navy)
  pine(W - int(24), 84, 14 + int(20), navy)
}
for (let x of [5, 14, 185]) pine(x, 85, 30 + int(18), navy)
for (const [x, y] of [
  [52, 42],
  [58, 39],
  [133, 48],
])
  sprite(x, y, ['x...x', '.x.x.', '..x..'], { x: '914165' })
rect(0, 87, W, 15, '2f1d34')
rect(0, 88, W, 2, 'ba7381')
rect(0, 90, W, 3, '804966')
rect(0, 94, W, 1, '4f3356')
for (let i = 0; i < 25; i++) rect(int(W), 89 + int(4), int(15), 1, '5d395d')
// Books, hot tea and houseplant on the window ledge
function book(x, y, w, c) {
  rect(x, y, w, 6, navy)
  rect(x + 1, y + 1, w - 2, 4, c)
  rect(x + 3, y + 2, w - 4, 2, 'ffd4ad')
}
book(26, 83, 27, 'c25189')
book(29, 78, 25, 'fa8d7f')
sprite(
  35,
  67,
  [
    '.xxxxxxxxxx...',
    '.xoooooooooxx.',
    '.xrppppppprx.x',
    '.xrrpppppprx.x',
    '.xrrpppppprxx.',
    '.xrrpppppprx..',
    '.xrrpppppprx..',
    '.xrrpppppprx..',
    '..xrrrrrrrx...',
    '...xxxxxxx....',
  ],
  { x: navy, r: 'b35464', o: '583452', p: 'ff9c72' },
)
for (let i = 0; i < 9; i++) rect(40 + Math.round(Math.sin(i)), 65 - i, 1, 1, 'ffe2b7')
for (let i = 0; i < 12; i++) {
  const x = 14 + int(19) - 9,
    y = 76 - int(11)
  ellipse(x, y, 2, 4, navy)
  ellipse(x, y, 1, 3, i % 2 ? '527a7d' : '437070')
  rect(x - 1, y - 2, 1, 2, 'cbb481')
}
rect(5, 76, 19, 5, navy)
rect(7, 78, 15, 2, 'ce7363')
rect(7, 81, 15, 8, navy)
rect(9, 81, 11, 6, 'a45166')
rect(15, 81, 5, 6, 'e07964')
// Little stargazer, facing the lake
sprite(
  138,
  59,
  [
    '..xx...........xx..',
    '..xxx.........xxx..',
    '..xxxx.......xxxx..',
    '..xxxxxx...xxxxxx..',
    '..xxxxxxxxxxxxxxx..',
    '.xxxxxxxxxxxxxxxxx.',
    '.xxxxxxxxxxxxxxxxx.',
    'xxxxxxxxxxxxxxxxxxx',
    'xxxxxxxxxxxxxxxxxxx',
    'xxxxxxxxxxxxxxxxxxx',
    '.xxxxxxxxxxxxxxxxx.',
    '..xxxxxxxxxxxxxxx..',
    '...xxxxxxxxxxxxx...',
    '.....xxxxxxxxx.....',
    '....xxxxxxxxxxx....',
    '....xxxxxxxxxxx....',
    '...xxxxxxxxxxxxx...',
    '...xxxxxxxxxxxxx...',
    '...xxxxxxxxxxxxx...',
    '..xxxxxxxxxxxxxxx..',
    '..xxxxxxxxxxxxxxx..',
    '.xxxxxxxxxxxxxxxxx.',
    '.xxxxxxxxxxxxxxxxx.',
    'xxxxxxxxxxxxxxxxxxx',
    'xxxxxxxxxxxxxxxxxxx',
    'xxxxxxxxxxxxxxxxxxx',
    'xxxxxxxxxxxxxxxxxxx',
    'xxxxxxxxxxxxxxxxxxx',
    '.xxxxxxxxxxxxxxxxx.',
    '..xxxxxxxxxxxxxxx..',
  ],
  { x: '24192e' },
)
for (const [x, y, w] of [
  [140, 59, 2],
  [140, 60, 1],
  [143, 61, 1],
  [144, 62, 1],
  [145, 63, 6],
  [151, 62, 1],
  [139, 65, 1],
  [138, 67, 1],
  [138, 68, 1],
  [139, 69, 1],
  [142, 73, 1],
  [141, 75, 1],
  [140, 79, 1],
  [139, 81, 1],
  [138, 83, 1],
])
  rect(x, y, w, 1, 'ffac7e')
rect(142, 72, 11, 2, 'ee4d82')
rect(142, 72, 5, 1, 'ffadad')
for (let i = 0; i < 23; i++)
  ellipse(154 + i, 86 + Math.round(Math.sin(i / 6) * 3) - Math.max(0, i - 19) * 2, 2, 2, '24192e')
// A flowering branch frames the sky without crossing the clock.
for (let i = 0; i < 39; i++) {
  const y = Math.floor(i / 3) + (i > 20 ? 1 : 0)
  rect(191 - i, y, 1, i < 12 ? 4 : i < 25 ? 2 : 1, '7a345a')
  if (i < 18) rect(190 - i, i + 2, 1, 2, '7a345a')
  if (i < 13) rect(176 - i, 6 - Math.floor(i / 2), 1, 1, '7a345a')
}
for (const [x, y] of [
  [157, 11],
  [163, 10],
  [170, 6],
  [175, 8],
  [165, 0],
  [171, 2],
  [178, 1],
  [180, 12],
  [174, 16],
  [185, 5],
  [188, 0],
  [190, 9],
]) {
  sprite(x - 3, y - 3, ['..ppp..', '.ppffp.', 'pffpfpp', 'fpprpfp', '.pfpfp.', '.pppps.', '..ss...'], {
    p: 'ffcbdb',
    f: 'fff6e3',
    r: 'ad375f',
    s: 'e85b92',
  })
}
for (const [x, y] of [
  [159, 19],
  [143, 10],
  [167, 25],
  [184, 19],
  [155, 29],
]) {
  rect(x, y, 2, 1, 'fff3de')
  rect(x, y + 1, 1, 1, 'ed709e')
}
save('extension/assets/dusk')
// Wide, darker companion scene for the standalone demo
init(640, 396)
sky([
  [0, '54213f'],
  [90, '96436a'],
  [170, 'cf6591'],
  [235, 'f497ae'],
  [274, 'ffb1a3'],
  [304, 'ffbc91'],
  [396, '603458'],
])
for (let i = 0; i < 460; i++) {
  const x = int(W),
    y = int(233)
  if (i % 18 === 0) star(x, y, 'ffe2af', 1 + int(2))
  else rect(x, y, 1, 1, i % 3 ? 'ffbad1' : 'ffdcc1')
}
ellipse(466, 88, 18, 18, 'ffe6b0')
ellipse(473, 81, 17, 17, '96436a')
for (let i = 0; i < 21; i++) cloud(int(W), 172 + int(104), 8 + int(22), 'ffe0bf', 'ffa7b3', 'de759b')
for (let i = 0; i < 6; i++) cloud(int(W), 133 + int(39), 5 + int(18), 'f897b4', 'e680a3', 'c26692')
ridge(
  [
    [0, 221],
    [35, 240],
    [118, 223],
    [166, 251],
    [244, 217],
    [320, 255],
    [380, 249],
    [444, 254],
    [530, 218],
    [550, 237],
    [640, 192],
  ],
  'ad5983',
  3,
)
ridge(
  [
    [0, 217],
    [60, 260],
    [116, 242],
    [189, 282],
    [275, 233],
    [371, 279],
    [442, 251],
    [483, 264],
    [580, 229],
    [640, 266],
  ],
  '814572',
  3,
  6,
)
ridge(
  [
    [0, 235],
    [160, 290],
    [205, 289],
    [427, 289],
    [520, 265],
    [640, 239],
  ],
  '633465',
  2,
  8,
)
lake(288, '643961', 'ef93a9', 465)
ridge(
  [
    [0, 247],
    [83, 290],
    [167, 318],
    [310, 350],
    [455, 320],
    [552, 303],
    [640, 247],
  ],
  '4a274c',
  1,
  16,
)
ridge(
  [
    [0, 283],
    [163, 352],
    [320, 374],
    [480, 346],
    [640, 288],
  ],
  '37203d',
  2,
  26,
)
for (let i = 0; i < 165; i++) {
  const x = int(W)
  pine(x, 395, 25 + int(29) + Math.pow(Math.abs(x - 320) / 320, 3) * 122, '25162e')
}
save('extension/assets/landscape')
