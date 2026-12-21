// src/services/sharedFiles.ts
// Übergabe von Dateien an andere KodiniTools (gleiche Origin kodinitools.com)
// und Übernahme aus der Dropzone der Startseite.
// Protokoll identisch zu Audiokonverter, Audio-Normalisierer, Equalizer 19 und
// Playlist-Generator:
// IndexedDB "kodinitools-shared-files", Store "audio-files"; das Ziel-Tool wird
// mit "?source=<tool>" geöffnet und liest die Einträge beim Start aus.

export const SHARED_DB_NAME = 'kodinitools-shared-files'
export const SHARED_STORE_NAME = 'audio-files'
const SHARED_DB_VERSION = 1

/** Kennung dieses Tools als Quelle (Query-Parameter + Eintrag). */
export const SHARE_SOURCE = 'audio-cutter'

/** Kennung der Startseiten-Dropzone (Repo Kodinitools-Home, src/islands/dropzone/handoff.ts). */
export const HOME_SOURCE = 'startseite'
/** Ältere Einträge (z. B. abgebrochener Seitenwechsel) werden nicht übernommen. */
export const HANDOFF_MAX_AGE_MS = 10 * 60 * 1000

export interface SharedFileInput {
  name: string
  blob: Blob
}

function openDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(SHARED_DB_NAME, SHARED_DB_VERSION)
    request.onupgradeneeded = () => {
      const db = request.result
      if (!db.objectStoreNames.contains(SHARED_STORE_NAME)) {
        db.createObjectStore(SHARED_STORE_NAME, { keyPath: 'id', autoIncrement: true })
      }
    }
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })
}

/** Ersetzt den Inhalt des Übergabe-Speichers durch die angegebenen Dateien. */
export async function shareFiles(files: SharedFileInput[]): Promise<void> {
  const db = await openDB()
  const tx = db.transaction(SHARED_STORE_NAME, 'readwrite')
  const store = tx.objectStore(SHARED_STORE_NAME)
  store.clear()
  for (const file of files) {
    store.put({
      name: file.name,
      blob: file.blob,
      mimeType: file.blob.type,
      source: SHARE_SOURCE,
      sharedAt: Date.now(),
    })
  }
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => {
      db.close()
      resolve()
    }
    tx.onerror = () => {
      db.close()
      reject(tx.error)
    }
    tx.onabort = () => {
      db.close()
      reject(tx.error ?? new Error('shareFailed'))
    }
  })
}

interface SharedFileRecord {
  name?: unknown
  blob?: unknown
  mimeType?: unknown
  source?: unknown
  sharedAt?: unknown
}

/**
 * Liest die Datei aus der Startseiten-Dropzone genau einmal und leert den Speicher.
 * Der Audio-Schneider bearbeitet eine Datei: bei mehreren zählt die erste.
 * @returns null, wenn keine gültige, aktuelle Datei vorliegt.
 */
export async function takeHomeFile(now: number = Date.now()): Promise<File | null> {
  const db = await openDB()
  try {
    const records = await new Promise<SharedFileRecord[]>((resolve, reject) => {
      const tx = db.transaction(SHARED_STORE_NAME, 'readwrite')
      const store = tx.objectStore(SHARED_STORE_NAME)
      const all = store.getAll()
      all.onsuccess = () => store.clear()
      tx.oncomplete = () => resolve(all.result as SharedFileRecord[])
      tx.onerror = () => reject(tx.error)
      tx.onabort = () => reject(tx.error ?? new Error('handoffFailed'))
    })
    for (const { name, blob, mimeType, source, sharedAt } of records) {
      if (source !== HOME_SOURCE || !(blob instanceof Blob) || blob.size === 0) continue
      if (typeof sharedAt !== 'number' || now - sharedAt > HANDOFF_MAX_AGE_MS) continue
      return new File([blob], typeof name === 'string' && name ? name : 'audio', {
        type: typeof mimeType === 'string' && mimeType ? mimeType : blob.type,
      })
    }
    return null
  } finally {
    db.close()
  }
}

/** Ziel-Tools, an die ein Ausschnitt übergeben werden kann. */
export type ShareTarget = 'converter' | 'normalizer' | 'equalizer' | 'playlist'
export const SHARE_TARGETS: readonly ShareTarget[] = [
  'converter',
  'normalizer',
  'equalizer',
  'playlist',
]

/** URL des Ziel-Tools inkl. Quellkennung (Default: gleiche Origin). */
export function shareTargetUrl(target: ShareTarget): string {
  const env = (import.meta as unknown as { env?: Record<string, string> }).env
  const base = {
    converter: env?.VITE_AUDIOKONVERTER_URL || '/audiokonverter/',
    normalizer: env?.VITE_AUDIONORMALISIERER_URL || '/audionormalisierer/app',
    equalizer: env?.VITE_EQUALISER19_URL || '/equaliser19/app',
    playlist: env?.VITE_PLAYLIST_GENERATOR_URL || '/playlist_generator/app',
  }[target]
  return `${base}?source=${SHARE_SOURCE}`
}
