import { describe, expect, it } from 'vitest'
import {
  applyFade,
  applyGain,
  cutChannels,
  gainToDb,
  peakOf,
  volumeToGain,
  floatToInt16,
  removeRegion,
  sliceChannels,
} from '../src/utils/sliceBuffer'
import { encodeWav } from '../src/utils/wavEncoder'
import { computePeaks } from '../src/utils/waveform'

function ramp(n: number): Float32Array {
  const a = new Float32Array(n)
  for (let i = 0; i < n; i++) a[i] = i / n
  return a
}

describe('sliceChannels', () => {
  it('schneidet auf richtige Länge', () => {
    const ch = [ramp(100)]
    const out = sliceChannels(ch, 10, 40)
    expect(out[0].length).toBe(30)
    expect(out[0][0]).toBeCloseTo(0.1)
  })
  it('klemmt Grenzen defensiv', () => {
    const ch = [ramp(100)]
    expect(sliceChannels(ch, -50, 500)[0].length).toBe(100)
    expect(sliceChannels(ch, 80, 20)[0].length).toBe(0) // end < start -> leer
  })
  it('lässt Original unverändert', () => {
    const ch = [ramp(10)]
    const copy = Float32Array.from(ch[0])
    sliceChannels(ch, 2, 5)
    expect(Array.from(ch[0])).toEqual(Array.from(copy))
  })
  it('behandelt leere Eingabe', () => {
    expect(sliceChannels([], 0, 10)).toEqual([])
  })
})

describe('removeRegion', () => {
  it('entfernt Bereich und verbindet Kopf + Rest', () => {
    const ch = [ramp(100)]
    const out = removeRegion(ch, 10, 40) // entfernt [10,40) -> 70 Samples
    expect(out[0].length).toBe(70)
    expect(out[0][0]).toBeCloseTo(0.0) // Kopf beginnt bei 0
    expect(out[0][9]).toBeCloseTo(0.09) // letztes Kopf-Sample (Index 9)
    expect(out[0][10]).toBeCloseTo(0.4) // erstes Rest-Sample (war Index 40)
  })
  it('nur Kopf, wenn bis Ende entfernt', () => {
    const ch = [ramp(100)]
    expect(removeRegion(ch, 60, 100)[0].length).toBe(60)
  })
  it('nur Rest, wenn ab Anfang entfernt', () => {
    const ch = [ramp(100)]
    const out = removeRegion(ch, 0, 40)
    expect(out[0].length).toBe(60)
    expect(out[0][0]).toBeCloseTo(0.4)
  })
  it('leer, wenn alles entfernt wird', () => {
    expect(removeRegion([ramp(100)], 0, 100)[0].length).toBe(0)
  })
  it('lässt Original unverändert', () => {
    const ch = [ramp(10)]
    const copy = Float32Array.from(ch[0])
    removeRegion(ch, 2, 5)
    expect(Array.from(ch[0])).toEqual(Array.from(copy))
  })
})

describe('applyFade', () => {
  it('setzt erstes/letztes Sample auf 0', () => {
    const ch = [new Float32Array(1000).fill(1)]
    applyFade(ch, 1000, 100, 100) // 100ms @1000Hz = 100 Samples
    expect(ch[0][0]).toBeCloseTo(0)
    expect(ch[0][999]).toBeCloseTo(0)
    expect(ch[0][500]).toBeCloseTo(1)
  })
  it('überlappt Fades nicht (Clamping auf Hälfte)', () => {
    const ch = [new Float32Array(10).fill(1)]
    applyFade(ch, 1000, 100000, 100000) // absurd lang -> max = 5
    expect(ch[0].every((v) => v >= 0 && v <= 1)).toBe(true)
  })
  it('macht bei fade=0 nichts', () => {
    const ch = [new Float32Array(10).fill(0.5)]
    applyFade(ch, 1000, 0, 0)
    expect(ch[0].every((v) => v === 0.5)).toBe(true)
  })
})

describe('cutChannels', () => {
  it('behält den Bereich und lässt das Original unverändert', () => {
    const ch = [ramp(100)]
    const copy = Float32Array.from(ch[0])
    const out = cutChannels(ch, 1000, 10, 40, 'keep', 0, 0)
    expect(out[0].length).toBe(30)
    expect(out[0][0]).toBeCloseTo(0.1)
    // Eingabe unangetastet (Grundlage des kumulativen Schneidens).
    expect(Array.from(ch[0])).toEqual(Array.from(copy))
  })
  it('entfernt den Bereich (remove) und verbindet den Rest', () => {
    const out = cutChannels([ramp(100)], 1000, 10, 40, 'remove', 0, 0)
    expect(out[0].length).toBe(70)
  })
  it('legt Fades auf den geschnittenen Puffer', () => {
    const ch = [new Float32Array(100).fill(1)]
    const out = cutChannels(ch, 1000, 0, 100, 'keep', 20, 20) // 20 Samples @1000Hz
    expect(out[0][0]).toBeCloseTo(0)
    expect(out[0][99]).toBeCloseTo(0)
    expect(out[0][50]).toBeCloseTo(1)
  })
  it('remove: Fades an der Schnittstelle, Datei-Ränder unverändert', () => {
    const ch = [new Float32Array(100).fill(1)]
    // [40,60) entfernen -> Naht bei 40; je 10 Samples Fade @1000Hz.
    const out = cutChannels(ch, 1000, 40, 60, 'remove', 10, 10)[0]
    expect(out.length).toBe(80)
    expect(out[0]).toBe(1)
    expect(out[79]).toBe(1)
    expect(out[39]).toBeCloseTo(0) // letztes Sample vor der Naht
    expect(out[40]).toBeCloseTo(0) // erstes Sample nach der Naht
    expect(out[34]).toBeCloseTo(0.5)
    expect(out[45]).toBeCloseTo(0.5)
    expect(out[29]).toBe(1)
    expect(out[50]).toBe(1)
  })
  it('remove: Auswahl am Anfang -> nur Fade-In, kein Überlauf', () => {
    const out = cutChannels([new Float32Array(100).fill(1)], 1000, 0, 20, 'remove', 500, 500)[0]
    expect(out.length).toBe(80)
    expect(out[0]).toBeCloseTo(0)
    expect(out[79]).toBeGreaterThan(0.98) // Fade-In auf 80 Samples begrenzt
  })
})

describe('Lautstärke', () => {
  it('volumeToGain klemmt auf 0–200 % und fängt Ungültiges ab', () => {
    expect(volumeToGain(100)).toBe(1)
    expect(volumeToGain(50)).toBe(0.5)
    expect(volumeToGain(-10)).toBe(0)
    expect(volumeToGain(500)).toBe(2)
    expect(volumeToGain(Number.NaN)).toBe(1)
  })
  it('gainToDb rechnet in Dezibel um', () => {
    expect(gainToDb(1)).toBe(0)
    expect(gainToDb(2)).toBeCloseTo(6.02, 2)
    expect(gainToDb(0)).toBe(-Infinity)
  })
  it('peakOf liefert den höchsten Absolutwert aller Kanäle', () => {
    expect(peakOf([new Float32Array([0.1, -0.7]), new Float32Array([0.3])])).toBeCloseTo(0.7)
    expect(peakOf([])).toBe(0)
  })
  it('applyGain skaliert und begrenzt auf [-1, 1]', () => {
    const ch = [new Float32Array([0.25, -0.25, 0.8, -0.8])]
    applyGain(ch, 2)
    expect(Array.from(ch[0])).toEqual([0.5, -0.5, 1, -1])
  })
  it('applyGain mit 1 lässt den Puffer bitgenau', () => {
    const ch = [new Float32Array([1.5, -0.3])]
    applyGain(ch, 1)
    expect(ch[0][0]).toBe(1.5)
  })
  it('cutChannels wendet die Lautstärke vor den Fades an, Eingabe bleibt unverändert', () => {
    const ch = [new Float32Array(100).fill(0.4)]
    const out = cutChannels(ch, 1000, 0, 100, 'keep', 20, 0, 0.5)
    expect(out[0][50]).toBeCloseTo(0.2)
    expect(out[0][0]).toBeCloseTo(0) // Fade-In wirkt weiterhin
    expect(ch[0][50]).toBeCloseTo(0.4)
  })
  it('cutChannels ohne gain-Argument bleibt wie bisher (Faktor 1)', () => {
    const out = cutChannels([new Float32Array(10).fill(0.3)], 1000, 0, 10, 'keep', 0, 0)
    expect(out[0][5]).toBeCloseTo(0.3)
  })
})

describe('floatToInt16', () => {
  it('konvertiert mit Clipping', () => {
    const out = floatToInt16(new Float32Array([0, 1, -1, 2, -2]))
    expect(out[0]).toBe(0)
    expect(out[1]).toBe(32767)
    expect(out[2]).toBe(-32768)
    expect(out[3]).toBe(32767) // geklippt
    expect(out[4]).toBe(-32768)
  })
})

describe('encodeWav', () => {
  it('schreibt korrekten RIFF/WAVE-Header', () => {
    const buf = encodeWav([new Float32Array([0, 0.5, -0.5])], 44100)
    const view = new DataView(buf)
    const tag = (o: number) =>
      String.fromCharCode(
        view.getUint8(o),
        view.getUint8(o + 1),
        view.getUint8(o + 2),
        view.getUint8(o + 3),
      )
    expect(tag(0)).toBe('RIFF')
    expect(tag(8)).toBe('WAVE')
    expect(tag(12)).toBe('fmt ')
    expect(tag(36)).toBe('data')
    expect(view.getUint16(22, true)).toBe(1) // 1 Kanal
    expect(view.getUint32(24, true)).toBe(44100)
    expect(view.getUint16(34, true)).toBe(16) // 16 bit
  })
  it('berechnet data-Größe für Stereo', () => {
    const buf = encodeWav([new Float32Array(100), new Float32Array(100)], 48000)
    const view = new DataView(buf)
    // 100 frames * 2 ch * 2 byte = 400
    expect(view.getUint32(40, true)).toBe(400)
    expect(buf.byteLength).toBe(44 + 400)
  })
  it('kodiert Sample-Werte (roundtrip 16-bit)', () => {
    const buf = encodeWav([new Float32Array([0.5])], 8000)
    const view = new DataView(buf)
    const sample = view.getInt16(44, true)
    expect(sample).toBeCloseTo(0.5 * 0x7fff, -1)
  })
  it('24 bit PCM: Header, Größe und Werte (Little Endian, Vorzeichen)', () => {
    const buf = encodeWav(
      [new Float32Array([0.5, -1, 1]), new Float32Array([-0.25, 0, 0])],
      48000,
      'pcm24',
    )
    const view = new DataView(buf)
    expect(view.getUint16(20, true)).toBe(1) // PCM
    expect(view.getUint16(32, true)).toBe(6) // blockAlign = 2 ch * 3 Byte
    expect(view.getUint16(34, true)).toBe(24)
    expect(view.getUint32(40, true)).toBe(3 * 6)
    expect(buf.byteLength).toBe(44 + 18)
    const s24 = (o: number) =>
      view.getUint8(o) | (view.getUint8(o + 1) << 8) | (view.getInt8(o + 2) << 16)
    expect(s24(44)).toBe(Math.round(0.5 * 0x7fffff)) // L0
    expect(s24(47)).toBe(Math.round(-0.25 * 0x800000)) // R0
    expect(s24(50)).toBe(-0x800000) // L1 = -1
    expect(s24(56)).toBe(0x7fffff) // L2 = +1
  })
  it('32 bit Float: Format-Tag 3, fact-Chunk, Werte ungeklippt', () => {
    const buf = encodeWav([new Float32Array([0.5, 1.5, -0.125])], 44100, 'float32')
    const view = new DataView(buf)
    const tag = (o: number) =>
      String.fromCharCode(
        view.getUint8(o),
        view.getUint8(o + 1),
        view.getUint8(o + 2),
        view.getUint8(o + 3),
      )
    expect(view.getUint32(16, true)).toBe(18) // fmt mit cbSize
    expect(view.getUint16(20, true)).toBe(3) // IEEE Float
    expect(view.getUint16(34, true)).toBe(32)
    expect(view.getUint16(36, true)).toBe(0) // cbSize
    expect(tag(38)).toBe('fact')
    expect(view.getUint32(46, true)).toBe(3) // Frames
    expect(tag(50)).toBe('data')
    expect(view.getUint32(54, true)).toBe(12)
    expect(view.getUint32(4, true)).toBe(buf.byteLength - 8)
    expect([
      view.getFloat32(58, true),
      view.getFloat32(62, true),
      view.getFloat32(66, true),
    ]).toEqual([0.5, 1.5, -0.125])
  })
})

describe('computePeaks', () => {
  it('liefert width Buckets', () => {
    const peaks = computePeaks(ramp(1000), 50)
    expect(peaks.length).toBe(50)
    expect(peaks[0].min).toBeLessThanOrEqual(peaks[0].max)
  })
  it('behandelt leere Daten / width 0', () => {
    expect(computePeaks(new Float32Array(0), 10)).toEqual([])
    expect(computePeaks(ramp(100), 0)).toEqual([])
  })
  it('erfasst Min/Max korrekt', () => {
    const ch = new Float32Array([-1, 1, -0.5, 0.5])
    const peaks = computePeaks(ch, 1)
    expect(peaks[0].min).toBeCloseTo(-1)
    expect(peaks[0].max).toBeCloseTo(1)
  })
})
