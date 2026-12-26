import { mount } from './lib/ui.js'
import { analyzeHistory } from './lib/history.js'
import { availability } from './lib/model.js'

const historyPermission = { permissions: ['history'] }
mount({
  async send(msg) {
    const response = await chrome.runtime.sendMessage(msg)
    if (response.error) throw new Error(response.error)
    return response.state
  },
  listen(onChange) {
    chrome.storage.local.onChanged.addListener((changes) => {
      if (changes.state?.newValue) onChange(changes.state.newValue)
    })
  },
  availability,
  hasHistory: () => chrome.permissions.contains(historyPermission),
  requestHistory: () => chrome.permissions.request(historyPermission),
  revoke: () => chrome.permissions.remove(historyPermission),
  scan: (signal, progress) => analyzeHistory(chrome.history, signal, progress),
  lab: () => chrome.tabs.create({ url: 'lab.html' }),
})
