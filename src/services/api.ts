// src/services/api.ts
// Client für den Server-Modus. XHR statt fetch, um Upload-Fortschritt zu erhalten.

import type { CutResult, ExportOptions } from '../types/audio'
import { FORMAT_META } from '../utils/formats'

export interface ServerCutParams {
  file: File
  startMs: number
  endMs: number
  options: ExportOptions
}

export interface ServerCutHandlers {
  signal?: AbortSignal
  onProgress?: (fraction: number) => void
  timeoutMs?: number
}

/** Obergrenze des Servers für die hochgeladene Datei (server/index.js MAX_FILE_MB). */
export const SERVER_MAX_UPLOAD_MB = 300

/**
 * Größe (Byte) des 16-bit-WAV, das der Server-Modus hochlädt – vorab
 * berechenbar, damit zu große Ausschnitte nicht erst nach dem Upload scheitern.
 */
export function wavUploadBytes(frames: number, channels: number): number {
  return 44 + Math.max(0, frames) * Math.max(0, channels) * 2
}

/**
 * Server-Fehlercodes (server/index.js ERRORS) -> i18n-Schlüssel unter `errors.*`.
 * Geworfen wird stets Error(<Schlüssel>); die Seite übersetzt ihn (DE/EN).
 */
const SERVER_ERROR_KEYS: Record<string, string> = {
  no_file: 'serverFailed',
  busy: 'serverBusy',
  bad_range: 'serverFailed',
  nothing_left: 'serverFailed',
  unreadable: 'serverUnreadable',
  file_too_large: 'serverFileTooLarge',
  ffmpeg_timeout: 'serverTimeout',
  ffmpeg_failed: 'serverFailed',
  server_error: 'serverFailed',
}

/** Fehlercode bzw. HTTP-Status auf einen i18n-Schlüssel abbilden. */
export function serverErrorKey(code: string | undefined, status: number): string {
  if (code && code in SERVER_ERROR_KEYS) return SERVER_ERROR_KEYS[code]
  // Ohne Code (älterer Server, Nginx): nach Status einordnen.
  if (status === 413) return 'serverFileTooLarge'
  if (status === 503 || status === 429) return 'serverBusy'
  if (status === 504 || status === 408) return 'serverTimeout'
  return 'serverFailed'
}

/** Basis-URL des Backends (Vite-Env, Default = relativ zum Subdir). */
export function apiBaseUrl(): string {
  const env = (import.meta as unknown as { env?: Record<string, string> }).env
  return env?.VITE_API_BASE_URL?.replace(/\/$/, '') ?? '/audio-cutter/api'
}

function filenameFromDisposition(header: string | null, fallback: string): string {
  if (!header) return fallback
  const utf8 = /filename\*=UTF-8''([^;]+)/i.exec(header)
  if (utf8) return decodeURIComponent(utf8[1])
  const plain = /filename="?([^";]+)"?/i.exec(header)
  return plain ? plain[1] : fallback
}

/**
 * Sendet die Datei zum Backend, das FFmpeg-basiert schneidet.
 * Robuste Fehlerbehandlung inkl. Timeout + Abbruch via AbortSignal.
 * @throws Error mit i18n-Schlüssel (errors.*): networkError, uploadTimeout,
 *         serverBusy, serverFileTooLarge, serverTimeout, serverUnreadable, serverFailed.
 */
export function cutOnServer(
  params: ServerCutParams,
  handlers: ServerCutHandlers = {},
): Promise<CutResult> {
  const { file, startMs, endMs, options } = params
  const { signal, onProgress, timeoutMs = 120_000 } = handlers

  return new Promise<CutResult>((resolve, reject) => {
    if (signal?.aborted) {
      reject(new DOMException('Abgebrochen', 'AbortError'))
      return
    }

    const xhr = new XMLHttpRequest()
    const url = `${apiBaseUrl()}/cut`
    xhr.open('POST', url, true)
    xhr.responseType = 'blob'
    xhr.timeout = timeoutMs

    const form = new FormData()
    form.append('startMs', String(Math.round(startMs)))
    form.append('endMs', String(Math.round(endMs)))
    form.append('format', options.format)
    form.append('mp3Bitrate', String(options.mp3Bitrate))
    form.append('fadeInMs', String(Math.round(options.fadeInMs)))
    form.append('fadeOutMs', String(Math.round(options.fadeOutMs)))
    form.append('mode', options.cutMode)
    form.append('file', file, file.name)

    const onAbort = () => xhr.abort()
    signal?.addEventListener('abort', onAbort)
    const cleanup = () => signal?.removeEventListener('abort', onAbort)

    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable && onProgress) onProgress(e.loaded / e.total)
    }

    xhr.onload = () => {
      cleanup()
      if (xhr.status >= 200 && xhr.status < 300) {
        const blob = xhr.response as Blob
        const stem = file.name.replace(/\.[^.]+$/, '') || 'audio'
        const fallback = `${stem}_cut.${FORMAT_META[options.format].ext}`
        const filename = filenameFromDisposition(
          xhr.getResponseHeader('Content-Disposition'),
          fallback,
        )
        resolve({
          blob,
          filename,
          format: options.format,
          durationMs: Math.max(0, endMs - startMs),
        })
      } else {
        // Fehlerantwort ist evtl. JSON im Blob -> auslesen.
        readBlobError(xhr.response, xhr.status).then(reject, reject)
      }
    }

    xhr.onerror = () => {
      cleanup()
      reject(new Error('networkError'))
    }
    xhr.ontimeout = () => {
      cleanup()
      reject(new Error('uploadTimeout'))
    }
    xhr.onabort = () => {
      cleanup()
      reject(new DOMException('Abgebrochen', 'AbortError'))
    }

    xhr.send(form)
  })
}

async function readBlobError(response: unknown, status: number): Promise<Error> {
  try {
    if (response instanceof Blob) {
      const text = await response.text()
      const json = JSON.parse(text) as { code?: string }
      return new Error(serverErrorKey(json.code, status))
    }
  } catch {
    /* kein JSON (z. B. HTML-Fehlerseite von Nginx) */
  }
  return new Error(serverErrorKey(undefined, status))
}

/** Health-Check für Modus-Umschaltung. */
export async function serverAvailable(timeoutMs = 4000): Promise<boolean> {
  const controller = new AbortController()
  const t = setTimeout(() => controller.abort(), timeoutMs)
  try {
    const res = await fetch(`${apiBaseUrl()}/health`, { signal: controller.signal })
    return res.ok
  } catch {
    return false
  } finally {
    clearTimeout(t)
  }
}
