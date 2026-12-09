export interface Track {
  id: string
  title: string
  artist: string
  album: string
  fileName: string
  mimeType: string
  size: number
  duration: number
  addedAt: number
  blob: Blob
  licenseUrl?: string
  sourceUrl?: string
}

export interface JamendoTrack extends Omit<Track, 'blob'> {
  streamUrl: string
  downloadUrl?: string
  downloadAllowed: boolean
}

export type PlayableTrack = Track | JamendoTrack

export type RepeatMode = 'off' | 'all' | 'one'
