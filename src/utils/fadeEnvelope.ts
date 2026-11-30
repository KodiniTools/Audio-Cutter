// src/utils/fadeEnvelope.ts
// Reine Funktionen für die Live-Vorschau der Fades (Waveform + Wiedergabe).
//
// Die Fades werden beim Schnitt auf das ERGEBNIS angewendet (siehe applyFade in
// sliceBuffer.ts): linear 0→1 am Anfang und 1→0 am Ende, jeweils auf die halbe
// Ergebnislänge begrenzt. Hier wird dieselbe Hüllkurve auf die Zeitachse des
// AKTUELLEN Puffers zurückgerechnet, damit sie schon vor dem Schnitt sichtbar und
// hörbar ist:
//   - "behalten": Fade-In ab Auswahlanfang, Fade-Out bis Auswahlende.
//   - "entfernen": Fade-In ab Dateianfang, Fade-Out bis Dateiende (die Auswahl
//     selbst fällt weg und wird übersprungen).

import type { CutMode, CutRegion } from '../types/audio'

/** Linearer Verstärkungsverlauf auf der Zeitachse des aktuellen Puffers. */
export interface FadeSegment {
  startMs: number
  endMs: number
  /** Verstärkung (0..1) bei startMs. */
  fromGain: number
  /** Verstärkung (0..1) bei endMs. */
  toGain: number
}

function finiteNonNeg(v: number): number {
  return Number.isFinite(v) ? Math.max(0, v) : 0
}

/**
 * Berechnet die Fade-Segmente (sortiert, nicht überlappend) für die aktuelle
 * Auswahl und Aktion. Leeres Array = keine Fades / keine gültige Auswahl.
 */
export function fadeSegments(
  durationMs: number,
  region: CutRegion,
  cutMode: CutMode,
  fadeInMs: number,
  fadeOutMs: number,
): FadeSegment[] {
  const dur = finiteNonNeg(durationMs)
  const start = Math.min(finiteNonNeg(region.startMs), dur)
  const end = Math.min(Math.max(finiteNonNeg(region.endMs), start), dur)
  const regionLen = end - start
  // Länge des Schnittergebnisses (Zeitachse, auf der applyFade arbeitet).
  const outLen = cutMode === 'remove' ? dur - regionLen : regionLen
  if (outLen <= 0) return []

  const maxFade = outLen / 2
  const fadeIn = Math.min(finiteNonNeg(fadeInMs), maxFade)
  const fadeOut = Math.min(finiteNonNeg(fadeOutMs), maxFade)

  // Segmente auf der Ergebnis-Zeitachse.
  const outSegs: FadeSegment[] = []
  if (fadeIn > 0) outSegs.push({ startMs: 0, endMs: fadeIn, fromGain: 0, toGain: 1 })
  if (fadeOut > 0) {
    outSegs.push({ startMs: outLen - fadeOut, endMs: outLen, fromGain: 1, toGain: 0 })
  }

  if (cutMode === 'keep') {
    return outSegs.map((s) => ({ ...s, startMs: s.startMs + start, endMs: s.endMs + start }))
  }

  // "entfernen": Ergebnis t < start -> Quelle t; t >= start -> Quelle t + regionLen.
  // Ein Segment, das die Schnittstelle überquert, wird an ihr geteilt.
  const result: FadeSegment[] = []
  for (const s of outSegs) {
    if (s.endMs <= start || regionLen === 0) {
      result.push({ ...s })
    } else if (s.startMs >= start) {
      result.push({ ...s, startMs: s.startMs + regionLen, endMs: s.endMs + regionLen })
    } else {
      const k = (start - s.startMs) / (s.endMs - s.startMs)
      const splitGain = s.fromGain + (s.toGain - s.fromGain) * k
      result.push({ startMs: s.startMs, endMs: start, fromGain: s.fromGain, toGain: splitGain })
      result.push({
        startMs: end,
        endMs: s.endMs + regionLen,
        fromGain: splitGain,
        toGain: s.toGain,
      })
    }
  }
  return result
}

/** Verstärkung der Hüllkurve an Position ms (außerhalb aller Segmente = 1). */
export function gainAt(segments: readonly FadeSegment[], ms: number): number {
  for (const s of segments) {
    if (ms >= s.startMs && ms <= s.endMs) {
      const len = s.endMs - s.startMs
      if (len <= 0) return s.toGain
      return s.fromGain + (s.toGain - s.fromGain) * ((ms - s.startMs) / len)
    }
  }
  return 1
}
