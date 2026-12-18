// @vitest-environment jsdom
import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { escapeHtml, localizeHtml } from '../src/utils/localizeHtml'
import { PAGE_H1, PAGE_META, PAGE_NOSCRIPT, SITE_URL } from '../src/i18n/pageMeta'
import deMessages from '../src/i18n/locales/de'
import enMessages from '../src/i18n/locales/en'

const indexHtml = readFileSync(resolve(process.cwd(), 'index.html'), 'utf-8')
const parse = (html: string): Document => new DOMParser().parseFromString(html, 'text/html')
const attr = (doc: Document, selector: string, name: string): string | null | undefined =>
  doc.head.querySelector(selector)?.getAttribute(name)

const EN_URL = `${SITE_URL}?lang=en`

describe('localizeHtml mit der echten index.html', () => {
  const en = parse(localizeHtml(indexHtml, 'en', PAGE_META.en, SITE_URL, PAGE_H1.en))
  const de = parse(indexHtml)

  it('setzt lang, Titel, Description und Canonical auf Englisch', () => {
    expect(en.documentElement.getAttribute('lang')).toBe('en')
    expect(en.title).toBe(PAGE_META.en.title)
    expect(attr(en, 'meta[name="description"]', 'content')).toBe(PAGE_META.en.description)
    expect(en.head.querySelectorAll('link[rel="canonical"]')).toHaveLength(1)
    expect(attr(en, 'link[rel="canonical"]', 'href')).toBe(EN_URL)
  })

  it('passt Open Graph und Twitter an', () => {
    expect(attr(en, 'meta[property="og:title"]', 'content')).toBe(PAGE_META.en.title)
    expect(attr(en, 'meta[property="og:description"]', 'content')).toBe(PAGE_META.en.description)
    expect(attr(en, 'meta[property="og:url"]', 'content')).toBe(EN_URL)
    expect(attr(en, 'meta[property="og:locale"]', 'content')).toBe('en_US')
    expect(attr(en, 'meta[property="og:locale:alternate"]', 'content')).toBe('de_DE')
    expect(attr(en, 'meta[name="twitter:title"]', 'content')).toBe(PAGE_META.en.title)
    expect(attr(en, 'meta[name="twitter:description"]', 'content')).toBe(PAGE_META.en.description)
  })

  it('lässt hreflang, Body und übrigen Head unverändert', () => {
    const hreflangs = (doc: Document) =>
      [...doc.head.querySelectorAll('link[rel="alternate"][hreflang]')].map((l) => l.outerHTML)
    expect(hreflangs(en)).toEqual(hreflangs(de))
    expect(hreflangs(en)).toHaveLength(3)
    // Einzige Änderung im Body: die statische H1 im App-Container.
    const bodyOf = (doc: Document) => {
      const clone = doc.body.cloneNode(true) as HTMLElement
      clone.querySelector('#app')!.innerHTML = ''
      return clone.innerHTML
    }
    expect(bodyOf(en)).toBe(bodyOf(de))
    expect(en.head.children.length).toBe(de.head.children.length)
    // SSI-Includes (Nav, Footer, Cookie-Banner) müssen in der englischen Datei erhalten bleiben.
    const includes = (html: string) => html.match(/<!--#include [^>]*-->/g) ?? []
    expect(includes(localizeHtml(indexHtml, 'en', PAGE_META.en, SITE_URL))).toEqual(
      includes(indexHtml),
    )
  })
})

describe('PAGE_META', () => {
  it('Deutsch stimmt mit dem statischen Head der index.html überein', () => {
    const de = parse(indexHtml)
    expect(de.documentElement.getAttribute('lang')).toBe('de')
    expect(de.title).toBe(PAGE_META.de.title)
    expect(attr(de, 'meta[name="description"]', 'content')).toBe(PAGE_META.de.description)
    expect(attr(de, 'link[rel="canonical"]', 'href')).toBe(SITE_URL)
  })

  it('Englisch hält die SEO-Längen ein', () => {
    expect(PAGE_META.en.title.length).toBeLessThanOrEqual(70)
    expect(PAGE_META.en.description.length).toBeGreaterThanOrEqual(120)
    expect(PAGE_META.en.description.length).toBeLessThanOrEqual(160)
  })
})

describe('localizeHtml Randfälle', () => {
  const minimal = (extra = '', body = '') =>
    `<!DOCTYPE html><html lang="de"><head><title>T</title>` +
    `<meta name="description" content="D"><link rel="canonical" href="${SITE_URL}">${extra}` +
    `</head><body>${body}</body></html>`
  const meta = { title: 'A & "B" <C>', description: 'x > y & z' }

  it('maskiert Sonderzeichen in Titel und Attributen', () => {
    const out = localizeHtml(minimal(), 'en', meta, SITE_URL)
    expect(out).toContain('<title>A &amp; &quot;B&quot; &lt;C&gt;</title>')
    expect(out).toContain('content="x &gt; y &amp; z"')
    expect(parse(out).title).toBe(meta.title)
    expect(escapeHtml('$&')).toBe('$&amp;')
  })

  it('Deutsch lässt lang und Canonical eines deutschen Dokuments stehen', () => {
    const out = localizeHtml(minimal(), 'de', { title: 'T', description: 'D' }, SITE_URL)
    expect(out).toBe(minimal())
  })

  it('fehlende og-Tags sind erlaubt, <title> im Body bleibt unberührt', () => {
    const body = '<svg><title>Icon</title></svg>'
    const out = localizeHtml(minimal('', body), 'en', meta, SITE_URL)
    expect(out).toContain(`<body>${body}</body>`)
  })

  it('bricht bei fehlendem oder doppeltem Pflicht-Tag ab', () => {
    const noCanonical = minimal().replace(/<link rel="canonical"[^>]*>/, '')
    expect(() => localizeHtml(noCanonical, 'en', meta, SITE_URL)).toThrow(/canonical/)
    const twoDescriptions = minimal('<meta name="description" content="E">')
    expect(() => localizeHtml(twoDescriptions, 'en', meta, SITE_URL)).toThrow(/description/)
    const twoOgTitles = minimal(
      '<meta property="og:title" content="1"><meta property="og:title" content="2">',
    )
    expect(() => localizeHtml(twoOgTitles, 'en', meta, SITE_URL)).toThrow(/og:title/)
    expect(() => localizeHtml('<html lang="de"><title>x</title>', 'en', meta, SITE_URL)).toThrow(
      /head/,
    )
  })
})

describe('H1 im Roh-HTML', () => {
  const h1s = (html: string) => [...parse(html).querySelectorAll('h1')].map((h) => h.textContent)

  it('index.html: genau eine H1 im App-Container, gleich dem deutschen app.title', () => {
    expect(h1s(indexHtml)).toEqual([PAGE_H1.de])
    expect(parse(indexHtml).querySelector('#app > h1')).not.toBeNull()
    expect(PAGE_H1.de).toBe(`${deMessages.app.title} – ${deMessages.landing.titleSub}`)
    expect(PAGE_H1.en).toBe(`${enMessages.app.title} – ${enMessages.landing.titleSub}`)
  })

  it('englische Fassung trägt die englische H1', () => {
    expect(h1s(localizeHtml(indexHtml, 'en', PAGE_META.en, SITE_URL, PAGE_H1.en))).toEqual([
      PAGE_H1.en,
    ])
  })

  it('Titel haben höchstens 65 Zeichen (escaped)', () => {
    for (const meta of [PAGE_META.de, PAGE_META.en]) {
      expect(escapeHtml(meta.title).length).toBeLessThanOrEqual(65)
    }
  })

  it('fehlender H1-Container bricht ab', () => {
    const broken = indexHtml.replace('<div id="app"><h1>', '<div id="app"><h2>')
    expect(() => localizeHtml(broken, 'en', PAGE_META.en, SITE_URL, 'H')).toThrow(/h1/)
  })
})

describe('<noscript>-Fallback', () => {
  const text = (doc: Document, key: string) =>
    doc.body
      .querySelector(`noscript [data-noscript="${key}"]`)
      ?.textContent?.replace(/\s+/g, ' ')
      .trim()
  // DOMParser führt keine Skripte aus, daher parst er <noscript> als normale Elemente.
  const noscriptDoc = (html: string): Document => parse(html)

  it('index.html enthält den deutschen Text aus PAGE_NOSCRIPT (Du-Form)', () => {
    const doc = noscriptDoc(indexHtml)
    expect(text(doc, 'intro')).toBe(PAGE_NOSCRIPT.de.intro)
    expect(text(doc, 'needs-js')).toBe(PAGE_NOSCRIPT.de.needsJs)
    expect(PAGE_NOSCRIPT.de.intro).not.toMatch(/\b(Sie|Ihr|Ihre|Ihren)\b/)
  })

  it('englische Fassung enthält im Fallback keinen deutschen Text mehr', () => {
    const html = localizeHtml(indexHtml, 'en', PAGE_META.en, SITE_URL, PAGE_H1.en, PAGE_NOSCRIPT.en)
    const doc = noscriptDoc(html)
    expect(text(doc, 'intro')).toBe(PAGE_NOSCRIPT.en.intro)
    expect(text(doc, 'needs-js')).toBe(PAGE_NOSCRIPT.en.needsJs)
    expect(doc.body.querySelector('noscript')?.textContent).not.toMatch(
      /Schneid|Audiodateien|JavaScript aktiviert/,
    )
  })

  it('fehlender Marker bricht ab', () => {
    const broken = indexHtml.replace('data-noscript="intro"', 'data-x="intro"')
    expect(() =>
      localizeHtml(broken, 'en', PAGE_META.en, SITE_URL, PAGE_H1.en, PAGE_NOSCRIPT.en),
    ).toThrow(/noscript/)
  })
})
