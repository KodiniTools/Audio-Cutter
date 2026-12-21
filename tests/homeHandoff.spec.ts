// @vitest-environment node
import { IDBFactory } from 'fake-indexeddb'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import {
  HANDOFF_MAX_AGE_MS,
  SHARED_DB_NAME,
  SHARED_STORE_NAME,
  shareFiles,
  takeHomeFile,
} from '../src/services/sharedFiles'

const NOW = 1_000_000_000
const row = (over: Record<string, unknown> = {}) => ({
  name: 'ton.mp3',
  blob: new Blob(['abc'], { type: 'audio/mpeg' }),
  mimeType: 'audio/mpeg',
  source: 'startseite',
  sharedAt: NOW - 1000,
  ...over,
})

/** Einträge so ablegen, wie es die Startseite tut. */
async function seed(...rows: Record<string, unknown>[]): Promise<void> {
  await takeHomeFile(NOW) // legt Datenbank und Store an
  await new Promise<void>((resolve, reject) => {
    const req = indexedDB.open(SHARED_DB_NAME, 1)
    req.onerror = () => reject(req.error)
    req.onsuccess = () => {
      const tx = req.result.transaction(SHARED_STORE_NAME, 'readwrite')
      for (const r of rows) tx.objectStore(SHARED_STORE_NAME).put(r)
      tx.onerror = () => reject(tx.error)
      tx.oncomplete = () => {
        req.result.close()
        resolve()
      }
    }
  })
}

describe('takeHomeFile (Dropzone der Startseite)', () => {
  beforeEach(() => {
    vi.stubGlobal('indexedDB', new IDBFactory())
  })

  it('liefert die erste Datei mit Name, Typ und Inhalt und leert den Speicher', async () => {
    await seed(row(), row({ name: 'zwei.wav' }))
    const file = await takeHomeFile(NOW)
    expect(file?.name).toBe('ton.mp3')
    expect(file?.type).toBe('audio/mpeg')
    expect(await file?.text()).toBe('abc')
    expect(await takeHomeFile(NOW)).toBeNull()
  })

  it('überspringt fremde, alte, leere und kaputte Einträge', async () => {
    await seed(
      row({ source: 'audiokonverter' }),
      row({ sharedAt: NOW - HANDOFF_MAX_AGE_MS - 1 }),
      row({ blob: new Blob([]) }),
      row({ blob: 'kein Blob' }),
      row({ name: 'gut.wav', mimeType: '' }),
    )
    const file = await takeHomeFile(NOW)
    expect(file?.name).toBe('gut.wav')
    expect(file?.type).toBe('audio/mpeg')
  })

  it('importiert eigene Übergaben an andere Tools nicht zurück', async () => {
    await shareFiles([{ name: 'schnitt.wav', blob: new Blob(['x']) }])
    expect(await takeHomeFile()).toBeNull()
  })
})
