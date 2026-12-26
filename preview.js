import { mount } from './extension/lib/ui.js'
import {
  restoreState,
  passUntil,
  remaining,
  command,
  tick,
  prune,
  visit,
  describe,
  resolveCheck,
  decide,
  gateShown,
} from './extension/lib/state.js'
import { showGate } from './extension/lib/gate.js'
import { icon } from './extension/lib/icons.js'
import { skippedTab } from './extension/lib/activity.js'

const bundle = typeof DEMO_BUNDLE === 'undefined' ? null : DEMO_BUNDLE
const key = 'zeroin-preview-v1'
const data = restoreState(JSON.parse(localStorage.getItem(key) || 'null'))
prune(data)
let update,
  selected = null,
  currentSession,
  shown,
  alarm,
  previous = 0,
  shortIndex = 0
const math = (task) => /\b(math|calculus|algebra)\b/i.test(task)
function save() {
  localStorage.setItem(key, JSON.stringify(data))
}
function page(i, s) {
  const lecture = math(s.task) ? 'The essence of calculus' : s.task + ' tutorial'
  return [
    { id: 1, title: lecture + ' - YouTube', url: 'https://www.youtube.com/watch?v=WUvTyaaNkzM' },
    {
      id: 2,
      title: 'Funny cat fails #shorts - YouTube',
      url: 'https://www.youtube.com/shorts/sample' + shortIndex,
    },
    { id: 3, title: s.task + ' - Google Docs', url: 'https://docs.google.com/document/d/sample' },
    { id: 4, title: 'Facebook', url: 'https://www.facebook.com/' },
    { id: 5, title: 'Messenger', url: 'https://www.messenger.com/' },
    { id: 6, title: 'New Tab', url: 'chrome://newtab/' },
  ][i]
}
function present() {
  clearTimeout(alarm)
  const s = data.active,
    p = s?.page
  if (!p || s.paused || p.verdict !== false) return
  const until = passUntil(s)
  if (until) {
    alarm = setTimeout(
      () => {
        prune(data)
        present()
        save()
        update(structuredClone(data))
      },
      Math.max(1, until - Date.now()),
    )
    return
  }
  if (p.choice) return
  gateShown(s)
  const token = p.token
  showGate(
    {
      token,
      task: s.task,
      remainingMs: remaining(s),
      site: p.site,
      source: p.source,
      art: bundle?.art ?? 'extension/assets/dusk.png',
    },
    async (choice) => {
      if (!decide(data, token, choice)) return
      if (choice === 'close') await navigate(previous === selected ? 5 : previous)
      else {
        present()
        save()
        update(structuredClone(data))
      }
    },
  )
}
async function navigate(i, recheck = false) {
  const s = data.active
  if (!s || s.paused || tick(data)) return
  if (!recheck && i === 1 && selected === 1) shortIndex++
  if (i !== selected && selected !== null && !s.page?.choice) previous = selected
  selected = i
  const tab = page(i, s)
  const info = await describe(tab, s, data.blockFirst)
  if (data.active !== s || selected !== i) return
  if (visit(data, info, Date.now(), { skip: info ? null : skippedTab(tab) })) {
    // These are controlled examples for the offline walkthrough.
    const verdict = i === 1 ? false : i >= 3 ? null : true
    resolveCheck(data, s.page.token, { verdict, source: 'rules' })
  }
  present()
  save()
  update?.(structuredClone(data))
}
const sim = document.getElementById('sim')
sim.addEventListener('click', (event) => {
  const action = event.target.closest('[data-page]')
  if (action) navigate(Number(action.dataset.page))
})
mount({
  preview: true,
  logo: bundle?.logo ?? 'extension/assets/zero48.png',
  async send(msg) {
    tick(data)
    prune(data)
    if (msg.action !== 'get') command(data, msg)
    if (msg.action === 'toggle' || msg.action === 'finish') present()
    if (msg.action === 'start') {
      selected = 0
      previous = 5
      shortIndex = 0
      await navigate(0)
    }
    if (
      data.active &&
      selected !== null &&
      (msg.action === 'blockDomain' ||
        msg.action === 'toggle' ||
        msg.name === 'ai' ||
        msg.action === 'label')
    )
      await navigate(selected, true)
    save()
    return structuredClone(data)
  },
  listen(fn) {
    update = fn
    present()
  },
  async availability() {
    return 'unavailable'
  },
  async hasHistory() {
    return true
  },
  async requestHistory() {
    return true
  },
  async scan() {
    return {
      rows: [
        ['youtube.com', 128],
        ['instagram.com', 86],
        ['reddit.com', 67],
        ['docs.google.com', 49],
        ['netflix.com', 38],
        ['tiktok.com', 33],
        ['wikipedia.org', 19],
        ['instructure.com', 12],
      ].map(([host, visits]) => ({ host, visits })),
    }
  },
  lab() {
    const url = bundle
      ? URL.createObjectURL(new Blob([bundle.lab], { type: 'text/html' }))
      : 'extension/lab.html'
    window.open(url, '_blank', 'noopener')
    if (bundle) setTimeout(() => URL.revokeObjectURL(url), 30000)
  },
  changed(state, view) {
    const s = state.active
    const show = view === 'timer' && !!s && !s.paused
    sim.hidden = !show
    if (!show) {
      shown = null
      return
    }
    if (currentSession !== s.id) {
      currentSession = s.id
      selected = (s.page?.tabId ?? s.skip?.tabId ?? 1) - 1
    }
    if (shown === selected) return
    shown = selected
    sim.innerHTML = `<div class="demo-title">${icon('sparkle', 17)} Try a page · Demo</div><div class="choices">${[math(s.task) ? 'Calculus lecture' : 'Related tutorial', selected === 1 ? 'Next Short' : 'Funny Short', math(s.task) ? 'Math notes' : 'Task notes', 'Facebook', 'Messenger', 'New tab'].map((title, i) => `<button data-page="${i}" aria-pressed="${selected === i}">${title}</button>`).join('')}</div>`
  },
})
