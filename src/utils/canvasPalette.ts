import { themeColorsV2, type ThemeName } from '../design-system/tokens-v2'

/** Farben, mit denen das Wellenform-Canvas zeichnet. */
export interface WaveformCanvasColors {
  waveform: string
  regionFill: string
  regionStartBorder: string
  regionEndBorder: string
  playhead: string
  background: string
  axis: string
  fadeLine: string
  fadeShade: string
}

/**
 * Canvas-Palette passend zum Display der Konsole (assets/cutter-console.css).
 * Dunkel: dunkles LCD, Signal in Blau, Auswahl in Gold (unverändert seit PR #69).
 * Hell: weißes LCD; alle Linien und das Signal halten ≥ 3:1 zu Weiß (WCAG 1.4.11).
 * Der Hintergrund bleibt transparent, Fläche und Raster kommen aus dem CSS.
 */
export function waveformCanvasColors(theme: ThemeName): WaveformCanvasColors {
  const c = themeColorsV2(theme)
  if (theme === 'dark') {
    return {
      waveform: c.info,
      regionFill: c.accentSoft,
      regionStartBorder: c.warning,
      regionEndBorder: c.warning,
      playhead: c.text,
      background: 'transparent',
      axis: c.border,
      fadeLine: c.accent,
      fadeShade: 'rgba(0, 0, 0, 0.45)',
    }
  }
  return {
    // Mittleres Blau statt Text-Blau: großflächig ruhiger, 4,3:1 zu Weiß.
    waveform: '#2a7bd0',
    regionFill: 'rgba(201, 152, 77, 0.18)',
    regionStartBorder: c.warning,
    regionEndBorder: c.warning,
    playhead: c.text,
    background: 'transparent',
    axis: c.border,
    // Token-Akzent #c9984d hätte nur 2,4:1 zu Weiß, daher das dunklere Gold.
    fadeLine: '#8f6320',
    fadeShade: 'rgba(20, 33, 58, 0.14)',
  }
}
