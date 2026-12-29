import React, { useEffect, useState } from 'react'
import { Download } from 'lucide-react'

export function useUpdate() {
  const [update, set] = useState(null)
  useEffect(() => {
    if (location.hostname !== 'nido.invalid') return
    const refresh = () => {
      const data = window.nidoUpdate
      set(/^v[1-9]\d{0,2}\.\d{1,3}\.\d{1,3}$/.test(data?.tag) ? data : null)
    }
    window.addEventListener('nido-update', refresh)
    refresh()
    return () => window.removeEventListener('nido-update', refresh)
  }, [])
  return update
}

export function UpdateNotice({ update, later }) {
  return (
    <aside className={'update-notice' + (later ? ' floating' : '')} role="status">
      <div className="update-summary">
        <span><Download size={21} /></span>
        <div>
          <strong>Nueva versión de Nido</strong>
          <small>{update.busy ? 'Descargando y verificando…' : 'Versión ' + update.tag.slice(1) + ' disponible'}</small>
        </div>
      </div>
      <div className="update-actions">
        {update.busy ? <progress aria-label="Actualizando Nido" /> :
          <a href={'nido://install/' + update.tag}>Instalar actualización</a>}
        {later && <button onClick={later}>Más tarde</button>}
      </div>
    </aside>
  )
}
