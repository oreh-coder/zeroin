export const defaultBlocks = ['facebook.com', 'messenger.com', 'youtube.com']

// Accept a pasted web address but keep only the domain. Rules include subdomains.
export function parseDomain(value) {
  const input = String(value ?? '').trim()
  if (!input || /[\s\\*]/.test(input)) return null
  try {
    const url = new URL(/^https?:\/\//i.test(input) ? input : 'https://' + input)
    const host = url.hostname.replace(/^www\./, '').replace(/\.$/, '')
    if (url.username || url.password || host.length > 253 || !host.includes('.')) return null
    if (host.split('.').some((part) => !/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(part))) return null
    return host
  } catch {
    return null
  }
}

export function matchesDomain(host, list) {
  return list.some((domain) => host === domain || host.endsWith('.' + domain))
}
