// src/utils/fadeEnvelope.ts
// Reine Funktionen für die Live-Vorschau der Fades (Waveform + Wiedergabe).
//
// Die Fades werden beim Schnitt auf das ERGEBNIS angewendet (siehe cutChannels
// in sliceBuffer.ts), mit wählbarer Kurvenform (utils/fadeCurves.ts). Hier wird
// dieselbe Hüllkurve auf die Zeitachse des AKTUELLEN Puffers zurückgerechnet,
// damit sie schon vor dem Schnitt sichtbar und hörbar ist:
//   - "behalten" (applyFade): Fade-In ab Auswahlanfang, Fade-Out bis
//     Auswahlende, jeweils auf die halbe Ergebnislänge begrenzt.
//   - "entfernen" (applySeamFade): Fade-Out endet am Auswahlanfang, Fade-In
//     beginnt am Auswahlende – also vor und nach der Schnittstelle. Jeder Fade
//     ist auf den Teil vor bzw. nach der Auswahl begrenzt; die Auswahl selbst
//     fällt weg und wird übersprungen.

import type { CutMode, CutRegion, FadeCurve } from '../types/audio'
import { fadeCurveGain } from './fadeCurves'

/**
 * Abschnitt eines Fades auf der Zeitachse des aktuellen Puffers.
 * fromP/toP = Fortschritt (0..1) innerhalb des Fades an startMs/endMs.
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

  if (cutMode === 'remove') {
    if (dur - regionLen <= 0) return []
    // Fade-Out bis zur Schnittstelle (Teil davor), Fade-In ab ihr (Teil danach).
    const fadeOut = Math.min(finiteNonNeg(fadeOutMs), start)
    const fadeIn = Math.min(finiteNonNeg(fadeInMs), dur - end)
    const segs: FadeSegment[] = []
    if (fadeOut > 0) {
      segs.push({
        startMs: start - fadeOut,
        endMs: start,
        fromP: 0,
        toP: 1,
        kind: 'out',
        curve: fadeOutCurve,
      })
    }
    if (fadeIn > 0) {
      segs.push({
        startMs: end,
        endMs: end + fadeIn,
        fromP: 0,
        toP: 1,
        kind: 'in',
        curve: fadeInCurve,
      })
    }
    return segs
  }

  // "behalten": Ergebnis = Auswahl; Fades auf die halbe Länge begrenzt.
  if (regionLen <= 0) return []
  const maxFade = regionLen / 2
  const fadeIn = Math.min(finiteNonNeg(fadeInMs), maxFade)
  const fadeOut = Math.min(finiteNonNeg(fadeOutMs), maxFade)
  const segs: FadeSegment[] = []
  if (fadeIn > 0) {
    segs.push({
      startMs: start,
      endMs: start + fadeIn,
      fromP: 0,
      toP: 1,
      kind: 'in',
      curve: fadeInCurve,
    })
  }
  if (fadeOut > 0) {
    segs.push({
      startMs: end - fadeOut,
      endMs: end,
      fromP: 0,
      toP: 1,
      kind: 'out',
      curve: fadeOutCurve,
    })
  }
  return segs
}

/** Verstärkung der Hüllkurve an Position ms (außerhalb aller Abschnitte = 1). */
export function gainAt(segments: readonly FadeSegment[], ms: number): number {
  for (const s of segments) {
    if (ms >= s.startMs && ms <= s.endMs) return segmentGainAt(s, ms)
  }
  return 1
}
