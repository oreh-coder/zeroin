import { test } from 'node:test'
import assert from 'node:assert/strict'
import { analyzeHistory, labelFor, normalizeSite } from '../extension/lib/history.js'
const day = 86400000,
  now = day * 100
test('real visits in the rolling 30 days, excluding older and subframe visits', async () => {
  const api = {
    search: async (query) => {
      assert.deepEqual(query, { text: '', startTime: now - 30 * day, endTime: now, maxResults: 500 })
      return [
        { id: 1, url: 'https://www.youtube.com/watch?v=private', visitCount: 99 },
        { id: 2, url: 'https://m.youtube.com/shorts/42', visitCount: 1, lastVisitTime: now - 100 },
        { id: 3, url: 'chrome://extensions/', visitCount: 1, lastVisitTime: now - 100 },
        { id: 4, url: 'https://reddit.com/r/example', visitCount: 1, lastVisitTime: now - 3 * day },
      ]
    },
    getVisits: async ({ url }) => {
      assert.match(url, /private/)
      return [
        { visitTime: now - 30 * day },
        { visitTime: now - 31 * day },
        { visitTime: now - 1000, transition: 'auto_subframe' },
        { visitTime: now - 3, transition: 'reload' },
      ]
    },
  }
  const result = await analyzeHistory(api, new AbortController().signal, () => {}, now)
  assert.deepEqual(result, {
    rows: [
      { host: 'youtube.com', visits: 3 },
      { host: 'reddit.com', visits: 1 },
    ],
    skipped: 0,
  })
  assert.doesNotMatch(JSON.stringify(result), /private|watch|shorts/)
})
test('pagination deduplicates overlapping boundaries and sorts by frequency', async () => {
  const items = Array.from({ length: 1150 }, (_, index) => ({
    id: index + 1,
    url: 'https://example.org/' + index,
    lastVisitTime: now - index * 500 - 1,
    visitCount: 1,
  }))
  const api = {
    search: async ({ endTime, maxResults }) =>
      items.filter((i) => i.lastVisitTime < endTime).slice(0, maxResults),
  }
  const { rows } = await analyzeHistory(api, new AbortController().signal, () => {}, now)
  assert.deepEqual(rows, [{ host: 'example.org', visits: 1150 }])
})
test('cancel a scan and gracefully handle missing data', async () => {
  const controller = new AbortController()
  controller.abort()
  await assert.rejects(analyzeHistory({}, controller.signal), { name: 'AbortError' })
  const api = {
    search: async () => [{ id: 1, url: 'https://example.org' }],
    getVisits: async () => {
      throw new Error()
    },
  }
  assert.equal((await analyzeHistory(api, new AbortController().signal)).skipped, 1)
})
test('categories use known hosts, respect manual overrides and never classify by substring', () => {
  assert.equal(normalizeSite('https://en.wikipedia.org/wiki/study'), 'wikipedia.org')
  assert.equal(normalizeSite('https://docs.google.com/a'), 'docs.google.com')
  assert.equal(labelFor('youtube.com'), 'Mixed')
  assert.equal(labelFor('netflix.com'), 'Entertainment')
  assert.equal(labelFor('youtube.com', { 'youtube.com': 'Entertainment' }), 'Entertainment')
  assert.equal(labelFor('pretendnetflix.com'), 'Other')
  assert.equal(normalizeSite('file:///a'), null)
})
