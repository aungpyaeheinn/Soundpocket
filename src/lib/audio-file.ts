import type { Track } from '@/types/music'
import { titleFromFilename } from '@/lib/utils'

function readDuration(file: File): Promise<number> {
  return new Promise((resolve) => {
    const objectUrl = URL.createObjectURL(file)
    const audio = document.createElement('audio')
    let finished = false

    const finish = (duration: number) => {
      if (finished) return
      finished = true
      URL.revokeObjectURL(objectUrl)
      audio.removeAttribute('src')
      audio.load()
      resolve(Number.isFinite(duration) ? duration : 0)
    }

    audio.preload = 'metadata'
    audio.onloadedmetadata = () => finish(audio.duration)
    audio.onerror = () => finish(0)
    audio.src = objectUrl
    window.setTimeout(() => finish(0), 8000)
  })
}

export async function filesToTracks(files: FileList | File[]): Promise<Track[]> {
  const validFiles = Array.from(files).filter((file) => {
    return file.type.startsWith('audio/') || /\.(mp3|m4a|aac|wav|ogg|oga|flac|opus|aiff|wma)$/i.test(file.name)
  })

  const tracks = await Promise.all(
    validFiles.map(async (file, index): Promise<Track> => ({
      id: crypto.randomUUID(),
      title: titleFromFilename(file.name),
      artist: 'Unknown artist',
      album: 'Local files',
      fileName: file.name,
      mimeType: file.type || 'audio/mpeg',
      size: file.size,
      duration: await readDuration(file),
      addedAt: Date.now() + index,
      blob: file,
    })),
  )

  return tracks
}
