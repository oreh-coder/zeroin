import { labels, remaining, totals } from './state.js'
import { labelFor } from './history.js'
import { icon } from './icons.js'
import { outcomes, reasons, sources } from './activity.js'

const $ = (id) => document.getElementById(id)
const esc = (value) =>
  String(value).replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
  )
const fmt = (num) => num.toLocaleString('en-US')
function clock(ms) {
  const seconds = Math.ceil(ms / 1000)
  const time =
    String(Math.floor(seconds / 60)).padStart(2, '0') + ':' + String(seconds % 60).padStart(2, '0')
  return [...time].map((c) => `<span class="${c === ':' ? 'colon' : ''}">${c}</span>`).join('')
}
function duration(ms) {
  const sec = Math.round(ms / 1000)
  return sec >= 60 ? Math.floor(sec / 60) + 'm' + (sec % 60 ? ' ' + (sec % 60) + 's' : '') : sec + 's'
}
const tool = (action, name, glyph) =>
  `<button type="button" class="icon" data-act="${action}" aria-label="${name}" title="${name}">${icon(glyph, 21)}</button>`
const art =
  '<div class="scenery small" aria-hidden="true"><i class="spark"></i><i class="spark two"></i></div>'
const btn = (act, text, cls = 'primary') =>
  `<button type="button" data-act="${act}" class="${cls}">${text}</button>`
const info = {
  unavailable: 'Gemini Nano is unavailable here. zeroin will use site labels.',
  downloadable: 'Chrome needs to download Gemini Nano. Site labels apply until then.',
  downloading: 'Chrome is downloading Gemini Nano. Site labels apply until then.',
  available: 'If Gemini is unsure, fails or takes over 3 seconds, zeroin pauses and asks you.',
}
function driftText(s) {
  return 'Drifted ' + duration(totals(s).drifted)
}
function pageStatus(session) {
  if (session.paused) return 'Checks paused'
  if (session.away) return 'Checks paused · Chrome inactive'
  const p = session.page
  if (!p) return session.skip ? 'Skipped · ' + reasons[session.skip.reason] : 'Waiting for a page'
  if (p.choice === 'correct') return 'Marked as on task'
  if (p.source === 'restricted') return 'Page unavailable · Timer running'
  if (p.choice === 'keep')
    return p.source === 'unresolved' ? 'Allowed in this tab' : 'Off task · Allowed in this tab'
  if (p.source === 'unresolved' && p.shown) return reasons[p.reason]
  if (p.source === 'pending') return 'Checking page…'
  if (p.verdict === false) return p.shown ? 'Possible distraction' : 'Couldn’t show prompt on this page'
  return p.verdict === true ? 'On task' : 'No clear match'
}

const activityIcons = {
  blocked: 'block',
  kept: 'clock',
  allowed: 'check',
  corrected: 'check',
  checking: 'clock',
  skipped: 'skip',
}
function logEntry({ site, outcome, reason, source }) {
  const label = outcomes[outcome]
  const why = reasons[reason]
  const detail = [sources[source], why].filter(Boolean).join(' · ')
  const visible =
    (outcome === 'skipped' || (source === 'unresolved' && outcome === 'blocked')) && why
      ? label + ' · ' + why
      : label
  const content =
    '<span class="log-site" title="' +
    esc(site) +
    '">' +
    esc(site) +
    '</span>' +
    (detail && outcome !== 'skipped' ? icon('down', 12) : '') +
    '<span class="outcome ' +
    esc(outcome) +
    (source === 'unresolved' && outcome === 'blocked' ? ' unresolved' : '') +
    '">' +
    icon(activityIcons[outcome], 13) +
    esc(visible) +
    '</span>'
  return (
    '<li>' +
    (detail && outcome !== 'skipped'
      ? '<details><summary title="' +
        esc(detail) +
        '">' +
        content +
        '</summary><div class="log-source">' +
        esc(detail) +
        '</div></details>'
      : '<div class="log-row">' + content + '</div>') +
    '</li>'
  )
}

export async function mount(platform) {
  const app = $('app')
  let state,
    view = 'timer',
    task = '',
    minutes = 25,
    custom = false,
    ending = false,
    filter = 'all',
    report,
    scan,
    allowed = false
  let limit = 30,
    status = 'unavailable',
    first = false,
    confirmClear = false,
    confirmLog = false,
    denied = false,
    notice = ''
  const send = async (action, options = {}) => {
    state = await platform.send({ action, ...options })
    platform.changed?.(state, view)
  }
  const fail = (error) => {
    const box = $('error')
    if (box) box.textContent = error.message
    else app.textContent = error.message
  }
  function header(title) {
    const home = `<div class="brand"><img src="${platform.logo ?? 'assets/zero48.png'}" alt=""><span class="wordmark">zeroin</span><span class="audience">for students</span></div>`
    const back = `<div class="row">${tool('home', 'Back to timer', 'back')}<h1>${title}</h1></div>`
    return `<header>${!title || first ? home : back}<nav>${first ? '<span class="minor">Site report</span>' : !title ? tool('report', 'Site report', 'chart') + tool('settings', 'Settings', 'gear') : view === 'report' && report ? tool('refresh', 'Refresh report', 'reset') : ''}</nav></header>`
  }
  function activity(session) {
    const rows = session.activity ?? []
    return `<section class="activity" aria-label="Activity log">
      <div class="between log-heading"><h2>${icon('activity', 16)}Activity log${rows.length ? '<span class="log-count">' + rows.length + '</span>' : ''}</h2>
      ${
        !rows.length
          ? ''
          : confirmLog
            ? '<div class="row">' +
              btn('keep-log', 'Cancel', 'link') +
              btn('clear-log', 'Clear log', 'link danger') +
              '</div>'
            : btn('ask-log', 'Clear', 'link')
      }</div>
      ${
        rows.length
          ? '<ol id="activity-list" aria-live="polite" aria-relevant="additions text" tabindex="0">' +
            rows.map(logEntry).join('') +
            '</ol>'
          : '<p class="no-activity">No activity to show.</p>'
      }
      </section>`
  }
  function timer() {
    const s = state.active,
      p = s?.page
    if (!s && state.recap) return recap(state.recap)
    const drifting = s?.mode === 'drift'
    const scene = `<div class="scenery ${s ? 'sessions' : ''}">
      <i class="spark"></i><i class="spark two"></i>
      ${s ? '<div class="tag">' + (s.paused ? 'Paused' : drifting ? (p?.source === 'unresolved' ? 'Timer paused' : 'Off task · Timer paused') : 'Focused') + '</div>' : ''}
      <div class="clock" id="clock" role="timer">${clock(s ? remaining(s) : minutes * 60000)}</div></div>`
    const method =
      p?.source === 'domain'
        ? 'Block first'
        : p?.source === 'user'
          ? 'Your correction'
          : platform.preview
            ? 'Demo checks'
            : p?.source === 'nano' || p?.source === 'unresolved'
              ? 'Gemini Nano'
              : p?.source === 'labels'
                ? 'Site labels'
                : state.settings.ai && status === 'available'
                  ? 'Gemini Nano'
                  : 'Site labels'
    const setup = state.settings.ai && !s && ['downloadable', 'downloading'].includes(status)
    const footer = `<div class="foot">${btn(setup ? 'lab' : 'settings', icon(setup ? 'sparkle' : 'shield', 16) + (setup ? 'Set up Gemini Nano' : method) + icon('right', 13), '')}
      <span>${platform.preview ? 'Interactive preview' : 'On this device'}</span></div>`
    if (!s)
      return (
        header() +
        scene +
        `
      <div class="presets" role="group" aria-label="Session length">
        ${[25, 50, 1].map((n) => `<button class="preset" data-act="length" data-min="${n}" aria-pressed="${!custom && minutes === n}">${n} min</button>`).join('')}
        <button class="preset" data-act="custom" aria-pressed="${custom || ![25, 50, 1].includes(minutes)}">${icon('adjust', 15)} ${custom || [25, 50, 1].includes(minutes) ? 'Custom' : minutes + ' min'}</button>
      </div>
      <form id="start">
        ${custom ? `<div class="custom"><label for="duration">Minutes</label><input id="duration" required type="number" min="1" max="180" value="${minutes}">${btn('apply', 'Done', 'secondary')}</div>` : ''}
        <label for="task">What are you working on?</label>
        <div class="field">${icon('pencil', 18)}<input type="text" id="task" placeholder="e.g. Draft the project proposal" autocomplete="off" maxlength="120" required value="${esc(task)}"></div>
        <button type="submit" class="primary" ${task.trim() ? '' : 'disabled'}>${icon('play', 17)}Start focus</button>
      </form>` +
        footer
      )
    const statusText = pageStatus(s)
    return (
      header() +
      scene +
      `
      <div class="progress"><div id="progress" style="width:${100 - remaining(s) / (s.minutes * 600)}%"></div></div>
      <div class="detail"><h2 title="${esc(s.task)}">${esc(s.task)}</h2>
        <div class="status">${icon(s.paused || s.away ? 'pause' : 'shield', 16)} <span>${statusText}${p && !s.paused && !s.away ? ' · ' + esc(p.site) : ''}</span></div>
      ${drifting && !s.paused ? '<p class="drift" id="drift">' + driftText(s) + '</p>' : ''}
      </div>
      ${
        ending
          ? `<h2>End this session?</h2><div class="row buttons">${btn('continue', 'Go back', 'secondary')}${btn('finish', 'End session')}</div>`
          : `<div class="row">${btn('toggle', icon(s.paused ? 'play' : 'pause', 16) + (s.paused ? 'Resume' : 'Pause'))}${btn('end', icon('stop', 15) + 'End', 'secondary')}</div>`
      }
      ${activity(s)}
      ${footer}`
    )
  }
  function recap(r) {
    return (
      header() +
      `<div class="recap">${art}
      <h1>${r.completed ? 'Nice work!' : 'Session ended early.'}</h1><p class="lead" title="${esc(r.task)}">${esc(r.task)}</p>
      <div class="totals"><div><b>${duration(r.focused)}</b><span>Focused</span></div><div><b>${duration(r.drifted)}</b><span>Drifted</span></div><div><b>${r.drifts}</b><span>Detours</span></div></div>
      ${activity(r)}
      <p class="note">Time outside Chrome counts as focused.</p>
      ${btn('new', 'Start another session ' + icon('arrow', 18))}
      ${btn('again', icon('reset', 15) + 'Repeat task', 'link bottomLink')}</div>`
    )
  }
  function intro() {
    const preview = platform.preview
    return (
      header('Site report') +
      `<div class="intro">
      ${art}<h1>${first ? 'Your most visited sites' : 'Site report'}</h1>
      <p class="lead">See which sites you’ve visited most in the past 30 days and which ones you use for entertainment.</p>
      <div class="hint">${icon('lock', 18)}<span>${preview ? 'This preview uses sample visits. The Chrome extension asks for permission to read your history.' : 'Chrome will ask to read your history. zeroin counts visits on this device only when you open this report.'}</span></div>
      ${btn('analyze', icon('chart', 18) + (preview ? 'View sample report' : denied ? 'Try again' : 'Analyze my history'))}
      ${denied ? '<p class="minor">No history accessed. The timer works without permission.</p>' : ''}
      ${btn('home', first ? 'Skip to timer' : 'Back to timer', 'link')}</div>`
    )
  }
  function reportView() {
    if (!report) {
      if (scan)
        return (
          header('Site report') +
          `<div class="intro">${art}<h1>Counting visits…</h1><p class="lead" role="status" id="progressText">Checking the last 30 days on this device.</p>${btn('home', 'Cancel', 'secondary')}</div>`
        )
      return intro()
    }
    const rows = report.rows
    const total = rows.reduce((sum, v) => sum + v.visits, 0)
    const fun = rows.filter((v) => labelFor(v.host, state.labels) === 'Entertainment')
    const matching = filter === 'fun' ? fun : rows
    const visible = matching.slice(0, limit)
    const funVisits = fun.reduce((sum, v) => sum + v.visits, 0)
    return (
      header('Site report') +
      `
      <div class="between"><h2>${first ? 'Your top sites' : 'Last 30 days'}</h2>
        <p class="minor">${platform.preview ? 'Sample data · ' : ''}${first ? 'Last 30 days' : 'By visit frequency'}</p></div>
      <div class="tabs" role="group" aria-label="Filter sites">
        <button data-act="all" aria-pressed="${filter === 'all'}">All visits · ${fmt(total)}</button>
        <button data-act="fun" aria-pressed="${filter === 'fun'}">Entertainment · ${fmt(funVisits)}</button>
      </div>
      <div class="list" id="list">${
        visible
          .map(({ host, visits }) => {
            const label = labelFor(host, state.labels)
            return `<div class="between site">
          <div class="meter"><div class="between"><b title="${esc(host)}">${esc(host)}</b><small>${fmt(visits)} visit${visits === 1 ? '' : 's'}</small></div>
          <div class="progress"><div style="width:${(100 * visits) / visible[0].visits}%"></div></div></div>
          <span class="site-picker" data-kind="${label}">
            <select data-host="${esc(host)}" aria-label="Category for ${esc(host)}">
              ${labels.map((l) => `<option ${l === label ? 'selected' : ''}>${l}</option>`).join('')}
            </select>
            ${icon('down', 16)}
          </span>
        </div>`
          })
          .join('') ||
        `<p class="empty">${rows.length ? 'No sites labeled Entertainment yet. Choose a label in All visits.' : 'No web visits found in the last 30 days.'}</p>`
      }${matching.length > limit ? btn('more', 'Show more sites', 'link') : ''}</div>
      <p class="note">${report.skipped ? 'Some history was unavailable. ' : ''}When AI is off or unavailable, zeroin pauses on sites you mark Entertainment.</p>
      ${btn('home', (state.active ? 'Back to timer' : 'Set up timer') + icon('arrow', 17))}`
    )
  }
  function settings() {
    const pref = state.settings
    const toggle = (
      name,
      title,
      description,
    ) => `<label class="between panel"><span><b>${title}</b><p>${description}</p></span>
      <input class="switch" type="checkbox" role="switch" data-setting="${name}" ${pref[name] ? 'checked' : ''} ${name === 'nudges' && !pref.ai ? 'disabled' : ''}></label>`
    return (
      header('Settings') +
      `<div class="scroll settings">
      ${toggle('ai', 'Use Gemini Nano', pref.ai ? info[status] : 'Block first and site labels still apply. Other pages stay open.')}
      ${btn('lab', (status === 'available' ? 'Test 20 titles' : 'Model setup & accuracy test') + icon('external', 15), 'link')}
      <section class="panel block-first">
        <b>Block first</b>
        <p>Block these sites and their subdomains during focus without checking titles. Keep visiting applies only to this tab.</p>
        <form id="domain-form" class="row">
          <input id="domain" aria-label="Domain to block" required type="text" inputmode="url" placeholder="example.com" autocomplete="off" spellcheck="false">
          <button class="secondary" type="submit">Add</button>
        </form>
        <p id="domain-error" role="alert"></p>
        <ul>${(state.blockFirst ?? []).map((domain) => `<li class="between"><span>${esc(domain)}</span><button type="button" class="icon" data-act="remove-domain" data-domain="${esc(domain)}" aria-label="Remove ${esc(domain)}" title="Remove ${esc(domain)}">${icon('close', 14)}</button></li>`).join('')}</ul>
      </section>
      ${toggle('nudges', 'AI-written nudges', 'Have Gemini write a short reminder for this task.')}
      ${toggle('notify', 'Session notifications', 'Let me know when the timer ends.')}
      <div class="panel"><b>History access</b>
      <p>${platform.preview ? 'The preview uses sample visits only.' : allowed ? 'Enabled for reports you open. Results are not saved.' : 'Off. The timer works without history access.'}</p>
      ${allowed && !platform.preview ? btn('revoke', 'Remove access', 'link') : ''}</div>
      <div class="panel"><b>Local data</b><p>The log keeps up to 100 recent checks on this device. It clears with the recap. Titles and full URLs aren’t saved.</p>
      ${confirmClear ? `<p>Delete your site labels and last recap?</p><div class="row">${btn('cancel-clear', 'Cancel', 'link')}${btn('clear', 'Delete', 'link danger')}</div>` : state.active ? '<p>End the session to clear local data.</p>' : btn('confirm', 'Clear labels & recap', 'link danger')}
      <p role="status">${notice}</p></div></div>`
    )
  }
  function draw() {
    const log = $('activity-list')
    const top = log?.scrollTop || 0
    const open = log
      ? Array.from(log.querySelectorAll('li'), (li) => li.querySelector('details')?.open)
      : []
    const sameLog = log && log.dataset.session === state.active?.id
    app.classList.toggle('running', view === 'timer' && !!state.active)
    app.classList.toggle('finished', view === 'timer' && !state.active && !!state.recap)
    app.innerHTML =
      (view === 'settings' ? settings() : view === 'report' ? reportView() : timer()) +
      '<div id="error" role="alert"></div>'
    const next = $('activity-list')
    if (next) {
      next.dataset.session = state.active?.id ?? ''
      if (sameLog) {
        const offset = next.children.length - open.length
        open.forEach((shown, i) => {
          const detail = next.children[i + offset]?.querySelector('details')
          if (shown && detail) detail.open = true
        })
        if (top) next.scrollTop = top + Math.max(0, offset) * (next.firstElementChild?.offsetHeight || 0)
      }
    }
    platform.changed?.(state, view)
  }
  function home() {
    scan?.abort()
    scan = null
    report = null
    limit = 30
    filter = 'all'
    first = false
    view = 'timer'
    confirmClear = false
    confirmLog = false
    notice = ''
    denied = false
    draw()
  }
  async function readReport() {
    scan?.abort()
    const current = (scan = new AbortController())
    report = null
    draw()
    try {
      const result = await platform.scan(current.signal, (n) => {
        if ($('progressText')) $('progressText').textContent = fmt(n) + ' history entries checked'
      })
      if (!current.signal.aborted) {
        report = result
        scan = null
        draw()
      }
    } catch (error) {
      if (!current.signal.aborted) {
        scan = null
        draw()
        fail(error)
      }
    }
  }
  async function act(action, button) {
    switch (action) {
      case 'home':
        home()
        return
      case 'report':
        view = 'report'
        allowed = await platform.hasHistory()
        if (allowed) return readReport()
        break
      case 'analyze':
        allowed = await platform.requestHistory()
        if (view !== 'report') return
        if (allowed) return readReport()
        denied = true
        break
      case 'refresh':
        return readReport()
      case 'more': {
        const top = $('list').scrollTop
        limit += 30
        draw()
        $('list').scrollTop = top
        return
      }
      case 'all':
      case 'fun':
        limit = 30
        filter = action
        break
      case 'settings':
        view = 'settings'
        ;[status, allowed] = await Promise.all([platform.availability(), platform.hasHistory()])
        break
      case 'revoke':
        await platform.revoke()
        allowed = await platform.hasHistory()
        break
      case 'remove-domain': {
        const top = app.querySelector('.scroll').scrollTop
        await send('blockDomain', { host: button.dataset.domain, remove: true })
        draw()
        app.querySelector('.scroll').scrollTop = top
        $('domain').focus({ preventScroll: true })
        return
      }
      case 'ask-log':
        confirmLog = true
        break
      case 'keep-log':
        confirmLog = false
        break
      case 'clear-log':
        confirmLog = false
        await send('clearActivity')
        break
      case 'confirm':
        confirmClear = true
        break
      case 'clear':
        await send('clear')
        notice = 'Your labels and recap were deleted.'
        confirmClear = false
        break
      case 'cancel-clear':
        confirmClear = false
        break
      case 'lab':
        return platform.lab()
      case 'length':
        minutes = Number(button.dataset.min)
        custom = false
        break
      case 'custom':
        custom = !custom
        draw()
        $('duration')?.select()
        return
      case 'apply':
        if (!$('duration').reportValidity()) return
        custom = false
        break
      case 'end':
        ending = true
        break
      case 'continue':
        ending = false
        break
      case 'toggle':
      case 'finish':
        ending = false
        await send(action)
        break
      case 'again':
      case 'new':
        if (action === 'again') task = state.recap.task
        confirmLog = false
        await send('dismiss')
        draw()
        $('task')?.focus()
        return
    }
    draw()
  }
  app.addEventListener('click', (event) => {
    const b = event.target.closest('[data-act]')
    if (b) act(b.dataset.act, b).catch(fail)
  })
  app.addEventListener('input', ({ target }) => {
    if (target.id === 'task') {
      task = target.value
      $('start').querySelector('[type=submit]').disabled = !task.trim()
      target.setCustomValidity('')
    }
    if (target.id === 'duration' && target.validity.valid) {
      minutes = Number(target.value)
      $('clock').innerHTML = clock(minutes * 60000)
    }
  })
  app.addEventListener('submit', async (event) => {
    event.preventDefault()
    if (event.target.id === 'domain-form') {
      const top = app.querySelector('.scroll').scrollTop
      try {
        await send('blockDomain', { host: $('domain').value })
        draw()
        app.querySelector('.scroll').scrollTop = top
        $('domain').focus({ preventScroll: true })
      } catch (e) {
        if ($('domain-error')) $('domain-error').textContent = e.message
      }
      return
    }
    if (!task.trim()) {
      $('task').setCustomValidity('What would you like to work on?')
      $('task').reportValidity()
      return
    }
    try {
      await send('start', { task, minutes })
      ending = false
      task = ''
      custom = false
      draw()
    } catch (e) {
      fail(e)
    }
  })
  app.addEventListener('change', async ({ target }) => {
    try {
      const { host, setting } = target.dataset
      if (host) {
        const top = $('list').scrollTop
        await send('label', { host, label: target.value })
        draw()
        $('list').scrollTop = top
        app.querySelector('[data-host="' + CSS.escape(host) + '"]')?.focus({ preventScroll: true })
      }
      if (setting) {
        const top = app.querySelector('.scroll').scrollTop
        await send('setting', { name: setting, value: target.checked })
        draw()
        app.querySelector('.scroll').scrollTop = top
        app.querySelector('[data-setting="' + setting + '"]').focus({ preventScroll: true })
      }
    } catch (error) {
      fail(error)
    }
  })
  let checking = false
  setInterval(async () => {
    const s = state?.active
    if (!s || s.paused || checking) return
    if (!remaining(s)) {
      checking = true
      try {
        await send('get')
        ending = false
        draw()
      } catch (e) {
        fail(e)
      } finally {
        checking = false
      }
    } else if ($('clock')) {
      if ($('drift')) $('drift').textContent = driftText(s)
      const next = clock(remaining(s))
      if ($('clock').innerHTML !== next) $('clock').innerHTML = next
      $('progress').style.width = 100 - remaining(s) / (s.minutes * 600) + '%'
    }
  }, 250)
  try {
    state = await platform.send({ action: 'get' })
    minutes = state.settings.minutes
    first = !state.seenReport && !state.active
    if (first) {
      view = 'report'
      await send('seen')
    }
    draw()
    platform.listen((next) => {
      const old = state
      state = next
      if (!state.active) ending = false
      if (view === 'timer' && (next.active || old.active || next.recap !== old.recap)) draw()
    })
    status = await platform.availability()
    if (view === 'timer' && !app.contains(document.activeElement)) draw()
  } catch (error) {
    fail(error)
  }
}
