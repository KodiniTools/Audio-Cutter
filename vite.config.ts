// vite.config.ts
import { createServer, defineConfig, type Plugin } from 'vite'
import vue from '@vitejs/plugin-vue'
import { PAGE_META, PAGE_H1, PAGE_NOSCRIPT, SITE_URL } from './src/i18n/pageMeta'
import { localizeHtml } from './src/utils/localizeHtml'
import { injectLanding, withHeroSrc } from './src/utils/prerenderHtml'

const BASE = '/audio-cutter/'

/**
 * Rendert die Landingpage (src/prerender.ts, dieselbe Komponente wie die App) je Sprache
 * zu HTML. Läuft über einen Vite-SSR-Loader, damit .vue-Dateien und das Hero-Bild
 * wie im Bundle aufgelöst werden.
 */
async function renderLandingPages(): Promise<{ de: string; en: string }> {
  const server = await createServer({
    configFile: false,
    root: process.cwd(),
    base: BASE,
    plugins: [vue()],
    server: { middlewareMode: true },
    appType: 'custom',
    logLevel: 'silent',
    optimizeDeps: { noDiscovery: true, include: [] },
  })
  try {
    const mod = (await server.ssrLoadModule('/src/prerender.ts')) as {
      renderLanding: (locale: 'de' | 'en') => Promise<string>
    }
    return { de: await mod.renderLanding('de'), en: await mod.renderLanding('en') }
  } finally {
    await server.close()
  }
}

/**
 * Setzt die Landingpage als statisches HTML in dist/index.html (Deutsch) und schreibt
 * daneben dist/index.en.html (Englisch) mit englischem <html lang>, Titel, Description,
 * Canonical (?lang=en), og:*, twitter:* und englischer Landingpage. nginx liefert sie für
 * /audio-cutter/?lang=en aus (deploy/nginx-audio-cutter.conf), damit Crawler ohne
 * JavaScript schon im HTML den vollständigen Inhalt in der richtigen Sprache sehen.
 * Die App ersetzt das statische Markup beim Start (createApp().mount), Laufzeit-i18n
 * bleibt unverändert.
 */
function localizedIndexHtml(): Plugin {
  return {
    name: 'localized-index-html',
    apply: 'build',
    enforce: 'post',
    async generateBundle(_options, bundle) {
      const index = bundle['index.html']
      if (!index || index.type !== 'asset') {
        this.error('localized-index-html: index.html fehlt im Bundle')
      }
      const hero = Object.values(bundle).find(
        (item) => item.type === 'asset' && /audio-schneider-hero.*\.webp$/.test(item.fileName),
      )
      if (!hero) {
        this.error('localized-index-html: Hero-Bild fehlt im Bundle (inline statt Datei?)')
      }
      const heroUrl = `${BASE}${hero.fileName}`
      const html =
        typeof index.source === 'string' ? index.source : new TextDecoder().decode(index.source)
      const pages = await renderLandingPages()

      index.source = injectLanding(html, withHeroSrc(pages.de, heroUrl))
      this.emitFile({
        type: 'asset',
        fileName: 'index.en.html',
        source: injectLanding(
          localizeHtml(html, 'en', PAGE_META.en, SITE_URL, PAGE_H1.en, PAGE_NOSCRIPT.en),
          withHeroSrc(pages.en, heroUrl),
        ),
      })
    },
  }
}

// WICHTIG: base = Subdir-Pfad auf dem VPS (kodinitools.com/audio-cutter/).
export default defineConfig({
  base: BASE,
  plugins: [vue(), localizedIndexHtml()],
  build: {
    target: 'es2020',
    sourcemap: false,
  },
})
