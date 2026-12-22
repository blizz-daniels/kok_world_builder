export type Point = [number, number]
export type Vec = [number, number, number]
export type GeometryType =
  | 'rectangle'
  | 'circle'
  | 'ellipse'
  | 'polygon'
  | 'polyline'
  | 'path'
  | 'point'
  | 'region'
export interface Geometry {
  type: GeometryType
  coordinateSpace: 'local-xz'
  points?: Point[]
  radius?: number
}
export interface Layer {
  id: string
  name: string
  visible: boolean
  locked: boolean
}
export interface MapObject {
  id: string
  name: string
  category: string
  subcategory: string
  layerId: string
  districtId: string | null
  groupId?: string | null
  transform: { position: Vec; rotationY: number; scale: Vec }
  geometry: Geometry
  dimensions: { width: number; length: number; height: number }
  asset: {
    templateId: string | null
    modelId: string | null
    modelUri: string | null
    placementOffset: Vec
    rotationOffset: number
    modelScale?: Vec
  }
  properties: Record<string, unknown>
  metadata: Record<string, unknown>
}
export interface Template {
  id: string
  name: string
  category: string
  group: string
  layerId: string
  type: GeometryType
  size: Vec
  symbol?: string
  modelUri?: string
  metadata?: Record<string, unknown>
  members?: MapObject[]
}
export interface TraceImage {
  name: string
  dataUrl: string
  opacity: number
  visible: boolean
}
export interface Project {
  id: string
  name: string
  region: string
  description: string
  world: {
    units: 'meters'
    width: number
    length: number
    origin: Vec
    coordinateSystem: 'threejs-xz'
    rotationUnit: 'degrees'
  }
  layers: Layer[]
  objects: MapObject[]
  custom: Template[]
  traceImage?: TraceImage
  settings: {
    grid: number
    showGrid: boolean
    snap: boolean
    precisionPlacement?: boolean
    calibration: number
  }
}
export const clone = <T>(value: T): T => structuredClone(value)
export const id = () =>
  globalThis.crypto?.randomUUID?.() ??
  'kok-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2)
export const slug = (s: string) =>
  s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
export const layerNames = [
  'Terrain',
  'Districts',
  'Land parcels',
  'Roads',
  'Pedestrian paths',
  'Buildings',
  'Vegetation',
  'Water',
  'Infrastructure',
  'Recreational areas',
  'Gameplay markers',
  'Navigation',
]
export const newProject = (name = 'Untitled project'): Project => ({
  id: id(),
  name,
  region: '',
  description: '',
  world: {
    units: 'meters',
    width: 1200,
    length: 800,
    origin: [0, 0, 0],
    coordinateSystem: 'threejs-xz',
    rotationUnit: 'degrees',
  },
  layers: layerNames.map((name) => ({
    id: slug(name),
    name,
    visible: true,
    locked: false,
  })),
  objects: [],
  custom: [],
  settings: { grid: 25, showGrid: true, snap: false, precisionPlacement: true, calibration: 1 },
})
export const pointGeometry = (
  type: GeometryType,
  points?: Point[],
): Geometry => ({
  type,
  coordinateSpace: 'local-xz',
  ...(points ? { points } : {}),
})
export function makeObject(t: Template, x: number, z: number): MapObject {
  const [width, length, height] = t.size
  const offset = t.metadata?.modelOffset
  const scene = t.group==='Scenes' && Array.isArray(offset) && offset.length===3 && offset.every(Number.isFinite)
  const footprint: Point[] = [
    [-width / 2, -length / 2],
    [width / 2, -length / 2],
    [width / 2, length / 2],
    [-width / 2, length / 2],
  ]
  const geometry = pointGeometry(
    t.type,
    ['polygon', 'region'].includes(t.type)
      ? footprint
      : ['polyline', 'path'].includes(t.type)
        ? [
            [-length / 2, 0],
            [length / 2, 0],
          ]
        : undefined,
  )
  if (t.type === 'circle') geometry.radius = width / 2
  if (t.id === 'roundabout')
    geometry.points = Array.from({ length: 25 }, (_, i) => [
      Math.cos((i * Math.PI) / 12) * 14,
      Math.sin((i * Math.PI) / 12) * 14,
    ])
  const properties: MapObject['properties'] = {
    collision: !['gameplay', 'district', 'navigation', 'terrain'].includes(
      t.category,
    ),
    accessible: true,
  }
  if (t.category === 'building')
    Object.assign(properties, {
      floors: Math.max(1, Math.round(height / 3)),
      constructionStatus: 'completed',
      occupied: true,
      architecturalStyle: 'Local vernacular',
      roofType: 'hip',
      entrances: [],
      interiorAvailable: scene,
      surface: 'concrete',
    })
  if (t.category === 'road')
    Object.assign(properties, {
      lanes: t.id === 'roundabout' ? 1 : 2,
      traffic: t.id === 'roundabout' ? 'one-way' : 'two-way',
      speedLimit: t.id === 'roundabout' ? 25 : 40,
      surface:
        t.id === 'red-earth-road'
          ? 'red-earth'
          : t.id === 'concrete-road'
            ? 'concrete'
            : t.id === 'untarred-road'
              ? 'dirt'
              : 'asphalt',
      condition: t.id === 'deteriorated-asphalt-road' ? 'deteriorated' : 'good',
      sidewalk: 0,
      drainage: 0,
      shoulder: 0,
      widths: [],
      bridge: t.id === 'bridge',
    })
  if (t.category === 'vegetation')
    Object.assign(
      properties,
      t.type === 'region'
        ? {
            density: 0.4,
            distribution: 'random',
            seed: 1,
            permittedTypes: ['palm-tree', 'mango-tree'],
          }
        : { instancingEligible: true },
    )
  if (t.category === 'district')
    Object.assign(properties, { classification: 'Mixed use' })
  return {
    id: id(),
    name: t.name,
    category: t.category,
    subcategory: t.id,
    layerId: t.layerId,
    districtId: null,
    transform: { position: [x, 0, z], rotationY: 0, scale: [1, 1, 1] },
    geometry,
    dimensions: { width, length, height },
    asset: {
      templateId: t.id,
      modelId: null,
      modelUri: t.modelUri ?? null,
      placementOffset: scene ? [...offset] as Vec : [0, 0, 0],
      rotationOffset: 0,
      modelScale: [1, 1, 1],
    },
    properties,
    metadata: clone(t.metadata ?? {}),
  }
}
export const add = (a: Point, b: Point): Point => [a[0] + b[0], a[1] + b[1]]
export const sub = (a: Point, b: Point): Point => [a[0] - b[0], a[1] - b[1]]
export const distance = (a: Point, b: Point) =>
  Math.hypot(a[0] - b[0], a[1] - b[1])
export const position = (o: MapObject): Point => [
  o.transform.position[0],
  o.transform.position[2],
]
export const rotate = ([x, z]: Point, degrees: number): Point => {
  const r = (degrees * Math.PI) / 180
  return [x * Math.cos(r) - z * Math.sin(r), x * Math.sin(r) + z * Math.cos(r)]
}
export const toWorld = (o: MapObject, p: Point): Point =>
  add(
    position(o),
    rotate(
      [p[0] * o.transform.scale[0], p[1] * o.transform.scale[2]],
      o.transform.rotationY,
    ),
  )
export const toLocal = (o: MapObject, p: Point): Point => {
  const q = rotate(sub(p, position(o)), -o.transform.rotationY)
  return [q[0] / o.transform.scale[0], q[1] / o.transform.scale[2]]
}
export function bounds(points: Point[]) {
  let x = Infinity,
    z = Infinity,
    maxX = -Infinity,
    maxZ = -Infinity
  for (const p of points) {
    x = Math.min(x, p[0])
    z = Math.min(z, p[1])
    maxX = Math.max(maxX, p[0])
    maxZ = Math.max(maxZ, p[1])
  }
  return { x, z, maxX, maxZ, width: maxX - x, length: maxZ - z }
}
export function polygon(o: MapObject): Point[] {
  const { width: w, length: l } = o.dimensions
  if (o.geometry.type === 'circle' || o.geometry.type === 'ellipse')
    return Array.from({ length: 20 }, (_, i) => [
      (Math.cos((i * Math.PI) / 10) * w) / 2,
      (Math.sin((i * Math.PI) / 10) * l) / 2,
    ])
  if (o.geometry.type === 'point')
    return [
      [-3, -3],
      [3, -3],
      [3, 3],
      [-3, 3],
    ]
  return (
    o.geometry.points ?? [
      [-w / 2, -l / 2],
      [w / 2, -l / 2],
      [w / 2, l / 2],
      [-w / 2, l / 2],
    ]
  )
}
export const isLine = (o: MapObject) =>
  ['path', 'polyline'].includes(o.geometry.type)
export function resizeObject(o: MapObject, width: number, length: number) {
  const previous = o.dimensions
  if (o.geometry.type === 'circle') length = width
  if (o.geometry.points)
    o.geometry.points = o.geometry.points.map(([x, z]) => [
      (x * width) / previous.width,
      (z * length) / previous.length,
    ])
  if (o.geometry.type === 'circle') o.geometry.radius = width / 2
  o.dimensions = { ...previous, width, length }
}
export function setVertices(o: MapObject, points: Point[]) {
  const b = bounds(points)
  o.geometry.points = points
  if (o.category !== 'road') {
    o.dimensions.width = Math.max(0.01, b.width)
    o.dimensions.length = Math.max(0.01, b.length)
  } else
    o.dimensions.length = points
      .slice(1)
      .reduce((total, p, i) => total + distance(points[i], p), 0)
}
export const inPolygon = (p: Point, poly: Point[]) => {
  let inside = false
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [x, z] = poly[i],
      [u, v] = poly[j]
    if (z > p[1] !== v > p[1] && p[0] < ((u - x) * (p[1] - z)) / (v - z) + x)
      inside = !inside
  }
  return inside
}
export function nearestOn(p: Point, a: Point, b: Point) {
  const [dx, dz] = sub(b, a)
  const t = Math.max(
    0,
    Math.min(
      1,
      ((p[0] - a[0]) * dx + (p[1] - a[1]) * dz) / (dx * dx + dz * dz || 1),
    ),
  )
  const point: Point = [a[0] + dx * t, a[1] + dz * t]
  return { point, t, distance: distance(p, point) }
}
export function intersection(a: Point, b: Point, c: Point, d: Point) {
  const [x, z] = sub(b, a),
    [u, v] = sub(d, c),
    [qx, qz] = sub(c, a)
  const det = x * v - z * u
  if (Math.abs(det) < 1e-8) return null
  const t = (qx * v - qz * u) / det,
    s = (qx * z - qz * x) / det
  return t >= -1e-7 && s >= -1e-7 && t <= 1 + 1e-7 && s <= 1 + 1e-7
    ? { point: [a[0] + x * t, a[1] + z * t] as Point, t, s }
    : null
}
export function overlaps(a: Point[], b: Point[]) {
  return (
    inPolygon(a[0], b) ||
    inPolygon(b[0], a) ||
    a.some((p, i) =>
      b.some((q, j) =>
        intersection(p, a[(i + 1) % a.length], q, b[(j + 1) % b.length]),
      ),
    )
  )
}
export function selfIntersects(p: Point[]) {
  return p.some((a, i) =>
    p.some(
      (c, j) =>
        j > i + 1 &&
        !(i === 0 && j === p.length - 1) &&
        intersection(a, p[(i + 1) % p.length], c, p[(j + 1) % p.length]),
    ),
  )
}
export function smooth(points: Point[], steps = 8): Point[] {
  if (points.length < 3) return points
  const curve: Point[] = [points[0]]
  for (let i = 0; i < points.length - 1; i++) {
    const a = points[Math.max(0, i - 1)],
      b = points[i],
      c = points[i + 1],
      d = points[Math.min(points.length - 1, i + 2)]
    for (let j = 1; j <= steps; j++) {
      const t = j / steps
      const value = (axis: 0 | 1) =>
        0.5 *
        (2 * b[axis] +
          (-a[axis] + c[axis]) * t +
          (2 * a[axis] - 5 * b[axis] + 4 * c[axis] - d[axis]) * t * t +
          (-a[axis] + 3 * b[axis] - 3 * c[axis] + d[axis]) * t * t * t)
      curve.push([value(0), value(1)])
    }
  }
  return curve
}
export const linePoints = (o: MapObject) =>
  o.geometry.type === 'path' ? smooth(polygon(o)) : polygon(o)
export function roadSide(o: MapObject, extra = 0) {
  const p = linePoints(o),
    raw = o.properties.widths
  const widths = Array.isArray(raw)
    ? raw.filter(
        (v): v is number =>
          typeof v === 'number' && Number.isFinite(v) && v > 0,
      )
    : []
  const left: Point[] = [],
    right: Point[] = []
  const closed = p.length > 3 && distance(p[0], p.at(-1)!) < 0.0001
  p.forEach(([x, z], i) => {
    const next =
      closed && i === p.length - 1 ? 1 : Math.min(i + 1, p.length - 1)
    const previous = closed && i === 0 ? p.length - 2 : Math.max(0, i - 1)
    const [dx, dz] = sub(p[next], p[previous])
    const at = (i / Math.max(1, p.length - 1)) * Math.max(0, widths.length - 1),
      lo = Math.floor(at)
    const width = widths.length
      ? widths[lo] + ((widths[lo + 1] ?? widths[lo]) - widths[lo]) * (at - lo)
      : o.dimensions.width
    const offset = (width / 2 + extra) / (Math.hypot(dx, dz) || 1)
    left.push([x - dz * offset, z + dx * offset])
    right.push([x + dz * offset, z - dx * offset])
  })
  return [...left, ...right.reverse()]
}
export function outline(o: MapObject) {
  return (isLine(o) ? roadSide(o) : polygon(o)).map((p) => toWorld(o, p))
}
export class SpatialIndex {
  private cells = new Map<string, MapObject[]>()
  private large: MapObject[] = []
  private items: MapObject[] = []
  constructor(
    objects: MapObject[],
    private cell = 64,
  ) {
    this.items = objects
    for (const object of objects) {
      const keys = this.keys(bounds(outline(object)))
      if (!keys) {
        this.large.push(object)
        continue
      }
      for (const key of keys) {
        const bucket = this.cells.get(key)
        if (bucket) bucket.push(object)
        else this.cells.set(key, [object])
      }
    }
  }
  private keys(b: ReturnType<typeof bounds>) {
    const x = Math.floor(b.x / this.cell),
      z = Math.floor(b.z / this.cell),
      u = Math.floor(b.maxX / this.cell),
      v = Math.floor(b.maxZ / this.cell)
    if (
      ![x, z, u, v].every(Number.isFinite) ||
      (u - x + 1) * (v - z + 1) > 10000
    )
      return null
    const keys: string[] = []
    for (let i = x; i <= u; i++)
      for (let j = z; j <= v; j++) keys.push(i + ':' + j)
    return keys
  }
  get(b: ReturnType<typeof bounds>) {
    const keys = this.keys(b)
    return keys
      ? new Set([
          ...this.large,
          ...keys.flatMap((k) => this.cells.get(k) ?? []),
        ])
      : new Set(this.items)
  }
}
export function projectPoint(
  x: number,
  y: number,
  rect: { left: number; top: number },
  camera: { x: number; z: number; zoom: number },
): Point {
  return [
    camera.x + (x - rect.left) / camera.zoom,
    camera.z + (y - rect.top) / camera.zoom,
  ]
}
export function random(seed: number) {
  let state = seed >>> 0
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0
    return state / 4294967296
  }
}

/** Old projects inherited 25 m snapping. Preserve deliberately finer grids. */
export function enablePrecision(p: Project) {
  const s = p.settings
  if (!s.precisionPlacement && s.grid === 25) s.snap = false
  s.precisionPlacement = true
  return p
}

export function placement(p: Point, project: Project, bypass = false): Point {
  const { snap, grid } = project.settings
  if (!snap || bypass) return p
  const [x, , z] = project.world.origin
  return [
    x + Math.round((p[0] - x) / grid) * grid,
    z + Math.round((p[1] - z) / grid) * grid,
  ]
}
export function nudge(objects: MapObject[], delta: Point, zoom: number) {
  for (const o of objects) {
    o.transform.position[0] += delta[0] / zoom
    o.transform.position[2] += delta[1] / zoom
    if (isLine(o)) o.properties.junctions = []
  }
}

/** A scene stays one movable instance. Its authored origin can be off centre. */
export function sceneTemplate(data: unknown): Template {
  const scene = data as {format:string;version:number;units:string;upAxis:string;name:string;model:string;id:string;bounds:{min:Vec;max:Vec};anchor:Vec;buildings:unknown[]}
  const triplet = (v:unknown):v is Vec => Array.isArray(v)&&v.length===3&&v.every(Number.isFinite)
  if(scene?.format!=='kok-scene'||scene.version!==1||scene.units!=='meters'||scene.upAxis!=='Y'||
    typeof scene.name!=='string'||typeof scene.id!=='string'||typeof scene.model!=='string'||!/^[a-z0-9_-]+\.scene\.glb$/i.test(scene.model)||
    !triplet(scene.bounds?.min)||!triplet(scene.bounds?.max)||!triplet(scene.anchor)||!Array.isArray(scene.buildings))
    throw Error('Choose a Scene JSON file from KoK Building Creator.')
  const {min,max}=scene.bounds
  const size:Vec=[max[0]-min[0],max[2]-min[2],max[1]-min[1]]
  if(!size.every(n=>n>0&&n<=10000))throw Error('Scene bounds must be in metres and have positive dimensions.')
  return {
    name:scene.name,id:'scene-'+id(),category:'building',group:'Scenes',layerId:'buildings',
    type:'rectangle',size,modelUri:scene.model,
    metadata:{sceneId:scene.id,buildings:scene.buildings.length,sceneAnchor:scene.anchor,
      modelOffset:[-(max[0]+min[0])/2,0,-(max[2]+min[2])/2]},
  }
}
