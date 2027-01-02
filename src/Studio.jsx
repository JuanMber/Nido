import React from 'react'
import seal from './assets/astravon.svg'

export function Studio() {
  return (
    <a className="astravon-studio" href="https://astravonstudio.com/"
       target={window.NidoDirect ? '_self' : '_blank'} rel="noopener noreferrer"
       aria-label="Visitar Astravon Studio en el navegador">
      <img src={seal} width="168" height="52" alt="Astravon Studio" />
    </a>
  )
}
