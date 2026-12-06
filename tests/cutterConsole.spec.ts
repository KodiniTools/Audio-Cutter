/**
 * Konsolen-Look des Editors (assets/cutter-console.css, Vorbild MP3-Konverter):
 * Die Datei ist die einzige Ausnahme von den flachen Regeln in style.css.
 * Jede Regel muss auf den Editor (#app .app-page.eq-look) begrenzt bleiben,
 * damit Landingpage und SSI-Partials unberührt sind.
 */
import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

const SRC_DIR = join(__dirname, '..', 'src')
const css = readFileSync(join(SRC_DIR, 'assets', 'cutter-console.css'), 'utf8')

/** Trennt eine Selektorliste an Kommas außerhalb von Klammern (:is(a, b)). */
function splitTopLevel(list: string): string[] {
  const parts: string[] = []
  let depth = 0
  let current = ''
  for (const ch of list) {
    if (ch === '(') depth++
    if (ch === ')') depth--
    if (ch === ',' && depth === 0) {
      parts.push(current.trim())
      current = ''
    } else {
      current += ch
    }
  }
  parts.push(current.trim())
  return parts.filter(Boolean)
}

/** Alle Selektoren vor einem { (ohne @media-Zeilen und Kommentare). */
function selectors(source: string): string[] {
  const clean = source.replace(/\/\*[\s\S]*?\*\//g, '')
  const out: string[] = []
  for (const match of clean.matchAll(/([^{};]+)\{/g)) {
    const head = match[1].trim()
    if (head.startsWith('@')) continue
    out.push(...splitTopLevel(head))
  }
  return out
}

describe('Konsolen-Look des Editors', () => {
  it('wird über style.css eingebunden', () => {
    const style = readFileSync(join(SRC_DIR, 'style.css'), 'utf8')
    expect(style).toContain("@import './assets/cutter-console.css';")
  })

  it('begrenzt jede Regel auf #app .app-page.eq-look', () => {
    const unscoped = selectors(css).filter(
      (s) =>
        !/^(?::root\[data-theme='(?:light|dark)'\] )?#app \.app-page\.eq-look\b/.test(
          s.replace(/\s+/g, ' '),
        ),
    )
    expect(unscoped).toEqual([])
  })

  it('setzt die Seite auf die Konsolen-Klasse', () => {
    const page = readFileSync(join(SRC_DIR, 'pages', 'AudioCutterPage.vue'), 'utf8')
    expect(page).toContain('class="app-page eq-look"')
  })
})
