/**
 * Inhalte der Landingpage: durchgehend Du-Form (Vorgabe 2026-12-16) und
 * Angaben, die zum Code passen müssen (Formate, Server-Limit, Tool-Anzahl).
 */
import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import de from '../src/i18n/locales/de'
import en from '../src/i18n/locales/en'
import { ALL_FORMATS, FORMAT_META } from '../src/utils/formats'
import { SERVER_MAX_UPLOAD_MB } from '../src/services/api'
import { PAGE_H1 } from '../src/i18n/pageMeta'

const page = readFileSync(join(__dirname, '..', 'src', 'pages', 'LandingPage.vue'), 'utf8')

/** Alle Texte eines verschachtelten Katalog-Zweigs. */
function strings(node: unknown): string[] {
  if (typeof node === 'string') return [node]
  if (Array.isArray(node)) return node.flatMap(strings)
  if (node && typeof node === 'object') return Object.values(node).flatMap(strings)
  return []
}

describe('Landingpage-Texte', () => {
  it('nutzen im Deutschen durchgehend die Du-Form', () => {
    const formal = strings(de.landing).filter((s) =>
      /\b(Sie|Ihr|Ihre|Ihren|Ihrem|Ihrer|Ihnen)\b/.test(s),
    )
    expect(formal).toEqual([])
  })

  it('haben in DE und EN dieselbe Struktur', () => {
    const shape = (node: unknown): unknown =>
      Array.isArray(node)
        ? node.map(shape)
        : node && typeof node === 'object'
          ? Object.fromEntries(Object.entries(node).map(([k, v]) => [k, shape(v)]))
          : 'text'
    expect(shape(en.landing)).toEqual(shape(de.landing))
  })

  it('nennen im Hero jedes Exportformat aus FORMAT_META', () => {
    for (const locale of [de, en]) {
      const formats = locale.landing.facts[1][1]
      for (const f of ALL_FORMATS) expect(formats).toContain(FORMAT_META[f].label)
    }
  })

  it('nennen das Server-Limit aus dem Code', () => {
    expect(de.landing.faq[4][1]).toContain(`${SERVER_MAX_UPLOAD_MB} MB`)
    expect(en.landing.faq[4][1]).toContain(`${SERVER_MAX_UPLOAD_MB} MB`)
  })

  it('zitieren die Aktionen so, wie sie im Editor heißen', () => {
    for (const locale of [de, en]) {
      const text = strings(locale.landing).join(' ')
      expect(text).toContain(locale.export.cutModes.keep.label)
      expect(text).toContain(locale.export.cutModes.remove.label)
    }
  })

  it('rendern so viele Einträge, wie die Kataloge liefern', () => {
    const count = (name: string) =>
      (page.match(new RegExp(`const ${name} = \\[([^\\]]*)\\]`))?.[1].split(',') ?? []).filter(
        (x) => x.trim(),
      ).length
    expect(count('facts')).toBe(de.landing.facts.length)
    expect(count('features')).toBe(de.landing.features.length)
    expect(count('steps')).toBe(de.landing.steps.length)
    expect(count('faq')).toBe(de.landing.faq.length)
    expect(count('toolPaths')).toBe(de.landing.tools.length)
  })

  it('hat genau eine H1 mit dem Text aus PAGE_H1', () => {
    expect(page.match(/<h1\b/g)).toHaveLength(1)
    expect(PAGE_H1.de).toBe(`${de.app.title} – ${de.landing.titleSub}`)
  })

  it('zeigt keine Symbole und packt die FAQ in aufklappbare <details>', () => {
    expect(page).not.toMatch(/<svg\b|cutter-landing__icon/)
    expect(page).toMatch(/<details v-for="index in faq"/)
    expect(page).toMatch(/<summary>\s*<h3>/)
  })
})

describe('Video-Anleitung auf der Landingpage', () => {
  it('lädt den Player erst nach Klick und nur von youtube-nocookie.com', () => {
    expect(page).toMatch(/<iframe\s+v-if="videoActive"/)
    expect(page).toContain('https://www.youtube-nocookie.com/embed/')
    expect(page).not.toMatch(/https:\/\/www\.youtube\.com\/embed\//)
    // Vorschaubild lokal: die CSP (img-src) erlaubt kein i.ytimg.com
    expect(page).not.toContain('ytimg.com')
    expect(page).toMatch(/import videoPoster from '\.\.\/assets\/audio-schneider-video\.webp'/)
  })

  it('spielt auf iOS inline und lässt Hover auf Touch-Geräten nicht hängen', () => {
    expect(page).toContain('playsinline=1')
    const css = readFileSync(
      join(__dirname, '..', 'src', 'assets', 'kodini-landing-content.css'),
      'utf8',
    )
    expect(css).toMatch(
      /@media \(hover: hover\) \{\s*\.cutter-landing__video-start:hover \.cutter-landing__video-play/,
    )
  })

  it('führt ohne JavaScript per Link zu YouTube', () => {
    expect(page).toMatch(/:href="videoWatchUrl"\s+@click\.prevent="videoActive = true"/)
  })
})
