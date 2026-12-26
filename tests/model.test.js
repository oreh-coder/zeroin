import { test } from 'node:test'
import assert from 'node:assert/strict'
import { availability, classify, nudge, parseAnswer, release } from '../extension/lib/model.js'
import { rules } from '../extension/lib/rules.js'
import { cases, task } from '../extension/lib/fixtures.js'

test('only the three structured responses are valid', () => {
  for (const wrong of ['yes', 'true', 'null', '"no"', '1', '{}', 'off_task'])
    assert.throws(() => parseAnswer(wrong))
  assert.equal(parseAnswer('"on_task"'), true)
  assert.equal(parseAnswer('"off_task"'), false)
  assert.equal(parseAnswer('"unsure"'), null)
})
test('an interrupted or unavailable check cannot silently become a verdict', async () => {
  const controller = new AbortController()
  controller.abort()
  await assert.rejects(classify({ task, title: 'x' }, controller.signal), { name: 'AbortError' })
  await assert.rejects(classify({ task, title: 'x' }), /Model not ready/)
})
test('each cloned session gets the task, hostname and title only', async () => {
  let clones = 0,
    released = 0
  globalThis.LanguageModel = {
    availability: async () => 'available',
    create: async () => ({
      clone: async () => {
        clones++
        return {
          prompt: async (text, opts) => {
            assert.deepEqual(JSON.parse(text), { task, site: 'youtube.com', title: 'funny cats' })
            assert.deepEqual(opts.responseConstraint, {
              type: 'string',
              enum: ['on_task', 'off_task', 'unsure'],
            })
            return '"off_task"'
          },
          destroy() {
            released++
          },
        }
      },
      prompt: async () => 'Ready to try another problem?',
      destroy() {},
    }),
  }
  try {
    for (let i = 0; i < 2; i++)
      assert.equal(
        await classify(
          {
            task,
            site: 'youtube.com',
            title: 'funny cats',
            url: 'secret',
            video: { channel: 'private' },
            short: true,
          },
          AbortSignal.timeout(500),
        ),
        false,
      )
    assert.equal(clones, 2)
    assert.equal(released, 2)
    assert.equal(await nudge(task, AbortSignal.timeout(500)), 'Ready to try another problem?')
  } finally {
    release()
    delete globalThis.LanguageModel
  }
  assert.equal(await availability(), 'unavailable')
})
test('a slow prompt cannot hold up a check or replace its timeout with a late verdict', async () => {
  const controller = new AbortController()
  let finish,
    released = false
  globalThis.LanguageModel = {
    availability: async () => 'available',
    create: async () => ({
      clone: async () => ({
        prompt: () =>
          new Promise((resolve) => {
            finish = resolve
            controller.abort(new DOMException('Too slow', 'TimeoutError'))
          }),
        destroy() {
          released = true
        },
      }),
      destroy() {},
    }),
  }
  try {
    await assert.rejects(classify({ task, site: 'youtube.com', title: 'Short' }, controller.signal), {
      name: 'TimeoutError',
    })
    finish('"on_task"')
    await Promise.resolve()
    assert.ok(released)
  } finally {
    release()
    delete globalThis.LanguageModel
  }
})
test('rule baseline on the public demo set, independently of Gemini Nano', (t) => {
  const checks = cases.map(
    ([, title, label]) => rules({ task, title: title + ' - YouTube', site: 'youtube.com' }) === label,
  )
  assert.equal(new Set(cases.map((c) => c[0])).size, 20)
  const correct = checks.filter(Boolean).length
  t.diagnostic('Local rules: ' + correct + '/20. Unknowns count as incorrect.')
  assert.ok(correct >= 18)
})
test('same domain, different intents, including educational Shorts and ambiguous titles', () => {
  const check = (title) => rules({ task, title, site: 'youtube.com', short: true })
  assert.equal(check('Funny cat fails! #shorts'), false)
  assert.equal(check('Differentiation tutorial #Shorts'), true)
  assert.equal(rules({ task, title: 'The essence of calculus - YouTube' }), true)
  assert.equal(rules({ task, title: 'Inbox' }), null)
  assert.equal(rules({ task: 'learn guitar', title: 'Guitar tutorial' }), true)
})
test('the public and illustrative tasks have separate answer keys', async () => {
  const { examples } = await import('../extension/lib/fixtures.js')
  assert.equal(examples.length, 20)
  assert.equal(new Set(examples.map((row) => row[0])).size, 3)
  assert.equal(examples.find((row) => row[2].startsWith('Giant python'))[3], 'off_task')
  assert.ok(examples.every((row) => row.length === 4 && ['on_task', 'off_task'].includes(row[3])))
})
