import { build } from 'esbuild'
import { execFileSync } from 'node:child_process'
import { mkdirSync, readFileSync, writeFileSync, readdirSync, rmSync } from 'node:fs'
import { resolve } from 'node:path'

mkdirSync('dist', { recursive: true })
const zip = resolve('dist/zeroin.zip')
const files = readdirSync('extension', { recursive: true, withFileTypes: true })
  .filter((file) => file.isFile() && /\.(?:html|css|js|png|woff2|json|txt)$/.test(file.name))
  .map(
    (file) =>
      file.parentPath.slice('extension'.length + 1) +
      (file.parentPath === 'extension' ? '' : '/') +
      file.name,
  )
  .sort()
rmSync(zip, { force: true })
execFileSync('zip', ['-q', '-X', zip, ...files], { cwd: 'extension' })
execFileSync('unzip', ['-tq', zip])
console.log('Packaged ' + files.length + ' extension files in dist/zeroin.zip')

// Portable demo for judges. No local server, network or history permission.
const asset = (name) =>
  'data:image/png;base64,' + readFileSync('extension/assets/' + name + '.png').toString('base64')
const file = (path) => readFileSync(path, 'utf8')
const licenses = ['jersey', 'dm-sans']
  .map((font) => file('extension/assets/' + font + '-LICENSE.txt'))
  .join('\n')
async function bundle(path, define = {}) {
  const result = await build({
    entryPoints: [path],
    bundle: true,
    write: false,
    define,
    loader: { '.woff2': 'dataurl', '.png': 'dataurl' },
    minify: true,
    charset: 'utf8',
  })
  return result.outputFiles[0].text
}
const css = await bundle('extension/style.css')
async function html(title, content, style, script, define) {
  const code = await bundle(script, define)
  return `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${title}</title>
    <link rel="icon" href="${asset('zero32')}"><style>${css}${await bundle(style)}</style>
    <body>${content}<script>${code.replace(/<\/script/gi, '<\\/script')}</script></body><!--${licenses}--></html>`
}
const body = (path) => file(path).match(/<body>([\s\S]*?)<script/)[1]
const lab = await html(
  'zeroin — Check titles',
  body('extension/lab.html'),
  'extension/lab.css',
  'extension/lab.js',
)
const demo = await html(
  'zeroin — Interactive preview',
  body('index.html'),
  'preview.css',
  'preview.js',
  {
    DEMO_BUNDLE: JSON.stringify({ art: asset('dusk'), logo: asset('zero48'), lab }),
  },
)
writeFileSync('dist/zeroin-demo.html', demo)
console.log('Wrote dist/zeroin-demo.html')
