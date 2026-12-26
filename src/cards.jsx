import React, { useState } from 'react'
import {
  Sunrise,
  Speaker,
  LogOut,
  Clapperboard,
  Sparkles,
  Moon,
  Play,
  Pause,
  Plus,
  Minus,
  Volume2,
  VolumeX,
  Sun,
  Fan,
  BatteryFull,
  House,
  ChevronRight,
  Lightbulb,
  Thermometer,
  Tv,
  Plug,
  Blinds,
  Activity,
  Radio,
  ArrowUp,
  ArrowDown,
  Square,
  Flame,
  WashingMachine,
  Bot,
  WifiOff,
} from 'lucide-react'
import { fmt, status, label } from './data'
const files = import.meta.glob('./assets/item*.webp', { eager: true, import: 'default' })
export const sceneIcons = [Sunrise, LogOut, Clapperboard, Sparkles, Moon]
export const iconFor = (d) =>
  [Thermometer, Lightbulb, Tv, Bot, Flame, WashingMachine, Fan, Lightbulb, Plug][d.pic] ||
  { cover: Blinds, remote: Radio, media_player: Speaker }[d.type] ||
  Activity
export function SceneIcon({ i }) {
  const Icon = sceneIcons[i]
  return (
    <span className={'scene-icon tone' + i}>
      <Icon size={23} />
    </span>
  )
}
export function Switch({ d, act }) {
  if (!d.toggle || d.offline) return null
  return (
    <button
      role="switch"
      aria-label={d.name + ' · ' + d.room}
      aria-checked={d.on}
      className="switch"
      onClick={() => act({ on: !d.on })}
    >
      <span />
    </button>
  )
}
export function Product({ d }) {
  const Icon = iconFor(d)
  if (d.type === 'light' && /backlight|luz de tv/i.test(d.name)) {
    return (
      <span
        aria-hidden="true"
        className="backlight"
        style={{
          '--glow': d.on && !d.offline ? (d.brightness ?? 100) / 100 : 0,
          '--led': d.color || '#ff8e52',
        }}
      />
    )
  }
  if (d.pic === 0)
    return (
      <span className="thermostat">
        <img draggable={false} src={files['./assets/item0.webp']} alt="" />
        {(!d.on || d.temp !== 22) && (
          <span aria-hidden="true">{d.on && d.temp != null ? fmt(d.temp) + '°' : '–'}</span>
        )}
      </span>
    )
  return d.pic != null ? (
    <img
      draggable={false}
      src={files['./assets/item' + d.pic + '.webp']}
      className={'pic pic' + d.pic + (!d.on ? ' off' : '')}
      alt=""
    />
  ) : (
    <Icon className="generic" size={80} strokeWidth={1.3} />
  )
}
export function Slider({ d, field, act }) {
  const [drag, setDrag] = useState(null)
  const value = drag ?? d[field]
  const Icon = field === 'brightness' ? Sun : field === 'speed' ? Fan : value && !d.muted ? Volume2 : VolumeX
  const name = { brightness: 'Brillo', volume: 'Volumen', speed: 'Velocidad' }[field]
  function commit(value) {
    if (value != null && value !== d[field]) act({ [field]: value })
    setDrag(null)
  }
  return (
    <div className="slider">
      <Icon size={20} />
      <input
        aria-label={name + ' · ' + d.name}
        type="range"
        min="0"
        max="100"
        step={field === 'speed' ? d.step || 1 : 1}
        value={value}
        style={{ '--progress': value + '%' }}
        onChange={(e) => setDrag(+e.target.value)}
        onPointerUp={(e) => commit(+e.currentTarget.value)}
        onKeyUp={() => commit(drag)}
        onBlur={() => commit(drag)}
        onPointerCancel={() => setDrag(null)}
      />
      <b>{Math.round(value)}%</b>
    </div>
  )
}
export function Controls({ d, act, detail = false }) {
  if (d.offline)
    return (
      <span className="muted row">
        <WifiOff size={17} />
        Sin conexión
      </span>
    )
  const has = (bit) => d.features == null || !!(d.features & bit)
  if (d.type === 'vacuum') {
    const cleaning = d.state === 'cleaning'
    const canPlay = cleaning ? has(4) : has(8192)
    return (
      <div className="vacuum row">
        <div>
          <b>{status(d)}</b>
          {d.battery != null && (
            <small>
              <BatteryFull size={17} />
              {d.battery}%
            </small>
          )}
        </div>
        {canPlay && (
          <button
            aria-label={cleaning ? 'Pausar limpieza' : 'Iniciar limpieza'}
            onClick={() => act({ state: cleaning ? 'paused' : 'cleaning', on: !cleaning })}
            className="round dark"
          >
            {cleaning ? <Pause size={15} fill="currentColor" /> : <Play size={15} fill="currentColor" />}
          </button>
        )}
        {detail && has(16) && (
          <button
            aria-label="Volver a la base"
            title="Volver a la base"
            disabled={d.state === 'docked'}
            onClick={() => act({ state: 'returning', on: false })}
            className="round"
          >
            <House size={18} />
          </button>
        )}
        {detail && has(8) && (
          <button
            aria-label="Detener limpieza"
            disabled={['docked', 'idle'].includes(d.state)}
            onClick={() => act({ state: 'idle', on: false })}
            className="round"
          >
            <Square size={15} />
          </button>
        )}
      </div>
    )
  }
  if (d.type === 'button')
    return (
      <button className="small" onClick={() => act({ action: 'press' })}>
        Pulsar
      </button>
    )
  if (d.type === 'cover')
    return (
      <div className="row">
        {['open', 'stop', 'close'].map((a, i) => {
          const Icon = [ArrowUp, Square, ArrowDown][i]
          return has([1, 8, 2][i]) ? (
            <button
              key={a}
              className="round"
              aria-label={['Subir', 'Detener', 'Bajar'][i]}
              onClick={() => act({ action: a })}
            >
              <Icon size={16} />
            </button>
          ) : null
        })}
      </div>
    )
  if (d.on) {
    if (d.type === 'climate' && d.temp != null)
      return (
        <div className="row temperature">
          <strong>{fmt(d.temp)}°</strong>
          {has(1) &&
            [-1, 1].map((n) => (
              <button
                key={n}
                className="round"
                aria-label={n === 1 ? 'Subir temperatura' : 'Bajar temperatura'}
                disabled={n === 1 ? d.temp >= d.max : d.temp <= d.min}
                onClick={() =>
                  act({ temp: Math.min(d.max, Math.max(d.min, +(d.temp + n * d.step).toFixed(2))) })
                }
              >
                {n === 1 ? <Plus /> : <Minus />}
              </button>
            ))}
        </div>
      )
    for (const field of ['volume', 'brightness', 'speed'])
      if (d[field] != null) return <Slider d={d} act={act} field={field} key={field} />
  }
  return (
    <div className="row passive">
      <i className={d.on ? 'green' : ''} />
      <b>{status(d)}</b>
      {!detail && <ChevronRight size={17} />}
    </div>
  )
}
export function Card({ d, open, act }) {
  return (
    <article className={'card item' + d.pic}>
      <div className="card-title">
        <div>
          <h3>{d.name}</h3>
          <small>{d.room}</small>
        </div>
        <Switch d={d} act={act} />
      </div>
      <button className="product" onClick={open} aria-label={'Abrir ' + d.name + ' · ' + d.room}>
        <Product d={d} />
      </button>
      <div className="card-foot">
        <Controls d={d} act={act} />
      </div>
    </article>
  )
}
export function Extras({ d, act }) {
  if (d.offline) return null
  const has = (bit) => d.features == null || !!(d.features & bit)
  function select(title, items, value, fn) {
    return (
      items?.length > 0 && (
        <label>
          {title}
          <select value={value || ''} onChange={(e) => fn(e.target.value)}>
            {!items.includes(value) && (
              <option disabled value={value || ''}>
                {value || 'Selecciona'}
              </option>
            )}
            {items.map((s) => (
              <option key={s} value={s}>
                {label(s)}
              </option>
            ))}
          </select>
        </label>
      )
    )
  }
  return (
    <>
      {d.type === 'remote' && (
        <form
          onSubmit={(e) => {
            e.preventDefault()
            const p = Object.fromEntries(new FormData(e.target))
            if (p.command.trim()) act(p)
          }}
        >
          <label>
            Dispositivo del mando (opcional)
            <input name="device" placeholder="Nombre configurado en el puente" />
          </label>
          <label>
            Comando
            <input name="command" required placeholder="Nombre del comando aprendido" />
          </label>
          <small>Usa un comando admitido por tu integración de Home Assistant.</small>
          <button className="secondary">Enviar comando</button>
        </form>
      )}
      {d.current != null && <p>Temperatura ambiente · {fmt(d.current)}°</p>}
      {select('Modo', d.modes, d.on ? d.mode : 'off', (m) => act({ mode: m, on: m !== 'off' }))}
      {d.on && select('Fuente', d.sources, d.source, (s) => act({ source: s }))}
      {d.on && d.type === 'media_player' && typeof d.muted === 'boolean' && (
        <button className="secondary" onClick={() => act({ muted: !d.muted })}>
          {d.muted ? (
            <>
              <Volume2 />
              Activar sonido
            </>
          ) : (
            <>
              <VolumeX />
              Silenciar
            </>
          )}
        </button>
      )}
      {d.on && d.samsungTV && (has(16) || has(32)) && (
        <div className="row tv-channels">
          {has(16) && (
            <button
              className="round"
              aria-label="Canal anterior"
              disabled={d.features == null && d.channel <= 1}
              onClick={() => act({ channelStep: -1 })}
            >
              <Minus />
            </button>
          )}
          <b>Canal{d.channel != null && (d.features != null || d.source === 'TV') ? ' ' + d.channel : ''}</b>
          {has(32) && (
            <button className="round" aria-label="Canal siguiente" onClick={() => act({ channelStep: 1 })}>
              <Plus />
            </button>
          )}
        </div>
      )}
      {select('Opción', d.options, d.state, (s) => act({ state: s }))}
      {d.type === 'media_player' && d.on && has(d.playback === 'playing' ? 1 : 16384) && (
        <button
          className="secondary"
          onClick={() => act({ playback: d.playback === 'playing' ? 'paused' : 'playing' })}
        >
          {d.playback === 'playing' ? (
            <>
              <Pause />
              Pausar
            </>
          ) : (
            <>
              <Play />
              Reproducir
            </>
          )}
        </button>
      )}
      {d.on && d.color && (
        <label className="row colors">
          Color
          <input
            aria-label="Color de la luz"
            type="color"
            key={d.color}
            defaultValue={d.color}
            ref={(el) => {
              if (el) el.onchange = () => act({ color: el.value })
            }}
          />
        </label>
      )}
      {d.type === 'number' && (
        <form
          className="row"
          onSubmit={(e) => {
            e.preventDefault()
            act({ value: +e.target.number.value })
          }}
        >
          <input
            name="number"
            type="number"
            aria-label="Valor"
            min={d.min}
            max={d.max}
            step={d.step}
            defaultValue={d.state}
            required
          />
          <button className="small">Aplicar</button>
        </form>
      )}
    </>
  )
}
