// Build print layouts from the UI source, then rasterize vector pages at 3x.
import { build } from 'esbuild'
import { execFileSync } from 'node:child_process'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
const chrome =
  process.env.CHROME_BIN ||
  (process.platform === 'darwin'
    ? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
    : 'chromium')
const dir = mkdtempSync(join(tmpdir(), 'zeroin-art-'))
async function bundle(file) {
  return (
    await build({
      entryPoints: [file],
      write: false,
      bundle: true,
      loader: { '.png': 'dataurl', '.woff2': 'dataurl' },
    })
  ).outputFiles[0].text
}
try {
  const css = (await bundle('extension/style.css')) + (await bundle('extension/result.css'))
  const js = await bundle('scripts/readme-scenes.js')
  const scenes = {
    'zeroin-preview': [960, 640],
    welcome: [448, 640],
    report: [448, 640],
    activity: [448, 640],
    'block-first': [448, 640],
    'block-domain': [448, 640],
    detour: [448, 640],
    results: [448, 640],
  }
  for (const [name, [w, h]] of Object.entries(scenes)) {
    const page = join(dir, name + '.html'),
      pdf = join(dir, name + '.pdf')
    writeFileSync(
      page,
      `<!doctype html><meta charset="utf-8"><style>${css}
@page{size:${w}px ${h}px;margin:0}
html,body{width:${w}px;height:${h}px;min-height:0;padding:0;overflow:hidden;print-color-adjust:exact;-webkit-print-color-adjust:exact}
.window{width:400px}
.settings.scroll{max-height:450px}
*{animation:none!important;transition:none!important}
</style><body data-scene="${name}"><div class="window"><main id="app"></main></div><script>${js}</script></body>`,
    )
    execFileSync(
      chrome,
      [
        '--headless',
        '--disable-gpu',
        '--disable-background-networking',
        '--no-first-run',
        '--no-default-browser-check',
        '--user-data-dir=' + dir + '/profile',
        '--no-pdf-header-footer',
        '--print-to-pdf=' + pdf,
        '--virtual-time-budget=300',
        '--window-size=' + w + ',' + h,
        pathToFileURL(page).href,
      ],
      { timeout: 25000, stdio: 'pipe' },
    )
    execFileSync('pdftocairo', ['-png', '-singlefile', '-r', '288', pdf, resolve('docs', name)])
    // Render at the display density directly to keep pixel edges sharp.
    if (name !== 'results') {
      const preview = join(dir, name + '-inline')
      const dpi = name === 'zeroin-preview' ? '192' : '144'
      execFileSync('pdftocairo', ['-png', '-singlefile', '-r', dpi, pdf, preview])
      execFileSync('cwebp', [
        '-quiet',
        '-q',
        '90',
        '-sharp_yuv',
        '-m',
        '6',
        preview + '.png',
        '-o',
        resolve('docs', name + '.webp'),
      ])
    }
    console.log(name)
  }
} finally {
  rmSync(dir, { recursive: true, force: true })
}
