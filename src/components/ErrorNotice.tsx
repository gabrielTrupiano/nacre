import { href } from '../lib/router'
import type { ApiError } from '../lib/youtubeApi'
import { Notice } from './VideoCard'

export function ErrorNotice({ error, onRetry }: { error: ApiError; onRetry: () => void }) {
  const needsSettings = error.kind === 'no-key' || error.kind === 'bad-key' || error.kind === 'blocked'
  return (
    <Notice title={error.kind === 'no-key' ? 'Il manque ta clé YouTube' : 'YouTube n’a pas répondu comme prévu'} art="blob">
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
