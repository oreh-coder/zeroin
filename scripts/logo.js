// The clock and numeral share an outline. Each row maps directly to toolbar pixels.
import { PNG } from 'pngjs'
import { writeFileSync } from 'node:fs'
const colors = {
  k: '48233c',
  v: 'e44c85',
  l: 'ffacbf',
  d: 'aa265b',
  c: 'fff8e9',
  p: 'ff9264',
  s: 'ffce91',
}
const mark = [
  '.....kkkkk....p.',
  '...kklllllkk.ppp',
  '..kllvvvvvvk..p.',
  '..klvkkkkvvvk...',
  '.klvkccccklvk...',
  '.kvkcckccckvk...',
  '.kvkcckccckvk...',
  '.kvkcckccckvk...',
  '.kvkcckkcckvk...',
  '.kvkcccckckdk...',
  '.kvkcccccckdk...',
  '.kvvkcccckvdk...',
  '..kvvkkkkvddk...',
  '..kkvvvvvddk....',
  '....kddddkk.....',
  '.....kkkk.......',
]
const parts = []
for (let y = 0; y < 16; y++) {
  if (mark[y].length !== 16) throw new Error('Bad row ' + y)
  for (let x = 0; x < 16; x++) {
    const color = colors[mark[y][x]]
    if (color) parts.push({ x, y, color })
  }
}
for (const size of [16, 32, 48, 128, 512]) {
  const scale = size / 16
  const img = new PNG({ width: size, height: size })
  for (const { x, y, color } of parts) {
    const pixel = Buffer.from(color + 'ff', 'hex')
    for (let dy = 0; dy < scale; dy++)
      for (let dx = 0; dx < scale; dx++)
        img.data.set(pixel, 4 * ((y * scale + dy) * size + x * scale + dx))
  }
  writeFileSync(
    size === 512 ? 'docs/zeroin.png' : 'extension/assets/zero' + size + '.png',
    PNG.sync.write(img),
  )
}
const paths = Object.values(colors).map((color) => {
  const d = parts
    .filter((p) => p.color === color)
    .map((p) => 'M' + p.x + ' ' + p.y + 'h1v1h-1z')
    .join('')
  return d ? '<path fill="#' + color + '" d="' + d + '"/>' : ''
})
writeFileSync(
  'docs/zeroin.svg',
  '<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 16 16" shape-rendering="crispEdges"><title>zeroin</title>' +
    paths.join('') +
    '</svg>\n',
)
