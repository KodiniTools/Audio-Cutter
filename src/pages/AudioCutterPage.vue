<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { storeToRefs } from 'pinia'
import { useI18n } from 'vue-i18n'
import { RouterLink, useRoute, useRouter } from 'vue-router'
import { useAudioCutterStore } from '../stores/audioCutter'
import { useAudioEngine, type RegionPlayer } from '../composables/useAudioEngine'
import { detectWebCodecsFormats } from '../composables/useWebCodecsEncoder'
import { cutOnServer, SERVER_MAX_UPLOAD_MB, wavUploadBytes } from '../services/api'
import {
  HOME_SOURCE,
  shareFiles,
  shareTargetUrl,
  takeHomeFile,
  type ShareTarget,
} from '../services/sharedFiles'
import { formatMs } from '../utils/audioMath'
import { keyBelongsToTarget } from '../utils/shortcutTarget'
import { FORMAT_META } from '../utils/formats'
import FileDropzone from '../components/FileDropzone.vue'
import WaveformEditor from '../components/WaveformEditor.vue'
import TimeControls from '../components/TimeControls.vue'
import ExportPanel from '../components/ExportPanel.vue'
import ProgressOverlay from '../components/ProgressOverlay.vue'
import ShortcutsHelp from '../components/ShortcutsHelp.vue'
import VolumeControl from '../components/VolumeControl.vue'

const { t, te, locale } = useI18n({ useScope: 'global' })

/** Titel zweifarbig wie auf der Landingpage: „Audio-“ gold, „Schneider“ blau. */
const titleParts = computed(() => {
  const title = t('app.title')
  const match = /^(\S+?[-\s])(\S.*)$/.exec(title)
  return match ? { lead: match[1], rest: match[2] } : { lead: '', rest: title }
})
const store = useAudioCutterStore()
const { meta, decoded, region, hasAudio, mode, exportOptions, gain, fades } = storeToRefs(store)
const engine = useAudioEngine()

const waveformRef = ref<InstanceType<typeof WaveformEditor> | null>(null)
let abortController: AbortController | null = null

/** Overlay mit der Tastenkürzel-/Touch-Übersicht (Taste „?"). */
const showHelp = ref(false)

// --- Wiedergabe (Vorschau) ---
type PlayState = 'stopped' | 'playing' | 'paused'
const playState = ref<PlayState>('stopped')
/**
 * Aktuelle Cursor-/Abspielposition (ms); null = kein Cursor gesetzt.
 * Einzige Quelle fuer Marker, Wiedergabe-Start UND "Als Anfang/Ende".
 * Wird per Klick (onSeek) und beim Pausieren aktualisiert.
 */
const cursorMs = ref<number | null>(null)
/** true, solange die Vorschau der Auswahl laeuft (fuer Button-Zustand). */
const previewing = ref(false)
let player: RegionPlayer | null = null
/** Endgrenze der aktuellen Wiedergabe (ms) – fuer Live-Seek beibehalten. */
let playEndMs = 0

/** Live-Abspielposition (ms) waehrend der Wiedergabe – fuer Anzeige + Uebernahme. */
const livePosMs = ref<number | null>(null)

/** Auswahl-Uebernahme moeglich, sobald ein Cursor steht – auch waehrend der Wiedergabe. */
const canApplyCursor = computed(() => cursorMs.value !== null)

/**
 * Position fuer „Als Anfang/Ende“: waehrend der Wiedergabe die Live-Position,
 * sonst der Cursor (gestoppt/pausiert – Verhalten wie bisher).
 */
const applyPosMs = computed<number | null>(() =>
  playState.value === 'playing' && livePosMs.value !== null ? livePosMs.value : cursorMs.value,
)

/**
 * Startet die Wiedergabe von startMs bis endMs (frischer Player).
 * @param preview  true = Vorschau der Auswahl (Button-Zustand).
 */
function startPlayback(startMs: number, endMs: number, preview = false): void {
  if (!decoded.value) return
  player?.stop()
  const dur = store.durationMs
  const s = Math.max(0, Math.min(startMs, dur))
  const e = Math.max(s, Math.min(endMs, dur))
  playEndMs = e
  previewing.value = preview
  cursorMs.value = s
  livePosMs.value = s
  setPlayheadMs(s)
  player = engine.createRegionPlayer(
    decoded.value,
    { startMs: s, endMs: e },
    {
      onTime: (ms) => {
        livePosMs.value = ms
        setPlayheadMs(ms, { follow: true })
      },
      onEnded: () => {
        playState.value = 'stopped'
        previewing.value = false
        player = null
        setPlayheadMs(cursorMs.value)
      },
    },
    { gain: gain.value, fades: fades.value },
  )
  playState.value = 'playing'
}

// Lautstärke-Regler wirkt live auf die laufende/pausierte Wiedergabe
// (auch nach Undo/Redo und dem Zurücksetzen auf 100 % beim Schnitt).
watch(gain, (g) => player?.setGain(g))
// Fade-In/-Out (und Auswahl/Aktion) wirken live auf die Wiedergabe – ohne Schnitt.
watch(fades, (f) => player?.setFades(f))

function setPlayheadMs(ms: number | null, opts: { follow?: boolean; ensure?: boolean } = {}): void {
  const d = store.durationMs
  waveformRef.value?.setPlayhead(ms !== null && d > 0 ? ms / d : null, opts)
}

/** Cursor manuell verschieben.
 *  - Waehrend der Wiedergabe: sofort ab dem neuen Punkt weiterspielen (Live-Seek).
 *  - Bei Pause: pausierten Player verwerfen -> naechstes Play startet am neuen Cursor.
 *  - Gestoppt: nur Cursor/Marker setzen. */
function moveCursor(ms: number, ensure: boolean): void {
  if (playState.value === 'playing') {
    startPlayback(ms, playEndMs, previewing.value)
    return
  }
  cursorMs.value = ms
  if (playState.value === 'paused') {
    player?.stop()
    player = null
    playState.value = 'stopped'
  }
  setPlayheadMs(ms, { ensure })
}

/** Klick in die Waveform: Cursor setzen; Ansicht bleibt ruhig (Klick ist im Fenster). */
function onSeek(ms: number): void {
  moveCursor(ms, false)
}

/** Pfeil links: Cursor an den Track-Anfang (0:00) setzen. */
function cursorToStart(): void {
  if (!decoded.value) return
  moveCursor(0, true)
}

/** Pfeil rechts: Cursor an das Track-Ende setzen. */
function cursorToEnd(): void {
  if (!decoded.value) return
  moveCursor(store.durationMs, true)
}

/** Seek aus Zahlenfeldern/Spinnern: Cursor ggf. ins Sichtfenster holen. */
function onSeekReveal(ms: number): void {
  moveCursor(ms, true)
}

/** Übersetzt bekannte Fehler-Codes (errors.*); unbekannte Texte werden unverändert gezeigt. */
function toMessage(e: unknown, fallbackKey: string): string {
  if (e instanceof DOMException && e.name === 'AbortError') return t('errors.aborted')
  if (e instanceof Error) {
    const key = `errors.${e.message}`
    // te() prüft, ob ein Übersetzungs-Key existiert.
    return te(key) ? t(key) : e.message
  }
  return t(fallbackKey)
}

/**
 * Ungesicherte Bearbeitung: Es wurde geschnitten und der aktuelle Stand ist
 * weder gespeichert noch an ein anderes Werkzeug übergeben worden.
 */
const unsaved = ref(false)
watch(decoded, () => {
  // Jeder neue Puffer (Schnitt, Rückgängig, Wiederherstellen) ist ungesichert;
  // ohne Schnitte (neue Datei, alles zurückgenommen) gibt es nichts zu verlieren.
  unsaved.value = store.hasEdits
})

/** Rückfrage, bevor ungesicherte Schnitte verworfen werden (true = fortfahren). */
function confirmDiscard(): boolean {
  if (!unsaved.value) return true
  return window.confirm(t('confirm.discardEdits'))
}

/**
 * Aktuelle Datei verwerfen und zur Dropzone zurückkehren, damit eine andere
 * Datei geladen werden kann (Wiedergabe wird gestoppt, Zustand geleert).
 */
function changeFile(): void {
  if (!confirmDiscard()) return
  player?.stop()
  player = null
  playState.value = 'stopped'
  previewing.value = false
  cursorMs.value = null
  store.reset()
}

async function onFile(file: File): Promise<void> {
  if (!confirmDiscard()) return
  // Laufende Wiedergabe des alten Puffers stoppen, bevor er verworfen wird.
  player?.stop()
  player = null
  playState.value = 'stopped'
  previewing.value = false
  store.reset()
  cursorMs.value = null
  store.setStatus('decoding')
  try {
    const { meta: m, decoded: d } = await engine.decode(file)
    store.setDecoded(m, d, file)
  } catch (e) {
    store.setError(toMessage(e, 'errors.loadUnknown'))
  }
}

const route = useRoute()
const router = useRouter()

/** Datei aus der Dropzone der Startseite laden (?source=startseite). */
async function loadHomeFile(): Promise<void> {
  if (route.query.source !== HOME_SOURCE) return
  // Parameter sofort entfernen, damit ein Neuladen nichts erneut übernimmt.
  const query = { ...route.query }
  delete query.source
  void router.replace({ query, hash: route.hash })
  try {
    const file = await takeHomeFile()
    if (!file) throw new Error('handoffFailed')
    await onFile(file)
  } catch (e) {
    console.warn('Übernahme von der Startseite fehlgeschlagen:', e)
    store.setError(t('errors.handoffFailed'))
  }
}

/**
 * Kumulativer Schnitt: wendet die gewählte Aktion (behalten/entfernen + Fades)
 * auf den aktuellen Puffer an – beliebig oft wiederholbar, je ein Undo-Schritt.
 * Läuft rein lokal und synchron (kein Overlay nötig).
 */
function onCut(): void {
  if (!store.canCut) return
  // Laufende Wiedergabe bezieht sich auf den alten Puffer -> stoppen.
  player?.stop()
  player = null
  playState.value = 'stopped'
  previewing.value = false
  store.setError(null)
  if (store.applyCut()) {
    // Marker auf den Anfang des neuen Puffers setzen.
    cursorMs.value = 0
    setPlayheadMs(0)
  } else if (store.error) {
    store.setError(toMessage(new Error(store.error), 'errors.processFailed'))
  }
}

/**
 * Exportiert den finalen Puffer: encodiert (Browser) bzw. transkodiert per
 * Server (erweiterte Formate laden den bearbeiteten Puffer als WAV hoch).
 * Erst aktiv, sobald mindestens ein Schnitt existiert.
 */
async function onExport(): Promise<void> {
  if (!store.canExport || !decoded.value || !meta.value) return
  store.setError(null)
  store.setResult(null)
  store.setStatus('processing')
  store.setProgress(0)

  abortController = new AbortController()
  try {
    if (mode.value === 'server') {
      // Größe des hochzuladenden WAV vorab prüfen (Server-Limit), statt erst
      // nach dem kompletten Upload zu scheitern.
      const wavBytes = wavUploadBytes(
        decoded.value.channels[0]?.length ?? 0,
        decoded.value.channels.length,
      )
      if (wavBytes > SERVER_MAX_UPLOAD_MB * 1024 * 1024) {
        store.setError(
          t('errors.wavTooLarge', {
            size: Math.ceil(wavBytes / (1024 * 1024)),
            max: SERVER_MAX_UPLOAD_MB,
          }),
        )
        store.setStatus('error')
        return
      }
      // Server transkodiert den bereits geschnittenen Puffer (als WAV) in das
      // Zielformat – Auswahl/Fades sind schon im Puffer enthalten.
      const stem = meta.value.name.replace(/\.[^.]+$/, '') || 'audio'
      const wavFile = new File([engine.toWavBlob(decoded.value)], `${stem}.wav`, {
        type: 'audio/wav',
      })
      const res = await cutOnServer(
        {
          file: wavFile,
          startMs: 0,
          endMs: store.durationMs,
          options: { ...exportOptions.value, fadeInMs: 0, fadeOutMs: 0, cutMode: 'keep' },
        },
        {
          signal: abortController.signal,
          onProgress: (f) => store.setProgress(f * 0.9),
          timeoutMs: 180_000,
        },
      )
      store.setResult(res)
    } else {
      // Kurzer Yield, damit die UI den Busy-State rendern kann.
      await new Promise((r) => setTimeout(r, 0))
      const res = await engine.encode(decoded.value, exportOptions.value, meta.value.name, {
        signal: abortController.signal,
        onProgress: (f) => store.setProgress(f),
      })
      store.setResult(res)
    }
  } catch (e) {
    store.setError(toMessage(e, 'errors.processFailed'))
    store.setStatus('error')
  } finally {
    abortController = null
  }
}

function onCancel(): void {
  abortController?.abort()
}

/** Ergebnis aus der App verwerfen (Blob freigeben). Server-Temp ist bereits weg. */
function discardResult(): void {
  store.setResult(null)
  store.setStatus('idle')
}

function onDelete(): void {
  discardResult()
}

async function onDownload(): Promise<void> {
  const r = store.result
  if (!r) return
  const fmt = FORMAT_META[r.format]

  // Moderne Browser: Speicherort + Name per Dialog waehlen (File System Access API).
  const picker = (
    window as unknown as {
      showSaveFilePicker?: (o: unknown) => Promise<{
        createWritable: () => Promise<{
          write: (d: Blob) => Promise<void>
          close: () => Promise<void>
        }>
      }>
    }
  ).showSaveFilePicker
  if (typeof picker === 'function') {
    try {
      const handle = await picker({
        suggestedName: r.filename,
        types: [{ description: fmt.label, accept: { [fmt.mime]: [`.${fmt.ext}`] } }],
      })
      const writable = await handle.createWritable()
      await writable.write(r.blob)
      await writable.close()
      unsaved.value = false
      discardResult() // nach erfolgreichem Speichern aus der App entfernen
    } catch (e) {
      // Abbruch im Dialog -> Ergebnis behalten; anderer Fehler -> Fallback unten.
      if (e instanceof DOMException && e.name === 'AbortError') return
      fallbackDownload(r.blob, r.filename)
      unsaved.value = false
      discardResult()
    }
    return
  }

  // Fallback (Firefox/Safari): klassischer Download-Anchor.
  fallbackDownload(r.blob, r.filename)
  unsaved.value = false
  discardResult()
}

/** Ziel-Tool, dessen Übergabe gerade vorbereitet wird (sonst null). */
const sendingTo = ref<ShareTarget | null>(null)

/**
 * Übergibt den bearbeiteten Ausschnitt an ein anderes Tool (SHARE_TARGETS, neuer Tab).
 * Gesendet wird das vorhandene Export-Ergebnis; ohne Export ein verlustfreies
 * WAV des aktuellen Puffers (gewählte Bittiefe). Das Ergebnis bleibt erhalten.
 */
async function onSendTo(target: ShareTarget): Promise<void> {
  if (!decoded.value || !meta.value || !store.hasEdits || sendingTo.value) return
  // Tab synchron im Klick öffnen – nach dem async Speichern würde ein
  // Popup-Blocker window.open sonst verhindern.
  const win = window.open('about:blank', '_blank')
  if (!win) {
    store.setError(t('errors.popupBlocked'))
    return
  }
  win.opener = null
  sendingTo.value = target
  store.setError(null)
  try {
    let file = store.result ? { name: store.result.filename, blob: store.result.blob } : null
    if (!file) {
      const wav = await engine.encode(
        decoded.value,
        { ...exportOptions.value, format: 'wav' },
        meta.value.name,
      )
      file = { name: wav.filename, blob: wav.blob }
    }
    await shareFiles([file])
    unsaved.value = false
    win.location.href = shareTargetUrl(target)
  } catch (e) {
    win.close()
    store.setError(toMessage(e, 'errors.shareFailed'))
  } finally {
    sendingTo.value = null
  }
}

function fallbackDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  a.rel = 'noopener'
  a.style.display = 'none'
  document.body.appendChild(a)
  a.click()
  // Anker UND Blob-URL erst großzügig verzögert freigeben. Wichtig bei einem
  // „Speichern unter"-Dialog: der Browser liest die URL erst, wenn der Nutzer
  // den Ort bestätigt hat. Ein zu frühes revoke() (oder synchrones Entfernen
  // des Ankers) führt sonst zu net::ERR_FILE_NOT_FOUND. 60 s decken das ab.
  setTimeout(() => {
    a.remove()
    URL.revokeObjectURL(url)
  }, 60_000)
}

function onPlay(): void {
  if (!decoded.value) return
  // Aus Pause fortsetzen.
  if (playState.value === 'paused' && player) {
    player.resume()
    playState.value = 'playing'
    return
  }
  // Frisch ab Cursor (sonst Auswahlanfang) bis Dateiende (freies Vorhoeren).
  const startMs = cursorMs.value !== null ? cursorMs.value : region.value.startMs
  startPlayback(startMs, store.durationMs, false)
}

/** Vorschau: nur den markierten Ausschnitt abspielen (hoeren + sehen). */
function onPreview(): void {
  if (!decoded.value) return
  startPlayback(region.value.startMs, region.value.endMs, true)
}

function onPause(): void {
  if (!player || playState.value !== 'playing') return
  cursorMs.value = player.pause()
  playState.value = 'paused'
  setPlayheadMs(cursorMs.value, { follow: true })
}

function onStopPlayback(): void {
  player?.stop()
  player = null
  playState.value = 'stopped'
  previewing.value = false
  // Cursor an den Track-Anfang (0:00) zuruecksetzen und dort ruhen lassen.
  cursorMs.value = 0
  setPlayheadMs(0)
}

/**
 * Aktuelle Position als Anfang bzw. Ende der Auswahl übernehmen.
 * Waehrend der Wiedergabe: Live-Position; die Wiedergabe laeuft unveraendert weiter
 * (Cursor/Marker werden nicht verschoben). Sonst wie bisher: Cursor-Position, und
 * der Marker springt deckungsgleich auf die neue Grenze.
 */
function applyCursorAsStart(): void {
  if (playState.value === 'playing' && livePosMs.value !== null) {
    store.setStart(player?.currentMs() ?? livePosMs.value)
    return
  }
  if (cursorMs.value === null) return
  store.setStart(cursorMs.value)
  // Marker exakt auf den neuen Auswahlanfang setzen (deckungsgleich).
  cursorMs.value = region.value.startMs
  setPlayheadMs(cursorMs.value)
}
function applyCursorAsEnd(): void {
  if (playState.value === 'playing' && livePosMs.value !== null) {
    store.setEnd(player?.currentMs() ?? livePosMs.value)
    return
  }
  if (cursorMs.value === null) return
  store.setEnd(cursorMs.value)
  cursorMs.value = region.value.endMs
  setPlayheadMs(cursorMs.value)
}

/** Wiedergabe an-/aus (Space/K). */
function togglePlay(): void {
  if (!decoded.value) return
  if (playState.value === 'playing') onPause()
  else onPlay()
}

/** Cursor um deltaMs verschieben (Pfeiltasten). Live-Seek bei Wiedergabe. */
function nudgeCursor(deltaMs: number): void {
  if (!decoded.value) return
  const base = cursorMs.value ?? region.value.startMs
  const next = Math.max(0, Math.min(store.durationMs, base + deltaMs))
  moveCursor(next, true)
}

/**
 * Umfangreiche Tastenkürzel (Power-User). Textfelder und Auswahllisten werden
 * nie gekapert (native Bearbeitung/Undo bleibt erhalten). Auf Buttons/Links
 * bleiben nur Leertaste/Enter nativ, auf Reglern nur Pfeile/Pos1/Ende/Leertaste;
 * alle übrigen Kürzel wirken auch dort (siehe utils/shortcutTarget).
 */
function onKeydown(e: KeyboardEvent): void {
  const el = e.target as HTMLElement | null
  const target = {
    tag: el?.tagName ?? '',
    type: (el as HTMLInputElement | null)?.type,
    contentEditable: !!el?.isContentEditable,
  }
  const mod = e.ctrlKey || e.metaKey
  // Strg/Cmd-Kürzel: nur Textfelder/Listen behalten ihr eigenes Undo.
  if (keyBelongsToTarget(target, mod ? '' : e.key)) return

  // --- Strg/Cmd-Kombinationen ---
  if (mod) {
    const k = e.key.toLowerCase()
    if (k === 'z' && !e.shiftKey) {
      e.preventDefault()
      store.undo()
    } else if (k === 'y' || (k === 'z' && e.shiftKey)) {
      e.preventDefault()
      store.redo()
    } else if (e.key === 'Enter') {
      e.preventDefault()
      if (store.canCut) onCut()
    }
    return
  }
  if (e.altKey && !['ArrowLeft', 'ArrowRight'].includes(e.key)) return

  // „?" öffnet die Übersicht immer (auch ohne geladene Datei).
  if (e.key === '?') {
    e.preventDefault()
    showHelp.value = !showHelp.value
    return
  }
  // Escape schliesst zuerst das Overlay.
  if (e.key === 'Escape' && showHelp.value) {
    showHelp.value = false
    return
  }
  if (!hasAudio.value) return

  const step = e.shiftKey ? 1000 : e.altKey ? 10 : 100
  switch (e.key) {
    case ' ':
    case 'k':
    case 'K':
      e.preventDefault()
      togglePlay()
      break
    case 'Enter':
      e.preventDefault()
      if (store.selectedDurationMs > 0) onPreview()
      break
    case 'Escape':
      if (playState.value !== 'stopped') onStopPlayback()
      break
    case 'Home':
      e.preventDefault()
      cursorToStart()
      break
    case 'End':
      e.preventDefault()
      cursorToEnd()
      break
    case 'ArrowLeft':
      e.preventDefault()
      nudgeCursor(-step)
      break
    case 'ArrowRight':
      e.preventDefault()
      nudgeCursor(step)
      break
    case 's':
    case 'S':
      applyCursorAsStart()
      break
    case 'e':
    case 'E':
      applyCursorAsEnd()
      break
    case 'r':
    case 'R':
      store.setRegion(0, store.durationMs)
      break
    case '+':
    case '=':
      waveformRef.value?.zoomIn()
      break
    case '-':
    case '_':
      waveformRef.value?.zoomOut()
      break
    case '0':
      waveformRef.value?.zoomReset()
      break
    case 'f':
    case 'F':
      waveformRef.value?.toggleFollow()
      break
  }
}

// --- Einfügen aus der Zwischenablage (Strg/Cmd+V) ---
const AUDIO_EXT = /\.(wav|mp3|ogg|oga|opus|flac|m4a|aac|weba|webm|aiff?|caf)$/i

/** Erste Audiodatei aus einer FileList holen (nach MIME-Typ oder Endung). */
function pickAudioFile(list: FileList | null | undefined): File | null {
  if (!list) return null
  for (const f of Array.from(list)) {
    if (f.type.startsWith('audio/') || AUDIO_EXT.test(f.name)) return f
  }
  return null
}

/** Enthält die Zwischenablage eine Audiodatei -> laden (sonst native Paste). */
function onPaste(e: ClipboardEvent): void {
  const file = pickAudioFile(e.clipboardData?.files)
  if (!file) return
  e.preventDefault()
  void onFile(file)
}

// --- Datei per Drag & Drop ersetzen (bei geöffnetem Editor) ---
/** Zeigt das „Ablegen zum Ersetzen"-Overlay, solange eine Datei über dem Editor schwebt. */
const draggingFile = ref(false)

/** true, wenn der Drag tatsächlich Dateien mitführt (nicht nur Text/Elemente). */
function dragHasFiles(e: DragEvent): boolean {
  return Array.from(e.dataTransfer?.types ?? []).includes('Files')
}

function onEditorDragOver(e: DragEvent): void {
  if (!dragHasFiles(e)) return
  e.preventDefault()
  draggingFile.value = true
}

function onEditorDragLeave(e: DragEvent): void {
  // Nur ausblenden, wenn der Zeiger den Editor wirklich verlässt (nicht bei
  // Wechsel auf ein Kind-Element).
  const to = e.relatedTarget as Node | null
  if (to && (e.currentTarget as HTMLElement).contains(to)) return
  draggingFile.value = false
}

/** Fallengelassene Audiodatei laden (ersetzt die aktuelle Datei). */
function onEditorDrop(e: DragEvent): void {
  if (!dragHasFiles(e)) return
  e.preventDefault()
  draggingFile.value = false
  const file = pickAudioFile(e.dataTransfer?.files)
  if (file) void onFile(file)
}

/**
 * Auswahllisten geben nach der Wahl den Fokus ab, damit die Tastenkürzel
 * (Leertaste, S, E, Pfeile …) sofort wieder wirken.
 */
function onSelectChange(e: Event): void {
  const el = e.target as HTMLElement | null
  if (el?.tagName === 'SELECT') el.blur()
}

/** Warnung des Browsers beim Neuladen/Schließen, solange Schnitte ungesichert sind. */
function onBeforeUnload(e: BeforeUnloadEvent): void {
  if (!unsaved.value) return
  e.preventDefault()
  // Ältere Browser brauchen returnValue; den Text bestimmt der Browser selbst.
  e.returnValue = ''
}

onMounted(() => {
  window.addEventListener('keydown', onKeydown)
  window.addEventListener('paste', onPaste)
  window.addEventListener('beforeunload', onBeforeUnload)
  document.addEventListener('change', onSelectChange)
  // Einmalig prüfen, welche Formate (AAC/Opus) der Browser selbst kodieren kann.
  void detectWebCodecsFormats().then((formats) => store.setWebCodecsFormats(formats))
  void loadHomeFile()
})
onBeforeUnmount(() => {
  window.removeEventListener('keydown', onKeydown)
  window.removeEventListener('paste', onPaste)
  window.removeEventListener('beforeunload', onBeforeUnload)
  document.removeEventListener('change', onSelectChange)
  player?.stop()
  abortController?.abort()
})
</script>

<template>
  <!-- Editor im Konsolen-Look des MP3-Konverters (/mp3konverter/app/):
       Titelzeile, links die dunkle Konsole (Display, Player, Zeiten),
       rechts das Einstellungs-Panel (Schnitt, Export). DOM-Reihenfolge =
       Lese- und Tab-Reihenfolge; mobil stehen die Panels untereinander. -->
  <div class="app-page eq-look">
    <div class="eq-page">
      <div class="eq-intro">
        <h1>
          <span class="eq-title-lead">{{ titleParts.lead }}</span
          ><span class="eq-title-accent">{{ titleParts.rest }}</span>
          <span class="panel-badge">{{ t('app.badge') }}</span>
        </h1>
        <div class="eq-intro-actions">
          <RouterLink class="cutter-home-link" :to="{ name: 'landing', query: { lang: locale } }">
            <span aria-hidden="true">←</span> {{ t('app.home') }}
          </RouterLink>
          <button
            class="btn-history eq-help-btn"
            :title="`${t('shortcuts.open')} (?)`"
            :aria-label="t('shortcuts.open')"
            @click="showHelp = true"
          >
            ?
          </button>
        </div>
      </div>

      <div class="eq-workbench">
        <!-- Konsole: Display (Datei/Wellenform), Player, Zeitfelder -->
        <main
          class="eq-console"
          @dragover="hasAudio && onEditorDragOver($event)"
          @dragleave="hasAudio && onEditorDragLeave($event)"
          @drop="hasAudio && onEditorDrop($event)"
        >
          <!-- Overlay: neue Datei über dem Editor ablegen ersetzt die aktuelle. -->
          <div
            v-if="hasAudio && draggingFile"
            class="eq-drop-overlay pointer-events-none absolute inset-0 z-40 overflow-hidden"
          >
            <div class="flex h-full w-full flex-col items-center justify-center gap-2 text-ink">
              <svg
                class="h-10 w-10"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                stroke-width="1.75"
                aria-hidden="true"
              >
                <path
                  stroke-linecap="round"
                  stroke-linejoin="round"
                  d="M12 16V4m0 0L8 8m4-4 4 4M4 16v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2"
                />
              </svg>
              <span class="text-sm font-medium">{{ t('dropzone.replaceHint') }}</span>
            </div>
          </div>

          <!-- Display wie das Spektrum-Display des Konverters -->
          <section class="eq-screen" :aria-label="t('sections.screen')">
            <div v-if="!hasAudio" class="eq-screen-head">
              <span>{{ t('sections.input') }}</span>
              <span class="eq-screen-label">{{ t('sections.file') }}</span>
              <span class="eq-screen-gold">{{ t('sections.local') }}</span>
            </div>
            <div v-else class="cutter-track eq-screen-head eq-screen-head--file">
              <span class="eq-track-name truncate">{{ meta?.name }}</span>
              <span class="eq-track-meta font-mono">
                {{ meta?.sampleRate }} Hz · {{ meta?.numberOfChannels }} {{ t('meta.channels') }} ·
                {{ formatMs(meta?.durationMs ?? 0) }}
              </span>
              <button
                class="btn-history btn-danger eq-track-change"
                :title="t('meta.changeFile')"
                @click="changeFile"
              >
                <svg
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="1.75"
                  aria-hidden="true"
                >
                  <path
                    stroke-linecap="round"
                    stroke-linejoin="round"
                    d="M4 7h16M9 7V5a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2m-8 0v12a1 1 0 0 0 1 1h8a1 1 0 0 0 1-1V7"
                  />
                </svg>
                {{ t('meta.changeFile') }}
              </button>
            </div>

            <FileDropzone v-if="!hasAudio" @file="onFile" />
            <WaveformEditor v-else ref="waveformRef" @seek="onSeek" />
          </section>

          <p v-if="!hasAudio" class="eq-console-hint">{{ t('app.subtitle') }}</p>

          <template v-else>
            <div class="cutter-player flex flex-col items-center gap-3">
              <div class="flex flex-wrap items-center justify-center gap-3">
                <!-- Lautstärke: live beim Abspielen, beim Schneiden übernommen -->
                <VolumeControl />
                <!-- Zum Track-Anfang springen (Cursor auf 0:00) -->
                <button
                  class="transport-btn"
                  :title="t('player.toStart')"
                  :aria-label="t('player.toStart')"
                  @click="cursorToStart"
                >
                  <svg viewBox="0 0 24 24" class="h-5 w-5" fill="currentColor" aria-hidden="true">
                    <path d="M7 5v14H5V5h2zm12 0v14l-9-7 9-7z" />
                  </svg>
                </button>
                <!-- Zum Track-Ende springen (Cursor auf Gesamtdauer) -->
                <button
                  class="transport-btn"
                  :title="t('player.toEnd')"
                  :aria-label="t('player.toEnd')"
                  @click="cursorToEnd"
                >
                  <svg viewBox="0 0 24 24" class="h-5 w-5" fill="currentColor" aria-hidden="true">
                    <path d="M17 5v14h2V5h-2zM5 5v14l9-7-9-7z" />
                  </svg>
                </button>
                <!-- Abspielen / Fortsetzen (wenn nicht gerade spielend) -->
                <button
                  v-if="playState !== 'playing'"
                  class="transport-btn transport-btn--primary"
                  :title="playState === 'paused' ? t('player.resume') : t('player.play')"
                  :aria-label="playState === 'paused' ? t('player.resume') : t('player.play')"
                  @click="onPlay"
                >
                  <svg viewBox="0 0 24 24" class="h-6 w-6" fill="currentColor" aria-hidden="true">
                    <path d="M8 5v14l11-7z" />
                  </svg>
                </button>
                <!-- Pause (nur während der Wiedergabe) -->
                <button
                  v-else
                  class="transport-btn transport-btn--primary"
                  :title="t('player.pause')"
                  :aria-label="t('player.pause')"
                  @click="onPause"
                >
                  <svg viewBox="0 0 24 24" class="h-6 w-6" fill="currentColor" aria-hidden="true">
                    <rect x="6" y="5" width="4" height="14" rx="1" />
                    <rect x="14" y="5" width="4" height="14" rx="1" />
                  </svg>
                </button>
                <!-- Stopp -->
                <button
                  class="transport-btn"
                  :title="t('player.stop')"
                  :aria-label="t('player.stop')"
                  :disabled="playState === 'stopped'"
                  @click="onStopPlayback"
                >
                  <svg viewBox="0 0 24 24" class="h-5 w-5" fill="currentColor" aria-hidden="true">
                    <rect x="6" y="6" width="12" height="12" rx="1.5" />
                  </svg>
                </button>
                <!-- Vorschau der Auswahl (markierten Ausschnitt hoeren + sehen) -->
                <button
                  class="transport-btn transport-btn--wide"
                  :class="{ 'is-active': previewing }"
                  :title="t('player.preview')"
                  :aria-label="t('player.preview')"
                  :disabled="store.selectedDurationMs <= 0"
                  @click="onPreview"
                >
                  <svg viewBox="0 0 24 24" class="h-5 w-5" fill="currentColor" aria-hidden="true">
                    <path d="M5 4v16M8 5v14l10-7z" />
                  </svg>
                  {{ t('player.preview') }}
                </button>
              </div>

              <!-- Lautstärke: Hinweis auf Übernahme beim Schneiden bzw. Übersteuerung -->
              <p v-if="store.clipping" class="volume-hint volume-hint--warn" role="status">
                {{ t('volume.clipping') }}
              </p>
              <p v-else-if="store.volume !== 100" class="volume-hint" role="status">
                {{ t('volume.pending') }}
              </p>

              <!-- Cursor gesetzt: aktuelle Position als Anfang/Ende übernehmen -->
              <div
                v-if="canApplyCursor"
                class="flex flex-wrap items-center justify-center gap-2 text-sm"
              >
                <span class="text-ink-2">
                  {{ t('player.cursorAt') }}
                  <span class="font-mono font-semibold text-ink">{{
                    formatMs(applyPosMs ?? 0)
                  }}</span>
                </span>
                <button class="btn-history" @click="applyCursorAsStart">
                  {{ t('player.setStart') }}
                </button>
                <button class="btn-history" @click="applyCursorAsEnd">
                  {{ t('player.setEnd') }}
                </button>
              </div>
            </div>

            <TimeControls @seek="onSeekReveal" />
          </template>
        </main>

        <!-- Einstellungs-Panel: Schnitt und Export -->
        <aside class="eq-side" :aria-label="t('sections.settings')">
          <div class="eq-panel">
            <ExportPanel
              :sending-to="sendingTo"
              @cut="onCut"
              @export="onExport"
              @cancel="onCancel"
              @download="onDownload"
              @delete="onDelete"
              @send-to="onSendTo"
            />
          </div>
          <p class="eq-side-footer">{{ t('app.footer') }}</p>
        </aside>
      </div>
    </div>

    <!-- Schneideprozess-Overlay mit Balken und Prozenten -->
    <ProgressOverlay @cancel="onCancel" />

    <!-- Tastenkürzel-/Touch-Übersicht (Taste „?" oder Button in der Sidebar) -->
    <ShortcutsHelp :open="showHelp" @close="showHelp = false" />
  </div>
</template>
