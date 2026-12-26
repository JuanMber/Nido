export const templates = [
  {
    type: 'light',
    name: 'Lámpara',
    brand: 'Luz ambiental',
    room: 'Salón',
    brightness: 75,
    color: '#ffb460',
    on: true,
  },
  {
    type: 'media_player',
    name: 'Televisión',
    brand: 'Smart TV',
    model: 'TV de ejemplo',
    displaySpec: 'Pantalla 4K',
    samsungTV: true,
    muted: false,
    channel: 1,
    room: 'Salón',
    volume: 35,
    source: 'Reproductor',
    sources: ['TV', 'Reproductor', 'HDMI 1', 'HDMI 2', 'Netflix', 'YouTube'],
    on: true,
    playback: 'playing',
  },
  {
    type: 'vacuum',
    name: 'Robot aspirador',
    brand: 'Robot',
    room: 'Cocina',
    battery: 95,
    state: 'docked',
  },
  { type: 'switch', name: 'Enchufe de pie', brand: 'Hogar', room: 'Salón' },
  { type: 'switch', name: 'Cafetera', brand: 'Enchufe', room: 'Cocina' },
  { type: 'fan', name: 'Ventilador', brand: 'Ventilación', room: 'Dormitorio', speed: 40 },
  {
    type: 'light',
    name: 'Luz de lectura',
    brand: 'Iluminación',
    offline: true,
    room: 'Dormitorio',
    brightness: 60,
    on: false,
    color: '#ddb1ff',
  },
  {
    type: 'media_player',
    name: 'Proyector',
    brand: 'Multimedia',
    room: 'Salón',
    volume: 25,
    playback: 'paused',
  },
  {
    type: 'media_player',
    name: 'Altavoz',
    brand: 'Multimedia',
    room: 'Salón',
    volume: 30,
    on: true,
    playback: 'paused',
  },
]
// Stable IDs preserve saved scenes when examples change.
const ids = [1, 2, 3, 4, 5, 6, 7, 9, 12]
export const demo = templates.map((t, i) => ({
  on: false,
  ...t,
  id: 'demo' + ids[i],
  pic: [1, 2, 3, 8, 8, 6, 7, 2, undefined][i],
  toggle: t.type !== 'vacuum',
}))
const actions = (...ops) => ops.map(([i, patch]) => ({ id: 'demo' + i, patch }))
export const presets = [
  {
    id: 'morning',
    name: 'Buenos días',
    icon: 0,
    actions: actions([1, { on: true, brightness: 85 }], [12, { on: true, volume: 25 }]),
  },
  {
    id: 'leave',
    name: 'Salir de casa',
    icon: 1,
    actions: actions(...[1, 2, 4, 6, 9, 12].map((i) => [i, { on: false }])),
  },
  {
    id: 'movie',
    name: 'Modo cine',
    icon: 2,
    actions: actions(
      [1, { on: true, brightness: 15 }],
      [2, { on: true, source: 'Reproductor', volume: 45, playback: 'playing' }],
    ),
  },
  {
    id: 'clean',
    name: 'Limpieza',
    icon: 3,
    actions: actions([3, { state: 'cleaning', on: true }], [1, { on: true, brightness: 100 }]),
  },
  {
    id: 'sleep',
    name: 'Buenas noches',
    icon: 4,
    actions: actions(...[1, 2, 4, 9, 12].map((i) => [i, { on: false }])),
  },
]
// Earlier versions stored an example set with two climate controls. Keep the
// previous demo intact, importing edits and filtering out retired scene targets.
export function currentDemo(previous) {
  if (!previous) return { items: demo, scenes: presets, activity: [], read: 0 }
  const items = previous.items.flatMap((d) => {
    if (d.type === 'climate') return []
    const example = demo.find((e) => e.id === d.id)
    if (!example) return [d]
    const originalNames = { demo1: 'Lámpara', demo7: 'Luz de techo' }
    return [
      {
        ...d,
        brand: example.brand,
        name: d.name === originalNames[d.id] ? example.name : d.name,
        ...(d.id === 'demo7' ? { offline: true, on: false } : {}),
      },
    ]
  })
  if (!items.some((d) => d.id === 'demo12')) items.push(demo.find((d) => d.id === 'demo12'))
  const available = new Set(items.filter((d) => !d.offline).map((d) => d.id))
  const scenes = previous.scenes
    .map((s) => ({ ...s, actions: s.actions.filter((a) => available.has(a.id)) }))
    .filter((s) => s.actions.length)
  return { ...previous, items, scenes }
}
export const types = {
  climate: 'Climatización',
  light: 'Iluminación',
  media_player: 'Multimedia',
  vacuum: 'Limpieza',
  switch: 'Interruptores',
  fan: 'Ventilación',
  cover: 'Persianas',
  remote: 'Mandos',
  button: 'Botones',
  sensor: 'Sensores',
  binary_sensor: 'Sensores binarios',
  select: 'Selectores',
  humidifier: 'Humidificadores',
  number: 'Reguladores',
  water_heater: 'Agua caliente',
}
export const terms = {
  heat: 'Calefacción',
  cool: 'Refrigeración',
  heat_cool: 'Frío y calor',
  auto: 'Automático',
  dry: 'Deshumidificar',
  fan_only: 'Ventilación',
  off: 'Apagado',
  on: 'Encendido',
  docked: 'En la base',
  cleaning: 'Limpiando',
  paused: 'En pausa',
  returning: 'Volviendo',
  idle: 'En espera',
  error: 'Error',
  playing: 'Reproduciendo',
  standby: 'En espera',
  buffering: 'Cargando',
  open: 'Abierto',
  closed: 'Cerrado',
  closing: 'Cerrando',
  opening: 'Abriendo',
  unknown: 'Desconocido',
  unavailable: 'Sin conexión',
}
export const label = (s) => (Object.hasOwn(terms, s) ? terms[s] : s)
export const fmt = (n) => String(n).replace('.', ',')
export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8)
export const get = (k, f) => {
  try {
    return JSON.parse(localStorage.getItem('nido.' + k)) ?? f
  } catch {
    return f
  }
}
export const put = (k, v) => {
  try {
    localStorage.setItem('nido.' + k, JSON.stringify(v))
  } catch {
    /* Private browsing can disable storage. */
  }
}
export function status(d) {
  if (d.offline) return 'Sin conexión'
  if (d.type === 'vacuum') return label(d.state)
  if (d.type === 'button') return 'Acción'
  if (['sensor', 'binary_sensor', 'cover', 'select', 'number'].includes(d.type))
    return label(d.state) + (d.unit || '')
  if (!d.on) return ['light', 'media_player'].includes(d.type) || d.pic === 4 ? 'Apagada' : 'Apagado'
  if (d.type === 'climate') return label(d.mode)
  if (d.type === 'media_player') return d.source || label(d.playback)
  if (d.type === 'light' || d.pic === 4) return 'Encendida'
  return 'Encendido'
}

// Update only the built-in TV, retaining previous room names, edits and settings.
export function updateTV(sample) {
  const tv = demo.find((d) => d.id === 'demo2')
  return {
    ...sample,
    items: sample.items.map((d) => (d.id === tv.id ? { ...tv, ...d, sources: tv.sources } : d)),
  }
}
