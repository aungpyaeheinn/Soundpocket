import type { Track } from '@/types/music'

const DATABASE_NAME = 'soundpocket-library'
const DATABASE_VERSION = 1
const TRACK_STORE = 'tracks'

let databasePromise: Promise<IDBDatabase> | null = null

function openDatabase(): Promise<IDBDatabase> {
  if (typeof indexedDB === 'undefined') {
    return Promise.reject(new Error('This browser does not support local music storage.'))
  }

  if (databasePromise) return databasePromise

  databasePromise = new Promise((resolve, reject) => {
    const request = indexedDB.open(DATABASE_NAME, DATABASE_VERSION)

    request.onupgradeneeded = () => {
      const database = request.result
      if (!database.objectStoreNames.contains(TRACK_STORE)) {
        const store = database.createObjectStore(TRACK_STORE, { keyPath: 'id' })
        store.createIndex('addedAt', 'addedAt', { unique: false })
      }
    }

    request.onsuccess = () => resolve(request.result)
    request.onerror = () => {
      databasePromise = null
      reject(request.error ?? new Error('Could not open the local music library.'))
    }
    request.onblocked = () => {
      databasePromise = null
      reject(new Error('The music library is busy. Close other SoundPocket tabs and try again.'))
    }
  })

  return databasePromise
}

export async function getAllTracks(): Promise<Track[]> {
  const database = await openDatabase()

  return new Promise((resolve, reject) => {
    const transaction = database.transaction(TRACK_STORE, 'readonly')
    const request = transaction.objectStore(TRACK_STORE).getAll()

    request.onsuccess = () => {
      const tracks = (request.result as Track[]).sort((a, b) => a.addedAt - b.addedAt)
      resolve(tracks)
    }
    request.onerror = () => reject(request.error ?? new Error('Could not read the music library.'))
  })
}

export async function saveTracks(tracks: Track[]): Promise<void> {
  if (tracks.length === 0) return
  const database = await openDatabase()

  return new Promise((resolve, reject) => {
    const transaction = database.transaction(TRACK_STORE, 'readwrite')
    const store = transaction.objectStore(TRACK_STORE)
    tracks.forEach((track) => store.put(track))

    transaction.oncomplete = () => resolve()
    transaction.onerror = () => reject(transaction.error ?? new Error('Could not save your music.'))
    transaction.onabort = () => reject(transaction.error ?? new Error('Saving your music was cancelled.'))
  })
}

export async function deleteTrack(id: string): Promise<void> {
  const database = await openDatabase()

  return new Promise((resolve, reject) => {
    const transaction = database.transaction(TRACK_STORE, 'readwrite')
    transaction.objectStore(TRACK_STORE).delete(id)
    transaction.oncomplete = () => resolve()
    transaction.onerror = () => reject(transaction.error ?? new Error('Could not remove this track.'))
  })
}

export async function clearTracks(): Promise<void> {
  const database = await openDatabase()

  return new Promise((resolve, reject) => {
    const transaction = database.transaction(TRACK_STORE, 'readwrite')
    transaction.objectStore(TRACK_STORE).clear()
    transaction.oncomplete = () => resolve()
    transaction.onerror = () => reject(transaction.error ?? new Error('Could not clear the music library.'))
  })
}
