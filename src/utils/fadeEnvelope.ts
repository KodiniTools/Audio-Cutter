// src/utils/fadeEnvelope.ts
// Reine Funktionen für die Live-Vorschau der Fades (Waveform + Wiedergabe).
//
// Die Fades werden beim Schnitt auf das ERGEBNIS angewendet (siehe applyFade in
// sliceBuffer.ts): Fade-In am Anfang, Fade-Out am Ende, jeweils auf die halbe
// Ergebnislänge begrenzt und mit wählbarer Kurvenform (utils/fadeCurves.ts).
// Hier wird dieselbe Hüllkurve auf die Zeitachse des AKTUELLEN Puffers
// zurückgerechnet, damit sie schon vor dem Schnitt sichtbar und hörbar ist:
//   - "behalten": Fade-In ab Auswahlanfang, Fade-Out bis Auswahlende.
//   - "entfernen": Fade-In ab Dateianfang, Fade-Out bis Dateiende (die Auswahl
//     selbst fällt weg und wird übersprungen).

import type { CutMode, CutRegion, FadeCurve } from '../types/audio'
import { fadeCurveGain } from './fadeCurves'

/**
 * Abschnitt eines Fades auf der Zeitachse des aktuellen Puffers.
 * fromP/toP = Fortschritt (0..1) innerhalb des GANZEN Fades an startMs/endMs;
 * ein Fade, der in "entfernen" die Schnittstelle überquert, besteht aus zwei
 * Abschnitten mit gemeinsamem Fortschritt an der Teilungsstelle.
 */
export interface FadeSegment {
  startMs: number
  endMs: number
  fromP: number
  toP: number
  kind: 'in' | 'out'
  curve: FadeCurve
}

/** Verstärkung eines Fades beim Fortschritt p (0..1). */
export function fadeGain(kind: 'in' | 'out', curve: FadeCurve, p: number): number {
  return fadeCurveGain(curve, kind === 'in' ? p : 1 - p)
}

/** Verstärkung eines Abschnitts an Position ms (auf den Abschnitt begrenzt). */
export function segmentGainAt(seg: FadeSegment, ms: number): number {
  const len = seg.endMs - seg.startMs
  const k = len > 0 ? Math.min(1, Math.max(0, (ms - seg.startMs) / len)) : 1
  return fadeGain(seg.kind, seg.curve, seg.fromP + (seg.toP - seg.fromP) * k)
}

function finiteNonNeg(v: number): number {
  return Number.isFinite(v) ? Math.max(0, v) : 0
}

/**
 * Berechnet die Fade-Abschnitte (sortiert, nicht überlappend) für die aktuelle
 * Auswahl und Aktion. Leeres Array = keine Fades / keine gültige Auswahl.
 */
export function fadeSegments(
  durationMs: number,
  region: CutRegion,
  cutMode: CutMode,
  fadeInMs: number,
  fadeOutMs: number,
  fadeInCurve: FadeCurve = 'linear',
  fadeOutCurve: FadeCurve = 'linear',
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

  // Abschnitte auf der Ergebnis-Zeitachse.
  const outSegs: FadeSegment[] = []
  if (fadeIn > 0) {
    outSegs.push({ startMs: 0, endMs: fadeIn, fromP: 0, toP: 1, kind: 'in', curve: fadeInCurve })
  }
  if (fadeOut > 0) {
    outSegs.push({
      startMs: outLen - fadeOut,
      endMs: outLen,
      fromP: 0,
      toP: 1,
      kind: 'out',
      curve: fadeOutCurve,
    })
  }

  if (cutMode === 'keep') {
    return outSegs.map((s) => ({ ...s, startMs: s.startMs + start, endMs: s.endMs + start }))
  }

  // "entfernen": Ergebnis t < start -> Quelle t; t >= start -> Quelle t + regionLen.
  // Ein Abschnitt, der die Schnittstelle überquert, wird an ihr geteilt.
  const result: FadeSegment[] = []
  for (const s of outSegs) {
    if (s.endMs <= start || regionLen === 0) {
      result.push({ ...s })
    } else if (s.startMs >= start) {
      result.push({ ...s, startMs: s.startMs + regionLen, endMs: s.endMs + regionLen })
    } else {
      const k = (start - s.startMs) / (s.endMs - s.startMs)
      const splitP = s.fromP + (s.toP - s.fromP) * k
      result.push({ ...s, endMs: start, toP: splitP })
      result.push({ ...s, startMs: end, endMs: s.endMs + regionLen, fromP: splitP })
    }
  }
  return result
}

/** Verstärkung der Hüllkurve an Position ms (außerhalb aller Abschnitte = 1). */
export function gainAt(segments: readonly FadeSegment[], ms: number): number {
  for (const s of segments) {
    if (ms >= s.startMs && ms <= s.endMs) return segmentGainAt(s, ms)
  }
  return 1
}
