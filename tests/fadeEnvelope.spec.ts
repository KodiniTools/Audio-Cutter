import { describe, expect, it } from 'vitest'
import { fadeSegments, gainAt } from '../src/utils/fadeEnvelope'
import { FADE_CURVES, fadeCurveGain } from '../src/utils/fadeCurves'
import { applyFade } from '../src/utils/sliceBuffer'

describe('fadeSegments', () => {
  it('liefert nichts ohne Fades', () => {
    expect(fadeSegments(10_000, { startMs: 1000, endMs: 5000 }, 'keep', 0, 0)).toEqual([])
  })

  it('behalten: Fade-In ab Auswahlanfang, Fade-Out bis Auswahlende', () => {
    const segs = fadeSegments(10_000, { startMs: 1000, endMs: 5000 }, 'keep', 500, 1000)
    expect(segs).toEqual([
      { startMs: 1000, endMs: 1500, fromP: 0, toP: 1, kind: 'in', curve: 'linear' },
      { startMs: 4000, endMs: 5000, fromP: 0, toP: 1, kind: 'out', curve: 'linear' },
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
      { startMs: 0, endMs: 1000, fromP: 0, toP: 1, kind: 'in', curve: 'linear' },
      { startMs: 9000, endMs: 10_000, fromP: 0, toP: 1, kind: 'out', curve: 'linear' },
    ])
  })

  it('entfernen: Fade über die Schnittstelle wird geteilt', () => {
    // Ergebnis 8000 ms; Fade-In 2000 ms überquert die Schnittstelle bei 1000 ms.
    const segs = fadeSegments(10_000, { startMs: 1000, endMs: 3000 }, 'remove', 2000, 0)
    expect(segs).toEqual([
      { startMs: 0, endMs: 1000, fromP: 0, toP: 0.5, kind: 'in', curve: 'linear' },
      { startMs: 3000, endMs: 4000, fromP: 0.5, toP: 1, kind: 'in', curve: 'linear' },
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

describe('Fade-Kurven', () => {
  it('beginnen bei 0, enden bei 1 und steigen monoton', () => {
    for (const c of FADE_CURVES) {
      expect(fadeCurveGain(c, 0)).toBeCloseTo(0, 9)
      expect(fadeCurveGain(c, 1)).toBeCloseTo(1, 9)
      let prev = -1
      for (let i = 0; i <= 100; i++) {
        const g = fadeCurveGain(c, i / 100)
        expect(g).toBeGreaterThanOrEqual(prev)
        prev = g
      }
    }
  })

  it('haben die erwartete Form in der Mitte', () => {
    expect(fadeCurveGain('linear', 0.5)).toBeCloseTo(0.5)
    expect(fadeCurveGain('exponential', 0.5)).toBeLessThan(0.1) // langsam, dann schnell
    expect(fadeCurveGain('logarithmic', 0.5)).toBeGreaterThan(0.9) // schnell, dann langsam
    expect(fadeCurveGain('sCurve', 0.5)).toBeCloseTo(0.5)
    expect(fadeCurveGain('sCurve', 0.1)).toBeLessThan(0.1)
    expect(fadeCurveGain('equalPower', 0.5)).toBeCloseTo(Math.SQRT1_2)
  })

  it('begrenzt ungültige Eingaben', () => {
    expect(fadeCurveGain('linear', -1)).toBe(0)
    expect(fadeCurveGain('linear', 2)).toBe(1)
    expect(fadeCurveGain('sCurve', NaN)).toBe(0)
  })

  it('Vorschau-Hüllkurve entspricht applyFade für jede Kurve (Export = Vorschau)', () => {
    const sr = 1000 // 1 Sample = 1 ms
    for (const c of FADE_CURVES) {
      const ch = new Float32Array(4000).fill(1)
      applyFade([ch], sr, 1000, 1500, c, c)
      const segs = fadeSegments(10_000, { startMs: 1000, endMs: 5000 }, 'keep', 1000, 1500, c, c)
      // Fade-In: Sample i <-> Position 1000 + i.
      for (const i of [0, 100, 250, 500, 750, 999, 2000]) {
        expect(gainAt(segs, 1000 + i)).toBeCloseTo(ch[i], 2)
      }
      // Fade-Out: Sample length-1-i hat Verstärkung curve(i/fadeOut).
      for (const i of [0, 300, 750, 1200, 1499]) {
        const idx = 3999 - i
        expect(gainAt(segs, 1000 + idx + 1)).toBeCloseTo(ch[idx], 2)
      }
    }
  })

  it('Fade-Out ist das Spiegelbild des Fade-Ins', () => {
    const segs = fadeSegments(
      10_000,
      { startMs: 0, endMs: 10_000 },
      'keep',
      2000,
      2000,
      'exponential',
      'exponential',
    )
    expect(gainAt(segs, 500)).toBeCloseTo(gainAt(segs, 9500), 9)
  })
})
