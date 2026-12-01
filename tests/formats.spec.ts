import { describe, expect, it } from 'vitest'
import { bitratesFor, formatsForMode, isBrowserFormat, nearestBitrate } from '../src/utils/formats'

describe('formats', () => {
  it('Browser ohne WebCodecs: WAV, MP3, FLAC', () => {
    expect(formatsForMode('browser')).toEqual(['wav', 'mp3', 'flac'])
  })

  it('Browser mit erkannten WebCodecs-Formaten ergänzt AAC/Opus, nie OGG', () => {
    expect(formatsForMode('browser', ['aac', 'webm'])).toEqual([
      'wav',
      'mp3',
      'aac',
      'webm',
      'flac',
    ])
    expect(formatsForMode('browser', ['webm'])).toEqual(['wav', 'mp3', 'webm', 'flac'])
    expect(isBrowserFormat('ogg', ['ogg'])).toBe(false)
  })

  it('Server bietet alle Formate', () => {
    expect(formatsForMode('server')).toEqual(['wav', 'mp3', 'ogg', 'aac', 'webm', 'flac'])
  })
})

describe('Bitraten', () => {
  it('MP3 bietet nur gültige MPEG-1-Stufen an (kein 288 kbps)', () => {
    expect(bitratesFor('mp3')).toEqual([96, 112, 128, 160, 192, 224, 256, 320])
    expect(bitratesFor('mp3')).not.toContain(288)
    expect(bitratesFor('ogg')).toContain(288)
  })

  it('nearestBitrate rundet auf die nächste gültige Stufe', () => {
    expect(nearestBitrate('mp3', 288)).toBe(256)
    expect(nearestBitrate('mp3', 192)).toBe(192)
    expect(nearestBitrate('mp3', 500)).toBe(320)
    expect(nearestBitrate('mp3', 0)).toBe(96)
    expect(nearestBitrate('aac', 288)).toBe(288)
    expect(nearestBitrate('aac', 112)).toBe(96)
    expect(nearestBitrate('mp3', Number.NaN)).toBe(192)
  })
})
