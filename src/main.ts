import './style.css'
import { assets, groupColors, template } from './assets.ts'
import {
  bounds,
  clone,
  distance,
  id,
  inPolygon,
  isLine,
  makeObject,
  nearestOn,
  newProject, enablePrecision, nudge, placement, sceneTemplate,
  outline,
  overlaps,
  pointGeometry,
  polygon,
  position,
  projectPoint,
  linePoints,
  random,
  resizeObject,
  setVertices,
  slug,
  SpatialIndex,
  sub,
  toLocal,
  toWorld,
  type GeometryType,
  type MapObject,
  type Point,
  type Project,
  type Template,
} from './model.ts'
import { demo, DEMO_ID } from './demo.ts'
import {
  exportBlueprint,
  importProject,
  roadGraph,
  serializeProject,
  validate,
  type Warning,
} from './blueprint.ts'
import { listProjects, removeProject, storeProject } from './storage.ts'
import {
  cleanSVG,
  esc,
  mapSVG,
  objectMarkup,
  pts,
  svg,
  templateMap,
  thumbnail,
  transformMarkup,
} from './render.ts'
import { icon } from './icons.ts'
import {
  readTraceImage,
  traceImageOpacity,
  TRACE_IMAGE_ACCEPT,
  TRACE_IMAGE_DEFAULT_OPACITY,
  TRACE_IMAGE_MAX_OPACITY,
  TRACE_IMAGE_MIN_OPACITY,
} from './trace-image.ts'

const q = <T extends Element = HTMLElement>(selector: string) =>
  document.querySelector<T>(selector)!
const action = (name: string, label: string, glyph?: string, extra = '') =>
  '<button type="button" class="action ' +
  extra +
  '" data-action="' +
  name +
  '">' +
  (glyph ? icon(glyph, 15) : '') +
  esc(label) +
  '</button>'
const toolButton = (name: string, label: string, glyph = name, extra = '') =>
  '<button type="button" class="tool-icon ' +
  extra +
  '" data-action="' +
  name +
  '" title="' +
  esc(label) +
  '" aria-label="' +
  esc(label) +
  '">' +
  icon(glyph, 16) +
  '</button>'
const tab = (name: string, label: string, glyph: string) =>
  '<button type="button" class="tab" data-action="' +
  name +
  '">' +
  icon(glyph, 15) +
  label +
  '</button>'
const bar = (name: string, label: string, glyph = name) =>
  '<button type="button" class="label" data-action="' +
  name +
  '" title="' +
  label +
  '">' +
  icon(glyph, 16) +
  '<span class="toolbar-text">' +
  label +
  '</span></button>'
const menuItem = (name: string, label: string, glyph: string, hint = '') =>
  '<button type="button" class="menu-item" data-action="' +
  name +
  '">' +
  icon(glyph, 15) +
  esc(label) +
  (hint ? '<small>' + esc(hint) + '</small>' : '') +
  '</button>'
const divider = '<span class="divider"></span>'
const toolList = [
  ['select', 'Select (V)', 'select'],
  ['hand', 'Pan (H or Space)', 'hand'],
  ['rectangle', 'Rectangle (R)', 'rect'],
  ['rotated', 'Rotated rectangle', 'rect'],
  ['circle', 'Circle', 'circle'],
  ['ellipse', 'Ellipse', 'ellipse'],
  ['polygon', 'Polygon (P)', 'polygon'],
  ['polyline', 'Polyline', 'line'],
  ['path', 'Editable curved path', 'path'],
  ['freehand', 'Freehand polygon', 'pen'],
  ['point', 'Point marker', 'point'],
  ['region', 'District / area region', 'polygon'],
  ['road', 'Draw road', 'road'],
  ['vertices', 'Edit vertices (E)', 'vertices'],
  ['brush', 'Vegetation brush (B)', 'brush'],
] as const
type Tool = (typeof toolList)[number][0] | 'placement'
const compactTools = new Set([
  'select',
  'hand',
  'rectangle',
  'polygon',
  'road',
  'vertices',
  'brush',
])
const app = q('#app')
app.innerHTML = `
<header class="topbar">
  <div class="brand"><span class="brandmark">${icon('logo', 23)}</span><div><strong>KoK World Blueprint Editor</strong><small>Kings of Kala</small></div></div>${divider}
  <button class="project-switch" data-action="projects" title="Open projects">${icon('folder', 16)}<span id="project-switch"></span>${icon('chevron', 15)}</button>
  <div class="spacer"></div><div class="saved" id="saved">${icon('check', 14)}<span>Saved locally</span></div>
  ${action('save', 'Save', 'save', 'hide-compact')}${action('export-menu', 'Export', 'download', 'primary')}
</header>
<nav class="toolbar" aria-label="Editing toolbar">
  ${bar('project-menu', 'File', 'folder')}${divider}
  ${toolButton('undo', 'Undo (Ctrl+Z)')}${toolButton('redo', 'Redo (Ctrl+Shift+Z)')}${divider}
  ${toolButton('copy', 'Copy (Ctrl+C)')}${toolButton('paste', 'Paste (Ctrl+V)')}${toolButton('duplicate', 'Duplicate (Ctrl+D)', 'box')}${toolButton('delete', 'Delete selected', 'trash')}${divider}
  ${bar('grid-menu', 'Grid', 'grid')}${bar('snap', 'Snap', 'snap')}${bar('trace-image', 'Trace image', 'image')}${divider}
  ${toolButton('zoom-out', 'Zoom out', 'minus')}<button type="button" class="zoom-read" data-action="fit" title="Fit map"></button>${toolButton('zoom-in', 'Zoom in', 'plus')}${toolButton('fit', 'Fit world', 'fit')}
  <span class="spacer"></span><div class="tools-end">${bar('project-settings', 'Settings', 'settings')}${bar('validate', 'Validate', 'shield')}${toolButton('help', 'Keyboard shortcuts', 'help')}</div>
</nav>
<div class="workspace">
  <aside class="sidebar left"><div class="tabs">${tab('assets-tab', 'Assets', 'box')}${tab('layers-tab', 'Layers', 'layers')}</div>
    <div class="left-inner" id="left-inner"></div><div class="asset-foot" id="asset-foot"></div>
  </aside>
  <main class="canvas-shell" id="canvas-shell">
    <svg class="canvas" id="canvas" tabindex="0" role="application" aria-label="Editable world map">
      <defs>
        <pattern id="grid-pattern" patternUnits="userSpaceOnUse"><path id="grid-line" fill="none" stroke="#a7b19a" stroke-opacity=".21" vector-effect="non-scaling-stroke" stroke-width=".6"/></pattern>
        <pattern id="ground-texture" width="22" height="22" patternUnits="userSpaceOnUse"><path d="M2 5h.6m11 8h.5m5 4h.8M7 19h.5" stroke="#adb59a" stroke-opacity=".14" stroke-width="1.1"/></pattern>
      </defs>
      <g id="map-root"><rect id="world-bg" fill="#424a3d"/><image id="trace-background" preserveAspectRatio="xMidYMid meet" pointer-events="none" aria-hidden="true"/><rect id="world-texture" fill="url(#ground-texture)" pointer-events="none"/>
      <g id="map-layers"></g><rect id="grid" fill="url(#grid-pattern)" pointer-events="none"/><rect id="boundary" fill="none" stroke="#adb59b" stroke-opacity=".7" vector-effect="non-scaling-stroke" pointer-events="none"/><g id="map-labels" pointer-events="none"></g><g id="overlay"></g></g>
    </svg>
    <span class="ruler-corner">m</span><div class="ruler-top"><svg id="ruler-x" aria-hidden="true"></svg></div><div class="ruler-left"><svg id="ruler-z" aria-hidden="true"></svg></div>
    <div class="map-heading"><strong id="map-title"></strong><span id="map-subtitle">Top-down · X/Z plane</span></div>
    <div class="map-tools">${toolList
      .filter(([name]) => compactTools.has(name))
      .map(
        ([name, label, glyph], i) =>
          ([2, 5].includes(i) ? '<span class="tool-divider"></span>' : '') +
          toolButton('tool:' + name, label, glyph),
      )
      .join(
        '',
      )}${toolButton('drawing-menu', 'More drawing tools', 'more')}</div>
    <svg class="compass" viewBox="0 0 54 64" aria-label="North points up"><text x="27" y="11" text-anchor="middle" fill="currentColor" font-size="10" font-family="monospace">N</text><circle cx="27" cy="36" r="19" fill="#272e29" fill-opacity=".65" stroke="currentColor" stroke-opacity=".39"/><path d="M27 19l7 25-7-5-7 5z" fill="#e8bb75"/><path d="M27 19v20l-7 5z" fill="#e7e3ce" opacity=".82"/><path d="M27 48v5M10 36h5m24 0h5" stroke="currentColor" stroke-opacity=".6"/></svg>
    <div class="map-bottom"><div class="scale" id="scale"></div><span class="map-hint" id="map-hint"></span></div>
  </main>
  <aside class="sidebar right"><div class="tabs">${tab('inspector-tab', 'Inspector', 'settings')}${tab('validation-tab', 'Validation', 'shield')}</div><div class="right-inner" id="right-inner"></div><div class="right-foot" id="right-foot"></div></aside>
</div>
<footer class="status" aria-label="Map status"><span id="coords">X 0.0 &nbsp; Z 0.0 m</span><span id="status-zoom"></span><span id="status-selection"></span><span class="optional" id="status-total"></span><span class="optional" id="status-dimensions"></span><span class="optional" id="status-grid"></span><span id="status-tool"></span><span class="spacer"></span><button class="status-warnings" data-action="validate"></button></footer>
<div class="popup" id="popup" hidden></div><div class="toast" id="toast" role="status" hidden></div><dialog id="dialog"></dialog>
<input type="file" id="file" hidden>
`

const initial = demo()
let project = initial.project
let selected = new Set<string>([initial.selected])
let assetChoice: string | null = null,
  selectedVertex: number | null = null
let leftTab = 'assets',
  rightTab = 'inspector',
  tool: Tool = 'select',
  activeLayer = 'buildings'
let search = '',
  recent: string[] = [],
  layerDrag = ''
const expandedGroups = new Set(['Residential'])
const collapsedSections = new Set(['Asset & model', 'Metadata'])
let clipboard: MapObject[] = [],
  past: Project[] = [],
  future: Project[] = []
let warnings: Warning[] = [],
  saveTimer = 0,
  validationTimer = 0,
  toastTimer = 0
let validationPreview = false,
  space = false
let crossingPreview: ReturnType<typeof roadGraph>['crossings'] = []
let camera = { x: 0, z: 0, zoom: 1 },
  fitScale = 1
let cursor: Point = [0, 0],
  draft: Point[] = []
let mapIndex: SpatialIndex | null = null
let definitions = templateMap(project)
let objects = new Map(project.objects.map((o) => [o.id, o]))
let simple = false,
  denseFoliage = false,
  brushSequence = 0
const brush = {
  radius: 28,
  density: 9,
  spacing: 5,
  seed: 42,
  randomRotation: true,
  randomScale: true,
  allowOverlap: false,
  asset: 'palm-tree',
}
const pathPlacement = { asset: 'streetlight', interval: 15 }
const mapElements = new Map<string, SVGGElement>(),
  layerElements = new Map<string, SVGGElement>()
const canvas = q<SVGSVGElement>('#canvas'),
  mapRoot = q<SVGGElement>('#map-root'),
  overlay = q<SVGGElement>('#overlay')
const dialog = q<HTMLDialogElement>('#dialog'),
  popup = q('#popup')

function message(text: string) {
  const target = q('#toast')
  target.textContent = text
  target.hidden = false
  window.clearTimeout(toastTimer)
  toastTimer = window.setTimeout(() => (target.hidden = true), 3200)
}
function setSaved(text: string) {
  q('#saved').innerHTML = icon('check', 14) + '<span>' + esc(text) + '</span>'
}
async function saveNow(notify = false) {
  window.clearTimeout(saveTimer)
  const item = project
  try {
    await storeProject(item)
    if (project.id === item.id) {
      localStorage.setItem('kok-last-project', item.id)
      setSaved('Saved locally')
    }
    if (notify) message('Project saved locally')
  } catch {
    setSaved('Save unavailable')
    if (notify)
      message('Local storage is unavailable. Download a project JSON copy.')
  }
}
function queueChecks() {
  setSaved('Saving…')
  window.clearTimeout(saveTimer)
  saveTimer = window.setTimeout(() => void saveNow(), 350)
  window.clearTimeout(validationTimer)
  validationTimer = window.setTimeout(() => runValidation(), 500)
}
function runValidation() {
  warnings = validate(project)
  crossingPreview = validationPreview
    ? roadGraph(project.objects).crossings
    : []
  renderStatus()
  if (rightTab === 'validation') renderInspector()
}
function refreshModel(rebuild = true) {
  definitions = templateMap(project)
  objects = new Map(project.objects.map((o) => [o.id, o]))
  mapIndex = null
  if (rebuild) renderMap()
  renderLeft()
  renderInspector()
  renderStatus()
}
function checkpoint() {
  past.push(clone(project))
  if (past.length > 36) past.shift()
  future = []
}
function edit(change: () => void, rebuild = true) {
  checkpoint()
  change()
  refreshModel(rebuild)
  queueChecks()
}
function history(direction: 'undo' | 'redo') {
  const source = direction === 'undo' ? past : future
  const target = direction === 'undo' ? future : past
  const next = source.pop()
  if (!next) return
  target.push(clone(project))
  project = next
  selected = new Set(
    [...selected].filter((key) => project.objects.some((o) => o.id === key)),
  )
  draft = []
  selectedVertex = null
  refreshModel()
  queueChecks()
}
function layerFor(o: MapObject) {
  return project.layers.find((l) => l.id === o.layerId)
}
const editable = (o: MapObject) =>
  layerFor(o)?.visible === true && !layerFor(o)?.locked
const selection = () =>
  [...selected]
    .map((key) => objects.get(key))
    .filter((o): o is MapObject => !!o)
const editableSelection = () => selection().filter(editable)
function select(items: Iterable<string>) {
  selected = new Set(items)
  selectedVertex = null
  if (denseFoliage) renderMap()
  else renderOverlay()
  renderInspector()
  renderStatus()
}
function setTool(next: Tool) {
  tool = next
  draft = []
  selectedVertex = null
  if (
    next === 'brush' &&
    assetChoice &&
    definitions.get(assetChoice)?.category === 'vegetation'
  )
    brush.asset = assetChoice
  canvas.dataset.tool = tool
  renderOverlay()
  renderInspector()
  renderLeft()
  renderStatus()
}
const worldPoint = (e: MouseEvent) =>
  projectPoint(e.clientX, e.clientY, canvas.getBoundingClientRect(), camera)
function view(focus?: ReturnType<typeof bounds>) {
  const width = canvas.clientWidth,
    height = canvas.clientHeight
  if (!width || !height) return
  const [x, , z] = project.world.origin
  fitScale = Math.min(
    Math.max(30, width - 106) / project.world.width,
    Math.max(30, height - 132) / project.world.length,
  )
  const b = focus ?? {
    x,
    z,
    width: project.world.width,
    length: project.world.length,
  }
  camera.zoom = focus
    ? Math.min(
        fitScale * 5,
        Math.max(
          fitScale,
          Math.min(
            width / (Math.max(20, b.width) * 2.2),
            height / (Math.max(20, b.length) * 2.2),
          ),
        ),
      )
    : fitScale
  camera.x =
    b.x + (b.width - width / camera.zoom) / 2 - (focus ? 0 : 18 / camera.zoom)
  camera.z =
    b.z + (b.length - height / camera.zoom) / 2 - (focus ? 0 : 10 / camera.zoom)
  updateView()
}
function zoomBy(factor: number, point?: Point) {
  const p = point ?? [canvas.clientWidth / 2, canvas.clientHeight / 2]
  const x = camera.x + p[0] / camera.zoom,
    z = camera.z + p[1] / camera.zoom
  camera.zoom = Math.max(
    fitScale * 0.16,
    Math.min(fitScale * 50, camera.zoom * factor),
  )
  camera.x = x - p[0] / camera.zoom
  camera.z = z - p[1] / camera.zoom
  updateView()
}
function updateView() {
  const { x, z, zoom } = camera
  canvas.setAttribute(
    'viewBox',
    [x, z, canvas.clientWidth / zoom, canvas.clientHeight / zoom].join(' '),
  )
  const nextSimple = zoom < fitScale * 0.65
  const nextDense = project.objects.length >= 1600 && zoom < 1.4
  if (nextSimple !== simple || nextDense !== denseFoliage) {
    simple = nextSimple
    denseFoliage = nextDense
    renderMap()
  }
  drawRulers()
  renderOverlay()
  renderStatus()
}
function drawRulers() {
  const interval =
    [
      1, 2, 5, 10, 20, 25, 50, 100, 200, 250, 500, 1000, 2000, 5000, 10000,
      25000, 100000,
    ].find((step) => step * camera.zoom >= 53) ?? 100000
  const axis = (axisStart: number, length: number, vertical: boolean) => {
    let output = ''
    const minor = interval / 5
    const offset = 22
    for (
      let i = Math.floor(axisStart / minor);
      i * minor < axisStart + length / camera.zoom;
      i++
    ) {
      const at = (i * minor - axisStart) * camera.zoom - offset
      if (at < 0) continue
      const major = i % 5 === 0
      output += vertical
        ? '<path d="M' + (major ? 11 : 16) + ' ' + at + 'H22"/>'
        : '<path d="M' + at + ' ' + (major ? 11 : 16) + 'V22"/>'
      if (major)
        output += vertical
          ? '<text x="9" y="' +
            (at + 2) +
            '" transform="rotate(-90 9 ' +
            (at + 2) +
            ')">' +
            +(i * minor).toFixed(2) +
            '</text>'
          : '<text x="' +
            (at + 3) +
            '" y="10">' +
            +(i * minor).toFixed(2) +
            '</text>'
    }
    return (
      '<g fill="#9ca69a" stroke="#788478" stroke-width=".6" font-family="monospace" font-size="8.5">' +
      output.replaceAll('<text ', '<text stroke="none" ') +
      '</g>'
    )
  }
  q('#ruler-x').innerHTML = axis(camera.x, canvas.clientWidth, false)
  q('#ruler-z').innerHTML = axis(camera.z, canvas.clientHeight, true)
  q('#scale').innerHTML =
    interval +
    ' m<i style="width:' +
    Math.min(150, interval * camera.zoom) +
    'px"></i>'
}
function renderMap() {
  const root = q('#map-layers')
  denseFoliage = project.objects.length >= 1600 && camera.zoom < 1.4
  const [x, , z] = project.world.origin
  const { width, length } = project.world
  for (const key of [
    'world-bg',
    'trace-background',
    'world-texture',
    'boundary',
    'grid',
  ]) {
    const el = q('#' + key)
    for (const [attr, value] of Object.entries({
      x,
      y: z,
      width,
      height: length,
    }))
      el.setAttribute(attr, String(value))
  }
  const trace = project.traceImage
  const background = q<SVGImageElement>('#trace-background')
  if (trace) {
    if (background.getAttribute('href') !== trace.dataUrl)
      background.setAttribute('href', trace.dataUrl)
    background.setAttribute('opacity', String(trace.opacity / 100))
    background.setAttribute('visibility', trace.visible ? 'visible' : 'hidden')
  } else {
    background.removeAttribute('href')
  }
  q('[data-action="trace-image"]').classList.toggle('active', !!trace?.visible)
  const grid = project.settings.grid
  for (const [attr, value] of Object.entries({
    x,
    y: z,
    width: grid,
    height: grid,
  }))
    q('#grid-pattern').setAttribute(attr, String(value))
  q('#grid-line').setAttribute('d', 'M ' + grid + ' 0 H 0 V ' + grid)
  q('#grid').setAttribute(
    'visibility',
    project.settings.showGrid ? 'visible' : 'hidden',
  )
  const children = new Map<string, MapObject[]>()
  for (const o of project.objects) {
    const values = children.get(o.layerId)
    if (values) values.push(o)
    else children.set(o.layerId, [o])
  }
  const layers = project.layers
  let previousLayer: Element | null = null
  for (const layer of layers) {
    let g = layerElements.get(layer.id)
    if (!g) {
      g = svg('g')
      g.dataset.layer = layer.id
      layerElements.set(layer.id, g)
    }
    g.setAttribute('display', layer.visible ? 'inline' : 'none')
    if (layer.locked) g.setAttribute('pointer-events', 'none')
    else g.removeAttribute('pointer-events')
    const layerPosition: Element | null = previousLayer
      ? previousLayer.nextElementSibling
      : root.firstElementChild
    if (layerPosition !== g) root.insertBefore(g, layerPosition)
    previousLayer = g
    let previousObject: Element | null = null
    const items = children.get(layer.id) ?? []
    const batch =
      layer.id === 'vegetation' && denseFoliage
        ? items.filter(
            (o) =>
              o.category === 'vegetation' &&
              o.geometry.type === 'circle' &&
              !selected.has(o.id) &&
              !definitions.get(o.asset.templateId ?? '')?.symbol,
          )
        : []
    const batched = new Set(batch.map((o) => o.id))
    drawFoliage(g, batch)
    if (batch.length) previousObject = g.firstElementChild
    for (const o of items) {
      if (batched.has(o.id)) {
        mapElements.get(o.id)?.remove()
        mapElements.delete(o.id)
        continue
      }
      let node = mapElements.get(o.id)
      if (!node) {
        node = svg('g')
        node.dataset.object = o.id
        mapElements.set(o.id, node)
      }
      const objectPosition: Element | null = previousObject
        ? previousObject.nextElementSibling
        : g.firstElementChild
      if (objectPosition !== node) g.insertBefore(node, objectPosition)
      previousObject = node
      updateObject(o)
    }
  }
  for (const [key, node] of mapElements)
    if (!objects.has(key)) {
      node.remove()
      mapElements.delete(key)
    }
  for (const [key, node] of layerElements)
    if (!layers.some((l) => l.id === key)) {
      node.remove()
      layerElements.delete(key)
    }
  q('#map-title').textContent = project.name
  q('#map-labels').innerHTML = project.objects
    .filter((o) => o.category === 'district' && layerFor(o)?.visible)
    .map((o) => {
      const [x, z] = position(o)
      const label = String(o.properties.label ?? o.name).toUpperCase()
      return (
        '<text class="map-district" x="' +
        x +
        '" y="' +
        z +
        '" text-anchor="middle" fill="#e2dfc5" font-size="' +
        (label.length > 18 ? 8.2 : 9.2) +
        '">' +
        esc(label) +
        '</text>'
      )
    })
    .join('')
  renderOverlay()
}
function drawFoliage(layer: SVGGElement, items: MapObject[]) {
  layer.querySelector('[data-foliage]')?.remove()
  if (!items.length) return
  const group = svg('g')
  group.dataset.foliage = String(items.length)
  const runs = new Map<string, string[]>()
  for (const o of items) {
    const [x, z] = position(o).map(fmt)
    const scale = Math.max(o.transform.scale[0], o.transform.scale[2])
    const r = Math.max(0.01, fmt((o.dimensions.width * scale) / 2))
    const color =
      typeof o.properties.color === 'string' &&
      /^#[0-9a-f]{3,8}$/i.test(o.properties.color)
        ? o.properties.color
        : '#79a68a'
    const parts = runs.get(color) ?? []
    parts.push(
      'M' +
        fmt(x - r) +
        ' ' +
        z +
        'a' +
        r +
        ' ' +
        r +
        ' 0 1 0 ' +
        2 * r +
        ' 0a' +
        r +
        ' ' +
        r +
        ' 0 1 0 ' +
        -2 * r +
        ' 0z',
    )
    runs.set(color, parts)
  }
  for (const [color, parts] of runs) {
    const path = svg('path')
    path.setAttribute('fill', color)
    path.setAttribute('d', parts.join(''))
    group.append(path)
  }
  layer.prepend(group)
}
function updateObject(o: MapObject) {
  const el = mapElements.get(o.id)
  if (!el) return
  const transform = transformMarkup(o)
  if (el.getAttribute('transform') !== transform)
    el.setAttribute('transform', transform)
  const key = JSON.stringify([
    o.geometry,
    o.dimensions,
    o.properties,
    o.asset.templateId,
    definitions.get(o.asset.templateId ?? '')?.symbol,
    simple,
  ])
  if (el.dataset.renderKey !== key) {
    el.innerHTML = objectMarkup(
      o,
      definitions.get(o.asset.templateId ?? ''),
      simple,
    )
    el.dataset.renderKey = key
  }
}
function renderOverlay() {
  const zoom = camera.zoom
  const r = 4.5 / zoom
  let mark = ''
  const fullSelection = selected.size <= 100
  if (!fullSelection) {
    const b = bounds(selection().flatMap(outline))
    mark =
      '<rect x="' +
      b.x +
      '" y="' +
      b.z +
      '" width="' +
      b.width +
      '" height="' +
      b.length +
      '" fill="none" stroke="#ffd188" stroke-dasharray="5 4" vector-effect="non-scaling-stroke" pointer-events="none"/>'
  }
  const picked = (fullSelection ? selection() : []).filter(
    (o) => layerFor(o)?.visible,
  )
  for (const o of picked) {
    const shape = outline(o)
    mark +=
      '<polygon points="' +
      pts(shape) +
      '" fill="#f5bd66" fill-opacity=".10" stroke="#ffd188" stroke-width="1.5" vector-effect="non-scaling-stroke" pointer-events="none"/>'
    if (
      picked.length !== 1 ||
      !editable(o) ||
      (tool !== 'select' && tool !== 'vertices')
    )
      continue
    if (tool === 'vertices') {
      const vertices = polygon(o).map((p) => toWorld(o, p))
      vertices.forEach(
        ([x, z], i) =>
          (mark +=
            '<circle data-handle="vertex" data-vertex="' +
            i +
            '" cx="' +
            x +
            '" cy="' +
            z +
            '" r="' +
            r +
            '" fill="' +
            (selectedVertex === i ? '#f2c079' : '#252c29') +
            '" stroke="#f8c67e" stroke-width="1.3" vector-effect="non-scaling-stroke"/>'),
      )
    } else {
      const w = o.dimensions.width / 2,
        l = o.dimensions.length / 2
      const b = bounds(shape)
      const handles = isLine(o)
        ? ([
            [b.x, b.z],
            [b.maxX, b.z],
            [b.maxX, b.maxZ],
            [b.x, b.maxZ],
          ] as Point[])
        : (
            [
              [-w, -l],
              [w, -l],
              [w, l],
              [-w, l],
            ] as Point[]
          ).map((p) => toWorld(o, p))
      for (const [x, z] of handles)
        mark +=
          '<rect data-handle="resize" x="' +
          (x - r) +
          '" y="' +
          (z - r) +
          '" width="' +
          r * 2 +
          '" height="' +
          r * 2 +
          '" rx="' +
          r * 0.2 +
          '" fill="#262d28" stroke="#ffcd82" stroke-width="1.2" vector-effect="non-scaling-stroke" style="cursor:nwse-resize"/>'
      const top = toWorld(o, [0, -l]),
        handle = toWorld(o, [0, -l - 19 / zoom])
      mark +=
        '<path d="M' +
        top.join(' ') +
        'L' +
        handle.join(' ') +
        '" stroke="#f9cc83" stroke-width="1" vector-effect="non-scaling-stroke" pointer-events="none"/><circle data-handle="rotate" cx="' +
        handle[0] +
        '" cy="' +
        handle[1] +
        '" r="' +
        r +
        '" fill="#30342c" stroke="#ffd18b" stroke-width="1.2" vector-effect="non-scaling-stroke" style="cursor:grab"/>'
    }
  }
  if (drag?.kind === 'box' || drag?.kind === 'shape') {
    const b = bounds([drag.start, cursor])
    mark +=
      '<rect x="' +
      b.x +
      '" y="' +
      b.z +
      '" width="' +
      b.width +
      '" height="' +
      b.length +
      '" fill="#f3ba65" fill-opacity=".13" stroke="#f3ba65" stroke-dasharray="4 3" vector-effect="non-scaling-stroke" pointer-events="none"/>'
  }
  if (draft.length) {
    const points = pts([...draft, cursor])
    const fill = ['polygon', 'freehand', 'region'].includes(tool)
      ? '#eab970'
      : 'none'
    mark +=
      '<polyline points="' +
      points +
      '" fill="' +
      fill +
      '" fill-opacity=".15" stroke="#f3ca88" stroke-width="1.3" stroke-dasharray="5 3" vector-effect="non-scaling-stroke" pointer-events="none"/>'
    for (const [x, z] of draft)
      mark +=
        '<circle cx="' +
        x +
        '" cy="' +
        z +
        '" r="' +
        r * 0.64 +
        '" fill="#edbd75" pointer-events="none"/>'
  }
  if (tool === 'brush')
    mark +=
      '<circle cx="' +
      cursor[0] +
      '" cy="' +
      cursor[1] +
      '" r="' +
      brush.radius +
      '" fill="#9ec69d" fill-opacity=".1" stroke="#b5d4a8" stroke-width="1" vector-effect="non-scaling-stroke" stroke-dasharray="4 3" pointer-events="none"/>'
  if (validationPreview) {
    for (const crossing of crossingPreview) {
      mark +=
        '<circle cx="' +
        crossing.point[0] +
        '" cy="' +
        crossing.point[1] +
        '" r="' +
        r * 1.25 +
        '" fill="#e6b15c" stroke="#5a4128" stroke-width="1" vector-effect="non-scaling-stroke" pointer-events="none"/>'
    }
  }
  overlay.innerHTML = mark
}
function renderStatus() {
  const pct = Math.round((camera.zoom / fitScale) * 100) + '%'
  q('.zoom-read').textContent = pct
  q('#status-zoom').textContent = pct
  q('#status-selection').textContent = selected.size + ' selected'
  q('#status-total').textContent =
    project.objects.length.toLocaleString() + ' objects'
  q('#status-dimensions').textContent =
    project.world.width.toLocaleString() +
    ' × ' +
    project.world.length.toLocaleString() +
    ' m'
  q('#status-grid').textContent = project.settings.snap ? 'Snap · ' + project.settings.grid + ' m' : 'Free placement'
  const labels: Record<Tool, string> = {
    select: 'Select',
    hand: 'Pan',
    rectangle: 'Rectangle',
    rotated: 'Rotated rectangle',
    circle: 'Circle',
    ellipse: 'Ellipse',
    polygon: 'Polygon',
    polyline: 'Polyline',
    path: 'Curved path',
    freehand: 'Freehand',
    point: 'Point',
    region: 'District region',
    road: 'Road',
    vertices: 'Edit vertices',
    brush: 'Vegetation brush',
    placement: 'Place asset',
  }
  q('#status-tool').textContent = labels[tool]
  const w = q('.status-warnings')
  w.classList.toggle('ok', warnings.length === 0)
  w.innerHTML =
    icon(warnings.length ? 'warning' : 'check', 13) +
    (warnings.length
      ? warnings.length + ' warning' + (warnings.length === 1 ? '' : 's')
      : 'No warnings')
  q('#project-switch').textContent = project.name
  const hints: Partial<Record<Tool, string>> = {
    select: 'Drag to select · Space to pan · Scroll to zoom',
    hand: 'Drag to pan · Scroll to zoom',
    vertices: 'Drag a vertex · Double-click an edge to insert',
    brush: 'Click or drag to paint vegetation',
    placement: 'Click to place · Esc to cancel',
    road: 'Click control points · Enter to finish',
    polygon: 'Click vertices · Enter to finish',
    region: 'Click district vertices · Enter to finish',
    polyline: 'Click points · Enter to finish',
    path: 'Click control points · Enter to finish',
    freehand: 'Drag to draw a footprint',
  }
  q('#map-hint').textContent = hints[tool] ?? 'Drag on the map to draw'
  const snap = q('[data-action=snap]')
  snap.classList.toggle('active', project.settings.snap)
  snap.setAttribute('aria-pressed', String(project.settings.snap))
  snap.title = project.settings.snap ? 'Switch to free placement' : 'Snap to the grid'
  snap.querySelector('.toolbar-text')!.textContent = project.settings.snap ? 'Snap' : 'Free'
  q('[data-action=grid-menu]').classList.toggle(
    'active',
    project.settings.showGrid,
  )
  for (const button of document.querySelectorAll<HTMLButtonElement>(
    '.map-tools .tool-icon',
  ))
    button.classList.toggle('active', button.dataset.action === 'tool:' + tool)
  q('[data-action=undo]').toggleAttribute('disabled', past.length === 0)
  q('[data-action=redo]').toggleAttribute('disabled', future.length === 0)
  for (const item of ['copy', 'duplicate', 'delete'])
    q('.toolbar [data-action=' + item + ']').toggleAttribute(
      'disabled',
      selected.size === 0,
    )
  q('.toolbar [data-action=paste]').toggleAttribute(
    'disabled',
    clipboard.length === 0,
  )
}
function renderLeft() {
  const root = q('#left-inner'),
    scroll = root.scrollTop
  q('[data-action=assets-tab]').classList.toggle('active', leftTab === 'assets')
  q('[data-action=layers-tab]').classList.toggle('active', leftTab === 'layers')
  if (leftTab === 'layers') {
    root.innerHTML =
      '<div class="layer-actions">' +
      action('layer-add', 'Layer', 'plus') +
      action('layer-delete', 'Remove', 'trash') +
      '</div>' +
      [...project.layers]
        .reverse()
        .map(
          (l) =>
            '<div class="layer-row" draggable="true" data-layer-row="' +
            esc(l.id) +
            '" style="' +
            (activeLayer === l.id ? 'background:#332b21' : '') +
            '">' +
            toolButton(
              'layer-visible:' + l.id,
              l.visible ? 'Hide layer' : 'Show layer',
              l.visible ? 'eye' : 'eyeoff',
              l.visible ? '' : 'off',
            ) +
            toolButton(
              'layer-lock:' + l.id,
              l.locked ? 'Unlock layer' : 'Lock layer',
              l.locked ? 'lock' : 'unlock',
              l.locked ? 'active' : 'off',
            ) +
            '<input aria-label="Layer name" data-layer-name="' +
            esc(l.id) +
            '" value="' +
            esc(l.name) +
            '"/>' +
            toolButton('layer-up:' + l.id, 'Move layer up', 'arrow') +
            '</div>',
        )
        .join('')
    q('#asset-foot').innerHTML =
      '<span>' +
      project.layers.length +
      ' layers</span><span>Drag to reorder</span>'
  } else {
    const focused = document.activeElement?.id === 'asset-search'
    const caret = focused
      ? q<HTMLInputElement>('#asset-search').selectionStart
      : null
    const list = [...assets, ...project.custom]
    const query = search.trim().toLowerCase()
    const matches = (t: Template) =>
      !query ||
      [t.name, t.category, t.group].some((value) =>
        value.toLowerCase().includes(query),
      )
    const entries = new Map<string, Template[]>()
    if (recent.length && !query)
      entries.set(
        'Recent',
        recent
          .map((key) => definitions.get(key))
          .filter((t): t is Template => !!t),
      )
    for (const item of list.filter(matches)) {
      const group = item.group || 'Custom'
      const items = entries.get(group) ?? []
      items.push(item)
      entries.set(group, items)
    }
    const group = (name: string, items: Template[]) =>
      '<details class="asset-group" data-group="' +
      esc(name) +
      '" ' +
      (query || expandedGroups.has(name) ? 'open' : '') +
      '><summary><span class="chev">' +
      icon('chevronright', 13) +
      '</span><i class="category-dot" style="background:' +
      (groupColors[name] ?? groupColors.Custom) +
      '"></i>' +
      esc(name) +
      '<span class="count">' +
      items.length +
      '</span></summary><div class="asset-list">' +
      items
        .map(
          (a) =>
            '<button type="button" class="asset-card ' +
            (a.id === assetChoice ? 'current' : '') +
            '" draggable="true" data-asset="' +
            esc(a.id) +
            '" title="Place ' +
            esc(a.name) +
            '"><span class="thumb">' +
            thumbnail(a) +
            '</span><span>' +
            esc(a.name) +
            '</span></button>',
        )
        .join('') +
      '</div></details>'
    root.innerHTML =
      '<div class="asset-search"><label>' +
      icon('search', 15) +
      '<input id="asset-search" aria-label="Search assets" placeholder="Search assets…" value="' +
      esc(search) +
      '" autocomplete="off"></label></div><div class="asset-head"><span class="section-label">Asset library</span><span class="spacer"></span>' +
      toolButton('custom-asset', 'Create custom asset', 'plus') +
      '</div><div class="asset-groups">' +
      ([...entries].map(([name, items]) => group(name, items)).join('') ||
        '<div class="empty">No assets match your search.</div>') +
      '</div>'
    if (focused) {
      const input = q<HTMLInputElement>('#asset-search')
      input.focus()
      if (caret !== null) input.setSelectionRange(caret, caret)
    }
    q('#asset-foot').innerHTML =
      '<span>' +
      list.length +
      ' assets</span><button data-action="custom-asset">+ Custom asset</button>'
  }
  root.scrollTop = scroll
}
function section(label: string, content: string, open = true) {
  return (
    '<details class="ins-section" data-section="' +
    esc(label) +
    '" ' +
    (open && !collapsedSections.has(label) ? 'open' : '') +
    '><summary><span class="section-label">' +
    esc(label) +
    '</span>' +
    icon('chevron', 14) +
    '</summary>' +
    content +
    '</details>'
  )
}
function input(
  label: string,
  key: string,
  value: unknown,
  type = 'text',
  unit = '',
  extra = '',
) {
  return (
    '<label class="field"><span>' +
    esc(label) +
    '</span><span class="' +
    (unit ? 'field-unit' : '') +
    '"><input aria-label="' +
    esc(label) +
    '" data-field="' +
    esc(key) +
    '" type="' +
    type +
    '" value="' +
    esc(value) +
    '" ' +
    (type === 'number' ? 'step="any" ' : '') +
    extra +
    '>' +
    (unit ? '<b>' + esc(unit) + '</b>' : '') +
    '</span></label>'
  )
}
function options(
  label: string,
  key: string,
  value: unknown,
  entries: [string, string][],
) {
  return (
    '<label class="field"><span>' +
    esc(label) +
    '</span><select data-field="' +
    esc(key) +
    '" aria-label="' +
    esc(label) +
    '">' +
    entries
      .map(
        ([val, text]) =>
          '<option value="' +
          esc(val) +
          '" ' +
          (String(value ?? '') === val ? 'selected' : '') +
          '>' +
          esc(text) +
          '</option>',
      )
      .join('') +
    '</select></label>'
  )
}
function checkbox(label: string, key: string, value: unknown) {
  return (
    '<label class="inline-field">' +
    esc(label) +
    '<input type="checkbox" data-field="' +
    esc(key) +
    '" ' +
    (value ? 'checked' : '') +
    '></label>'
  )
}
function textarea(label: string, key: string, value: unknown) {
  return (
    '<label class="field"><span>' +
    esc(label) +
    '</span><textarea data-field="' +
    esc(key) +
    '" aria-label="' +
    esc(label) +
    '" spellcheck="false">' +
    esc(value) +
    '</textarea></label>'
  )
}
const cols = (fields: string[], two = false) =>
  '<div class="field-grid ' +
  (two ? 'two' : '') +
  '">' +
  fields.join('') +
  '</div>'
const choice = (values: string[]): [string, string][] =>
  values.map((v) => [
    v,
    v.replaceAll('-', ' ').replace(/^./, (s) => s.toUpperCase()),
  ])
const fmt = (n: number) => +n.toFixed(3)
function renderInspector() {
  const root = q('#right-inner'),
    scroll = root.scrollTop
  q('[data-action=inspector-tab]').classList.toggle(
    'active',
    rightTab === 'inspector',
  )
  q('[data-action=validation-tab]').classList.toggle(
    'active',
    rightTab === 'validation',
  )
  q('#right-foot').innerHTML =
    icon('check', 14) + '<span>World units in metres</span>'
  if (rightTab === 'validation') {
    const graph = roadGraph(project.objects)
    root.innerHTML =
      '<div class="ins-section"><div class="ins-actions">' +
      action('validate', 'Run validation', 'shield') +
      action('connect-roads', 'Connect crossings', 'road') +
      '</div><p class="caption">' +
      warnings.length +
      ' findings · ' +
      graph.nodes.length +
      ' road nodes · ' +
      graph.edges.length +
      ' edges</p></div>' +
      (warnings.length
        ? warnings
            .slice(0, 1000)
            .map(
              (w, i) =>
                '<button class="warning-row ' +
                (w.error ? 'error' : '') +
                '" data-action="warning:' +
                i +
                '">' +
                icon('warning', 15) +
                '<span>' +
                esc(w.message) +
                '<small>' +
                esc(objects.get(w.objectId ?? '')?.name ?? 'Project') +
                '</small></span></button>',
            )
            .join('')
        : '<div class="empty">No validation warnings.</div>')
    root.scrollTop = scroll
    return
  }
  if (tool === 'brush') {
    root.innerHTML = section(
      'Vegetation brush',
      options(
        'Asset',
        'brush:asset',
        brush.asset,
        [...assets, ...project.custom]
          .filter((a) => a.category === 'vegetation' && a.type !== 'region')
          .map((a) => [a.id, a.name]),
      ) +
        cols([
          input('Radius', 'brush:radius', brush.radius, 'number', 'm'),
          input('Density', 'brush:density', brush.density, 'number'),
          input('Spacing', 'brush:spacing', brush.spacing, 'number', 'm'),
        ]) +
        input('Random seed', 'brush:seed', brush.seed, 'number') +
        checkbox(
          'Random rotation',
          'brush:randomRotation',
          brush.randomRotation,
        ) +
        checkbox('Random scale', 'brush:randomScale', brush.randomScale) +
        checkbox('Allow overlap', 'brush:allowOverlap', brush.allowOverlap),
    )
    return
  }
  if (selected.size !== 1) {
    root.innerHTML = selected.size
      ? '<div class="empty"><strong>' +
        selected.size +
        ' objects selected</strong><div class="ins-actions">' +
        action('group', 'Group') +
        action('ungroup', 'Ungroup') +
        action('align-x', 'Align X') +
        action('align-z', 'Align Z') +
        action('duplicate', 'Duplicate', 'copy') +
        action('delete', 'Delete', 'trash') +
        action('prefab', 'Save prefab', 'box') +
        '</div></div>'
      : '<div class="empty">' +
        icon('select', 18) +
        ' <strong>Select an object</strong><br>Choose an object on the map to edit its geometry and properties.</div>'
    return
  }
  const o = selection()[0]
  if (!o) {
    root.innerHTML = '<div class="empty">Select an object to inspect it.</div>'
    return
  }
  const p = o.properties,
    t = definitions.get(o.asset.templateId ?? '')
  const [x, y, z] = o.transform.position
  const thumb = t ? thumbnail(t) : icon('polygon', 23)
  const districts = project.objects.filter(
    (d) => d.category === 'district' && d.id !== o.id,
  )
  const size = o.dimensions
  const header =
    '<div class="inspector-head"><div class="thumb">' +
    thumb +
    '</div><div><strong>' +
    esc(o.name) +
    '</strong><small>' +
    esc(
      (t?.group ?? o.category) +
        ' · ' +
        (o.category === 'building'
          ? 'Building'
          : o.geometry.type.replace(/^./, (s) => s.toUpperCase())),
    ) +
    '</small></div>' +
    toolButton('object-menu', 'Object actions', 'more') +
    '</div>'
  const identity = section(
    'Object',
    input('Display name', 'name', o.name) +
      cols(
        [
          options(
            'Category',
            'category',
            o.category,
            choice([
              ...new Set([
                ...assets.map((a) => a.category),
                'generic',
                o.category,
              ]),
            ]),
          ),
          input('Subcategory', 'subcategory', o.subcategory),
        ],
        true,
      ) +
      options(
        'Layer',
        'layerId',
        o.layerId,
        project.layers
          .filter((l) => l.id === o.layerId || (l.visible && !l.locked))
          .map((l) => [l.id, l.name]),
      ) +
      (o.category !== 'district'
        ? options('District', 'districtId', o.districtId, [
            ['', 'Unassigned'],
            ...districts.map((d) => [d.id, d.name] as [string, string]),
          ])
        : input('Classification', 'prop:classification', p.classification)) +
      '<label class="field"><span>Object ID</span><input class="mono" readonly aria-label="Object ID" value="' +
      esc(o.id) +
      '"></label>',
  )
  const transform = section(
    'Transform',
    cols([
      input('X position', 'x', fmt(x), 'number', 'm'),
      input('Z position', 'z', fmt(z), 'number', 'm'),
      input('Elevation', 'y', fmt(y), 'number', 'm'),
    ]) +
      cols([
        input('Width', 'width', fmt(size.width), 'number', 'm'),
        input('Length', 'length', fmt(size.length), 'number', 'm'),
        input('Height', 'height', fmt(size.height), 'number', 'm'),
      ]) +
      input('Rotation', 'rotation', fmt(o.transform.rotationY), 'number', '°'),
  )
  const geometry = section(
    'Geometry',
    options(
      'Geometry type',
      'geometry',
      o.geometry.type,
      choice([
        'rectangle',
        'circle',
        'ellipse',
        'polygon',
        'polyline',
        'path',
        'point',
        'region',
      ]),
    ) +
      (['polygon', 'region', 'polyline', 'path'].includes(o.geometry.type)
        ? '<div class="ins-actions">' +
          action('tool:vertices', 'Edit vertices', 'vertices') +
          (selectedVertex !== null
            ? action('vertex-delete', 'Remove vertex', 'trash')
            : '') +
          '</div>'
        : '') +
      (o.category === 'district'
        ? input('Map label', 'prop:label', p.label ?? '')
        : ''),
  )
  let details = ''
  if (o.category === 'building')
    details = section(
      'Building',
      cols(
        [
          input('Floors', 'prop:floors', p.floors ?? 1, 'number'),
          options(
            'Roof type',
            'prop:roofType',
            p.roofType,
            choice(['hip', 'gable', 'flat', 'shed']),
          ),
        ],
        true,
      ) +
        options(
          'Construction status',
          'prop:constructionStatus',
          p.constructionStatus,
          choice([
            'completed',
            'under-construction',
            'partially-completed',
            'abandoned',
            'planned',
          ]),
        ) +
        input(
          'Architectural style',
          'prop:architecturalStyle',
          p.architecturalStyle ?? '',
        ) +
        input('Surface material', 'prop:surface', p.surface ?? '') +
        textarea(
          'Entrances · local X/Z pairs',
          'propjson:entrances',
          JSON.stringify(p.entrances ?? []),
        ) +
        checkbox('Occupied', 'prop:occupied', p.occupied) +
        checkbox(
          'Interior available',
          'prop:interiorAvailable',
          p.interiorAvailable,
        ),
    )
  if (o.category === 'road')
    details = section(
      'Road',
      cols([
        input('Lanes', 'prop:lanes', p.lanes ?? 2, 'number'),
        input('Speed limit', 'prop:speedLimit', p.speedLimit ?? 40, 'number'),
        options(
          'Traffic',
          'prop:traffic',
          p.traffic,
          choice(['two-way', 'one-way', 'reverse']),
        ),
      ]) +
        cols(
          [
            options(
              'Surface',
              'prop:surface',
              p.surface,
              choice(['asphalt', 'concrete', 'red-earth', 'dirt', 'gravel']),
            ),
            options(
              'Condition',
              'prop:condition',
              p.condition,
              choice(['good', 'fair', 'deteriorated', 'under-construction']),
            ),
          ],
          true,
        ) +
        cols([
          input('Sidewalk', 'prop:sidewalk', p.sidewalk ?? 0, 'number', 'm'),
          input('Drainage', 'prop:drainage', p.drainage ?? 0, 'number', 'm'),
          input('Shoulder', 'prop:shoulder', p.shoulder ?? 0, 'number', 'm'),
        ]) +
        input(
          'Variable widths · comma-separated',
          'list:widths',
          Array.isArray(p.widths) ? p.widths.join(', ') : '',
        ) +
        checkbox('Bridge segment', 'prop:bridge', p.bridge) +
        checkbox(
          'Intentional world-edge connection',
          'prop:worldExit',
          p.worldExit,
        ) +
        '<div class="ins-actions">' +
        action('connect-roads', 'Connect crossings', 'road') +
        action('path-placement', 'Place along line', 'plus') +
        '</div>',
    )
  if (o.category === 'vegetation' && o.geometry.type === 'region')
    details = section(
      'Vegetation region',
      cols([
        input('Density', 'prop:density', p.density ?? 0.4, 'number'),
        input('Seed', 'prop:seed', p.seed ?? 1, 'number'),
        options(
          'Distribution',
          'prop:distribution',
          p.distribution,
          choice(['random', 'grid', 'clustered']),
        ),
      ]) +
        input(
          'Permitted asset IDs',
          'list:permittedTypes',
          (Array.isArray(p.permittedTypes) ? p.permittedTypes : []).join(', '),
        ) +
        action('populate-region', 'Populate region', 'leaf'),
    )
  if (o.category === 'gameplay')
    details = section(
      'Gameplay',
      input('Target object ID', 'prop:targetId', p.targetId ?? ''),
    )
  const asset = section(
    'Asset & model',
    options('Asset reference', 'templateId', o.asset.templateId, [
      ['', 'None'],
      ...[...definitions.values()]
        .filter((a) => !a.members)
        .map((a) => [a.id, a.name] as [string, string]),
    ]) +
      input('GLB model ID', 'modelId', o.asset.modelId) +
      input('GLB model URI', 'modelUri', o.asset.modelUri) +
      cols(
        ['X offset', 'Y offset', 'Z offset'].map((label, i) =>
          input(
            label,
            'offset:' + i,
            o.asset.placementOffset[i],
            'number',
            'm',
          ),
        ),
      ) +
      input(
        'Model rotation offset',
        'assetRotation',
        o.asset.rotationOffset,
        'number',
        '°',
      ) +
      cols(
        ['X scale', 'Y scale', 'Z scale'].map((label, i) =>
          input(
            label,
            'modelScale:' + i,
            o.asset.modelScale?.[i] ?? 1,
            'number',
          ),
        ),
      ),
  )
  const permissions = section(
    'Object settings',
    checkbox('Collision', 'prop:collision', p.collision) +
      checkbox('Accessible', 'prop:accessible', p.accessible) +
      checkbox(
        'Allow intentional overlaps',
        'prop:allowOverlap',
        p.allowOverlap,
      ) +
      (isLine(o) && o.category !== 'road'
        ? '<div class="ins-actions">' +
          action('path-placement', 'Place along line', 'plus') +
          '</div>'
        : ''),
  )
  const meta = section(
    'Metadata',
    textarea(
      'Custom metadata · JSON',
      'metadata',
      JSON.stringify(o.metadata, null, 2),
    ),
  )
  root.innerHTML =
    header +
    (editable(o)
      ? ''
      : '<div class="empty">This object is on a hidden or locked layer.</div>') +
    '<fieldset style="margin:0;padding:0;border:0;min-width:0" ' +
    (editable(o) ? '' : 'disabled') +
    '>' +
    identity +
    transform +
    geometry +
    details +
    asset +
    permissions +
    meta +
    '</fieldset>'
  root.scrollTop = scroll
}
function handleField(
  control: HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement,
) {
  const key = control.dataset.field
  if (!key) return
  const checked =
    control instanceof HTMLInputElement && control.type === 'checkbox'
  const numeric =
    control instanceof HTMLInputElement && control.type === 'number'
  const value = checked
    ? control.checked
    : numeric
      ? control.valueAsNumber
      : control.value
  if (numeric && !Number.isFinite(value)) {
    message('Enter a finite number')
    renderInspector()
    return
  }
  if (key.startsWith('brush:')) {
    const settings = brush as Record<string, unknown>
    const field = key.slice(6)
    settings[field] =
      numeric && field !== 'seed' ? Math.max(1, Number(value)) : value
    if (field === 'seed') brushSequence = 0
    renderInspector()
    renderOverlay()
    return
  }
  const o = editableSelection()[0]
  if (!o) return
  let parsed: unknown
  try {
    if (key === 'metadata' || key.startsWith('propjson:')) {
      parsed = JSON.parse(String(value))
      if (
        key === 'metadata' &&
        (!parsed || Array.isArray(parsed) || typeof parsed !== 'object')
      )
        throw Error('Metadata must be a JSON object')
      if (
        key === 'propjson:entrances' &&
        (!Array.isArray(parsed) ||
          parsed.some(
            (p) =>
              !Array.isArray(p) || p.length !== 2 || !p.every(Number.isFinite),
          ))
      )
        throw Error('Enter an array of X/Z coordinate pairs')
    }
    if (key === 'list:widths') {
      parsed = String(value)
        .split(',')
        .filter((v) => v.trim())
        .map(Number)
      if ((parsed as number[]).some((n) => !Number.isFinite(n) || n <= 0))
        throw Error('Road widths must be positive numbers')
    }
  } catch (error) {
    message(error instanceof Error ? error.message : 'Invalid JSON')
    return
  }
  edit(() => {
    if (
      key === 'name' ||
      key === 'subcategory' ||
      key === 'layerId' ||
      key === 'category'
    )
      o[key] = String(value)
    if (key === 'districtId') o.districtId = String(value) || null
    if (key === 'x' || key === 'y' || key === 'z')
      o.transform.position[{ x: 0, y: 1, z: 2 }[key]] = Number(value)
    if (key === 'rotation') o.transform.rotationY = Number(value)
    if (key === 'width')
      resizeObject(o, Math.max(0.01, Number(value)), o.dimensions.length)
    if (key === 'length')
      resizeObject(
        o,
        o.geometry.type === 'circle'
          ? Math.max(0.01, Number(value))
          : o.dimensions.width,
        Math.max(0.01, Number(value)),
      )
    if (key === 'height') o.dimensions.height = Math.max(0, Number(value))
    if (key === 'geometry') {
      const type = String(value) as GeometryType
      const w = o.dimensions.width,
        l = o.dimensions.length
      const poly = ['polygon', 'region'].includes(type)
      const line = ['polyline', 'path'].includes(type)
      o.geometry = pointGeometry(
        type,
        poly
          ? isLine(o)
            ? [
                [-w / 2, -l / 2],
                [w / 2, -l / 2],
                [w / 2, l / 2],
                [-w / 2, l / 2],
              ]
            : polygon(o)
          : line
            ? isLine(o)
              ? polygon(o)
              : [
                  [-l / 2, 0],
                  [l / 2, 0],
                ]
            : undefined,
      )
      if (type === 'circle') {
        o.dimensions.length = w
        o.geometry.radius = w / 2
      }
    }
    if (key === 'templateId' || key === 'modelId' || key === 'modelUri')
      o.asset[key] = String(value) || null
    if (key === 'assetRotation') o.asset.rotationOffset = Number(value)
    if (key.startsWith('offset:'))
      o.asset.placementOffset[Number(key.split(':')[1])] = Number(value)
    if (key.startsWith('modelScale:'))
      (o.asset.modelScale ??= [1, 1, 1])[Number(key.split(':')[1])] = Math.max(
        0.01,
        Number(value),
      )
    if (key.startsWith('prop:')) o.properties[key.slice(5)] = value
    if (key.startsWith('propjson:')) o.properties[key.slice(9)] = parsed
    if (key === 'list:widths') o.properties.widths = parsed
    if (key === 'list:permittedTypes')
      o.properties.permittedTypes = String(value)
        .split(',')
        .map((v) => v.trim())
        .filter(Boolean)
    if (key === 'metadata') o.metadata = parsed as Record<string, unknown>
  })
}
type Drag = {
  kind:
    | 'pan'
    | 'box'
    | 'move'
    | 'rotate'
    | 'resize'
    | 'vertex'
    | 'shape'
    | 'freehand'
    | 'paint'
  start: Point
  client: Point
  camera: Point
  originals: MapObject[]
  shift: boolean
  changed: boolean
  vertex?: number
  last?: Point
}
let drag: Drag | null = null
const pixel = (e: MouseEvent): Point => [e.clientX, e.clientY]
const snapping = (p: Point, e: MouseEvent) => placement(p, project, e.altKey)
const index = () => (mapIndex ??= new SpatialIndex(project.objects))
function useAsset(t: Template, p: Point) {
  const fallback =
    project.layers.find((l) => l.id === t.layerId && !l.locked && l.visible) ??
    project.layers.find(
      (l) => l.id === activeLayer && !l.locked && l.visible,
    ) ??
    project.layers.find((l) => !l.locked && l.visible)
  if (!fallback) {
    message('Create or unlock a visible layer first')
    return []
  }
  const group = t.members?.length ? id() : null
  const entries = t.members?.length
    ? t.members.map((member) => {
        const o = clone(member)
        o.id = id()
        o.groupId = group
        o.transform.position[0] += p[0]
        o.transform.position[2] += p[1]
        const l = project.layers.find(
          (l) => l.id === o.layerId && l.visible && !l.locked,
        )
        o.layerId = l?.id ?? fallback.id
        if (
          !project.objects.some(
            (d) => d.category === 'district' && d.id === o.districtId,
          )
        )
          o.districtId = null
        return o
      })
    : [makeObject({ ...t, layerId: fallback.id }, ...p)]
  for (const o of entries) {
    if (o.category === 'district' || o.districtId) continue
    o.districtId =
      project.objects.find(
        (d) => d.category === 'district' && inPolygon(position(o), outline(d)),
      )?.id ?? null
  }
  return entries
}
function placeAsset(key: string, p: Point) {
  const t = definitions.get(key)
  if (!t) return
  const entries = useAsset(t, p)
  if (!entries.length) return
  recent = [key, ...recent.filter((item) => item !== key)].slice(0, 6)
  expandedGroups.add('Recent')
  edit(() => {
    project.objects.push(...entries)
    selected = new Set(entries.map((o) => o.id))
  })
}
function defaultGeometry(type: GeometryType, layerId = activeLayer): Template {
  return {
    id: 'unclassified',
    name: type.charAt(0).toUpperCase() + type.slice(1),
    category: 'generic',
    group: 'Custom',
    layerId,
    type,
    size: [8, 8, 1],
  }
}
function createShape(
  type: GeometryType,
  center: Point,
  width: number,
  length: number,
  points?: Point[],
) {
  const t =
    tool === 'road'
      ? template('asphalt road')
      : tool === 'region'
        ? template('district boundary')
        : tool === 'point'
          ? template('interaction point')
          : defaultGeometry(type)
  const o = useAsset(
    { ...t, type, size: [width, length, t.size[2]] },
    center,
  )[0]
  if (!o) return
  if (t.id === 'unclassified') o.asset.templateId = null
  if (points)
    setVertices(
      o,
      points.map((p) => sub(p, center)),
    )
  if (tool === 'rotated') o.transform.rotationY = 15
  if (tool === 'road') {
    o.geometry.type = 'path'
    o.properties.connected = false
  }
  edit(() => {
    project.objects.push(o)
    selected = new Set([o.id])
  })
}
function finishDraft() {
  if (!draft.length) return
  const closed = ['polygon', 'region', 'freehand'].includes(tool)
  const points = draft.filter((p, i) => !i || distance(p, draft[i - 1]) > 0.01)
  if (points.length < (closed ? 3 : 2)) {
    message(closed ? 'Add at least three vertices' : 'Add at least two points')
    return
  }
  const b = bounds(points),
    center: Point = [(b.x + b.maxX) / 2, (b.z + b.maxZ) / 2]
  const type: GeometryType =
    tool === 'region'
      ? 'region'
      : closed
        ? 'polygon'
        : tool === 'path' || tool === 'road'
          ? 'path'
          : 'polyline'
  draft = []
  createShape(
    type,
    center,
    tool === 'road'
      ? 9
      : type === 'polyline' || type === 'path'
        ? 1.5
        : Math.max(0.01, b.width),
    Math.max(0.01, b.length),
    points,
  )
}
function connectRoads() {
  const graph = roadGraph(project.objects)
  const selectedRoads = new Set(
    selection()
      .filter((o) => o.category === 'road')
      .map((o) => o.id),
  )
  const crossings = graph.crossings.filter(
    (c) =>
      !selectedRoads.size || c.roadIds.some((key) => selectedRoads.has(key)),
  )
  if (!crossings.length) {
    message('No unconnected crossings in scope')
    return
  }
  const possible = crossings.filter((c) =>
    c.roadIds.every((key) => {
      const o = objects.get(key)
      return o && editable(o)
    }),
  )
  if (!possible.length) {
    message('Unlock the intersecting road layers first')
    return
  }
  edit(() => {
    for (const crossing of possible)
      for (const key of crossing.roadIds) {
        const o = objects.get(key)!
        const junctions = Array.isArray(o.properties.junctions)
          ? (o.properties.junctions as Point[])
          : []
        o.properties.junctions = [...junctions, crossing.point]
      }
  })
  message(
    possible.length +
      ' road crossing' +
      (possible.length === 1 ? ' connected' : 's connected'),
  )
}
function brushStamp(center: Point, region?: MapObject) {
  const t = definitions.get(brush.asset)
  if (!t) return []
  const seed = region
    ? Number(region.properties.seed ?? 1)
    : brush.seed + brushSequence++
  const rng = random(seed)
  const area = region ? outline(region) : null,
    box = area ? bounds(area) : null
  const distribution = String(region?.properties.distribution ?? 'random')
  const count = Math.min(
    1000,
    Math.max(
      1,
      box
        ? Math.ceil(
            (box.width *
              box.length *
              Number(region?.properties.density ?? 0.4)) /
              100,
          )
        : Math.ceil(brush.density),
    ),
  )
  const candidates: MapObject[] = []
  const spacing = brush.spacing
  const gridSide = Math.max(1, Math.ceil(Math.sqrt(count)))
  const permitted =
    region && Array.isArray(region.properties.permittedTypes)
      ? region.properties.permittedTypes
          .map((key) => definitions.get(String(key)))
          .filter(
            (entry): entry is Template =>
              !!entry &&
              entry.category === 'vegetation' &&
              entry.type !== 'region',
          )
      : []
  for (let i = 0; i < count; i++) {
    const r = Math.sqrt(rng()) * brush.radius,
      angle = rng() * Math.PI * 2
    const u =
      distribution === 'grid'
        ? ((i % gridSide) + 0.5) / gridSide
        : distribution === 'clustered'
          ? (rng() + rng()) / 2
          : rng()
    const v =
      distribution === 'grid'
        ? (Math.floor(i / gridSide) + 0.5) / gridSide
        : distribution === 'clustered'
          ? (rng() + rng()) / 2
          : rng()
    const at: Point = box
      ? [box.x + u * box.width, box.z + v * box.length]
      : [center[0] + Math.cos(angle) * r, center[1] + Math.sin(angle) * r]
    const [wx, , wz] = project.world.origin
    if (
      at[0] < wx ||
      at[1] < wz ||
      at[0] > wx + project.world.width ||
      at[1] > wz + project.world.length ||
      (area && !inPolygon(at, area))
    )
      continue
    const asset = permitted.length
      ? permitted[Math.floor(rng() * permitted.length)]
      : t
    const o = useAsset(asset, at)[0]
    if (!o) continue
    if (brush.randomRotation) o.transform.rotationY = rng() * 360
    if (brush.randomScale) {
      const s = 0.7 + rng() * 0.65
      resizeObject(o, o.dimensions.width * s, o.dimensions.length * s)
      o.dimensions.height *= s
    }
    const shape = outline(o)
    const searchBox = { ...bounds(shape) }
    searchBox.x -= spacing
    searchBox.z -= spacing
    searchBox.maxX += spacing
    searchBox.maxZ += spacing
    const nearby = index().get(searchBox)
    if (
      [...nearby, ...candidates].some(
        (a) =>
          a.category === 'vegetation' &&
          a.geometry.type !== 'region' &&
          distance(at, position(a)) < spacing,
      )
    )
      continue
    if (
      !brush.allowOverlap &&
      [...nearby].some(
        (a) =>
          ['road', 'building'].includes(a.category) &&
          overlaps(shape, outline(a)),
      )
    )
      continue
    if (brush.allowOverlap) o.properties.allowOverlap = true
    candidates.push(o)
  }
  return candidates
}
function targetObject(target: EventTarget | null, point?: Point) {
  const hit =
    target instanceof Element
      ? target.closest<SVGGElement>('[data-object]')?.dataset.object
      : undefined
  const o = hit ? objects.get(hit) : undefined
  if (o && editable(o)) return o
  if (point && target instanceof Element && target.closest('[data-foliage]')) {
    const nearby = [...index().get(bounds([point]))].reverse()
    return (
      nearby.find(
        (item) =>
          item.layerId === 'vegetation' &&
          item.category === 'vegetation' &&
          item.geometry.type === 'circle' &&
          editable(item) &&
          Math.hypot(...toLocal(item, point)) <= item.dimensions.width / 2,
      ) ?? null
    )
  }
  return null
}
function roadPoint(p: Point): Point | null {
  const tolerance = 11 / camera.zoom
  const b = bounds([
    [p[0] - tolerance, p[1] - tolerance],
    [p[0] + tolerance, p[1] + tolerance],
  ])
  let best = tolerance,
    hit: Point | null = null
  for (const o of index().get(b)) {
    if (o.category !== 'road' || !isLine(o) || !layerFor(o)?.visible) continue
    const path = linePoints(o).map((q) => toWorld(o, q))
    for (let i = 1; i < path.length; i++) {
      const next = nearestOn(p, path[i - 1], path[i])
      if (next.distance < best) {
        best = next.distance
        hit = next.point
      }
    }
  }
  return hit
}
function pointerDown(e: PointerEvent) {
  if (e.button === 2) return
  const raw = worldPoint(e),
    point = snapping(raw, e),
    target = e.target as SVGElement
  cursor = raw
  const start = (
    kind: Drag['kind'],
    originals: MapObject[] = [],
    vertex?: number,
  ) => {
    drag = {
      kind,
      start: kind === 'shape' ? point : raw,
      client: pixel(e),
      camera: [camera.x, camera.z],
      originals: clone(originals),
      shift: e.shiftKey,
      changed: false,
      vertex,
    }
    canvas.setPointerCapture(e.pointerId)
  }
  if (e.button === 1 || space || tool === 'hand') {
    e.preventDefault()
    start('pan')
    canvas.classList.add('dragging')
    return
  }
  if (e.button !== 0) return
  if (tool === 'placement' && assetChoice) {
    placeAsset(assetChoice, point)
    return
  }
  if (tool === 'point') {
    createShape('point', point, 5, 5)
    return
  }
  if (tool === 'brush') {
    start('paint')
    const entries = brushStamp(raw)
    if (entries.length) {
      checkpoint()
      drag!.changed = true
      project.objects.push(...entries)
      refreshModel()
    }
    drag!.last = raw
    return
  }
  if (['rectangle', 'rotated', 'circle', 'ellipse'].includes(tool)) {
    start('shape')
    return
  }
  if (tool === 'freehand') {
    draft = [raw]
    start('freehand')
    return
  }
  if (['polygon', 'polyline', 'path', 'region', 'road'].includes(tool)) {
    if (e.detail > 1) return
    if (
      draft.length >= 3 &&
      distance(draft[0], raw) < 8 / camera.zoom &&
      ['polygon', 'region'].includes(tool)
    ) {
      finishDraft()
      return
    }
    const junction =
      tool === 'road' && project.settings.snap && !e.altKey
        ? roadPoint(raw)
        : null
    draft.push(junction ?? point)
    renderOverlay()
    return
  }
  const handle = target.dataset.handle
  if (handle === 'resize' || handle === 'rotate' || handle === 'vertex') {
    const vertex =
      handle === 'vertex' ? Number(target.dataset.vertex) : undefined
    if (vertex !== undefined) {
      selectedVertex = vertex
      renderInspector()
    }
    start(handle, editableSelection(), vertex)
    return
  }
  const o = targetObject(target, raw)
  if (o) {
    const ids =
      e.altKey || !o.groupId
        ? [o.id]
        : project.objects
            .filter((x) => x.groupId === o.groupId && editable(x))
            .map((x) => x.id)
    if (e.shiftKey) {
      const next = new Set(selected)
      ids.forEach((key) => (next.has(key) ? next.delete(key) : next.add(key)))
      select(next)
    } else if (!selected.has(o.id)) select(ids)
    if (tool === 'select' && selected.has(o.id))
      start('move', editableSelection())
  } else {
    if (!e.shiftKey) select([])
    if (tool === 'select') start('box')
  }
}
function pointerMove(e: PointerEvent) {
  cursor = worldPoint(e)
  q('#coords').textContent =
    'X ' + cursor[0].toFixed(3) + '  Z ' + cursor[1].toFixed(3) + ' m'
  if (!drag) {
    if (draft.length || tool === 'brush') renderOverlay()
    return
  }
  const moved = distance(drag.client, pixel(e))
  if (drag.kind === 'pan') {
    const delta = sub(pixel(e), drag.client)
    camera.x = drag.camera[0] - delta[0] / camera.zoom
    camera.z = drag.camera[1] - delta[1] / camera.zoom
    updateView()
    return
  }
  if (drag.kind === 'shape') {
    cursor = snapping(cursor, e)
    renderOverlay()
    return
  }
  if (drag.kind === 'box') {
    renderOverlay()
    return
  }
  if (drag.kind === 'freehand') {
    if (distance(draft.at(-1) ?? cursor, cursor) > 3 / camera.zoom)
      draft.push(cursor)
    renderOverlay()
    return
  }
  if (drag.kind === 'paint') {
    if (distance(drag.last ?? drag.start, cursor) < brush.radius * 0.55) {
      renderOverlay()
      return
    }
    const entries = brushStamp(cursor)
    if (entries.length) {
      if (!drag.changed) {
        checkpoint()
        drag.changed = true
      }
      project.objects.push(...entries)
      refreshModel()
    }
    drag.last = cursor
    return
  }
  if (moved < (drag.kind === 'move' ? 1 : 3) && !drag.changed) return
  if (!drag.changed) {
    checkpoint()
    drag.changed = true
    mapIndex = null
  }
  for (const original of drag.originals) {
    const o = objects.get(original.id)!
    const center = position(original)
    if (drag.kind === 'move') {
      const delta = sub(cursor, drag.start)
      const anchor = position(drag.originals[0])
      const snapped = snapping([anchor[0] + delta[0], anchor[1] + delta[1]], e)
      const [dx, dz] = sub(snapped, anchor)
      o.transform.position = [
        center[0] + dx,
        original.transform.position[1],
        center[1] + dz,
      ]
      if (isLine(o)) o.properties.junctions = []
    }
    if (drag.kind === 'rotate') {
      const a = sub(drag.start, center),
        b = sub(cursor, center)
      const angle =
        original.transform.rotationY +
        ((Math.atan2(b[1], b[0]) - Math.atan2(a[1], a[0])) * 180) / Math.PI
      o.transform.rotationY = e.shiftKey
        ? Math.round(angle / 15) * 15
        : fmt(angle)
      if (isLine(o)) o.properties.junctions = []
    }
    if (drag.kind === 'resize') {
      const a = toLocal(original, drag.start),
        b = toLocal(original, cursor)
      const w = Math.max(
        0.5,
        original.dimensions.width + 2 * (Math.abs(b[0]) - Math.abs(a[0])),
      )
      const l = Math.max(
        0.5,
        original.dimensions.length + 2 * (Math.abs(b[1]) - Math.abs(a[1])),
      )
      o.geometry = clone(original.geometry)
      o.dimensions = clone(original.dimensions)
      if (o.category === 'road') {
        o.dimensions.width = w
      } else
        resizeObject(
          o,
          w,
          e.shiftKey
            ? (original.dimensions.length * w) / original.dimensions.width
            : l,
        )
    }
    if (drag.kind === 'vertex' && drag.vertex !== undefined) {
      if (!o.geometry.points) o.geometry = pointGeometry('polygon', polygon(o))
      const next = clone(o.geometry.points!)
      next[drag.vertex] = toLocal(o, snapping(cursor, e))
      setVertices(o, next)
      if (isLine(o)) o.properties.junctions = []
    }
    updateObject(o)
  }
  renderOverlay()
}
function pointerUp(e: PointerEvent) {
  if (!drag) return
  const item = drag
  drag = null
  canvas.classList.remove('dragging')
  if (canvas.hasPointerCapture(e.pointerId))
    canvas.releasePointerCapture(e.pointerId)
  if (item.kind === 'box' && distance(item.client, pixel(e)) > 4) {
    const b = bounds([item.start, worldPoint(e)])
    const next = item.shift ? new Set(selected) : new Set<string>()
    for (const o of index().get(b)) {
      if (!editable(o) || ['terrain', 'district', 'water'].includes(o.category))
        continue
      const ob = bounds(outline(o))
      if (ob.x >= b.x && ob.z >= b.z && ob.maxX <= b.maxX && ob.maxZ <= b.maxZ)
        next.add(o.id)
    }
    select(next)
  }
  if (item.kind === 'shape') {
    const end = snapping(worldPoint(e), e),
      b = bounds([item.start, end])
    const type: GeometryType =
      tool === 'rotated' ? 'rectangle' : (tool as GeometryType)
    if (b.width > 0.01 || b.length > 0.01) {
      const w =
        type === 'circle' ? Math.max(b.width, b.length) : Math.max(1, b.width)
      const l = type === 'circle' ? w : Math.max(1, b.length)
      createShape(type, [b.x + b.width / 2, b.z + b.length / 2], w, l)
    }
  }
  if (item.kind === 'freehand') {
    if (draft.length >= 3) finishDraft()
    else draft = []
  }
  if (item.changed) {
    mapIndex = null
    renderInspector()
    renderStatus()
    queueChecks()
  }
  renderOverlay()
}
function insertVertex(e: MouseEvent) {
  const o = editableSelection()[0]
  if (!o) return
  const local = toLocal(o, worldPoint(e))
  const points = polygon(o)
  let best = Infinity,
    after = -1,
    pick: Point | null = null
  for (let i = 0; i < (isLine(o) ? points.length - 1 : points.length); i++) {
    const next = nearestOn(local, points[i], points[(i + 1) % points.length])
    if (next.distance < best) {
      best = next.distance
      after = i
      pick = next.point
    }
  }
  if (!pick || best > 16 / camera.zoom) return
  edit(() => {
    if (!o.geometry.points) o.geometry = pointGeometry('polygon', points)
    const vertices = [...o.geometry.points!]
    vertices.splice(after + 1, 0, pick!)
    setVertices(o, vertices)
    selectedVertex = after + 1
  })
}
function popupAt(anchor: Element | Point, body: string) {
  popup.innerHTML = body
  popup.hidden = false
  const rect = anchor instanceof Element ? anchor.getBoundingClientRect() : null
  const [x, y]: Point = rect ? [rect.left, rect.bottom + 5] : (anchor as Point)
  popup.style.left =
    Math.min(x, window.innerWidth - popup.offsetWidth - 8) + 'px'
  popup.style.top =
    Math.min(y, window.innerHeight - popup.offsetHeight - 8) + 'px'
}
function showDialog(
  title: string,
  body: string,
  submit?: (data: FormData) => boolean | void | Promise<boolean | void>,
  label = 'Apply',
) {
  dialog.innerHTML =
    '<form><header class="dialog-head"><h2>' +
    esc(title) +
    '</h2>' +
    toolButton('close-dialog', 'Close', 'close') +
    '</header><div class="dialog-body">' +
    body +
    '</div>' +
    (submit
      ? '<footer class="dialog-foot">' +
        action('close-dialog', 'Cancel') +
        '<button class="action primary" type="submit">' +
        esc(label) +
        '</button></footer>'
      : '') +
    '</form>'
  const form = dialog.querySelector('form')!
  form.addEventListener('submit', async (e) => {
    e.preventDefault()
    if (!submit) return
    try {
      if ((await submit(new FormData(form))) !== false && dialog.open)
        dialog.close()
    } catch (error) {
      message(
        error instanceof Error
          ? error.message
          : 'Unable to complete this action',
      )
    }
  })
  if (!dialog.open) dialog.showModal()
}
const formField = (
  label: string,
  name: string,
  value: unknown = '',
  type = 'text',
  extra = '',
) => input(label, '', value, type, '', 'name="' + name + '" ' + extra)
const formCheck = (label: string, name: string, value: boolean) =>
  '<label class="inline-field">' +
  esc(label) +
  '<input type="checkbox" name="' +
  name +
  '" ' +
  (value ? 'checked' : '') +
  '></label>'
const formSelect = (
  label: string,
  name: string,
  entries: [string, string][],
  value = '',
) =>
  options(label, '', value, entries).replace(
    '<select ',
    '<select name="' + name + '" ',
  )
function traceImageDialog() {
  const target = project
  const current = target.traceImage
  const opacity = current?.opacity ?? TRACE_IMAGE_DEFAULT_OPACITY
  showDialog(
    'Trace image',
    '<p class="caption">Use a faded image as a guide while placing objects. The image fits inside the world bounds.</p>' +
      (current
        ? '<p class="caption trace-filename">Current image · ' +
          esc(current.name) +
          '</p>'
        : '') +
      '<label class="field"><span>' +
      (current ? 'Replace image' : 'Choose image') +
      ' (PNG, JPEG, or WebP)</span><input name="image" type="file" accept="' +
      TRACE_IMAGE_ACCEPT +
      '"' +
      (current ? '' : ' required') +
      '></label>' +
      '<label class="field"><span>Opacity · <output id="trace-opacity">' +
      opacity +
      '%</output></span>' +
      '<input type="range" name="opacity" aria-label="Opacity" min="' +
      TRACE_IMAGE_MIN_OPACITY +
      '" max="' +
      TRACE_IMAGE_MAX_OPACITY +
      '" value="' +
      opacity +
      '"></label>' +
      formCheck('Show trace image', 'visible', current?.visible ?? true) +
      (current ? action('remove-trace-image', 'Remove image', 'trash') : '') +
      '<p class="trace-error" role="alert" hidden></p>',
    async (data) => {
      const form = dialog.querySelector('form')!
      const error = form.querySelector<HTMLElement>('.trace-error')!
      const submit = form.querySelector<HTMLButtonElement>('[type="submit"]')!
      error.hidden = true
      submit.disabled = true
      const file = data.get('image') as File
      try {
        const dataUrl = file.name
          ? await readTraceImage(file)
          : current?.dataUrl
        if (!form.isConnected || !dialog.open || project !== target || !dataUrl)
          return false
        edit(() => {
          project.traceImage = {
            name: file.name || current!.name,
            dataUrl,
            opacity: traceImageOpacity(Number(data.get('opacity'))),
            visible: data.has('visible'),
          }
        })
      } catch (reason) {
        error.textContent =
          reason instanceof Error ? reason.message : 'Could not open the image.'
        error.hidden = false
        return false
      } finally {
        submit.disabled = false
      }
    },
  )
  const slider = q<HTMLInputElement>('#dialog input[name="opacity"]')
  const output = q('#trace-opacity')
  slider.addEventListener('input', () => {
    output.textContent = slider.value + '%'
  })
}
function askConfirm(
  title: string,
  description: string,
  run: () => unknown,
  label = 'Confirm',
) {
  showDialog(
    title,
    '<p class="caption">' + esc(description) + '</p>',
    async () => {
      await run()
    },
    label,
  )
}
async function switchProject(p: Project, nextSelected?: string) {
  if (project.id !== p.id) await saveNow()
  project = enablePrecision(p)
  past = []
  future = []
  draft = []
  selectedVertex = null
  selected = new Set(nextSelected ? [nextSelected] : [])
  activeLayer =
    p.layers.find((l) => l.id === 'buildings')?.id ?? p.layers[0]?.id ?? ''
  assetChoice = null
  tool = 'select'
  leftTab = 'assets'
  rightTab = 'inspector'
  validationPreview = false
  refreshModel()
  view()
  setTool('select')
  runValidation()
  await saveNow()
}
async function openProjects() {
  const saved = await listProjects().catch(() => [])
  const p = [project, ...saved.filter((p) => p.id !== project.id)]
  if (!p.some((p) => p.id === DEMO_ID)) p.push(demo().project)
  showDialog(
    'Local projects',
    '<div class="ins-actions">' +
      action('new', 'New project', 'plus') +
      action('import-json', 'Import JSON', 'upload') +
      '</div><div>' +
      p
        .map(
          (item) =>
            '<div class="project-row"><button type="button" data-action="open:' +
            esc(item.id) +
            '">' +
            esc(item.name) +
            '<small>' +
            item.objects.length +
            ' objects · ' +
            (item.id === DEMO_ID ? 'Kalagun demo' : 'Local project') +
            '</small></button>' +
            toolButton('rename-project:' + item.id, 'Rename project', 'pen') +
            toolButton(
              'duplicate-project:' + item.id,
              'Duplicate project',
              'copy',
            ) +
            (item.id !== DEMO_ID
              ? toolButton(
                  'delete-project:' + item.id,
                  'Delete project',
                  'trash',
                )
              : '') +
            '</div>',
        )
        .join('') +
      '</div>',
  )
}
const getProject = async (key: string) =>
  key === project.id
    ? project
    : ((await listProjects().catch(() => [])).find((p) => p.id === key) ??
      (key === DEMO_ID ? demo().project : undefined))
function download(name: string, source: string, type: string) {
  const href = URL.createObjectURL(new Blob([source], { type }))
  const link = document.createElement('a')
  link.href = href
  link.download = name
  link.click()
  window.setTimeout(() => URL.revokeObjectURL(href), 1000)
}
async function jsonExport(blueprint: boolean) {
  if (blueprint) {
    runValidation()
    const blocking = warnings.filter((w) => w.error)
    if (blocking.length) {
      rightTab = 'validation'
      renderInspector()
      message(
        'Fix ' +
          blocking.length +
          ' validation errors before exporting the blueprint',
      )
      return
    }
  }
  const document = blueprint
    ? exportBlueprint(project)
    : serializeProject(project)
  if (blueprint) {
    const { parseSchema } = await import('./schema.ts')
    parseSchema(document)
  }
  download(
    (slug(project.name) || 'world') +
      (blueprint ? '.blueprint.json' : '.project.json'),
    JSON.stringify(document, null, 2),
    'application/json',
  )
  message(
    blueprint
      ? 'KoK JSON blueprint exported'
      : 'Editable project JSON exported',
  )
}
function customAsset() {
  showDialog(
    'Create custom asset',
    formField('Asset name', 'name', '', 'text', 'required') +
      formSelect('Category', 'category', [
        ['generic', 'Generic'],
        ...choice([...new Set(assets.map((a) => a.category))]),
      ]) +
      '<label class="field"><span>SVG symbol</span><input type="file" name="symbol" accept=".svg,image/svg+xml" required></label>' +
      cols([
        formField('Width (m)', 'width', 10, 'number', 'min=".01" required'),
        formField('Length (m)', 'length', 10, 'number', 'min=".01" required'),
        formField('Height (m)', 'height', 3, 'number', 'min="0" required'),
      ]) +
      formField('Optional GLB model reference', 'model') +
      '<label class="field"><span>Default metadata · JSON</span><textarea name="metadata">{}</textarea></label>',
    async (data) => {
      const file = data.get('symbol') as File
      const source = await file.text()
      const safe = cleanSVG(source)
      const metadata = JSON.parse(String(data.get('metadata') || '{}'))
      if (!metadata || Array.isArray(metadata) || typeof metadata !== 'object')
        throw Error('Metadata must be a JSON object')
      const name = String(data.get('name')).trim()
      if (!name) throw Error('Enter an asset name')
      const category = String(data.get('category'))
      const t: Template = {
        id: 'custom-' + id(),
        name,
        category,
        group: 'Custom',
        layerId:
          assets.find((a) => a.category === category)?.layerId ?? activeLayer,
        type: 'rectangle',
        size: [
          Number(data.get('width')),
          Number(data.get('length')),
          Number(data.get('height')),
        ],
        symbol:
          '<svg xmlns="http://www.w3.org/2000/svg" viewBox="' +
          safe.view.join(' ') +
          '">' +
          safe.content +
          '</svg>',
        modelUri: String(data.get('model') ?? ''),
        metadata,
      }
      expandedGroups.add('Custom')
      edit(() => project.custom.push(t))
      message('Custom asset added to the library')
    },
    'Create asset',
  )
}
function importSvgDocument(source: string) {
  const safe = cleanSVG(source)
  const host = svg('svg')
  host.setAttribute('width', String(safe.view[2]))
  host.setAttribute('height', String(safe.view[3]))
  host.style.cssText = 'position:fixed;left:-100000px;top:0;pointer-events:none'
  host.innerHTML = safe.content
  document.body.append(host)
  const [vx, vz] = safe.view
  const [wx, , wz] = project.world.origin
  const factor = project.settings.calibration
  const transformed = (m: DOMMatrix, p: Point): Point => {
    const at = new DOMPoint(...p).matrixTransform(m)
    return [wx + (at.x - vx) * factor, wz + (at.y - vz) * factor]
  }
  const entries: MapObject[] = []
  try {
    for (const [i, node] of [
      ...host.querySelectorAll<SVGGeometryElement>(
        'rect,circle,ellipse,line,polyline,polygon,path',
      ),
    ].entries()) {
      const matrix = node.getCTM()
      if (!matrix) continue
      const tag = node.localName
      const num = (name: string) => Number(node.getAttribute(name) || 0)
      const closed =
        tag !== 'line' &&
        tag !== 'polyline' &&
        (tag !== 'path' || /z\s*$/i.test(node.getAttribute('d') ?? ''))
      let points: Point[] = []
      if (tag === 'rect') {
        const x = num('x'),
          y = num('y'),
          w = num('width'),
          h = num('height')
        points = [
          [x, y],
          [x + w, y],
          [x + w, y + h],
          [x, y + h],
        ]
      } else if (tag === 'line')
        points = [
          [num('x1'), num('y1')],
          [num('x2'), num('y2')],
        ]
      else if (tag === 'polygon' || tag === 'polyline') {
        const values =
          (node.getAttribute('points') ?? '')
            .match(/[-+]?(?:\d*\.\d+|\d+\.?\d*)(?:[eE][-+]?\d+)?/g)
            ?.map(Number) ?? []
        for (let j = 0; j + 1 < values.length; j += 2)
          points.push([values[j], values[j + 1]])
      } else {
        const length = node.getTotalLength()
        if (!Number.isFinite(length) || length <= 0) continue
        const samples = Math.min(96, Math.max(12, Math.ceil(length / 12)))
        points = Array.from({ length: samples + (closed ? 0 : 1) }, (_, j) => {
          const at = node.getPointAtLength((length * j) / samples)
          return [at.x, at.y] as Point
        })
      }
      if (points.length < (closed ? 3 : 2)) continue
      points = points.map((p) => transformed(matrix, p))
      const b = bounds(points),
        center: Point = [(b.x + b.maxX) / 2, (b.z + b.maxZ) / 2]
      const t = defaultGeometry(closed ? 'polygon' : 'polyline')
      const o = useAsset(
        {
          ...t,
          name: 'Imported ' + tag + ' ' + (i + 1),
          size: [
            closed ? Math.max(0.01, b.width) : 1,
            Math.max(0.01, b.length),
            0,
          ],
        },
        center,
      )[0]
      if (!o) continue
      o.asset.templateId = null
      o.geometry = pointGeometry(
        t.type,
        points.map((p) => sub(p, center)),
      )
      const fill = closed
        ? node.getAttribute('fill')
        : node.getAttribute('stroke')
      if (fill && /^#[0-9a-f]{3,8}$/i.test(fill)) o.properties.color = fill
      entries.push(o)
    }
  } finally {
    host.remove()
  }
  if (!entries.length) throw Error('No editable geometry was found in the SVG')
  edit(() => {
    project.objects.push(...entries)
    selected = new Set(entries.map((o) => o.id))
  })
  message(entries.length + ' editable SVG objects imported')
}
function paste(duplicate = false) {
  const source = duplicate ? editableSelection() : clipboard
  if (!source.length) return
  const b = bounds(source.map(position))
  const target = duplicate
    ? ([
        b.x + project.settings.grid / 2,
        b.z + project.settings.grid / 2,
      ] as Point)
    : placement(cursor, project)
  const dx = target[0] - b.x,
    dz = target[1] - b.z,
    groups = new Map<string, string>()
  const fallback = project.layers.find((l) => l.visible && !l.locked)?.id
  const entries = source.flatMap((member) => {
    const o = clone(member),
      layer = layerFor(o)
    if (!layer || layer.locked || !layer.visible) {
      if (!fallback) return []
      o.layerId = fallback
    }
    o.id = id()
    o.transform.position[0] += dx
    o.transform.position[2] += dz
    if (o.groupId) {
      if (!groups.has(o.groupId)) groups.set(o.groupId, id())
      o.groupId = groups.get(o.groupId)
    }
    if (o.districtId && !objects.has(o.districtId)) o.districtId = null
    if (o.category === 'road') o.properties.junctions = []
    return [o]
  })
  edit(() => {
    project.objects.push(...entries)
    selected = new Set(entries.map((o) => o.id))
  })
}
const objectMenu = () =>
  menuItem('copy', 'Copy', 'copy', 'Ctrl+C') +
  menuItem('paste', 'Paste', 'paste', 'Ctrl+V') +
  menuItem('duplicate', 'Duplicate', 'box', 'Ctrl+D') +
  menuItem('tool:vertices', 'Edit vertices', 'vertices', 'E') +
  menuItem('group', 'Group selection', 'layers') +
  menuItem('ungroup', 'Ungroup selection', 'layers') +
  menuItem('align-x', 'Align X positions', 'move') +
  menuItem('align-z', 'Align Z positions', 'move') +
  menuItem('prefab', 'Save as prefab', 'box') +
  menuItem('selection-fit', 'Zoom to selection', 'fit') +
  menuItem('delete', 'Delete', 'trash', 'Del')

async function execute(command: string, anchor: Element) {
  const [name, key] = command.split(':')
  popup.hidden = true
  if (name === 'tool') {
    setTool(key as Tool)
    return
  }
  if (name === 'undo' || name === 'redo') {
    history(name)
    return
  }
  if (name === 'save') {
    await saveNow(true)
    return
  }
  if (name === 'projects') {
    await openProjects()
    return
  }
  if (name === 'trace-image') {
    traceImageDialog()
    return
  }
  if (name === 'remove-trace-image') {
    if (project.traceImage)
      edit(() => {
        delete project.traceImage
      })
    dialog.close()
    return
  }
  if (name === 'project-menu') {
    popupAt(
      anchor,
      menuItem('new', 'New project', 'plus') +
        menuItem('projects', 'Open local project', 'folder') +
        menuItem('save', 'Save project', 'save', 'Ctrl+S') +
        menuItem('export-project', 'Download project JSON', 'download') +
        '<div class="menu-divider"></div>' +
        menuItem('import-json', 'Import JSON', 'upload') +
        menuItem('import-scene', 'Place building scene', 'box') +
        menuItem('import-svg', 'Import SVG geometry', 'upload') +
        '<div class="menu-divider"></div>' +
        menuItem('reset-demo', 'Reset Kalagun demo', 'undo'),
    )
    return
  }
  if (name === 'export-menu') {
    popupAt(
      anchor,
      menuItem('export-blueprint', 'Export JSON blueprint', 'download') +
        menuItem('export-svg', 'Export SVG map', 'download') +
        menuItem('export-project', 'Download editable project', 'save'),
    )
    return
  }
  if (name === 'grid-menu') {
    showDialog(
      'Grid and snapping',
      formField(
        'Grid size (m)',
        'grid',
        project.settings.grid,
        'number',
        'min=".01" required',
      ) +
        formCheck('Show grid', 'showGrid', project.settings.showGrid) +
        formCheck('Snap to grid', 'snap', project.settings.snap),
      (data) => {
        edit(() => {
          project.settings.grid = Number(data.get('grid'))
          project.settings.showGrid = data.has('showGrid')
          project.settings.snap = data.has('snap')
        })
      },
    )
    return
  }
  if (name === 'drawing-menu') {
    popupAt(
      anchor,
      toolList
        .filter(([tool]) => !compactTools.has(tool))
        .map(([key, label, glyph]) => menuItem('tool:' + key, label, glyph))
        .join(''),
    )
    return
  }
  if (name === 'object-menu') {
    popupAt(anchor, objectMenu())
    return
  }
  if (name === 'close-dialog') {
    dialog.close()
    return
  }
  if (name === 'new') {
    showDialog(
      'New project',
      formField(
        'Project name',
        'name',
        'Untitled project',
        'text',
        'required',
      ) +
        cols(
          [
            formField('Width (m)', 'width', 1200, 'number', 'min="1" required'),
            formField(
              'Length (m)',
              'length',
              800,
              'number',
              'min="1" required',
            ),
          ],
          true,
        ),
      async (data) => {
        const p = newProject(
          String(data.get('name')).trim() || 'Untitled project',
        )
        p.world.width = Number(data.get('width'))
        p.world.length = Number(data.get('length'))
        await switchProject(p)
      },
      'Create project',
    )
    return
  }
  if (name === 'open') {
    const p = await getProject(key)
    if (p) {
      dialog.close()
      await switchProject(p, p.id === DEMO_ID ? initial.selected : undefined)
    }
    return
  }
  if (name === 'rename-project' || name === 'duplicate-project') {
    const p = await getProject(key)
    if (!p) return
    showDialog(
      name === 'rename-project' ? 'Rename project' : 'Duplicate project',
      formField(
        'Project name',
        'name',
        p.name + (name === 'duplicate-project' ? ' copy' : ''),
        'text',
        'required',
      ),
      async (data) => {
        const title = String(data.get('name')).trim()
        if (!title) throw Error('Enter a project name')
        if (name === 'duplicate-project') {
          const copy = clone(p)
          copy.id = id()
          copy.name = title
          await switchProject(copy)
          return
        }
        if (p.id === project.id) {
          edit(() => (project.name = title))
          await saveNow()
        } else {
          p.name = title
          await storeProject(p)
        }
      },
      name === 'rename-project' ? 'Rename' : 'Duplicate',
    )
    return
  }
  if (name === 'delete-project') {
    const p = await getProject(key)
    if (!p) return
    askConfirm(
      'Delete local project',
      'Permanently remove “' + p.name + '” from this browser?',
      async () => {
        if (project.id === key) {
          const reset = demo()
          await switchProject(reset.project, reset.selected)
        }
        await removeProject(key)
        message('Local project deleted')
      },
      'Delete project',
    )
    return
  }
  if (name === 'reset-demo') {
    askConfirm(
      'Reset Kalagun demo',
      'Replace the local Kalagun project with the original provisional demo?',
      async () => {
        const reset = demo()
        await switchProject(reset.project, reset.selected)
        message('Kalagun demo reset')
      },
      'Reset demo',
    )
    return
  }
  if (name === 'project-settings') {
    const [x, y, z] = project.world.origin
    showDialog(
      'Project settings',
      formField('Project name', 'name', project.name, 'text', 'required') +
        formField('Region', 'region', project.region) +
        formField('Description', 'description', project.description) +
        cols(
          [
            formField(
              'World width (m)',
              'width',
              project.world.width,
              'number',
              'min="1" required',
            ),
            formField(
              'World length (m)',
              'length',
              project.world.length,
              'number',
              'min="1" required',
            ),
          ],
          true,
        ) +
        cols([
          formField('Origin X', 'x', x, 'number', 'required'),
          formField('Origin Y', 'y', y, 'number', 'required'),
          formField('Origin Z', 'z', z, 'number', 'required'),
        ]) +
        formField(
          'SVG / source calibration (metres per source unit)',
          'calibration',
          project.settings.calibration,
          'number',
          'min=".000001" required',
        ),
      (data) => {
        edit(() => {
          project.name = String(data.get('name')).trim() || project.name
          project.region = String(data.get('region'))
          project.description = String(data.get('description'))
          project.world.width = Number(data.get('width'))
          project.world.length = Number(data.get('length'))
          project.world.origin = [
            Number(data.get('x')),
            Number(data.get('y')),
            Number(data.get('z')),
          ]
          project.settings.calibration = Number(data.get('calibration'))
        })
        view()
      },
    )
    return
  }
  if (name === 'help') {
    showDialog(
      'Editor shortcuts',
      '<p class="caption">V Select · H Pan · R Rectangle · P Polygon · E Vertices · B Vegetation brush<br>Space + drag Pan · Mouse wheel Zoom · Shift-click Add to selection<br>Arrows Nudge 1 pixel · Shift + arrows 10 pixels · Alt Bypass snapping · Double-click an edge Insert a vertex<br>Enter Finish drawing · Escape Cancel tool · Delete Remove selection<br>Ctrl/Cmd + S Save · Z Undo · Shift+Z Redo · C Copy · V Paste · D Duplicate</p>',
    )
    return
  }
  if (name === 'import-json' || name === 'import-scene' || name === 'import-svg') {
    const field = q<HTMLInputElement>('#file')
    field.accept =
      name !== 'import-svg' ? '.json,application/json' : '.svg,image/svg+xml'
    field.dataset.kind = name
    field.value = ''
    field.click()
    return
  }
  if (name === 'export-blueprint' || name === 'export-project') {
    await jsonExport(name === 'export-blueprint')
    return
  }
  if (name === 'export-svg') {
    showDialog(
      'Export SVG map',
      formCheck('Include gameplay markers', 'markers', false),
      (data) => {
        download(
          (slug(project.name) || 'world') + '.svg',
          mapSVG(project, data.has('markers')),
          'image/svg+xml',
        )
        message('SVG map exported')
      },
      'Download SVG',
    )
    return
  }
  if (name === 'snap') {
    edit(() => (project.settings.snap = !project.settings.snap), false)
    return
  }
  if (name === 'zoom-in' || name === 'zoom-out') {
    zoomBy(name === 'zoom-in' ? 1.24 : 1 / 1.24)
    return
  }
  if (name === 'fit') {
    view()
    return
  }
  if (name === 'selection-fit') {
    const picks = selection()
    if (picks.length) view(bounds(picks.flatMap(outline)))
    return
  }
  if (name === 'assets-tab' || name === 'layers-tab') {
    leftTab = name.slice(0, -4)
    renderLeft()
    return
  }
  if (
    name === 'inspector-tab' ||
    name === 'validation-tab' ||
    name === 'validate'
  ) {
    rightTab = name === 'inspector-tab' ? 'inspector' : 'validation'
    validationPreview = rightTab === 'validation'
    if (validationPreview) runValidation()
    renderOverlay()
    renderInspector()
    return
  }
  if (name === 'warning') {
    const w = warnings[Number(key)],
      o = w?.objectId ? objects.get(w.objectId) : undefined
    if (o) {
      select([o.id])
      view(bounds(outline(o)))
    }
    return
  }
  if (name === 'copy') {
    clipboard = clone(selection())
    renderStatus()
    if (clipboard.length)
      message(
        clipboard.length +
          ' object' +
          (clipboard.length === 1 ? ' copied' : 's copied'),
      )
    return
  }
  if (name === 'paste' || name === 'duplicate') {
    paste(name === 'duplicate')
    return
  }
  if (name === 'delete') {
    const keys = new Set(editableSelection().map((o) => o.id))
    if (keys.size)
      edit(() => {
        project.objects = project.objects.filter((o) => !keys.has(o.id))
        selected = new Set([...selected].filter((key) => !keys.has(key)))
      })
    return
  }
  if (name === 'vertex-delete') {
    const o = editableSelection()[0]
    if (!o?.geometry.points || selectedVertex === null) return
    const points = o.geometry.points.filter((_, i) => i !== selectedVertex)
    if (points.length < (isLine(o) ? 2 : 3)) {
      message('This shape needs more vertices')
      return
    }
    edit(() => {
      setVertices(o, points)
      selectedVertex = null
    })
    return
  }
  if (
    name === 'group' ||
    name === 'ungroup' ||
    name === 'align-x' ||
    name === 'align-z'
  ) {
    const list = editableSelection()
    if (!list.length) return
    edit(() => {
      const group = id()
      for (const o of list) {
        if (name === 'group' || name === 'ungroup')
          o.groupId = name === 'group' ? group : null
        else {
          const axis = name === 'align-x' ? 0 : 2
          o.transform.position[axis] = list[0].transform.position[axis]
        }
      }
    })
    return
  }
  if (name === 'custom-asset') {
    customAsset()
    return
  }
  if (name === 'prefab') {
    const list = selection()
    if (!list.length) {
      message('Select objects to create a prefab')
      return
    }
    showDialog(
      'Create reusable prefab',
      formField('Prefab name', 'name', 'New prefab', 'text', 'required'),
      (data) => {
        const name = String(data.get('name')).trim()
        if (!name) throw Error('Enter a prefab name')
        const b = bounds(list.flatMap(outline)),
          x = (b.x + b.maxX) / 2,
          z = (b.z + b.maxZ) / 2
        const members = clone(list)
        for (const o of members) {
          o.transform.position[0] -= x
          o.transform.position[2] -= z
        }
        expandedGroups.add('Custom')
        edit(() =>
          project.custom.push({
            id: 'prefab-' + id(),
            name,
            category: 'generic',
            group: 'Custom',
            layerId: activeLayer,
            type: 'rectangle',
            size: [
              b.width,
              b.length,
              Math.max(...list.map((o) => o.dimensions.height)),
            ],
            members,
          }),
        )
        message('Prefab saved to the asset library')
      },
      'Save prefab',
    )
    return
  }
  if (name === 'layer-add') {
    showDialog(
      'New layer',
      formField('Layer name', 'name', '', 'text', 'required'),
      (data) => {
        const name = String(data.get('name')).trim()
        if (!name) throw Error('Enter a layer name')
        activeLayer = slug(name) + '-' + id().slice(0, 6)
        edit(() =>
          project.layers.push({
            id: activeLayer,
            name,
            visible: true,
            locked: false,
          }),
        )
      },
      'Create layer',
    )
    return
  }
  if (name === 'layer-delete') {
    const layer = project.layers.find((l) => l.id === activeLayer)
    if (!layer) return
    if (project.layers.length === 1) {
      message('Keep at least one layer in the project')
      return
    }
    askConfirm(
      'Remove layer',
      'Remove “' + layer.name + '” and all objects on this layer?',
      () => {
        edit(() => {
          project.layers = project.layers.filter((l) => l.id !== layer.id)
          project.objects = project.objects.filter(
            (o) => o.layerId !== layer.id,
          )
          activeLayer = project.layers[0].id
          selected.clear()
        })
      },
      'Remove layer',
    )
    return
  }
  if (
    name === 'layer-visible' ||
    name === 'layer-lock' ||
    name === 'layer-up'
  ) {
    const layer = project.layers.find((l) => l.id === key)
    if (!layer) return
    activeLayer = key
    edit(() => {
      if (name === 'layer-visible') layer.visible = !layer.visible
      if (name === 'layer-lock') layer.locked = !layer.locked
      if (name === 'layer-up') {
        const at = project.layers.indexOf(layer)
        if (at < project.layers.length - 1) {
          project.layers.splice(at, 1)
          project.layers.splice(at + 1, 0, layer)
        }
      }
    })
    return
  }
  if (name === 'connect-roads') {
    connectRoads()
    return
  }
  if (name === 'populate-region') {
    const o = editableSelection()[0]
    if (o) {
      const entries = brushStamp(position(o), o)
      if (entries.length) edit(() => project.objects.push(...entries))
      message(entries.length + ' vegetation objects placed')
    }
    return
  }
  if (name === 'path-placement') {
    const o = editableSelection()[0]
    if (!o || !isLine(o)) return
    showDialog(
      'Place infrastructure along path',
      formSelect(
        'Asset',
        'asset',
        ['fence', 'streetlight', 'electricity-pole'].map((key) => [
          key,
          definitions.get(key)!.name,
        ]),
        pathPlacement.asset,
      ) +
        formField(
          'Interval (m)',
          'interval',
          pathPlacement.interval,
          'number',
          'min="1" required',
        ),
      (data) => {
        pathPlacement.asset = String(data.get('asset'))
        pathPlacement.interval = Number(data.get('interval'))
        const path = linePoints(o).map((p) => toWorld(o, p)),
          entries: MapObject[] = []
        let remaining = pathPlacement.interval
        path.slice(1).forEach((end, i) => {
          if (entries.length >= 5000) return
          const start = path[i],
            length = distance(start, end),
            dx = end[0] - start[0],
            dz = end[1] - start[1]
          if (length < 0.001) return
          for (
            ;
            remaining <= length && entries.length < 5000;
            remaining += pathPlacement.interval
          ) {
            const angle = Math.atan2(dz, dx)
            const offset =
              o.category === 'road' ? o.dimensions.width / 2 + 2 : 0
            const p: Point = [
              start[0] + (dx * remaining) / length - Math.sin(angle) * offset,
              start[1] + (dz * remaining) / length + Math.cos(angle) * offset,
            ]
            const object = useAsset(definitions.get(pathPlacement.asset)!, p)[0]
            if (!object) break
            object.transform.rotationY = (angle * 180) / Math.PI
            entries.push(object)
          }
          remaining -= length
        })
        if (entries.length) edit(() => project.objects.push(...entries))
        message(entries.length + ' infrastructure objects placed')
      },
      'Place objects',
    )
  }
}
app.addEventListener('click', (e) => {
  const target = e.target as HTMLElement
  const command = target.closest<HTMLButtonElement>('[data-action]')
  if (command) {
    if (command.closest('.popup')) e.stopPropagation()
    void execute(command.dataset.action!, command).catch((error) =>
      message(error instanceof Error ? error.message : 'Action failed'),
    )
    return
  }
  if (!target.closest('.popup')) popup.hidden = true
  const card = target.closest<HTMLButtonElement>('[data-asset]')
  if (card) {
    assetChoice = card.dataset.asset!
    setTool('placement')
    canvas.focus({ preventScroll: true })
    return
  }
  const row = target.closest<HTMLElement>('[data-layer-row]')
  if (row) activeLayer = row.dataset.layerRow!
})
app.addEventListener('input', (e) => {
  const control = e.target as HTMLInputElement
  if (control.id === 'asset-search') {
    search = control.value
    renderLeft()
  }
})
app.addEventListener('change', (e) => {
  const control = e.target as HTMLInputElement
  if (control.id === 'file') {
    const file = control.files?.[0]
    if (!file) return
    void file
      .text()
      .then(async (data) => {
        if (control.dataset.kind === 'import-svg') {
          if (dialog.open) dialog.close()
          importSvgDocument(data)
        } else {
          const payload=JSON.parse(data)
          if (payload?.format==='kok-scene' || control.dataset.kind==='import-scene') {
            const scene=sceneTemplate(payload)
            if(dialog.open)dialog.close()
            expandedGroups.add('Scenes')
            search='';leftTab='assets'
            edit(()=>project.custom.push(scene))
            assetChoice=scene.id
            setTool('placement')
            message('Tap the map to place '+scene.name+' · keep '+scene.modelUri+' with the exported blueprint')
            return
          }
          const imported = importProject(payload)
          if (
            (await listProjects().catch(() => [])).some(
              (p) => p.id === imported.id,
            ) ||
            imported.id === project.id
          )
            imported.id = id()
          if (dialog.open) dialog.close()
          await switchProject(imported)
          message('Project imported')
        }
      })
      .catch((error) =>
        message(error instanceof Error ? error.message : 'Import failed'),
      )
    return
  }
  if (control.dataset.layerName) {
    const l = project.layers.find((l) => l.id === control.dataset.layerName)
    const name = control.value.trim()
    if (l && name && l.name !== name) edit(() => (l.name = name), false)
    return
  }
  handleField(control)
})
app.addEventListener('click', (event) => {
  const summary = (event.target as Element).closest('summary')
  const details = summary?.parentElement as HTMLDetailsElement | undefined
  if (!details) return
  if (details.dataset.group) {
    if (details.open) expandedGroups.delete(details.dataset.group)
    else expandedGroups.add(details.dataset.group)
  }
  if (details.dataset.section) {
    if (details.open) collapsedSections.add(details.dataset.section)
    else collapsedSections.delete(details.dataset.section)
  }
})
app.addEventListener('dragstart', (e) => {
  const target = e.target as HTMLElement
  const asset = target.closest<HTMLElement>('[data-asset]')?.dataset.asset
  const layer =
    target.closest<HTMLElement>('[data-layer-row]')?.dataset.layerRow
  if (asset) e.dataTransfer?.setData('text/kok-asset', asset)
  if (layer) {
    layerDrag = layer
    e.dataTransfer?.setData('text/kok-layer', layer)
  }
})
app.addEventListener('dragend', () => (layerDrag = ''))
app.addEventListener('dragover', (e) => {
  const target = e.target as Element
  if (
    target.closest('#canvas') ||
    (layerDrag && target.closest('[data-layer-row]'))
  )
    e.preventDefault()
})
app.addEventListener('drop', (e) => {
  const target = e.target as Element
  if (target.closest('#canvas')) {
    e.preventDefault()
    const key = e.dataTransfer?.getData('text/kok-asset')
    if (key) {
      assetChoice = key
      setTool('select')
      placeAsset(key, snapping(worldPoint(e), e))
    }
  }
  const layer =
    target.closest<HTMLElement>('[data-layer-row]')?.dataset.layerRow
  if (layer && layerDrag && layer !== layerDrag) {
    e.preventDefault()
    const entry = project.layers.find((l) => l.id === layerDrag)
    const targetIndex = project.layers.findIndex((l) => l.id === layer)
    if (entry && targetIndex >= 0)
      edit(() => {
        project.layers = project.layers.filter((l) => l.id !== entry.id)
        project.layers.splice(targetIndex, 0, entry)
      })
    layerDrag = ''
  }
})
canvas.addEventListener('pointerdown', pointerDown)
canvas.addEventListener('pointermove', pointerMove)
canvas.addEventListener('pointerup', pointerUp)
canvas.addEventListener('pointercancel', pointerUp)
canvas.addEventListener('dblclick', (e) => {
  e.preventDefault()
  if (tool === 'vertices') insertVertex(e)
  else if (draft.length) finishDraft()
})
canvas.addEventListener('contextmenu', (e) => {
  e.preventDefault()
  cursor = worldPoint(e)
  if (draft.length) {
    finishDraft()
    return
  }
  const o = targetObject(e.target, cursor)
  if (o && !selected.has(o.id)) select([o.id])
  popupAt(pixel(e), objectMenu())
})
canvas.addEventListener(
  'wheel',
  (e) => {
    e.preventDefault()
    const b = canvas.getBoundingClientRect()
    zoomBy(Math.exp(-Math.max(-165, Math.min(165, e.deltaY)) * 0.002), [
      e.clientX - b.left,
      e.clientY - b.top,
    ])
  },
  { passive: false },
)
document.addEventListener('keydown', (e) => {
  const field =
    e.target instanceof Element &&
    e.target.closest('input,select,textarea,[contenteditable]')
  const mod = e.ctrlKey || e.metaKey
  if (mod && e.key.toLowerCase() === 's') {
    e.preventDefault()
    void saveNow(true)
    return
  }
  if (field || dialog.open) return
  const key = e.key.toLowerCase()
  if (e.code === 'Space') {
    e.preventDefault()
    space = true
    return
  }
  if (mod) {
    const commands: Record<string, string> = {
      z: e.shiftKey ? 'redo' : 'undo',
      y: 'redo',
      c: 'copy',
      v: 'paste',
      d: 'duplicate',
    }
    if (commands[key]) {
      e.preventDefault()
      void execute(commands[key], canvas)
    }
    return
  }
  const arrows: Record<string, Point> = {
    ArrowUp: [0,-1], ArrowDown: [0,1], ArrowLeft: [-1,0], ArrowRight: [1,0],
  }
  const step = arrows[e.key]
  if (step && !drag && tool === 'select' && !e.altKey) {
    const movable = editableSelection()
    if (!movable.length) return
    e.preventDefault()
    edit(() => nudge(movable, step, camera.zoom / (e.shiftKey ? 10 : 1)))
    return
  }
  if (key === 'escape') {
    popup.hidden = true
    setTool('select')
    return
  }
  if (key === 'enter' && draft.length) {
    e.preventDefault()
    finishDraft()
    return
  }
  if (key === 'delete' || key === 'backspace') {
    e.preventDefault()
    void execute(
      selectedVertex !== null && tool === 'vertices'
        ? 'vertex-delete'
        : 'delete',
      canvas,
    )
    return
  }
  const keys: Record<string, Tool> = {
    v: 'select',
    h: 'hand',
    r: 'rectangle',
    p: 'polygon',
    e: 'vertices',
    b: 'brush',
  }
  if (keys[key]) setTool(keys[key])
  if (key === '+' || key === '=') zoomBy(1.24)
  if (key === '-') zoomBy(1 / 1.24)
  if (key === '0') view()
})
document.addEventListener('keyup', (e) => {
  if (e.code === 'Space') space = false
})
window.addEventListener('blur', () => (space = false))
window.addEventListener('pagehide', () => {
  if (saveTimer) void saveNow()
})
let lastSize = ''
new ResizeObserver(() => {
  const size = canvas.clientWidth + 'x' + canvas.clientHeight
  if (size !== lastSize) {
    lastSize = size
    view()
  }
}).observe(canvas)
async function launch() {
  renderMap()
  renderLeft()
  renderInspector()
  view()
  setTool('select')
  runValidation()
  try {
    const key = localStorage.getItem('kok-last-project')
    const p = (await listProjects()).find((item) => item.id === key)
    if (p) {
      project = enablePrecision(p)
      selected = new Set(
        p.id === DEMO_ID && p.objects.some((o) => o.id === initial.selected)
          ? [initial.selected]
          : [],
      )
      refreshModel()
      view()
      runValidation()
    }
  } catch {
    setSaved('Local storage unavailable')
  }
}
void launch()
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    void navigator.serviceWorker.register('./sw.js').catch(() => {})
  })
}
