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
  page.setDefaultTimeout(3000)
  await page.addInitScript(() => {
    window.calls = []
    window.NidoDirect = {
      request(id, action, raw) {
        window.calls.push([action, JSON.parse(raw)])
        let result = null
        if (action === 'find')
          result = [
            { name: 'Posible TV Samsung', ip: '192.168.0.4', kind: 'tv' },
            { kind: 'lan', ip: '192.168.0.5', name: 'Govee Luz' },
          ]
        if (action === 'link')
          result = [
            {
              name: 'Luz de prueba',
              sku: 'TEST',
              device: 'test',
              kind: 'cloud',
              support: { powerSwitch: 'on_off' },
            },
          ]
        if (action === 'pick') result = { name: 'Aplicación de prueba', pkg: 'test', kind: 'app' }
        setTimeout(() => window.nidoReply(id, JSON.stringify(result), ''), 20)
      },
    }
  })
  await page.route('http://nido.invalid/', (r) =>
    r.fulfill({ path: 'Nido.html', contentType: 'text/html; charset=utf-8' }),
  )
  await page.goto('http://nido.invalid/')
  const click = async (name) => page.getByRole('button', { name }).first().click()
  const close = () => click('Cerrar')
  const shot = async (n) => page.screenshot({ path: 'scratch/' + n + '.png' })
  await page.getByText('Mis dispositivos').waitFor()
  for (const width of [320, 360, 768, 1280, 390]) {
    await page.setViewportSize({ width, height: 844 })
    assert.equal(await page.evaluate(() => document.body.scrollWidth), width)
  }
  await shot('direct')
  await click('Buscar en mi wifi')
  await click('Posible TV Samsung')
  await page.getByText('Mando vinculado').waitFor()
  await shot('remote')
  await click('Vol +')
  await page.getByText('Orden enviada').waitFor()
  assert.equal(await page.evaluate(() => window.calls.at(-1)[1].key), 'VOLUP')
  await close()
  await click('Buscar en mi wifi')
  await click('Govee Luz')
  await click('Encender')
  await page.getByText('Orden enviada').waitFor()
  assert.equal(await page.evaluate(() => window.calls.at(-1)[1].n), 1)
  await close()
  await page.reload()
  await page.waitForSelector('.tile')
  assert.equal(await page.locator('.tile').count(), 2)
  await shot('direct-home')
  await click('Añadir')
  await click('Govee Home')
  await click('Introducir clave API')
  await click('Luz de prueba')
  await click('Apagar')
  await page.getByText('Orden enviada').waitFor()
  assert.equal(await page.evaluate(() => window.calls.at(-1)[0]), 'cloud')
  await close()
  await click('Añadir')
  await click('Añadir acceso')
  await click('Aplicación de prueba')
  await page.locator('dialog').getByRole('button', { name: 'Abrir aplicación' }).click()
  await close()
  await click('Ajustes')
  await click('Home Assistant')
  await page.locator('[name=token]').waitFor()
  await close()
  await click('Volver a control directo')
  await page.getByText('Mis dispositivos').waitFor()
  assert.deepEqual(errors, [])
  console.log('OK · TV, luces, accesos, persistencia y modo opcional')
} finally {
  await browser.close()
}
