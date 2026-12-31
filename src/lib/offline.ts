/** Installe le service worker et met en réserve les fichiers déjà chargés par cette page. */
export async function enableOffline(): Promise<void> {
  if (!('serviceWorker' in navigator)) return
  // Le nom du script contient une empreinte : une nouvelle version crée un nouveau cache.
  const version = new URL(import.meta.url).pathname.split('/').pop() ?? 'app'
  await navigator.serviceWorker.register(`./sw.js?v=${encodeURIComponent(version)}`)
  await navigator.serviceWorker.ready
  const loaded = performance
    .getEntriesByType('resource')
    .map((entry) => entry.name)
    .filter((url) => url.startsWith(new URL('./assets/', location.href).href))
  const cache = await caches.open(`nacre-${version}`)
  await cache.addAll(['./', './logo.webp', './star.webp', './ring.webp', './blob.webp', ...new Set(loaded)])
}
