import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  cutOnServer,
  serverErrorKey,
  wavUploadBytes,
  SERVER_MAX_UPLOAD_MB,
} from '../src/services/api'
import de from '../src/i18n/locales/de'
import en from '../src/i18n/locales/en'
import type { ExportOptions } from '../src/types/audio'

const options: ExportOptions = {
  format: 'ogg',
  mp3Bitrate: 192,
  wavBitDepth: 'pcm16',
  fadeInMs: 0,
  fadeOutMs: 0,
  fadeInCurve: 'linear',
  fadeOutCurve: 'linear',
  cutMode: 'keep',
}

type Outcome =
  | { kind: 'load'; status: number; body?: string; disposition?: string }
  | { kind: 'error' }
  | { kind: 'timeout' }

/** Minimaler XHR-Ersatz: führt nach send() das vorgegebene Ergebnis aus. */
function mockXhr(outcome: Outcome): void {
  class FakeXhr {
    status = 0
    response: unknown = null
    responseType = ''
    timeout = 0
    upload: { onprogress: ((e: unknown) => void) | null } = { onprogress: null }
    onload: (() => void) | null = null
    onerror: (() => void) | null = null
    ontimeout: (() => void) | null = null
    onabort: (() => void) | null = null
    open(): void {}
    abort(): void {
      this.onabort?.()
    }
    getResponseHeader(): string | null {
      return outcome.kind === 'load' ? (outcome.disposition ?? null) : null
    }
    send(): void {
      queueMicrotask(() => {
        if (outcome.kind === 'error') return this.onerror?.()
        if (outcome.kind === 'timeout') return this.ontimeout?.()
        this.status = outcome.status
        this.response = new Blob([outcome.body ?? ''])
        this.onload?.()
      })
    }
  }
  vi.stubGlobal('XMLHttpRequest', FakeXhr)
}

const file = () => new File([new Uint8Array(8)], 'lied.wav', { type: 'audio/wav' })
const run = () => cutOnServer({ file: file(), startMs: 0, endMs: 1000, options })

afterEach(() => vi.unstubAllGlobals())

describe('cutOnServer: Fehler als i18n-Schlüssel', () => {
  it('übersetzt Server-Codes', async () => {
    const cases: [number, string, string][] = [
      [503, 'busy', 'serverBusy'],
      [413, 'file_too_large', 'serverFileTooLarge'],
      [504, 'ffmpeg_timeout', 'serverTimeout'],
      [500, 'ffmpeg_failed', 'serverFailed'],
      [400, 'unreadable', 'serverUnreadable'],
      [400, 'bad_range', 'serverFailed'],
    ]
    for (const [status, code, key] of cases) {
      mockXhr({ kind: 'load', status, body: JSON.stringify({ error: 'intern', code }) })
      await expect(run()).rejects.toThrow(key)
    }
  })

  it('zeigt nie den rohen Servertext (z. B. FFmpeg-Ausgabe)', async () => {
    mockXhr({ kind: 'load', status: 500, body: JSON.stringify({ error: 'FFmpeg-Fehler: /tmp/x' }) })
    await expect(run()).rejects.toThrow('serverFailed')
  })

  it('ordnet Antworten ohne JSON nach Status ein (Nginx-Fehlerseiten)', async () => {
    mockXhr({ kind: 'load', status: 413, body: '<html>too large</html>' })
    await expect(run()).rejects.toThrow('serverFileTooLarge')
    mockXhr({ kind: 'load', status: 502, body: '<html>bad gateway</html>' })
    await expect(run()).rejects.toThrow('serverFailed')
  })

  it('meldet Netzwerkfehler und Zeitüberschreitung als Schlüssel', async () => {
    mockXhr({ kind: 'error' })
    await expect(run()).rejects.toThrow('networkError')
    mockXhr({ kind: 'timeout' })
    await expect(run()).rejects.toThrow('uploadTimeout')
  })

  it('liefert bei Erfolg Blob und Dateinamen', async () => {
    mockXhr({
      kind: 'load',
      status: 200,
      body: 'OggS',
      disposition: `attachment; filename="lied_cut.ogg"; filename*=UTF-8''lied_cut.ogg`,
    })
    const res = await run()
    expect(res.filename).toBe('lied_cut.ogg')
    expect(res.format).toBe('ogg')
  })

  it('alle Schlüssel existieren in DE und EN', () => {
    const keys = [
      'networkError',
      'uploadTimeout',
      'wavTooLarge',
      ...['busy', 'file_too_large', 'ffmpeg_timeout', 'ffmpeg_failed', 'unreadable', 'x'].map((c) =>
        serverErrorKey(c, 500),
      ),
    ]
    for (const k of keys) {
      expect((de.errors as Record<string, string>)[k], `de:${k}`).toBeTruthy()
      expect((en.errors as Record<string, string>)[k], `en:${k}`).toBeTruthy()
    }
  })
})

describe('wavUploadBytes', () => {
  it('berechnet die Größe des 16-bit-WAV vorab', () => {
    expect(wavUploadBytes(44_100, 2)).toBe(44 + 44_100 * 4)
    expect(wavUploadBytes(0, 2)).toBe(44)
  })

  it('30 Minuten Stereo bei 48 kHz überschreiten das Server-Limit', () => {
    const bytes = wavUploadBytes(48_000 * 60 * 30, 2)
    expect(bytes).toBeGreaterThan(SERVER_MAX_UPLOAD_MB * 1024 * 1024)
    expect(wavUploadBytes(48_000 * 60 * 25, 2)).toBeLessThan(SERVER_MAX_UPLOAD_MB * 1024 * 1024)
  })
})
