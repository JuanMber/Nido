import { Studio } from './Studio'
import { Direct } from './direct'
import React, { useEffect, useState, useRef } from 'react'
import { createRoot } from 'react-dom/client'
import {
  House,
  LayoutGrid,
  Bell,
  Settings,
  Layers,
  Activity,
  ChevronRight,
  Sun,
  Droplets,
  Thermometer,
  Plus,
  SlidersHorizontal,
  Sofa,
  BedDouble,
  CookingPot,
  BriefcaseBusiness,
  Trees,
  X,
  Search,
  Wifi,
  Play,
  ArrowRight,
  CloudSun,
  CloudRain,
  Cloud,
  Moon,
  RefreshCw,
  Pencil,
  Heart,
  Router,
  Clock3,
} from 'lucide-react'
import { demo, currentDemo, updateTV, get, put, fmt, uid, types, label } from './data'
import { Card, Product, Controls, Switch, Extras, SceneIcon } from './cards'
import { linkHome, service, normalize, deferredClimate } from './home'
import { useUpdate, UpdateNotice } from './update'
import logo from './assets/logo.svg'
import '@fontsource-variable/dm-sans'
import './style.css'

// frameElement is only available to same-origin panels.
const panel = location.hash === '#nido' && window.frameElement?.nidoBridge
function fromHA(list, rooms) {
  const data = normalize(list, rooms)
  data.weatherState = list.find((t) => t.entity_id.startsWith('weather.'))?.state
  return data
}
const pages = ['Inicio', 'Dispositivos', 'Escenas', 'Actividad'],
  navIcons = [House, LayoutGrid, Layers, Activity]
const roomIcons = {
  Todos: LayoutGrid,
  Salón: Sofa,
  Dormitorio: BedDouble,
  Cocina: CookingPot,
  Despacho: BriefcaseBusiness,
  Terraza: Trees,
}
const time = (t) => t.toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' })
const day = (t) => t.toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long' })
const empty = { type: '', state: '', fav: false }
const base = () => currentDemo()
const welcome = { at: 0, txt: 'Modo demo activo. Conecta Home Assistant en Ajustes para controlar tu casa.' }
function Banner({ name, sensors, live }) {
  const [now, setNow] = useState(new Date())
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 5000)
    return () => clearInterval(id)
  }, [])
  const weather = sensors.weather
  const metrics = [
    [weather?.icon || Sun, weather?.temperature, '°', 'Exterior'],
    [Thermometer, sensors.indoor, '°', 'Interior'],
    [Droplets, sensors.humidity, '%', 'Humedad'],
  ]
  return (
    <section className="hero">
      <div className="date">
        <span>{day(now)}</span>
        <i />
        {time(now)}
      </div>
      <h1>{name}</h1>
      <div className="metrics">
        {metrics.map(
          ([Icon, n, u, txt], i) =>
            n != null && (
              <div className={'metric m' + i} key={txt}>
                <Icon />
                <div>
                  <b>
                    {fmt(n)}
                    {u}
                  </b>
                  <small>{txt}</small>
                </div>
              </div>
            ),
        )}
        {live && metrics.every((m) => m[1] == null) && (
          <span className="row">
            <Wifi size={19} /> Home Assistant
          </span>
        )}
      </div>
    </section>
  )
}

function Dialog({ title, back, children }) {
  const ref = useRef()
  useEffect(() => {
    const el = ref.current
    el.showModal()
    return () => el.close()
  }, [])
  return (
    <dialog
      ref={ref}
      aria-label={title}
      onCancel={(e) => {
        e.preventDefault()
        back()
      }}
      onClick={(e) => {
        if (e.target === ref.current) back()
      }}
    >
      <div className="inside">
        <div className="row heading">
          <h2>{title}</h2>
          <button className="round" aria-label="Cerrar" onClick={back}>
            <X />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  )
}

function App({homeDirect, linkServer}) {
  const update = useUpdate()
  const [postponed, postpone] = useState(null)
  const [page, setPage] = useState(0),
    [room, setRoom] = useState('Todos'),
    [search, setSearch] = useState(''),
    [filters, setFilters] = useState(empty)
  const [modal, show] = useState(linkServer ? {view:'connect'} : null),
    [home, setHome] = useState(get('name', 'Mi hogar'))
  const [sample, save] = useState(() =>
      updateTV(get('demo.current', null) ?? currentDemo(get('demo', null))),
    ),
    [remote, setRemote] = useState(null),
    [session, setSession] = useState(''),
    [lost, setLost] = useState(false)
  const [custom, configure] = useState({}),
    [events, setEvents] = useState([]),
    [read, mark] = useState(0)
  const auth = useRef(null)
  const [toast, say] = useState(''),
    timer = useRef(),
    conn = useRef(null)
  useEffect(() => {
    if (!panel) return
    conn.current = panel
    setSession(location.origin)
    configure(get('meta' + location.origin, {}))
    return panel.subscribe((list, areas, connected) => {
      setLost(!connected)
      setRemote(fromHA(list, areas))
    })
  }, [])
  const live = !!remote
  const imported = live ? remote.devices.map((d) => ({ ...d, ...custom[d.id] })) : []
  const climateOptions = imported.filter(deferredClimate)
  const devices = live ? imported.filter((d) => !deferredClimate(d) || d.included) : sample.items
  const scenes = live ? remote.scenes : sample.scenes
  const history = live ? events : sample.activity
  const unread = history[0]?.at > (live ? read : sample.read)
  const rooms = [...new Set(devices.map((d) => d.room))].sort(
    (a, b) => Object.keys(roomIcons).indexOf(a) - Object.keys(roomIcons).indexOf(b),
  )
  const visible = devices.filter(
    (d) =>
      (room === 'Todos' || d.room === room) &&
      (!filters.type || d.type === filters.type) &&
      (!filters.state || (d.offline ? 'offline' : d.on ? 'on' : 'off') === filters.state) &&
      (!filters.fav || d.fav) &&
      [d.name, d.room, d.brand, d.model, d.id].join(' ').toLowerCase().includes(search.trim().toLowerCase()),
  )
  const filtered = Object.values(filters).filter(Boolean).length
  const target = devices.find((d) => d.id === modal?.id)
  const scene = scenes.find((s) => s.id === modal?.id)
  const sensors = live
    ? {
        ...remote.sensors,
        indoor: devices.find((d) => deferredClimate(d) && !d.offline && d.current != null)?.current,
      }
    : { weather: { temperature: 24 }, humidity: 48 }
  if (live && sensors.weather) {
    const w = remote.weatherState
    sensors.weather = {
      ...sensors.weather,
      icon: { sunny: Sun, 'clear-night': Moon, partlycloudy: CloudSun, rainy: CloudRain }[w] || Cloud,
    }
  }
  useEffect(() => {
    put('demo.current', sample)
  }, [sample])
  useEffect(() => {
    put('name', home)
    document.title = 'Nido · ' + home
  }, [home])
  useEffect(() => {
    if (live) return
    const returning = sample.items.filter((d) => d.state === 'returning')
    if (!returning.length) return
    const t = setTimeout(
      () =>
        save((s) => ({
          ...s,
          items: s.items.map((d) => (d.state === 'returning' ? { ...d, state: 'docked' } : d)),
        })),
      3500,
    )
    return () => clearTimeout(t)
  }, [sample.items, live])
  function notify(t) {
    clearTimeout(timer.current)
    say(t)
    timer.current = setTimeout(() => say(''), 3000)
  }
  function log(txt) {
    const row = { txt, at: Date.now() }
    if (live) setEvents((s) => [row, ...s].slice(0, 100))
    else save((s) => ({ ...s, activity: [row, ...s.activity].slice(0, 100) }))
  }
  function close() {
    auth.current?.abort()
    auth.current = null
    show(null)
  }
  function resetFilters() {
    setRoom('Todos')
    setFilters(empty)
    setSearch('')
  }
  function go(n) {
    resetFilters()
    setPage(n)
    close()
    window.scrollTo(0, 0)
    if (n === 3) seen()
  }
  function seen() {
    if (live) mark(Date.now())
    else save((s) => ({ ...s, read: Date.now() }))
  }
  function disconnect() {
    const link = conn.current
    conn.current = null
    link?.close()
    setRemote(null)
    setEvents([])
    mark(0)
    setLost(false)
    go(0)
  }
  async function connect(url, key) {
    const controller = new AbortController()
    auth.current = controller
    const host = new URL(url).origin
    const link = await linkHome(
      url,
      key,
      (list, rooms) => {
        setRemote(fromHA(list, rooms))
      },
      () => {
        if (conn.current) {
          conn.current = null
          setLost(true)
          show({ view: 'lost' })
        }
      },
      controller.signal,
    )
    if (controller.signal.aborted) {
      link.close()
      return
    }
    auth.current = null
    conn.current = link
    setSession(host)
    configure(get('meta' + host, {}))
    put('url', host)
    setEvents([{ txt: 'Home Assistant conectado', at: Date.now() }])
    setLost(false)
    go(0)
    notify('Hogar conectado')
  }
  function meta(d, patch) {
    if (live) {
      const next = { ...custom, [d.id]: { ...custom[d.id], ...patch } }
      configure(next)
      put('meta' + session, next)
    } else save((s) => ({ ...s, items: s.items.map((t) => (t.id === d.id ? { ...t, ...patch } : t)) }))
  }
  function change(d, p) {
    if (d.offline || lost) return
    // Include the actual HVAC mode in the confirmation, even for the compact switch.
    if (live && d.type === 'climate' && p.on && !p.mode) {
      p = { ...p, mode: d.modes.find((mode) => mode !== 'off') }
    }
    if (
      live &&
      (p.command ||
        p.on === true ||
        d.type === 'button' ||
        d.type === 'number' ||
        d.type === 'select' ||
        d.type === 'cover' ||
        d.pic === 4 ||
        d.type === 'climate' ||
        p.state === 'cleaning')
    ) {
      show({ view: 'confirm', id: d.id, p })
    } else apply(d, p)
  }
  async function apply(d, p) {
    const txt = d.name + ' · ' + description(d, p)
    if (live) {
      if (!conn.current) return
      try {
        await conn.current.call(d.id, service(d, p))
        log('Orden enviada · ' + txt)
        notify('Orden enviada')
      } catch (e) {
        alert('Home Assistant · ' + e.message)
      }
    } else {
      const patch = { ...p }
      if (p.channelStep) {
        patch.channel = Math.max(1, (d.channel || 1) + p.channelStep)
        patch.source = 'TV'
        delete patch.channelStep
      }
      if (p.on === true) {
        if (d.type === 'climate' && !p.mode && d.mode === 'off') patch.mode = d.modes[0]
        if (d.brightness === 0) patch.brightness = 80
        if (d.speed === 0) patch.speed = 40
      }
      if (p.brightness === 0 || p.speed === 0) patch.on = false
      if (p.mode === 'off') patch.mode = d.mode
      meta(d, patch)
      log(txt)
    }
  }
  function run(s) {
    if (live) {
      show({ view: 'confirmScene', id: s.id })
      return
    }
    save((prev) => ({
      ...prev,
      items: prev.items.map((d) => ({ ...d, ...s.actions.find((a) => a.id === d.id)?.patch })),
    }))
    log('Escena · ' + s.name)
    notify('Escena activada · ' + s.name)
  }
  async function remoteScene(s) {
    close()
    try {
      await conn.current.call(s.id, ['scene', 'turn_on'])
      log('Escena enviada · ' + s.name)
      notify('Escena enviada')
    } catch (e) {
      notify(e.message)
    }
  }
  const edit = (d) => show({ view: 'device', id: d.id })
  const add = () => show({ view: live ? 'sync' : 'add' })
  const details = () => show({ view: 'connect' })
  const manage = () => show({ view: live ? 'sync' : 'editor' })
  if (panel && (!live || lost))
    return (
      <div className="empty">
        <Wifi />
        {lost ? 'Sin conexión. Esperando a Home Assistant…' : 'Conectando con Home Assistant…'}
      </div>
    )
  return (
    <>
      <header className="wrap">
        <button className="brand" onClick={() => go(0)}>
          <img src={logo} alt="" />
          Nido
        </button>
        <nav>
          {pages.map((p, i) => {
            const Icon = navIcons[i]
            return (
              <button key={i} onClick={() => go(i)} aria-current={page === i ? 'page' : undefined}>
                <Icon />
                {p}
              </button>
            )
          })}
        </nav>
        <div className="row tools">
          <button
            className={'badge ' + (live && !lost ? 'connected' : '')}
            onClick={live ? () => show({ view: 'settings' }) : details}
          >
            <i />
            {live ? (lost ? 'Desconectado' : 'Conectado') : 'Modo demo'}
          </button>
          <button
            className="round"
            aria-label="Notificaciones"
            onClick={() => {
              seen()
              show({ view: 'notifications' })
            }}
          >
            <Bell />
            {(unread || update) && <i />}
          </button>
          <button className="round" aria-label="Ajustes" onClick={() => show({ view: 'settings' })}>
            <Settings />
          </button>
        </div>
      </header>
      {update && !modal && update.tag !== postponed && (
        <UpdateNotice update={update} later={() => postpone(update.tag)} />
      )}
      <main className="wrap" inert={lost || undefined}>
        {homeDirect && <button className="secondary" onClick={homeDirect}><Wifi/> Volver a control directo</button>}
        {page === 0 && <Banner name={home} sensors={sensors} live={live} />}
        {(page === 0 || page === 2) && (
          <section className="scenes">
            <div className="heading row">
              <h2>{page === 0 ? 'Escenas rápidas' : 'Escenas'}</h2>
              {page === 0 ? (
                <button className="link" onClick={() => go(2)}>
                  Ver todas <ChevronRight />
                </button>
              ) : (
                <button className="dark" onClick={manage}>
                  <Plus />
                  {live ? 'Añadir' : 'Nueva escena'}
                </button>
              )}
            </div>
            {!scenes.length ? (
              <button className="secondary" onClick={manage}>
                <Plus />
                Añadir escena
              </button>
            ) : page === 0 ? (
              <div className="quick">
                {scenes.slice(0, 5).map((s) => (
                  <button key={s.id} onClick={() => run(s)}>
                    <SceneIcon i={s.icon} />
                    <b>{s.name}</b>
                    <Play className="play" />
                  </button>
                ))}
              </div>
            ) : (
              <div className="scene-list">
                {scenes.map((s) => (
                  <article key={s.id}>
                    <div className="row">
                      <SceneIcon i={s.icon} />
                      <h3>{s.name}</h3>
                      {!live && (
                        <button
                          className="round"
                          aria-label={'Editar ' + s.name}
                          onClick={() => show({ view: 'editor', id: s.id })}
                        >
                          <Pencil />
                        </button>
                      )}
                    </div>
                    {s.remote ? (
                      <p>Home Assistant</p>
                    ) : (
                      <ul>
                        {s.actions.map((a) => {
                          const d = devices.find((d) => d.id === a.id)
                          return (
                            d && (
                              <li key={d.id}>
                                {d.name} · {description(d, a.patch)}
                              </li>
                            )
                          )
                        })}
                      </ul>
                    )}
                    <button className="secondary" onClick={() => run(s)}>
                      <Play />
                      Activar
                    </button>
                  </article>
                ))}
              </div>
            )}
          </section>
        )}
        {page <= 1 && (
          <section className="devices">
            <div className="heading row">
              <h2>
                Dispositivos <span className="count">{visible.length}</span>
              </h2>
              <div className="row actions">
                {page === 1 && (
                  <label className="search">
                    <Search />
                    <input
                      placeholder="Buscar dispositivos"
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                    />
                  </label>
                )}
                <button
                  className={'secondary ' + (filtered ? 'active' : '')}
                  aria-label="Filtrar"
                  onClick={() => show({ view: 'filter' })}
                >
                  <SlidersHorizontal />
                  <span>Filtrar</span>
                  {filtered || ''}
                </button>
                <button className="dark" onClick={add} aria-label="Añadir">
                  <Plus />
                  <span>Añadir</span>
                </button>
              </div>
            </div>
            <div className="rooms">
              {['Todos', ...rooms].map((r) => {
                const Icon = Object.hasOwn(roomIcons, r) ? roomIcons[r] : House
                return (
                  <button aria-pressed={room === r} key={r} onClick={() => setRoom(r)}>
                    <Icon />
                    {r}
                  </button>
                )
              })}
            </div>
            <div className="grid">
              {visible.map((d) => (
                <Card key={d.id} d={d} act={(p) => change(d, p)} open={() => edit(d)} />
              ))}
            </div>
            {!visible.length && (
              <div className="empty">
                <LayoutGrid />
                No hay dispositivos para mostrar.
                <button className="link" onClick={devices.length ? resetFilters : add}>
                  {devices.length ? 'Ver todos' : 'Añadir dispositivo'}
                </button>
              </div>
            )}
          </section>
        )}
        {page === 3 && (
          <section>
            <div className="heading row">
              <h2>Actividad</h2>
              {!!history.length && (
                <button className="secondary" onClick={() => show({ view: 'clear' })}>
                  Borrar historial
                </button>
              )}
            </div>
            <Events rows={history} />
          </section>
        )}
        <Studio />
      </main>
      {modal && (
        <Dialog
          title={titles[modal.view] || target?.name || 'Nido'}
          key={modal.view}
          back={
            modal.view === 'lost'
              ? disconnect
              : lost
                ? () => {
                    close()
                    show({ view: 'lost' })
                  }
                : close
          }
        >
          {modal.view === 'filter' && (
            <Filters
              filters={filters}
              devices={devices}
              done={(f) => {
                setFilters(f)
                close()
              }}
            />
          )}
          {modal.view === 'device' && target && (
            <>
              <div className="row">
                <small>
                  {target.brand} · {target.room}
                </small>
                <button
                  aria-label="Favorito"
                  aria-pressed={!!target.fav}
                  className="round"
                  onClick={() => meta(target, { fav: !target.fav })}
                >
                  <Heart fill={target.fav ? '#fe733d' : 'none'} />
                </button>
                <Switch d={target} act={(p) => change(target, p)} />
              </div>
              {target.model && (
                <div>
                  <b>{target.model}</b>
                  {target.displaySpec && <small>{target.displaySpec}</small>}
                </div>
              )}
              <div className="product">
                <Product d={target} />
              </div>
              <Controls detail d={target} act={(p) => change(target, p)} />
              <Extras d={target} act={(p) => change(target, p)} />
              {live && <small>{target.id}</small>}
              <button className="secondary" onClick={() => show({ view: 'rename', id: target.id })}>
                <Pencil />
                Editar dispositivo
              </button>
            </>
          )}
          {modal.view === 'rename' && target && (
            <>
              <Fields
                d={target}
                rooms={rooms}
                done={(p) => {
                  meta(target, p)
                  resetFilters()
                  edit(target)
                }}
              />
              {!live && (
                <button className="link danger" onClick={() => show({ view: 'remove', id: target.id })}>
                  Eliminar dispositivo
                </button>
              )}
            </>
          )}
          {modal.view === 'remove' && target && (
            <>
              <p>
                Se quitará {target.name} de la demo y de sus escenas. Las escenas vacías también se
                eliminarán.
              </p>
              <button
                className="dark"
                onClick={() => {
                  save((s) => ({
                    ...s,
                    items: s.items.filter((d) => d.id !== target.id),
                    scenes: s.scenes
                      .map((x) => ({ ...x, actions: x.actions.filter((a) => a.id !== target.id) }))
                      .filter((x) => x.actions.length),
                  }))
                  resetFilters()
                  close()
                }}
              >
                Eliminar
              </button>
            </>
          )}
          {modal.view === 'add' && (
            <>
              <button className="option" onClick={details}>
                <Router />
                <div>
                  Conectar mis dispositivos<small>Mediante Home Assistant</small>
                </div>
                <ChevronRight />
              </button>
              <button className="option" onClick={() => show({ view: 'new' })}>
                <Plus />
                <div>
                  Añadir dispositivo de prueba<small>Solo en modo demo</small>
                </div>
                <ChevronRight />
              </button>
            </>
          )}
          {modal.view === 'new' && (
            <NewDevice
              rooms={rooms}
              done={(d) => {
                save((s) => ({ ...s, items: [d, ...s.items] }))
                resetFilters()
                close()
                notify('Dispositivo añadido')
              }}
            />
          )}
          {modal.view === 'editor' && (
            <Editor
              scene={scene}
              devices={devices}
              done={(s) => {
                save((prev) => ({
                  ...prev,
                  scenes: s
                    ? [s, ...prev.scenes.filter((t) => t.id !== s.id)]
                    : prev.scenes.filter((t) => t.id !== scene.id),
                }))
                close()
              }}
            />
          )}
          {modal.view === 'notifications' && (
            <>
              {update && <UpdateNotice update={update} />}
              <Events rows={(live ? history : [...history, welcome]).slice(0, 5)} />
              <button className="secondary" onClick={() => go(3)}>
                Ver actividad
              </button>
            </>
          )}
          {modal.view === 'clear' && (
            <>
              <p>El historial de acciones de Nido se borrará.</p>
              <button
                className="dark"
                onClick={() => {
                  if (live) setEvents([])
                  else save((s) => ({ ...s, activity: [] }))
                  close()
                }}
              >
                Borrar historial
              </button>
            </>
          )}
          {modal.view === 'settings' && (
            <>
              <form
                onSubmit={(e) => {
                  e.preventDefault()
                  if (e.target.home.value.trim()) {
                    setHome(e.target.home.value.trim())
                    close()
                  }
                }}
              >
                <label>
                  Nombre del hogar
                  <input name="home" required defaultValue={home} maxLength="26" />
                </label>
                <button className="dark">Guardar</button>
              </form>
              {location.hostname==='nido.invalid' && <a className="option" href="nido://updates">
                <RefreshCw/><div>Actualizaciones<small>GitHub Releases · Versión y preferencias</small></div><ChevronRight/>
              </a>}
              {live ? (
                <>
                  <p>
                    Conectado a {session} · {devices.length} dispositivos
                  </p>
                  <details>
                    <summary>Termostatos y climatización</summary>
                    <p>
                      Marca solo los equipos instalados en esta casa. La chimenea se muestra por separado.
                    </p>
                    {climateOptions.length === 0 && <small>Sin termostatos detectados.</small>}
                    {climateOptions.map((d) => (
                      <label key={d.id} className="row climate-option">
                        <input
                          type="checkbox"
                          checked={!!d.included}
                          onChange={(e) => {
                            meta(d, { included: e.target.checked })
                            resetFilters()
                          }}
                        />
                        <span>
                          {d.name}
                          <small>
                            {d.room} · {d.id}
                          </small>
                        </span>
                      </label>
                    ))}
                    <small>
                      Las escenas de Home Assistant conservan sus acciones originales. Revisa sus equipos
                      antes de activarlas.
                    </small>
                  </details>
                  {panel ? (
                    <small>Sesión gestionada por Home Assistant</small>
                  ) : (
                    <button className="secondary" onClick={disconnect}>
                      Desconectar y volver a la demo
                    </button>
                  )}
                </>
              ) : (
                <>
                  <button className="option" onClick={details}>
                    <Wifi />
                    <div>
                      Conectar Home Assistant<small>Ahora estás en modo demo</small>
                    </div>
                    <ChevronRight />
                  </button>
                  <button className="link" onClick={() => show({ view: 'reset' })}>
                    <RefreshCw />
                    Restablecer demostración
                  </button>
                </>
              )}
            </>
          )}
          {modal.view === 'reset' && (
            <>
              <p>Se perderán los cambios en los dispositivos, las escenas y el historial de prueba.</p>
              <button
                className="dark"
                onClick={() => {
                  save(base())
                  setHome('Mi hogar')
                  go(0)
                }}
              >
                Restablecer
              </button>
            </>
          )}
          {modal.view === 'connect' && <Connect connect={connect} />}
          {modal.view === 'sync' && (
            <>
              <p>
                Añade el equipo o la escena en Home Assistant. Nido escucha los cambios de forma automática.
                Si hace falta, vuelve a abrir el panel para actualizar las habitaciones.
              </p>
              <a className="secondary" href={session + '/config'} target="_blank" rel="noreferrer">
                Abrir Home Assistant <ArrowRight />
              </a>
              <button className="dark" onClick={close}>
                Listo
              </button>
            </>
          )}
          {modal.view === 'lost' && (
            <>
              <p>No se pueden enviar órdenes hasta recuperar la conexión.</p>
              <button className="dark" onClick={details}>
                Volver a conectar
              </button>
              <button className="secondary" onClick={disconnect}>
                Volver a la demo
              </button>
            </>
          )}
          {modal.view === 'confirm' && target && (
            <>
              <p>
                {target.name} · {target.room}
              </p>
              <strong>{description(target, modal.p)}</strong>
              <p>Comprueba que sea seguro realizar esta acción en casa.</p>
              <button
                className="dark"
                onClick={() => {
                  close()
                  apply(target, modal.p)
                }}
              >
                Enviar orden
              </button>
            </>
          )}
          {modal.view === 'confirmScene' && scene && (
            <>
              <p>
                Se ejecutarán las acciones configuradas en Home Assistant para «{scene.name}». Comprueba que
                sea seguro activarlas.
              </p>
              <button className="dark" onClick={() => remoteScene(scene)}>
                Activar escena
              </button>
            </>
          )}
        </Dialog>
      )}
      {toast && !modal && (
        <div className="toast" role="status">
          {toast}
        </div>
      )}
    </>
  )
}
const titles = {
  filter: 'Filtrar dispositivos',
  add: 'Añadir dispositivo',
  new: 'Dispositivo de prueba',
  rename: 'Editar dispositivo',
  remove: 'Eliminar dispositivo',
  editor: 'Configurar escena',
  notifications: 'Notificaciones',
  clear: 'Borrar historial',
  settings: 'Ajustes',
  reset: 'Restablecer demo',
  connect: 'Conectar Home Assistant',
  sync: 'Añadir en casa',
  lost: 'Sin conexión',
  confirm: 'Confirmar acción',
  confirmScene: 'Confirmar escena',
}
function description(d, p) {
  return [
    p.on != null && !p.state && !p.mode ? (p.on ? 'Encender' : 'Apagar') : null,
    p.temp != null ? fmt(p.temp) + '°' : null,
    p.brightness != null ? 'Brillo ' + p.brightness + '%' : null,
    p.muted != null ? (p.muted ? 'Silenciar' : 'Activar sonido') : null,
    p.channelStep ? (p.channelStep > 0 ? 'Canal siguiente' : 'Canal anterior') : null,
    p.volume != null ? 'Volumen ' + p.volume + '%' : null,
    p.speed != null ? 'Velocidad ' + p.speed + '%' : null,
    p.device,
    p.command,
    p.color,
    p.source,
    label(p.mode),
    label(p.state),
    label(p.playback),
    { open: 'Subir', close: 'Bajar', press: 'Pulsar', stop: 'Detener' }[p.action],
    p.value != null ? p.value + ' ' + (d.unit || '') : null,
  ]
    .filter(Boolean)
    .join(' · ')
}
function Events({ rows }) {
  return (
    <div className="events">
      {rows.map((r, i) => {
        const date = new Date(r.at)
        return (
          <div key={i} className="row">
            <Clock3 />
            <div>
              {r.txt}
              {!!r.at && (
                <small>
                  {day(date)} · {time(date)}
                </small>
              )}
            </div>
          </div>
        )
      })}
      {!rows.length && <p>No hay actividad reciente.</p>}
    </div>
  )
}
function Filters({ filters, devices, done }) {
  const [f, set] = useState(filters)
  return (
    <>
      <label>
        Tipo
        <select value={f.type} onChange={(e) => set({ ...f, type: e.target.value })}>
          <option value="">Todos</option>
          {[...new Set(devices.map((d) => d.type))].map((t) => (
            <option key={t} value={t}>
              {types[t]}
            </option>
          ))}
        </select>
      </label>
      <label>
        Estado
        <select value={f.state} onChange={(e) => set({ ...f, state: e.target.value })}>
          <option value="">Todos</option>
          <option value="on">Activos</option>
          <option value="off">Inactivos</option>
          <option value="offline">Sin conexión</option>
        </select>
      </label>
      <label className="row">
        <input type="checkbox" checked={f.fav} onChange={() => set({ ...f, fav: !f.fav })} />
        Solo favoritos
      </label>
      <button className="dark" onClick={() => done(f)}>
        Aplicar filtros
      </button>
      <button className="link" onClick={() => done(empty)}>
        Quitar filtros
      </button>
    </>
  )
}
function Fields({ d, rooms, done }) {
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        const p = Object.fromEntries(new FormData(e.target))
        if (p.name.trim() && p.room.trim()) done({ name: p.name.trim(), room: p.room.trim() })
      }}
    >
      <label>
        Nombre
        <input name="name" defaultValue={d.name} required pattern=".*\S.*" maxLength="42" />
      </label>
      <label>
        Habitación
        <input name="room" list="roomlist" defaultValue={d.room} required pattern=".*\S.*" maxLength="28" />
      </label>
      <datalist id="roomlist">
        {rooms.map((r) => (
          <option key={r}>{r}</option>
        ))}
      </datalist>
      <button className="dark">Guardar</button>
    </form>
  )
}
function NewDevice({ rooms, done }) {
  const [i, set] = useState(0)
  return (
    <>
      <label>
        Modelo de ejemplo
        <select value={i} onChange={(e) => set(+e.target.value)}>
          {demo.map((d, i) => (
            <option key={i} value={i}>
              {d.name} · {d.brand}
            </option>
          ))}
        </select>
      </label>
      <Fields
        key={i}
        d={demo[i]}
        rooms={rooms}
        done={(p) => done({ ...demo[i], ...p, offline: false, id: uid() })}
      />
    </>
  )
}
function Editor({ scene, devices, done }) {
  const [icon, pick] = useState(scene?.icon ?? 0),
    [actions, set] = useState(scene?.actions ?? []),
    [del, confirm] = useState(false)
  if (del)
    return (
      <>
        <p>¿Eliminar la escena «{scene.name}»?</p>
        <button className="dark" onClick={() => done(null)}>
          Eliminar escena
        </button>
      </>
    )
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        const name = e.target.title.value.trim()
        if (name && actions.length) done({ id: scene?.id || uid(), name, actions, icon })
      }}
    >
      <label>
        Nombre
        <input name="title" defaultValue={scene?.name} required pattern=".*\S.*" maxLength="24" />
      </label>
      <div className="row iconpicker">
        {[0, 1, 2, 3, 4].map((i) => (
          <button
            type="button"
            aria-label={'Icono ' + (i + 1)}
            key={i}
            aria-pressed={i === icon}
            onClick={() => pick(i)}
          >
            <SceneIcon i={i} />
          </button>
        ))}
      </div>
      <small>Elige al menos una acción. Las cinco últimas escenas guardadas aparecen en Inicio.</small>
      <div className="choose">
        {devices.map((d) => {
          const a = actions.find((a) => a.id === d.id)
          const robot = d.type === 'vacuum'
          return (
            <label className="row" key={d.id}>
              <div>
                {d.name}
                <small>{d.room}</small>
              </div>
              <select
                value={a ? (a.patch.on ? 'on' : 'off') : ''}
                onChange={(e) => {
                  const next = actions.filter((a) => a.id !== d.id)
                  const on = e.target.value === 'on'
                  if (e.target.value)
                    next.push({
                      id: d.id,
                      patch: robot ? { on, state: on ? 'cleaning' : 'returning' } : { on },
                    })
                  set(next)
                }}
              >
                <option value="">Sin cambio</option>
                <option value="on">{robot ? 'Limpiar' : 'Encender'}</option>
                <option value="off">{robot ? 'A la base' : 'Apagar'}</option>
              </select>
            </label>
          )
        })}
      </div>
      <button disabled={!actions.length} className="dark">
        Guardar escena
      </button>
      {scene && (
        <button type="button" className="link danger" onClick={() => confirm(true)}>
          Eliminar escena
        </button>
      )}
    </form>
  )
}
function Connect({ connect }) {
  const [busy, set] = useState(false),
    [error, fail] = useState('')
  const isHA = location.pathname.startsWith('/local/')
  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault()
        const { url, token } = e.target
        set(true)
        fail('')
        try {
          await connect(url.value.trim(), token.value.trim())
        } catch (err) {
          fail(err.message)
          set(false)
        }
      }}
    >
      <p>
        Vincula primero tus aparatos en Home Assistant. Verás aquí las entidades compatibles y sus
        habitaciones.
      </p>
      <label>
        Dirección de tu servidor
        <input
          name="url"
          type="url"
          defaultValue={get('url', isHA ? location.origin : '')}
          placeholder="https://tu-casa.example.com"
          required
        />
      </label>
      <label>
        Token de acceso de larga duración
        <input
          name="token"
          autoComplete="off"
          type="password"
          placeholder="Pega el token de Home Assistant"
          required
        />
      </label>
      <small>
        Crea el token en Perfil → Seguridad. Úsalo solo con tu propio servidor. Se envía directamente a Home
        Assistant y tendrás que introducirlo de nuevo al recargar.
      </small>
      <details>
        <summary>Conexión local y compatibilidad</summary>
        <p>
          Conecta el móvil a la red de tu hogar y escribe la dirección de Home Assistant.
          Usa HTTPS siempre que sea posible. HTTP solo se admite para redes locales de confianza y deja el tráfico sin cifrar.
        </p>
        <p>Configura los equipos en Home Assistant. Los controles disponibles dependen del modelo y la integración.</p>
      </details>
      {error && (
        <p role="alert" className="danger">
          {error}
        </p>
      )}
      <button className="dark" disabled={busy}>
        {busy ? 'Conectando…' : 'Conectar'}
      </button>
    </form>
  )
}
function Root(){
  const [mode,change]=useState(window.NidoDirect && location.hostname==='nido.invalid'?'direct':'browser')
  if(mode==='direct')return <Direct Dialog={Dialog} example={ha=>change(ha?'ha':'demo')}/>
  return <App homeDirect={mode==='browser'?null:()=>change('direct')} linkServer={mode==='ha'}/>
}
createRoot(document.getElementById('root')).render(<Root />)
