const ID = /^[\w-]{11}$/

/** Extrait l'identifiant d'une vidéo depuis un lien YouTube ou un identifiant brut. */
export function parseVideoId(input: string): string | null {
  const text = input.trim()
  if (ID.test(text)) return text
  let url: URL
  try {
    url = new URL(/^https?:\/\//.test(text) ? text : `https://${text}`)
  } catch {
    return null
  }
  const host = url.hostname.replace(/^(www|m|music)\./, '')
  const [first, second] = url.pathname.split('/').filter(Boolean)
  let candidate: string | null | undefined
  if (host === 'youtu.be') {
    candidate = first
  } else if (host === 'youtube.com' || host === 'youtube-nocookie.com') {
    candidate = first === 'watch' ? url.searchParams.get('v') : ['embed', 'live', 'shorts'].includes(first ?? '') ? second : null
  }
  return candidate && ID.test(candidate) ? candidate : null
}
