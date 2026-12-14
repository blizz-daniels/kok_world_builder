import { template } from './assets.ts'
import {
  type MapObject,
  type Point,
  makeObject,
  newProject,
  random,
  sub,
  setVertices,
  inPolygon,
  polygon,
  toWorld,
  distance,
  outline,
  overlaps,
} from './model.ts'

export const DEMO_ID = 'kalagun'
export function demo() {
  const p = newProject('New Haven (Kalagun)')
  p.id = DEMO_ID
  p.region = 'Kala State'
  p.description =
    'Provisional layout of the satellite settlement outside Kalos City. Districts and landmarks are supplied by the development brief and their positions are illustrative.'
  p.world.width = 1000
  p.world.length = 660
  p.layers.splice(
    3,
    0,
    ...p.layers.splice(
      p.layers.findIndex((l) => l.id === 'water'),
      1,
    ),
  )
  const rng = random(1073)
  let serial = 0
  const put = (
    asset: string,
    x: number,
    z: number,
    settings: {
      name?: string
      size?: [number, number, number]
      color?: string
      rotation?: number
      points?: Point[]
      landmark?: boolean
    } = {},
  ) => {
    const t = template(asset)
    const o = makeObject({ ...t, size: settings.size ?? t.size }, x, z)
    o.id = 'kalagun-' + o.category + '-' + String(++serial).padStart(4, '0')
    o.name = settings.name ?? t.name
    o.transform.rotationY = settings.rotation ?? 0
    if (settings.points)
      setVertices(
        o,
        settings.points.map((point) => sub(point, [x, z])),
      )
    if (settings.color) o.properties.color = settings.color
    if (settings.landmark) o.metadata = { landmark: true, provisional: true }
    p.objects.push(o)
    return o
  }
  const area = (
    asset: string,
    name: string,
    points: Point[],
    color: string,
  ) => {
    const center: Point = [
      points.reduce((sum, q) => sum + q[0], 0) / points.length,
      points.reduce((sum, q) => sum + q[1], 0) / points.length,
    ]
    return put(asset, ...center, { name, points, color })
  }
  area(
    'Terrain region',
    'Northwest woodland',
    [
      [0, 0],
      [405, 0],
      [392, 87],
      [259, 116],
      [201, 199],
      [90, 200],
      [0, 255],
    ],
    '#344139',
  )
  area(
    'Terrain region',
    'Southern grassland',
    [
      [0, 575],
      [174, 591],
      [254, 563],
      [420, 598],
      [552, 579],
      [699, 638],
      [726, 660],
      [0, 660],
    ],
    '#394238',
  )
  area(
    'Terrain region',
    'East riverbank',
    [
      [784, 0],
      [1000, 0],
      [1000, 660],
      [849, 660],
      [891, 580],
      [868, 455],
      [834, 361],
      [861, 228],
      [785, 122],
    ],
    '#35433c',
  )
  area(
    'Terrain region',
    'North pasture',
    [
      [422, 0],
      [750, 0],
      [761, 70],
      [670, 115],
      [518, 97],
      [417, 65],
    ],
    '#484b37',
  )
  const districts = [
    [
      'Old Town',
      [
        [103, 175],
        [196, 132],
        [328, 151],
        [368, 230],
        [335, 307],
        [190, 329],
        [108, 281],
      ],
      '#8b8054',
    ],
    [
      'Communal District',
      [
        [194, 339],
        [336, 317],
        [403, 383],
        [373, 490],
        [277, 530],
        [166, 465],
      ],
      '#a29368',
    ],
    [
      'Commercial District',
      [
        [369, 204],
        [481, 185],
        [571, 231],
        [568, 344],
        [469, 380],
        [369, 331],
      ],
      '#ab8654',
    ],
    [
      'Modern Estate',
      [
        [581, 179],
        [696, 159],
        [770, 206],
        [783, 296],
        [700, 353],
        [585, 326],
      ],
      '#788b68',
    ],
    [
      'Education and Civic Zone',
      [
        [403, 385],
        [489, 370],
        [568, 390],
        [608, 470],
        [528, 525],
        [402, 488],
      ],
      '#77939a',
    ],
    [
      'Industrial Zone',
      [
        [610, 365],
        [723, 351],
        [796, 401],
        [809, 490],
        [721, 527],
        [617, 479],
      ],
      '#9c7966',
    ],
    [
      'Recreation and Green Zone',
      [
        [94, 343],
        [180, 352],
        [148, 462],
        [251, 543],
        [225, 578],
        [94, 550],
        [53, 449],
      ],
      '#769e72',
    ],
    [
      'Abandoned Government Project Zone',
      [
        [378, 516],
        [527, 539],
        [638, 493],
        [727, 549],
        [707, 633],
        [485, 622],
        [360, 578],
      ],
      '#907869',
    ],
  ] as const
  const districtObjects = districts.map(([name, pts, color]) => {
    const o = area(
      'District boundary',
      name,
      pts.map((q) => [...q] as Point),
      color,
    )
    o.properties.classification = name
    o.metadata.provisional = true
    if (name.startsWith('Abandoned')) o.properties.label = 'GOVERNMENT PROJECT'
    if (name.startsWith('Education')) o.properties.label = 'EDUCATION & CIVIC'
    if (name.startsWith('Recreation')) o.properties.label = 'RECREATION & GREEN'
    return o
  })
  const riverLeft: Point[] = [
    [750, 0],
    [755, 46],
    [772, 88],
    [811, 126],
    [829, 168],
    [823, 216],
    [808, 260],
    [809, 310],
    [825, 367],
    [849, 422],
    [865, 476],
    [870, 530],
    [855, 585],
    [833, 626],
    [824, 660],
  ]
  const riverRight = riverLeft.map(
    ([x, z], i) => [x + 35 + Math.sin(i * 0.81) * 9, z] as Point,
  )
  area(
    'Water body',
    'Omi River',
    [...riverLeft, ...riverRight.reverse()],
    '#3a646a',
  )
  area(
    'Water body',
    'Stormwater pond',
    [
      [724, 558],
      [746, 544],
      [771, 551],
      [782, 574],
      [769, 594],
      [738, 601],
      [721, 583],
    ],
    '#45686b',
  )
  const roads: Point[][] = [
    [
      [0, 314],
      [126, 321],
      [194, 330],
      [337, 309],
      [369, 320],
      [475, 347],
      [568, 341],
      [702, 339],
      [798, 311],
      [866, 305],
      [1000, 271],
    ],
    [
      [324, 0],
      [312, 85],
      [331, 151],
      [354, 199],
      [358, 246],
      [337, 309],
      [377, 377],
      [391, 439],
      [375, 501],
      [356, 573],
      [330, 660],
    ],
    [
      [152, 0],
      [152, 95],
      [116, 167],
      [102, 236],
      [126, 321],
      [98, 398],
      [115, 491],
      [149, 539],
      [114, 660],
    ],
    [
      [579, 0],
      [571, 92],
      [561, 176],
      [573, 246],
      [568, 341],
      [591, 396],
      [612, 461],
      [601, 509],
      [591, 553],
      [609, 660],
    ],
    [
      [0, 511],
      [115, 491],
      [188, 490],
      [276, 530],
      [375, 501],
      [456, 516],
      [526, 533],
      [601, 509],
      [719, 529],
      [817, 519],
    ],
    [
      [116, 167],
      [203, 147],
      [267, 131],
      [331, 151],
      [447, 157],
      [561, 176],
      [640, 157],
      [699, 149],
      [811, 126],
      [863, 121],
      [1000, 126],
    ],
    [
      [102, 236],
      [188, 211],
      [262, 212],
      [358, 246],
      [452, 249],
      [573, 246],
      [681, 245],
      [765, 229],
      [823, 216],
    ],
    [
      [98, 398],
      [210, 399],
      [292, 390],
      [377, 377],
      [485, 403],
      [591, 396],
      [706, 391],
      [825, 367],
    ],
    [
      [188, 490],
      [204, 455],
      [210, 399],
      [194, 330],
      [188, 274],
      [188, 211],
      [203, 147],
    ],
    [
      [276, 530],
      [279, 461],
      [292, 390],
      [337, 309],
      [293, 270],
      [262, 212],
      [267, 131],
    ],
    [
      [456, 516],
      [459, 455],
      [485, 403],
      [475, 347],
      [452, 293],
      [452, 249],
      [447, 157],
    ],
    [
      [719, 529],
      [716, 475],
      [706, 391],
      [702, 339],
      [689, 292],
      [681, 245],
      [667, 207],
      [640, 157],
    ],
    [
      [391, 439],
      [459, 455],
      [528, 455],
      [612, 461],
      [716, 475],
      [865, 476],
    ],
    [
      [149, 539],
      [188, 555],
      [276, 565],
      [356, 573],
      [479, 574],
      [591, 553],
    ],
  ]
  const roadObjects: MapObject[] = []
  roads.forEach((pts, i) => {
    const o = put(
      i === 0 ? 'Highway' : i > 7 ? 'Residential street' : 'Asphalt road',
      ...pts[0],
      {
        name:
          i === 0
            ? 'Kalagun Main Road'
            : i === 1
              ? 'Unity Avenue'
              : i === 3
                ? 'Civic Way'
                : i === 4
                  ? 'South Circular'
                  : 'Local Road ' + (i + 1),
        points: pts,
        size: [i === 0 ? 13 : i < 6 ? 9 : 5, 100, 0],
      },
    )
    roadObjects.push(o)
    o.properties.connected = true
    o.properties.worldExit = pts.some(
      ([x, z]) =>
        x === 0 || z === 0 || x === p.world.width || z === p.world.length,
    )
    if (i === 0 || i === 5) o.properties.bridge = true
  })
  const inRoad = (q: Point, margin: number) =>
    roads.some((road, i) =>
      road.slice(1).some((b, j) => {
        const a = road[j],
          dx = b[0] - a[0],
          dz = b[1] - a[1],
          t = Math.min(
            1,
            Math.max(
              0,
              ((q[0] - a[0]) * dx + (q[1] - a[1]) * dz) / (dx * dx + dz * dz),
            ),
          )
        return (
          distance(q, [a[0] + t * dx, a[1] + t * dz]) <
          (i === 0 ? 8 : i < 6 ? 6 : 4) + margin
        )
      }),
    )
  const landmarks: [string, string, number, number, number, number][] = [
    [
      'Communal apartment',
      "Charles and Reggie's Communal Apartment",
      242,
      370,
      31,
      26,
    ],
    ['Provision store', 'Mommy Twins’ Provision Store', 225, 414, 18, 14],
    [
      'Generator repair workshop',
      'Sodiq’s Generator Repair Workshop',
      258,
      437,
      22,
      14,
    ],
    ['Restaurant', 'Mr. Jollof’s Restaurant', 399, 272, 24, 19],
    ['Large factory', 'Mr. Jollof’s Experimental Facility', 751, 452, 42, 25],
    ['Warehouse', 'Rival Food Company', 755, 428, 42, 22],
    ['Pharmacy', 'Neighbourhood Pharmacy', 486, 273, 16, 12],
    ['Electronics shop', 'Electronics Shop', 526, 276, 20, 13],
    ['Luxury residence', 'Community Chairman’s Residence', 637, 291, 27, 20],
    ['Government office', 'Community Administrative Office', 517, 425, 31, 17],
    ['Motor park', 'Communal Motor Park', 318, 356, 28, 20],
    [
      'Abandoned building',
      'Abandoned Government Housing Development',
      494,
      605,
      35,
      21,
    ],
    ['Open market', 'Local Market', 505, 311, 37, 20],
    ['Hospital', 'Kalagun General Hospital', 507, 483, 48, 25],
    ['Primary school', 'New Haven Primary School', 424, 478, 39, 17],
    ['Church', 'St. Luke’s Church', 231, 240, 23, 14],
    ['Mosque', 'Old Town Mosque', 222, 180, 26, 18],
    ['Football pitch', 'Kalagun Football Pitch', 66, 471, 60, 35],
    ['Construction site', 'South Housing Construction Site', 650, 571, 50, 35],
  ]
  const structures: { point: Point; radius: number }[] = []
  const placeBuilding = (
    asset: string,
    name: string,
    x: number,
    z: number,
    w: number,
    l: number,
    angle: number,
    color: string,
    landmark = false,
  ) => {
    const o = put(asset, x, z, {
      name,
      size: [w, l, template(asset).size[2]],
      rotation: angle,
      color,
      landmark,
    })
    structures.push({ point: [x, z], radius: Math.hypot(w, l) * 0.47 })
    return o
  }
  landmarks.forEach(([asset, name, x, z, w, l], i) =>
    placeBuilding(
      asset,
      name,
      x,
      z,
      w,
      l,
      i % 3 === 0 ? -8 : i % 3 === 1 ? 5 : 0,
      ['#c7a179', '#c5a779', '#ae9371', '#a5957e'][i % 4],
      true,
    ),
  )
  const selected = p.objects.find((o) => o.name === landmarks[0][1])!
  selected.properties.floors = 2
  selected.properties.constructionStatus = 'partially-completed'
  selected.properties.interiorAvailable = true
  selected.dimensions.height = 7
  selected.geometry.points = [
    [-15.5, -13],
    [15.5, -13],
    [15.5, 4],
    [8, 4],
    [8, 13],
    [-15.5, 13],
  ]
  const roadSurfaces = roadObjects.map(outline)
  const palette = [
    '#997b60',
    '#af906e',
    '#b49977',
    '#906f59',
    '#a48669',
    '#b6a084',
    '#aa8268',
    '#8a8172',
  ]
  for (let z = 115; z < 621; z += 16)
    for (let x = 72; x < 795; x += 18) {
      const q: Point = [x + (rng() - 0.5) * 10, z + (rng() - 0.5) * 9]
      const d = districtObjects.findIndex((o) =>
        inPolygon(
          q,
          polygon(o).map((v) => toWorld(o, v)),
        ),
      )
      if (
        d < 0 ||
        d === 6 ||
        rng() < (d === 3 ? 0.43 : d === 5 ? 0.63 : d === 7 ? 0.8 : 0.27) ||
        inRoad(q, 8) ||
        structures.some((s) => distance(q, s.point) < s.radius + 7)
      )
        continue
      const choices = [
        'Traditional family house',
        'Bungalow',
        'Provision store',
        'Duplex',
        'Primary school',
        'Warehouse',
        'Pavilion',
        'Unfinished building',
      ]
      const w = d === 5 ? 19 + rng() * 12 : 8 + rng() * 9,
        l = d === 5 ? 14 + rng() * 8 : 7 + rng() * 8
      const angle = [-15, -7, 0, 6, 13][Math.floor(rng() * 5)]
      const color = palette[Math.floor(rng() * palette.length)]
      const candidate = makeObject(
        { ...template(choices[d]), size: [w, l, 3] },
        ...q,
      )
      candidate.transform.rotationY = angle
      const footprint = outline(candidate)
      if (!roadSurfaces.some((surface) => overlaps(footprint, surface)))
        placeBuilding(choices[d], choices[d], ...q, w, l, angle, color)
    }
  const groves: Point[] = []
  for (let i = 0; i < 3000 && groves.length < 650; i++) {
    const q: Point = [10 + rng() * 980, 10 + rng() * 640]
    const river =
      riverLeft[
        Math.min(
          riverLeft.length - 1,
          Math.round((q[1] / 660) * (riverLeft.length - 1)),
        )
      ][0]
    const outside = q[0] < 150 || q[0] > river - 28 || q[1] < 125 || q[1] > 548
    if (
      (q[0] > river - 7 && q[0] < river + 49) ||
      (!outside && rng() < 0.73) ||
      inRoad(q, 3) ||
      structures.some((s) => distance(q, s.point) < s.radius + 5) ||
      groves.some((v) => distance(v, q) < 6)
    )
      continue
    groves.push(q)
    const size = 3.5 + rng() * 7
    put(
      i % 9 === 0 ? 'Palm tree' : i % 5 === 0 ? 'Small bush' : 'Mango tree',
      ...q,
      {
        size: [size, size, i % 5 === 0 ? 2 : 8],
        rotation: rng() * 360,
        color: ['#5d765a', '#6e825f', '#536d54', '#7c8a66', '#485e4a'][i % 5],
      },
    )
  }
  for (const o of p.objects.filter(
    (o) => !['road', 'district', 'terrain', 'water'].includes(o.category),
  )) {
    o.districtId =
      districtObjects.find((d) =>
        inPolygon(
          [o.transform.position[0], o.transform.position[2]],
          polygon(d).map((v) => toWorld(d, v)),
        ),
      )?.id ?? null
  }
  put('Player spawn point', 251, 389, { name: 'Chapter One arrival' })
  return { project: p, selected: selected.id }
}
