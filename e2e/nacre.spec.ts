import { expect, test, type Page } from '@playwright/test'

// Faux lecteur et fausse API : les tests ne dépendent pas de YouTube.
const FAKE_PLAYER = `
  window.calls = []
  window.YT = { Player: class {
    constructor(el, o) {
      window.fake = this; this.time = o.playerVars.start; this.o = o
      this.f = document.createElement('iframe'); this.f.title = 'Lecteur ' + o.videoId; el.replaceWith(this.f)
      setTimeout(() => {
        if (o.videoId === 'interdite01') return o.events.onError({ data: 150 })
        o.events.onReady(); o.events.onStateChange({ data: 1 })
      })
    }
    getCurrentTime() { return this.time }
    getDuration() { return 600 }
    setPlaybackRate(r) { window.calls.push(r) }
    destroy() { this.f.remove() }
  } }
  window.onYouTubeIframeAPIReady()
`

const resource = (id: string, title: string, duration: string, channel = 'Atelier') => ({
  id,
  snippet: {
    title,
    channelId: `UC-${channel}`,
    channelTitle: channel,
    publishedAt: '2026-06-01T00:00:00Z',
    thumbnails: { high: { url: `https://i.ytimg.com/vi/${id}/hq.jpg` } },
  },
  contentDetails: { duration },
  statistics: { viewCount: '12345' },
  status: { embeddable: id !== 'interdite01' },
})

const VIDEOS = [
  resource('longue00001', 'Restaurer une vieille radio', 'PT10M'),
  resource('courte00001', 'Astuce en 40 secondes', 'PT40S', 'Rapide'),
  resource('grande00001', 'La radio de A à Z', 'PT30M', 'Grande'),
  resource('interdite01', 'Vidéo réservée à YouTube', 'PT8M'),
]

async function setUp(page: Page, { key = 'cle-de-test', status = 200, error = {} as object } = {}) {
  const searches: URLSearchParams[] = []
  await page.route('https://www.youtube.com/iframe_api', (route) =>
    route.fulfill({ contentType: 'text/javascript', body: FAKE_PLAYER }),
  )
  await page.route('https://i.ytimg.com/**', (route) =>
    route.fulfill({ contentType: 'image/svg+xml', body: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 4 3"><rect width="4" height="3" fill="#7788aa"/></svg>' }),
  )
  await page.route('https://www.googleapis.com/youtube/v3/**', (route) => {
    const url = new URL(route.request().url())
    if (status !== 200) return route.fulfill({ status, json: error })
    if (url.pathname.endsWith('/search')) {
      searches.push(url.searchParams)
      return route.fulfill({ json: { items: VIDEOS.map(({ id }) => ({ id: { videoId: id } })) } })
    }
    if (url.pathname.endsWith('/channels')) {
      return route.fulfill({
        json: { items: [{ id: 'UC-Atelier', statistics: { subscriberCount: '5000' } }, { id: 'UC-Grande', statistics: { subscriberCount: '2000000' } }] },
      })
    }
    if (url.pathname.endsWith('/playlistItems')) {
      if (url.searchParams.get('playlistId') !== 'UU-Atelier') return route.fulfill({ status: 404, json: {} })
      return route.fulfill({ json: { items: VIDEOS.filter(({ snippet }) => snippet.channelTitle === 'Atelier').map(({ id }) => ({ contentDetails: { videoId: id } })) } })
    }
    const ids = url.searchParams.get('id')?.split(',') ?? []
    return route.fulfill({ json: { items: VIDEOS.filter(({ id }) => ids.includes(id)) } })
  })
  await page.goto('/')
  if (key) {
    await page.evaluate((value) => localStorage.setItem('nacre.key', JSON.stringify(value)), key)
    await page.reload()
  }
  return searches
}

async function search(page: Page, text: string) {
  await page.getByRole('searchbox').fill(text)
  await page.getByRole('button', { name: 'Rechercher' }).click()
}

test('rechercher, ouvrir, lire, puis reprendre', async ({ page }) => {
  const searches = await setUp(page)
  await search(page, 'radio')
  await expect(page.getByRole('article')).toHaveCount(3)
  await expect(page.getByText('Astuce en 40 secondes')).toHaveCount(0)
  await expect(page.getByText('1 vidéo courte masquée.')).toBeVisible()

  await page.getByRole('link', { name: 'Restaurer une vieille radio' }).click()
  await expect(page.locator('.stage')).toHaveAttribute('data-status', 'playing')
  await page.getByText('1,5×').click()
  expect(await page.evaluate('window.calls.at(-1)')).toBe(1.5)
  await page.evaluate('window.fake.time = 125')

  await page.getByRole('button', { name: 'Retour' }).click()
  await expect(page.getByRole('article')).toHaveCount(3)
  expect(searches.map((params) => params.get('q'))).toEqual(['radio']) // le retour utilise le cache

  await page.getByRole('link', { name: 'Restaurer une vieille radio' }).click()
  await expect(page.getByText('Reprise à 2:05')).toBeVisible()
  expect(await page.evaluate('window.fake.o.playerVars.start')).toBe(125)
})

test('la file propose la suite et se vide à la fin d’une vidéo', async ({ page }) => {
  await setUp(page)
  await search(page, 'radio')
  await page.getByRole('button', { name: /Ajouter « Restaurer/ }).click()
  await page.getByRole('button', { name: /Ajouter « Vidéo réservée/ }).click()
  await page.getByRole('link', { name: 'À regarder' }).click()
  await page.getByRole('link', { name: 'Restaurer une vieille radio' }).click()
  await expect(page.locator('.stage')).toHaveAttribute('data-status', 'playing')
  await page.evaluate('window.fake.o.events.onStateChange({ data: 0 })')
  await expect(page.getByText('C’est fini. Ensuite :')).toBeVisible()
  await page.getByRole('link', { name: /Vidéo réservée/ }).click()
  await expect(page.getByRole('alert').getByRole('link', { name: 'Ouvrir dans YouTube' })).toHaveAttribute('href', /interdite01/)
  await page.goto('/#/a-regarder')
  await expect(page.getByRole('article')).toHaveCount(1)
})

test('une chaîne autorisée garde ses vidéos courtes', async ({ page }) => {
  await setUp(page)
  await page.goto('/#/video/courte00001')
  await page.getByRole('button', { name: /Toujours montrer/ }).click()
  await page.goto('/#/')
  await search(page, 'radio')
  await expect(page.getByRole('article')).toHaveCount(4)
})

test('sans clé, l’app guide vers les réglages et enregistre une clé valide', async ({ page }) => {
  await setUp(page, { key: '' })
  await page.getByRole('link', { name: 'Ajouter ma clé' }).click()
  await page.getByLabel('Clé YouTube').fill('nouvelle-cle')
  await page.getByRole('button', { name: 'Vérifier et enregistrer' }).click()
  await expect(page.getByText('Ta clé marche.')).toBeVisible()
  const download = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Exporter' }).click()
  expect((await download).suggestedFilename()).toMatch(/^nacre-.*\.json$/)
})

test('le quota atteint est expliqué', async ({ page }) => {
  await setUp(page, { status: 403, error: { error: { errors: [{ reason: 'quotaExceeded' }] } } })
  await search(page, 'radio')
  await expect(page.getByRole('alert')).toContainText('quota YouTube du jour est atteint')
})

test('filtrer, enregistrer la recherche, puis masquer une chaîne', async ({ page }) => {
  const searches = await setUp(page)
  await search(page, 'radio')
  await expect(page.getByRole('article')).toHaveCount(3)

  // Filtre gratuit : aucune nouvelle recherche.
  await page.getByRole('button', { name: 'Filtres' }).click()
  await page.getByLabel('Abonnés de la chaîne, Maximum').selectOption('100000')
  await expect(page.getByText('Sans coût pour ton quota.')).toBeVisible()
  await page.getByRole('button', { name: 'Appliquer' }).click()
  await expect(page.getByRole('article')).toHaveCount(2)
  await expect(page.getByText('1 vidéo écartée par tes filtres.')).toBeVisible()
  expect(searches).toHaveLength(1)

  // Filtre YouTube : une recherche de plus.
  await page.getByRole('button', { name: 'Filtres (1)' }).click()
  await page.getByLabel('Durée').selectOption('moyenne')
  await expect(page.getByText('Ces changements utilisent 1 recherche.')).toBeVisible()
  if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/filtres.png` })
  await page.getByRole('button', { name: 'Appliquer' }).click()
  await expect(page.getByRole('button', { name: 'Filtres (2)' })).toBeVisible()
  await expect(page.getByRole('article')).toHaveCount(2)
  expect(searches).toHaveLength(2)
  expect(searches[1]?.get('videoDuration')).toBe('medium')

  await page.getByRole('button', { name: 'Enregistrer' }).click()
  await page.getByRole('link', { name: 'Nacre' }).click()
  await page.getByRole('link', { name: 'radio · 2 filtres' }).click()
  await expect(page.getByRole('article')).toHaveCount(2)
  expect(searches).toHaveLength(2)

  await page.getByRole('button', { name: 'Masquer la chaîne Atelier' }).first().click()
  await expect(page.getByRole('article')).toHaveCount(0)
  await page.getByRole('button', { name: 'Annuler' }).click()
  await expect(page.getByRole('article')).toHaveCount(2)
})

test('créer un thème, lire les raisons et ajuster les suggestions', async ({ page }) => {
  const searches = await setUp(page)
  await page.getByRole('link', { name: 'Découvrir' }).click()
  await page.getByRole('link', { name: 'Créer mon premier thème' }).click()
  await page.getByRole('button', { name: 'Atelier' }).click()
  await page.getByLabel('Mots-clés').fill('radio ancienne, tourne-disque')
  await page.getByRole('button', { name: 'Créer le thème' }).click()

  // Seule la petite chaîne lisible reste : ni la grande, ni la courte, ni la non intégrable.
  await expect(page.getByRole('article')).toHaveCount(1)
  await expect(page.getByText(/Pourquoi : trouvée avec « radio ancienne », petite chaîne \(5\sk abonnés\)/)).toBeVisible()
  expect(searches.map((params) => params.get('q'))).toEqual(['radio ancienne', 'tourne-disque'])
  if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/theme.png` })

  await page.getByRole('button', { name: /^Plus comme/ }).click()
  await expect(page.getByRole('button', { name: /^Plus comme/ })).toHaveAttribute('aria-pressed', 'true')
  await page.getByRole('button', { name: /^Moins comme/ }).click()
  await expect(page.getByRole('article')).toHaveCount(0)
  await page.getByRole('button', { name: 'Annuler' }).click()
  await expect(page.getByRole('article')).toHaveCount(1)

  await page.getByRole('button', { name: /Plus d’idées/ }).click()
  await expect.poll(() => searches.length).toBe(3)
  await page.reload()
  await expect(page.getByRole('article')).toHaveCount(1)
  expect(searches).toHaveLength(3)

  await page.getByRole('link', { name: /Modifier/ }).click()
  if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/theme-form.png` })
  await page.getByRole('button', { name: 'Supprimer ce thème' }).click()
  await expect(page.getByRole('link', { name: 'Créer mon premier thème' })).toBeVisible()
})

test('suivre une chaîne sans compte Google', async ({ page }) => {
  await setUp(page)
  await page.goto('/#/video/longue00001')
  await page.getByRole('button', { name: 'Suivre la chaîne' }).click()
  await page.goto('/#/video/grande00001')
  await page.getByRole('button', { name: 'Suivre la chaîne' }).click()
  await page.goto('/#/abonnements')
  // La chaîne « Grande » renvoie une erreur 404 : l'autre doit rester visible.
  await expect(page.getByRole('article')).toHaveCount(2)
  await page.getByText('Chaînes suivies (2)').click()
  await page.getByRole('button', { name: 'Ne plus suivre Grande' }).click()
  await expect(page.getByText('Chaînes suivies (1)')).toBeVisible()
})

test('rien ne déborde en portrait ni en paysage', async ({ page }) => {
  await setUp(page)
  await search(page, 'radio')
  for (const size of [{ width: 820, height: 1180 }, { width: 1180, height: 820 }, { width: 1133, height: 744 }, { width: 390, height: 800 }]) {
    await page.setViewportSize(size)
    for (const hash of ['#/', '#/abonnements', '#/recherche/radio', '#/video/longue00001', '#/decouvrir/nouveau/modifier', '#/reglages']) {
      await page.evaluate((next) => (location.hash = next), hash)
      await expect(page.locator('main')).toBeVisible()
      expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), `${hash} ${size.width}`).toBeLessThanOrEqual(0)
      if (process.env.SHOTS) await page.waitForTimeout(350)
      if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/${size.width}-${hash.split('/')[1] || 'accueil'}.png` })
    }
  }
})

test('l’app s’ouvre hors ligne et le dit', async ({ page, context }) => {
  await setUp(page)
  await search(page, 'radio')
  await page.getByRole('button', { name: /Ajouter « Restaurer/ }).click()
  await expect.poll(() => page.evaluate(async () => (await caches.keys()).length)).toBe(1)
  await expect
    .poll(() => page.evaluate(async () => (await (await caches.open((await caches.keys())[0] ?? '')).keys()).length))
    .toBeGreaterThan(6)
  await context.setOffline(true)
  await page.goto('/#/a-regarder')
  await page.reload()
  await expect(page.getByText('Tu es hors ligne.')).toBeVisible()
  await expect(page.getByRole('article')).toHaveCount(1)
})
