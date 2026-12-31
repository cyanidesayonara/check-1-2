// The stage paints its banners and badges once, so the fonts have to be in before the club is built.

/** Longest wait for the fonts, which come from our own files. After this the club opens in a fallback. */
const FONT_WAIT_MS = 2500;

export async function loadFonts(): Promise<void> {
  const wanted = ['40px "New Rocker"', '40px "Permanent Marker"', '700 40px Archivo'];
  const timeout = new Promise<void>((done) => { window.setTimeout(done, FONT_WAIT_MS); });
  try {
    await Promise.race([Promise.all(wanted.map((f) => document.fonts.load(f, 'Check One Two'))), timeout]);
  } catch { /* A missing font is no reason to cancel the show. */ }
}
