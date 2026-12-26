import { availability, options, classify, release } from './lib/model.js'
import { cases, task, examples } from './lib/fixtures.js'
import { rules } from './lib/rules.js'
const $ = (id) => document.getElementById(id)
const status = $('availability')
async function inspect() {
  const state = await availability()
  status.textContent = {
    available:
      'Gemini Nano is ready. The extension checks the task and page title locally. No API key needed.',
    unavailable:
      'Gemini Nano is unavailable in this browser. Use desktop Chrome 138 or later and check chrome://on-device-internals for eligibility. The timer can still use site labels.',
    downloadable:
      'Chrome needs a one-time model download of several GB. Use an unmetered connection and keep this tab open. After setup, checks work offline.',
    downloading: 'A Chrome model download is in progress. Keep this tab open to follow it.',
  }[state]
  $('setup').hidden = !['downloadable', 'downloading'].includes(state)
  $('setup').textContent = state === 'downloading' ? 'Show download progress' : 'Download Gemini Nano'
  $('nano').disabled = state !== 'available'
}
$('setup').onclick = async () => {
  $('setup').disabled = true
  try {
    const model = await LanguageModel.create({
      ...options,
      monitor(m) {
        m.addEventListener('downloadprogress', (event) => {
          status.textContent = 'Preparing Gemini Nano · ' + Math.round(event.loaded * 100) + '%'
        })
      },
    })
    model.destroy()
    await inspect()
  } catch {
    status.textContent =
      'Chrome couldn’t prepare the model. Check your connection and free space, then try again.'
  } finally {
    $('setup').disabled = false
  }
}
const answerName = (value) => (value === true ? 'on_task' : value === false ? 'off_task' : 'unsure')
let inputs, rows
function renderCases() {
  const real = $('dataset').value === 'public'
  $('source').textContent = real
    ? 'These are real titles from YouTube. Select a title to open the video.'
    : 'These invented examples test changes in context. Use the public set for a demo score.'
  $('score').textContent = 'Choose a test to see its results.'
  $('results').replaceChildren()
  inputs = real
    ? cases.map(([id, title, label]) => ({
        task,
        title: title + ' - YouTube',
        site: 'youtube.com',
        expected: answerName(label),
        id,
      }))
    : examples.map(([task, site, title, expected]) => ({ task, site, title, expected }))
  rows = inputs.map(({ id, task, title, site, expected }) => {
    const row = $('results').insertRow()
    row.insertCell().textContent = task
    const name = document.createElement(id ? 'a' : 'span')
    if (id) {
      name.href = 'https://www.youtube.com/watch?v=' + id
      name.target = '_blank'
      name.rel = 'noopener noreferrer'
    }
    name.textContent = title
    const source = document.createElement('small')
    source.textContent = site
    row.insertCell().append(name, source)
    row.insertCell().textContent = expected
    row.insertCell().textContent = '—'
    row.insertCell().textContent = '—'
    return row
  })
}
$('dataset').onchange = renderCases
renderCases()
async function test(nano) {
  $('dataset').disabled = $('local').disabled = $('nano').disabled = true
  const name = nano ? 'Gemini Nano' : 'Keyword rules'
  let correct = 0
  for (const row of rows) {
    row.className = ''
    row.cells[3].textContent = row.cells[4].textContent = '—'
  }
  for (const [index, { task, site, title, expected }] of inputs.entries()) {
    const row = rows[index]
    $('score').textContent = name + ' · Checking ' + (index + 1) + ' of ' + inputs.length
    const begin = performance.now()
    let answer
    try {
      const input = { task, title, site }
      answer = answerName(nano ? await classify(input) : rules(input))
    } catch (error) {
      answer = error.name === 'TimeoutError' ? 'Timed out' : 'Error'
    }
    const ms = performance.now() - begin
    row.cells[3].textContent = answer
    row.cells[4].textContent = ms < 1 ? '<1 ms' : Math.round(ms) + ' ms'
    row.className = answer === expected ? 'good' : 'bad'
    if (answer === expected) correct++
  }
  release()
  $('score').textContent =
    name +
    ' · ' +
    correct +
    ' / ' +
    inputs.length +
    ' correct · ' +
    (correct >= 18 ? 'Target reached' : 'Below target')
  $('dataset').disabled = $('local').disabled = false
  await inspect()
}
$('nano').onclick = () => test(true)
$('local').onclick = () => test(false)
inspect()
