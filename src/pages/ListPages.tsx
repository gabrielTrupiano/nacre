import { useState } from 'react'
import { Notice, VideoCard, VideoGrid } from '../components/VideoCard'
import { usePersisted } from '../lib/persisted'
import { appData } from '../lib/stores'

export function QueuePage() {
  const { queue } = usePersisted(appData)
  const [now] = useState(Date.now)
  if (queue.length === 0) {
    return (
      <Notice title="Ta file est vide">
        <p>Touche le + sous une vidéo pour la garder ici.</p>
      </Notice>
    )
  }
  return (
    <>
      <h1 className="page-title metal">À regarder</h1>
      <VideoGrid>
        {queue.map((video) => (
          <VideoCard key={video.id} video={video} now={now} />
        ))}
      </VideoGrid>
    </>
  )
}

export function HistoryPage() {
  const { history } = usePersisted(appData)
  const [now] = useState(Date.now)
  if (history.length === 0) {
    return (
      <Notice title="Rien dans l’historique">
        <p>Les vidéos que tu regardes apparaîtront ici, avec ta position pour reprendre.</p>
      </Notice>
    )
  }
  const clear = () => appData.set((data) => ({ ...data, history: [] }))
  return (
    <>
      <div className="page-title">
        <h1 className="metal">Historique</h1>
        <button type="button" className="chrome" onClick={clear}>
          Tout effacer
        </button>
      </div>
      <VideoGrid>
        {history.map(({ video, position }) => (
          <VideoCard key={video.id} video={video} now={now} progress={video.seconds ? position / video.seconds : 0} />
        ))}
      </VideoGrid>
    </>
  )
}
