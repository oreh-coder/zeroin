import { readVideo } from './lib/video.js'
import {
  restoreState,
  deadline,
  passUntil,
  allowRestricted,
  gateShown,
  prune,
  tick,
  remaining,
  command,
  describe,
  visit,
  resolveCheck,
  decide,
  away,
} from './lib/state.js'
import { skippedTab } from './lib/activity.js'
import { showGate } from './lib/gate.js'

// Only the service worker writes the shared state. Never hold this queue
// while waiting for an AI response or for a response to the prompt.
let queue = Promise.resolve()
let data
const run = (fn) => {
  const job = queue.then(async () => {
    const boot = !data
    if (boot) data = restoreState((await chrome.storage.local.get('state')).state)
    const oldSchedule = scheduleKey(data.active)
    const before = JSON.stringify(data)
    const s = data.active
    const page = s?.page && { ...s.page }
    const expired = tick(data)
    prune(data)
    try {
      await fn(data)
    } finally {
      if (before !== JSON.stringify(data)) {
        await chrome.storage.local.set({ state: data })
        const next = data.active
        if (
          page?.shown &&
          (page.token !== next?.page?.token || next.paused || next.away || next.page.choice)
        ) {
          sendPage(page, {
            action: 'hide',
            resume: !next || !!next.paused || ['correct', 'keep'].includes(next.page?.choice),
          })
        }
        if (!boot && oldSchedule !== scheduleKey(next)) await schedule(next)
        if (!next || next.paused) stopEngine()
        if (expired && data.settings.notify) notify()
        if (s && !next && data.recap) {
          await chrome.tabs.create({ url: 'result.html' }).catch(() => {})
        }
      }
    }
    if (boot) await schedule(data.active)
    return structuredClone(data)
  })
  queue = job.catch((error) => console.warn('zeroin:', error.message))
  return job
}
const sendPage = (p, msg) =>
  chrome.tabs.sendMessage(p.tabId, { ...msg, token: p.token }, { frameId: 0 }).catch(() => {})
const notify = () =>
  chrome.notifications
    .create('ended', {
      type: 'basic',
      iconUrl: 'assets/zero128.png',
      title: 'Focus session complete',
      message: 'Take a break. Open zeroin to see your session.',
    })
    .catch(() => {})
async function badge(s) {
  const drifting = s && !s.paused && s.mode === 'drift'
  const text = !s ? '' : s.paused ? 'Ⅱ' : drifting ? '!' : String(Math.ceil(remaining(s) / 60000))
  await chrome.action.setBadgeText({ text })
  await chrome.action.setBadgeBackgroundColor({
    color: drifting ? '#b5233b' : s?.paused ? '#785466' : '#c02c65',
  })
  const status = !s
    ? 'Focus timer'
    : s.paused
      ? 'Paused'
      : drifting
        ? 'Off task · Timer paused'
        : text + ' min left'
  await chrome.action.setTitle({ title: 'zeroin · ' + status })
}
function scheduleKey(s) {
  return s ? JSON.stringify([s.id, s.mode, s.paused, deadline(s), s.passes]) : ''
}
async function schedule(s) {
  await Promise.all(['finish', 'badge', 'pass'].map((name) => chrome.alarms.clear(name)))
  if (s && !s.paused) {
    const end = deadline(s)
    if (end !== null) await chrome.alarms.create('finish', { when: end })
    const pass = Math.min(...Object.values(s.passes))
    if (Number.isFinite(pass)) await chrome.alarms.create('pass', { when: pass })
    await chrome.alarms.create('badge', { periodInMinutes: 1 })
  }
  await badge(s)
}

let engineQueue = Promise.resolve()
function engineOpen(open) {
  const job = engineQueue.then(async () => {
    const exists =
      (await chrome.runtime.getContexts({ contextTypes: ['OFFSCREEN_DOCUMENT'] })).length > 0
    if (open && !exists)
      await chrome.offscreen.createDocument({
        url: 'engine.html',
        reasons: ['WORKERS'],
        justification:
          'Run a local title-check worker in parallel with on-device Gemini Nano for the active timer.',
      })
    if (!open && exists) await chrome.offscreen.closeDocument()
  })
  engineQueue = job.catch(() => {})
  return job
}
const stopEngine = () => engineOpen(false).catch(() => {})
async function engine(message) {
  await engineOpen(true)
  return chrome.runtime.sendMessage({ ...message, to: 'engine' })
}
const inflight = new Set()
async function analyze(s, info, ai, label) {
  const id = s.page.token
  if (inflight.has(id)) return
  inflight.add(id)
  const input = { task: s.task, site: info.site, title: info.title, short: info.short }
  let result, timer
  try {
    if (ai && info.videoId) {
      const metadata = await Promise.race([
        chrome.scripting
          .executeScript({
            target: { tabId: info.tabId },
            injectImmediately: true,
            func: readVideo,
            args: [info.videoId],
          })
          .then((rows) => rows[0]?.result)
          .catch(() => null),
        new Promise((resolve) => setTimeout(() => resolve(null), 220)),
      ])
      if (metadata) input.video = metadata
      if (data.active?.page?.token !== id) return
    }
    result = await Promise.race([
      engine({ action: 'check', id, input, ai, label }),
      new Promise((resolve) => {
        timer = setTimeout(() => resolve({ source: 'labels', reason: 'timeout' }), 3100)
      }),
    ])
  } catch {
    /* Fallback also covers a failed offscreen launch. */
  } finally {
    clearTimeout(timer)
    inflight.delete(id)
  }
  result ??= { source: 'labels', verdict: null, reason: 'error' }
  await run(async (state) => {
    const current = state.active
    if (current?.page?.token !== id || current.away || current.paused) return
    if (state.settings.ai !== ai) {
      refresh()
      return
    }
    const valid = await matches(current)
    if (!valid) {
      refresh()
      return
    }
    if (resolveCheck(state, id, result) && current.page.verdict === false) await intervene(state)
  })
}
let recovery
function retryFocus() {
  if (recovery) return
  recovery = setTimeout(() => {
    recovery = null
    if (data?.active?.away && !data.active.paused) run(observe)
  }, 1200)
}
async function foreground() {
  const win = await chrome.windows.getLastFocused()
  if (win.incognito || win.state === 'minimized') return null
  const [tab] = await chrome.tabs.query({ active: true, windowId: win.id })
  if (!tab || tab.incognito) return null
  if (win.focused) return tab
  // On macOS the toolbar popup can take native focus from its parent.
  const popups = await chrome.runtime.getContexts({ contextTypes: ['POPUP'] })
  if (popups.some((p) => p.windowId === win.id || p.windowId === -1)) return tab
  if (!/^https?:/.test(tab.url)) return null
  const probe = await chrome.scripting
    .executeScript({
      target: { tabId: tab.id },
      injectImmediately: true,
      func: () => document.visibilityState === 'visible' && document.hasFocus(),
    })
    .catch(() => [])
  return probe[0]?.result ? tab : null
}
async function matches(s) {
  const info = await describe(await foreground(), s, data.blockFirst)
  const p = s.page
  return info && info.tabId === p.tabId && info.key === p.key && info.titleKey === p.titleKey
}
let art
async function intervene({ active: s, settings }) {
  const p = s.page
  if (!p || p.shown || p.choice || p.verdict !== false || passUntil(s) || remaining(s) === 0) return
  try {
    art ??=
      'data:image/png;base64,' +
      btoa(String.fromCharCode(...new Uint8Array(await (await fetch('assets/dusk.png')).arrayBuffer())))
    if (!(await matches(s))) {
      refresh()
      return
    }
    const result = await chrome.scripting.executeScript({
      target: { tabId: p.tabId },
      injectImmediately: true,
      func: showGate,
      args: [
        {
          token: p.token,
          task: s.task,
          remainingMs: remaining(s),
          site: p.site,
          source: p.source,
          art,
          nudge: settings.nudges ? s.nudge : '',
        },
      ],
    })
    if (result[0]?.result) {
      gateShown(s)
      return
    }
  } catch {
    // An immediate injection can race a document replacement.
  }
  const tab = await chrome.tabs.get(p.tabId).catch(() => null)
  if (!tab || tab.status === 'loading' || !(await matches(s))) {
    refresh()
    return
  }
  allowRestricted(s)
}
// Nudge generation never delays a page verdict or either button.
function prepareModel(state) {
  const s = state.active
  if (!s || s.paused || !state.settings.ai) return
  engine({ action: 'warm' }).catch(() => {})
  if (!state.settings.nudges || s.nudge) return
  engine({ action: 'nudge', task: s.task })
    .then((text) => {
      if (!text) return
      return run((current) => {
        if (current.active?.id !== s.id || !current.settings.ai || !current.settings.nudges) return
        current.active.nudge = text
        const p = current.active.page
        if (p?.shown) sendPage(p, { action: 'line', text })
      })
    })
    .catch(() => {})
}
async function observe(state, defer = false) {
  const s = state.active
  if (!s || s.paused) return
  const tab = await foreground()
  if (!tab) {
    if (!s.away) away(s)
    retryFocus()
    return
  }
  if (defer && !tab.url && tab.status === 'loading') return
  const info = await describe(tab, s, state.blockFirst)
  visit(state, info, Date.now(), { skip: info ? null : skippedTab(tab), defer })
  if (!info || (defer && s.page.source !== 'domain')) return
  const p = s.page
  if (p.source === 'pending') {
    if (tab.status === 'loading' && !info.title) return
    analyze(structuredClone(s), info, state.settings.ai, state.labels[info.site]).catch(() => {})
  } else if (p.verdict === false && !p.choice && !p.shown) await intervene(state)
}
let debounce, batchStart
function refresh(delay = 250, track = false) {
  if (data && (!data.active || data.active.paused)) return
  // Record a foreground change now, but wait for a stable title before asking AI.
  if (track) run((state) => observe(state, true))
  batchStart ??= Date.now()
  clearTimeout(debounce)
  debounce = setTimeout(
    () => {
      debounce = null
      batchStart = null
      run(observe)
    },
    Math.min(delay, Math.max(0, batchStart + 600 - Date.now())),
  )
}
async function handle(state, msg, sender) {
  if (msg.action === 'decide') {
    const s = state.active,
      p = s?.page
    if (
      !p ||
      sender.tab?.id !== p.tabId ||
      sender.frameId !== 0 ||
      p.token !== msg.token ||
      s.paused ||
      !(await matches(s))
    )
      throw new Error('This page changed. Try again.')
    if (!decide(state, msg.token, msg.choice)) throw new Error('This check has ended.')
    if (msg.choice === 'close') {
      try {
        const tabs = await chrome.tabs.query({ windowId: sender.tab.windowId })
        if (tabs.length === 1) await chrome.tabs.create({ windowId: sender.tab.windowId, active: false })
        await chrome.tabs.remove(p.tabId)
        visit(state, null)
        await observe(state)
      } catch {
        p.choice = null
        gateShown(s)
        throw new Error('Chrome couldn’t close this tab.')
      }
    }
    return
  }
  if (!sender.url?.startsWith(chrome.runtime.getURL(''))) throw new Error('Extension page required.')
  if (msg.action === 'get') {
    if (!debounce || state.active?.away) await observe(state)
    return
  }
  command(state, msg)
  const s = state.active
  if (!s || s.paused) {
    if (s?.page) s.page.shown = false
    return
  }
  if (msg.action === 'label' && s.page?.site === msg.host && s.page.source === 'labels') {
    s.page.titleKey = null
    await observe(state)
  }
  if (msg.action === 'blockDomain') await observe(state)
  if (msg.action === 'start' || msg.action === 'toggle' || msg.name === 'ai' || msg.name === 'nudges') {
    prepareModel(state)
    await observe(state)
  }
}

chrome.runtime.onMessage.addListener((msg, sender, reply) => {
  if (msg.to === 'engine' || sender.id !== chrome.runtime.id) return
  run((state) => handle(state, msg, sender)).then(
    (state) => reply(msg.action === 'decide' ? { ok: true } : { state }),
    (error) => reply({ error: error.message }),
  )
  return true
})
chrome.tabs.onActivated.addListener(() => refresh(250, true))
chrome.windows.onFocusChanged.addListener((id) =>
  id === chrome.windows.WINDOW_ID_NONE ? refresh(250) : refresh(250, true),
)
chrome.tabs.onUpdated.addListener((id, change, tab) => {
  if (
    (data && !data.active) ||
    !tab.active ||
    (!change.url && !Object.hasOwn(change, 'title') && !change.status && !change.audible)
  )
    return
  if (
    !change.url &&
    !change.status &&
    data?.active?.page?.tabId === id &&
    data.active.page.titleKey === 'domain'
  )
    return
  if (change.status === 'loading' && !change.url) {
    run((state) => {
      const p = state.active?.page
      if (p?.tabId === id) p.shown = false
    })
  }
  refresh(250, true)
})
chrome.tabs.onRemoved.addListener((id) => {
  if (!data || data.active?.page?.tabId === id) refresh(40)
  if (!data || data.active)
    run((state) => {
      if (!state.active) return
      for (const key of Object.keys(state.active.passes))
        if (key.startsWith(id + '|')) delete state.active.passes[key]
    })
})
chrome.alarms.onAlarm.addListener((alarm) => {
  if (!['badge', 'pass', 'finish'].includes(alarm.name)) return
  run(async (state) => {
    await badge(state.active)
    if (!debounce) await observe(state)
    if (alarm.name === 'finish' && deadline(state.active)) await schedule(state.active)
  })
})
chrome.commands.onCommand.addListener((key) => {
  if (key === 'pause-resume')
    run((state) => handle(state, { action: 'toggle' }, { url: chrome.runtime.getURL('popup.html') }))
})
async function restore(state) {
  await chrome.storage.local.setAccessLevel({ accessLevel: 'TRUSTED_CONTEXTS' })
  if (state.active?.page) state.active.page.shown = false
  await schedule(state.active)
  prepareModel(state)
  await observe(state)
}
chrome.runtime.onInstalled.addListener(() => run(restore))
chrome.runtime.onStartup.addListener(() => run(restore))
