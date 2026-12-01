# Audio-Schneider (·ms)

Millisekunden-genauer Audio-Schneider als Vue-3-SPA für `kodinitools.com/audio-cutter/`.
Zwei Verarbeitungsmodi:

- **Browser (Default, Privacy First):** Web Audio API dekodiert die Datei, es wird
  **sample-genau** geschnitten (bei 44,1 kHz ≈ 0,023 ms pro Sample) und lokal
  exportiert. **Kein Upload.**
  - **WAV** (verlustfrei, 16/24 bit PCM oder 32 bit Float), **MP3** (`lamejs`) und **FLAC** (eigener verlustfreier
    Encoder, `utils/flacEncoder.ts`) – immer verfügbar. MP3 und FLAC laufen in
    einem **Web Worker** (Main-Thread bleibt frei), mit Fortschritt und Abbruch.
  - **AAC (M4A)** und **Opus (WebM)** über die **WebCodecs-API**, Container via
    `mediabunny` (wird erst beim Export nachgeladen). Beim Start prüft die App per
    `AudioEncoder.isConfigSupported`, welche Codecs der Browser kann, und bietet nur
    diese an (z. B. Chromium ohne proprietäre Codecs: kein AAC).
- **Server (optional):** Der (bereits geschnittene) Puffer wird als WAV an ein
  Node/Express-Backend hochgeladen, das mit **FFmpeg** transkodiert. Nötig für
  **OGG (Vorbis)** sowie für AAC/Opus in Browsern ohne passenden WebCodecs-Encoder.
  Laden und Schneiden bleiben auch hier im Browser; für große Dateien bringt der
  Server-Modus nichts (Upload-Limit 300 MB WAV, wird vor dem Upload geprüft).
  Fehler meldet der Server als Code (`busy`, `file_too_large`, `ffmpeg_failed` …),
  die App übersetzt ihn (DE/EN).

Dekodiert wird mit der **Abtastrate der Datei** (aus dem Container gelesen,
`OfflineAudioContext`), nicht mit der des Ausgabegeräts; ist die Rate unbekannt,
gilt wie früher die Geräterate. Globale Navigation und Footer kommen per SSI aus
`/partials/nav.html` und `/partials/footer.html` (Quelle: Kodinitools-Home; bei `?lang=en`
liefert nginx die englischen `*.en.html`). Im Vite-Dev-Server fehlen sie deshalb.

**Kumulatives Schneiden:** Jeder Schnitt wendet die gewählte Aktion
(behalten/entfernen + Fades) auf den **aktuell bearbeiteten Puffer** an – nicht auf
das Original – und aktualisiert die Waveform. Schnitte lassen sich beliebig oft
verketten; jeder Schnitt ist ein eigener Undo-Schritt (`↩`/`↪`). Der Export ist erst
aktiv, sobald mindestens ein Schnitt existiert, und encodiert den finalen Puffer.

## Stack

Vue 3 (Composition API, `<script setup>`) · TypeScript strict · Pinia · Vue Router ·
vue-i18n (DE/EN) · Vite · Tailwind · Vitest.
Backend: Express + fluent-ffmpeg + multer (PM2, Port 9017 laut `server/ecosystem.config.cjs`;
ohne `PORT` startet `server/index.js` auf 9016).

## Architektur

Reine Logik ist von Browser-APIs getrennt und damit voll testbar:

```
src/utils/audioMath.ts     ms<->samples, Zeitformat/-parsing, Validierung   (pure)
src/utils/sliceBuffer.ts   sample-genaues Schneiden + lineare Fades          (pure)
src/utils/wavEncoder.ts    WAV-Encoder (16/24 bit PCM, 32 bit Float)         (pure)
src/utils/waveform.ts      Min/Max-Peaks pro Pixel                           (pure)
src/utils/mp3Encoder.ts    MP3-Block-Encoding, Encoder injizierbar           (pure)
src/utils/flacEncoder.ts   FLAC-Encoder (16 bit, fixe Prädiktoren, Rice)     (pure)
src/composables/useAudioEngine.ts   decode/encode/toWav (Web Audio + lamejs)  (Browser)
src/composables/useMp3Worker.ts     Worker-Wrapper (Promise/Progress/Abort)  (Browser)
src/composables/useEncoderWorker.ts gemeinsamer Ablauf für MP3-/FLAC-Worker   (Browser)
src/composables/useWebCodecsEncoder.ts  AAC/Opus via WebCodecs + mediabunny  (Browser)
src/composables/useWaveform.ts      Canvas-Rendering                         (Browser)
src/workers/mp3.worker.ts  lamejs-Encoding im Worker-Thread
src/workers/flac.worker.ts FLAC-Encoding im Worker-Thread
src/services/api.ts        Server-Modus-Client (XHR: Progress/Abort/Timeout)
src/stores/audioCutter.ts  Pinia single source of truth
src/i18n/                  vue-i18n-Setup + Kataloge (de.ts, en.ts)
src/components/            FileDropzone, WaveformEditor, TimeControls, ExportPanel
src/pages/AudioCutterPage.vue        Orchestrierung + Sprachumschalter
server/index.js            FFmpeg-Backend
```

**MP3-Worker:** `useAudioEngine.encode()` lagert das Encoding an `mp3.worker.ts` aus
(Kanaldaten werden per Transfer übergeben – kein Kopieren). Fällt bei fehlender
Worker-Unterstützung auf synchrones Encoding zurück. Die reine Block-Logik
(`utils/mp3Encoder.ts`) ist ohne `lamejs`-Import via injiziertem Encoder testbar.

**i18n:** `vue-i18n` (Composition API, `legacy: false`). Sprache: `?lang=de|en`
→ `localStorage` → `de`. Umgeschaltet wird über die globale KodiniTools-Navigation
(`locale-changed`-Event, persistiert, setzt `<html lang>`).
Reine Utils bleiben sprachfrei: `validateRegion` liefert Fehler-**Codes**, das UI übersetzt.

## Entwicklung

```bash
npm install
npm run dev        # http://localhost:5173/audio-cutter/
npm run test       # Vitest (Mathe, Slicing, Fades, WAV/FLAC/MP3, Store, Formate, i18n, Server-Client)
npm run build      # -> dist/  (base = /audio-cutter/)
```

## Deployment (VPS: Repo nach `/opt`, Build nach Web-Root)

Das Repo wird auf dem VPS nach `/opt/audio-cutter` geklont, dort gebaut, und das
gebaute Frontend nach `/var/www/kodinitools.com/audio-cutter/` kopiert. Das
Backend laeuft in-place aus `/opt/audio-cutter/server` unter PM2 (Port **9017**).

**Einmalig klonen (+ ffmpeg fuer den Server-Modus):**

```bash
cd /opt
git clone https://github.com/KodiniTools/Audio-Cutter.git audio-cutter
sudo apt-get install -y ffmpeg
```

**Deploy (ein Kommando):**

```bash
cd /opt/audio-cutter
bash deploy.sh
```

`deploy.sh` macht: `git pull`, Frontend `npm install` + `npm run build`, Auslieferung
nach `/var/www/kodinitools.com/audio-cutter/` — und startet das **Backend nur dann**
neu, wenn sich etwas unter `server/` geaendert hat.

Optionen:

```bash
bash deploy.sh --no-pull    # lokalen Stand deployen, ohne git pull
bash deploy.sh --backend    # Backend-Reload erzwingen
bash deploy.sh --frontend   # nur Frontend, Backend nie anfassen
```

**Wann ein Backend-Restart noetig ist:**

| Aenderung | Backend-Restart? |
| --- | --- |
| Frontend (`src/`, Komponenten, i18n, Styles) | Nein |
| `server/index.js` (API-Logik) | Ja |
| `server/package.json` (Dependencies) | Ja (+ `npm install`) |
| `server/ecosystem.config.cjs` (Port/Env) | Ja (`reload --update-env`) |

`deploy.sh` erkennt das automatisch. Nur das Backup-Skript direkt:
`bash deploy/deploy-backend.sh` (installiert Prod-Deps, startet/reloaded PM2 Port 9017 + Healthcheck).

**Nginx:** Inhalt aus `deploy/nginx-audio-cutter.conf` in den `server{}`-Block
einfügen, dann `sudo nginx -t && sudo systemctl reload nginx`.

## Hinweise

- Der Browser-Modus braucht **kein** COOP/COEP (nutzt Web Audio + lamejs, kein
  SharedArrayBuffer) – deutlich einfacher zu deployen als FFmpeg.wasm.
- Der MP3-Worker wird von Vite automatisch als eigener Chunk gebündelt
  (`dist/assets/mp3.worker-*.js`) – keine zusätzliche Konfiguration nötig.
- **Deploy:** Vor dem Build einmal `npm install` ausführen (neue Dependency
  `vue-i18n`), dann wie gewohnt `npm run build` und `dist/` hochladen.
- Server-/FFmpeg-Fehlermeldungen kommen weiterhin auf Deutsch vom Backend und
  sind (noch) nicht i18n-übersetzt.
