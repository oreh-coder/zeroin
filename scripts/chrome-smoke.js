// Isolated MV3 self-test. A disposable copy adds its own local fixture page,
// without opening a debugging port or using anyone's existing browser profile.
import { cp, writeFile, appendFile, readFile, mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createServer } from 'node:http'
import { spawn } from 'node:child_process'
import { once } from 'node:events'

const executable = process.env.CHROME_BIN
if (!executable) throw new Error('Set CHROME_BIN to a Chrome for Testing executable.')
const mock = process.env.TEST_MODEL === 'mock'
const waitForPass = process.env.TEST_PASS === '1'
const expiry = process.env.TEST_EXPIRY === '1'
const root = await mkdtemp(join(tmpdir(), 'zeroin-check-'))
const build = join(root, 'extension')
let done
const result = new Promise((r) => {
  done = r
})
const server = createServer(async (req, res) => {
  if (process.env.DEBUG) console.log(req.method, req.url)
  if (req.url === '/result' && req.method === 'POST') {
    let body = ''
    for await (const chunk of req) body += chunk
    res.end('ok')
    done(JSON.parse(body))
  } else {
    res.writeHead(200, { 'Content-Type': 'text/html' })
    res.end('<!doctype html><title>The essence of calculus - YouTube</title><p>Local study fixture</p>')
  }
})
server.listen(0, '127.0.0.1')
await once(server, 'listening')
const base = 'http://127.0.0.1:' + server.address().port
await cp('extension', build, { recursive: true })
if (mock) {
  // Only the disposable copy gets a deterministic model. Never distribute this stub.
  await appendFile(
    join(build, 'engine.js'),
    `
  Object.defineProperty(globalThis,'LanguageModel',{value:{
    availability:async()=>'available',
    create:async()=>({
     clone:async()=>({prompt:async text=>JSON.stringify(JSON.parse(text).title.includes('calculus')?'on_task':'off_task'),destroy(){}}),
     prompt:async()=>'Ready to return to your task?',destroy(){}
    })
  }})
  `,
  )
}
const manifest = JSON.parse(await readFile(join(build, 'manifest.json'), 'utf8'))
// Only the second temporary profile has pre-granted history, with synthetic visits.
if (process.env.TEST_HISTORY === '1') {
  manifest.permissions.push('history')
  delete manifest.optional_permissions
}
manifest.content_security_policy.extension_pages =
  manifest.content_security_policy.extension_pages.replace(
    "connect-src 'self'",
    "connect-src 'self' " + base,
  )
await writeFile(join(build, 'manifest.json'), JSON.stringify(manifest))
await appendFile(
  join(build, 'background.js'),
  "\nchrome.runtime.onInstalled.addListener(()=>chrome.tabs.create({url:'verify.html'}))",
)
await writeFile(
  join(build, 'verify.html'),
  '<!doctype html><script type="module" src="verify.js"></script>',
)
await writeFile(
  join(build, 'verify.js'),
  "const base='" +
    base +
    "',expiry=" +
    expiry +
    ', mock=' +
    mock +
    ',waitForPass=' +
    waitForPass +
    '\n' +
    (await readFile('tests/fixture.chrome', 'utf8')),
)
if (process.env.DEBUG) console.log(root)
const child = spawn(
  executable,
  [
    '--headless=new',
    // The headless default screen is 800x600 and caps toolbar popups at 498px high.
    '--screen-info={1440x950}',
    '--use-mock-keychain',
    '--disable-background-timer-throttling',
    '--no-first-run',
    '--no-default-browser-check',
    '--disable-background-networking',
    '--enable-logging=stderr',
    '--user-data-dir=' + join(root, 'test-profile'),
    '--disable-extensions-except=' + build,
    '--load-extension=' + build,
    'about:blank',
  ],
  { stdio: ['ignore', 'ignore', 'pipe'] },
)
let logs = ''
child.stderr.on('data', (d) => {
  if (process.env.DEBUG) console.log(d.toString())
  logs = (logs + d).slice(-6000)
})
const timer = setTimeout(
  () => done({ error: 'Chrome fixture timed out.' }),
  (expiry ? 95000 : 26000) + (waitForPass ? 310000 : 0),
)
child.on('error', (e) => done({ error: e.message }))
try {
  const report = await result
  console.log(report)
  if (report.error) {
    console.error(logs)
    process.exitCode = 1
  }
} finally {
  clearTimeout(timer)
  server.close()
  child.kill()
  if (child.exitCode === null)
    await Promise.race([once(child, 'close'), new Promise((r) => setTimeout(r, 1000))])
  await rm(root, { recursive: true, force: true, maxRetries: 5 })
}
