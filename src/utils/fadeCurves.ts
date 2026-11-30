// src/utils/fadeCurves.ts
// Kurvenformen für Fade-In/-Out. Eine Kurve bildet den Fortschritt t ∈ [0, 1]
// eines Fade-Ins auf die Verstärkung g ∈ [0, 1] ab (g(0) = 0, g(1) = 1).
// Ein Fade-Out nutzt dieselbe Kurve gespiegelt: g_out(t) = g(1 - t).
// Einzige Quelle für Schnitt/Export (applyFade), Waveform und Vorschau.

import type { FadeCurve } from '../types/audio'

/** Alle Kurven in der Reihenfolge der Auswahlliste. */
export const FADE_CURVES: readonly FadeCurve[] = [
  'linear',
  'exponential',
  'logarithmic',
  'sCurve',
  'equalPower',
]

/** Dynamikumfang der exponentiellen/logarithmischen Kurve: 60 dB (Faktor 1000). */
const EXP_RANGE = 1000

/** Verstärkung (0..1) der Fade-In-Kurve beim Fortschritt t (0..1, wird begrenzt). */
export function fadeCurveGain(curve: FadeCurve, t: number): number {
  const x = Number.isFinite(t) ? Math.min(1, Math.max(0, t)) : 0
  switch (curve) {
    case 'linear':
      return x
    case 'exponential':
      // Linear in dB (-60 dB -> 0 dB), auf exakt 0..1 normiert: langsam, dann schnell.
      return (Math.pow(EXP_RANGE, x) - 1) / (EXP_RANGE - 1)
    case 'logarithmic':
      // Spiegelbild der exponentiellen Kurve: schnell, dann langsam.
      return 1 - (Math.pow(EXP_RANGE, 1 - x) - 1) / (EXP_RANGE - 1)
    case 'sCurve':
      // Sanfter Anfang und sanftes Ende (Kosinus-S-Kurve).
      return 0.5 - 0.5 * Math.cos(Math.PI * x)
    case 'equalPower':
      // Viertelsinus: konstante Leistung, klingt in der Mitte lauter als linear.
      return Math.sin((Math.PI / 2) * x)
    default: {
      const exhaustive: never = curve
      return exhaustive
    }
  }
}

/** Typwächter für Werte aus Formularen/Snapshots. */
export function isFadeCurve(v: unknown): v is FadeCurve {
  return typeof v === 'string' && (FADE_CURVES as readonly string[]).includes(v)
}
