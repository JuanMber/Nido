import { Studio } from './Studio'
import React, { useState } from 'react'
import {
  Bell,
  Settings,
  Wifi,
  ChevronRight,
  Tv,
  Lightbulb,
  Plus,
  AppWindow,
  ArrowUpRight,
  RefreshCw,
  Power,
  ArrowLeft,
  House,
  VolumeX,
  ChevronLeft,
  ChevronUp,
  ChevronDown,
  Play,
  Pause,
  Cloud,
  Router,
} from 'lucide-react'
import logo from './assets/logo.svg'
import tvPic from './assets/item2.webp'
import lamp from './assets/item1.webp'
import { get, put } from './data'
import { useUpdate, UpdateNotice } from './update'
import './direct.css'

let serial = 0
const calls = new Map()
window.nidoReply = (id, body, error) => {
  const call = calls.get(id)
  if (!call) return
  calls.delete(id)
  if (error) call.reject(new Error(error))
  else call.resolve(JSON.parse(body))
}
function run(action, data = {}) {
  return new Promise((resolve, reject) => {
    const id = ++serial
    calls.set(id, { resolve, reject })
    window.NidoDirect.request(id, action, JSON.stringify(data))
  })
}
const title = {
  add: 'Añadir dispositivo',
  find: 'Buscar en mi wifi',
  pair: 'Conectar por IP',
  settings: 'Ajustes',
  updates: 'Notificaciones',
  govee: 'Govee Home',
  remove: 'Eliminar de Nido',
  unlink: 'Desvincular Govee',
}
const identify = (d) => d.kind + ':' + (d.ip || d.device || d.pkg)
const label = { tv: 'Mando wifi', lan: 'Luz wifi', cloud: 'Govee · Internet', app: 'Abrir aplicación' }
function Option({ icon: Icon, name, note, onClick }) {
  return (
    <button className="option" onClick={onClick}>
      <Icon />
      <div>
        {name}
        <small>{note}</small>
      </div>
      <ChevronRight />
    </button>
  )
}
export function Direct({ Dialog, example }) {
  const [items, set] = useState(() => get('devices.local', [])),
    [view, show] = useState(''),
    [selected, select] = useState(null)
  const [found, results] = useState(null),
    [busy, wait] = useState(''),
    [message, say] = useState(''),
    [error, fail] = useState('')
  const [linked, link] = useState(() => get('govee.linked', false)),
    [postponed, later] = useState(null)
  const update = useUpdate()
  function save(list) {
    put('devices.local', list)
    set(list)
  }
  function go(v) {
    if (busy) return
    show(v)
    say('')
    fail('')
  }
  function store(d) {
    save([d, ...items.filter((i) => identify(i) !== identify(d))])
    select(d)
    show(d.kind === 'app' ? '' : 'control')
  }
  async function task(text, fn) {
    if (busy) return
    wait(text)
    say('')
    fail('')
    try {
      await fn()
    } catch (e) {
      fail(e.message)
    } finally {
      wait('')
    }
  }
  function scan() {
    go('find')
    results(null)
    task('Buscando durante unos segundos…', async () => results(await run('find')))
  }
  function pair(d) {
    if (d.kind === 'lan') {
      store(d)
      return
    }
    task('Acepta «Nido» en la pantalla de la TV…', async () => {
      await run('tv', d)
      store({ ...d, name: 'TV Samsung' })
      say('Mando vinculado')
    })
  }
  function account(action) {
    task('Consultando Govee…', async () => {
      const devices = await run(action)
      if (!devices) return
      save([...items.filter((x) => x.kind !== 'cloud'), ...devices])
      link(true)
      put('govee.linked', true)
      if (devices.length) show('')
      say(
        devices.length
          ? 'Luces añadidas · ' + devices.length
          : 'Govee no ha devuelto luces compatibles para esta cuenta.',
      )
    })
  }
  const status =
    busy || error || message ? (
      <div className={'direct-status ' + (error ? 'error' : '')} role="status">
        {busy || error || message}
      </div>
    ) : null
  const d = selected
  const govee = (
    <Option
      icon={Cloud}
      name="Govee Home"
      note={linked ? 'Gestionar luces vinculadas' : 'Vincular luces con una clave API'}
      onClick={() => go('govee')}
    />
  )
  const add = (
    <>
      {view && (
        <Option
          icon={Wifi}
          name="Buscar en mi wifi"
          note="Televisores Samsung y luces Govee"
          onClick={scan}
        />
      )}
      <Option
        icon={Router}
        name="Conectar por IP"
        note="Si conoces la dirección del aparato"
        onClick={() => go('pair')}
      />
      {govee}
      <Option
        icon={AppWindow}
        name="Añadir acceso a una app"
        note="Abrir el mando original desde Nido"
        onClick={() =>
          task('Elige una aplicación…', async () => {
            const app = await run('pick')
            if (app) store(app)
          })
        }
      />
    </>
  )
  return (
    <div className="direct">
      <header className="wrap">
        <div className="brand row">
          <img src={logo} alt="" />
          Nido
        </div>
        <div className="row tools">
          <button className="round" aria-label="Notificaciones" onClick={() => go('updates')}>
            <Bell />
            {update && <i />}
          </button>
          <button className="round" aria-label="Ajustes" onClick={() => go('settings')}>
            <Settings />
          </button>
        </div>
      </header>
      {update && !view && postponed !== update.tag && (
        <UpdateNotice update={update} later={() => later(update.tag)} />
      )}
      <main className="wrap">
        <section className="local-hero">
          <small>CONTROL DIRECTO</small>
          <h1>Mi hogar</h1>
          <button className="dark" onClick={scan}>
            <Wifi size={18} /> Buscar en mi wifi
          </button>
        </section>
        <div className="row heading">
          <h2>Mis dispositivos</h2>
          <button className="round dark" aria-label="Añadir" onClick={() => go('add')}>
            <Plus />
          </button>
        </div>
        {!view && status}
        {!items.length ? (
          <div className="local-options">
            <p>Enciende la TV Samsung o la luz Govee y conecta el móvil a la misma red wifi.</p>
            {add}
          </div>
        ) : (
          <div className="local-grid">
            {items.map((x) => (
              <button
                key={identify(x)}
                className="tile"
                onClick={() => {
                  select(x)
                  go('control')
                }}
              >
                <b>{x.name}</b>
                <small>{label[x.kind]}</small>
                {x.kind === 'app' ? (
                  <AppWindow size={46} />
                ) : (
                  <img src={x.kind === 'tv' ? tvPic : lamp} alt="" />
                )}
                <small>{x.ip || x.sku || 'Acceso directo'}</small>
              </button>
            ))}
          </div>
        )}
        <button className="local-demo" onClick={() => example(false)}>
          Explorar la casa de ejemplo <ChevronRight size={16} />
        </button>
        <Studio />
      </main>
      {view && (
        <Dialog title={title[view] || d?.name || 'Nido'} back={() => go('')}>
          {view === 'settings' && (
            <>
              <a className="option" href="nido://updates">
                <RefreshCw />
                Actualizaciones
                <ChevronRight />
              </a>
              {govee}
              <Option
                icon={House}
                name="Casa de ejemplo"
                note="Practicar con dispositivos ficticios"
                onClick={() => example(false)}
              />
              <Option
                icon={Router}
                name="Home Assistant"
                note="Opcional · Para quien tenga un servidor"
                onClick={() => example(true)}
              />
              <p>
                Los mandos y accesos se guardan en este móvil. Las aplicaciones externas conservan sus propios
                permisos.
              </p>
              <Studio />
            </>
          )}
          {view === 'updates' && (
            <>
              {update ? <UpdateNotice update={update} /> : <p>No hay avisos pendientes.</p>}
              <a className="option" href="nido://updates">
                <RefreshCw />
                Buscar actualizaciones
                <ChevronRight />
              </a>
            </>
          )}
          {view === 'add' && add}
          {view === 'find' && (
            <>
              {found?.map((x) => (
                <Option
                  key={identify(x)}
                  icon={x.kind === 'tv' ? Tv : Lightbulb}
                  name={x.name}
                  note={x.ip}
                  onClick={() => pair(x)}
                />
              ))}
              {!busy && (
                <>
                  <p>
                    {found?.length
                      ? 'Selecciona solo aparatos de tu casa.'
                      : 'No se han detectado equipos compatibles.'}{' '}
                    Para Govee activa «Control LAN» si aparece en los ajustes de la luz.
                  </p>
                  <button className="dark" onClick={scan}>
                    Volver a buscar
                  </button>
                  <button className="secondary" onClick={() => go('pair')}>
                    Conectar por IP
                  </button>
                  {govee}
                </>
              )}
            </>
          )}
          {view === 'pair' && (
            <form
              onSubmit={(e) => {
                e.preventDefault()
                const { ip, kind } = e.target.elements
                pair({
                  ip: ip.value.trim(),
                  kind: kind.value,
                  name: kind.value === 'tv' ? 'TV Samsung' : 'Luz Govee',
                })
              }}
            >
              <label>
                Tipo de aparato
                <select name="kind">
                  <option value="tv">Televisor Samsung</option>
                  <option value="lan">Luz Govee con control LAN</option>
                </select>
              </label>
              <label>
                Dirección IP local
                <input
                  name="ip"
                  placeholder="192.168.1.25"
                  required
                  pattern="(10|192[.]168|172[.](1[6-9]|2[0-9]|3[01]))[.][0-9.]+"
                />
              </label>
              <small>
                En Samsung consulta Red → Estado de red → Configuración IP. Acepta Nido en el televisor. Para
                Govee se guarda el mando sin comprobar la respuesta.
              </small>
              <button className="dark" disabled={!!busy}>
                Añadir mando
              </button>
            </form>
          )}
          {view === 'govee' && (
            <>
              <p>
                En Govee Home busca «Solicitar clave API» en Perfil → Ajustes. Se necesita conexión a
                Internet. Si tu luz admite control LAN, puedes usarla sin clave desde «Buscar en mi wifi».
              </p>
              {linked && (
                <button className="dark" onClick={() => account('list')}>
                  Actualizar luces
                </button>
              )}
              <button className={linked ? 'secondary' : 'dark'} onClick={() => account('link')}>
                {linked ? 'Cambiar clave' : 'Introducir clave API'}
              </button>
              {linked && (
                <button className="secondary" onClick={() => go('unlink')}>
                  Desvincular Govee
                </button>
              )}
            </>
          )}
          {view === 'unlink' && (
            <>
              <p>Se borrarán la clave y los mandos de esta cuenta en el móvil.</p>
              <button
                className="dark"
                onClick={() =>
                  task('Eliminando…', async () => {
                    await run('unlink')
                    link(false)
                    put('govee.linked', false)
                    save(items.filter((x) => x.kind !== 'cloud'))
                    show('')
                  })
                }
              >
                Eliminar vínculo
              </button>
            </>
          )}
          {view === 'control' && (
            <>
              <small>
                {label[d.kind]} · {d.ip || d.sku || d.name}
              </small>
              {d.kind === 'app' ? (
                <button className="dark" onClick={() => task('Abriendo…', () => run('open', d))}>
                  Abrir aplicación <ArrowUpRight />
                </button>
              ) : (
                <Control
                  device={d}
                  send={(data) =>
                    task(d.kind === 'tv' ? 'Conectando con el televisor…' : 'Enviando…', async () => {
                      await run(d.kind, { ...d, ...data })
                      say('Orden enviada')
                    })
                  }
                />
              )}
              <button className="secondary" onClick={() => go('remove')}>
                Eliminar de Nido
              </button>
            </>
          )}
          {view === 'remove' && (
            <>
              <p>¿Quitar {d.name} de este móvil?</p>
              <button
                className="dark"
                onClick={() =>
                  task('Eliminando…', async () => {
                    await run('forget', d)
                    save(items.filter((x) => identify(x) !== identify(d)))
                    show('')
                  })
                }
              >
                Eliminar
              </button>
            </>
          )}
          {status}
        </Dialog>
      )}
    </div>
  )
}

function Control({ device: d, send }) {
  const [level, set] = useState(60),
    [color, tint] = useState('#ff8833')
  if (d.kind === 'tv') {
    function key(code, text, icon) {
      return (
        <button
          key={code}
          aria-label={text}
          onClick={() => {
            if (code !== 'POWER' || confirm('¿Enviar la tecla de encendido y apagado a la TV?'))
              send({ key: code })
          }}
        >
          {icon || text}
        </button>
      )
    }
    return (
      <div className="tv-keys">
        {key('POWER', 'Encendido y apagado', <Power color="#dc4529" />)}
        {key('HOME', 'Inicio', <House />)}
        {key('SOURCE', 'Fuente')}
        {key('VOLUP', 'Vol +')}
        {key('UP', 'Arriba', <ChevronUp />)}
        {key('CHUP', 'Canal +')}
        {key('LEFT', 'Izquierda', <ChevronLeft />)}
        {key('ENTER', 'OK')}
        {key('RIGHT', 'Derecha', <ChevronRight />)}
        {key('VOLDOWN', 'Vol −')}
        {key('DOWN', 'Abajo', <ChevronDown />)}
        {key('CHDOWN', 'Canal −')}
        {key('RETURN', 'Volver', <ArrowLeft />)}
        {key('MUTE', 'Silenciar', <VolumeX />)}
        {key('EXIT', 'Salir')}
        {key('PLAY', 'Reproducir', <Play />)}
        {key('PAUSE', 'Pausar', <Pause />)}
        {key('MENU', 'Menú')}
      </div>
    )
  }
  return (
    <>
      {(!d.support || d.support.powerSwitch) && (
        <div className="row light-keys">
          {[1, 0].map((n) => (
            <button key={n} className={n ? 'dark' : 'secondary'} onClick={() => send({ cmd: 'turn', n })}>
              {n ? 'Encender' : 'Apagar'}
            </button>
          ))}
        </div>
      )}
      {(!d.support || d.support.brightness) && (
        <label>
          Brillo deseado · {level} %
          <input type="range" min="1" max="100" value={level} onChange={(e) => set(+e.target.value)} />
          <button className="secondary" onClick={() => send({ cmd: 'brightness', n: level })}>
            Aplicar brillo
          </button>
        </label>
      )}
      {(!d.support || d.support.colorRgb) && (
        <label>
          Color deseado
          <input type="color" value={color} onChange={(e) => tint(e.target.value)} />
          <button
            className="secondary"
            onClick={() => send({ cmd: 'colorwc', n: parseInt(color.slice(1), 16) })}
          >
            Aplicar color
          </button>
        </label>
      )}
      <small>Los controles indican el ajuste que vas a enviar. Comprueba el resultado en la luz.</small>
    </>
  )
}
