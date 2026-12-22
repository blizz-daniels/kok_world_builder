import { assets } from './assets.ts'
import {
  type MapObject,
  type Point,
  type Project,
  type Template,
  SpatialIndex,
  bounds,
  clone,
  distance,
  intersection,
  isLine,
  linePoints,
  newProject,
  outline,
  overlaps,
  selfIntersects,
  toWorld,
} from './model.ts'
import { restoreTraceImage } from './trace-image.ts'

export const FORMAT = 'kok-world-blueprint'
export const VERSION = '1.0.0'
export interface RoadNode {
  id: string
  position: Point
}
export interface RoadEdge {
  id: string
  roadId: string
  from: string
  to: string
  centerline: Point[]
  length: number
  direction: string
  lanes: number
  speedLimit: number
}
export interface RoadNetwork {
  nodes: RoadNode[]
  edges: RoadEdge[]
}
export interface RoadCrossing {
  point: Point
  roadIds: [string, string]
}
const keyOf = (p: Point) => p.map((v) => Math.round(v * 1000) / 1000).join(',')
const groundRoad = (o: MapObject) => o.category === 'road' && isLine(o)
export function roadGraph(objects: MapObject[]) {
  const roads = objects.filter(groundRoad)
  const index = new SpatialIndex(roads)
  const paths = new Map(
    roads.map((o) => [o, linePoints(o).map((p) => toWorld(o, p))]),
  )
  const cuts = new Map(roads.map((o) => [o, new Map<number, Point>()]))
  const crossings: RoadCrossing[] = []
  for (const a of roads) {
    const p = paths.get(a)!
    const aCuts = cuts.get(a)!
    aCuts.set(0, p[0])
    aCuts.set(p.length - 1, p.at(-1)!)
    for (const b of index.get(bounds(p))) {
      if (
        a.id >= b.id ||
        a.transform.position[1] !== b.transform.position[1] ||
        (!!a.properties.bridge !== !!b.properties.bridge &&
          !(a.properties.connected && b.properties.connected))
      )
        continue
      const q = paths.get(b)!
      const bCuts = cuts.get(b)!
      for (let i = 0; i < p.length - 1; i++)
        for (let j = 0; j < q.length - 1; j++) {
          const hit = intersection(p[i], p[i + 1], q[j], q[j + 1])
          if (!hit) continue
          const aEnd =
            (i === 0 && hit.t < 1e-7) ||
            (i === p.length - 2 && hit.t > 1 - 1e-7)
          const bEnd =
            (j === 0 && hit.s < 1e-7) ||
            (j === q.length - 2 && hit.s > 1 - 1e-7)
          const explicit = [a, b].every(
            (o) =>
              Array.isArray(o.properties.junctions) &&
              o.properties.junctions.some(
                (pt) => distance(pt as Point, hit.point) < 0.01,
              ),
          )
          if (
            (aEnd && bEnd) ||
            explicit ||
            (a.properties.connected && b.properties.connected)
          ) {
            aCuts.set(i + hit.t, hit.point)
            bCuts.set(j + hit.s, hit.point)
          } else if (
            !crossings.some(
              (c) =>
                c.roadIds[0] === a.id &&
                c.roadIds[1] === b.id &&
                distance(c.point, hit.point) < 0.01,
            )
          ) {
            crossings.push({ point: hit.point, roadIds: [a.id, b.id] })
          }
        }
    }
  }
  const nodes = new Map<string, RoadNode>(),
    edges: RoadEdge[] = []
  const node = (point: Point, elevation: number) => {
    const key = keyOf(point) + ',' + elevation
    const existing = nodes.get(key)
    if (existing) return existing.id
    const id = 'road-node-' + key.replaceAll(',', '_')
    nodes.set(key, { id, position: point })
    return id
  }
  for (const o of roads) {
    const path = paths.get(o)!
    const stops = [...cuts.get(o)!].sort(([a], [b]) => a - b)
    for (let i = 1; i < stops.length; i++) {
      const [a, start] = stops[i - 1],
        [b, end] = stops[i]
      const centerline = [
        start,
        ...path.slice(Math.floor(a) + 1, Math.ceil(b)),
        end,
      ]
      const length = centerline
        .slice(1)
        .reduce((sum, p, j) => sum + distance(p, centerline[j]), 0)
      if (length < 0.001) continue
      const elevation = o.transform.position[1]
      edges.push({
        id: o.id + '-edge-' + i,
        roadId: o.id,
        from: node(start, elevation),
        to: node(end, elevation),
        centerline,
        length,
        direction: String(o.properties.traffic ?? 'two-way'),
        lanes: Math.max(1, Math.round(Number(o.properties.lanes) || 2)),
        speedLimit: Math.max(0, Number(o.properties.speedLimit ?? 40) || 0),
      })
    }
  }
  return { nodes: [...nodes.values()], edges, crossings }
}
export interface Blueprint {
  format: typeof FORMAT
  version: typeof VERSION
  metadata: {
    projectId: string
    name: string
    region: string
    description: string
  }
  world: Project['world']
  layers: Project['layers']
  districts: MapObject[]
  assetDefinitions: Template[]
  objects: MapObject[]
  roadNetwork: RoadNetwork
  navigation: { pedestrianPaths: string[]; vehiclePaths: string[] }
  gameplay: {
    spawnPoints: string[]
    triggers: string[]
    interactions: string[]
    markers: string[]
  }
}
export function exportBlueprint(project: Project): Blueprint {
  const p = clone(project)
  const districts = p.objects.filter((o) => o.category === 'district')
  const objects = p.objects.filter((o) => o.category !== 'district')
  const markers = objects.filter((o) => o.category === 'gameplay')
  const { nodes, edges } = roadGraph(objects)
  const used = new Set(p.objects.map((o) => o.asset.templateId))
  return {
    format: FORMAT,
    version: VERSION,
    metadata: {
      projectId: p.id,
      name: p.name,
      region: p.region,
      description: p.description,
    },
    world: p.world,
    layers: p.layers,
    districts,
    objects,
    assetDefinitions: [...assets, ...p.custom]
      .filter((a) => used.has(a.id))
      .map((a) => {
        const definition = { ...a }
        delete definition.members
        return definition
      }),
    roadNetwork: { nodes, edges },
    navigation: {
      pedestrianPaths: objects
        .filter(
          (o) =>
            o.layerId === 'pedestrian-paths' ||
            o.subcategory === 'pedestrian-waypoint' ||
            o.category === 'navigation',
        )
        .map((o) => o.id),
      vehiclePaths: edges.map((e) => e.id),
    },
    gameplay: {
      spawnPoints: markers
        .filter((o) => o.subcategory.includes('spawn'))
        .map((o) => o.id),
      triggers: markers
        .filter(
          (o) =>
            o.subcategory.includes('trigger') ||
            o.subcategory === 'restricted-area',
        )
        .map((o) => o.id),
      interactions: markers
        .filter((o) => o.subcategory.includes('interaction'))
        .map((o) => o.id),
      markers: markers.map((o) => o.id),
    },
  }
}
export interface Warning {
  objectId?: string
  message: string
  error?: boolean
}
const pointsValid = (points: unknown): points is Point[] =>
  Array.isArray(points) &&
  points.every(
    (p) => Array.isArray(p) && p.length === 2 && p.every(Number.isFinite),
  )
export function validate(project: Project): Warning[] {
  const warnings: Warning[] = []
  const seen = new Set<string>(),
    districts = new Set(
      project.objects.filter((o) => o.category === 'district').map((o) => o.id),
    ),
    templates = new Set([...assets, ...project.custom].map((t) => t.id))
  const layers = new Set(project.layers.map((l) => l.id))
  const blockers = project.objects.filter(
    (o) => o.category === 'building' || groundRoad(o),
  )
  const index = new SpatialIndex(blockers)
  const footprints = new Map(blockers.map((o) => [o, outline(o)]))
  const report = (o: MapObject, message: string, error = false) =>
    warnings.push({ objectId: o.id, message, error })
  const roads = roadGraph(project.objects)
  const connections = new Map<string, Set<string>>()
  for (const edge of roads.edges)
    for (const endpoint of [edge.from, edge.to]) {
      const set = connections.get(endpoint) ?? new Set()
      set.add(edge.roadId)
      connections.set(endpoint, set)
    }
  const connected = new Set(
    [...connections.values()]
      .filter((set) => set.size > 1)
      .flatMap((set) => [...set]),
  )
  for (const o of project.objects) {
    if (seen.has(o.id)) report(o, 'Duplicate object ID', true)
    seen.add(o.id)
    if (!layers.has(o.layerId)) report(o, 'Missing layer', true)
    if (o.districtId && !districts.has(o.districtId))
      report(o, 'Unknown district', true)
    if (o.asset.templateId && !templates.has(o.asset.templateId))
      report(o, 'Unknown asset template', true)
    const { width, length, height } = o.dimensions
    if (
      ![width, length, height].every(Number.isFinite) ||
      width <= 0 ||
      length <= 0 ||
      height < 0
    )
      report(o, 'Invalid dimensions', true)
    const vertices = o.geometry.points
    if (
      vertices &&
      (!pointsValid(vertices) || vertices.length < (isLine(o) ? 2 : 3))
    )
      report(o, 'Invalid geometry', true)
    if (vertices && !isLine(o) && vertices.length >= 3) {
      if (selfIntersects(vertices)) report(o, 'Self-intersecting polygon', true)
      const area = vertices.reduce((sum, [x, z], i) => {
        const [u, v] = vertices[(i + 1) % vertices.length]
        return sum + x * v - u * z
      }, 0)
      if (Math.abs(area) < 0.001) report(o, 'Polygon has no area', true)
    }
    const shape = outline(o),
      b = bounds(shape)
    const [x, , z] = project.world.origin
    const within = (box: ReturnType<typeof bounds>) =>
      box.x >= x - 0.01 &&
      box.z >= z - 0.01 &&
      box.maxX <= x + project.world.width + 0.01 &&
      box.maxZ <= z + project.world.length + 0.01
    const intentionalExit =
      groundRoad(o) &&
      o.properties.worldExit &&
      within(bounds(linePoints(o).map((p) => toWorld(o, p))))
    if (!within(b) && !intentionalExit) report(o, 'Outside world boundaries')
    if (groundRoad(o) && !connected.has(o.id))
      report(o, 'Road has no connection to another road')
    if (!o.properties.allowOverlap && o.category === 'building') {
      if (
        [...index.get(b)].some(
          (other) =>
            groundRoad(other) &&
            !other.properties.allowOverlap &&
            overlaps(shape, footprints.get(other)!),
        )
      )
        report(o, 'Building overlaps a road')
    }
    if (
      !o.properties.allowOverlap &&
      o.category === 'vegetation' &&
      o.geometry.type !== 'region'
    ) {
      if (
        [...index.get(b)].some(
          (other) =>
            other.category === 'building' &&
            !other.properties.allowOverlap &&
            overlaps(shape, footprints.get(other)!),
        )
      )
        report(o, 'Vegetation overlaps a building')
    }
  }
  for (const crossing of roads.crossings)
    warnings.push({
      objectId: crossing.roadIds[0],
      message: 'Unconnected road intersection',
    })
  for (const o of project.objects.filter((o) => o.category === 'gameplay')) {
    const target = o.properties.targetId
    if (typeof target === 'string' && target && !seen.has(target))
      report(o, 'Missing gameplay target', true)
  }
  return warnings
}
const record = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)
const vec = (v: unknown) =>
  Array.isArray(v) && v.length === 3 && v.every(Number.isFinite)
export function assertObjects(
  objects: unknown,
): asserts objects is MapObject[] {
  if (!Array.isArray(objects)) throw Error('Expected an array of world objects')
  for (const o of objects) {
    if (
      !record(o) ||
      !['id', 'name', 'category', 'subcategory', 'layerId'].every(
        (k) => typeof o[k] === 'string',
      ) ||
      !record(o.transform) ||
      !vec(o.transform.position) ||
      !vec(o.transform.scale) ||
      typeof o.transform.rotationY !== 'number' ||
      !Number.isFinite(o.transform.rotationY) ||
      !(o.transform.scale as number[]).every((v) => v > 0) ||
      !record(o.geometry) ||
      ![
        'rectangle',
        'circle',
        'ellipse',
        'polygon',
        'polyline',
        'path',
        'point',
        'region',
      ].includes(String(o.geometry.type)) ||
      (o.geometry.points !== undefined && !pointsValid(o.geometry.points)) ||
      (['polygon', 'region', 'polyline', 'path'].includes(
        String(o.geometry.type),
      ) &&
        (!Array.isArray(o.geometry.points) ||
          o.geometry.points.length <
            (['polyline', 'path'].includes(String(o.geometry.type))
              ? 2
              : 3))) ||
      !record(o.dimensions) ||
      !['width', 'length', 'height'].every(
        (k) =>
          typeof (o.dimensions as Record<string, unknown>)[k] === 'number' &&
          Number.isFinite((o.dimensions as Record<string, unknown>)[k]),
      ) ||
      !record(o.asset) ||
      !record(o.properties) ||
      !record(o.metadata)
    )
      throw Error(
        'Invalid world object. Check geometry, transform, and dimensions.',
      )
    o.geometry.coordinateSpace = 'local-xz'
    o.districtId ??= null
    o.asset.templateId ??= null
    o.asset.modelUri ??= null
    o.asset.modelId ??= null
    o.asset.placementOffset ??= [0, 0, 0]
    o.asset.rotationOffset ??= 0
  }
}
export function importProject(input: unknown): Project {
  if (!record(input)) throw Error('Invalid project file')
  if (input.format !== FORMAT && input.format !== 'kok-editor-project')
    throw Error('Unrecognized KoK file format')
  if (input.version !== VERSION)
    throw Error('Unsupported KoK blueprint version: ' + String(input.version))
  const data = input.format === FORMAT ? input : input.project
  if (
    !record(data) ||
    !record(data.world) ||
    !vec(data.world.origin) ||
    typeof data.world.width !== 'number' ||
    typeof data.world.length !== 'number' ||
    data.world.width <= 0 ||
    data.world.length <= 0 ||
    !Number.isFinite(data.world.width + data.world.length)
  )
    throw Error('Invalid world dimensions or origin')
  assertObjects(data.objects)
  if (input.format === FORMAT) assertObjects(data.districts)
  if (
    !Array.isArray(data.layers) ||
    !data.layers.every(
      (l) =>
        record(l) && typeof l.id === 'string' && typeof l.name === 'string',
    )
  )
    throw Error('Invalid layer list')
  const source =
    input.format === FORMAT && record(data.metadata) ? data.metadata : data
  const p = newProject(
    typeof source.name === 'string' ? source.name : 'Imported map',
  )
  p.id = String(source.projectId ?? source.id ?? p.id)
  p.region = String(source.region ?? '')
  p.description = String(source.description ?? '')
  p.world = {
    ...p.world,
    width: data.world.width,
    length: data.world.length,
    origin: data.world.origin as Project['world']['origin'],
  }
  p.layers = data.layers.map((l) => ({
    id: l.id,
    name: l.name,
    visible: l.visible !== false,
    locked: l.locked === true,
  }))
  p.objects =
    input.format === FORMAT
      ? [...(data.districts as MapObject[]), ...data.objects]
      : data.objects
  const templates =
    input.format === FORMAT ? data.assetDefinitions : data.custom
  if (Array.isArray(templates))
    p.custom = templates.filter(
      (a) =>
        record(a) &&
        typeof a.id === 'string' &&
        typeof a.name === 'string' &&
        Array.isArray(a.size) &&
        vec(a.size) &&
        !assets.some((t) => t.id === a.id),
    ) as Template[]
  if (record(data.settings)) {
    const s = data.settings
    p.settings = {
      grid: typeof s.grid === 'number' && s.grid > 0 ? s.grid : 25,
      showGrid: s.showGrid !== false,
      snap: s.snap === true,
      precisionPlacement: s.precisionPlacement === true,
      calibration:
        typeof s.calibration === 'number' && s.calibration > 0
          ? s.calibration
          : 1,
    }
  }
  if (input.format === 'kok-editor-project') {
    const traceImage = restoreTraceImage(data.traceImage)
    if (traceImage) p.traceImage = traceImage
  }
  if (input.format === FORMAT) {
    const valid = new Set(p.objects.map((o) => o.id))
    if (
      record(data.gameplay) &&
      Object.values(data.gameplay).some(
        (list) =>
          Array.isArray(list) &&
          list.some((entry) => typeof entry === 'string' && !valid.has(entry)),
      )
    )
      throw Error('Blueprint contains missing gameplay references')
  }
  return p
}
export const serializeProject = (project: Project) => ({
  format: 'kok-editor-project',
  version: VERSION,
  project,
})
