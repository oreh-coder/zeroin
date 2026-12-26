import { youtubeId } from './video.js'
import { normalizeSite } from './history.js'
import { startRow, endPending, updateRow } from './activity.js'
import { defaultBlocks, matchesDomain, parseDomain } from './domains.js'

export const labels = ['Other', 'Work', 'Study', 'Mixed', 'Entertainment']
export const PASS_MS = 5 * 60_000
export const initial = () => ({
  seenReport: false,
  settings: { ai: true, nudges: true, notify: true, minutes: 25 },
  active: null,
  recap: null,
  labels: {},
  blockFirst: [...defaultBlocks],
})

// Older installs stored a wall-clock deadline. Carry the unused portion forward.
export function restoreState(saved, now = Date.now()) {
  const state = saved ?? initial()
  state.blockFirst ??= [...defaultBlocks]
  const s = state.active
  if (s) s.activity ??= []
  if (s && !s.mode) {
    const left = Math.max(0, s.end - (s.paused ?? now))
    Object.assign(s, {
      mode: 'focus',
      since: now,
      verdicts: {},
      passes: {},
      page: null,
      away: false,
      time: { focused: Math.max(0, s.minutes * 60000 - left), drifted: s.time.drifted },
    })
    delete s.end
  }
  return state
}
export function totals(s, now = Date.now()) {
  const elapsed = s.paused ? 0 : Math.max(0, now - s.since)
  const planned = s.minutes * 60_000
  const focused = Math.min(planned, s.time.focused + (s.mode === 'focus' ? elapsed : 0))
  const drifted = s.time.drifted + (s.mode === 'drift' ? elapsed : 0)
  return { focused, drifted, left: planned - focused }
}
export const remaining = (s, now = Date.now()) => totals(s, now).left
export function deadline(s) {
  return s && !s.paused && s.mode === 'focus' ? s.since + s.minutes * 60_000 - s.time.focused : null
}
function settle(s, now) {
  const { focused, drifted } = totals(s, now)
  s.time = { focused, drifted }
  s.since = now
}
function setMode(s, mode, now) {
  if (s.mode === mode) return
  settle(s, now)
  if (mode === 'drift') s.counts.drifts++
  s.mode = mode
}
export function finish(state, now = Date.now()) {
  const s = state.active
  if (!s) return
  const { focused, drifted, left } = totals(s, now)
  endPending(s, 'ended')
  state.recap = {
    activity: s.activity,
    task: s.task,
    minutes: s.minutes,
    focused,
    drifted,
    completed: left === 0,
    ended: Math.min(now, deadline(s) ?? now),
    ...s.counts,
  }
  state.active = null
}
export function tick(state, now = Date.now()) {
  if (!state.active || remaining(state.active, now) > 0) return false
  finish(state, now)
  return true
}
const passKey = (p) => p.tabId + '|' + p.site
export function passUntil(s, p = s.page, now = Date.now()) {
  const until = p && s.passes[passKey(p)]
  return until > now ? until : 0
}
export function prune(state, now = Date.now()) {
  const s = state.active
  if (s?.paused && s.paused < now - 86400000) finish(state, s.paused)
  if (state.recap?.ended < now - 86400000) state.recap = null
  if (!s) return
  for (const [key, until] of Object.entries(s.passes)) if (until <= now) delete s.passes[key]
  if (s.page?.choice === 'keep' && !passUntil(s, s.page, now)) {
    s.page.choice = null
    s.page.token = crypto.randomUUID()
    s.page.repeat = true
  }
}
export function command(state, msg, now = Date.now()) {
  const s = state.active
  switch (msg.action) {
    case 'start': {
      if (s) throw new Error('A session is already running.')
      const task = String(msg.task || '')
          .trim()
          .slice(0, 120),
        minutes = Number(msg.minutes)
      if (!task || !Number.isInteger(minutes) || minutes < 1 || minutes > 180)
        throw new Error('Enter a task and choose 1 to 180 minutes.')
      state.settings.minutes = minutes
      state.recap = null
      state.active = {
        id: crypto.randomUUID(),
        task,
        minutes,
        paused: null,
        mode: 'focus',
        counts: { visits: 0, drifts: 0, kept: 0 },
        page: null,
        time: { focused: 0, drifted: 0 },
        since: now,
        away: false,
        verdicts: {},
        passes: {},
        activity: [],
      }
      break
    }
    case 'toggle':
      if (!s) break
      settle(s, now)
      s.paused = s.paused ? null : now
      if (s.page) s.page.shown = false
      if (s.paused) interruptCheck(s, 'paused')
      break
    case 'finish':
      finish(state, now)
      break
    case 'seen':
      state.seenReport = true
      break
    case 'dismiss':
      state.recap = null
      break
    case 'clearActivity': {
      const session = s ?? state.recap
      if (session) session.activity = []
      break
    }
    case 'blockDomain': {
      const host = parseDomain(msg.host)
      if (!host) throw new Error('Enter a domain like example.com.')
      if (msg.remove) state.blockFirst = state.blockFirst.filter((d) => d !== host)
      else {
        if (state.blockFirst.includes(host)) throw new Error('This domain is already on the list.')
        state.blockFirst.push(host)
      }
      break
    }
    case 'label':
      if (
        !labels.includes(msg.label) ||
        !/^[a-z0-9.:-]{1,255}$/i.test(msg.host) ||
        msg.host in Object.prototype
      )
        break
      if (msg.reset) delete state.labels[msg.host]
      else state.labels[msg.host] = msg.label
      break
    case 'setting':
      if (['ai', 'nudges', 'notify'].includes(msg.name)) {
        state.settings[msg.name] = !!msg.value
        if (s && (msg.name === 'ai' || msg.name === 'nudges')) delete s.nudge
        if (s && msg.name === 'ai') {
          for (const [key, value] of Object.entries(s.verdicts))
            if (value.source !== 'user') delete s.verdicts[key]
          if (s.page && s.page.titleKey !== 'domain') s.page.titleKey = null
        }
      }
      break
    case 'clear':
      if (s) throw new Error('End your session before clearing data.')
      state.labels = {}
      state.recap = null
      break
    default:
      throw new Error('Unknown action.')
  }
}

// Persist session-specific identifiers, never the original URLs or titles.
async function fingerprint(text) {
  const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text))
  return Array.from(new Uint8Array(bytes).slice(0, 16), (v) => v.toString(16).padStart(2, '0')).join('')
}
export async function describe(tab, session, blockFirst = defaultBlocks) {
  if (!tab || tab.incognito || !/^https?:\/\//i.test(tab.url)) return null
  const u = new URL(tab.url)
  const site = normalizeSite(tab.url)
  if (!site || site === 'chromewebstore.google.com' || site in Object.prototype) return null
  // Decide from the host before touching tab.title. A URL fingerprint still
  // scopes a manual correction to this page, even when its title changes.
  const domainOnly = matchesDomain(u.hostname.replace(/\.$/, ''), blockFirst)
  if (site === 'youtube.com' && u.pathname === '/watch')
    u.search = '?v=' + encodeURIComponent(u.searchParams.get('v') || '')
  for (const key of [...u.searchParams.keys()])
    if (/^(utm_|fbclid|gclid)/.test(key)) u.searchParams.delete(key)
  u.hash = ''
  if (domainOnly) {
    return {
      tabId: tab.id,
      site,
      domainOnly,
      key: await fingerprint(session.id + u.href),
      titleKey: 'domain',
    }
  }
  const title = (tab.title || '')
    .replace(/^\(\d+\)\s*/, '')
    .trim()
    .slice(0, 320)
  const [key, titleKey] = await Promise.all([
    fingerprint(session.id + u.href),
    fingerprint(session.id + title),
  ])
  return {
    tabId: tab.id,
    key,
    titleKey,
    site,
    domainOnly,
    title,
    videoId: youtubeId(u),
    short: site === 'youtube.com' && u.pathname.startsWith('/shorts/'),
  }
}
const verdictKey = (p) => p.key + '|' + p.titleKey
function interruptCheck(s, reason) {
  endPending(s, reason)
  if (s.page?.source === 'pending') {
    // Discard late results even after a quick pause and resume.
    s.page.token = crypto.randomUUID()
    s.page.titleKey = null
  }
}
export function visit(state, info, now = Date.now(), { skip, defer = false } = {}) {
  const s = state.active
  if (!s || s.paused) return false
  s.away = false
  if (!info) {
    endPending(s, 'changed')
    if (skip && (skip.tabId !== s.skip?.tabId || skip.reason !== s.skip?.reason))
      startRow(s, 'Chrome', 'skipped', skip.reason)
    s.skip = skip ?? null
    s.page = null
    setMode(s, 'focus', now)
    return false
  }
  s.skip = null
  const { tabId, key, titleKey, site } = info
  if (s.page?.key !== key || s.page.tabId !== tabId) {
    endPending(s, 'changed')
    s.page = { tabId, key, site }
    s.counts.visits++
  }
  const p = s.page
  if (p.titleKey === titleKey) {
    if (p.verdict !== null) setMode(s, p.verdict ? 'focus' : 'drift', now)
    else if (!defer) resolveSaved(state, now)
    return false
  }
  // A loading tab can announce several titles for the same navigation.
  if (p.source !== 'pending' || s.activity[0]?.outcome !== 'checking') startRow(s, site)
  Object.assign(p, {
    titleKey,
    token: crypto.randomUUID(),
    source: 'pending',
    verdict: null,
    choice: null,
    shown: false,
    repeat: false,
    reason: null,
  })
  if (info.domainOnly) {
    const correction = s.verdicts[verdictKey(p)]
    resolveCheck(
      state,
      p.token,
      correction?.source === 'user' ? correction : { source: 'domain', verdict: false },
      now,
    )
    return false
  }
  return !defer && !resolveSaved(state, now)
}
function resolveSaved(state, now) {
  const p = state.active.page
  const saved = state.active.verdicts[verdictKey(p)]
  return saved && resolveCheck(state, p.token, { ...saved, reason: 'cached' }, now)
}
export function resolveCheck(state, token, result, now = Date.now()) {
  const s = state.active,
    p = s?.page
  if (!p || s.paused || s.away || p.token !== token || p.source !== 'pending') return false
  const certain = typeof result.verdict === 'boolean' && result.source !== 'labels'
  // A site label can be edited while the offscreen worker is checking the title.
  const freshLabel = result.source === 'labels' && result.label === (state.labels[p.site] ?? null)
  const verdict =
    certain || (freshLabel && typeof result.verdict === 'boolean')
      ? result.verdict
      : labelAllows(p.site, state.labels)
  const source = certain ? result.source : 'labels'
  if (certain && source !== 'domain') s.verdicts[verdictKey(p)] = { verdict, source }
  Object.assign(p, {
    checked: now,
    startedDrift: s.mode === 'focus' && !verdict,
    verdict,
    source,
    reason: result.reason ?? null,
    choice: !verdict && passUntil(s, p, now) ? 'keep' : null,
  })
  if (verdict) updateRow(s, source === 'user' ? 'corrected' : 'allowed', p.reason)
  else if (p.choice === 'keep') updateRow(s, 'kept', 'pass')
  setMode(s, verdict ? 'focus' : 'drift', now)
  return true
}
// Only claim a block once the dialog has actually appeared.
export function gateShown(s) {
  const p = s.page
  if (!p || p.verdict !== false || p.choice || s.paused || s.away) return
  if (p.repeat) startRow(s, p.site)
  p.repeat = false
  p.shown = true
  updateRow(s, 'blocked', p.reason)
}
const blockedByDefault = new Set([
  'facebook.com',
  'instagram.com',
  'tiktok.com',
  'twitter.com',
  'x.com',
  'reddit.com',
  'netflix.com',
])
export function labelAllows(site, labels) {
  return Object.hasOwn(labels, site) ? labels[site] !== 'Entertainment' : !blockedByDefault.has(site)
}
export function allowRestricted(s, now = Date.now()) {
  const p = s.page
  if (!p || p.verdict !== false) return
  undoDrift(s, now)
  if (p.repeat) startRow(s, p.site)
  updateRow(s, 'skipped', 'restricted')
  Object.assign(p, { verdict: true, source: 'restricted', shown: false })
}
function undoDrift(s, now) {
  if (s.mode !== 'drift') return
  const p = s.page
  if (p.startedDrift) s.counts.drifts = Math.max(0, s.counts.drifts - 1)
  else settle(s, Math.max(s.since, p.checked))
  s.mode = 'focus'
  settle(s, now)
}
export function decide(state, token, choice, now = Date.now()) {
  const s = state.active,
    p = s?.page
  if (
    !p ||
    s.paused ||
    s.away ||
    p.token !== token ||
    p.choice ||
    p.verdict !== false ||
    !['keep', 'correct', 'close'].includes(choice)
  )
    return false
  if (choice === 'correct') {
    undoDrift(s, now)
    p.verdict = true
    p.source = 'user'
    s.verdicts[verdictKey(p)] = { verdict: true, source: 'user' }
    updateRow(s, 'corrected')
  } else if (choice === 'keep') {
    s.passes[passKey(p)] = now + PASS_MS
    s.counts.kept++
    updateRow(s, 'kept', p.reason)
  } else updateRow(s, 'blocked', 'closed')
  p.choice = choice
  p.shown = false
  return true
}
export function away(s, now = Date.now()) {
  if (s.paused) return
  interruptCheck(s, 'inactive')
  s.away = true
  if (s.page) s.page.shown = false
  setMode(s, 'focus', now)
}
