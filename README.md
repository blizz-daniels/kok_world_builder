# KoK World Blueprint Editor

A browser-based SVG world editor for Kings of Kala. Place and classify buildings, roads, vegetation, districts, infrastructure, and gameplay markers on the X/Z plane. Save editable projects in IndexedDB and export KoK world blueprints for a Three.js engine.

## Run locally

Use Node.js 22.12 or later.

```sh
npm ci
npm run dev
npm test
npm run build
npm run preview
```

The editor runs without a backend. The production build caches its application assets through a service worker after the first successful visit over HTTPS or localhost. Each browser profile and origin has its own local projects. Download an editable project JSON to move a project between browsers, machines, or deployments.

## Edit a map

- Search the asset library, then drag a symbol onto the canvas or choose it and click to place it. The **Layers** tab controls visibility, locking, names, and draw order.
- Choose **Trace image** in the toolbar to place a PNG, JPEG, or WebP guide behind the map. It fits within the world bounds at 30% opacity by default. Use the same control to adjust opacity, hide, replace, or remove it. The guide is saved with the editable project and omitted from blueprint and SVG map exports.
- Drag an object to move it. Corner handles resize it and the top handle rotates it. Hold **Shift** to extend the selection or constrain a transform. Drag a box on empty space to select multiple objects. Hold **Space** while dragging to pan, or scroll to zoom. Hold **Alt** to bypass snapping temporarily.
- With **Edit vertices**, drag a vertex, double-click an edge to insert one, or select a vertex and press **Delete**. Press **Enter** to finish a drawn polygon, path, district, or road.
- Use **Validate → Connect crossings** to create shared road nodes. With a road selected, the action applies to its crossings. Roads preserve authored control points, and curved roads are sampled for SVG and navigation. Set width, lane count, traffic direction, condition, and roadside features in the inspector. Use elevation to separate grade-separated roads.
- Set a brush seed and paint vegetation. Each result is an editable object. The brush checks buildings, roads, and vegetation spacing before adding a candidate. Region vegetation and infrastructure along a path are generated with separate inspector actions.
- Create a custom asset with an SVG symbol, or save a multiple-object selection as a prefab from the context menu. Prefab placement assigns fresh object IDs.
- Use **File** for project management, SVG geometry import, and editable JSON. Use **Export** for the game blueprint and printable SVG. Imported SVG geometry is calibrated in metres per source unit and editable paths are sampled into vector points. Custom symbols retain supported vector shapes and discard scripts, styling URLs, embedded images, and other external content.

The New Haven demo is a provisional interpretation of the written brief. The concept map, earlier JSON/SVG, and an existing engine specification were unavailable. Landmark placements are flagged in object metadata so they can be reviewed against reference material later.

## Format and engine integration

[KoK Blueprint Format 1.0.0](blueprint.schema.json) uses metres, with positive X to the right and positive Z downward on the map. Elevation uses Y. Positions and the world origin use world coordinates, and footprint and centreline points use local X/Z coordinates. Rotation is stored clockwise on the SVG plane in degrees. The reference importer converts it to the corresponding Three.js Y-axis angle in radians.

The engine export includes world metadata, layers, districts, asset definitions, objects, a split road graph, navigation references, and gameplay marker IDs. Saving an editable project retains editor settings and prefab definitions. Gameplay markers remain in the blueprint and can be excluded from the SVG map. The editor blocks blueprint export on structural errors and lets you inspect and override intentional overlap warnings.

The reference importer lives in [engine/importer.ts](engine/importer.ts). It checks the JSON Schema and graph references, generates a terrain plane, extrudes building footprints, builds road surfaces, creates instanced vegetation and infrastructure, and returns marker and navigation registries. Supply a GLB URI or a model ID resolver to replace a placeholder at its existing anchor.

```ts
import { importBlueprint } from './engine/importer.ts'

const blueprint = await fetch('/maps/new-haven.blueprint.json').then(r => r.json())
const world = importBlueprint(blueprint, {
  resolveModel: id => modelManifest[id]
})
scene.add(world.scene)

const failures = await world.modelsReady
const building = world.objectById.get('kalagun-building-0029')
const exits = world.adjacency.get(world.roadNetwork.nodes[0]?.id)
```

The importer needs `three` and `ajv` in the consuming engine. To copy it into another project, copy its local model, schema, and blueprint dependencies with it or adapt its imports to the engine's data layer. Configure the asset host to allow cross-origin GLB requests if it differs from the engine host. Editor preferences and transient selection state stay out of the engine export.

## Project structure

- `src/model.ts` contains typed world objects, coordinate conversions, and the spatial index.
- `src/main.ts` and `src/render.ts` implement the editing interface and SVG rendering.
- `src/assets.ts` and `src/demo.ts` define the built-in assets and editable New Haven demo.
- `src/storage.ts` stores projects in IndexedDB.
- `src/blueprint.ts` and `blueprint.schema.json` define export, validation, and road connectivity.
- `engine/importer.ts` is the separate Three.js reference importer.
- `tests/blueprint.test.ts` covers serialization, coordinates, object transforms, road connectivity, validation, and reference engine import.

## Vercel

Import the GitHub repository as a Vercel project. The checked-in configuration selects Vite, builds with `npm run build`, and serves `dist`. The editor needs no environment variables, database, or server functions.

## Performance check

A production build was exercised in headless Chromium at 1440 × 900 on a five-vCPU AMD EPYC Cloud machine. The fixture contained 5,000 editable objects and was weighted toward vegetation. Import took about 219 ms from file selection to the updated object count. Across 90 animated pan frames at fit zoom, frame intervals measured 16.7 ms median and 33.3 ms at the 95th percentile. Dense foliage is batched at distant zoom and remains individually selectable and exportable. Performance on a physical 4 GB machine remains unmeasured.

### Precision placement

Free placement is the default. The grid can remain visible as a guide. Click Free to enable snapping, or hold Alt to bypass it. Arrow keys move an editable selection by one screen pixel at the current zoom. Shift moves ten. Older projects with the default 25 m snap switch to free once. Existing coordinates remain unchanged.

In Building Creator, download both Scene GLB and Scene JSON. Choose **File → Place building scene** and select the JSON, then click the map to place it. Scenes appear as reusable footprints in the Scenes group. The footprint covers all geometry, including outdoor props. Placement centres the bounds at your click and preserves the model's pivot offset. Keep the matching GLB beside the world blueprint for the engine loader. The map stores a relative reference.
