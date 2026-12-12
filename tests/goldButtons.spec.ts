/**
 * Einheitlicher Goldknopf (assets/kodini-gold-buttons.css), KodiniTools-Regel:
 * Hellgold-Verlauf; hell weiße Schrift nur mit geschlossener dunkler Kontur,
 * dunkel dunkle Schrift. Geprüft werden die WCAG-AA-Kontraste der Paare.
 */
import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

const SRC = join(__dirname, '..', 'src')
const css = readFileSync(join(SRC, 'assets', 'kodini-gold-buttons.css'), 'utf8')
const [darkBlock, lightBlock] = css.split(":root[data-theme='light']")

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

function hexVar(block: string, name: string): string {
  const m = block.match(new RegExp(`${name}:\\s*(#[0-9a-f]{6})`, 'i'))
  if (!m) throw new Error(`${name} fehlt`)
  return m[1]
}

function stops(name: string): string[] {
  const m = css.match(new RegExp(`${name}:\\s*linear-gradient\\(([^;]+)\\);`))
  return m?.[1].match(/#[0-9a-f]{6}/gi) ?? []
}

describe('Goldknopf für alle Schaltflächen', () => {
  it('wird nach den Etappen-Styles geladen', () => {
    const main = readFileSync(join(SRC, 'main.ts'), 'utf8')
    expect(main.indexOf('kodini-gold-buttons.css')).toBeGreaterThan(
      main.indexOf('kodini-stage4.css'),
    )
  })

  it('dunkel: dunkle Schrift ≥ 4,5:1 auf jedem Stopp des Hellgold-Verlaufs', () => {
    const ink = hexVar(darkBlock, '--kodini-knob-ink')
    const gold = stops('--kodini-knob-gold')
    expect(gold).toHaveLength(4)
    for (const stop of gold) expect(contrast(ink, stop)).toBeGreaterThanOrEqual(4.5)
  })

  it('hell: weiße Schrift nur mit geschlossener Kontur (8 Richtungen), Weiß zur Kontur ≥ 4,5:1', () => {
    expect(hexVar(lightBlock, '--kodini-knob-ink')).toBe('#ffffff')
    const shadow = lightBlock.match(/--kodini-knob-text-shadow:([^;]+);/)?.[1] ?? ''
    expect(shadow.match(/var\(--kodini-knob-contour\)/g)).toHaveLength(8)
    expect(shadow).not.toMatch(/\dpx\s+-?\dpx\s+[1-9]/) // keine Weichzeichnung
    expect(lightBlock).toMatch(/--kodini-knob-icon-filter:\s*drop-shadow/)
    expect(contrast('#ffffff', hexVar(darkBlock, '--kodini-knob-contour'))).toBeGreaterThanOrEqual(
      4.5,
    )
  })

  it('Rand hebt den Knopf mit ≥ 3:1 von hellen und dunklen Flächen und vom Gold ab', () => {
    const border = hexVar(darkBlock, '--kodini-knob-border')
    for (const bg of ['#ffffff', '#f6f5f1', ...stops('--kodini-knob-gold')]) {
      expect(contrast(border, bg)).toBeGreaterThanOrEqual(3)
    }
  })

  it('aktiver Umschalter: weiße Schrift ≥ 4,5:1 auf jedem Stopp des Dunkelgold-Verlaufs', () => {
    for (const stop of stops('--kodini-knob-active')) {
      expect(contrast('#ffffff', stop)).toBeGreaterThanOrEqual(4.5)
    }
  })
})
