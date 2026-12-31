import { useEffect, useState } from 'react'
import { BlockButton } from '../components/BlockButton'
import { FiltersPanel } from '../components/FiltersPanel'
import { Icon } from '../components/Icon'
import { LoadingGrid, Notice, VideoCard, VideoGrid } from '../components/VideoCard'
import { toggleSavedSearch } from '../lib/appData'
import { countFilters, passesFilters, type Filters } from '../lib/filters'
import { usePersisted } from '../lib/persisted'
import { searchesLeft } from '../lib/quota'
import { href, parseSearchPath, searchPath } from '../lib/router'
import { isHiddenShort } from '../lib/shorts'
import { searchId } from '../lib/searchCache'
import { apiKey, appData, cachedSearch, loadSearch, quota } from '../lib/stores'
import { ApiError } from '../lib/youtubeApi'

const toApiError = (error: unknown) => (error instanceof ApiError ? error : new ApiError('other'))

function ErrorNotice({ error, onRetry }: { error: ApiError; onRetry: () => void }) {
  const needsSettings = error.kind === 'no-key' || error.kind === 'bad-key' || error.kind === 'blocked'
  return (
    <Notice title={error.kind === 'no-key' ? 'Il manque ta clé YouTube' : 'La recherche n’a pas marché'}>
      <p role="alert">{error.message}</p>
      {needsSettings && (
        <a className="chrome" href={href.settings}>
          Ouvrir les réglages
        </a>
      )}
      {error.kind !== 'no-key' && (
        <button type="button" className="chrome" onClick={onRetry}>
          Réessayer
        </button>
      )}
    </Notice>
  )
}

function Results({ query, filters }: { query: string; filters: Filters }) {
  const { settings } = usePersisted(appData)
  const [result, setResult] = useState(() => cachedSearch(query, filters))
  const [error, setError] = useState<ApiError | null>(null)
  const [loadingMore, setLoadingMore] = useState(false)
  const [attempt, setAttempt] = useState(0)
  const [now] = useState(Date.now)
  // Les filtres gratuits peuvent changer ; ceux envoyés à YouTube sont fixés par la clé du composant.
  const [searched] = useState(filters)
  const missing = !result

  useEffect(() => {
    if (!missing) return
    let active = true
    loadSearch(query, searched).then(
      (entry) => active && setResult(entry),
      (reason: unknown) => active && setError(toApiError(reason)),
    )
    return () => {
      active = false
    }
  }, [query, searched, missing, attempt])

  const loadMore = async () => {
    if (!result?.nextToken) return
    setLoadingMore(true)
    setError(null)
    try {
      setResult(await loadSearch(query, searched, result.nextToken))
    } catch (reason) {
      setError(toApiError(reason))
    } finally {
      setLoadingMore(false)
    }
  }

  if (!result) {
    if (!error) return <LoadingGrid />
    const retry = () => {
      setError(null)
      setAttempt(attempt + 1)
    }
    return <ErrorNotice error={error} onRetry={retry} />
  }

  const long = result.videos.filter((video) => !isHiddenShort(video, settings))
  const visible = long.filter((video) => passesFilters(video, filters, settings))
  const hidden = result.videos.length - long.length
  const filtered = long.length - visible.length
  return (
    <>
      {visible.length === 0 && (
        <Notice title="Aucune vidéo à afficher">
          <p>
            {filtered > 0 && 'Tes filtres écartent tous ces résultats. Élargis-les un peu.'}
            {!filtered && hidden > 0 && 'Tous les résultats étaient des vidéos courtes.'}
            {!filtered && !hidden && 'Essaie avec d’autres mots.'}
          </p>
        </Notice>
      )}
      <VideoGrid>
        {visible.map((video) => (
          <VideoCard
            key={video.id}
            video={video}
            now={now}
            actions={<BlockButton channel={{ id: video.channelId, title: video.channel }} />}
          />
        ))}
      </VideoGrid>
      <footer className="after">
        {hidden > 0 && (
          <p>
            {hidden === 1 ? '1 vidéo courte masquée.' : `${hidden} vidéos courtes masquées.`}{' '}
            <a href={href.settings}>Régler le filtre</a>
          </p>
        )}
        {filtered > 0 && visible.length > 0 && (
          <p>{filtered === 1 ? '1 vidéo écartée par tes filtres.' : `${filtered} vidéos écartées par tes filtres.`}</p>
        )}
        {error && <p role="alert">{error.message}</p>}
        {result.nextToken && (
          <button type="button" className="chrome" onClick={() => void loadMore()} disabled={loadingMore}>
            {loadingMore ? 'Chargement…' : 'Plus de résultats'}
          </button>
        )}
      </footer>
    </>
  )
}

function Welcome() {
  const hasKey = usePersisted(apiKey) !== ''
  const left = searchesLeft(usePersisted(quota), new Date())
  return (
    <Notice title={hasKey ? 'Que veux-tu regarder ?' : 'Bienvenue sur Nacre'}>
      {hasKey ? (
        <p>
          Il te reste environ {left} {left > 1 ? 'recherches' : 'recherche'} aujourd’hui. Refaire la même recherche dans
          les 12 heures ne coûte rien.
        </p>
      ) : (
        <>
          <p>Pour chercher des vidéos, il te faut une clé YouTube gratuite. Le guide t’accompagne étape par étape.</p>
          <a className="chrome" href={href.settings}>
            Ajouter ma clé
          </a>
          <p>Tu peux déjà coller un lien YouTube dans la barre du haut pour regarder une vidéo.</p>
        </>
      )}
    </Notice>
  )
}

function describeSearch(path: string): string {
  const { query, filters } = parseSearchPath(path)
  const count = countFilters(filters)
  return count ? `${query} · ${count} ${count > 1 ? 'filtres' : 'filtre'}` : query
}

function SavedSearches() {
  const { savedSearches } = usePersisted(appData)
  if (savedSearches.length === 0) return null
  return (
    <section className="saved" aria-label="Recherches enregistrées">
      <h2>Recherches enregistrées</h2>
      <ul>
        {savedSearches.map((path) => (
          <li key={path}>
            <a className="chrome" href={`#/recherche/${path}`}>
              {describeSearch(path)}
            </a>
          </li>
        ))}
      </ul>
    </section>
  )
}

function Toolbar({ query, filters }: { query: string; filters: Filters }) {
  const path = searchPath(query, filters)
  const saved = usePersisted(appData).savedSearches.includes(path)
  return (
    <div className="toolbar">
      <button
        type="button"
        className="chrome"
        aria-pressed={saved}
        onClick={() => appData.set((data) => toggleSavedSearch(data, path))}
      >
        <Icon name="star" />
        {saved ? 'Enregistrée' : 'Enregistrer'}
      </button>
      <FiltersPanel query={query} filters={filters} />
    </div>
  )
}

export function SearchPage({ query, filters }: { query: string; filters: Filters }) {
  const words = query.trim()
  if (!words) {
    return (
      <>
        <Welcome />
        <SavedSearches />
      </>
    )
  }
  return (
    <>
      <Toolbar query={words} filters={filters} />
      <Results key={searchId(words, filters)} query={words} filters={filters} />
    </>
  )
}
