// src/composables/useAudioEngine.ts
// Browser-seitige Audio-Verarbeitung (Web Audio API + lamejs).
// Kapselt alle nicht-testbaren Browser-APIs; die eigentliche Logik liegt in ../utils.
// MP3- und FLAC-Encoding laufen im Web Worker (Fortschritt + Abbruch); Sync-Fallback
// ohne Worker. AAC/Opus nutzen die WebCodecs-API (siehe useWebCodecsEncoder).

import { Mp3Encoder } from '@breezystack/lamejs'
import type { AudioMeta, CutRegion, CutResult, DecodedAudio, ExportOptions } from '../types/audio'
import { samplesToMs } from '../utils/audioMath'
import { encodeWav } from '../utils/wavEncoder'
import { channelCountFor, encodeMp3Blocks } from '../utils/mp3Encoder'
import { encodeFlac, FLAC_MAX_CHANNELS } from '../utils/flacEncoder'
import { floatToInt16 } from '../utils/sliceBuffer'
import { FORMAT_META } from '../utils/formats'
import { gainAt, segmentGainAt, type FadeSegment } from '../utils/fadeEnvelope'
import type { FlacWorkerRequest } from '../types/flacWorker'
import { encodeMp3InWorker, workerSupported } from './useMp3Worker'
import { runEncoderWorker } from './useEncoderWorker'
import { encodeWithWebCodecs } from './useWebCodecsEncoder'

/** Optionale Steuerung für {@link useAudioEngine.encode}. */
export interface CutControls {
  signal?: AbortSignal
  onProgress?: (fraction: number) => void
}

let sharedCtx: AudioContext | null = null

/** Stützstellen-Abstand (ms) und Obergrenze für nicht-lineare Fade-Kurven. */
const FADE_STEP_MS = 10
const FADE_MAX_STEPS = 128

function getContext(): AudioContext {
  if (!sharedCtx) {
    const Ctor =
      window.AudioContext ??
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
    sharedCtx = new Ctor()
  }
  return sharedCtx
}

/**
 * Abtastrate, mit der dekodiert werden soll, oder null (= Geräterate wie bisher).
 * Nur übliche Raten ab 32 kHz: Darunter melden manche Container (HE-AAC mit
 * SBR) nur die halbe Kernrate – dort wäre die Geräterate die bessere Wahl.
 */
export function usableSourceRate(rate: unknown): number | null {
  if (typeof rate !== 'number' || !Number.isFinite(rate)) return null
  const r = Math.round(rate)
  return r >= 32_000 && r <= 192_000 ? r : null
}

/** Abtastrate der Datei aus dem Container lesen (mediabunny); null bei Fehler. */
async function detectSourceRate(file: File): Promise<number | null> {
  try {
    const mb = await import('mediabunny')
    const input = new mb.Input({ formats: mb.ALL_FORMATS, source: new mb.BlobSource(file) })
    try {
      const track = await input.getPrimaryAudioTrack()
      return usableSourceRate(track?.sampleRate)
    } finally {
      input.dispose()
    }
  } catch {
    return null
  }
}

/**
 * Dekodiert mit der Abtastrate der Datei statt der des Ausgabegeräts
 * (decodeAudioData rechnet sonst auf die Rate des AudioContext um). Schlägt
 * das fehl oder ist die Rate unbekannt, wird wie bisher der gemeinsame
 * AudioContext benutzt.
 */
async function decodeAtSourceRate(file: File, arrayBuffer: ArrayBuffer): Promise<AudioBuffer> {
  const rate = await detectSourceRate(file)
  if (rate !== null && typeof OfflineAudioContext !== 'undefined') {
    try {
      // slice(0) -> Kopie, da decodeAudioData den Buffer "detached".
      return await new OfflineAudioContext(1, 1, rate).decodeAudioData(arrayBuffer.slice(0))
    } catch {
      /* Fallback unten */
    }
  }
  return getContext().decodeAudioData(arrayBuffer.slice(0))
}

export function useAudioEngine() {
  /**
   * Dekodiert eine Datei zu rohen Kanaldaten + Metadaten.
   * @throws Error mit stabilem Code ('decodeFailed') für die i18n-Auflösung im UI.
   */
  async function decode(file: File): Promise<{ meta: AudioMeta; decoded: DecodedAudio }> {
    const arrayBuffer = await file.arrayBuffer()
    let audioBuffer: AudioBuffer
    try {
      audioBuffer = await decodeAtSourceRate(file, arrayBuffer)
    } catch {
      throw new Error('decodeFailed')
    }

    const channels: Float32Array[] = []
    for (let ch = 0; ch < audioBuffer.numberOfChannels; ch++) {
      // getChannelData liefert eine Referenz -> kopieren, um AudioBuffer nicht zu binden.
      channels.push(new Float32Array(audioBuffer.getChannelData(ch)))
    }

    const meta: AudioMeta = {
      name: file.name,
      size: file.size,
      mimeType: file.type || 'audio/unknown',
      durationMs: audioBuffer.duration * 1000,
      sampleRate: audioBuffer.sampleRate,
      numberOfChannels: audioBuffer.numberOfChannels,
    }
    return { meta, decoded: { sampleRate: audioBuffer.sampleRate, channels } }
  }

  /**
   * Kodiert den (bereits geschnittenen) Puffer im Browser.
   * Die Schnitte + Fades wurden im kumulativen Editor bereits auf den Puffer
   * angewendet – hier wird nur noch der finale Zustand encodiert.
   * - WAV: synchron · MP3/FLAC: Worker (nicht-blockierend) · AAC/Opus: WebCodecs
   * @throws DOMException('AbortError') bei Abbruch, Error('emptyRegion') bei leerem Puffer,
   *         Error('formatNotInBrowser') für Formate ohne Browser-Encoder (OGG).
   */
  async function encode(
    decoded: DecodedAudio,
    options: ExportOptions,
    baseName: string,
    controls: CutControls = {},
  ): Promise<CutResult> {
    const { signal, onProgress } = controls
    const { sampleRate, channels } = decoded
    if (channels.length === 0 || channels[0].length === 0) {
      throw new Error('emptyRegion')
    }

    const durationMs = samplesToMs(channels[0].length, sampleRate)
    const stem = baseName.replace(/\.[^.]+$/, '') || 'audio'
    const format = options.format
    const fmt = FORMAT_META[format]
    const result = (data: BlobPart): CutResult => ({
      blob: new Blob([data], { type: fmt.mime }),
      filename: `${stem}_cut.${fmt.ext}`,
      format,
      durationMs,
    })

    switch (format) {
      case 'wav': {
        const wav = encodeWav(channels, sampleRate, options.wavBitDepth)
        onProgress?.(1)
        return result(wav)
      }
      case 'mp3': {
        // Kopien übergeben: Der Transfer an den Worker würde sonst die Puffer des
        // Editors (Waveform, Vorschau, Undo) "detachen".
        let mp3: Uint8Array<ArrayBuffer>
        if (workerSupported()) {
          const copies = channels.slice(0, 2).map((c) => c.slice())
          mp3 = await encodeMp3InWorker(copies, sampleRate, options.mp3Bitrate, {
            signal,
            onProgress,
          })
        } else {
          if (signal?.aborted) throw new DOMException('Abgebrochen.', 'AbortError')
          const encoder = new Mp3Encoder(channelCountFor(channels), sampleRate, options.mp3Bitrate)
          mp3 = encodeMp3Blocks(channels, encoder, onProgress)
        }
        return result(mp3)
      }
      case 'flac': {
        // 16-bit-Kopien erzeugen (halbe Datenmenge) und per Transfer übergeben.
        const pcm = channels.slice(0, FLAC_MAX_CHANNELS).map(floatToInt16)
        let flac: Uint8Array<ArrayBuffer>
        if (workerSupported()) {
          const req: FlacWorkerRequest = { channels: pcm, sampleRate }
          flac = await runEncoderWorker(
            () =>
              new Worker(new URL('../workers/flac.worker.ts', import.meta.url), { type: 'module' }),
            req,
            pcm.map((c) => c.buffer),
            { signal, onProgress },
          )
        } else {
          if (signal?.aborted) throw new DOMException('Abgebrochen.', 'AbortError')
          flac = encodeFlac(pcm, sampleRate, { onProgress })
        }
        return result(flac)
      }
      case 'aac':
      case 'webm': {
        const data = await encodeWithWebCodecs(channels, sampleRate, format, options.mp3Bitrate, {
          signal,
          onProgress,
        })
        return result(data)
      }
      case 'ogg':
        throw new Error('formatNotInBrowser')
      default: {
        const unreachable: never = format
        throw new Error(`Unbekanntes Format: ${String(unreachable)}`)
      }
    }
  }

  /** Kodiert den aktuellen Puffer verlustfrei als WAV-Blob (für den Server-Upload). */
  function toWavBlob(decoded: DecodedAudio): Blob {
    const wav = encodeWav(decoded.channels, decoded.sampleRate)
    return new Blob([wav], { type: 'audio/wav' })
  }

  /**
   * Erzeugt einen Vorschau-Player für den Bereich [startMs, endMs].
   * Unterstützt Pause/Resume/Stop und meldet die Live-Position (ms) via onTime.
   * Web Audio kennt kein natives Pause -> beim Fortsetzen wird eine neue
   * BufferSource ab der eingefrorenen Position gestartet.
   * Lautstärke: alle Quellen laufen über EINEN GainNode (live per setGain).
   * Fades: ein zweiter GainNode trägt die Fade-Hüllkurve (Zeitachse des Puffers),
   * damit Fade-In/-Out schon vor dem Schnitt hörbar sind (live per setFades).
   */
  function createRegionPlayer(
    decoded: DecodedAudio,
    region: CutRegion,
    callbacks: { onTime: (ms: number) => void; onEnded: () => void },
    options: { gain?: number; fades?: readonly FadeSegment[] } = {},
  ): RegionPlayer {
    const ctx = getContext()
    const gainNode = ctx.createGain()
    gainNode.gain.value = safeGain(options.gain ?? 1)
    // Kette: BufferSource -> fadeNode (Hüllkurve) -> gainNode (Lautstärke) -> Ausgang.
    const fadeNode = ctx.createGain()
    fadeNode.connect(gainNode)
    let fades: readonly FadeSegment[] = options.fades ?? []
    const { sampleRate, channels } = decoded
    const buffer = ctx.createBuffer(channels.length, channels[0].length, sampleRate)
    // Unsere Kanäle sind ArrayBuffer-gestützt; copyToChannel verlangt seit TS 5.7 diesen Buffertyp.
    for (let ch = 0; ch < channels.length; ch++) {
      buffer.copyToChannel(channels[ch] as Float32Array<ArrayBuffer>, ch)
    }

    const startMs = Math.max(0, region.startMs)
    const endMs = Math.max(startMs, region.endMs)

    let src: AudioBufferSourceNode | null = null
    let anchorCtxTime = 0 // ctx.currentTime beim letzten (Neu-)Start
    let anchorMs = startMs // Position beim letzten (Neu-)Start
    let posMs = startMs
    let paused = false
    let raf = 0

    function computePos(): number {
      return anchorMs + (ctx.currentTime - anchorCtxTime) * 1000
    }

    /**
     * Plant die Fade-Hüllkurve ab Position fromMs bis endMs auf fadeNode ein.
     * Nicht-lineare Kurven werden als Folge kurzer linearer Rampen angenähert
     * (max. ~10 ms bzw. 128 Stützstellen je Abschnitt).
     * Bezug: anchorMs/anchorCtxTime der laufenden Quelle.
     */
    function scheduleFades(fromMs: number): void {
      const param = fadeNode.gain
      const now = ctx.currentTime
      const toCtx = (ms: number): number => Math.max(now, anchorCtxTime + (ms - anchorMs) / 1000)
      param.cancelScheduledValues(0)
      param.setValueAtTime(gainAt(fades, fromMs), now)
      for (const seg of fades) {
        if (seg.endMs <= fromMs || seg.startMs >= endMs) continue
        const a = Math.max(seg.startMs, fromMs)
        const b = Math.min(seg.endMs, endMs)
        if (seg.startMs > fromMs) param.setValueAtTime(segmentGainAt(seg, a), toCtx(a))
        const steps =
          seg.curve === 'linear'
            ? 1
            : Math.max(1, Math.min(FADE_MAX_STEPS, Math.ceil((b - a) / FADE_STEP_MS)))
        for (let k = 1; k <= steps; k++) {
          const ms = a + ((b - a) * k) / steps
          param.linearRampToValueAtTime(segmentGainAt(seg, ms), toCtx(ms))
        }
        // Nach dem Abschnitt wieder unverändert (1), sofern nicht direkt der nächste folgt.
        if (seg.endMs < endMs) {
          param.setValueAtTime(gainAt(fades, seg.endMs + 1e-6), toCtx(seg.endMs))
        }
      }
    }

    function tick(): void {
      if (!src) return
      posMs = computePos()
      if (posMs >= endMs) {
        posMs = endMs
        callbacks.onTime(posMs)
        stopSrc()
        releaseGain()
        paused = false
        posMs = startMs
        callbacks.onEnded()
        return
      }
      callbacks.onTime(posMs)
      raf = requestAnimationFrame(tick)
    }

    function stopSrc(): void {
      cancelAnimationFrame(raf)
      raf = 0
      if (src) {
        try {
          src.onended = null
          src.stop()
        } catch {
          /* bereits gestoppt */
        }
        try {
          src.disconnect()
        } catch {
          /* ignore */
        }
        src = null
      }
    }

    function releaseGain(): void {
      try {
        fadeNode.disconnect()
        gainNode.disconnect()
      } catch {
        /* ignore */
      }
    }

    function startFrom(ms: number): void {
      if (ctx.state === 'suspended') void ctx.resume()
      stopSrc()
      src = ctx.createBufferSource()
      src.buffer = buffer
      // Doppeltes connect() ist in Web Audio ein No-op (z. B. nach Pause).
      fadeNode.connect(gainNode)
      gainNode.connect(ctx.destination)
      src.connect(fadeNode)
      anchorMs = Math.min(Math.max(ms, startMs), endMs)
      anchorCtxTime = ctx.currentTime
      posMs = anchorMs
      paused = false
      const durSec = Math.max(0, (endMs - anchorMs) / 1000)
      scheduleFades(anchorMs)
      src.start(0, anchorMs / 1000, durSec)
      raf = requestAnimationFrame(tick)
    }

    // Sofort losspielen.
    startFrom(startMs)

    return {
      pause(): number {
        if (paused || !src) return posMs
        posMs = Math.min(computePos(), endMs)
        stopSrc()
        paused = true
        return posMs
      },
      resume(): void {
        if (paused) startFrom(posMs)
      },
      stop(): void {
        stopSrc()
        releaseGain()
        paused = false
        posMs = startMs
      },
      currentMs(): number {
        return posMs
      },
      isPaused(): boolean {
        return paused
      },
      setGain(gain: number): void {
        // Kurze Glättung (~15 ms) gegen Knackser beim Ziehen des Reglers.
        gainNode.gain.setTargetAtTime(safeGain(gain), ctx.currentTime, 0.015)
      },
      setFades(next: readonly FadeSegment[]): void {
        fades = next
        // Läuft die Wiedergabe, ab der aktuellen Position neu einplanen; bei Pause
        // greift die neue Kurve beim Fortsetzen (startFrom).
        if (src && !paused) scheduleFades(computePos())
      },
    }
  }

  return { decode, encode, toWavBlob, createRegionPlayer }
}

/** Ungültige/negative Verstärkung abfangen (GainNode wirft sonst bei NaN). */
function safeGain(gain: number): number {
  return Number.isFinite(gain) ? Math.max(0, gain) : 1
}

/** Steuer-Handle eines laufenden Vorschau-Players. */
export interface RegionPlayer {
  /** Hält an und liefert die aktuelle Position (ms). */
  pause(): number
  /** Setzt ab der eingefrorenen Position fort. */
  resume(): void
  /** Stoppt und setzt auf den Bereichsanfang zurück. */
  stop(): void
  /** Aktuelle Position (ms). */
  currentMs(): number
  isPaused(): boolean
  /** Lautstärke live ändern (linearer Faktor, 1 = unverändert). */
  setGain(gain: number): void
  /** Fade-Hüllkurve live ändern (Zeitachse des Puffers, siehe fadeEnvelope). */
  setFades(fades: readonly FadeSegment[]): void
}
