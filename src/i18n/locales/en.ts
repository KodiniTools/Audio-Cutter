// src/i18n/locales/en.ts
// English translations. Must mirror the key structure of de.ts (validated in tests).

import type { MessageSchema } from '../messages'

const en: MessageSchema = {
  app: {
    title: 'Audio Cutter',
    badge: '·ms',
    home: 'Home',
    subtitle:
      'Cut with millisecond precision, locally in the browser. For OGG (and AAC/Opus if your browser cannot create them) our server optionally converts the clip.',
    footer: 'Privacy First · Browser mode processes files without uploading.',
  },
  landing: {
    category: 'Audio editing',
    title: 'Audio Cutter',
    titleSub: 'Cut audio files in your browser with millisecond precision',
    description:
      'Cut audio files right in your browser, free and without registration. Select the region you want in the waveform, preview the cut and export your file as WAV, MP3, FLAC, OGG, AAC or WebM.',
    open: 'Open Audio Cutter',
    featuresLink: 'Explore features',
    facts: [
      [
        'Processing',
        'Local in your browser. Optional server mode (server in Germany) for OGG and as a fallback for AAC and Opus.',
      ],
      ['Export formats', 'WAV, MP3, FLAC, OGG, AAC (M4A), WebM (Opus)'],
      ['Access', 'Free · No sign-up · No installation'],
    ],
    imageAlt:
      'Recording studio with a mixing console: the centre screen shows a waveform with a region marked in gold between the start and end points',
    featureTitle: 'Features at a glance',
    features: [
      [
        'Millisecond-precise selection',
        'Drag the start and end points directly in the interactive waveform or enter the times to the millisecond. Zoom and fine steps of 1, 10 and 100 ms help with exact cuts.',
      ],
      [
        'Keep or remove',
        'Save only the selected region, for example for ringtones or snippets, or cut an unwanted section out of the middle. You can undo every step.',
      ],
      [
        'Fade in and fade out',
        'Fade the start and end of your cut in or out smoothly so there are no clicks. You set the duration and the curve shape yourself.',
      ],
      [
        'Instant preview',
        'Check your selection, including the fades you set, in the built-in player before you cut and export.',
      ],
      [
        'Flexible export formats',
        'Save your cut locally in your browser as WAV (16, 24 or 32 bit), MP3 (up to 320 kbps) or FLAC. AAC and Opus (WebM) are also created locally if your browser can encode them. OGG uses the optional server mode.',
      ],
      [
        'Privacy and transparency',
        'Loading, cutting, previewing and exporting in browser mode run entirely on your device. Only if you switch processing to “Server” is the selection sent over encrypted HTTPS to our server in Germany and deleted automatically after conversion.',
      ],
    ],
    videoTitle: 'Video tutorial: cutting audio in the browser',
    videoPosterAlt: 'Video tutorial thumbnail: cut audio for free, no sign-up',
    videoPlay: 'Play video',
    videoNote:
      'The video is in German. The YouTube player (youtube-nocookie.com) only loads when you tap or click “Play video”, which transfers data to YouTube.',
    videoYoutube: 'Watch on YouTube',
    stepsTitle: 'Your finished cut in three steps',
    steps: [
      [
        'Load an audio file',
        'Open the Audio Cutter and load your file, for example MP3, WAV, FLAC, OGG, AAC or M4A. Use drag and drop, the file picker or the clipboard.',
      ],
      [
        'Set the region and preview',
        'Set the start and end in the waveform, choose “Keep selection” or “Remove selection”, add a fade in and fade out if needed, and listen to the result.',
      ],
      [
        'Export your cut',
        'Click “Cut”, choose your target format and download the finished audio file straight to your device.',
      ],
    ],
    faqTitle: 'Frequently asked questions',
    faq: [
      [
        'Which audio formats can I load and export?',
        'You can load all common formats your browser can play, including MP3, WAV, FLAC, OGG, AAC and M4A. For export, WAV, MP3 and FLAC are always available locally in your browser. The Audio Cutter also creates AAC (M4A) and Opus (WebM) locally if your browser supports it. OGG, as well as AAC and Opus in browsers without that support, are exported through the optional server mode.',
      ],
      [
        'Are my audio files uploaded to a server?',
        'Not in browser mode: when you load, cut, preview and export, your files never leave your device. Only if you deliberately switch processing to “Server”, for example for OGG, is the finished selection sent over encrypted HTTPS to our server in Germany, converted there and then deleted automatically.',
      ],
      [
        'Which export format should I choose: WAV, MP3 or FLAC?',
        'If you want to keep editing the file later, for example in the Audio Normalizer or the equalizer, choose WAV or FLAC. Both store the cut losslessly, WAV optionally with 24 bit or 32 bit float, FLAC with 16 bit. For playback on phones and car stereos or for sharing, MP3 is the most compatible choice.',
      ],
      [
        'Can I cut a section out of the middle of an audio file?',
        'Yes. Select the region and choose “Remove selection”. The Audio Cutter deletes the section and joins the rest. That is handy for slips of the tongue, ads or long pauses. With “Keep selection”, only the selected region remains.',
      ],
      [
        'Is the Audio Cutter free and without a time limit?',
        'Yes. You can use all cutting and export features for free and without signing up. In browser mode, the maximum file length depends only on the memory of your device. In server mode, the selection may be at most 300 MB as a WAV file.',
      ],
      [
        'Does the Audio Cutter work on a smartphone?',
        'Yes. The Audio Cutter runs in current browsers on phones, tablets and computers. On touch devices, you tap to set the play position and zoom into the waveform with two fingers.',
      ],
      [
        'Can I trim, crop or shorten an MP3 file?',
        'Yes. Whether you call it trimming, cropping, shortening, clipping or cutting: select the region in the waveform and choose “Keep selection” to keep only that part, or “Remove selection” to cut it out. This works for MP3, WAV, FLAC, OGG, AAC and M4A files, and you set the length of the finished file to the millisecond.',
      ],
    ],
    toolsTitle: 'Matching KodiniTools for your workflow',
    toolsLead:
      'You can send your cut straight from the editor to the Audio Normalizer, the equalizer and the Audio Converter.',
    tools: [
      [
        'Audio Normalizer',
        'Match the loudness of your cut audio files to a LUFS target before you publish them.',
      ],
      [
        '19-Band Equalizer',
        'Shape the frequencies and dynamics of your cut with 19 bands and a compressor.',
      ],
      [
        'Audio Converter',
        'Convert your cut to another audio format, for example MP3, WAV, FLAC, OGG, AAC, M4A or OPUS.',
      ],
      ['Playlist Converter', 'Join several cut tracks into one continuous audio file.'],
    ],
    toolOpen: 'Open tool',
    finalTitle: 'Ready for your first cut?',
    finalText:
      'Open the Audio Cutter and edit your audio file right in your browser, free and without signing up.',
  },
  sections: {
    file: 'File',
    input: 'Input',
    screen: 'Waveform',
    local: 'local in your browser',
    settings: 'Settings',
  },
  lang: {
    label: 'Language',
    de: 'DE',
    en: 'EN',
  },
  meta: {
    channels: 'channels',
    changeFile: 'change file',
  },
  dropzone: {
    dragHint: 'Drag an audio file here or',
    browse: 'browse',
    paste: 'or paste from clipboard (Ctrl+V)',
    formats: 'WAV, MP3, OGG, FLAC, M4A – processing stays local in your browser.',
    replaceHint: 'Drop a file here to replace',
  },
  history: {
    undo: 'Undo',
    redo: 'Redo',
  },
  shortcuts: {
    title: 'Keyboard shortcuts',
    open: 'Show keyboard shortcuts',
    close: 'Close',
    hint: 'Press ? to open this overview',
    keyboard: 'Keyboard',
    playPause: 'Play / Pause',
    preview: 'Preview selection',
    stop: 'Stop',
    toStart: 'Cursor to start',
    toEnd: 'Cursor to end',
    nudge: 'Move cursor (Shift = 1 s, Alt = 10 ms)',
    setStart: 'Selection start = cursor',
    setEnd: 'Selection end = cursor',
    resetSelection: 'Reset selection',
    zoomIn: 'Zoom in',
    zoomOut: 'Zoom out',
    zoomReset: 'Reset zoom (1:1)',
    followMarker: 'Toggle “follow marker”',
    undo: 'Undo',
    redo: 'Redo',
    process: 'Apply cut',
    paste: 'Paste file from clipboard',
    help: 'This overview',
    touch: 'Touch gestures',
    touchTap: 'Tap = set play point',
    touchDrag: 'Drag = select · drag edges = adjust',
    touchPinch: 'Two fingers = zoom & pan',
  },
  waveform: {
    hint: 'Drag to select · drag the edges to fine-tune · Click/Tap = play point · Wheel / two fingers = zoom · Shift+Wheel or scrollbar = pan',
    zoomIn: 'Zoom in',
    zoomOut: 'Zoom out',
    zoomReset: 'Reset zoom',
    scroll: 'Scroll horizontally',
    followMarker: 'Follow marker',
    total: 'Total duration',
    selection: 'Selection',
    cursor: 'Cursor',
    remaining: 'Remaining',
  },
  player: {
    play: 'Play',
    pause: 'Pause',
    resume: 'Resume',
    stop: 'Stop',
    toStart: 'To start',
    toEnd: 'To end',
    preview: 'Preview',
    cursorAt: 'Cursor at',
    setStart: 'As start',
    setEnd: 'As end',
  },
  volume: {
    label: 'Volume',
    reset: 'Reset volume to 100 %',
    pending: 'The volume is applied when you cut.',
    clipping: 'Clipping: peaks above 0 dB will be limited when you cut.',
  },
  time: {
    start: 'Start',
    end: 'End',
    placeholder: 'mm:ss.mmm',
    selection: 'Selection:',
    valid: '✓ valid',
    reset: 'Reset selection',
  },
  export: {
    title: 'Export',
    cutTitle: 'Cut',
    processingLabel: 'Processing',
    cutModeLabel: 'Action',
    cutModes: {
      keep: { label: 'Keep selection', hint: 'keep only the range' },
      remove: { label: 'Remove selection', hint: 'delete range, join the rest' },
    },
    format: 'Format',
    bitrate: 'Bitrate: {value} kbps',
    bitDepth: 'Bit depth',
    fadeIn: 'Fade-in (ms)',
    fadeOut: 'Fade-out (ms)',
    fadeInCurve: 'Fade-in curve',
    fadeOutCurve: 'Fade-out curve',
    fadeCurves: {
      linear: 'Linear',
      exponential: 'Exponential',
      logarithmic: 'Logarithmic',
      sCurve: 'S-curve',
      equalPower: 'Sine (equal power)',
    },
    cut: 'Cut',
    cutHint: 'Applies the cut to the edited buffer – repeat as often as you like.',
    submit: 'Export',
    noEdits: 'Cut first, then export.',
    pendingSettings:
      'Fades or volume have not been applied yet. Click “Cut” first, otherwise they are missing from the export.',
    cancel: 'Cancel',
    download: 'Download {name}',
    delete: 'Delete',
    sendTo: {
      converter: 'Send to Audio Converter',
      normalizer: 'Send to Normalizer',
      equalizer: 'Send to Equalizer 19',
      playlist: 'Send to Playlist Generator',
    },
    sendingTo: 'Handing over …',
    sendToHintResult: 'Hands the exported file to the selected tool (new tab).',
    sendToHintWav: 'Without an export, the clip is handed over losslessly as WAV (new tab).',
    modes: {
      browser: { label: 'Browser', hint: 'local · private' },
      server: { label: 'Server', hint: 'OGG only · AAC/Opus fallback' },
    },
  },
  overlay: {
    title: 'Exporting …',
    hint: 'Please wait while the final buffer is encoded.',
  },
  confirm: {
    discardEdits: 'Your cuts have not been saved and will be lost. Load another file anyway?',
  },
  validation: {
    noAudio: 'No audio loaded.',
    nonFinite: 'Start/end must be valid numbers.',
    negativeStart: 'Start must not be negative.',
    endBeyond: 'End is past the end of the file.',
    endBeforeStart: 'End must be after the start.',
  },
  errors: {
    decodeFailed: 'File could not be decoded (unsupported format?).',
    emptyRegion: 'The selected range is empty.',
    formatNotInBrowser: 'This format is only available in server mode.',
    aborted: 'Cancelled.',
    noSourceFile: 'No source file available for server mode.',
    noDecodedData: 'No decoded data available.',
    loadUnknown: 'Unknown error while loading.',
    processFailed: 'Processing failed.',
    popupBlocked: 'The new tab was blocked – please allow pop-ups for this site.',
    shareFailed: 'Handing over to the tool failed.',
    handoffFailed:
      'The file from the homepage could not be taken over. Please select it here again.',
    networkError: 'Network error while uploading. Please check your connection and try again.',
    uploadTimeout:
      'Timed out: uploading and converting took too long. Shorten the clip or export in browser mode.',
    serverBusy: 'The server is busy right now. Please try again shortly.',
    serverFileTooLarge:
      'The clip is too large for the server (at most 300 MB as WAV). Shorten it or export in browser mode.',
    serverTimeout:
      'Converting on the server took too long. Shorten the clip or export in browser mode.',
    serverUnreadable: 'The server could not read the file. Please try again.',
    serverFailed: 'Converting on the server failed. Please try again or export in browser mode.',
    wavTooLarge:
      'As WAV the clip is {size} MB; the server accepts at most {max} MB. Shorten it or export in browser mode.',
  },
}

export default en
