import { describe, expect, it } from 'vitest'
import { keyBelongsToTarget } from '../src/utils/shortcutTarget'

describe('keyBelongsToTarget (Tastenkürzel vs. fokussiertes Element)', () => {
  it('ohne fokussiertes Bedienelement wirken alle Kürzel', () => {
    expect(keyBelongsToTarget({ tag: 'BODY' }, ' ')).toBe(false)
    expect(keyBelongsToTarget({ tag: '' }, 's')).toBe(false)
  })

  it('Textfelder, Auswahllisten und contenteditable behalten jede Taste', () => {
    for (const key of ['s', ' ', 'ArrowLeft', 'Enter', '']) {
      expect(keyBelongsToTarget({ tag: 'INPUT', type: 'text' }, key)).toBe(true)
      expect(keyBelongsToTarget({ tag: 'INPUT', type: 'number' }, key)).toBe(true)
      expect(keyBelongsToTarget({ tag: 'INPUT' }, key)).toBe(true)
      expect(keyBelongsToTarget({ tag: 'TEXTAREA' }, key)).toBe(true)
      expect(keyBelongsToTarget({ tag: 'SELECT' }, key)).toBe(true)
      expect(keyBelongsToTarget({ tag: 'DIV', contentEditable: true }, key)).toBe(true)
    }
  })

  it('Buttons und Links behalten nur Leertaste und Enter', () => {
    for (const tag of ['BUTTON', 'A']) {
      expect(keyBelongsToTarget({ tag }, ' ')).toBe(true)
      expect(keyBelongsToTarget({ tag }, 'Enter')).toBe(true)
      for (const key of ['s', 'e', 'r', 'k', 'ArrowLeft', 'ArrowRight', '+', '0', 'f', 'Home']) {
        expect(keyBelongsToTarget({ tag }, key)).toBe(false)
      }
    }
  })

  it('Regler behalten Pfeile, Pos1/Ende und Leertaste, Buchstaben nicht', () => {
    const range = { tag: 'INPUT', type: 'range' }
    for (const key of ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End', ' ']) {
      expect(keyBelongsToTarget(range, key)).toBe(true)
    }
    for (const key of ['s', 'e', 'r', 'k', '+', '-', 'f', 'Enter']) {
      expect(keyBelongsToTarget(range, key)).toBe(false)
    }
  })

  it('Strg/Cmd-Kürzel (leere Taste) greifen überall außer in Feldern und Listen', () => {
    expect(keyBelongsToTarget({ tag: 'BUTTON' }, '')).toBe(false)
    expect(keyBelongsToTarget({ tag: 'INPUT', type: 'range' }, '')).toBe(false)
    expect(keyBelongsToTarget({ tag: 'INPUT', type: 'number' }, '')).toBe(true)
  })
})
