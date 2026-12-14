const paths: Record<string, string> = {
  logo: 'M12 2 22 7.5v9L12 22 2 16.5v-9L12 2Zm0 0v10m10-4.5L12 12 2 7.5m10 14.5V12M7 5l10 5.5v9',
  folder: 'M3 7V5h6l2 2h10v12H3z',
  save: 'M4 3h13l3 3v15H4zM8 3v6h8V3M8 21v-7h8v7',
  download: 'M12 3v12m-4-4 4 4 4-4M4 16v5h16v-5',
  upload: 'M12 16V4m-4 4 4-4 4 4M4 16v5h16v-5',
  image:
    'M3 4h18v16H3zM3 16l5-5 4 4 3-3 6 6m-4-9a1.5 1.5 0 1 1-3 0 1.5 1.5 0 0 1 3 0Z',
  chevron: 'm8 10 4 4 4-4',
  chevronright: 'm10 7 5 5-5 5',
  undo: 'M8 6 3 11l5 5m-5-5h11a5 5 0 0 1 5 5v2',
  redo: 'm16 6 5 5-5 5m5-5H10a5 5 0 0 0-5 5v2',
  grid: 'M4 4h16v16H4zM9 4v16m6-16v16M4 9h16M4 15h16',
  snap: 'M6 4v9a6 6 0 0 0 12 0V4h-4v9a2 2 0 0 1-4 0V4zM6 8h4m4 0h4',
  check: 'm5 12 4 4L19 6',
  shield: 'M12 3 4 6v6c0 4 4 7 8 9 4-2 8-5 8-9V6zM8 12l3 3 5-6',
  search: 'M15.5 15.5 21 21M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0Z',
  box: 'M12 2 21 7v10l-9 5-9-5V7zM3 7l9 5 9-5m-9 5v10',
  layers: 'm12 3 9 5-9 5-9-5zm-9 9 9 5 9-5M3 16l9 5 9-5',
  plus: 'M12 5v14M5 12h14',
  minus: 'M5 12h14',
  select: 'm5 3 14 10-7 1-3 7z',
  hand: 'M7 12V7a1.5 1.5 0 0 1 3 0v4-6a1.5 1.5 0 0 1 3 0v6-5a1.5 1.5 0 0 1 3 0v6-3a1.5 1.5 0 0 1 3 0v5a7 7 0 0 1-7 7h-1l-6-6a1.5 1.5 0 0 1 2-2l2 2',
  rect: 'M4 5h16v14H4z',
  circle: 'M20 12a8 8 0 1 1-16 0 8 8 0 0 1 16 0Z',
  ellipse: 'M21 12a9 6 0 1 1-18 0 9 6 0 0 1 18 0Z',
  polygon: 'm3 9 8-5 9 3 1 9-9 4-8-3z',
  line: 'm3 18 5-11 7 7 6-9',
  path: 'M3 18C9 18 5 4 12 6s3 12 9 10',
  pen: 'm4 20 4-1L20 7l-3-3L5 16zm10-13 3 3',
  point: 'M12 4v16M4 12h16m-4 0a4 4 0 1 1-8 0 4 4 0 0 1 8 0Z',
  brush: 'm13 14 8-8-3-3-8 8m3 3-3-3m3 3c0 5-4 7-10 6 4-2 1-6 7-9',
  road: 'M8 3 4 21m12-18 4 18M12 3v4m0 3v4m0 3v4',
  vertices: 'M4 4h3v3H4zm13 2h3v3h-3zm-7 12h3v3h-3zM7 5l10 2m1 2-6 9m-2 1L5 7',
  settings: 'M4 6h16M4 12h16M4 18h16M8 4v4m8 2v4m-6 2v4',
  fit: 'M9 4H4v5m11-5h5v5M4 15v5h5m11-5v5h-5',
  eye: 'M2 12s4-6 10-6 10 6 10 6-4 6-10 6S2 12 2 12Zm13 0a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z',
  eyeoff: 'm3 3 18 18M10 6c5-1 9 2 12 6l-3 3m-3 2c-5 3-10 0-14-5l4-4',
  lock: 'M6 10h12v10H6zm2 0V7a4 4 0 0 1 8 0v3',
  unlock: 'M6 10h12v10H6zm2 0V7a4 4 0 0 1 7-3',
  trash: 'M4 6h16M9 6V3h6v3M6 6l1 14h10l1-14M10 10v6m4-6v6',
  copy: 'M8 8h12v12H8zM5 16H4V4h12v1',
  paste: 'M8 4H5v17h14V4h-3m-8-1h8v4H8z',
  more: 'M5 12h1m5 0h1m5 0h1',
  close: 'm6 6 12 12M6 18 18 6',
  warning: 'M12 3 2 20h20zM12 9v5m0 3v.3',
  globe:
    'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0ZM3 12h18M12 3c5 5 5 13 0 18-5-5-5-13 0-18Z',
  arrow: 'M12 20V4m-5 5 5-5 5 5',
  move: 'M12 3v18M3 12h18M9 6l3-3 3 3M9 18l3 3 3-3M6 9l-3 3 3 3m12-6 3 3-3 3',
  building: 'M4 21V7l8-4 8 4v14M8 9v2m4-3v2m4-1v2m-8 3v2m4-3v2m4-1v2M2 21h20',
  leaf: 'M5 17C0 8 12 4 20 4c1 10-5 17-13 14m-3 3L15 10',
  help: 'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0ZM9 9a3 3 0 1 1 4 3c-1 1-1 1-1 2m0 3v.1',
}
export const icon = (name: string, size = 17) =>
  '<svg width="' +
  size +
  '" height="' +
  size +
  '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.55" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="' +
  (paths[name] ?? paths.box) +
  '"/></svg>'
