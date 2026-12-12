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
  provider: 'jamendo'
  streamUrl: string
  downloadUrl?: string
  downloadAllowed: boolean
}

export interface AudiusTrack extends Omit<Track, 'blob'> {
  provider: 'audius'
  streamUrl: string
  downloadAllowed: boolean
}

export type OnlineTrack = JamendoTrack | AudiusTrack
export type PlayableTrack = Track | OnlineTrack

export type RepeatMode = 'off' | 'all' | 'one'
