// src/i18n/pageMeta.ts
// Titel und Beschreibung je Sprache, ohne Laufzeit-Abhängigkeiten (kein vue-i18n,
// kein DOM), damit auch der Build (vite.config.ts) sie importieren kann.

import type { Locale, LocaleMeta } from '../utils/localeSeo'

/** Öffentliche URL der deutschen Hauptfassung (Englisch: `?lang=en`). */
export const SITE_URL = 'https://kodinitools.com/audio-cutter/'

/**
 * Deutsch steht zusätzlich statisch in index.html, Englisch schreibt der Build
 * in dist/index.en.html (siehe utils/localizeHtml.ts).
 */
export const PAGE_META = {
  de: {
    title: 'MP3 schneiden online – Audio-Schneider ohne Upload | KodiniTools',
    description:
      'MP3 schneiden online und kostenlos: Audio millisekundengenau kürzen, im Browser ohne Upload (Server-Modus optional). Fade-In/-Out, Export als WAV, MP3, FLAC.',
  },
  en: {
    title: 'Audio Cutter Online – Cut MP3 Without Upload | KodiniTools',
    description:
      'Free online audio cutter: trim MP3 and more with millisecond accuracy, locally in your browser, no upload (optional server mode). Fade in/out, WAV, MP3, FLAC.',
  },
} as const satisfies Record<Locale, LocaleMeta>

/**
 * Sichtbare H1 der Startseite (`app.title` – `landing.titleSub` der Locales); steht schon im statischen
 * HTML (index.html, bzw. index.en.html per Build), Vue ersetzt sie beim Start.
 */
export const PAGE_H1: Record<Locale, string> = {
  de: 'Audio-Schneider – Audiodateien millisekundengenau im Browser schneiden',
  en: 'Audio Cutter – Cut audio files in your browser with millisecond precision',
}

/**
 * Fallback-Text für Nutzer und Crawler ohne JavaScript (`<noscript>` in index.html).
 * Der deutsche Text steht dort statisch; index.en.html bekommt den englischen per Build
 * (siehe utils/localizeHtml.ts). Damit enthält auch die englische Fassung keinen deutschen Text.
 */
export interface NoscriptText {
  intro: string
  needsJs: string
  /** Enthält den (bereits maskierten) Link auf KodiniTools. */
  moreHtml: string
}

export const PAGE_NOSCRIPT: Record<Locale, NoscriptText> = {
  de: {
    intro:
      'Schneide Audiodateien millisekundengenau – kostenlos und direkt im Browser (lokal & privat, ohne Upload). Unterstützte Export-Formate: WAV, MP3, OGG, AAC, WebM und FLAC, inklusive Fade-In und Fade-Out. Nur für OGG (und für AAC/Opus, falls dein Browser sie nicht erzeugen kann) wandelt optional unser Server den fertigen Ausschnitt um.',
    needsJs: 'Für diese Anwendung muss JavaScript aktiviert sein.',
    moreHtml: 'Weitere Werkzeuge auf <a href="https://kodinitools.com/">KodiniTools</a>.',
  },
  en: {
    intro:
      'Cut audio files with millisecond precision – free and right in your browser (local and private, no upload). Supported export formats: WAV, MP3, OGG, AAC, WebM and FLAC, including fade in and fade out. Only for OGG (and for AAC/Opus if your browser cannot create them) does our optional server convert the finished selection.',
    needsJs: 'This application requires JavaScript.',
    moreHtml: 'More tools at <a href="https://kodinitools.com/">KodiniTools</a>.',
  },
}
