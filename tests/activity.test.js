import test from 'node:test'
import assert from 'node:assert/strict'
import { ACTIVITY_LIMIT, skippedTab } from '../extension/lib/activity.js'
import { matchesDomain, parseDomain } from '../extension/lib/domains.js'
import {
  PASS_MS,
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

test('Keep visiting expires and prompts again, corrections cover only that page', async () => {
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
  prune(state, 1700 + PASS_MS)
  gateShown(s)
  assert.equal(s.activity[0].outcome, 'blocked')
  assert.equal(s.activity[1].outcome, 'kept')
  decide(state, s.page.token, 'correct', 1800 + PASS_MS)
  assert.equal(s.activity[0].outcome, 'corrected')
  visit(state, await check(state, page('facebook.com', '/another')), 1900 + PASS_MS)
  assert.equal(s.page.verdict, false)
  visit(state, info, 2000 + PASS_MS)
  assert.equal(s.page.source, 'user')
  assert.equal(s.page.verdict, true)
  assert.equal(s.mode, 'focus')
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

test('only individual YouTube videos get metadata and Block first bypasses extraction', async () => {
  const state = start()
  for (const path of ['/watch?v=example1234', '/shorts/example1234', '/live/example1234']) {
    const info = await check(state, page('www.youtube.com', path))
    assert.equal(info.videoId, 'example1234')
    visit(state, info)
    assert.ok(!JSON.stringify(state).includes('example1234'))
  }
  assert.equal((await check(state, page('youtube.com', '/'))).videoId, null)
  assert.equal(
    (await check(state, page('youtube.com.example.org', '/watch?v=example1234'))).videoId,
    null,
  )
  command(state, { action: 'blockDomain', host: 'youtube.com' })
  assert.equal((await check(state, page('youtube.com', '/watch?v=example1234'))).videoId, undefined)
})
