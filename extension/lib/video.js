// Only classify individual videos. Never treat every YouTube page, live stream
// or Short as off task. The ID and extracted fields are transient.
export function youtubeId(url) {
  const { hostname, pathname, searchParams } = url
  if (!/^(?:(?:www|m|music)\.)?youtube\.com$/.test(hostname)) return null
  const id =
    pathname === '/watch'
      ? searchParams.get('v')
      : pathname.match(/^\/(?:live|shorts|embed)\/([^/]+)/)?.[1]
  return /^[\w-]{1,64}$/.test(id || '') ? id : null
}

// Executed in the isolated world. YouTube often retains the previous video's
// head tags and player while updating the URL. Only use matching metadata.
export function readVideo(id) {
  const url = new URL(location.href)
  const current = url.pathname === '/watch' ? url.searchParams.get('v') : url.pathname.split('/')[2]
  if (current !== id || document.visibilityState === 'hidden') return null
  const watch = document.querySelector('ytd-watch-flexy[video-id]:not([hidden])')
  const samePlayer = watch?.getAttribute('video-id') === id
  const meta = (key) => document.querySelector('meta[itemprop="' + key + '"]')?.content || ''
  const sameHead = meta('videoId') === id
  if (!samePlayer && !sameHead) return null
  const field = (selector) =>
    samePlayer ? watch.querySelector(selector)?.textContent?.trim() || '' : ''
  const channel =
    field('#owner ytd-channel-name a, #owner #channel-name a') ||
    (sameHead && document.querySelector('[itemprop="author"] [itemprop="name"]')?.content) ||
    ''
  const title =
    field('#title h1, h1.ytd-watch-metadata') ||
    (sameHead && document.querySelector('meta[property="og:title"]')?.content) ||
    ''
  return {
    title: title.slice(0, 320),
    channel: channel.slice(0, 120),
    genre: sameHead ? meta('genre').slice(0, 60) : '',
    live:
      !!(samePlayer && watch.querySelector('.ytp-live-badge')?.getClientRects().length) ||
      (sameHead && meta('isLiveBroadcast').toLowerCase() === 'true'),
  }
}
