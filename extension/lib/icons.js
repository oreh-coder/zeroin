const paths = {
  activity: 'M3 12a9 9 0 1 1 3 6.7M3 5v7h6m3-5v5l3 2',
  globe: 'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M3 12h18m-9-9c-5 4-5 14 0 18 5-4 5-14 0-18',
  block: 'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M6 6l12 12',
  skip: 'M4 12h16',
  chart: 'M4 20V10m8 10V4m8 16v-7',
  gear: 'M10 2h4l.65 2.45 2 .9 2.3-1.1 2.8 2.8-1.1 2.3.9 2 2.45.65v4l-2.45.65-.9 2 1.1 2.3-2.8 2.8-2.3-1.1-2 .9L14 26h-4l-.65-2.45-2-.9-2.3 1.1-2.8-2.8 1.1-2.3-.9-2L0 16v-4l2.45-.65.9-2-1.1-2.3 2.8-2.8 2.3 1.1 2-.9Z M16 14a4 4 0 1 1-8 0 4 4 0 1 1 8 0',
  back: 'M20 12H4m7 7-7-7 7-7',
  arrow: 'M4 12h16m-7 7 7-7-7-7',
  right: 'm9 6 6 6-6 6',
  down: 'm6 9 6 6 6-6',
  check: 'm5 12 4 4L19 6',
  clock: 'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0M12 6v6l4 2',
  play: 'M6 4.7c0-1 1-1.6 1.9-1l12 7.2a1.3 1.3 0 0 1 0 2.2l-12 7.2c-.9.6-1.9 0-1.9-1z',
  pause: 'M6 4h3v16H6zM15 4h3v16h-3z',
  stop: 'M5 5h14v14H5z',
  pencil: 'm4 15-1 6 6-1L21 8a2 2 0 0 0 0-3l-2-2a2 2 0 0 0-3 0zM14 5l5 5',
  shield: 'm12 2 8.5 3v6c0 5.4-3.8 9-8.5 11-4.7-2-8.5-5.6-8.5-11V5zM8 11.8l2.5 2.5 5.5-5.5',
  adjust: 'M3 7h5m4 0h9M3 17h9m4 0h5M12 7a2 2 0 1 1-4 0 2 2 0 1 1 4 0M16 17a2 2 0 1 1-4 0 2 2 0 1 1 4 0',
  sparkle: 'M10 4q1 8 8 9-7 1-8 9-1-8-8-9 7-1 8-9ZM19 2v6m-3-3h6',
  lock: 'M6 10V8a6 6 0 1 1 12 0v2M4 10h16v11H4zM12 14v3',
  external: 'M14 4h6v6m0-6L9 15M10 5H4v15h15v-6',
  reset: 'M3 11a9 9 0 1 1 2 7m-2-7V4m0 7h7',
  close: 'M5 5l14 14M5 19 19 5',
}
export function icon(name, size = 20) {
  const solid = ['play', 'stop', 'pause'].includes(name)
  return `<svg width="${size}" height="${size}" viewBox="${name === 'gear' ? '-2 0 28 28' : '0 0 24 24'}" aria-hidden="true" fill="${solid ? 'currentColor' : 'none'}" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="${name === 'chart' ? 3 : 2}"><path d="${paths[name]}"/></svg>`
}
