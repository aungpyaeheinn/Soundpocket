import type { AudiusTrack, Track } from '@/types/music'

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

function sourceUrl(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined

  try {
    const url = new URL(value, 'https://audius.co')
    return url.protocol === 'https:' &&
      (url.hostname === 'audius.co' || url.hostname === 'www.audius.co')
      ? url.toString()
      : undefined
  } catch {
    return undefined
  }
}

function streamUrl(value: unknown): string | undefined {
  if (!isRecord(value) || typeof value.url !== 'string') return undefined

  try {
    const url = new URL(value.url)
    return url.protocol === 'https:' ? url.toString() : undefined
  } catch {
    return undefined
  }
}

async function audiusRequest(url: URL): Promise<Response> {
  const apiKey = import.meta.env.VITE_AUDIUS_API_KEY?.trim()
  return fetch(url, {
    headers: apiKey ? { 'x-api-key': apiKey } : undefined,
  })
}

function parseTrack(value: unknown): AudiusTrack | null {
  if (!isRecord(value) || !isRecord(value.user)) return null

  const id = typeof value.id === 'string' ? value.id : String(value.id ?? '')
  const title = typeof value.title === 'string' ? value.title : ''
  const artist = typeof value.user.name === 'string' ? value.user.name : ''
  const duration = Number(value.duration)
  const audioUrl = streamUrl(value.stream)
  const downloadable = value.is_downloadable === true
  const permalink = sourceUrl(value.permalink)

  if (
    !id ||
    !title ||
    !artist ||
    !Number.isFinite(duration) ||
    value.is_streamable !== true ||
    !audioUrl
  ) {
    return null
  }

  return {
    id: `audius-${id}`,
    provider: 'audius',
    title,
    artist,
    album: 'Audius',
    fileName: `${artist} - ${title}.mp3`,
    mimeType: 'audio/mpeg',
    size: 0,
    duration,
    addedAt: Date.now(),
    streamUrl: audioUrl,
    downloadAllowed: downloadable,
    sourceUrl: permalink,
  }
}

export async function searchAudiusTracks(query: string): Promise<AudiusTrack[]> {
  const url = new URL('https://api.audius.co/v1/tracks/search')
  url.searchParams.set('query', query)
  url.searchParams.set('limit', '12')

  const response = await audiusRequest(url)
  if (!response.ok) {
    throw new Error(`Audius search failed (HTTP ${response.status}).`)
  }

  const payload: unknown = await response.json()
  if (!isRecord(payload)) {
    throw new Error('Audius returned an unexpected response.')
  }
  if (typeof payload.message === 'string' && !Array.isArray(payload.data)) {
    throw new Error(`Audius search failed: ${payload.message}`)
  }
  if (!Array.isArray(payload.data)) {
    throw new Error('Audius returned an unexpected track list.')
  }

  return payload.data
    .map(parseTrack)
    .filter((track): track is AudiusTrack => track !== null)
}

export async function downloadAudiusTrack(track: AudiusTrack): Promise<Blob> {
  if (!track.downloadAllowed) {
    throw new Error('The artist has not enabled downloads for this track.')
  }

  const rawId = track.id.replace(/^audius-/, '')
  const url = new URL(
    `https://api.audius.co/v1/tracks/${encodeURIComponent(rawId)}/download`,
  )
  const response = await audiusRequest(url)
  if (!response.ok) {
    throw new Error(`Audius download failed (HTTP ${response.status}).`)
  }

  const blob = await response.blob()
  if (blob.size === 0) {
    throw new Error('The downloaded track was empty.')
  }
  return blob
}

export function toOfflineAudiusTrack(track: AudiusTrack, blob: Blob): Track {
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
    sourceUrl: track.sourceUrl,
  }
}
