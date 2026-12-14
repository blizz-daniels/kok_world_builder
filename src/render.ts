import { assets, groupColors } from './assets.ts'
import {
  type MapObject,
  type Point,
  type Project,
  type Template,
  add,
  bounds,
  isLine,
  linePoints,
  polygon,
  roadSide,
} from './model.ts'
export const NS = 'http://www.w3.org/2000/svg'
export const esc = (s: unknown) =>
  String(s ?? '').replace(
    /[&<>"']/g,
    (c) =>
      ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[
        c
      ]!,
  )
export const pts = (p: Point[]) =>
  p.map((v) => v.map((x) => +x.toFixed(3)).join(',')).join(' ')
export const svg = <K extends keyof SVGElementTagNameMap>(tag: K) =>
  document.createElementNS(NS, tag)
const line = (p: Point[], attrs: string) =>
  '<polyline points="' + pts(p) + '" ' + attrs + '/>'
const poly = (p: Point[], attrs: string) =>
  '<polygon points="' + pts(p) + '" ' + attrs + '/>'
const allowedTags = new Set([
  'g',
  'path',
  'rect',
  'circle',
  'ellipse',
  'line',
  'polyline',
  'polygon',
])
const allowedAttrs = new Set([
  'viewBox',
  'd',
  'x',
  'y',
  'width',
  'height',
  'cx',
  'cy',
  'r',
  'rx',
  'ry',
  'x1',
  'x2',
  'y1',
  'y2',
  'points',
  'transform',
  'fill',
  'stroke',
  'stroke-width',
  'stroke-linecap',
  'stroke-linejoin',
  'stroke-dasharray',
  'fill-opacity',
  'stroke-opacity',
  'opacity',
  'fill-rule',
])
export function cleanSVG(source: string) {
  const root = new DOMParser().parseFromString(
    source,
    'image/svg+xml',
  ).documentElement
  if (root.localName !== 'svg') throw Error('Choose a valid SVG document')
  const visit = (el: Element): string => {
    if (!allowedTags.has(el.localName)) return ''
    const attributes = [...el.attributes]
      .filter(
        (a) =>
          allowedAttrs.has(a.name) &&
          !/[<>]|url\s*\(|javascript:|https?:|data:/i.test(a.value),
      )
      .map((a) => ' ' + a.name + '="' + esc(a.value) + '"')
      .join('')
    return (
      '<' +
      el.localName +
      attributes +
      '>' +
      [...el.children].map(visit).join('') +
      '</' +
      el.localName +
      '>'
    )
  }
  const rawView = root
    .getAttribute('viewBox')
    ?.trim()
    .split(/[ ,]+/)
    .map(Number)
  const numeric = (value: string | null) => parseFloat(value ?? '')
  const view =
    rawView?.length === 4 &&
    rawView.every(Number.isFinite) &&
    rawView[2] > 0 &&
    rawView[3] > 0
      ? rawView
      : [
          0,
          0,
          numeric(root.getAttribute('width')) || 100,
          numeric(root.getAttribute('height')) || 100,
        ]
  const content = [...root.children].map(visit).join('')
  if (!content) throw Error('SVG contains no supported vector shapes')
  const presentation = [...root.attributes]
    .filter(
      (a) =>
        allowedAttrs.has(a.name) &&
        !['width', 'height', 'viewBox', 'x', 'y'].includes(a.name) &&
        !/[<>]|url\s*\(|javascript:|https?:|data:/i.test(a.value),
    )
    .map((a) => ' ' + a.name + '="' + esc(a.value) + '"')
    .join('')
  return { view, content: '<g' + presentation + '>' + content + '</g>' }
}
const colorOf = (o: MapObject, fallback: string) =>
  typeof o.properties.color === 'string' &&
  /^#[0-9a-f]{3,8}$/i.test(o.properties.color)
    ? o.properties.color
    : fallback
export function objectMarkup(
  o: MapObject,
  definition?: Template,
  simple = false,
) {
  const { width: w, length: l } = o.dimensions,
    x = -w / 2,
    z = -l / 2
  const shape = polygon(o)
  const color = colorOf(
    o,
    definition ? (groupColors[definition.group] ?? '#aba18a') : '#a49d84',
  )
  if (definition?.symbol) {
    try {
      const { view, content } = cleanSVG(definition.symbol)
      return (
        '<svg x="' +
        x +
        '" y="' +
        z +
        '" width="' +
        w +
        '" height="' +
        l +
        '" viewBox="' +
        view.join(' ') +
        '" preserveAspectRatio="none">' +
        content +
        '</svg>'
      )
    } catch {
      return poly(shape, 'fill="' + color + '"')
    }
  }
  if (o.category === 'road' && isLine(o)) {
    const shoulder = Math.max(0, Number(o.properties.shoulder) || 0),
      walk = Math.max(0, Number(o.properties.sidewalk) || 0),
      drain = Math.max(0, Number(o.properties.drainage) || 0)
    const surface = String(o.properties.surface)
    const roadColor = ['red-earth', 'dirt', 'gravel'].includes(surface)
      ? '#796454'
      : surface === 'concrete'
        ? '#78796f'
        : '#62675f'
    const outside = poly(
      roadSide(o, 1.5 + shoulder + walk + drain),
      'fill="#333833" stroke="#a4a28c" stroke-opacity=".56" stroke-width=".65"',
    )
    const extras =
      shoulder + walk + drain
        ? poly(roadSide(o, shoulder + walk), 'fill="#929286"')
        : ''
    const inside = poly(roadSide(o), 'fill="' + roadColor + '"')
    const marking =
      w >= 7
        ? line(
            linePoints(o),
            'fill="none" stroke="#d1c294" stroke-opacity=".53" stroke-width=".65" stroke-dasharray="4 5"',
          )
        : ''
    return outside + extras + inside + marking
  }
  if (o.category === 'vegetation' && o.geometry.type === 'circle') {
    if (simple) return '<circle r="' + w / 2 + '" fill="' + color + '"/>'
    if (o.subcategory === 'palm-tree' || o.subcategory === 'coconut-tree') {
      const leaves = Array.from(
        { length: 6 },
        (_, i) =>
          '<ellipse cy="' +
          -w * 0.24 +
          '" rx="' +
          w * 0.12 +
          '" ry="' +
          w * 0.34 +
          '" transform="rotate(' +
          i * 60 +
          ')" fill="' +
          color +
          '" stroke="#a9ae7a" stroke-opacity=".38" stroke-width=".38"/>',
      ).join('')
      return (
        '<circle cx="1.7" cy="1.9" r="' +
        w * 0.48 +
        '" fill="#171f1a" opacity=".4"/>' +
        leaves +
        '<circle r="' +
        w * 0.1 +
        '" fill="#a1a780"/>'
      )
    }
    return (
      '<circle cx="1.7" cy="2.1" r="' +
      w * 0.5 +
      '" fill="#202922" opacity=".56"/><circle r="' +
      w * 0.5 +
      '" fill="' +
      color +
      '" stroke="#252f25" stroke-width=".65"/><circle cx="' +
      -w * 0.12 +
      '" cy="' +
      -w * 0.14 +
      '" r="' +
      w * 0.29 +
      '" fill="#a6b289" opacity=".18"/>'
    )
  }
  if (
    o.category === 'building' &&
    !isLine(o) &&
    !['circle', 'ellipse', 'point'].includes(o.geometry.type)
  ) {
    const b = bounds(shape)
    const center: Point = [(b.x + b.maxX) / 2, (b.z + b.maxZ) / 2]
    const light = poly(
      shape,
      'fill="' +
        color +
        '" stroke="#4b4136" stroke-width=".85" stroke-linejoin="round"',
    )
    const facets = simple
      ? ''
      : shape
          .map((p, i) =>
            poly(
              [p, shape[(i + 1) % shape.length], center],
              'fill="' +
                (i % 3 === 0 ? '#fff2d6' : '#33291e') +
                '" opacity="' +
                (i % 3 === 0 ? '.17' : i % 3 === 1 ? '.25' : '.06') +
                '"',
            ),
          )
          .join('')
    return (
      poly(
        shape.map((p) => add(p, [2.4, 2.9])),
        'fill="#151c18" opacity=".55"',
      ) +
      light +
      facets
    )
  }
  if (o.category === 'district')
    return poly(
      shape,
      'fill="' +
        color +
        '" fill-opacity=".19" stroke="' +
        color +
        '" stroke-opacity=".86" stroke-width="1.15" stroke-dasharray="5 4" stroke-linejoin="round"',
    )
  if (o.category === 'water')
    return poly(
      shape,
      'fill="' +
        color +
        '" stroke="#80a3a0" stroke-opacity=".7" stroke-width="1.3"',
    )
  if (o.category === 'terrain' || o.category === 'parcel')
    return poly(
      shape,
      'fill="' +
        color +
        '" stroke="#929878" stroke-opacity=".23" stroke-width=".65"',
    )
  if (
    o.subcategory === 'football-pitch' ||
    o.subcategory === 'basketball-court'
  ) {
    return (
      poly(shape, 'fill="#566b49" stroke="#97a682" stroke-width="1"') +
      '<rect x="' +
      (x + 3) +
      '" y="' +
      (z + 3) +
      '" width="' +
      Math.max(1, w - 6) +
      '" height="' +
      Math.max(1, l - 6) +
      '" fill="none" stroke="#b0bc9a" stroke-width=".8"/>' +
      '<path d="M0 ' +
      (z + 3) +
      'V' +
      (-z - 3) +
      '" stroke="#b0bc9a" stroke-width=".8"/><circle r="' +
      Math.min(w, l) * 0.16 +
      '" fill="none" stroke="#b0bc9a" stroke-width=".8"/>'
    )
  }
  if (o.geometry.type === 'point')
    return '<circle r="5" fill="#211b2c" stroke="#d3a2e2" stroke-width="1.2"/><path d="M-3 0H3M0-3V3" stroke="#d3a2e2" stroke-width="1"/>'
  if (isLine(o))
    return line(
      linePoints(o),
      'fill="none" stroke="' +
        color +
        '" stroke-width="' +
        Math.max(1, w) +
        '" stroke-linecap="round" stroke-linejoin="round"',
    )
  if (o.geometry.type === 'circle' || o.geometry.type === 'ellipse')
    return (
      '<ellipse rx="' +
      w / 2 +
      '" ry="' +
      l / 2 +
      '" fill="' +
      color +
      '" stroke="#252b28" stroke-width=".8"/>'
    )
  return poly(
    shape,
    'fill="' +
      color +
      '"' +
      (o.geometry.type === 'region'
        ? ' fill-opacity=".42" stroke-dasharray="3 3"'
        : '') +
      ' stroke="#aeaf97" stroke-width=".8"',
  )
}
export function transformMarkup(o: MapObject) {
  const [x, , z] = o.transform.position,
    [sx, , sz] = o.transform.scale
  return (
    'translate(' +
    x +
    ' ' +
    z +
    ') rotate(' +
    o.transform.rotationY +
    ') scale(' +
    sx +
    ' ' +
    sz +
    ')'
  )
}
export function templateMap(p: Project) {
  return new Map([...assets, ...p.custom].map((t) => [t.id, t]))
}
export function thumbnail(t: Template) {
  const color = groupColors[t.group] ?? groupColors.Custom
  const body = t.symbol
    ? (() => {
        try {
          const { view, content } = cleanSVG(t.symbol)
          return (
            '<svg x="3" y="3" width="26" height="26" viewBox="' +
            view.join(' ') +
            '">' +
            content +
            '</svg>'
          )
        } catch {
          return ''
        }
      })()
    : t.category === 'vegetation'
      ? '<path d="M16 25v-7" stroke="#a58969" stroke-width="2"/><circle cx="16" cy="13" r="8" fill="' +
        color +
        '" opacity=".49"/><circle cx="13" cy="11" r="5" fill="' +
        color +
        '" opacity=".72"/>'
      : t.category === 'road'
        ? '<path d="M4 24C13 24 11 8 27 8" fill="none" stroke="' +
          color +
          '" stroke-width="8" opacity=".56"/><path d="M4 24C13 24 11 8 27 8" fill="none" stroke="#d7c79c" stroke-width=".9" stroke-dasharray="3 2"/>'
        : t.category === 'building'
          ? '<path d="M5 9h22v15H5z" fill="' +
            color +
            '" opacity=".55"/><path d="M5 9l11 7 11-7M16 16v8M5 24h22V9H5z" fill="none" stroke="' +
            color +
            '" stroke-width="1"/>'
          : t.category === 'gameplay'
            ? '<circle cx="16" cy="16" r="8" fill="none" stroke="' +
              color +
              '"/><path d="M11 16h10m-5-5v10" stroke="' +
              color +
              '"/>'
            : '<path d="M6 10l13-4 8 10-8 10-13-4z" fill="' +
              color +
              '" fill-opacity=".35" stroke="' +
              color +
              '" stroke-width="1.2"/>'
  return '<svg viewBox="0 0 32 32" aria-hidden="true">' + body + '</svg>'
}
export function mapSVG(p: Project, showMarkers: boolean) {
  const definitions = templateMap(p),
    [x, , z] = p.world.origin
  const order = p.layers
  const content = order
    .filter((l) => l.visible)
    .map(
      (l) =>
        '<g id="' +
        esc(l.id) +
        '">' +
        p.objects
          .filter(
            (o) =>
              o.layerId === l.id && (showMarkers || o.category !== 'gameplay'),
          )
          .map(
            (o) =>
              '<g id="' +
              esc(o.id) +
              '" transform="' +
              transformMarkup(o) +
              '">' +
              objectMarkup(o, definitions.get(o.asset.templateId ?? '')) +
              '</g>',
          )
          .join('') +
        '</g>',
    )
    .join('')
  return (
    '<svg xmlns="' +
    NS +
    '" viewBox="' +
    [x, z, p.world.width, p.world.length].join(' ') +
    '"><title>' +
    esc(p.name) +
    '</title><rect x="' +
    x +
    '" y="' +
    z +
    '" width="' +
    p.world.width +
    '" height="' +
    p.world.length +
    '" fill="#41483c"/>' +
    content +
    '</svg>'
  )
}
