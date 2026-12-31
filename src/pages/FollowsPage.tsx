import { useEffect, useState } from 'react'
import { ErrorNotice } from '../components/ErrorNotice'
import { LoadingGrid, Notice, VideoCard, VideoGrid } from '../components/VideoCard'
import { toggleFollow } from '../lib/appData'
import { usePersisted } from '../lib/persisted'
import { isHiddenShort } from '../lib/shorts'
import { appData, loadUploads } from '../lib/stores'
import type { Video } from '../lib/types'
import { toApiError, type ApiError } from '../lib/youtubeApi'

export function FollowsPage() {
  const { follows, settings } = usePersisted(appData)
  const [videos, setVideos] = useState<Video[] | null>(null)
  const [error, setError] = useState<ApiError | null>(null)
  const [refresh, setRefresh] = useState(0)
  const [now] = useState(Date.now)

  useEffect(() => {
    if (follows.length === 0) return
    let active = true
    loadUploads(follows, refresh > 0).then(
      (loaded) => active && setVideos(loaded),
      (reason: unknown) => active && setError(toApiError(reason)),
    )
    return () => {
      active = false
    }
  }, [follows, refresh])

  if (follows.length === 0) {
    return (
      <Notice title="Tu ne suis aucune chaîne">
        <p>Ouvre une vidéo et touche « Suivre la chaîne ». Ses prochaines vidéos arriveront ici, sans compte Google.</p>
      </Notice>
    )
  }

  const reload = () => {
    setError(null)
    setVideos(null)
    setRefresh(refresh + 1)
  }
  const followed = new Set(follows.map((channel) => channel.id))
  const visible = videos?.filter((video) => followed.has(video.channelId) && !isHiddenShort(video, settings))

  return (
    <>
      <div className="page-title">
        <h1 className="metal">Abonnements</h1>
        <button type="button" className="chrome" onClick={reload}>
          Actualiser
        </button>
      </div>
      {error && <ErrorNotice error={error} onRetry={reload} />}
      {!error && !visible && <LoadingGrid />}
      {!error && visible?.length === 0 && (
        <Notice title="Rien de récent">
          <p>Tes chaînes n’ont publié que des vidéos courtes, ou rien du tout.</p>
        </Notice>
      )}
      {!error && visible && (
        <VideoGrid>
          {visible.map((video) => (
            <VideoCard key={video.id} video={video} now={now} />
          ))}
        </VideoGrid>
      )}
      <details className="panel followed">
        <summary>Chaînes suivies ({follows.length})</summary>
        <ul className="chips">
          {follows.map((channel) => (
            <li key={channel.id}>
              {channel.title}
              <button
                type="button"
                className="link"
                aria-label={`Ne plus suivre ${channel.title}`}
                onClick={() => appData.set((data) => toggleFollow(data, channel))}
              >
                Ne plus suivre
              </button>
            </li>
          ))}
        </ul>
      </details>
    </>
  )
}
