// src/i18n/locales/de.ts
// Deutsche Übersetzungen. Diese Datei ist die Schema-Quelle (typeof de -> MessageSchema).
// Bewusst OHNE `as const`: sonst würden die EN-Werte gegen die DE-Literale geprüft.
// Die Key-Struktur (für typsichere t()-Pfade) bleibt auch mit string-Werten erhalten.

export default {
  app: {
    title: 'Audio-Schneider',
    badge: '·ms',
    home: 'Startseite',
    subtitle:
      'Millisekunden-genau schneiden, lokal im Browser. Für OGG (und AAC/Opus, falls Ihr Browser sie nicht kann) wandelt optional unser Server um.',
    footer: 'Privacy First · Browser-Modus verarbeitet Dateien ohne Upload.',
  },
  landing: {
    category: 'Audiobearbeitung',
    title: 'Audio-Schneider',
    titleSub: 'Audiodateien millisekundengenau im Browser schneiden',
    description:
      'Schneide Audiodateien direkt im Browser, kostenlos und ohne Registrierung. Markiere den gewünschten Bereich in der Wellenform, höre den Schnitt vor und exportiere deine Datei als WAV, MP3, FLAC, OGG, AAC oder WebM.',
    open: 'Audio-Schneider öffnen',
    featuresLink: 'Funktionen ansehen',
    facts: [
      [
        'Verarbeitung',
        'Lokal im Browser. Optionaler Server-Modus (Server in Deutschland) für OGG sowie als Ersatz für AAC und Opus.',
      ],
      ['Exportformate', 'WAV, MP3, FLAC, OGG, AAC (M4A), WebM (Opus)'],
      ['Zugang', 'Kostenlos · Ohne Anmeldung · Keine Installation'],
    ],
    imageAlt:
      'Tonstudio mit Mischpult: Der mittlere Bildschirm zeigt eine Wellenform mit gold markiertem Schnittbereich zwischen Start- und Endmarke',
    featureTitle: 'Funktionen im Überblick',
    features: [
      [
        'Millisekundengenaue Auswahl',
        'Ziehe Start- und Endpunkt direkt in der interaktiven Wellenform oder gib die Zeiten auf die Millisekunde genau ein. Zoom und Feinschritte von 1, 10 und 100 ms helfen bei exakten Schnitten.',
      ],
      [
        'Behalten oder entfernen',
        'Speichere nur den markierten Ausschnitt, zum Beispiel für Klingeltöne oder Snippets, oder schneide einen ungewollten Abschnitt aus der Mitte heraus. Jeden Schritt kannst du rückgängig machen.',
      ],
      [
        'Fade-In und Fade-Out',
        'Blende Anfang und Ende des Schnitts weich ein oder aus, damit keine Knackgeräusche entstehen. Dauer und Kurvenform legst du selbst fest.',
      ],
      [
        'Direkt vorhören',
        'Kontrolliere deine Auswahl samt gesetzter Blenden im integrierten Player, bevor du schneidest und exportierst.',
      ],
      [
        'Flexible Exportformate',
        'Speichere deinen Schnitt lokal im Browser als WAV (16, 24 oder 32 Bit), MP3 (bis 320 kbps) oder FLAC. AAC und Opus (WebM) entstehen ebenfalls lokal, wenn dein Browser sie erzeugen kann. OGG läuft über den optionalen Server-Modus.',
      ],
      [
        'Datenschutz und Transparenz',
        'Laden, Schneiden, Vorhören und der Export im Browser-Modus laufen komplett auf deinem Gerät. Nur wenn du die Verarbeitung auf „Server“ umstellst, wird der Ausschnitt per HTTPS verschlüsselt an unseren Server in Deutschland übertragen und nach der Umwandlung automatisch gelöscht.',
      ],
    ],
    videoTitle: 'Video-Anleitung: Audio schneiden im Browser',
    videoPosterAlt:
      'Vorschaubild der Video-Anleitung: Audio schneiden, kostenlos und ohne Anmeldung',
    videoPlay: 'Video abspielen',
    videoNote:
      'Erst wenn du auf „Video abspielen“ tippst oder klickst, wird der Player von YouTube (youtube-nocookie.com) geladen und dabei Daten an YouTube übertragen.',
    videoYoutube: 'Auf YouTube ansehen',
    stepsTitle: 'In drei Schritten zum fertigen Schnitt',
    steps: [
      [
        'Audiodatei laden',
        'Öffne den Audio-Schneider und lade deine Datei, zum Beispiel MP3, WAV, FLAC, OGG, AAC oder M4A. Das geht per Drag-and-drop, über die Dateiauswahl oder aus der Zwischenablage.',
      ],
      [
        'Bereich festlegen und vorhören',
        'Setze Anfang und Ende in der Wellenform, wähle „Auswahl behalten“ oder „Auswahl entfernen“, ergänze bei Bedarf Fade-In und Fade-Out und höre das Ergebnis zur Kontrolle ab.',
      ],
      [
        'Schnitt exportieren',
        'Klicke auf „Schneiden“, wähle dein Zielformat und lade die fertige Audiodatei direkt auf dein Gerät herunter.',
      ],
    ],
    faqTitle: 'Häufig gestellte Fragen',
    faq: [
      [
        'Welche Audioformate kann ich laden und exportieren?',
        'Du kannst alle gängigen Formate laden, die dein Browser abspielt, darunter MP3, WAV, FLAC, OGG, AAC und M4A. Beim Export stehen dir WAV, MP3 und FLAC immer lokal im Browser zur Verfügung. AAC (M4A) und Opus (WebM) erzeugt der Audio-Schneider ebenfalls lokal, wenn dein Browser das unterstützt. OGG sowie AAC und Opus in Browsern ohne diese Unterstützung exportierst du über den optionalen Server-Modus.',
      ],
      [
        'Werden meine Audiodateien auf einen Server hochgeladen?',
        'Im Browser-Modus nicht: Beim Laden, Schneiden, Vorhören und beim Export verlassen deine Dateien dein Gerät nicht. Nur wenn du die Verarbeitung bewusst auf „Server“ umstellst, etwa für OGG, wird der fertige Ausschnitt per HTTPS verschlüsselt an unseren Server in Deutschland übertragen, dort umgewandelt und danach automatisch gelöscht.',
      ],
      [
        'Welches Exportformat soll ich wählen: WAV, MP3 oder FLAC?',
        'Wenn du die Datei später weiterbearbeiten möchtest, zum Beispiel im Audio-Normalizer oder im Equalizer, wähle WAV oder FLAC. Beide speichern den Schnitt verlustfrei, WAV auf Wunsch mit 24 Bit oder 32 Bit Float, FLAC mit 16 Bit. Für das Abspielen auf Smartphone und Autoradio oder für den Versand ist MP3 die kompatibelste Wahl.',
      ],
      [
        'Kann ich einen Teil aus der Mitte einer Audiodatei herausschneiden?',
        'Ja. Markiere den Bereich und wähle „Auswahl entfernen“. Der Audio-Schneider löscht den Abschnitt und verbindet den Rest. Das ist praktisch für Versprecher, Werbung oder lange Pausen. Mit „Auswahl behalten“ bleibt dagegen nur der markierte Ausschnitt übrig.',
      ],
      [
        'Ist der Audio-Schneider kostenlos und ohne Zeitlimit?',
        'Ja. Du nutzt alle Schnitt- und Exportfunktionen kostenlos und ohne Anmeldung. Im Browser-Modus hängt die maximale Dateilänge nur vom Arbeitsspeicher deines Geräts ab. Im Server-Modus darf der Ausschnitt als WAV höchstens 300 MB groß sein.',
      ],
      [
        'Funktioniert der Audio-Schneider auch auf dem Smartphone?',
        'Ja. Der Audio-Schneider läuft in aktuellen Browsern auf Smartphone, Tablet und Computer. Auf Touch-Geräten setzt du den Abspielpunkt per Tippen und zoomst mit zwei Fingern in die Wellenform.',
      ],
      [
        'Kann ich eine MP3-Datei kürzen, trimmen oder zuschneiden?',
        'Ja. Ob du eine Audiodatei kürzen, trimmen, zuschneiden oder ausschneiden möchtest: Markiere den Bereich in der Wellenform und wähle „Auswahl behalten“, um nur diesen Ausschnitt zu behalten, oder „Auswahl entfernen“, um ihn herauszuschneiden. Das funktioniert für MP3, WAV, FLAC, OGG, AAC und M4A, und die Länge der fertigen Datei legst du auf die Millisekunde genau fest.',
      ],
    ],
    toolsTitle: 'Passende KodiniTools für deinen Workflow',
    toolsLead:
      'An Audio-Normalizer, Equalizer und Audio-Konverter übergibst du deinen Schnitt direkt aus dem Editor.',
    tools: [
      [
        'Audio-Normalizer',
        'Gleiche die Lautstärke deiner geschnittenen Audiodateien nach LUFS an, bevor du sie veröffentlichst.',
      ],
      [
        '19-Band Equalizer',
        'Stimme Frequenzen und Dynamik deines Schnitts über 19 Bänder und einen Kompressor ab.',
      ],
      [
        'Audio-Konverter',
        'Wandle deinen Schnitt in ein anderes Audioformat um, zum Beispiel in MP3, WAV, FLAC, OGG, AAC, M4A oder OPUS.',
      ],
      [
        'Wiedergabelisten-Konverter',
        'Füge mehrere geschnittene Einzeltracks zu einer einzigen durchgehenden Audiodatei zusammen.',
      ],
    ],
    toolOpen: 'Tool öffnen',
    finalTitle: 'Bereit für den ersten Schnitt?',
    finalText:
      'Öffne den Audio-Schneider und bearbeite deine Audiodatei direkt im Browser, kostenlos und ohne Anmeldung.',
  },
  sections: {
    file: 'Datei',
    input: 'Eingang',
    screen: 'Wellenform',
    local: 'lokal im Browser',
    settings: 'Einstellungen',
  },
  lang: {
    label: 'Sprache',
    de: 'DE',
    en: 'EN',
  },
  meta: {
    channels: 'Kanäle',
    changeFile: 'andere Datei',
  },
  dropzone: {
    dragHint: 'Audiodatei hierher ziehen oder',
    browse: 'auswählen',
    paste: 'oder aus der Zwischenablage einfügen (Strg+V)',
    formats: 'WAV, MP3, OGG, FLAC, M4A – die Verarbeitung bleibt lokal im Browser.',
    replaceHint: 'Datei hier ablegen zum Ersetzen',
  },
  history: {
    undo: 'Rückgängig',
    redo: 'Wiederherstellen',
  },
  shortcuts: {
    title: 'Tastenkürzel',
    open: 'Tastenkürzel anzeigen',
    close: 'Schließen',
    hint: 'Taste ? öffnet diese Übersicht',
    keyboard: 'Tastatur',
    playPause: 'Abspielen / Pause',
    preview: 'Auswahl vorhören',
    stop: 'Stopp',
    toStart: 'Cursor an den Anfang',
    toEnd: 'Cursor an das Ende',
    nudge: 'Cursor verschieben (Shift = 1 s, Alt = 10 ms)',
    setStart: 'Auswahlanfang = Cursor',
    setEnd: 'Auswahlende = Cursor',
    resetSelection: 'Auswahl zurücksetzen',
    zoomIn: 'Reinzoomen',
    zoomOut: 'Rauszoomen',
    zoomReset: 'Zoom zurücksetzen (1:1)',
    followMarker: '„Marker folgen" umschalten',
    undo: 'Rückgängig',
    redo: 'Wiederherstellen',
    process: 'Schnitt anwenden',
    paste: 'Datei aus Zwischenablage einfügen',
    help: 'Diese Übersicht',
    touch: 'Touch-Gesten',
    touchTap: 'Tippen = Abspielpunkt setzen',
    touchDrag: 'Ziehen = Auswahl · Ränder ziehen = justieren',
    touchPinch: 'Zwei Finger = Zoom & Verschieben',
  },
  waveform: {
    hint: 'Ziehen zum Markieren · Ränder ziehen zum Feinjustieren · Klick/Tippen = Abspielpunkt · Mausrad / 2 Finger = Zoom · Shift+Mausrad oder Scrollleiste = Verschieben',
    zoomIn: 'Reinzoomen',
    zoomOut: 'Rauszoomen',
    zoomReset: 'Zoom zurücksetzen',
    scroll: 'Horizontal scrollen',
    followMarker: 'Marker folgen',
    total: 'Gesamtdauer',
    selection: 'Auswahl',
    cursor: 'Cursor',
    remaining: 'Restdauer',
  },
  player: {
    play: 'Abspielen',
    pause: 'Pause',
    resume: 'Fortsetzen',
    stop: 'Stopp',
    toStart: 'Zum Anfang',
    toEnd: 'Zum Ende',
    preview: 'Vorschau',
    cursorAt: 'Cursor bei',
    setStart: 'Als Anfang',
    setEnd: 'Als Ende',
  },
  volume: {
    label: 'Lautstärke',
    reset: 'Lautstärke auf 100 % zurücksetzen',
    pending: 'Die Lautstärke wird beim Schneiden übernommen.',
    clipping: 'Übersteuerung: Spitzen über 0 dB werden beim Schneiden begrenzt.',
  },
  time: {
    start: 'Start',
    end: 'Ende',
    placeholder: 'mm:ss.mmm',
    selection: 'Auswahl:',
    valid: '✓ gültig',
    reset: 'Auswahl zurücksetzen',
  },
  export: {
    title: 'Export',
    cutTitle: 'Schnitt',
    processingLabel: 'Verarbeitung',
    cutModeLabel: 'Aktion',
    cutModes: {
      keep: { label: 'Auswahl behalten', hint: 'nur den Bereich behalten' },
      remove: { label: 'Auswahl entfernen', hint: 'Bereich löschen, Rest verbinden' },
    },
    format: 'Format',
    bitrate: 'Bitrate: {value} kbps',
    bitDepth: 'Bittiefe',
    fadeIn: 'Fade-In (ms)',
    fadeOut: 'Fade-Out (ms)',
    fadeInCurve: 'Fade-In Kurve',
    fadeOutCurve: 'Fade-Out Kurve',
    fadeCurves: {
      linear: 'Linear',
      exponential: 'Exponentiell',
      logarithmic: 'Logarithmisch',
      sCurve: 'S-Kurve',
      equalPower: 'Sinus (gleiche Leistung)',
    },
    cut: 'Schneiden',
    cutHint: 'Wendet den Schnitt auf den bearbeiteten Puffer an – beliebig oft wiederholbar.',
    submit: 'Exportieren',
    noEdits: 'Erst schneiden, dann exportieren.',
    pendingSettings:
      'Fades oder Lautstärke sind noch nicht angewendet. Klicken Sie zuerst auf „Schneiden“, sonst fehlen sie im Export.',
    cancel: 'Abbrechen',
    download: '{name} herunterladen',
    delete: 'Löschen',
    sendTo: {
      converter: 'An Audiokonverter senden',
      normalizer: 'An Normalisierer senden',
      equalizer: 'An Equalizer 19 senden',
      playlist: 'An Playlist-Generator senden',
    },
    sendingTo: 'Wird übergeben …',
    sendToHintResult: 'Übergibt die exportierte Datei an das gewählte Tool (neuer Tab).',
    sendToHintWav: 'Ohne Export wird der Ausschnitt verlustfrei als WAV übergeben (neuer Tab).',
    modes: {
      browser: { label: 'Browser', hint: 'lokal · privat' },
      server: { label: 'Server', hint: 'nur OGG · AAC/Opus-Ersatz' },
    },
  },
  overlay: {
    title: 'Wird exportiert …',
    hint: 'Bitte warten, während der finale Puffer kodiert wird.',
  },
  confirm: {
    discardEdits:
      'Ihre Schnitte sind noch nicht gespeichert und gehen verloren. Trotzdem eine andere Datei laden?',
  },
  validation: {
    noAudio: 'Keine Audiodaten geladen.',
    nonFinite: 'Start/Ende müssen gültige Zahlen sein.',
    negativeStart: 'Start darf nicht negativ sein.',
    endBeyond: 'Ende liegt hinter dem Dateiende.',
    endBeforeStart: 'Ende muss nach dem Start liegen.',
  },
  errors: {
    decodeFailed: 'Datei konnte nicht dekodiert werden (nicht unterstütztes Format?).',
    emptyRegion: 'Ausgewählter Bereich ist leer.',
    formatNotInBrowser: 'Dieses Format ist nur im Server-Modus verfügbar.',
    aborted: 'Abgebrochen.',
    noSourceFile: 'Keine Quelldatei für den Server-Modus vorhanden.',
    noDecodedData: 'Keine dekodierten Daten vorhanden.',
    loadUnknown: 'Unbekannter Fehler beim Laden.',
    processFailed: 'Verarbeitung fehlgeschlagen.',
    popupBlocked: 'Neuer Tab wurde blockiert – bitte Pop-ups für diese Seite erlauben.',
    shareFailed: 'Übergabe an das Tool fehlgeschlagen.',
    handoffFailed:
      'Die Datei von der Startseite konnte nicht übernommen werden. Bitte wählen Sie sie hier erneut aus.',
    networkError:
      'Netzwerkfehler beim Hochladen. Bitte prüfen Sie Ihre Verbindung und versuchen Sie es erneut.',
    uploadTimeout:
      'Zeitüberschreitung: Hochladen und Umwandeln haben zu lange gedauert. Kürzen Sie den Ausschnitt oder exportieren Sie im Browser-Modus.',
    serverBusy: 'Der Server ist gerade ausgelastet. Bitte versuchen Sie es in Kürze erneut.',
    serverFileTooLarge:
      'Der Ausschnitt ist für den Server zu groß (höchstens 300 MB als WAV). Kürzen Sie ihn oder exportieren Sie im Browser-Modus.',
    serverTimeout:
      'Die Umwandlung auf dem Server hat zu lange gedauert. Kürzen Sie den Ausschnitt oder exportieren Sie im Browser-Modus.',
    serverUnreadable: 'Der Server konnte die Datei nicht lesen. Bitte versuchen Sie es erneut.',
    serverFailed:
      'Die Umwandlung auf dem Server ist fehlgeschlagen. Bitte versuchen Sie es erneut oder exportieren Sie im Browser-Modus.',
    wavTooLarge:
      'Der Ausschnitt ist als WAV {size} MB groß, der Server nimmt höchstens {max} MB an. Kürzen Sie ihn oder exportieren Sie im Browser-Modus.',
  },
}
