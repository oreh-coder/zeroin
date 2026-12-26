// One row per foreground visit. Keep only the hostname and a few fixed
// outcome codes, never a URL, title, tab ID, model response or error text.
export const ACTIVITY_LIMIT = 100

export function startRow(session, site, outcome = 'checking', reason) {
  const log = session.activity
  log.unshift({ site, outcome, ...(reason && { reason }) })
  if (log.length > ACTIVITY_LIMIT) log.length = ACTIVITY_LIMIT
}

export function endPending(session, reason) {
  const row = session.activity[0]
  if (row?.outcome === 'checking') {
    row.outcome = 'skipped'
    row.reason = reason
  }
}

export function updateRow(session, outcome, reason) {
  const row = session.activity[0]
  const page = session.page
  if (!row || !page || row.site !== page.site) return
  row.outcome = outcome
  if (page.source !== 'pending') row.source = page.source
  if (reason) row.reason = reason
  else delete row.reason
}

// Chrome may omit the URL for a protected tab. Never try to read it by
// asking for more permissions or by querying the history report.
export function skippedTab(tab) {
  if (!tab || tab.incognito) return null
  const url = tab.url || ''
  const reason = /^chrome:\/\/(newtab|new-tab-page)\b/.test(url)
    ? 'newTab'
    : url.startsWith('file:')
      ? 'file'
      : url.startsWith('chrome-extension:')
        ? 'extension'
        : url.startsWith('chrome:')
          ? 'internal'
          : 'protected'
  return { tabId: tab.id, reason }
}

export const outcomes = {
  checking: 'Checking…',
  allowed: 'Allowed',
  blocked: 'Blocked',
  kept: 'Keep visiting',
  corrected: 'On task',
  skipped: 'Skipped',
}
export const reasons = {
  newTab: 'New tab',
  internal: 'Browser page',
  extension: 'Extension page',
  file: 'Local file',
  protected: 'Protected page',
  changed: 'Page changed',
  inactive: 'Chrome inactive',
  paused: 'Paused',
  ended: 'Session ended',
  restricted: 'Prompt unavailable',
  timeout: 'AI timed out',
  unavailable: 'AI unavailable',
  error: 'AI check failed',
  unsure: 'AI unsure',
  disabled: 'AI off',
  pass: 'Allowed in this tab',
  closed: 'Tab closed',
  cached: 'Earlier check',
}
export const sources = {
  domain: 'Block first',
  nano: 'Gemini Nano',
  unresolved: 'No AI verdict',
  labels: 'Site labels',
  rules: 'Demo',
  user: 'Your correction',
}
