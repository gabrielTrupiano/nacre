import { useEffect, useRef, useState, type RefObject } from 'react'
import { Icon } from '../components/Icon'
import { QueueButton } from '../components/VideoCard'
import { recordView, resumePosition, SPEEDS, toggleChannel, toggleFollow } from '../lib/appData'
import { formatAge, formatDuration, formatSubscribers, formatViews } from '../lib/format'
import { usePersisted } from '../lib/persisted'
import { describeError, mountPlayer, type PlayerHandle, type PlayerStatus } from '../lib/player'
import { href } from '../lib/router'
import { apiKey, appData, knownVideo } from '../lib/stores'
import type { Video } from '../lib/types'
import { getVideos } from '../lib/youtubeApi'

const SAVE_EVERY = 5000

function useVideo(id: string): Video | undefined {
  const [video, setVideo] = useState(() => knownVideo(id))
  const missing = !video
  useEffect(() => {
    const key = apiKey.get()
    if (!missing || !key) return
    let active = true
    getVideos([id], key).then(
      ([found]) => active && setVideo(found),
      // La lecture marche sans ces détails : seul le titre manquera.
      (error: unknown) => console.warn('Détails de la vidéo indisponibles', error),
    )
    return () => {
      active = false
    }
  }, [id, missing])
  return video
}

/** Garde la position de lecture dans l'historique, y compris quand on quitte la page. */
function useSavedPosition(player: RefObject<PlayerHandle | null>, video: Video | undefined, status: PlayerStatus) {
  useEffect(() => {
    if (!video || (status !== 'playing' && status !== 'paused' && status !== 'ended')) return
    const save = () => {
      const progress = player.current?.progress()
      if (!progress) return
      const position = status === 'ended' ? 0 : resumePosition(progress.position, progress.duration)
      appData.set((data) => recordView(data, video, position, Date.now()))
    }
    save()
    const timer = status === 'playing' ? setInterval(save, SAVE_EVERY) : undefined
    window.addEventListener('pagehide', save)
    return () => {
      if (status === 'playing') save()
      clearInterval(timer)
      window.removeEventListener('pagehide', save)
    }
  }, [player, video, status])
}

/** Revient à la page précédente, ou à l'accueil si la vidéo a été ouverte directement. */
function goBack() {
  if (window.history.length > 1) window.history.back()
  else location.hash = href.search()
}

export function WatchPage({ id }: { id: string }) {
  const { settings, queue, history, follows } = usePersisted(appData)
  const video = useVideo(id)
  const stage = useRef<HTMLDivElement>(null)
  const player = useRef<PlayerHandle>(null)
  const [status, setStatus] = useState<PlayerStatus>('loading')
  const [start] = useState(() => history.find((entry) => entry.video.id === id)?.position ?? 0)
  const [now] = useState(Date.now)

  // Avant le montage du lecteur : au départ, la position est lue avant sa destruction.
  useSavedPosition(player, video, status)

  useEffect(() => {
    if (!stage.current) return
    const handle = mountPlayer(stage.current, {
      videoId: id,
      start,
      speed: appData.get().settings.speed,
      onStatus: setStatus,
    })
    player.current = handle
    return () => {
      player.current = null
      handle.destroy()
    }
  }, [id, start])

  useEffect(() => {
    if (status !== 'ended') return
    appData.set((data) => ({ ...data, queue: data.queue.filter((item) => item.id !== id) }))
  }, [status, id])

  const chooseSpeed = (speed: number) => {
    player.current?.setSpeed(speed)
    appData.set((data) => ({ ...data, settings: { ...data.settings, speed } }))
  }

  const error = typeof status === 'object' ? status.error : null
  const next = queue.find((item) => item.id !== id)
  const allowed = settings.allowedChannels.some((channel) => channel.id === video?.channelId)

  const blocked = settings.blockedChannels.some((channel) => channel.id === video?.channelId)
  const followed = follows.some((channel) => channel.id === video?.channelId)

  return (
    <main className="watch">
      <div className="watch-bar">
        <button type="button" className="round" aria-label="Retour" onClick={goBack}>
          <Icon name="back" />
        </button>
        {start > 0 && <p>Reprise à {formatDuration(start)}</p>}
      </div>
      <div className="stage" ref={stage} data-status={typeof status === 'object' ? 'error' : status} />
      {error !== null && (
        <p className="player-error" role="alert">
          {describeError(error)}{' '}
          <a className="chrome" href={`https://www.youtube.com/watch?v=${id}`} target="_blank" rel="noreferrer">
            Ouvrir dans YouTube
          </a>
        </p>
      )}
      <div className="watch-body">
        <section>
          <div className="title-row">
            <h1>{video?.title ?? 'Vidéo YouTube'}</h1>
            {video && (
              <div className="actions">
                <button
                  type="button"
                  className="chrome"
                  aria-pressed={followed}
                  onClick={() =>
                    appData.set((data) => toggleFollow(data, { id: video.channelId, title: video.channel }))
                  }
                >
                  {followed ? 'Suivie' : 'Suivre la chaîne'}
                </button>
                <QueueButton video={video} />
              </div>
            )}
          </div>
          {video && (
            <p className="soft">
              {[
                video.channel,
                video.subscribers === undefined ? '' : formatSubscribers(video.subscribers),
                video.views === undefined ? '' : formatViews(video.views),
                formatAge(Date.parse(video.publishedAt), now),
              ]
                .filter(Boolean)
                .join(' · ')}
            </p>
          )}
          <fieldset className="speeds">
            <legend>Vitesse</legend>
            {SPEEDS.map((speed) => (
              <label key={speed}>
                <input type="radio" name="speed" checked={settings.speed === speed} onChange={() => chooseSpeed(speed)} />
                <span>{String(speed).replace('.', ',')}×</span>
              </label>
            ))}
          </fieldset>
          <div className="links">
            <a href={`https://www.youtube.com/watch?v=${id}`} target="_blank" rel="noreferrer">
              Ouvrir dans YouTube
            </a>
            {video && (
              <button
                type="button"
                className="link"
                onClick={() =>
                  appData.set((data) => toggleChannel(data, 'allowedChannels', { id: video.channelId, title: video.channel }))
                }
              >
                {allowed ? 'Filtrer à nouveau les vidéos courtes de cette chaîne' : 'Toujours montrer les vidéos courtes de cette chaîne'}
              </button>
            )}
            {video && (
              <button
                type="button"
                className="link"
                onClick={() =>
                  appData.set((data) =>
                    toggleChannel(data, 'blockedChannels', { id: video.channelId, title: video.channel }),
                  )
                }
              >
                {blocked ? 'Ne plus masquer cette chaîne' : 'Masquer cette chaîne'}
              </button>
            )}
          </div>
        </section>
        {next && (
          <aside aria-label="Suite de la file">
            <h2>{status === 'ended' ? 'C’est fini. Ensuite :' : 'Ensuite dans ta file'}</h2>
            <a className="next" href={href.watch(next.id)}>
              <img src={next.thumbnail} alt="" />
              <span>
                {next.title}
                <small>{next.channel}</small>
              </span>
            </a>
          </aside>
        )}
      </div>
    </main>
  )
}
