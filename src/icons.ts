const paths = {
  logo: 'M12 22C4 22 1 17 2 11 3 6 7 3 12 2c5 1 9 4 10 9 1 6-2 11-10 11Z M12 22C5 19 7 11 12 6c5 5 7 13 0 16Z M12 22v-9 M2 13c4 0 7 2 10 9 3-7 6-9 10-9',
  map: 'M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0ZM15 10a3 3 0 1 1-6 0 3 3 0 1 1 6 0Z',
  shield: 'M12 2 3 5v6c0 6 5 9 9 11 4-2 9-5 9-11V5L12 2ZM8 12l3 3 5-6',
  moon: 'M20 14A9 9 0 0 1 10 3a9.5 9.5 0 1 0 10 11ZM17 3v6m-3-3h6',
  sun: 'M18 12a6 6 0 1 1-12 0 6 6 0 1 1 12 0ZM12 1v2m0 18v2M1 12h2m18 0h2M4 4l2 2m12 12 2 2M4 20l2-2M18 6l2-2',
  orbit: 'M18.5 12a6.5 6.5 0 1 1-13 0 6.5 6.5 0 1 1 13 0ZM5 12C-4 21 6 20 14 15S26 2 17 7',
  walk: 'M15 4a2 2 0 1 1-4 0 2 2 0 1 1 4 0ZM5 13l2-4 5-1 3 4 4 1M12 8l-2 7 5 2 1 5M10 15l-1 3-5 4',
  tour: 'M4 4h10a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2Zm12 6 6-4v12l-6-4',
  grove: 'M2 13a10 10 0 0 1 20 0c-5 2-15 2-20 0ZM10 15l-1 6h6l-1-6M6 10h.5M11 7h.5M16 10h.5',
  pool: 'M3 10l5 1 3-8h4l2 8 5-2-4 10-6 3-6-3-3-9ZM8 11l4 11 5-11M11 3l2 4 2-4m-2 4-1 15',
  cliff: 'M2 11l10-4 10 4-10 4-10-4Zm2 4 8 4 8-4M8 20l4 2 4-2M7 6V2m10 4V2',
  core: 'M12 2 8 9l4 13 4-13-4-7ZM6 8C-7 13 20 18 22 12c0-2-2-3-4-4M12 2v20',
  tune: 'M3 6h4m4 0h10M3 12h10m4 0h4M3 18h4m4 0h10M11 6a2 2 0 1 1-4 0 2 2 0 0 1 4 0Zm6 6a2 2 0 1 1-4 0 2 2 0 0 1 4 0Zm-6 6a2 2 0 1 1-4 0 2 2 0 0 1 4 0Z',
  book: 'M12 6Q7 3 2 5v15q5-2 10 1 5-3 10-1V5q-5-2-10 1v15M6 9l2 .4m8 0 2-.4M6 13l2 .4m8 0 2-.4',
  volume: 'M3 9h4l5-5v16l-5-5H3V9Zm13-1c2 2 2 6 0 8m3-11c4 4 4 10 0 14',
  mute: 'M3 9h4l5-5v16l-5-5H3V9Zm13 0 6 6m0-6-6 6',
  reset: 'M3 11a9 9 0 1 1 2 7M3 4v7h7',
  close: 'M6 6l12 12M6 18 18 6',
  pulse: 'M2 12h5l3-9 4 18 3-9h5',
  scan: 'M3 8V4h5m8 0h5v4m0 8v4h-5m-8 0H3v-4M2 12h20',
  cross: 'M20 12a8 8 0 1 1-16 0 8 8 0 1 1 16 0ZM12 1v5m0 12v5M1 12h5m12 0h5',
  lock: 'M5 10h14v11H5zM8 10V6a4 4 0 1 1 8 0v4m-4 5v2',
  arrow: 'M4 12h16m-6-6 6 6-6 6',
}
export type Icon = keyof typeof paths
export function icon(name: Icon) {
  return `<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round"><path d="${paths[name]}"/></svg>`
}
