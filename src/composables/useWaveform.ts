// src/composables/useWaveform.ts
// Zeichnet Waveform + Auswahlbereich + Playhead auf ein Canvas.
// Peak-Berechnung liegt in ../utils/waveform (testbar).

import { computePeaks, displayGain, peakAmplitude } from '../utils/waveform'
import { gainAt, segmentGainAt, type FadeSegment } from '../utils/fadeEnvelope'

export interface WaveformDrawOptions {
  /** Auswahl in Sekundenanteil [0..1] der Gesamtlänge. */
  regionStart: number
  regionEnd: number
  /** Playhead-Position [0..1] oder null. */
  playhead: number | null
  /** Sichtbares Fenster [0..1] der Gesamtlänge (Zoom). Default 0..1 = alles. */
  viewStart?: number
  viewEnd?: number
  /**
   * Fade-Hüllkurve als Anteil [0..1] der Gesamtlänge (startMs/endMs hier als Frac).
   * Die Waveform wird darin gedämpft gezeichnet, die Kurve mit Abdunklung darüber.
   */
  fades?: readonly FadeSegment[]
  colors: {
    waveform: string
    regionFill: string
    /** Rand des Auswahlanfangs (Start-Cursor). */
    regionStartBorder: string
    /** Rand des Auswahlendes (End-Cursor). */
    regionEndBorder: string
    playhead: string
    background: string
    axis: string
    /** Linie der Fade-Kurve. */
    fadeLine?: string
    /** Abdunklung des gedämpften Bereichs (oberhalb/unterhalb der Kurve). */
    fadeShade?: string
  }
}

export function useWaveform() {
  // Anzeige-Verstärkung je Kanal merken: der Spitzenwert der ganzen Datei wird
  // nur einmal berechnet und bleibt beim Zoomen gleich (kein Springen).
  const gainCache = new WeakMap<Float32Array, number>()
  function gainFor(channel: Float32Array): number {
    let gain = gainCache.get(channel)
    if (gain === undefined) {
      gain = displayGain(peakAmplitude(channel))
      gainCache.set(channel, gain)
    }
    return gain
  }

  function draw(
    canvas: HTMLCanvasElement,
    channel: Float32Array | null,
    opts: WaveformDrawOptions,
  ): void {
    const dpr = window.devicePixelRatio || 1
    const cssWidth = canvas.clientWidth || 800
    const cssHeight = canvas.clientHeight || 160

    // HiDPI-scharf zeichnen.
    if (
      canvas.width !== Math.round(cssWidth * dpr) ||
      canvas.height !== Math.round(cssHeight * dpr)
    ) {
      canvas.width = Math.round(cssWidth * dpr)
      canvas.height = Math.round(cssHeight * dpr)
    }
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)

    const w = cssWidth
    const h = cssHeight
    const mid = h / 2

    // Sichtfenster (Zoom): Default = ganze Datei.
    const viewStart = Math.max(0, Math.min(1, opts.viewStart ?? 0))
    const viewEnd = Math.max(viewStart, Math.min(1, opts.viewEnd ?? 1))
    const span = Math.max(1e-9, viewEnd - viewStart)
    // Absoluter Frac [0..1] -> X-Pixel im aktuellen Fenster.
    const toX = (frac: number): number => ((frac - viewStart) / span) * w

    ctx.clearRect(0, 0, w, h)
    ctx.fillStyle = opts.colors.background
    ctx.fillRect(0, 0, w, h)

    // Mittellinie
    ctx.strokeStyle = opts.colors.axis
    ctx.lineWidth = 1
    ctx.beginPath()
    ctx.moveTo(0, mid)
    ctx.lineTo(w, mid)
    ctx.stroke()

    // Waveform – nur den sichtbaren Sample-Ausschnitt zeichnen (Zoom = Beats sichtbar).
    if (channel && channel.length > 0) {
      const from = Math.max(0, Math.floor(viewStart * channel.length))
      const to = Math.min(channel.length, Math.ceil(viewEnd * channel.length))
      const slice = to > from ? channel.subarray(from, to) : channel
      const peaks = computePeaks(slice, w)
      const gain = gainFor(channel)
      const fades = opts.fades ?? []
      const colW = peaks.length > 0 ? span / peaks.length : 0
      ctx.strokeStyle = opts.colors.waveform
      ctx.lineWidth = 1
      ctx.beginPath()
      for (let x = 0; x < peaks.length; x++) {
        const { min, max } = peaks[x]
        // Fade-Vorschau: Spalte mit der Hüllkurve an ihrer Mitte dämpfen.
        const g = fades.length > 0 ? gain * gainAt(fades, viewStart + (x + 0.5) * colW) : gain
        const yMax = Math.max(0, mid - max * g * mid)
        const yMin = Math.min(h, mid - min * g * mid)
        ctx.moveTo(x + 0.5, yMax)
        ctx.lineTo(x + 0.5, yMin)
      }
      ctx.stroke()
    }

    // Auswahlbereich (auf das sichtbare Fenster geclippt).
    const xStart = Math.max(0, Math.min(w, toX(opts.regionStart)))
    const xEnd = Math.max(0, Math.min(w, toX(opts.regionEnd)))
    if (xEnd > xStart) {
      ctx.fillStyle = opts.colors.regionFill
      ctx.fillRect(xStart, 0, Math.max(1, xEnd - xStart), h)
    }
    // Randlinien getrennt einfaerben: Anfang = gelb, Ende = rot.
    ctx.lineWidth = 2
    // Startrand nur zeichnen, wenn er im Fenster liegt.
    if (opts.regionStart >= viewStart && opts.regionStart <= viewEnd) {
      const xs = toX(opts.regionStart)
      ctx.strokeStyle = opts.colors.regionStartBorder
      ctx.beginPath()
      ctx.moveTo(xs + 0.5, 0)
      ctx.lineTo(xs + 0.5, h)
      ctx.stroke()
    }
    if (opts.regionEnd >= viewStart && opts.regionEnd <= viewEnd) {
      const xe = toX(opts.regionEnd)
      ctx.strokeStyle = opts.colors.regionEndBorder
      ctx.beginPath()
      ctx.moveTo(xe - 0.5, 0)
      ctx.lineTo(xe - 0.5, h)
      ctx.stroke()
    }

    // Fade-Kurven: gedämpften Bereich abdunkeln + Kurve (oben/unten gespiegelt).
    for (const seg of opts.fades ?? []) {
      if (seg.endMs < viewStart || seg.startMs > viewEnd) continue
      const xa = toX(seg.startMs)
      const xb = toX(seg.endMs)
      // Stützstellen: ca. alle 2 px im sichtbaren Teil, mind. 2, höchstens 512.
      const visA = Math.max(0, xa)
      const visB = Math.min(w, xb)
      const n =
        seg.curve === 'linear' ? 1 : Math.max(2, Math.min(512, Math.ceil((visB - visA) / 2)))
      const pts: Array<[number, number]> = []
      for (let k = 0; k <= n; k++) {
        const x = visA + ((visB - visA) * k) / n
        const frac = viewStart + (x / w) * span
        pts.push([x, segmentGainAt(seg, frac)])
      }
      if (opts.colors.fadeShade) {
        ctx.fillStyle = opts.colors.fadeShade
        ctx.beginPath()
        ctx.moveTo(visA, 0)
        for (const [x, g] of pts) ctx.lineTo(x, mid - g * mid)
        ctx.lineTo(visB, 0)
        ctx.closePath()
        ctx.moveTo(visA, h)
        for (const [x, g] of pts) ctx.lineTo(x, mid + g * mid)
        ctx.lineTo(visB, h)
        ctx.closePath()
        ctx.fill()
      }
      if (opts.colors.fadeLine) {
        ctx.strokeStyle = opts.colors.fadeLine
        ctx.lineWidth = 1.5
        ctx.beginPath()
        pts.forEach(([x, g], k) =>
          k === 0 ? ctx.moveTo(x, mid - g * mid) : ctx.lineTo(x, mid - g * mid),
        )
        pts.forEach(([x, g], k) =>
          k === 0 ? ctx.moveTo(x, mid + g * mid) : ctx.lineTo(x, mid + g * mid),
        )
        ctx.stroke()
      }
    }

    // Playhead (nur wenn im Fenster sichtbar).
    if (opts.playhead !== null && opts.playhead >= viewStart && opts.playhead <= viewEnd) {
      const xp = toX(opts.playhead)
      ctx.strokeStyle = opts.colors.playhead
      ctx.lineWidth = 1.5
      ctx.beginPath()
      ctx.moveTo(xp + 0.5, 0)
      ctx.lineTo(xp + 0.5, h)
      ctx.stroke()
    }
  }

  return { draw }
}
