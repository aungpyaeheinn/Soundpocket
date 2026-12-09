import { useCallback, useEffect, useState } from 'react'
import type { Track } from '@/types/music'
import { deleteTrack, getAllTracks, saveTracks } from '@/lib/database'
import { filesToTracks } from '@/lib/audio-file'

export function useLibrary() {
  const [tracks, setTracks] = useState<Track[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [isImporting, setIsImporting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const refresh = useCallback(async () => {
    const savedTracks = await getAllTracks()
    setTracks(savedTracks)
    return savedTracks
  }, [])

  useEffect(() => {
    let active = true
    getAllTracks()
      .then((savedTracks) => {
        if (active) setTracks(savedTracks)
      })
      .catch((cause: unknown) => {
        if (active) setError(cause instanceof Error ? cause.message : 'Could not load your library.')
      })
      .finally(() => {
        if (active) setIsLoading(false)
      })

    return () => { active = false }
  }, [])

  const importFiles = useCallback(async (files: FileList | File[]) => {
    setError(null)
    setIsImporting(true)
    try {
      const importedTracks = await filesToTracks(files)
      if (importedTracks.length === 0) {
        throw new Error('No supported audio files were selected.')
      }
      await saveTracks(importedTracks)
      await refresh()
      try {
        await navigator.storage?.persist?.()
      } catch {
        // The browser may decline persistent storage. The tracks remain in IndexedDB for now.
      }
      return importedTracks.length
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : 'Could not import the selected music.'
      setError(message)
      throw new Error(message)
    } finally {
      setIsImporting(false)
    }
  }, [refresh])

  const removeTrack = useCallback(async (id: string) => {
    await deleteTrack(id)
    await refresh()
  }, [refresh])

  const saveOfflineTrack = useCallback(async (track: Track) => {
    await saveTracks([track])
    await refresh()
    try {
      await navigator.storage?.persist?.()
    } catch {
      // The browser may decline persistent storage. The tracks remain in IndexedDB for now.
    }
  }, [refresh])

  return { tracks, isLoading, isImporting, error, setError, importFiles, saveOfflineTrack, removeTrack, refresh }
}
