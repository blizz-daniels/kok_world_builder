import {
  BoxGeometry,
  BufferGeometry,
  CircleGeometry,
  ConeGeometry,
  CylinderGeometry,
  DoubleSide,
  ExtrudeGeometry,
  Group,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshStandardMaterial,
  Object3D,
  PlaneGeometry,
  Quaternion,
  Shape,
  ShapeGeometry,
  Vector3,
} from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { parseSchema } from '../src/schema.ts'
import { type Blueprint, type RoadEdge } from '../src/blueprint.ts'
import {
  isLine,
  polygon,
  roadSide,
  type MapObject,
  type Point,
} from '../src/model.ts'

const radians = (degrees: number) => (degrees * Math.PI) / 180
const material = (color: number) =>
  new MeshStandardMaterial({ color, roughness: 0.86, side: DoubleSide })
const materials = {
  terrain: material(0x536647),
  building: material(0xb39172),
  road: material(0x555952),
  vegetation: material(0x47724d),
  infrastructure: material(0x777875),
  water: material(0x486e80),
  recreation: material(0x6f8657),
  generic: material(0xa39c86),
}
export function parseBlueprint(source: unknown): Blueprint {
  const input = typeof source === 'string' ? JSON.parse(source) : source
  const data = parseSchema(input)
  const identities = new Set<string>()
  for (const o of [...data.objects, ...data.districts]) {
    if (identities.has(o.id)) throw Error('Duplicate object ID: ' + o.id)
    identities.add(o.id)
  }
  const roadIds = new Set(
    data.objects.filter((o) => o.category === 'road').map((o) => o.id),
  )
  const nodes = new Set(data.roadNetwork.nodes.map((n) => n.id)),
    edges = new Set(data.roadNetwork.edges.map((e) => e.id))
  if (
    nodes.size !== data.roadNetwork.nodes.length ||
    edges.size !== data.roadNetwork.edges.length
  )
    throw Error('Duplicate road graph IDs')
  for (const edge of data.roadNetwork.edges)
    if (
      !nodes.has(edge.from) ||
      !nodes.has(edge.to) ||
      !roadIds.has(edge.roadId)
    )
      throw Error('Unresolved road graph edge: ' + edge.id)
  for (const ref of Object.values(data.gameplay).flat())
    if (!identities.has(ref)) throw Error('Unresolved gameplay marker: ' + ref)
  return data
}
function shape(points: Point[]) {
  const outline = new Shape()
  points.forEach(([x, z], i) =>
    i ? outline.lineTo(x, -z) : outline.moveTo(x, -z),
  )
  outline.closePath()
  return outline
}
function footprint(points: Point[], height = 0) {
  const geometry =
    height > 0
      ? new ExtrudeGeometry(shape(points), {
          depth: height,
          bevelEnabled: false,
        })
      : new ShapeGeometry(shape(points))
  geometry.rotateX(-Math.PI / 2)
  return geometry
}
function applyTransform(target: Object3D, o: MapObject) {
  target.position.fromArray(o.transform.position)
  target.rotation.y = -radians(o.transform.rotationY)
  target.scale.fromArray(o.transform.scale)
  target.name = o.name
  target.userData = {
    objectId: o.id,
    category: o.category,
    subcategory: o.subcategory,
    metadata: o.metadata,
    properties: o.properties,
  }
}
export type ObjectHandle = Group | { batch: InstancedMesh; index: number }
export interface ImportOptions {
  resolveModel?: (modelId: string) => string | undefined
  loadModel?: (uri: string) => Promise<Object3D>
  instancing?: boolean
}
export function importBlueprint(source: unknown, options: ImportOptions = {}) {
  const data = parseBlueprint(source)
  const scene = new Group()
  scene.name = data.metadata.name
  const [x, y, z] = data.world.origin
  const ground = new Mesh(
    new PlaneGeometry(data.world.width, data.world.length),
    materials.terrain,
  )
  ground.rotation.x = -Math.PI / 2
  ground.position.set(
    x + data.world.width / 2,
    y - 0.08,
    z + data.world.length / 2,
  )
  ground.name = 'World terrain'
  scene.add(ground)
  const objectById = new Map<string, ObjectHandle>()
  const markers = new Map<string, MapObject>()
  const batches = new Map<string, MapObject[]>()
  const loading: Promise<void>[] = []
  const failures: { objectId: string; error: unknown }[] = []
  const loader =
    options.loadModel ??
    (async (uri: string) => (await new GLTFLoader().loadAsync(uri)).scene)
  const unitAssets: Record<string, BufferGeometry> = {
    vegetation: new ConeGeometry(0.5, 1, 7).translate(0, 0.5, 0),
    infrastructure: new CylinderGeometry(0.5, 0.5, 1, 8).translate(0, 0.5, 0),
  }
  for (const o of data.objects) {
    if (o.category === 'gameplay') {
      markers.set(o.id, o)
      const anchor = new Group()
      applyTransform(anchor, o)
      scene.add(anchor)
      objectById.set(o.id, anchor)
      continue
    }
    const uri =
      o.asset.modelUri ||
      (o.asset.modelId ? options.resolveModel?.(o.asset.modelId) : undefined)
    const unit = unitAssets[o.category]
    if (
      !uri &&
      options.instancing !== false &&
      unit &&
      !isLine(o) &&
      o.geometry.type !== 'region' &&
      (o.category === 'infrastructure' || o.properties.instancingEligible)
    ) {
      const list = batches.get(o.category) ?? []
      list.push(o)
      batches.set(o.category, list)
      continue
    }
    const anchor = new Group()
    applyTransform(anchor, o)
    scene.add(anchor)
    objectById.set(o.id, anchor)
    const { width, length, height } = o.dimensions
    const surface = isLine(o) ? roadSide(o) : polygon(o)
    const key = o.category as keyof typeof materials
    const shade = materials[key] ?? materials.generic
    let geometry: BufferGeometry
    if (o.category === 'building')
      geometry = footprint(surface, Math.max(0.05, height))
    else if (unit && o.geometry.type !== 'region' && !isLine(o))
      geometry = new BoxGeometry(
        width,
        Math.max(0.1, height),
        length,
      ).translate(0, Math.max(0.1, height) / 2, 0)
    else if (o.geometry.type === 'point')
      geometry = new CircleGeometry(1, 8).rotateX(-Math.PI / 2)
    else geometry = footprint(surface)
    const placeholder = new Mesh(geometry, shade)
    placeholder.position.y =
      o.category === 'road' ? 0.025 : o.category === 'water' ? -0.025 : 0
    anchor.add(placeholder)
    if (uri)
      loading.push(
        loader(uri)
          .then((model) => {
            const local = model.clone(true)
            local.position.fromArray(o.asset.placementOffset)
            local.rotation.y = -radians(o.asset.rotationOffset)
            local.scale.fromArray(o.asset.modelScale ?? [1, 1, 1])
            anchor.remove(placeholder)
            geometry.dispose()
            anchor.add(local)
          })
          .catch((error) => {
            failures.push({ objectId: o.id, error })
          }),
      )
  }
  for (const [category, list] of batches) {
    const batch = new InstancedMesh(
      unitAssets[category],
      materials[category as keyof typeof materials],
      list.length,
    )
    const ids: string[] = []
    const matrix = new Matrix4(),
      translation = new Vector3(),
      scale = new Vector3(),
      rotation = new Quaternion(),
      axis = new Vector3(0, 1, 0)
    list.forEach((o, index) => {
      translation.fromArray(o.transform.position)
      const [sx, sy, sz] = o.transform.scale
      scale.set(
        o.dimensions.width * sx,
        Math.max(0.1, o.dimensions.height) * sy,
        o.dimensions.length * sz,
      )
      rotation.setFromAxisAngle(axis, -radians(o.transform.rotationY))
      matrix.compose(translation, rotation, scale)
      batch.setMatrixAt(index, matrix)
      ids.push(o.id)
      objectById.set(o.id, { batch, index })
    })
    batch.instanceMatrix.needsUpdate = true
    batch.userData.objectIds = ids
    scene.add(batch)
  }
  const adjacency = new Map<string, { to: string; edge: RoadEdge }[]>()
  const connect = (from: string, to: string, edge: RoadEdge) => {
    const entry = adjacency.get(from) ?? []
    entry.push({ to, edge })
    adjacency.set(from, entry)
  }
  for (const edge of data.roadNetwork.edges) {
    if (edge.direction !== 'reverse') connect(edge.from, edge.to, edge)
    if (edge.direction !== 'one-way') connect(edge.to, edge.from, edge)
  }
  return {
    scene,
    objectById,
    markers,
    districts: data.districts,
    navigation: data.navigation,
    roadNetwork: data.roadNetwork,
    adjacency,
    modelsReady: Promise.all(loading).then(() => failures),
  }
}
