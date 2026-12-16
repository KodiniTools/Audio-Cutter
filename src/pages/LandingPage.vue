<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { RouterLink } from 'vue-router'
import heroImage from '../assets/audio-schneider-hero.webp'

// Aufbau und Maße wie die Landingpage des Playlist Generators
// (Hero zweispaltig, Funktionen als Panel-Band, zentrierte Sektionstitel).
// Styles: assets/kodini-stage1.css
const { locale, t } = useI18n()
const editorLink = computed(() => ({ name: 'cutter', query: { lang: locale.value } }))
const facts = [0, 1, 2] as const
const features = [0, 1, 2, 3, 4, 5] as const
const steps = [0, 1, 2] as const
const faq = [0, 1, 2, 3, 4, 5] as const

// Verwandte Tools (Reihenfolge wie landing.tools in den Locales). Gleiche Origin,
// Englisch per ?lang=en wie in der globalen Navigation.
const toolPaths = [
  '/audionormalisierer/',
  '/equaliser19/',
  '/audiokonverter/',
  '/playlistkonverter/',
] as const
const toolLinks = computed(() =>
  toolPaths.map((path) => (locale.value === 'en' ? `${path}?lang=en` : path)),
)

// Titel zweifarbig: erstes Wort inkl. Trennzeichen gold, Rest blau
// ("Audio-" + "Schneider", "Audio " + "Cutter").
const titleParts = computed(() => {
  const title = t('app.title')
  const match = /^(\S+?[-\s])(\S.*)$/.exec(title)
  return match ? { lead: match[1], rest: match[2] } : { lead: '', rest: title }
})
</script>

<template>
  <main class="cutter-landing">
    <section class="cutter-landing__hero">
      <div class="cutter-landing__container">
        <div class="cutter-landing__content">
          <p class="cutter-landing__category">{{ t('landing.category') }}</p>
          <h1>
            <span class="cutter-landing__title-lead">{{ titleParts.lead }}</span
            ><span class="cutter-landing__title-rest">{{ titleParts.rest }}</span
            ><span class="sr-only"> – </span
            ><span class="cutter-landing__title-sub">{{ t('landing.titleSub') }}</span>
          </h1>
          <p class="cutter-landing__lead">{{ t('landing.description') }}</p>
          <div class="cutter-landing__actions">
            <RouterLink
              class="cutter-landing__button cutter-landing__button--primary"
              :to="editorLink"
            >
              {{ t('landing.open') }} →
            </RouterLink>
            <RouterLink
              class="cutter-landing__button"
              :to="{ name: 'landing', query: $route.query, hash: '#funktionen' }"
            >
              {{ t('landing.featuresLink') }}
            </RouterLink>
          </div>
          <dl class="cutter-landing__facts">
            <div v-for="index in facts" :key="index">
              <dt>{{ t(`landing.facts.${index}.0`) }}</dt>
              <dd>{{ t(`landing.facts.${index}.1`) }}</dd>
            </div>
          </dl>
        </div>
        <figure class="cutter-landing__media">
          <img
            class="cutter-landing__image"
            :src="heroImage"
            :alt="t('landing.imageAlt')"
            width="1600"
            height="893"
            loading="eager"
            fetchpriority="high"
            decoding="async"
          />
        </figure>
      </div>
    </section>

    <section id="funktionen" class="cutter-landing__features" aria-labelledby="cutter-features">
      <div class="cutter-landing__container">
        <h2 id="cutter-features" class="cutter-landing__section-title">
          {{ t('landing.featureTitle') }}
        </h2>
        <div class="cutter-landing__cards">
          <article v-for="index in features" :key="index" class="cutter-landing__card">
            <span class="cutter-landing__icon" aria-hidden="true">
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                stroke-width="2"
                stroke-linecap="round"
                stroke-linejoin="round"
              >
                <!-- Bereich wählen: Klammern um eine Auswahl -->
                <template v-if="index === 0">
                  <path d="M6 4H4v16h2" />
                  <path d="M18 4h2v16h-2" />
                  <path d="M9 12h6" />
                </template>
                <!-- Behalten oder entfernen: Schere -->
                <template v-else-if="index === 1">
                  <circle cx="6" cy="6" r="3" />
                  <circle cx="6" cy="18" r="3" />
                  <path d="M8.1 8.1 20 20" />
                  <path d="M8.1 15.9 20 4" />
                </template>
                <!-- Fades: ansteigende und abfallende Kurve -->
                <template v-else-if="index === 2">
                  <path d="M3 19c5 0 6-14 9-14s4 14 9 14" />
                </template>
                <!-- Vorhören: Kopfhörer -->
                <template v-else-if="index === 3">
                  <path d="M3 14v-2a9 9 0 0 1 18 0v2" />
                  <path d="M3 14h3v6H4a1 1 0 0 1-1-1z" />
                  <path d="M21 14h-3v6h2a1 1 0 0 0 1-1z" />
                </template>
                <!-- Exportieren: Download -->
                <template v-else-if="index === 4">
                  <path d="M12 4v11" />
                  <path d="m7 10 5 5 5-5" />
                  <path d="M5 20h14" />
                </template>
                <!-- Datenschutz: Schild mit Haken -->
                <template v-else>
                  <path d="M12 3 5 6v6c0 4.5 3 7.5 7 9 4-1.5 7-4.5 7-9V6z" />
                  <path d="m9 12 2 2 4-4" />
                </template>
              </svg>
            </span>
            <h3>{{ t(`landing.features.${index}.0`) }}</h3>
            <p>{{ t(`landing.features.${index}.1`) }}</p>
          </article>
        </div>
      </div>
    </section>

    <section class="cutter-landing__steps" aria-labelledby="cutter-steps">
      <div class="cutter-landing__container">
        <h2 id="cutter-steps" class="cutter-landing__section-title">
          {{ t('landing.stepsTitle') }}
        </h2>
        <ol class="cutter-landing__step-list">
          <li v-for="index in steps" :key="index" class="cutter-landing__card">
            <span class="cutter-landing__step-number" aria-hidden="true">{{ index + 1 }}</span>
            <h3>{{ t(`landing.steps.${index}.0`) }}</h3>
            <p>{{ t(`landing.steps.${index}.1`) }}</p>
          </li>
        </ol>
      </div>
    </section>

    <section class="cutter-landing__faq" aria-labelledby="cutter-faq">
      <div class="cutter-landing__container">
        <h2 id="cutter-faq" class="cutter-landing__section-title">
          {{ t('landing.faqTitle') }}
        </h2>
        <div class="cutter-landing__faq-list">
          <article v-for="index in faq" :key="index" class="cutter-landing__faq-item">
            <h3>{{ t(`landing.faq.${index}.0`) }}</h3>
            <p>{{ t(`landing.faq.${index}.1`) }}</p>
          </article>
        </div>
      </div>
    </section>

    <section class="cutter-landing__tools" aria-labelledby="cutter-tools">
      <div class="cutter-landing__container">
        <h2 id="cutter-tools" class="cutter-landing__section-title">
          {{ t('landing.toolsTitle') }}
        </h2>
        <p class="cutter-landing__section-lead">{{ t('landing.toolsLead') }}</p>
        <div class="cutter-landing__cards">
          <article v-for="(href, index) in toolLinks" :key="href" class="cutter-landing__card">
            <h3>{{ t(`landing.tools.${index}.0`) }}</h3>
            <p>{{ t(`landing.tools.${index}.1`) }}</p>
            <a
              class="cutter-landing__tool-link"
              :href="href"
              :aria-label="`${t(`landing.tools.${index}.0`)}: ${t('landing.toolOpen')}`"
            >
              {{ t('landing.toolOpen') }} <span aria-hidden="true">→</span>
            </a>
          </article>
        </div>
      </div>
    </section>

    <section class="cutter-landing__start" aria-labelledby="cutter-start">
      <div class="cutter-landing__container">
        <h2 id="cutter-start" class="cutter-landing__section-title">
          {{ t('landing.finalTitle') }}
        </h2>
        <p class="cutter-landing__section-lead">{{ t('landing.finalText') }}</p>
        <RouterLink class="cutter-landing__button cutter-landing__button--primary" :to="editorLink">
          {{ t('landing.open') }} →
        </RouterLink>
      </div>
    </section>
  </main>
</template>
