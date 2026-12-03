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
}

export type RepeatMode = 'off' | 'all' | 'one'
