import { useEffect, useState } from 'react'
import { LoadingGrid, Notice, VideoCard, VideoGrid } from '../components/VideoCard'
import { usePersisted } from '../lib/persisted'
import { searchesLeft } from '../lib/quota'
import { href } from '../lib/router'
import { isHiddenShort } from '../lib/shorts'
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

function Results({ query }: { query: string }) {
  const { settings } = usePersisted(appData)
  const [result, setResult] = useState(() => cachedSearch(query))
  const [error, setError] = useState<ApiError | null>(null)
  const [loadingMore, setLoadingMore] = useState(false)
  const [attempt, setAttempt] = useState(0)
  const [now] = useState(Date.now)
  const missing = !result

  useEffect(() => {
    if (!missing) return
    let active = true
    loadSearch(query).then(
      (entry) => active && setResult(entry),
      (reason: unknown) => active && setError(toApiError(reason)),
    )
    return () => {
      active = false
    }
  }, [query, missing, attempt])

  const loadMore = async () => {
    if (!result?.nextToken) return
    setLoadingMore(true)
    setError(null)
    try {
      setResult(await loadSearch(query, result.nextToken))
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

  const visible = result.videos.filter((video) => !isHiddenShort(video, settings))
  const hidden = result.videos.length - visible.length
  return (
    <>
      {visible.length === 0 && (
        <Notice title="Aucune vidéo à afficher">
          <p>{hidden ? 'Tous les résultats étaient des vidéos courtes.' : 'Essaie avec d’autres mots.'}</p>
        </Notice>
      )}
      <VideoGrid>
        {visible.map((video) => (
          <VideoCard key={video.id} video={video} now={now} />
        ))}
      </VideoGrid>
      <footer className="after">
        {hidden > 0 && (
          <p>
            {hidden === 1 ? '1 vidéo courte masquée.' : `${hidden} vidéos courtes masquées.`}{' '}
            <a href={href.settings}>Régler le filtre</a>
          </p>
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

export const SearchPage = ({ query }: { query: string }) =>
  query.trim() ? <Results key={query} query={query.trim()} /> : <Welcome />
