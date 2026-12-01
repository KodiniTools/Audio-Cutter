// KodiniTools setzt keine Analyse-, Marketing- oder Tracking-Dienste ein
// (Entscheidung 20.11.2026): kein Consent Mode, kein Cookie-Banner, kein gtag.
import { existsSync, readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

const read = (f: string) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8')

describe('ohne Tracking', () => {
  it('index.html enthält keinen Consent Mode und kein gtag', () => {
    expect(read('index.html')).not.toMatch(/googletagmanager|gtag|dataLayer|cookieConsent/)
  })

  it('Partials binden keinen Cookie-Banner mehr ein', () => {
    expect(read('index.html')).not.toMatch(/cookie-banner/)
  })

  it('Navigation und Footer kommen global per SSI, keine eigenen Kopien im Bundle', () => {
    const html = read('index.html')
    expect(html).toContain('<!--#include virtual="/partials/nav.html" -->')
    expect(html).toContain('<!--#include virtual="/partials/footer.html" -->')
    // Nav steht direkt vor #app (CSS greift auf `body > .global-nav`)
    expect(html).toMatch(/<!--#include virtual="\/partials\/nav\.html" -->\s*<div id="app">/)
    expect(existsSync(new URL('../src/partials', import.meta.url))).toBe(false)
    expect(read('deploy/nginx-audio-cutter.conf')).toMatch(/^\s*ssi on;/m)
  })
})
