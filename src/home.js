import { types } from './data.js'

export function endpoint(input) {
  const u = new URL(input.trim())
  if (
    !['https:', 'http:'].includes(u.protocol) ||
    u.username ||
    u.password ||
    u.search ||
    u.hash ||
    u.pathname !== '/'
  )
    throw Error('Indica la URL base de Home Assistant sin rutas ni credenciales.')
  if (u.protocol === 'http:') {
    if (globalThis.location?.protocol === 'https:')
      throw Error(
        'Este navegador necesita una dirección HTTPS. Para una red HTTP local abre Nido desde tu servidor doméstico.',
      )
    if (
      !/^(localhost|127\.0\.0\.1|\[::1\]|.+\.local|10\..+|192\.168\..+|172\.(1[6-9]|2[0-9]|3[01])\..+)$/.test(
        u.hostname,
      ) ||
      (/^[0-9]/.test(u.hostname) && !/^[0-9.]+$/.test(u.hostname))
    )
      throw Error('Usa HTTPS o una dirección IP privada de tu red.')
  }
  return (u.protocol === 'https:' ? 'wss://' : 'ws://') + u.host + '/api/websocket'
}

export function linkHome(url, key, update, lost, signal) {
  return new Promise((resolve, reject) => {
    const socket = new WebSocket(endpoint(url))
    let id = 0,
      ready = false,
      ended = false,
      reason = 'No se ha podido conectar. Comprueba la dirección, la red y el certificado.'
    const pending = new Map(),
      states = new Map(),
      rooms = {}
    function close() {
      if (ended) return
      ended = true
      clearTimeout(timer)
      for (const p of pending.values()) {
        clearTimeout(p.timer)
        p.reject(Error('Se perdió la conexión'))
      }
      pending.clear()
      socket.close()
      if (!ready) reject(Error(reason))
      else lost()
    }
    const timer = setTimeout(close, 18000)
    signal?.addEventListener('abort', close, { once: true })
    function send(type, body = {}) {
      if (socket.readyState !== 1) return Promise.reject(Error('Sin conexión'))
      return new Promise((resolve, reject) => {
        const n = ++id
        pending.set(n, {
          resolve,
          reject,
          timer: setTimeout(() => {
            pending.delete(n)
            reject(Error('Home Assistant no respondió a tiempo'))
          }, 10000),
        })
        socket.send(JSON.stringify({ id: n, type, ...body }))
      })
    }
    socket.onerror = socket.onclose = close
    socket.onmessage = async (e) => {
      if (ended) return
      const msg = JSON.parse(e.data)
      if (msg.type === 'auth_required' && key) {
        socket.send(JSON.stringify({ type: 'auth', access_token: key }))
        key = ''
      }
      if (msg.type === 'auth_invalid') {
        reason = 'Home Assistant ha rechazado el token.'
        close()
      }
      if (msg.type === 'result') {
        const request = pending.get(msg.id)
        if (!request) return
        clearTimeout(request.timer)
        pending.delete(msg.id)
        if (msg.success) request.resolve(msg.result)
        else request.reject(Error(msg.error?.message || 'Acción no disponible'))
      }
      if (msg.type === 'event' && msg.event?.event_type === 'state_changed') {
        const { entity_id, new_state } = msg.event.data
        states.set(entity_id, new_state)
        if (ready) update([...states.values()].filter(Boolean), rooms)
      }
      if (msg.type === 'auth_ok') {
        try {
          const [, list, areas, devices, entities] = await Promise.all([
            send('subscribe_events', { event_type: 'state_changed' }),
            send('get_states'),
            ...['area', 'device', 'entity'].map((k) =>
              send('config/' + k + '_registry/list').catch(() => []),
            ),
          ])
          const names = Object.fromEntries(areas.map((a) => [a.area_id, a.name]))
          const byId = Object.fromEntries(devices.map((d) => [d.id, d]))
          for (const t of entities) {
            const dev = byId[t.device_id]
            rooms[t.entity_id] = {
              room: names[t.area_id || dev?.area_id],
              platform: t.platform,
              brand: dev?.manufacturer,
              model: dev?.model,
              modelId: dev?.model_id,
            }
          }
          for (const t of list) if (!states.has(t.entity_id)) states.set(t.entity_id, t)
          if (ended) return
          ready = true
          clearTimeout(timer)
          update([...states.values()].filter(Boolean), rooms)
          resolve({
            close,
            call: (entity_id, [domain, service, service_data = {}]) =>
              send('call_service', { domain, service, service_data, target: { entity_id } }),
          })
        } catch {
          close()
        }
      }
    }
  })
}

export function normalize(list, rooms = {}) {
  const devices = [],
    scenes = [],
    sensors = {}
  for (const entry of list) {
    const { entity_id: id, state, attributes: a = {} } = entry
    const type = id.split('.')[0],
      name = a.friendly_name || id
    const offline = ['unavailable', 'unknown'].includes(state)
    if (type === 'weather' && !offline) sensors.weather ??= a
    if (type === 'sensor' && a.device_class === 'humidity' && !offline) sensors.humidity ??= state
    if (type === 'scene' && state !== 'unavailable')
      scenes.push({ id, name, icon: scenes.length % 5, remote: true })
    if (!Object.hasOwn(types, type)) continue
    const on =
      ![
        'off',
        'unavailable',
        'unknown',
        'standby',
        'closed',
        'idle',
        'paused',
        'docked',
        'returning',
      ].includes(state) ||
      (type === 'media_player' && !['off', 'standby', 'unavailable', 'unknown'].includes(state))
    const f = a.supported_features || 0,
      has = (flag) => !!(f & flag)
    const pic = {
      climate: /chimenea|fireplace/i.test(name + ' ' + id) ? 4 : 0,
      light: 1,
      media_player: 2,
      vacuum: 3,
      fan: 6,
      switch: /chimenea|fireplace/i.test(name) ? 4 : /lavavajillas|dishwasher/i.test(name) ? 5 : 8,
    }[type]
    const d = {
      id,
      name,
      state,
      type,
      on,
      pic,
      offline: offline && !(type === 'button' && state === 'unknown'),
      room: rooms[id]?.room || 'Sin asignar',
      brand: rooms[id]?.brand || 'Home Assistant',
      model: [...new Set([rooms[id]?.model, rooms[id]?.modelId].filter(Boolean))].join(' · '),
      unit: a.unit_of_measurement,
      features: f,
      toggle: ['light', 'switch', 'fan', 'humidifier', 'remote'].includes(type),
    }
    if (type === 'climate') {
      Object.assign(d, {
        temp: a.temperature,
        min: a.min_temp ?? 7,
        max: a.max_temp ?? 35,
        step: a.target_temp_step || 0.5,
        current: a.current_temperature,
        modes: a.hvac_modes || [],
        mode: state,
      })
      d.toggle = d.modes.includes('off') && d.modes.length > 1
    }
    if (type === 'light') {
      if (a.supported_color_modes?.some((m) => !['onoff', 'unknown'].includes(m)) || a.brightness != null)
        d.brightness = Math.round(((a.brightness ?? 255) * 100) / 255)
      if (a.supported_color_modes?.some((m) => ['hs', 'xy', 'rgb', 'rgbw', 'rgbww'].includes(m)))
        d.color = a.rgb_color
          ? '#' + a.rgb_color.map((v) => v.toString(16).padStart(2, '0')).join('')
          : '#ffffff'
    }
    if (type === 'media_player')
      Object.assign(d, {
        toggle: has(on ? 256 : 128),
        samsungTV: rooms[id]?.platform === 'samsungtv',
        muted: has(8) ? a.is_volume_muted : undefined,
        channel: a.media_channel,
        volume: has(4) ? Math.round((a.volume_level || 0) * 100) : null,
        source: a.source,
        sources: has(2048) ? a.source_list : [],
        playback: state,
      })
    if (type === 'remote') d.device = a.current_activity
    if (type === 'vacuum') d.battery = a.battery_level
    if (type === 'fan' && has(1)) {
      d.speed = a.percentage ?? 0
      d.step = a.percentage_step || 1
    }
    if (type === 'select') d.options = a.options
    if (type === 'number') Object.assign(d, { min: a.min, max: a.max, step: a.step })
    devices.push(d)
  }
  devices.sort((a, b) => Number(a.type.includes('sensor')) - Number(b.type.includes('sensor')))
  return { devices, scenes, sensors }
}

// A fireplace may be exposed as climate. Keep it separate from room heating.
export const deferredClimate = (d) => d.type === 'climate' && d.pic !== 4
export function service(d, p) {
  const t = d.type
  if (t === 'remote' && p.command)
    return [t, 'send_command', { command: p.command, ...(p.device ? { device: p.device } : {}) }]
  if (p.temp != null) return [t, 'set_temperature', { temperature: p.temp }]
  if (p.mode) return [t, 'set_hvac_mode', { hvac_mode: p.mode }]
  if (p.color)
    return [
      t,
      'turn_on',
      {
        rgb_color: p.color
          .slice(1)
          .match(/../g)
          .map((s) => parseInt(s, 16)),
      },
    ]
  if (p.brightness != null)
    return p.brightness ? [t, 'turn_on', { brightness_pct: p.brightness }] : [t, 'turn_off']
  if (t === 'media_player' && p.muted != null) return [t, 'volume_mute', { is_volume_muted: p.muted }]
  if (t === 'media_player' && d.samsungTV && p.channelStep)
    return [t, p.channelStep > 0 ? 'media_next_track' : 'media_previous_track']
  if (p.volume != null) return [t, 'volume_set', { volume_level: p.volume / 100 }]
  if (p.speed != null) return [t, 'set_percentage', { percentage: p.speed }]
  if (p.playback) return [t, p.playback === 'playing' ? 'media_play' : 'media_pause']
  if (p.source) return [t, 'select_source', { source: p.source }]
  if (t === 'vacuum')
    return [t, { cleaning: 'start', paused: 'pause', returning: 'return_to_base', idle: 'stop' }[p.state]]
  if (t === 'select') return [t, 'select_option', { option: p.state }]
  if (t === 'number') return [t, 'set_value', { value: p.value }]
  if (t === 'button') return [t, 'press']
  if (t === 'cover') return [t, p.action + '_cover']
  if (t === 'climate')
    return [t, 'set_hvac_mode', { hvac_mode: p.on ? d.modes.find((m) => m !== 'off') : 'off' }]
  if (typeof p.on !== 'boolean') throw Error('Acción no disponible')
  return [t, p.on ? 'turn_on' : 'turn_off']
}
