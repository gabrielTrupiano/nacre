/** Accès typé au lecteur officiel : https://developers.google.com/youtube/iframe_api_reference */
export interface YTPlayer {
  destroy(): void
}

interface YTNamespace {
  Player: new (
    element: HTMLElement,
    options: {
      host: string
      videoId: string
      width: string
      height: string
      playerVars: Record<string, string | number>
      events: {
        onReady: () => void
        onStateChange: (event: { data: number }) => void
        onError: (event: { data: number }) => void
      }
    },
  ) => YTPlayer
}

declare global {
  interface Window {
    YT?: YTNamespace
    onYouTubeIframeAPIReady?: () => void
  }
}

export type PlayerStatus = 'loading' | 'ready' | 'playing' | 'paused' | 'ended' | { error: number }

let api: Promise<YTNamespace> | undefined

function loadApi(): Promise<YTNamespace> {
  api ??= new Promise<YTNamespace>((resolve, reject) => {
    window.onYouTubeIframeAPIReady = () => {
      if (window.YT) resolve(window.YT)
    }
    const script = document.createElement('script')
    script.src = 'https://www.youtube.com/iframe_api'
    script.onerror = () => {
      api = undefined // permet un nouvel essai
      script.remove()
      reject(new Error('Lecteur YouTube injoignable'))
    }
    document.head.append(script)
  })
  return api
}

/** Monte un lecteur dans `container` et renvoie la fonction de nettoyage. */
export function mountPlayer(container: HTMLElement, videoId: string, onStatus: (status: PlayerStatus) => void): () => void {
  let cancelled = false
  let player: YTPlayer | undefined
  onStatus('loading')
  loadApi().then(
    (YT) => {
      if (cancelled) return
      // L'API remplace cet élément par l'iframe : il ne doit pas appartenir à React.
      const slot = document.createElement('div')
      container.replaceChildren(slot)
      player = new YT.Player(slot, {
        host: 'https://www.youtube-nocookie.com',
        videoId,
        width: '100%',
        height: '100%',
        playerVars: { playsinline: 1, rel: 0, fs: 1, hl: 'fr', origin: location.origin },
        events: {
          onReady: () => onStatus('ready'),
          onStateChange: ({ data }) => {
            if (data === 0) onStatus('ended')
            if (data === 1) onStatus('playing')
            if (data === 2) onStatus('paused')
          },
          onError: ({ data }) => onStatus({ error: data }),
        },
      })
    },
    () => {
      if (!cancelled) onStatus({ error: 0 })
    },
  )
  return () => {
    cancelled = true
    player?.destroy()
    container.replaceChildren()
  }
}

export function describeError(code: number): string {
  switch (code) {
    case 0:
      return 'Lecteur YouTube injoignable. Vérifie ta connexion.'
    case 2:
      return 'Lien de vidéo invalide (erreur 2).'
    case 5:
      return 'Le lecteur a planté (erreur 5). Recharge la page.'
    case 100:
      return 'Vidéo supprimée ou privée (erreur 100).'
    case 101:
    case 150:
      return `Le créateur interdit la lecture hors de YouTube (erreur ${code}).`
    case 153:
      return 'YouTube ne reconnaît pas le site (erreur 153).'
    default:
      return `Erreur de lecture ${code}.`
  }
}
