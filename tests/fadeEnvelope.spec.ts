import { describe, expect, it } from 'vitest'
import { fadeSegments, gainAt } from '../src/utils/fadeEnvelope'
import { applyFade } from '../src/utils/sliceBuffer'

describe('fadeSegments', () => {
  it('liefert nichts ohne Fades', () => {
    expect(fadeSegments(10_000, { startMs: 1000, endMs: 5000 }, 'keep', 0, 0)).toEqual([])
  })

  it('behalten: Fade-In ab Auswahlanfang, Fade-Out bis Auswahlende', () => {
    const segs = fadeSegments(10_000, { startMs: 1000, endMs: 5000 }, 'keep', 500, 1000)
    expect(segs).toEqual([
      { startMs: 1000, endMs: 1500, fromGain: 0, toGain: 1 },
      { startMs: 4000, endMs: 5000, fromGain: 1, toGain: 0 },
    ])
  })

  it('begrenzt Fades auf die halbe Ergebnislänge (wie applyFade)', () => {
    const segs = fadeSegments(10_000, { startMs: 0, endMs: 1000 }, 'keep', 2000, 2000)
    expect(segs[0]).toMatchObject({ startMs: 0, endMs: 500 })
    expect(segs[1]).toMatchObject({ startMs: 500, endMs: 1000 })
  })

  it('entfernen: Fades an Datei-Anfang/-Ende', () => {
    const segs = fadeSegments(10_000, { startMs: 4000, endMs: 6000 }, 'remove', 1000, 1000)
    expect(segs).toEqual([
      { startMs: 0, endMs: 1000, fromGain: 0, toGain: 1 },
      { startMs: 9000, endMs: 10_000, fromGain: 1, toGain: 0 },
    ])
  })

  it('entfernen: Fade über die Schnittstelle wird geteilt', () => {
    // Ergebnis 8000 ms; Fade-In 2000 ms überquert die Schnittstelle bei 1000 ms.
    const segs = fadeSegments(10_000, { startMs: 1000, endMs: 3000 }, 'remove', 2000, 0)
    expect(segs).toEqual([
      { startMs: 0, endMs: 1000, fromGain: 0, toGain: 0.5 },
      { startMs: 3000, endMs: 4000, fromGain: 0.5, toGain: 1 },
    ])
  })

  it('ungültige Werte ergeben keine Segmente', () => {
    expect(fadeSegments(10_000, { startMs: 3000, endMs: 3000 }, 'keep', 500, 500)).toEqual([])
    expect(fadeSegments(10_000, { startMs: 0, endMs: 10_000 }, 'remove', 500, 500)).toEqual([])
    expect(fadeSegments(10_000, { startMs: 0, endMs: 5000 }, 'keep', NaN, -5)).toEqual([])
  })
})

describe('gainAt', () => {
  const segs = fadeSegments(10_000, { startMs: 1000, endMs: 5000 }, 'keep', 1000, 1000)
  it('interpoliert linear innerhalb der Segmente, sonst 1', () => {
    expect(gainAt(segs, 500)).toBe(1)
    expect(gainAt(segs, 1000)).toBe(0)
    expect(gainAt(segs, 1500)).toBeCloseTo(0.5)
    expect(gainAt(segs, 3000)).toBe(1)
    expect(gainAt(segs, 4500)).toBeCloseTo(0.5)
    expect(gainAt(segs, 5000)).toBe(0)
    expect(gainAt(segs, 6000)).toBe(1)
  })

  it('stimmt mit applyFade auf dem Schnittergebnis überein', () => {
    const sr = 1000 // 1 Sample = 1 ms
    const ch = new Float32Array(4000).fill(1)
    applyFade([ch], sr, 1000, 1000)
    const out = fadeSegments(10_000, { startMs: 1000, endMs: 5000 }, 'keep', 1000, 1000)
    for (const i of [0, 250, 500, 999, 2000, 3500]) {
      expect(gainAt(out, 1000 + i)).toBeCloseTo(ch[i], 2)
    }
  })
})
