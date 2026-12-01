// src/utils/shortcutTarget.ts
// Entscheidet, ob ein Tastendruck als globales Kürzel gelten darf oder dem
// fokussierten Bedienelement gehört. Reine Funktion (testbar ohne DOM).

/** Für die Entscheidung nötige Angaben zum fokussierten Element. */
export interface ShortcutTargetInfo {
  /** tagName in Großbuchstaben (z. B. 'INPUT'); leer = kein Element. */
  tag: string
  /** type-Attribut bei <input> (klein geschrieben). */
  type?: string
  contentEditable?: boolean
}

/** Tasten, mit denen Regler/Checkboxen/Radios selbst arbeiten. */
const VALUE_KEYS = new Set([
  'ArrowLeft',
  'ArrowRight',
  'ArrowUp',
  'ArrowDown',
  'Home',
  'End',
  'PageUp',
  'PageDown',
  ' ',
])
/** <input>-Typen ohne Texteingabe: Buchstaben-Kürzel dürfen dort wirken. */
const NON_TEXT_INPUTS = new Set(['range', 'checkbox', 'radio', 'button', 'submit', 'reset'])

/**
 * true = die Taste gehört dem fokussierten Element, globale Kürzel greifen nicht.
 * - Textfelder, Auswahllisten, contenteditable: immer (native Bearbeitung/Undo).
 * - Regler/Checkbox/Radio: nur Pfeile, Pos1/Ende, Bild auf/ab und Leertaste.
 * - Button/Link: nur Leertaste und Enter (native Aktivierung).
 */
export function keyBelongsToTarget(target: ShortcutTargetInfo, key: string): boolean {
  const tag = target.tag.toUpperCase()
  if (target.contentEditable) return true
  if (tag === 'TEXTAREA' || tag === 'SELECT') return true
  if (tag === 'INPUT') {
    const type = (target.type ?? 'text').toLowerCase()
    if (!NON_TEXT_INPUTS.has(type)) return true
    if (type === 'button' || type === 'submit' || type === 'reset') {
      return key === ' ' || key === 'Enter'
    }
    return VALUE_KEYS.has(key)
  }
  if (tag === 'BUTTON' || tag === 'A') return key === ' ' || key === 'Enter'
  return false
}
