import { warm, classify, nudge } from './lib/model.js'

// Each page gets an independent model context. Run backup checks in parallel.
const worker = new Worker('rule-worker.js', { type: 'module' })
let controller
async function check({ id, input, ai, label }) {
  controller?.abort()
  controller = new AbortController()
  const signal = AbortSignal.any([controller.signal, AbortSignal.timeout(3000)])
  const backup = new Promise((resolve) => {
    const handle = (e) => {
      if (e.data.id !== id) return
      worker.removeEventListener('message', handle)
      resolve({ verdict: e.data.verdict, source: 'labels', label: label ?? null })
    }
    worker.addEventListener('message', handle)
    worker.postMessage({ id, site: input.site, label })
  })
  let reason = 'disabled'
  if (ai) {
    try {
      const verdict = await classify(input, signal)
      if (verdict !== null) return { verdict, source: 'nano' }
      reason = 'unsure'
    } catch (error) {
      reason =
        error.name === 'TimeoutError'
          ? 'timeout'
          : error.message === 'Model not ready'
            ? 'unavailable'
            : 'error'
    }
  }
  if (reason !== 'disabled' && reason !== 'unavailable') return { reason }
  return { ...(await backup), reason }
}
chrome.runtime.onMessage.addListener((msg, sender, reply) => {
  if (msg.to !== 'engine' || sender.id !== chrome.runtime.id || sender.tab) return
  if (msg.action === 'warm') {
    warm().catch(() => {})
    reply(true)
    return
  }
  const job = msg.action === 'nudge' ? nudge(msg.task, AbortSignal.timeout(5500)) : check(msg)
  job.then(reply, () => reply(null))
  return true
})
