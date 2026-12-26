import { test } from 'node:test'
import assert from 'node:assert/strict'
import { currentDemo } from '../src/data.js'
import { endpoint, normalize, service, deferredClimate } from '../src/home.js'
test('La URL solo admite un servidor y un transporte adecuado', () => {
  assert.equal(endpoint('https://casa.example.org/'), 'wss://casa.example.org/api/websocket')
  assert.equal(endpoint('http://homeassistant.local:8123'), 'ws://homeassistant.local:8123/api/websocket')
  assert.equal(endpoint('http://192.168.0.4:8123'), 'ws://192.168.0.4:8123/api/websocket')
  for (const url of [
    'http://example.org',
    'https://user:pass@casa.local',
    'https://casa.local/mal',
    'http://192.168.1.1.example.org',
    'https://casa.local?k=1',
  ])
    assert.throws(() => endpoint(url))
})
test('Importa estados, áreas, sensores y escenas', () => {
  const { devices, scenes, sensors } = normalize(
    [
      { entity_id: 'scene.lectura', state: 'unknown', attributes: { friendly_name: 'Lectura' } },
      {
        entity_id: 'climate.example',
        state: 'heat',
        attributes: {
          temperature: 22,
          current_temperature: 21,
          hvac_modes: ['off', 'heat'],
          supported_features: 1,
        },
      },
      { entity_id: 'sensor.humidity', state: '58', attributes: { device_class: 'humidity' } },
      {
        entity_id: 'light.lamp',
        state: 'on',
        attributes: { brightness: 204, supported_color_modes: ['rgb'] },
      },
      { entity_id: 'media_player.tv', state: 'off', attributes: { supported_features: 128 } },
      { entity_id: 'light.stairs', state: 'unavailable' },
      { entity_id: 'button.play', state: 'unknown' },
      { entity_id: 'lock.door', state: 'locked' },
    ],
    { 'light.lamp': { room: 'Salón', model: 'L-1', modelId: 'L-1' } },
  )
  assert.equal(devices.length, 6)
  assert.equal(scenes[0].name, 'Lectura')
  assert.equal(sensors.humidity, '58')
  assert.equal(sensors.indoor, undefined)
  assert.equal(devices.find((d) => d.id === 'climate.example').current, 21)
  const lamp = devices.find((d) => d.id === 'light.lamp')
  assert.equal(lamp.room, 'Salón')
  assert.equal(lamp.brightness, 80)
  assert.equal(lamp.model, 'L-1')
  assert.equal(devices.find((d) => d.id === 'media_player.tv').toggle, true)
  assert.equal(devices.find((d) => d.id === 'light.stairs').offline, true)
  assert.equal(devices.find((d) => d.id === 'button.play').offline, false)
})
test('Genera servicios y adapta unidades', () => {
  for (const [type, patch, cmd, data] of [
    ['light', { brightness: 73 }, 'turn_on', { brightness_pct: 73 }],
    ['light', { brightness: 0 }, 'turn_off'],
    ['light', { color: '#ff8800' }, 'turn_on', { rgb_color: [255, 136, 0] }],
    ['media_player', { volume: 53 }, 'volume_set', { volume_level: 0.53 }],
    ['media_player', { source: 'HDMI 1' }, 'select_source', { source: 'HDMI 1' }],
    ['climate', { temp: 21.5 }, 'set_temperature', { temperature: 21.5 }],
    ['climate', { on: true }, 'set_hvac_mode', { hvac_mode: 'heat' }],
    ['remote', { command: 'power', device: 'Proyector' }, 'send_command', { command: 'power', device: 'Proyector' }],
    ['vacuum', { state: 'returning' }, 'return_to_base'],
    ['vacuum', { state: 'cleaning' }, 'start'],
    ['switch', { on: false }, 'turn_off'],
    ['cover', { action: 'stop' }, 'stop_cover'],
    ['fan', { speed: 25 }, 'set_percentage', { percentage: 25 }],
  ])
    assert.deepEqual(service({ type, modes: ['off', 'heat'] }, patch), data ? [type, cmd, data] : [type, cmd])
})

test('Las chimeneas se distinguen de los termostatos de ambiente', () => {
  const { devices } = normalize([
    {
      entity_id: 'climate.test',
      state: 'off',
      attributes: { friendly_name: 'Chimenea de ejemplo', current_temperature: 23.5 },
    },
    {
      entity_id: 'climate.old',
      state: 'heat',
      attributes: { friendly_name: 'Termostato de prueba', current_temperature: 20.5 },
    },
  ])
  assert.deepEqual(devices.map(deferredClimate), [false, true])
  assert.equal(devices[0].pic, 4)
})
test('Al migrar la demo se conservan las ediciones y se retira la calefacción de las escenas de prueba', () => {
  const old = {
    items: [
      { id: 'demo0', type: 'climate' },
      { id: 'demo1', type: 'light', name: 'Mi luz' },
    ],
    scenes: [{ actions: [{ id: 'demo0' }] }, { actions: [{ id: 'demo1' }, { id: 'demo0' }] }],
  }
  const next = currentDemo(old)
  assert.deepEqual(
    next.items.map((d) => d.name),
    ['Mi luz', 'Altavoz'],
  )
  assert.deepEqual(next.scenes, [{ actions: [{ id: 'demo1' }] }])
  assert.equal(old.items.length, 2)
  const fresh = currentDemo()
  assert(!fresh.items.some((d) => d.type === 'climate'))
  assert(
    fresh.scenes.every((s) => s.actions.every((a) => fresh.items.some((d) => d.id === a.id && !d.offline))),
  )
})

test('El mando Samsung usa solo las funciones de su televisor', () => {
  const {
    devices: [tv],
  } = normalize(
    [
      {
        entity_id: 'media_player.salon',
        state: 'on',
        attributes: { is_volume_muted: false, supported_features: 56 },
      },
    ],
    { 'media_player.salon': { platform: 'samsungtv' } },
  )
  assert.equal(tv.muted, false)
  assert.deepEqual(service(tv, { muted: true }), ['media_player', 'volume_mute', { is_volume_muted: true }])
  assert.deepEqual(service(tv, { channelStep: 1 }), ['media_player', 'media_next_track'])
  assert.deepEqual(service(tv, { channelStep: -1 }), ['media_player', 'media_previous_track'])
  assert.throws(() => service({ ...tv, samsungTV: false }, { channelStep: 1 }))
})
