// src/main.ts
import { createApp } from 'vue'
import { createPinia } from 'pinia'
import App from './App.vue'
import { router } from './router'
import { i18n, currentLocale, setLocale } from './i18n'
import { useSettingsStore } from './stores/settings'
import './style.css'
import './assets/kodini-stage1.css'
import './assets/kodini-stage2.css'
import './assets/kodini-stage3.css'
import './assets/kodini-stage4.css'
import './assets/kodini-gold-buttons.css'
import './assets/kodini-landing-content.css'

// Erkannte Sprache <html lang> setzen UND in beide localStorage-Keys
// schreiben, damit die per SSI geladene globale Nav (initialisiert sich erst
// bei DOMContentLoaded, also nach diesem Modul) dieselbe Sprache anzeigt wie
// die App. Das 'locale-changed'-Event zieht Nav und Footer nach (z. B. beim
// ersten Aufruf mit ?lang=en); der eigene Listener in ./i18n ignoriert es,
// weil die Sprache bereits gilt.
setLocale(currentLocale())

const pinia = createPinia()
createApp(App).use(pinia).use(router).use(i18n).mount('#app')

// Theme-Store starten: er schreibt localStorage.theme und setzt
// data-theme/body.light-theme, damit die globale SSI-Nav dasselbe Theme
// übernimmt und Theme-Wechsel der Nav im Store ankommen. Nav und Footer kommen
// per SSI aus index.html; die Locale-Bridge in ./i18n haelt beide
// Sprachumschalter synchron.
useSettingsStore(pinia)
