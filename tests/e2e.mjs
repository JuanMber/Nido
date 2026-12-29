import { mkdirSync } from 'node:fs'
mkdirSync('scratch', { recursive: true })
import { chromium } from 'playwright'
import assert from 'node:assert/strict'
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM || '/usr/bin/chromium',
  args: ['--no-sandbox'],
})
try {
  const page = await browser.newPage()
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text())
  })
  page.setDefaultTimeout(3000)
  const btn = (name, role = 'button') => page.getByRole(role, { name, exact: true }).first()
  const click = async (name, role) => {
    console.log(name)
    await btn(name, role).click()
  }
  const dialog = page.locator('dialog')
  const url = process.argv[2] || 'http://localhost:3000/'
  if (url.endsWith('Nido.html'))
    await page.route(url, (r) => r.fulfill({ path: 'Nido.html', contentType: 'text/html; charset=utf-8' }))
  await page.goto(url)
  await page.waitForSelector('.card')
  for (const width of [320, 360, 390, 600, 700, 765, 851, 925, 1024, 1101, 1175, 1250, 1366, 1440, 1920]) {
    await page.setViewportSize({ width, height: width > 900 ? 768 : 812 })
    const overflow = await page.evaluate(() =>
      [document.body, ...document.querySelectorAll('.card,header,.quick b,.card-foot,.rooms button')]
        .filter((e) => e.scrollWidth > e.clientWidth + 1)
        .map((e) => [e.tagName, e.className, e.innerText.slice(0, 30), e.scrollWidth - e.clientWidth]),
    )
    assert.deepEqual(overflow, [], String(width) + ' px')
    if ([1366, 390].includes(width)) await page.screenshot({ path: 'scratch/check' + width + '.png' })
  }
  await page.setViewportSize({ width: 390, height: 844 })
  await click('Salón')
  assert.equal(await page.locator('.card').count(), 5)
  await click('Todos')
  assert.equal(await page.getByText('Termostato', { exact: true }).count(), 0)
  assert.equal(await page.getByText('Climatizador', { exact: true }).count(), 0)
  await click('Abrir Enchufe de pie · Salón')
  await dialog.getByText('Hogar · Salón').waitFor()
  await click('Cerrar')
  await click('Lámpara · Salón', 'switch')
  assert.equal(await btn('Lámpara · Salón', 'switch').getAttribute('aria-checked'), 'false')
  await click('Modo cine')
  await page.reload()
  await page.waitForSelector('.slider')
  assert.equal(await btn('Brillo · Lámpara', 'slider').inputValue(), '15')
  await btn('Brillo · Lámpara', 'slider').press('ArrowRight')
  assert.equal(await btn('Brillo · Lámpara', 'slider').inputValue(), '16')
  await click('Iniciar limpieza')
  await click('Pausar limpieza')
  await click('Abrir Robot aspirador · Cocina')
  await click('Volver a la base')
  await click('Cerrar')
  await click('Abrir Televisión · Salón')
  await dialog.getByText('TV de ejemplo', { exact: true }).waitFor()
  await click('Silenciar')
  await click('Activar sonido')
  await click('Canal siguiente')
  await dialog.getByText('Canal 2', { exact: true }).waitFor()
  await click('Canal anterior')
  await dialog.locator('select').selectOption({ label: 'HDMI 1' })
  await click('Favorito')
  await click('Cerrar')
  await click('Filtrar')
  await dialog.locator('input').check()
  await click('Aplicar filtros')
  assert.equal(await page.locator('.card').count(), 1)
  await click('Dispositivos')
  await page.locator('.search input').fill('tv de ejemplo')
  assert.equal(await page.locator('.card').count(), 1)
  await click('Añadir')
  await page.getByText('Añadir dispositivo de prueba').click()
  await dialog.locator('[name=name]').fill('Mi luz')
  await click('Guardar')
  await page.locator('.search input').fill('Mi luz')
  assert.equal(await page.locator('.card').count(), 1)
  await click('Escenas')
  await click('Nueva escena')
  await dialog.locator('[name=title]').fill('Prueba')
  await dialog.locator('select').first().selectOption('off')
  await click('Guardar escena')
  await click('Activar')
  await click('Actividad')
  await page.getByText('Escena · Prueba').first().waitFor()
  await click('Inicio')
  const calls = []
  let socket
  await page.routeWebSocket('wss://ha.example.org/api/websocket', (ws) => {
    socket = ws
    const send = (o) => ws.send(JSON.stringify(o))
    const lamp = {
      entity_id: 'light.casa',
      state: 'off',
      attributes: { friendly_name: 'Prueba HA', supported_color_modes: ['brightness'] },
    }
    send({ type: 'auth_required' })
    ws.onMessage((t) => {
      const msg = JSON.parse(t)
      if (msg.type === 'auth')
        return send({ type: msg.access_token === 'dummy-token' ? 'auth_ok' : 'auth_invalid' })
      if (msg.type === 'call_service') {
        calls.push(msg)
        send({
          type: 'event',
          event: {
            event_type: 'state_changed',
            data: { entity_id: lamp.entity_id, new_state: { ...lamp, state: 'on' } },
          },
        })
      }
      send({ type: 'result', id: msg.id, success: true, result: msg.type === 'get_states' ? [lamp] : [] })
    })
  })
  await click('Modo demo')
  await dialog.locator('[name=url]').fill('https://ha.example.org')
  await dialog.locator('[name=token]').fill('dummy-token')
  await click('Conectar')
  await click('Prueba HA · Sin asignar', 'switch')
  assert.equal(calls.length, 0)
  await click('Enviar orden')
  await page.waitForSelector('[role=switch][aria-checked=true]')
  assert.equal(calls.length, 1)
  assert.equal(calls[0].target.entity_id, 'light.casa')
  assert.equal(calls[0].service, 'turn_on')
  assert.equal(await page.evaluate(() => JSON.stringify(localStorage).includes('dummy-token')), false)
  await socket.close()
  await click('Volver a la demo')
  await btn('Modo demo').waitFor()
  await page.route('http://nido.invalid/', (route) =>
    route.fulfill({ path: 'Nido.html', contentType: 'text/html; charset=utf-8' }),
  )
  await page.goto('http://nido.invalid/')
  await click('Ajustes')
  const updates = dialog.getByRole('link', { name: /Actualizaciones/ })
  await updates.waitFor()
  assert.equal(await updates.getAttribute('href'), 'nido://updates')
  await page.screenshot({ path: 'scratch/updates.png' })
  await click('Cerrar')
  const update = (tag, busy = false) => page.evaluate(({tag, busy}) => {
    window.nidoUpdate = tag ? {tag, busy} : null
    window.dispatchEvent(new Event('nido-update'))
  }, {tag, busy})
  const notice = page.locator('.update-notice.floating')
  const install = page.getByRole('link', {name:'Instalar actualización'})
  await update('v1.1.1')
  await notice.waitFor()
  assert.equal(await install.getAttribute('href'), 'nido://install/v1.1.1')
  for (const width of [320, 360, 390, 768, 1024]) {
    await page.setViewportSize({width,height:844})
    assert(await notice.evaluate(el => el.scrollWidth <= el.clientWidth && el.getBoundingClientRect().bottom <= innerHeight))
    if (width === 390) await page.screenshot({path:'scratch/aviso.png'})
  }
  await page.setViewportSize({width:390,height:844})
  await click('Más tarde')
  await update('v1.1.1')
  await notice.waitFor({state:'hidden'})
  await click('Notificaciones')
  assert.equal(await install.getAttribute('href'), 'nido://install/v1.1.1')
  await update('v1.1.1',true)
  await dialog.getByRole('progressbar').waitFor()
  assert.equal(await install.count(),0)
  await click('Cerrar')
  await update('v1.1.2')
  await notice.waitFor()
  assert.equal(await install.getAttribute('href'), 'nido://install/v1.1.2')
  await update(null)
  await notice.waitFor({state:'hidden'})
  assert.deepEqual(errors, [])
  console.log('OK')
} finally {
  await browser.close()
}
