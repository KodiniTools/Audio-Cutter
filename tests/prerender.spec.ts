// @vitest-environment jsdom
import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { renderLanding } from '../src/prerender'
import { injectLanding, withHeroSrc } from '../src/utils/prerenderHtml'
import { escapeHtml, localizeHtml } from '../src/utils/localizeHtml'
import { PAGE_H1, PAGE_META, PAGE_NOSCRIPT, SITE_URL } from '../src/i18n/pageMeta'
import deMessages from '../src/i18n/locales/de'
import enMessages from '../src/i18n/locales/en'

const indexHtml = readFileSync(resolve(process.cwd(), 'index.html'), 'utf-8')
const parse = (html: string): Document => new DOMParser().parseFromString(html, 'text/html')
const HERO = '/audio-cutter/assets/audio-schneider-hero-test.webp'

/** Baut die Seiten wie vite.config.ts: Deutsch = index.html, Englisch = localizeHtml. */
async function buildPages(): Promise<{ de: Document; en: Document }> {
  const [deMarkup, enMarkup] = await Promise.all([renderLanding('de'), renderLanding('en')])
  const de = injectLanding(indexHtml, withHeroSrc(deMarkup, HERO))
  const en = injectLanding(
    localizeHtml(indexHtml, 'en', PAGE_META.en, SITE_URL, PAGE_H1.en, PAGE_NOSCRIPT.en),
    withHeroSrc(enMarkup, HERO),
  )
  return { de: parse(de), en: parse(en) }
}

describe('vorgerenderte Landingpage', () => {
  it('enthält je Sprache alle Abschnitte mit den Texten der Kataloge', async () => {
    const { de, en } = await buildPages()
    for (const [doc, messages] of [
      [de, deMessages],
      [en, enMessages],
    ] as const) {
      const app = doc.querySelector('#app')
      expect(app?.querySelectorAll('h1')).toHaveLength(1)
      expect(doc.querySelectorAll('h1')).toHaveLength(1)
      expect(app?.querySelectorAll('.cutter-landing__facts > div')).toHaveLength(
        messages.landing.facts.length,
      )
      expect(app?.querySelectorAll('.cutter-landing__features article')).toHaveLength(
        messages.landing.features.length,
      )
      expect(app?.querySelectorAll('.cutter-landing__step-list li')).toHaveLength(
        messages.landing.steps.length,
      )
      expect(app?.querySelectorAll('details.cutter-landing__faq-item')).toHaveLength(
        messages.landing.faq.length,
      )
      expect(app?.querySelectorAll('.cutter-landing__tools article')).toHaveLength(
        messages.landing.tools.length,
      )
      const text = app?.textContent ?? ''
      for (const [question, answer] of messages.landing.faq) {
        expect(text).toContain(question)
        expect(text).toContain(answer)
      }
    }
  })

  it('trennt die Sprachen: Englisch ohne deutschen Katalogtext und umgekehrt', async () => {
    const { de, en } = await buildPages()
    const deText = de.querySelector('#app')?.textContent ?? ''
    const enText = en.querySelector('#app')?.textContent ?? ''
    for (const [question] of deMessages.landing.faq) expect(enText).not.toContain(question)
    for (const [question] of enMessages.landing.faq) expect(deText).not.toContain(question)
    expect(deText).not.toContain(enMessages.landing.titleSub)
    expect(enText).not.toContain(deMessages.landing.titleSub)
    expect(de.documentElement.getAttribute('lang')).toBe('de')
    expect(en.documentElement.getAttribute('lang')).toBe('en')
  })

  it('behält Canonical und hreflang je Fassung (Englisch zeigt nicht auf Deutsch)', async () => {
    const { de, en } = await buildPages()
    const href = (doc: Document, sel: string) => doc.head.querySelector(sel)?.getAttribute('href')
    expect(href(de, 'link[rel="canonical"]')).toBe(SITE_URL)
    expect(href(en, 'link[rel="canonical"]')).toBe(`${SITE_URL}?lang=en`)
    for (const doc of [de, en]) {
      expect(doc.head.querySelectorAll('link[rel="canonical"]')).toHaveLength(1)
      expect(href(doc, 'link[rel="alternate"][hreflang="de"]')).toBe(SITE_URL)
      expect(href(doc, 'link[rel="alternate"][hreflang="en"]')).toBe(`${SITE_URL}?lang=en`)
      expect(href(doc, 'link[rel="alternate"][hreflang="x-default"]')).toBe(SITE_URL)
    }
  })

  it('verlinkt Editor und Tools sprachrichtig und nutzt die URL des Hero-Bilds aus dem Build', async () => {
    const { de, en } = await buildPages()
    const links = (doc: Document) =>
      Array.from(doc.querySelectorAll('#app a')).map((a) => a.getAttribute('href'))
    expect(links(de)).toContain('/audio-cutter/app?lang=de')
    expect(links(de)).toContain('/audiokonverter/')
    expect(links(en)).toContain('/audio-cutter/app?lang=en')
    expect(links(en)).toContain('/audiokonverter/?lang=en')
    for (const doc of [de, en]) {
      expect(doc.querySelector('#app img')?.getAttribute('src')).toBe(HERO)
    }
  })

  it('blendet die Landingpage auf /app bis zum App-Start aus', () => {
    expect(indexHtml).toContain('is-editor-route')
    expect(indexHtml).toMatch(/html\.is-editor-route #app > \.cutter-landing\s*\{\s*display: none/)
  })
})

describe('prerenderHtml', () => {
  it('injectLanding ersetzt den Platzhalter genau einmal und bricht sonst ab', () => {
    const html = '<body><div id="app"><h1>Titel</h1></div></body>'
    expect(injectLanding(html, '<main>x</main>')).toBe(
      '<body><div id="app"><main>x</main></div></body>',
    )
    expect(() => injectLanding('<body></body>', 'x')).toThrow(/nicht genau 1×/)
    expect(() => injectLanding(html + html, 'x')).toThrow(/nicht genau 1×/)
  })

  it('withHeroSrc ersetzt die Bild-URL genau einmal und bricht sonst ab', () => {
    const img = '<img src="/src/assets/audio-schneider-hero.webp" alt="a">'
    expect(withHeroSrc(img, '/x/h.webp')).toBe('<img src="/x/h.webp" alt="a">')
    expect(() => withHeroSrc('<img src="/a.webp">', '/x')).toThrow(/Hero-Bild/)
    expect(() => withHeroSrc(img + img, '/x')).toThrow(/Hero-Bild/)
  })

  it('maskiert HTML-Zeichen wie escapeHtml (Fragen mit & oder Anführungszeichen)', async () => {
    const markup = await renderLanding('de')
    for (const [question] of deMessages.landing.faq) {
      expect(markup).toContain(escapeHtml(question).replace(/&quot;/g, '"'))
    }
  })
})
