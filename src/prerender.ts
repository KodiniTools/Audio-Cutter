// src/prerender.ts
// Rendert die Landingpage im Build zu statischem HTML (je Sprache), damit Crawler und
// Nutzer ohne JavaScript Hero, Funktionen, Schritte, FAQ und Tool-Links schon im HTML sehen.
// Nutzt dieselbe Komponente wie die App (LandingPage.vue), damit Markup und Klassen
// nicht auseinanderlaufen. Wird nur vom Build (vite.config.ts) und von Tests geladen,
// nie vom Browser-Bundle.

import { createSSRApp } from 'vue'
import { renderToString } from 'vue/server-renderer'
import { createI18n } from 'vue-i18n'
import { createMemoryHistory, createRouter } from 'vue-router'
import LandingPage from './pages/LandingPage.vue'
import de from './i18n/locales/de'
import en from './i18n/locales/en'
import type { AppLocale, MessageSchema } from './i18n/messages'

/**
 * HTML der Landingpage für `locale`. Die URL entspricht der echten Seite:
 * Deutsch ohne Parameter, Englisch mit `?lang=en` (wie hreflang/Canonical).
 */
export async function renderLanding(locale: AppLocale): Promise<string> {
  const i18n = createI18n<[MessageSchema], AppLocale, false>({
    legacy: false,
    locale,
    fallbackLocale: 'de',
    messages: { de, en },
  })
  const router = createRouter({
    history: createMemoryHistory('/audio-cutter/'),
    routes: [
      { path: '/', name: 'landing', component: LandingPage },
      { path: '/app', name: 'cutter', component: { render: () => null } },
    ],
  })
  const app = createSSRApp(LandingPage).use(router).use(i18n)
  await router.push({ name: 'landing', query: locale === 'en' ? { lang: 'en' } : {} })
  await router.isReady()
  return renderToString(app)
}
