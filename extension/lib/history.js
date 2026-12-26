// The only consumer of chrome.history is the report opened by the user.
// Domain labels describe the site as a whole, never the intent of a specific tab.
const entertainment = new Set(
  'netflix.com reddit.com twitch.tv tiktok.com instagram.com disneyplus.com spotify.com hulu.com max.com crunchyroll.com primevideo.com vimeo.com pinterest.com facebook.com x.com twitter.com soundcloud.com roblox.com steampowered.com bilibili.com dailymotion.com 9gag.com threads.net'.split(
    ' ',
  ),
)
const mixed = new Set('youtube.com discord.com linkedin.com medium.com quora.com'.split(' '))
const study = new Set(
  'coursera.org khanacademy.org wikipedia.org edx.org instructure.com classroom.google.com scholar.google.com brilliant.org chegg.com quizlet.com desmos.com stackoverflow.com'.split(
    ' ',
  ),
)
export function labelFor(host, labels = {}) {
  if (Object.hasOwn(labels, host)) return labels[host]
  if (entertainment.has(host)) return 'Entertainment'
  if (mixed.has(host)) return 'Mixed'
  if (study.has(host) || /\.edu(\.\w+)?$/.test(host)) return 'Study'
  return 'Other'
}
export function normalizeSite(url) {
  try {
    const u = new URL(url)
    if (!['http:', 'https:'].includes(u.protocol)) return null
    const host = u.hostname.replace(/^(www\.|m\.)/, '').replace(/\.$/, '')
    // Combine regional pages and player subdomains for known sites only.
    const parent = host.split('.').slice(-2).join('.')
    return entertainment.has(parent) || mixed.has(parent) || study.has(parent) ? parent : host
  } catch {
    return null
  }
}

export async function analyzeHistory(api, signal, onProgress = () => {}, end = Date.now()) {
  const startTime = end - 30 * 86400000,
    size = 500
  const sites = new Map(),
    seen = new Set()
  let endTime = end,
    skipped = 0
  while (endTime > startTime) {
    signal.throwIfAborted()
    const batch = await api.search({ text: '', startTime, endTime, maxResults: size })
    if (!batch.length) break
    const items = batch.filter((row) => {
      if (seen.has(row.id)) return false
      seen.add(row.id)
      return true
    })
    let next = 0
    async function count() {
      while (next < items.length) {
        signal.throwIfAborted()
        const item = items[next++],
          host = normalizeSite(item.url)
        if (!host || host in Object.prototype) continue
        // HistoryItem.visitCount is lifetime, even for a time-bounded search.
        let visits = 0
        if (item.visitCount === 1 && item.lastVisitTime >= startTime && item.lastVisitTime <= end)
          visits = 1
        else {
          try {
            const rows = await api.getVisits({ url: item.url })
            visits = rows.filter(
              (v) =>
                v.visitTime >= startTime && v.visitTime <= end && !v.transition?.endsWith('subframe'),
            ).length
          } catch {
            skipped++
          }
        }
        if (visits) sites.set(host, (sites.get(host) || 0) + visits)
      }
    }
    await Promise.all(Array.from({ length: 10 }, count))
    onProgress(seen.size)
    if (batch.length < size) break
    const oldest = Math.min(...batch.map((i) => i.lastVisitTime))
    if (!Number.isFinite(oldest) || oldest >= endTime) {
      skipped++
      break
    }
    // Overlap boundary timestamps and deduplicate URL IDs across batches.
    endTime = oldest + 0.001
    if (!items.length) {
      skipped++
      break
    }
  }
  return {
    rows: [...sites]
      .map(([host, visits]) => ({ host, visits }))
      .sort((a, b) => b.visits - a.visits || a.host.localeCompare(b.host)),
    skipped,
  }
}
