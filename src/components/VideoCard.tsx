import type { ReactNode } from 'react'
import { toggleQueued } from '../lib/appData'
import { formatAge, formatDuration, formatSubscribers, formatViews } from '../lib/format'
import { usePersisted } from '../lib/persisted'
import { href } from '../lib/router'
import { appData } from '../lib/stores'
import type { Video } from '../lib/types'
import { Icon } from './Icon'

export function QueueButton({ video }: { video: Video }) {
  const queued = usePersisted(appData).queue.some((item) => item.id === video.id)
  return (
    <button
      type="button"
      className="round"
      aria-pressed={queued}
      aria-label={queued ? `Retirer « ${video.title} » de la file` : `Ajouter « ${video.title} » à regarder`}
      onClick={() => appData.set((data) => toggleQueued(data, video))}
    >
      <Icon name={queued ? 'check' : 'add'} />
    </button>
  )
}

/** `progress` va de 0 à 1 : part déjà regardée. */
export function VideoCard({
  video,
  now,
  progress = 0,
  note,
  actions,
}: {
  video: Video
  now: number
  progress?: number
  note?: string
  actions?: ReactNode
}) {
  const facts = [
    video.views === undefined ? '' : formatViews(video.views),
    video.publishedAt ? formatAge(Date.parse(video.publishedAt), now) : '',
  ].filter(Boolean)
  return (
    <article className="video">
      <a href={href.watch(video.id)}>
        <div className="thumb">
          <img src={video.thumbnail} alt="" loading="lazy" decoding="async" />
          <span className="time">{video.live ? 'En direct' : formatDuration(video.seconds)}</span>
          {progress > 0 && <span className="progress" style={{ width: `${Math.min(1, progress) * 100}%` }} />}
        </div>
        <h2>{video.title}</h2>
      </a>
      <div className="meta">
        <p>
          <strong>{video.channel}</strong>
          {video.subscribers !== undefined && ` · ${formatSubscribers(video.subscribers)}`}
          <br />
          {facts.join(' · ')}
          {!video.embeddable && <em> · Lisible seulement sur YouTube</em>}
        </p>
        <div className="actions">
          <QueueButton video={video} />
          {!note && actions}
        </div>
      </div>
      {note && (
        <>
          <p className="note">{note}</p>
          <div className="actions">{actions}</div>
        </>
      )}
    </article>
  )
}

export const VideoGrid = ({ children }: { children: ReactNode }) => <div className="videos">{children}</div>

export const LoadingGrid = () => (
  <div className="videos" role="status" aria-label="Chargement des vidéos">
    {Array.from({ length: 6 }, (_, index) => (
      <div key={index} className="video ghost" aria-hidden="true">
        <div className="thumb" />
        <div className="line" />
        <div className="line short" />
      </div>
    ))}
  </div>
)

type Art = 'logo' | 'star' | 'ring' | 'blob'

export const Notice = ({ title, art = 'ring', children }: { title: string; art?: Art; children?: ReactNode }) => (
  <section className="notice">
    <img src={`./${art}.webp`} alt="" width="190" height="190" />
    <h1 className="metal">{title}</h1>
    {children}
  </section>
)
