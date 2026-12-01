import { describe, expect, it } from 'vitest'
import { usableSourceRate } from '../src/composables/useAudioEngine'

describe('usableSourceRate (Dekodieren mit der Abtastrate der Datei)', () => {
  it('übernimmt übliche Raten', () => {
    for (const r of [32_000, 44_100, 48_000, 88_200, 96_000, 192_000]) {
      expect(usableSourceRate(r)).toBe(r)
    }
  })

  it('verwirft niedrige Raten (HE-AAC meldet evtl. nur die Kernrate) und Ungültiges', () => {
    for (const r of [8000, 22_050, 24_000, 384_000, 0, -1, Number.NaN, undefined, null, '44100']) {
      expect(usableSourceRate(r)).toBeNull()
    }
  })
})
