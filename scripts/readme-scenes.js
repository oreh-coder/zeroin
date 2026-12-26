// Render the production components with fixed, fictional session data.
import { mount } from '../extension/lib/ui.js'
import { initial, command, finish } from '../extension/lib/state.js'
import { showGate } from '../extension/lib/gate.js'
import logo from '../extension/assets/zero48.png'
import art from '../extension/assets/dusk.png'

async function render(scene) {
  const task = 'Finish calculus homework'
  if (scene === 'block-domain' || scene === 'detour') {
    const domain = scene === 'block-domain'
    await showGate(
      {
        token: scene,
        task,
        art,
        remainingMs: 762000,
        site: domain ? 'facebook.com' : 'youtube.com',
        source: domain ? 'domain' : 'rules',
      },
      () => {},
    )
    document.activeElement?.blur()
    return
  }
  const state = initial()
  state.seenReport = !['welcome', 'report'].includes(scene)
  if (scene === 'activity' || scene === 'results') {
    const now = Date.now()
    command(state, { action: 'start', task, minutes: 25 }, now)
    Object.assign(state.active, {
      page: { site: 'youtube.com', source: 'rules', verdict: true },
      activity: [
        { site: 'youtube.com', outcome: 'allowed', source: 'rules' },
        { site: 'facebook.com', outcome: 'kept', source: 'domain' },
        { site: 'docs.google.com', outcome: 'allowed', source: 'rules' },
      ],
      time: { focused: 738000, drifted: 120000 },
      counts: { visits: 3, drifts: 1, kept: 1 },
    })
    if (scene === 'results') finish(state, now + 762000)
  }
  await mount({
    logo,
    preview: true,
    listen() {},
    availability: async () => 'unavailable',
    hasHistory: async () => true,
    requestHistory: async () => true,
    scan: async () => ({
      rows: [
        ['youtube.com', 128],
        ['instagram.com', 86],
        ['reddit.com', 67],
        ['docs.google.com', 49],
        ['netflix.com', 38],
      ].map(([host, visits]) => ({ host, visits })),
    }),
    send: async (msg) => {
      if (msg.action !== 'get') command(state, msg)
      return structuredClone(state)
    },
  })
  if (scene === 'report') document.querySelector('[data-act="analyze"]').click()
  if (scene === 'block-first') document.querySelector('[data-act="settings"]').click()
  if (scene === 'zeroin-preview') {
    const field = document.querySelector('#task')
    field.value = task
    field.dispatchEvent(new Event('input', { bubbles: true }))
  }
}
render(document.body.dataset.scene)
