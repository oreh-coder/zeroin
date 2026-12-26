// Self-contained for chrome.scripting.executeScript's isolated world.
// The preview uses the same UI with an in-memory action handler.
export async function showGate({ token, task, site, remainingMs, source, reason, art, nudge }, preview) {
  globalThis.__zeroinNotice?.()
  const runtime = preview ? null : chrome.runtime
  const slot = '__zeroinPrompt'
  if (globalThis[slot]?.token === token && globalThis[slot].host.isConnected) return true
  if (!document.documentElement) return false
  if (document.fullscreenElement) await document.exitFullscreen().catch(() => {})
  globalThis[slot]?.remove(false)
  const host = document.createElement('div')
  host.style.cssText =
    'all:initial!important;display:block!important;position:fixed!important;inset:0!important;pointer-events:none!important'
  const root = host.attachShadow({ mode: 'closed' })
  const el = (tag, parent, content, cls) => {
    const node = document.createElement(tag)
    if (content) node.textContent = content
    if (cls) node.className = cls
    parent.append(node)
    return node
  }
  el(
    'style',
    root,
    `
    *{box-sizing:border-box}
    dialog{border:2px solid #3b2331;background:#fffaf1;color:#3b2331;
      padding:0;border-radius:22px;pointer-events:auto;text-align:center;box-shadow:0 7px 0 #472338;
      width:min(400px,92vw);max-height:94vh;font:15px/1.45 "Rethink Sans VN",system-ui,sans-serif;margin:auto;overflow:auto;
      color-scheme:light}
    dialog::backdrop{background:rgba(52,18,43,.65);backdrop-filter:blur(8px)}
    section{padding:20px 24px 14px}
    img{width:100%;height:116px;object-fit:cover;object-position:center 76%;display:block;image-rendering:pixelated}
    h2{font-size:26px;font-weight:800;letter-spacing:-.025em;line-height:1.2;margin:10px 0}
    p{margin:0 auto 5px;color:#74525e;font-size:14px;overflow-wrap:anywhere}
    strong{color:#3b2331;display:block;font-size:18px;overflow-wrap:anywhere;margin:2px auto 10px}
    small{font-size:12px;color:#85445b;font-weight:650;overflow-wrap:anywhere}
    footer{display:flex;gap:10px;margin-top:16px}
    .meta{font-size:13px;margin-top:8px}
    button{flex:1;border:1.5px solid #e2cbd2;background:transparent;font:inherit;letter-spacing:-.005em;
      font-weight:650;color:inherit;cursor:pointer;min-height:46px;border-radius:12px;padding:6px}
    .close{color:white;background:#bf2d65;border-color:#a22252}
    .correct{border:0;font-size:13px;color:#941d4d;min-height:40px;margin-top:4px;text-decoration:underline;text-underline-offset:3px}
    button:hover{filter:brightness(.91);background-color:#ffe3ec}.close:hover{background:#a51e53}
    button:focus-visible{outline:3px solid #d63871;outline-offset:2px}
    @media(max-height:480px){img{display:none}}
  `,
  )
  const dialog = el('dialog', root)
  dialog.setAttribute('aria-labelledby', 'prompt-title')
  const image = el('img', dialog)
  image.alt = ''
  image.addEventListener('error', () => image.remove())
  image.src = art
  const section = el('section', dialog)
  const issue =
    source === 'unresolved' &&
    {
      timeout: ['Check timed out', 'Gemini Nano didn’t answer within 3 seconds.'],
      unsure: ['Unsure', 'Gemini Nano couldn’t tell from the page title.'],
      error: ['Check failed', 'The page check failed.'],
    }[reason]
  el(
    'small',
    section,
    'zeroin  ·  ' +
      (issue
        ? issue[0]
        : source === 'domain'
          ? 'Block first'
          : source === 'nano'
            ? 'Gemini Nano'
            : source === 'rules'
              ? 'Demo'
              : 'Site label') +
      '  ·  ' +
      site,
  )
  const title = el(
    'h2',
    section,
    issue ? 'Is this part of your task?' : nudge || 'Ready to get back to your task?',
  )
  title.id = 'prompt-title'
  el('p', section, 'You’re working on')
  el('strong', section, task)
  if (issue) el('p', section, issue[1])
  const sec = Math.ceil(remainingMs / 1000)
  const clock = [Math.floor(sec / 60), sec % 60].map((n) => String(n).padStart(2, '0')).join(':')
  el('p', section, 'Timer paused with ' + clock + ' left.')
  const row = el('footer', section)
  const close = el('button', row, 'Close tab', 'close')
  const keep = el('button', row, 'Keep visiting')
  el('p', section, 'Keep visiting applies only to this tab. Your timer stays paused.', 'meta')
  const correct = el('button', section, 'This is on task', 'correct')
  correct.title = 'Resume the timer and count this page as focused for this session.'
  const previous = document.activeElement
  document.documentElement.append(host)
  try {
    dialog.showModal()
  } catch {
    host.remove()
    return false
  }
  // Do not focus a destructive action just as the user may be pressing Enter.
  title.tabIndex = -1
  title.focus({ preventScroll: true })
  const paused = new Set()
  function stopMedia(media) {
    if (media instanceof HTMLMediaElement && !media.paused && !media.ended) {
      paused.add(media)
      media.pause()
    }
  }
  const onPlay = (event) => stopMedia(event.target)
  if (!preview) {
    document.querySelectorAll('audio,video').forEach(stopMedia)
    document.addEventListener('play', onPlay, true)
  }
  let ended = false,
    busy = false
  const timer = runtime
    ? setInterval(() => {
        if (!runtime.id) remove(true)
      }, 5000)
    : null
  function remove(resume) {
    if (ended) return
    ended = true
    clearInterval(timer)
    if (runtime?.id) runtime.onMessage.removeListener(receive)
    document.removeEventListener('play', onPlay, true)
    dialog.close()
    host.remove()
    delete globalThis[slot]
    if (resume) for (const media of paused) if (media.isConnected) media.play().catch(() => {})
    if (previous instanceof HTMLElement && previous.isConnected) previous.focus({ preventScroll: true })
  }
  const receive = (message, sender) => {
    if (message.token !== token || sender.id !== runtime.id) return
    if (message.action === 'hide') remove(message.resume)
    if (message.action === 'line' && message.text) title.textContent = message.text
  }
  runtime?.onMessage.addListener(receive)
  globalThis[slot] = { token, remove, host }
  async function handle(choice) {
    if (busy || ended) return
    busy = true
    try {
      const result = preview
        ? await preview(choice)
        : await runtime.sendMessage({ action: 'decide', token, choice })
      if (result?.error) {
        title.textContent = result.error
        return
      }
      remove(choice !== 'close')
    } catch {
      remove(true)
    } finally {
      busy = false
    }
  }
  for (const [button, choice] of [
    [close, 'close'],
    [keep, 'keep'],
    [correct, 'correct'],
  ]) {
    button.addEventListener('click', (e) => {
      if (e.isTrusted) handle(choice)
    })
  }
  dialog.addEventListener('cancel', (e) => {
    e.preventDefault()
    handle('keep')
  })
  return true
}

// Nonmodal reminder for an off-task return in a tab the user already allowed.
export function showNotice(site) {
  const slot = '__zeroinNotice'
  globalThis[slot]?.()
  if (!document.documentElement) return
  const host = document.createElement('div')
  host.style.cssText =
    'all:initial!important;position:fixed!important;top:16px!important;right:16px!important;z-index:2147483647!important'
  const root = host.attachShadow({ mode: 'closed' })
  const box = document.createElement('div')
  box.setAttribute('role', 'status')
  box.style.cssText =
    'display:flex;align-items:center;gap:14px;max-width:min(340px,80vw);padding:12px 16px;font:14px/1.4 "Rethink Sans VN",system-ui;color:#3b2331;background:#fffaf3;border:1px solid #e7adc3;border-radius:14px;box-shadow:0 5px 22px #38162930;overflow-wrap:anywhere'
  const text = document.createElement('span')
  text.textContent = 'zeroin · Timer paused on ' + site
  const close = document.createElement('button')
  close.style.cssText =
    'border:0;background:#ffe3ec;color:#941d4d;padding:8px;border-radius:8px;font:600 13px "Rethink Sans VN",system-ui;cursor:pointer'
  close.textContent = 'Dismiss'
  box.append(text, close)
  root.append(box)
  document.documentElement.append(host)
  const remove = () => {
    clearTimeout(timer)
    host.remove()
    delete globalThis[slot]
  }
  const timer = setTimeout(remove, 4000)
  close.onclick = remove
  globalThis[slot] = remove
}
