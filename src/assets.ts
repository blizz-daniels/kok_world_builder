import { type GeometryType, type Template, type Vec, slug } from './model.ts'
export const groups = [
  [
    'Residential',
    'building',
    'buildings',
    'Traditional family house|Residential compound|Bungalow|Duplex|Apartment complex|Communal apartment|Multi-storey building|Unfinished building|Abandoned building|Luxury residence|Residential estate|Security gatehouse',
  ],
  [
    'Commercial',
    'building',
    'buildings',
    'Provision store|Supermarket|Restaurant|Bar|Pharmacy|Electronics shop|Shopping complex|Market stall|Open market|Mechanic workshop|Generator repair workshop|Office building|Fuel station|Hotel|Bank',
  ],
  [
    'Institutional',
    'building',
    'buildings',
    'Primary school|Secondary school|University building|Hospital|Clinic|Church|Mosque|Government office|Police station|Community centre',
  ],
  [
    'Industrial',
    'building',
    'buildings',
    'Warehouse|Small factory|Large factory|Workshop|Storage facility|Storage tank|Construction site|Industrial yard|Loading bay',
  ],
  [
    'Vegetation',
    'vegetation',
    'vegetation',
    'Palm tree|Banana tree|Mango tree|Coconut tree|Large tropical tree|Small tropical tree|Ornamental tree|Small bush|Large bush|Hedge|Grass patch|Flower bed|Farmland|Dense vegetation region|Forest region',
  ],
  [
    'Roads & transport',
    'road',
    'roads',
    'Asphalt road|Deteriorated asphalt road|Concrete road|Red-earth road|Untarred road|Residential street|Highway|Pedestrian pathway|Alleyway|Junction|Roundabout|Bridge|Parking lot|Bus stop|Motor park|Pedestrian crossing',
  ],
  [
    'Infrastructure',
    'infrastructure',
    'infrastructure',
    'Electricity pole|Streetlight|Water tank|Generator|Transformer|Drainage channel|Culvert|Billboard|Road sign|Fence|Wall|Gate|Security barrier|Waste disposal point',
  ],
  [
    'Recreation',
    'recreation',
    'recreational-areas',
    'Football pitch|Basketball court|Playground|Public park|Community gathering space|Outdoor seating|Pavilion|Swimming pool|Pond',
  ],
  [
    'Gameplay markers',
    'gameplay',
    'gameplay-markers',
    'Player spawn point|NPC spawn point|Vehicle spawn point|Mission location|Building entrance|Building exit|Interaction point|Shop interaction point|Traffic waypoint|Pedestrian waypoint|Camera position|Trigger region|Restricted area|World transition point|Parkour point',
  ],
  [
    'Districts & terrain',
    'district',
    'districts',
    'District boundary|Land parcel|Water body|Terrain region|Navigation path',
  ],
] as const
export const groupColors: Record<string, string> = {
  Residential: '#d0a075',
  Commercial: '#d3b16e',
  Institutional: '#95a9bf',
  Industrial: '#b18675',
  Vegetation: '#79a68a',
  'Roads & transport': '#a6a39a',
  Infrastructure: '#b0a5bc',
  Recreation: '#8ba66f',
  'Gameplay markers': '#c090db',
  'Districts & terrain': '#8fb49e',
  Custom: '#e6bd76',
  Recent: '#e6bd76',
}
export const assets: Template[] = groups.flatMap(
  ([group, category, layerId, names]) =>
    names.split('|').map((name, index) => {
      let type: GeometryType = 'polygon',
        size: Vec = [
          12 + (index % 4) * 3,
          10 + (index % 5) * 2,
          3 + (index % 4) * 2,
        ],
        kind: string = category,
        layer: string = layerId
      if (category === 'vegetation') {
        type = index < 9 ? 'circle' : 'region'
        size =
          index < 9
            ? [4 + (index % 6), 4 + (index % 6), 3 + (index % 6)]
            : [26, 21, 0]
      }
      if (category === 'road') {
        type =
          index < 9 || [10, 11, 15].includes(index) ? 'polyline' : 'polygon'
        size =
          type === 'polyline'
            ? [
                index === 6 ? 18 : index === 7 ? 3 : index === 10 ? 7 : 9,
                index === 10 ? 85 : 56,
                0,
              ]
            : [26, 23, 0]
        if (index === 7) layer = 'pedestrian-paths'
      }
      if (category === 'infrastructure') {
        type = [0, 1, 2].includes(index)
          ? 'circle'
          : [5, 9, 10].includes(index)
            ? 'polyline'
            : 'rectangle'
        size =
          type === 'polyline'
            ? [1.4, 15, 2]
            : [3 + (index % 3), 3 + (index % 3), 3 + (index % 4)]
      }
      if (category === 'gameplay') {
        type = index === 11 || index === 12 ? 'region' : 'point'
        size = type === 'point' ? [5, 5, 0] : [24, 18, 0]
      }
      if (category === 'recreation') {
        type = index === 8 ? 'ellipse' : 'polygon'
        size =
          index === 0 ? [65, 41, 0] : index === 1 ? [27, 15, 0] : [26, 19, 0]
      }
      if (category === 'district') {
        type = index === 4 ? 'polyline' : 'region'
        kind = ['district', 'parcel', 'water', 'terrain', 'navigation'][index]
        layer = ['districts', 'land-parcels', 'water', 'terrain', 'navigation'][
          index
        ]
        size = [80, 65, 0]
      }
      return {
        id: slug(name),
        name,
        category: kind,
        group,
        layerId: layer,
        type,
        size,
      }
    }),
)
export const template = (name: string) => {
  const found = assets.find((a) => a.id === slug(name))
  if (!found) throw Error('Unknown asset ' + name)
  return found
}
