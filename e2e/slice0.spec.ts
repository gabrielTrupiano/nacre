import { expect, test } from '@playwright/test'

// Faux lecteur : le test ne dépend pas de YouTube.
const FAKE_API = `
  window.YT = { Player: class {
    constructor(el, o) {
      this.f = document.createElement('iframe'); this.f.title = o.videoId; el.replaceWith(this.f)
      setTimeout(() => o.videoId === 'interdite01' ? o.events.onError({ data: 150 }) : o.events.onReady())
    }
    destroy() { this.f.remove() }
  } }
  window.onYouTubeIframeAPIReady()
`

test.beforeEach(async ({ page }) => {
  await page.route('https://www.youtube.com/iframe_api', (route) =>
    route.fulfill({ contentType: 'text/javascript', body: FAKE_API }),
  )
  await page.goto('/')
})

test('le plein écran dans l’app couvre tout sans recréer le lecteur', async ({ page }) => {
  const card = page.getByRole('article').first()
  await expect(card.getByRole('status')).toHaveText('Prête')
  const frame = await card.locator('iframe').elementHandle()
  await card.getByRole('button', { name: 'Plein écran dans l’app' }).click()
  expect(await card.boundingBox()).toEqual({ x: 0, y: 0, width: 1180, height: 820 })
  // La vidéo 16/9 doit occuper toute la largeur en paysage.
  const stage = await card.locator('.stage').boundingBox()
  expect(stage?.width).toBe(1180)
  expect(stage?.height).toBeGreaterThanOrEqual((1180 * 9) / 16)
  await card.getByRole('button', { name: 'Quitter' }).click()
  expect(await frame?.evaluate((node) => node.isConnected)).toBe(true)
})

test('une vidéo non intégrable propose de l’ouvrir dans YouTube', async ({ page }) => {
  await page.getByLabel('Tester une vidéo').fill('https://youtu.be/interdite01')
  await page.getByRole('button', { name: 'Ajouter' }).click()
  await expect(page.getByRole('link', { name: 'Ouvrir dans YouTube' })).toHaveAttribute('href', /interdite01/)
})
