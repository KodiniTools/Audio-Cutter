// src/utils/sliceBuffer.ts
// Reine Funktionen zum sample-genauen Schneiden und für Fades.
// Arbeiten auf Float32Array[] (ein Array pro Kanal) – kein Web-Audio-Objekt nötig.

import type { CutMode, FadeCurve } from '../types/audio'
import { fadeCurveGain } from './fadeCurves'

/**
 * Schneidet alle Kanäle auf [startSample, endSample).
 * Indizes werden defensiv auf gültige Grenzen geklemmt.
 */
export function sliceChannels(
  channels: Float32Array[],
  startSample: number,
  endSample: number,
): Float32Array[] {
  if (channels.length === 0) return []
  const total = channels[0].length
  const start = Math.max(0, Math.min(Math.round(startSample), total))
  const end = Math.max(start, Math.min(Math.round(endSample), total))
  // slice() erzeugt eine Kopie -> Original bleibt unverändert (keine Seiteneffekte).
  return channels.map((ch) => ch.slice(start, end))
}

/**
 * Entfernt [startSample, endSample) aus allen Kanälen und verbindet den Teil
 * davor mit dem Teil danach (inverser Modus). Indizes werden geklemmt.
 */
export function removeRegion(
  channels: Float32Array[],
  startSample: number,
  endSample: number,
): Float32Array[] {
  if (channels.length === 0) return []
  const total = channels[0].length
  const start = Math.max(0, Math.min(Math.round(startSample), total))
  const end = Math.max(start, Math.min(Math.round(endSample), total))
  const headLen = start
  const tailLen = total - end
  return channels.map((ch) => {
    const out = new Float32Array(headLen + tailLen)
    if (headLen > 0) out.set(ch.subarray(0, start), 0)
    if (tailLen > 0) out.set(ch.subarray(end, total), headLen)
    return out
  })
}

/**
 * Fade-In/Fade-Out in-place auf bereits geschnittene Kanäle anwenden.
 * fadeIn/fadeOut werden so begrenzt, dass sie sich nicht überlappen.
 * Kurvenform je Fade wählbar (Standard linear = bisheriges Verhalten).
 */
export function applyFade(
  channels: Float32Array[],
  sampleRate: number,
  fadeInMs: number,
  fadeOutMs: number,
  fadeInCurve: FadeCurve = 'linear',
  fadeOutCurve: FadeCurve = 'linear',
): void {
  if (channels.length === 0) return
  const length = channels[0].length
  if (length === 0) return

  const maxFade = Math.floor(length / 2)
  const fadeIn = Math.min(Math.round((Math.max(0, fadeInMs) / 1000) * sampleRate), maxFade)
  const fadeOut = Math.min(Math.round((Math.max(0, fadeOutMs) / 1000) * sampleRate), maxFade)

  // Verstärkung je Position einmal berechnen, dann auf alle Kanäle anwenden.
  const inGain = new Float64Array(fadeIn)
  for (let i = 0; i < fadeIn; i++) inGain[i] = fadeCurveGain(fadeInCurve, i / fadeIn)
  const outGain = new Float64Array(fadeOut)
  for (let i = 0; i < fadeOut; i++) outGain[i] = fadeCurveGain(fadeOutCurve, i / fadeOut)

  for (const ch of channels) {
    for (let i = 0; i < fadeIn; i++) {
      ch[i] *= inGain[i]
    }
    for (let i = 0; i < fadeOut; i++) {
      const idx = length - 1 - i
      ch[idx] *= outGain[i]
    }
  }
}

/**
 * Fades an der Schnittstelle eines "Auswahl entfernen"-Ergebnisses (in-place):
 * Fade-Out auf die letzten Samples VOR der Schnittstelle (seamSample), Fade-In
 * auf die ersten Samples DANACH – eine kurze Absenkung gegen Knacken an der
 * Naht. Jede Seite wird auf ihre eigene Länge begrenzt; fehlt eine Seite
 * (Auswahl am Datei-Anfang/-Ende), entfällt der zugehörige Fade.
 */
export function applySeamFade(
  channels: Float32Array[],
  sampleRate: number,
  seamSample: number,
  fadeInMs: number,
  fadeOutMs: number,
  fadeInCurve: FadeCurve = 'linear',
  fadeOutCurve: FadeCurve = 'linear',
): void {
  if (channels.length === 0) return
  const length = channels[0].length
  if (length === 0) return
  const seam = Math.max(0, Math.min(Math.round(seamSample), length))
  const toSamples = (ms: number) =>
    Number.isFinite(ms) ? Math.round((Math.max(0, ms) / 1000) * sampleRate) : 0
  const fadeOut = Math.min(toSamples(fadeOutMs), seam)
  const fadeIn = Math.min(toSamples(fadeInMs), length - seam)

  // Fade-Out endet an der Schnittstelle: Sample seam-1-i hat curve(i/fadeOut)
  // (gleiche Zuordnung wie applyFade am Pufferende).
  const outGain = new Float64Array(fadeOut)
  for (let i = 0; i < fadeOut; i++) outGain[i] = fadeCurveGain(fadeOutCurve, i / fadeOut)
  const inGain = new Float64Array(fadeIn)
  for (let i = 0; i < fadeIn; i++) inGain[i] = fadeCurveGain(fadeInCurve, i / fadeIn)

  for (const ch of channels) {
    for (let i = 0; i < fadeOut; i++) ch[seam - 1 - i] *= outGain[i]
    for (let i = 0; i < fadeIn; i++) ch[seam + i] *= inGain[i]
  }
}

/** Grenzen des Lautstärkereglers in Prozent (100 % = unverändert). */
export const VOLUME_MIN_PERCENT = 0
export const VOLUME_MAX_PERCENT = 200
export const VOLUME_DEFAULT_PERCENT = 100

/** Prozentwert (0–200) -> linearer Verstärkungsfaktor (0–2). Ungültiges -> 1. */
export function volumeToGain(percent: number): number {
  if (!Number.isFinite(percent)) return 1
  const p = Math.min(VOLUME_MAX_PERCENT, Math.max(VOLUME_MIN_PERCENT, percent))
  return p / 100
}

/** Linearer Faktor -> Dezibel (0 -> -Infinity). */
export function gainToDb(gain: number): number {
  return gain > 0 ? 20 * Math.log10(gain) : -Infinity
}

/** Höchster Absolutwert über alle Kanäle (0 bei leerem Puffer). */
export function peakOf(channels: Float32Array[]): number {
  let peak = 0
  for (const ch of channels) {
    for (let i = 0; i < ch.length; i++) {
      const v = Math.abs(ch[i])
      if (v > peak) peak = v
    }
  }
  return peak
}

/**
 * Verstärkung in-place anwenden. Ergebnis wird auf [-1, 1] begrenzt – genau
 * das, was auch bei der Wiedergabe hörbar ist (der Ausgang clippt dort ebenso).
 * gain === 1 ist ein No-op (Puffer bleibt bitgenau).
 */
export function applyGain(channels: Float32Array[], gain: number): void {
  if (gain === 1 || !Number.isFinite(gain)) return
  const g = Math.max(0, gain)
  for (const ch of channels) {
    for (let i = 0; i < ch.length; i++) {
      const v = ch[i] * g
      ch[i] = v > 1 ? 1 : v < -1 ? -1 : v
    }
  }
}

/**
 * Ein vollständiger Schnitt auf Kanaldaten: wählt den Bereich (behalten oder
 * entfernen), wendet die Lautstärke an und legt anschliessend die Fades an
 * ("behalten": Anfang/Ende des Ausschnitts, "entfernen": vor/nach der
 * Schnittstelle, siehe applySeamFade). Erzeugt stets FRISCHE Arrays
 * (slice/removeRegion kopieren), sodass die Eingabe unverändert bleibt – die
 * Grundlage des kumulativen Schneidens (jeder Schnitt = neuer Puffer, alte
 * Puffer bleiben für Undo/Redo erhalten).
 */
export function cutChannels(
  channels: Float32Array[],
  sampleRate: number,
  startSample: number,
  endSample: number,
  cutMode: CutMode,
  fadeInMs: number,
  fadeOutMs: number,
  gain = 1,
  fadeInCurve: FadeCurve = 'linear',
  fadeOutCurve: FadeCurve = 'linear',
): Float32Array[] {
  if (cutMode === 'remove') {
    const cut = removeRegion(channels, startSample, endSample)
    applyGain(cut, gain)
    // Fades an der Schnittstelle (= Länge des Teils vor der Auswahl).
    const total = channels.length > 0 ? channels[0].length : 0
    const seam = Math.max(0, Math.min(Math.round(startSample), total))
    applySeamFade(cut, sampleRate, seam, fadeInMs, fadeOutMs, fadeInCurve, fadeOutCurve)
    return cut
  }
  const cut = sliceChannels(channels, startSample, endSample)
  // Erst Lautstärke (auf die frischen Kopien), dann Fades.
  applyGain(cut, gain)
  applyFade(cut, sampleRate, fadeInMs, fadeOutMs, fadeInCurve, fadeOutCurve)
  return cut
}

/** Float32 [-1,1] -> Int16 PCM (mit Clipping-Schutz). */
export function floatToInt16(channel: Float32Array): Int16Array {
  const out = new Int16Array(channel.length)
  for (let i = 0; i < channel.length; i++) {
    const s = Math.max(-1, Math.min(1, channel[i]))
    out[i] = s < 0 ? s * 0x8000 : s * 0x7fff
  }
  return out
}
