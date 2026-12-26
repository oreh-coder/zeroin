import test from 'node:test'
import assert from 'node:assert/strict'
import {
  initial,
  command,
  tick,
  remaining,
  deadline,
  totals,
  restoreState,
  describe,
  visit,
  resolveCheck,
  decide,
  away,
  prune,
  passUntil,
  allowRestricted,
  labelAllows,
} from '../extension/lib/state.js'
function start(minutes = 1) {
  const state = initial()
  command(state, { action: 'start', task: 'Draft the project proposal', minutes }, 1000)
  return state
}
const page = (key = '1', titleKey = 'a', tabId = 1, site = 'youtube.com') => ({
  key,
  titleKey,
  tabId,
  site,
})
const check = (state, verdict, now) =>
  resolveCheck(state, state.active.page.token, { verdict, source: 'nano' }, now)
const choose = (state, choice, now) => decide(state, state.active.page.token, choice, now)

test('the invitation appears once, independently of labels and timers', () => {
  const state = initial()
  assert.equal(state.seenReport, false)
  command(state, { action: 'seen' })
  command(state, { action: 'label', host: 'youtube.com', label: 'Work' })
  assert.equal(state.labels['youtube.com'], 'Work')
  command(state, { action: 'clear' })
  assert.deepEqual(state.labels, {})
  assert.ok(state.seenReport)
})
test('validate duration and task, prevent accidental overwrites', () => {
  for (const minutes of [0, 181, 2.1, 'x'])
    assert.throws(() => command(initial(), { action: 'start', task: 'test', minutes }))
  assert.throws(() => command(initial(), { action: 'start', task: '    ', minutes: 30 }))
  assert.throws(() => command(start(), { action: 'start', task: 'essay', minutes: 30 }))
  assert.throws(() => command(start(), { action: 'clear' }))
})
test('late alarm caps focus at the deadline and finishes once', () => {
  const state = start()
  visit(state, page(), 1000)
  check(state, true, 1000)
  assert.ok(tick(state, 81000))
  assert.equal(state.recap.focused, 60000)
  assert.equal(state.recap.completed, true)
  assert.equal(tick(state, 89000), false)
  prune(state, 86400000 + 61001)
  assert.equal(state.recap, null)
})
test('only focused time counts toward the goal, including after a restart', () => {
  const state = start()
  visit(state, page(), 11000)
  check(state, false, 11000)
  assert.equal(deadline(state.active), null)
  const restored = restoreState(JSON.parse(JSON.stringify(state)), 90000)
  assert.equal(remaining(restored.active, 90000), 50000)
  assert.equal(tick(restored, 90000), false)
  visit(restored, page('work'), 91000)
  check(restored, true, 91000)
  assert.equal(deadline(restored.active), 141000)
  assert.equal(tick(restored, 140999), false)
  assert.ok(tick(restored, 141000))
  assert.equal(restored.recap.drifted, 80000)
  assert.equal(restored.recap.focused, 60000)
})
test('manual pause freezes both counters, other apps and internal pages count as focused', () => {
  const state = start()
  visit(state, page(), 1000)
  check(state, false, 1000)
  command(state, { action: 'toggle' }, 11000)
  assert.equal(remaining(state.active, 35000), 60000)
  assert.equal(visit(state, page('x'), 36000), false)
  command(state, { action: 'toggle' }, 41000)
  away(state.active, 45000)
  visit(state, null, 48000)
  assert.deepEqual(totals(state.active, 50000), { focused: 5000, drifted: 14000, left: 55000 })
  assert.equal(deadline(state.active), 105000)
})
test('discard stale results, stale close requests and paused checks', () => {
  const state = start()
  visit(state, page(), 1000)
  const token = state.active.page.token
  visit(state, page('2'), 2000)
  assert.equal(resolveCheck(state, token, { verdict: false, source: 'nano' }, 2000), false)
  assert.equal(decide(state, token, 'close', 2000), false)
  command(state, { action: 'toggle' }, 3000)
  assert.equal(check(state, false, 3000), false)
  assert.equal(state.active.counts.drifts, 0)
})
test('correction reassigns the current interval and persists for this page and title only', () => {
  const state = start()
  visit(state, page(), 1000)
  check(state, true, 1000)
  assert.equal(visit(state, page(), 1500), false)
  visit(state, page('1', 'b'), 2000)
  check(state, false, 2000)
  assert.equal(state.active.counts.visits, 1)
  assert.ok(choose(state, 'correct', 4000))
  assert.equal(choose(state, 'keep', 4000), false)
  visit(state, null, 4500)
  assert.equal(visit(state, page('1', 'b'), 5000), false)
  assert.equal(state.active.page.source, 'user')
  command(state, { action: 'finish' }, 6000)
  assert.deepEqual([state.recap.focused, state.recap.drifted, state.recap.drifts], [5000, 0, 0])
})
test('the five-minute pass follows Shorts in one tab and expires without navigation', () => {
  const state = start()
  visit(state, page(), 1000)
  check(state, false, 2000)
  assert.ok(choose(state, 'keep', 3000))
  const s = state.active
  assert.equal(passUntil(s, s.page, 3000), 303000)
  visit(state, page('2'), 9000)
  check(state, false, 9000)
  assert.equal(s.page.choice, 'keep')
  assert.equal(passUntil(s, page('2', 'a', 2), 9000), 0)
  assert.equal(passUntil(s, page('2', 'a', 1, 'reddit.com'), 9000), 0)
  assert.equal(remaining(s, 300000), 59000)
  const stale = s.page.token
  prune(state, 302999)
  assert.equal(s.page.choice, 'keep')
  prune(state, 303000)
  assert.equal(s.page.choice, null)
  assert.notEqual(s.page.token, stale)
  assert.equal(s.counts.drifts, 1)
  assert.equal(totals(s, 303000).drifted, 301000)
})
test('a relevant video resumes focus during a pass, a later Short pauses it again', () => {
  const state = start()
  visit(state, page(), 1000)
  check(state, false, 1000)
  choose(state, 'keep', 1500)
  visit(state, page('work'), 2000)
  check(state, true, 2000)
  assert.equal(remaining(state.active, 5000), 57000)
  assert.equal(visit(state, page(), 5000), false)
  assert.equal(state.active.page.choice, 'keep')
  assert.equal(state.active.counts.drifts, 2)
})
test('uncertain checks use labels without caching an AI verdict', () => {
  const state = start()
  for (const site of [
    'reddit.com',
    'tiktok.com',
    'facebook.com',
    'instagram.com',
    'x.com',
    'netflix.com',
  ])
    assert.equal(labelAllows(site, {}), false)
  assert.ok(labelAllows('youtube.com', {}))
  assert.ok(labelAllows('facebook.com', { 'facebook.com': 'Work' }))
  assert.equal(labelAllows('news.example', { 'news.example': 'Entertainment' }), false)
  const info = page('home', 'home', 1, 'reddit.com')
  visit(state, info, 1000)
  check(state, null, 1000)
  assert.equal(state.active.mode, 'drift')
  assert.deepEqual(state.active.verdicts, {})
  visit(state, null, 2000)
  assert.equal(visit(state, info, 3000), true)
  check(state, true, 3000)
  assert.equal(state.active.mode, 'focus')
})
test('failed injection does not leave the timer stuck', () => {
  const state = start()
  visit(state, page(), 1100)
  check(state, false, 2000)
  allowRestricted(state.active, 2100)
  assert.equal(deadline(state.active), 61000)
  assert.equal(state.active.counts.drifts, 0)
})
test('an edit to a site label takes effect before an older worker answer arrives', () => {
  const state = start()
  visit(state, page(), 1000)
  command(state, { action: 'label', host: 'youtube.com', label: 'Entertainment' }, 1100)
  const earlier = { source: 'labels', verdict: true, label: null }
  assert.ok(resolveCheck(state, state.active.page.token, earlier, 1200))
  assert.equal(state.active.mode, 'drift')
  assert.deepEqual(state.active.verdicts, {})
})
test('switching Gemini off clears model decisions but remembers a manual correction', () => {
  const state = start()
  visit(state, page('A'), 1000)
  check(state, false, 1100)
  choose(state, 'correct', 1200)
  visit(state, page('B'), 1300)
  check(state, true, 1400)
  command(state, { action: 'setting', name: 'ai', value: false }, 1500)
  assert.equal(visit(state, page('B'), 1600), true)
  assert.equal(visit(state, page('A'), 1700), false)
  assert.equal(state.active.page.source, 'user')
  assert.equal(state.active.mode, 'focus')
})
test('legacy state keeps the original amount of time left', () => {
  const state = start()
  delete state.active.mode
  state.active.end = 61000
  const s = restoreState(state, 15000).active
  assert.equal(remaining(s, 15000), 46000)
  assert.deepEqual(s.passes, {})
})
test('navigation keys ignore fragments and counts, and never persist raw URLs or titles', async () => {
  const state = start()
  const tab = {
    id: 13,
    url: 'https://www.youtube.com/watch?v=xyz&t=2',
    title: '(2) Lecture 1 - YouTube',
  }
  const a = await describe(tab, state.active)
  assert.equal(a.title, 'Lecture 1 - YouTube')
  assert.equal((await describe({ ...tab, url: tab.url + '&list=abc#/value' }, state.active)).key, a.key)
  assert.notEqual(
    (await describe({ ...tab, url: 'https://www.youtube.com/watch?v=22' }, state.active)).key,
    a.key,
  )
  assert.equal(await describe({ ...tab, incognito: true }, state.active), null)
  for (const url of [
    'chrome://settings',
    'file:///a',
    'https://chromewebstore.google.com/',
    'chrome-extension://example/popup.html',
  ])
    assert.equal(await describe({ ...tab, url }, state.active), null)
  visit(state, a, 1000)
  check(state, true, 1000)
  assert.doesNotMatch(JSON.stringify(state), /Lecture|watch\?|xyz/)
})
