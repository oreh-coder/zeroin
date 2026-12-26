import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import { resolve, extname, sep } from 'node:path'
const root = process.cwd(),
  port = Number(process.env.PORT || 5173)
const mime = {
  '.js': 'text/javascript',
  '.html': 'text/html',
  '.png': 'image/png',
  '.woff2': 'font/woff2',
  '.css': 'text/css',
}
createServer(async (req, res) => {
  try {
    const url = new URL(req.url, 'http://localhost')
    const file = resolve(root, '.' + (url.pathname === '/' ? '/index.html' : url.pathname))
    const type = mime[extname(file)]
    if (!file.startsWith(root + sep) || !type) throw new Error()
    const data = await readFile(file)
    res.writeHead(200, { 'Content-Type': type, 'Cache-Control': 'no-store' })
    res.end(data)
  } catch {
    res.writeHead(404)
    res.end('Not found')
  }
}).listen(port, '127.0.0.1', () => console.log('Preview at http://127.0.0.1:' + port))
