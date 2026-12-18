// Setzt die vorgerenderte Landingpage (src/prerender.ts) in die gebaute index.html ein.
// Arbeitet auf dem String und bricht ab, wenn ein erwartetes Muster fehlt oder doppelt
// vorkommt: lieber ein roter Build als eine Seite mit falschem oder doppeltem Inhalt.

const APP_PLACEHOLDER = /<div id="app"><h1>[^<]*<\/h1><\/div>/g
const HERO_SRC = /(\ssrc=")[^"]*audio-schneider-hero[^"]*\.webp(")/g

/** Ersetzt die Platzhalter-Überschrift im App-Container durch `markup`. */
export function injectLanding(html: string, markup: string): string {
  if ((html.match(APP_PLACEHOLDER) ?? []).length !== 1) {
    throw new Error('prerenderHtml: <div id="app"><h1> kommt nicht genau 1× vor')
  }
  return html.replace(APP_PLACEHOLDER, () => `<div id="app">${markup}</div>`)
}

/** Setzt die URL des Hero-Bilds aus dem Build (gehashter Dateiname) ins Markup. */
export function withHeroSrc(markup: string, heroUrl: string): string {
  if ((markup.match(HERO_SRC) ?? []).length !== 1) {
    throw new Error('prerenderHtml: Hero-Bild kommt nicht genau 1× im Markup vor')
  }
  return markup.replace(HERO_SRC, (_m, open: string, close: string) => `${open}${heroUrl}${close}`)
}
