import assert from 'node:assert/strict'
import { test } from 'node:test'
import { template } from '../src/assets.ts'
import {
  exportBlueprint,
  importProject,
  roadGraph,
  serializeProject,
  validate,
} from '../src/blueprint.ts'
import { demo } from '../src/demo.ts'
import {
  clone,
  makeObject,
  newProject,
  pointGeometry,
  projectPoint,
  resizeObject,
  setVertices,
  toLocal,
  toWorld,
  type Point,
} from '../src/model.ts'
import { importBlueprint, parseBlueprint } from '../engine/importer.ts'
import { Group } from 'three'

const close = (actual: number, expected: number) =>
  assert.ok(Math.abs(actual - expected) < 1e-8, `${actual} != ${expected}`)
function road(id: string, points: Point[]) {
  const object = makeObject(template('Asphalt road'), 0, 0)
  object.id = id
  setVertices(object, points)
  return object
}
test('editable projects and engine blueprints preserve the demo world and identities', () => {
  const { project } = demo()
  const editor = importProject(
    JSON.parse(JSON.stringify(serializeProject(project))),
  )
  assert.deepEqual(editor, project)
  const blueprint = exportBlueprint(project)
  assert.equal(
    parseBlueprint(JSON.stringify(blueprint)).metadata.projectId,
    'kalagun',
  )
  const restored = importProject(clone(blueprint))
  assert.deepEqual(restored.world, project.world)
  assert.equal(restored.objects.length, project.objects.length)
  assert.deepEqual(
    new Set(restored.objects.map((o) => o.id)),
    new Set(project.objects.map((o) => o.id)),
  )
  assert.equal(blueprint.districts.length, 8)
  assert.equal('settings' in blueprint, false)
  assert.equal(blueprint.gameplay.spawnPoints.length, 1)
})
test('pixel coordinates convert through camera zoom and offset independently of object scale', () => {
  assert.deepEqual(
    projectPoint(400, 275, { left: 100, top: 75 }, { x: -30, z: 100, zoom: 2 }),
    [120, 200],
  )
  assert.deepEqual(
    projectPoint(250, 175, { left: 100, top: 75 }, { x: -30, z: 100, zoom: 1 }),
    [120, 200],
  )
})
test('trace images stay in editable projects and retain their opacity limit', () => {
  const project = newProject()
  const dataUrl = 'data:image/png;base64,AA=='
  project.traceImage = { name: 'guide.png', dataUrl, opacity: 30, visible: false }
  const restored = importProject(serializeProject(project))
  assert.deepEqual(restored.traceImage, project.traceImage)
  assert.equal('traceImage' in exportBlueprint(project), false)
  project.traceImage.opacity = 100
  assert.equal(importProject(serializeProject(project)).traceImage?.opacity, 75)
  project.traceImage.dataUrl = 'https://example.com/guide.png'
  assert.equal(importProject(serializeProject(project)).traceImage, undefined)
})
test('world transform and its inverse preserve irregular local footprints', () => {
  const o = makeObject(template('Communal apartment'), 100, 200)
  o.transform.rotationY = 90
  o.transform.scale = [2, 1, 3]
  const at = toWorld(o, [2, 3])
  close(at[0], 91)
  close(at[1], 204)
  const local = toLocal(o, at)
  close(local[0], 2)
  close(local[1], 3)
  const previous = o.geometry.points![0][0]
  resizeObject(o, o.dimensions.width * 2, o.dimensions.length)
  close(o.geometry.points![0][0], previous * 2)
})
test('road connectivity distinguishes possible crossings, shared nodes and overpasses', () => {
  const a = road('a', [
      [20, 50],
      [80, 50],
    ]),
    b = road('b', [
      [50, 20],
      [50, 80],
    ])
  const unconnected = roadGraph([a, b])
  assert.equal(unconnected.crossings.length, 1)
  assert.equal(unconnected.edges.length, 2)
  a.properties.junctions = [[50, 50]]
  b.properties.junctions = [[50, 50]]
  const connected = roadGraph([a, b])
  assert.equal(connected.crossings.length, 0)
  assert.equal(connected.edges.length, 4)
  const node = connected.nodes.find(
    (n) => n.position[0] === 50 && n.position[1] === 50,
  )!
  assert.equal(
    connected.edges.filter((e) => e.from === node.id || e.to === node.id)
      .length,
    4,
  )
  b.transform.position[1] = 4
  assert.equal(roadGraph([a, b]).edges.length, 2)
})
test('road endpoints snap to the same durable graph node and one-way rules survive import', () => {
  const p = newProject()
  const a = road('a', [
      [25, 25],
      [100, 25],
    ]),
    b = road('b', [
      [100, 25],
      [150, 70],
    ])
  a.properties.traffic = 'one-way'
  p.objects.push(a, b)
  const blueprint = exportBlueprint(p)
  const edges = blueprint.roadNetwork.edges
  assert.equal(edges[0].to, edges[1].from)
  const result = importBlueprint(blueprint)
  assert.equal(
    result.adjacency.get(edges[0].to)?.some((e) => e.to === edges[0].from),
    false,
  )
})
test('validation detects overlap, self-intersections, duplicate IDs and invalid references', () => {
  const p = newProject()
  const building = makeObject(template('Bungalow'), 50, 50)
  const invalid = clone(building)
  invalid.geometry = pointGeometry('polygon', [
    [-5, -5],
    [5, 5],
    [5, -5],
    [-5, 5],
  ])
  invalid.districtId = 'missing'
  invalid.asset.templateId = 'missing'
  invalid.dimensions.height = -1
  invalid.transform.position[0] = -10
  p.objects.push(
    building,
    invalid,
    road('street', [
      [20, 50],
      [80, 50],
    ]),
    makeObject(template('Palm tree'), 50, 50),
  )
  const messages = validate(p).map((w) => w.message)
  for (const expected of [
    'Duplicate object ID',
    'Self-intersecting polygon',
    'Unknown district',
    'Unknown asset template',
    'Invalid dimensions',
    'Outside world boundaries',
    'Building overlaps a road',
    'Vegetation overlaps a building',
  ])
    assert.ok(messages.includes(expected), expected)
  assert.throws(
    () => importProject({ ...serializeProject(p), version: '2.0.0' }),
    /Unsupported/,
  )
  assert.throws(
    () => parseBlueprint(exportBlueprint(p)),
    /Invalid KoK blueprint/,
  )
  const marker = makeObject(template('Interaction point'), 50, 50)
  marker.properties.targetId = 'missing'
  p.objects.push(marker)
  assert.ok(validate(p).some((w) => w.message === 'Missing gameplay target'))
})
test('Three.js places placeholders and replaces GLBs at the same anchor', async () => {
  const p = newProject()
  const o = makeObject(template('Bungalow'), 101, 55)
  o.transform.rotationY = 35
  o.asset.modelUri = 'test.glb'
  o.asset.placementOffset = [1, 2, 3]
  p.objects.push(o, makeObject(template('Mango tree'), 40, 30))
  const model = new Group()
  const result = importBlueprint(exportBlueprint(p), {
    loadModel: async () => model,
  })
  const anchor = result.objectById.get(o.id)
  assert.ok(anchor instanceof Group)
  assert.equal(anchor.children[0].type, 'Mesh')
  assert.deepEqual(anchor.position.toArray(), [101, 0, 55])
  close(anchor.rotation.y, (-35 * Math.PI) / 180)
  assert.deepEqual(await result.modelsReady, [])
  assert.equal(anchor.children[0].type, 'Group')
  assert.deepEqual(anchor.children[0].position.toArray(), [1, 2, 3])
  assert.deepEqual(anchor.position.toArray(), [101, 0, 55])
  assert.ok('batch' in result.objectById.get(p.objects[1].id)!)
})
