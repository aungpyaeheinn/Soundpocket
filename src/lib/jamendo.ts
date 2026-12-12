import type { JamendoTrack, Track } from '@/types/music'

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

function secureUrl(value: unknown): string | undefined {
  if (typeof value !== 'string' || value.length === 0) return undefined

  try {
    const url = new URL(value)
    if (url.protocol === 'http:') url.protocol = 'https:'
    return url.protocol === 'https:' ? url.toString() : undefined
  } catch {
    return undefined
  }
}

function requestJamendoJsonp(url: URL): Promise<unknown> {
  return new Promise((resolve, reject) => {
    const callbackName = `soundPocketJamendo_${crypto.randomUUID().replaceAll('-', '')}`
    const script = document.createElement('script')
    let settled = false
    let timeoutId = 0

    const cleanup = () => {
      if (settled) return
      settled = true
      window.clearTimeout(timeoutId)
      script.remove()
      Reflect.deleteProperty(window, callbackName)
    }

    Reflect.set(window, callbackName, (payload: unknown) => {
      cleanup()
      resolve(payload)
    })
    url.searchParams.set('callback', callbackName)

    script.async = true
    script.src = url.toString()
    script.onerror = () => {
      cleanup()
      reject(
        new Error(
          'Could not load Jamendo. Check your internet connection and client ID, then try again.',
        ),
      )
    }
    timeoutId = window.setTimeout(() => {
      cleanup()
      reject(new Error('Jamendo took too long to respond. Please try again.'))
    }, 15000)

    try {
      document.head.append(script)
    } catch (cause) {
      cleanup()
      reject(
        cause instanceof Error
          ? cause
          : new Error('Could not start the Jamendo request.'),
      )
    }
  })
}

function parseTrack(value: unknown): JamendoTrack | null {
  if (!isRecord(value)) return null

  const id = typeof value.id === 'string' ? value.id : String(value.id ?? '')
  const streamUrl = secureUrl(value.audio)
  const duration = Number(value.duration)
  if (
    !id ||
    !streamUrl ||
    !Number.isFinite(duration) ||
    typeof value.name !== 'string' ||
    typeof value.artist_name !== 'string'
  ) {
    return null
  }

  const downloadAllowed = value.audiodownload_allowed === true
  const downloadUrl = downloadAllowed ? secureUrl(value.audiodownload) : undefined

  return {
    id: `jamendo-${id}`,
    provider: 'jamendo',
    title: value.name,
    artist: value.artist_name,
    album: typeof value.album_name === 'string' ? value.album_name : 'Jamendo',
    fileName: `${value.artist_name} - ${value.name}.mp3`,
    mimeType: 'audio/mpeg',
    size: 0,
    duration,
    addedAt: Date.now(),
    streamUrl,
    downloadUrl,
    downloadAllowed: downloadAllowed && Boolean(downloadUrl),
    licenseUrl: secureUrl(value.license_ccurl),
    sourceUrl: secureUrl(value.shareurl),
  }
}

export async function searchJamendoTracks(query: string): Promise<JamendoTrack[]> {
  const clientId = import.meta.env.VITE_JAMENDO_CLIENT_ID?.trim()
  if (!clientId) {
    throw new Error(
      'Add your Jamendo API client ID as VITE_JAMENDO_CLIENT_ID in .env.local to search music.',
    )
  }

  const url = new URL('https://api.jamendo.com/v3.0/tracks/')
  url.searchParams.set('client_id', clientId)
  url.searchParams.set('format', 'json')
  url.searchParams.set('limit', '12')
  url.searchParams.set('search', query)
  url.searchParams.set('audioformat', 'mp31')
  url.searchParams.set('audiodlformat', 'mp31')
  url.searchParams.set('include', 'licenses')

  const payload = await requestJamendoJsonp(url)
  if (!isRecord(payload) || !isRecord(payload.headers)) {
    throw new Error('Jamendo returned an unexpected response.')
  }
  if (payload.headers.status !== 'success') {
    const detail =
      typeof payload.headers.error_message === 'string'
        ? payload.headers.error_message
        : 'Please try again.'
    throw new Error(`Jamendo search failed: ${detail}`)
  }
  if (!Array.isArray(payload.results)) {
    throw new Error('Jamendo returned an unexpected track list.')
  }

  return payload.results
    .map(parseTrack)
    .filter((track): track is JamendoTrack => track !== null)
}

export async function downloadJamendoTrack(track: JamendoTrack): Promise<Blob> {
  if (!track.downloadAllowed || !track.downloadUrl) {
    throw new Error('The artist has not enabled downloads for this track.')
  }

  const response = await fetch(track.downloadUrl)
  if (!response.ok) {
    throw new Error(`Track download failed (HTTP ${response.status}).`)
  }

  const blob = await response.blob()
  if (blob.size === 0) {
    throw new Error('The downloaded track was empty.')
  }
  return blob
}

export function toOfflineTrack(track: JamendoTrack, blob: Blob): Track {
  return {
    id: track.id,
    title: track.title,
    artist: track.artist,
    album: track.album,
    fileName: track.fileName,
    mimeType: blob.type.startsWith('audio/') ? blob.type : 'audio/mpeg',
    size: blob.size,
    duration: track.duration,
    addedAt: Date.now(),
    blob,
    licenseUrl: track.licenseUrl,
    sourceUrl: track.sourceUrl,
  }
}
