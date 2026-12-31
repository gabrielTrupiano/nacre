import { useEffect, useRef, useState } from 'react'
import { describeError, mountPlayer, type PlayerStatus } from './lib/player'

const LABELS = {
  loading: 'Chargement…',
  ready: 'Prête',
  playing: 'Lecture',
  paused: 'En pause',
  ended: 'Terminée',
} as const

export function VideoCard({ id, title }: { id: string; title: string }) {
  const container = useRef<HTMLDivElement>(null)
  const [status, setStatus] = useState<PlayerStatus>('loading')
  const [full, setFull] = useState(false)

  useEffect(() => {
    if (container.current) return mountPlayer(container.current, id, setStatus)
  }, [id])

  useEffect(() => {
    if (!full) return
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setFull(false)
    }
    document.documentElement.classList.add('no-scroll')
    window.addEventListener('keydown', onKey)
    return () => {
      document.documentElement.classList.remove('no-scroll')
      window.removeEventListener('keydown', onKey)
    }
  }, [full])

  const failed = typeof status === 'object'

  // Le plein écran change seulement la classe : déplacer l'iframe relancerait la vidéo.
  return (
    <article className={full ? 'card full' : 'card'} aria-label={title}>
      <header className="card-bar">
        <h2>{title}</h2>
        <button type="button" onClick={() => setFull(!full)}>
          {full ? 'Quitter' : 'Plein écran dans l’app'}
        </button>
      </header>
      <div className="stage" ref={container} />
      <p className="status" role="status">
        {failed ? describeError(status.error) : LABELS[status]}
        {failed && (
          <>
            {' '}
            <a href={`https://www.youtube.com/watch?v=${id}`} target="_blank" rel="noreferrer">
              Ouvrir dans YouTube
            </a>
          </>
        )}
      </p>
    </article>
  )
}
