/**
 * WCAG-AA-Kontraste der hellen Konsole (assets/cutter-console.css) und der
 * hellen Canvas-Palette. Text ≥ 4,5:1, Controls/Grafik/Fokus ≥ 3:1 (1.4.11).
 */
import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { waveformCanvasColors } from '../src/utils/canvasPalette'

const css = readFileSync(join(__dirname, '../src/assets/cutter-console.css'), 'utf8')
const lightStart = css.indexOf('Helles Theme: Konsole hell')
const lightCss = css.slice(lightStart)

function lightVar(name: string): string {
  const m = lightCss.match(new RegExp(`${name}:\\s*(#[0-9a-f]{6})`, 'i'))
  if (!m) throw new Error(`${name} fehlt im hellen Block`)
  return m[1]
}

function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

function contrast(a: string, b: string): number {
  const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p)
  return (x + 0.05) / (y + 0.05)
}

// Hellste und dunkelste Flächen, auf denen Inhalte der Konsole liegen.
const SURFACES = ['#ffffff', '#f6f5f1', '#f0eee8', '#e8e5dd']

describe('helle Konsole: Text ≥ 4,5:1 auf allen Konsolenflächen', () => {
  it.each([
    ['--eq-console-text'],
    ['--eq-console-muted'],
    ['--ds-text-2'],
    ['--ds-text-3'],
    ['--ds-danger'],
  ])('%s', (name) => {
    for (const bg of SURFACES) expect(contrast(lightVar(name), bg)).toBeGreaterThanOrEqual(4.5)
  })

  it('Gold-Text (Auswahl, Zeitwerte) auf Weiß, Knopf und Auswahlkachel', () => {
    const gold = lightVar('--eq-console-gold')
    for (const bg of ['#ffffff', '#f0eee8', '#fbf6ec']) {
      expect(contrast(gold, bg)).toBeGreaterThanOrEqual(4.5)
    }
  })

  it('Plattenschrift auf dem dunkelsten Metall-Stopp', () => {
    expect(contrast('#1b2230', '#d4d7dc')).toBeGreaterThanOrEqual(4.5)
  })
})

describe('helle Konsole: Controls und Fokus ≥ 3:1', () => {
  it('Rahmen von Knöpfen und Eingaben', () => {
    for (const bg of SURFACES) {
      expect(contrast(lightVar('--eq-console-btn-border'), bg)).toBeGreaterThanOrEqual(3)
    }
  })

  it('Fokusring', () => {
    for (const bg of SURFACES)
      expect(contrast(lightVar('--eq-focus'), bg)).toBeGreaterThanOrEqual(3)
  })
})

describe('helle Konsole: Goldknöpfe mit weißer Schrift', () => {
  it('Weiß ≥ 4,5:1 auf jedem Stopp des Goldverlaufs', () => {
    expect(lightVar('--eq-on-knob')).toBe('#ffffff')
    const grad = lightCss.match(/--eq-knob-gold:\s*linear-gradient\(([^;]+)\);/)
    const stops = grad?.[1].match(/#[0-9a-f]{6}/gi) ?? []
    expect(stops.length).toBeGreaterThanOrEqual(2)
    for (const stop of stops) expect(contrast('#ffffff', stop)).toBeGreaterThanOrEqual(4.5)
  })
})

describe('Canvas-Palette', () => {
  it('hell: Signal, Auswahlmarker, Abspielkopf und Fade-Kurve ≥ 3:1 zu Weiß', () => {
    const c = waveformCanvasColors('light')
    for (const key of [
      'waveform',
      'regionStartBorder',
      'regionEndBorder',
      'playhead',
      'fadeLine',
    ] as const) {
      expect(contrast(c[key], '#ffffff')).toBeGreaterThanOrEqual(3)
    }
  })

  it('dunkel bleibt bei den bisherigen Token-Farben', () => {
    const c = waveformCanvasColors('dark')
    expect(c).toMatchObject({
      waveform: '#6aaef5',
      regionStartBorder: '#e3b341',
      fadeLine: '#d4a257',
      fadeShade: 'rgba(0, 0, 0, 0.45)',
      background: 'transparent',
    })
  })
})
