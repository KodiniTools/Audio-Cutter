<script setup lang="ts">
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { RouterLink } from 'vue-router'
import heroImage from '../assets/audio-schneider-hero.webp'
import videoPoster from '../assets/audio-schneider-video.webp'

// Aufbau und Maße wie die Landingpage des Playlist Generators
// (Hero zweispaltig, Funktionen als Panel-Band, zentrierte Sektionstitel).
// Styles: assets/kodini-stage1.css
const { locale, t } = useI18n()
const editorLink = computed(() => ({ name: 'cutter', query: { lang: locale.value } }))
const facts = [0, 1, 2] as const
const features = [0, 1, 2, 3, 4, 5] as const
const steps = [0, 1, 2] as const
const faq = [0, 1, 2, 3, 4, 5, 6] as const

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

// Video-Anleitung: erst nach Klick wird der Player von youtube-nocookie.com
// geladen (CSP frame-src erlaubt nur diese Domain, img-src keine YouTube-Bilder,
// daher liegt das Vorschaubild lokal). Ohne JS führt der Link zu YouTube.
// playsinline: iOS spielt im Seitenlayout statt erzwungenem Vollbild.
const VIDEO_ID = '0kchQFbm6WY'
const videoWatchUrl = `https://www.youtube.com/watch?v=${VIDEO_ID}`
const videoEmbedUrl = `https://www.youtube-nocookie.com/embed/${VIDEO_ID}?autoplay=1&rel=0&playsinline=1`
const videoActive = ref(false)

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
            <h3>{{ t(`landing.features.${index}.0`) }}</h3>
            <p>{{ t(`landing.features.${index}.1`) }}</p>
          </article>
        </div>
        <figure class="cutter-landing__video" aria-labelledby="cutter-video">
          <h3 id="cutter-video" class="cutter-landing__video-title">
            {{ t('landing.videoTitle') }}
          </h3>
          <div class="cutter-landing__video-frame">
            <iframe
              v-if="videoActive"
              :src="videoEmbedUrl"
              :title="t('landing.videoTitle')"
              allow="
                accelerometer;
                autoplay;
                clipboard-write;
                encrypted-media;
                gyroscope;
                picture-in-picture;
                web-share;
              "
              referrerpolicy="strict-origin-when-cross-origin"
              allowfullscreen
            ></iframe>
            <a
              v-else
              class="cutter-landing__video-start"
              :href="videoWatchUrl"
              @click.prevent="videoActive = true"
            >
              <img
                :src="videoPoster"
                :alt="t('landing.videoPosterAlt')"
                width="1280"
                height="720"
                loading="lazy"
                decoding="async"
              />
              <span class="cutter-landing__video-play">
                <span aria-hidden="true">▶</span> {{ t('landing.videoPlay') }}
              </span>
            </a>
          </div>
          <figcaption class="cutter-landing__video-note">
            {{ t('landing.videoNote') }}
            <a :href="videoWatchUrl" target="_blank" rel="noopener">{{
              t('landing.videoYoutube')
            }}</a>
          </figcaption>
        </figure>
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
          <details v-for="index in faq" :key="index" class="cutter-landing__faq-item">
            <summary>
              <h3>{{ t(`landing.faq.${index}.0`) }}</h3>
              <span class="cutter-landing__faq-marker" aria-hidden="true"></span>
            </summary>
            <p>{{ t(`landing.faq.${index}.1`) }}</p>
          </details>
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
