// All interface symbols share a 24-unit grid and are drawn at the user's display DPI.
const strokes={
  location:'M19.5 10c0 5.4-7.5 11.6-7.5 11.6S4.5 15.4 4.5 10a7.5 7.5 0 1 1 15 0ZM14.5 10a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0Z',
  weather:'M5.4 14.2a4.1 4.1 0 0 1 1-8.1 5.64 5.64 0 0 1 10.8 1.7 3.15 3.15 0 1 1 1.5 6.4H5.4ZM8 17l-1.45 3M13 17l-1.45 3M18 17l-1.45 3',
  sun:'M16.2 12a4.2 4.2 0 1 1-8.4 0 4.2 4.2 0 1 1 8.4 0ZM12 2v2.3M12 19.7V22M2 12h2.3M19.7 12H22M5 5l1.6 1.6M17.4 17.4 19 19M5 19l1.6-1.6M17.4 6.6 19 5',
  dusk:'M6 13.5a6 6 0 0 1 12 0M2 14h20M5 18h14M9 21h6M12 2v2M3.6 5.5 5.3 7M20.4 5.5 18.7 7',
  storm:'M4.9 14a3.76 3.76 0 1 1 1.5-7.35A5.66 5.66 0 0 1 17.4 8a3.1 3.1 0 1 1 1.7 6M12 11l-3.6 5.5H14L11.5 22M4.8 17l-1.1 2.4M19.7 17l-1.1 2.4',
  camera:'M2 8.8A2.3 2.3 0 0 1 4.3 6.5H7l1.7-3h6.6L17 6.5h2.7A2.3 2.3 0 0 1 22 8.8v8.7a2.3 2.3 0 0 1-2.3 2.3H4.3A2.3 2.3 0 0 1 2 17.5ZM16.1 13a4.1 4.1 0 1 1-8.2 0 4.1 4.1 0 0 1 8.2 0Z',
  pause:'M7.8 5v14M16.2 5v14',
  resume:'M7 4.5v15L20 12Z',
  sound:'M3 9h4l5-4v14l-5-4H3ZM16 8a6 6 0 0 1 0 8M19 5a10 10 0 0 1 0 14',
  quiet:'M3 9h4l5-4v14l-5-4H3ZM16 9l6 6M16 15l6-6',
  graphics:'M3 5h4M12 5h9M3 12h9M17 12h4M3 19h3M11 19h10M7 3h5v4H7ZM12 10h5v4h-5ZM6 17h5v4H6Z',
  close:'M5 5l14 14M5 19 19 5',
  back:'M20 12H4m7 7-7-7 7-7',
  next:'M9 5l7 7-7 7',
  down:'M5 9l7 7 7-7',
  up:'M5 15l7-7 7 7',
  check:'M4 12.5 9.2 18 20 6',
  enter:'M9 5V3h11v18H9v-2M2 12h12m-5-5 5 5-5 5',
  power:'M12 2v9M6.5 5.8a8.5 8.5 0 1 0 11 0',
  drag:'M5.2 9.3C5.2.1 18.8.1 18.8 9.3v5.4c0 9.2-13.6 9.2-13.6 0ZM5.3 10.2h13.4M12 2.4v7.8',
  map:'M2.5 6 9 3l6 3 6.5-3v15L15 21l-6-3-6.5 3ZM9 3v15M15 6v15',
  expand:'M10 5 5 5l0 5M14 5h5v5M19 14v5h-5M5 14v5h5',
  left:'M3 12 11 5v4h10v6H11v4Z',
  right:'M21 12 13 5v4H3v6h10v4Z',
  beam:'M11 6q10-3 10 6t-10 6ZM3 7l5-1M3 11l5-1M3 15l5-1M3 19l5-1',
  reset:'M4 10a8 8 0 1 1 1.7 7M4 4v6h6',
  boost:'M12 3 4 11h5v10h6V11h5Z',
  brake:'M5 5a10 10 0 0 0 0 14M19 5a10 10 0 0 1 0 14M18 12a6 6 0 1 1-12 0 6 6 0 1 1 12 0ZM12 9v3m0 3v.1',
  rear:'M4 7h16l1.5 9H2.5ZM12 7V4M8 12l4-2 4 2',
  minus:'M5 12h14',plus:'M5 12h14M12 5v14',
  controls:'M3 4h18v16H3ZM7 8h.1M12 8h.1M17 8h.1M7 12h.1M12 12h.1M17 12h.1M8 16h8',
  mountain:'M2 19 10 5l4 7 3-5 6 12ZM7.5 9.6 10 12l2.5-2.4',
  parking:'M6 21V3h7a5.2 5.2 0 1 1 0 10.4H6',
  walk:'M12 4.2a1.2 1.2 0 1 1 2.4 0 1.2 1.2 0 1 1-2.4 0ZM6 12l1-3 4.8-1.7L16 11l3 1M11.8 7.3l-2 6.2L15 16l1 5M9.8 13.5 7.5 18 4 19',
  hand:'M6 12V7a1.6 1.6 0 1 1 3.2 0V4.4a1.6 1.6 0 1 1 3.2 0V6a1.6 1.6 0 1 1 3.2 0v2a1.6 1.6 0 1 1 3.2 0v6.4c0 9.2-11 8-12.3 4.5l-4-6a1.8 1.8 0 0 1 3-1.8L6 12Z'
}
export type Icon=keyof typeof strokes
export const weatherIcons:Icon[]=['weather','sun','dusk','storm']
export function icon(name:Icon){
  return '<svg class="icon i-'+name+'" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.82" stroke-linecap="round" stroke-linejoin="round"><path d="'+strokes[name]+'"/></svg>'
}
export const brand='<div class="wordmark"><svg viewBox="0 0 96 48" aria-hidden="true"><use href="#wing"/></svg>Kestrel <span>Pass</span></div>'
