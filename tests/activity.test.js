import test from 'node:test'
import assert from 'node:assert/strict'
import { ACTIVITY_LIMIT, skippedTab } from '../extension/lib/activity.js'
import { matchesDomain, parseDomain } from '../extension/lib/domains.js'
import {
  allowRestricted,
  away,
  command,
  decide,
  describe,
  gateShown,
  initial,
  prune,
  resolveCheck,
  restoreState,
  visit,
} from '../extension/lib/state.js'

function start() {
  const state = initial()
  command(state, { action: 'start', task: 'study calculus', minutes: 25 }, 1000)
  return state
}
function page(host, path = '/private?message=secret', id = 1, title = 'Private title') {
  return { id, url: 'https://' + host + path, title }
}
const check = (state, tab) => describe(tab, state.active, state.blockFirst)

test('older installs get the two defaults once, preserving edits and ongoing sessions', () => {
  const state = start()
  delete state.blockFirst
  delete state.active.activity
  restoreState(state)
  assert.deepEqual(state.active.activity, [])
  assert.deepEqual(state.blockFirst, ['facebook.com', 'messenger.com'])
  for (const host of [...state.blockFirst]) command(state, { action: 'blockDomain', host, remove: true })
  assert.deepEqual(restoreState(state).blockFirst, [])
})

test('remove YouTube from the 1.4 preset once and respect later additions', () => {
  const preset = ['facebook.com', 'messenger.com', 'youtube.com']
  const state = restoreState({ blockDefaultsVersion: 2, blockFirst: preset })
  assert.deepEqual(state.blockFirst, ['facebook.com', 'messenger.com'])
  command(state, { action: 'blockDomain', host: 'youtube.com' })
  assert.deepEqual(restoreState(state).blockFirst, preset)
})

test('keep custom lists when updating Block first', () => {
  for (const list of [[], ['youtube.com'], ['facebook.com', 'messenger.com', 'youtube.com', 'x.com']])
    assert.deepEqual(restoreState({ blockDefaultsVersion: 2, blockFirst: [...list] }).blockFirst, list)
})

test('rules store domains only and respect host boundaries', () => {
  const state = start()
  command(state, { action: 'blockDomain', host: ' https://WWW.Example.Org:8443/path?token=private ' })
  assert.equal(state.blockFirst.at(-1), 'example.org')
  assert.throws(() => command(state, { action: 'blockDomain', host: 'example.org.' }), /already/)
  assert.ok(matchesDomain('feed.example.org', state.blockFirst))
  for (const host of [
    'myfacebook.com',
    'facebook.com.invalid',
    'notexample.org',
    'messenger.com.other.org',
  ])
    assert.ok(!matchesDomain(host, state.blockFirst))
  for (const bad of [
    'https://user@example.org',
    '*.com',
    'example..com',
    'bad input',
    'file:///a.b',
    'com',
    'javascript:alert(1)',
    '-no.example',
  ])
    assert.equal(parseDomain(bad), null, bad)
})

test('Block first never reads a title or waits for a classifier, even with a Study label', async () => {
  const state = start(),
    s = state.active
  for (const host of [
    'facebook.com',
    'www.facebook.com',
    'm.facebook.com',
    'chat.messenger.com',
    'messenger.com.',
  ]) {
    const tab = {
      id: 1,
      url: 'https://' + host + '/inbox',
      get title() {
        throw new Error('must not access title')
      },
    }
    const info = await check(state, tab)
    assert.equal(Object.hasOwn(info, 'title'), false)
    state.labels[info.site] = 'Study'
    assert.equal(visit(state, info, 1500, { defer: true }), false)
    assert.equal(s.page.source, 'domain')
    assert.equal(s.mode, 'drift')
    assert.equal(s.activity[0].outcome, 'checking')
    gateShown(s)
    const n = s.activity.length
    assert.deepEqual(s.activity[0], { site: info.site, source: 'domain', outcome: 'blocked' })
    command(state, { action: 'setting', name: 'ai', value: false })
    visit(state, await check(state, tab))
    assert.equal(s.activity.length, n)
  }
  assert.deepEqual(s.verdicts, {})
})

test('a newly added rule wins over a pending title verdict, removal restores title checks', async () => {
  const state = start(),
    s = state.active,
    tab = page('www.youtube.com', '/watch?v=aa')
  const input = await check(state, tab)
  assert.equal(input.title, tab.title)
  assert.ok(visit(state, input))
  const stale = s.page.token
  command(state, { action: 'blockDomain', host: 'youtube.com' })
  visit(state, await check(state, tab))
  gateShown(s)
  assert.ok(!resolveCheck(state, stale, { source: 'nano', verdict: true }))
  assert.equal(s.page.source, 'domain')
  assert.equal(s.activity.length, 1)
  command(state, { action: 'blockDomain', host: 'youtube.com', remove: true })
  assert.ok(visit(state, await check(state, tab)))
  assert.ok(resolveCheck(state, s.page.token, { source: 'nano', verdict: true }))
  assert.equal(s.activity[0].outcome, 'allowed')
})

test('correcting a YouTube lecture resumes focus without allowing the next video', async () => {
  const state = start()
  const s = state.active
  command(state, { action: 'blockDomain', host: 'youtube.com' })
  const video = (id) => check(state, page('www.youtube.com', '/watch?v=' + id))
  visit(state, await video('lecture'), 1200)
  gateShown(s)
  assert.ok(decide(state, s.page.token, 'correct', 1800))
  assert.equal(s.mode, 'focus')
  assert.equal(s.activity[0].outcome, 'corrected')
  assert.equal(s.counts.drifts, 0)
  visit(state, await video('game'), 2100)
  gateShown(s)
  assert.equal(s.activity[0].outcome, 'blocked')
  visit(state, await video('lecture'), 2500)
  assert.equal(s.page.source, 'user')
  assert.equal(s.mode, 'focus')
})

test('YouTube passes follow video changes only in the original tab', async () => {
  const state = start()
  const s = state.active
  command(state, { action: 'blockDomain', host: 'youtube.com' })
  const video = (id, tab) => check(state, page('www.youtube.com', '/watch?v=' + id, tab))
  visit(state, await video('a', 1), 1100)
  gateShown(s)
  decide(state, s.page.token, 'keep', 1200)
  visit(state, await video('b', 1), 1300)
  assert.equal(s.page.choice, 'keep')
  assert.ok(s.page.notice)
  visit(state, await video('b', 2), 1400)
  gateShown(s)
  assert.equal(s.activity[0].outcome, 'blocked')
})

test('Keep visiting stays in one tab even after ten minutes', async () => {
  const state = start(),
    s = state.active
  const info = await check(state, page('facebook.com'))
  visit(state, info, 1500)
  gateShown(s)
  decide(state, s.page.token, 'keep', 1700)
  assert.equal(s.activity[0].outcome, 'kept')
  visit(state, await check(state, page('facebook.com', '/other')), 1800)
  assert.equal(s.activity[0].reason, 'pass')
  visit(state, await check(state, page('facebook.com', '/other', 2)), 1900)
  assert.equal(s.page.choice, null)
  gateShown(s)
  decide(state, s.page.token, 'close', 1950)
  assert.equal(s.activity[0].reason, 'closed')
  visit(state, info, 2000)
  assert.equal(s.page.choice, 'keep')
  prune(state, 601700)
  assert.equal(s.page.choice, 'keep')
  assert.ok(s.page.notice)
  const fresh = { ...info, tabId: 3 }
  visit(state, fresh, 601750)
  gateShown(s)
  assert.equal(s.activity[0].outcome, 'blocked')
})

test('switches, stable titles and video changes log exactly one row per check', async () => {
  const state = start(),
    s = state.active
  const video = page('www.youtube.com', '/watch?v=v1')
  const loading = await check(state, { ...video, title: '' })
  const loaded = await check(state, video)
  visit(state, loading, 1200, { defer: true })
  visit(state, loaded, 1300, { defer: true })
  visit(state, loaded, 1500)
  resolveCheck(state, s.page.token, { source: 'nano', verdict: true }, 1800)
  visit(state, loaded, 1900)
  assert.deepEqual(s.activity, [{ site: 'youtube.com', outcome: 'allowed', source: 'nano' }])
  visit(state, await check(state, { ...video, title: 'Different lesson' }), 2000)
  resolveCheck(state, s.page.token, { source: 'labels', reason: 'timeout' }, 2200)
  gateShown(s)
  assert.equal(s.activity[0].reason, 'timeout')
  visit(state, await check(state, page('www.youtube.com', '/watch?v=v2')), 2300, { defer: true })
  const stale = s.page.token
  visit(state, await check(state, { ...video, id: 2 }), 2400)
  assert.equal(s.activity.length, 4)
  assert.equal(s.activity[0].reason, 'cached')
  assert.equal(s.activity[1].reason, 'changed')
  assert.ok(!resolveCheck(state, stale, { source: 'nano', verdict: false }))
  assert.equal(s.activity[0].outcome, 'allowed')
})

test('no fabricated block when Chrome refuses injection or a page is protected', async () => {
  const state = start(),
    s = state.active
  visit(state, await check(state, page('messenger.com')), 1200)
  allowRestricted(s, 1500)
  assert.equal(s.activity[0].reason, 'restricted')
  assert.equal(s.activity[0].outcome, 'skipped')
  assert.equal(s.mode, 'focus')
  for (const [url, reason] of [
    ['chrome://newtab/', 'newTab'],
    ['file:///tmp/test', 'file'],
    ['chrome://settings', 'internal'],
    ['chrome-extension://abc/', 'extension'],
    ['https://chromewebstore.google.com/', 'protected'],
  ]) {
    const tab = { id: 2, url }
    assert.equal(await check(state, tab), null)
    const skip = skippedTab(tab)
    visit(state, null, 1800, { skip })
    visit(state, null, 1900, { skip })
    assert.deepEqual(s.activity[0], { site: 'Chrome', outcome: 'skipped', reason })
  }
  assert.equal(s.activity.length, 6)
  assert.equal(skippedTab({ incognito: true }), null)
})

test('idle, paused and unfocused checks never leak into subsequent decisions', async () => {
  const state = start(),
    s = state.active
  const info = await check(state, page('test.org'))
  assert.equal(visit(initial(), info), false)
  visit(state, info, 1300)
  const token = s.page.token
  command(state, { action: 'toggle' }, 1400)
  assert.equal(s.activity[0].reason, 'paused')
  visit(state, await check(state, page('facebook.com')), 1500)
  assert.equal(s.activity.length, 1)
  command(state, { action: 'toggle' }, 1600)
  visit(state, info, 1700)
  assert.ok(!resolveCheck(state, token, { source: 'nano', verdict: true }))
  away(s, 1800)
  assert.equal(s.activity[0].reason, 'inactive')
  visit(state, info, 1900)
  command(state, { action: 'finish' }, 2000)
  assert.equal(state.recap.activity[0].reason, 'ended')
  assert.equal(visit(state, info), false)
  command(state, { action: 'dismiss' })
  assert.equal(state.recap, null)
})

test('log is capped, local to the session, contains no title, URL or tab id and clears independently', async () => {
  const state = start(),
    s = state.active
  state.labels['test.org'] = 'Work'
  state.seenReport = true
  for (let i = 0; i < ACTIVITY_LIMIT + 4; i++) {
    visit(state, await check(state, page('test.org', undefined, i)))
    resolveCheck(state, s.page.token, { source: 'nano', verdict: true })
  }
  assert.equal(s.activity.length, ACTIVITY_LIMIT)
  for (const row of s.activity)
    assert.deepEqual(row, { site: 'test.org', source: 'nano', outcome: 'allowed', reason: 'cached' })
  command(state, { action: 'clearActivity' })
  assert.deepEqual(s.activity, [])
  assert.equal(state.labels['test.org'], 'Work')
  assert.ok(state.seenReport)
  assert.equal(s.counts.visits, ACTIVITY_LIMIT + 4)
  visit(state, await check(state, page('facebook.com')))
  gateShown(s)
  command(state, { action: 'finish' })
  assert.equal(state.recap.activity.length, 1)
  command(state, { action: 'start', task: 'new', minutes: 1 })
  assert.deepEqual(state.active.activity, [])
  assert.equal(state.recap, null)
})

test('video navigation exposes no video metadata to the classifier', async () => {
  const state = start()
  for (const path of ['/watch?v=example1234', '/shorts/example1234', '/live/example1234']) {
    const info = await check(state, page('www.youtube.com', path))
    assert.deepEqual(Object.keys(info).sort(), [
      'domainOnly',
      'key',
      'site',
      'tabId',
      'title',
      'titleKey',
    ])
    assert.ok(!JSON.stringify(info).includes('example1234'))
  }
})

for (const reason of ['timeout', 'unsure', 'error']) {
  test(reason + ' pauses a Study page without caching a negative AI verdict', async () => {
    const state = start()
    const s = state.active
    state.labels['youtube.com'] = 'Study'
    const lecture = await check(state, page('youtube.com', '/watch?v=lecture'))
    visit(state, lecture, 1000)
    const token = s.page.token
    assert.ok(resolveCheck(state, token, { reason }, 4000))
    assert.equal(s.mode, 'drift')
    assert.deepEqual(s.verdicts, {})
    assert.equal(s.activity[0].outcome, 'checking')
    gateShown(s)
    assert.deepEqual(s.activity[0], {
      site: 'youtube.com',
      outcome: 'blocked',
      source: 'unresolved',
      reason,
    })
    assert.equal(resolveCheck(state, token, { source: 'nano', verdict: true }, 4200), false)
    assert.equal(s.mode, 'drift')
    assert.ok(decide(state, token, 'correct', 5000))
    assert.equal(s.mode, 'focus')
    assert.equal(s.counts.drifts, 0)
    assert.equal(resolveCheck(state, token, { source: 'nano', verdict: false }, 5300), false)
    assert.equal(s.page.source, 'user')
  })
}

test('a timeout respects Keep visiting in the same tab and retries in another tab', async () => {
  const state = start(),
    s = state.active
  for (const [i, tabId] of [1, 1, 2].entries()) {
    const now = 1000 + i * 5000
    const info = await check(state, page('youtube.com', '/watch?v=' + i, tabId))
    assert.ok(visit(state, info, now))
    assert.ok(resolveCheck(state, s.page.token, { reason: 'timeout' }, now + 3000))
    gateShown(s)
    assert.equal(s.activity[0].outcome, i === 1 ? 'kept' : 'blocked')
    if (i === 0) assert.ok(decide(state, s.page.token, 'keep', now + 3500))
  }
})

test('AI off or unavailable still uses site labels', async () => {
  for (const ai of [true, false]) {
    for (const label of ['Study', 'Entertainment']) {
      const state = start(),
        s = state.active
      state.settings.ai = ai
      state.labels['youtube.com'] = label
      visit(state, await check(state, page('youtube.com')), 1200)
      resolveCheck(
        state,
        s.page.token,
        { source: 'labels', reason: ai ? 'unavailable' : 'disabled' },
        1500,
      )
      assert.equal(s.page.source, 'labels')
      assert.equal(s.page.verdict, label === 'Study')
    }
  }
})
