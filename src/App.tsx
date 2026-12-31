import { useEffect, useLayoutEffect, useState, useSyncExternalStore } from 'react'
import { Backdrop } from './components/Backdrop'
import { Header } from './components/Header'
import { showToast, useToast } from './lib/toast'
import { parseRoute, useHash } from './lib/router'
import { DiscoverPage } from './pages/DiscoverPage'
import { FollowsPage } from './pages/FollowsPage'
import { HistoryPage, QueuePage } from './pages/ListPages'
import { SearchPage } from './pages/SearchPage'
import { SettingsPage } from './pages/SettingsPage'
import { WatchPage } from './pages/WatchPage'

const scrollByHash = new Map<string, number>()

/** Retrouve la position de défilement quand on revient sur une page. */
function useScrollMemory(hash: string) {
  useEffect(() => {
    window.history.scrollRestoration = 'manual'
  }, [])
  useLayoutEffect(() => {
    window.scrollTo(0, scrollByHash.get(hash) ?? 0)
    const remember = () => scrollByHash.set(hash, window.scrollY)
    window.addEventListener('scroll', remember, { passive: true })
    return () => window.removeEventListener('scroll', remember)
  }, [hash])
}

const subscribeOnline = (listener: () => void) => {
  window.addEventListener('online', listener)
  window.addEventListener('offline', listener)
  return () => {
    window.removeEventListener('online', listener)
    window.removeEventListener('offline', listener)
  }
}

const isHomeScreenApp = () =>
  window.matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true

export function App() {
  const hash = useHash()
  const route = parseRoute(hash)
  const online = useSyncExternalStore(subscribeOnline, () => navigator.onLine)
  const [standalone] = useState(isHomeScreenApp)
  const toast = useToast()
  useScrollMemory(hash)

  return (
    <>
      {!online && (
        <p className="banner" role="status">
          Tu es hors ligne. Ta file et ton historique restent là, mais la lecture et la recherche attendent la connexion.
        </p>
      )}
      {standalone && (
        <p className="banner">
          Ici, uBlock ne marche pas et des pubs peuvent passer. Supprime cette icône, puis ajoute-la à nouveau depuis
          Safari en désactivant « Ouvrir comme app web ».
        </p>
      )}
      {route.page === 'watch' ? (
        <WatchPage key={route.id} id={route.id} />
      ) : (
        <>
          <Backdrop />
          <Header route={route} />
          <main className="page" key={route.page}>
            {route.page === 'search' && <SearchPage query={route.query} filters={route.filters} />}
            {route.page === 'discover' && <DiscoverPage themeId={route.themeId} editing={route.editing} />}
            {route.page === 'follows' && <FollowsPage />}
            {route.page === 'queue' && <QueuePage />}
            {route.page === 'history' && <HistoryPage />}
            {route.page === 'settings' && <SettingsPage />}
          </main>
        </>
      )}
      {toast && (
        <div className="toast" role="status">
          {toast.text}
          <button
            type="button"
            className="link"
            onClick={() => {
              toast.undo()
              showToast(null)
            }}
          >
            Annuler
          </button>
        </div>
      )}
    </>
  )
}
