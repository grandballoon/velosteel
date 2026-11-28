/** Fretboard geometry: positions, hit testing, and layout fitting. */

const MARKER_FRETS = [3, 5, 7, 9, 12, 15, 17, 19, 21];
const DOUBLE_MARKER_FRETS = [12];

/**
 * Compute normalized fretboard layout (all positions in 0..1 range).
 *
 * Fret positions use equal temperament spacing: fret n is at 1 - 1/2^(n/12).
 * String positions are evenly spaced.
 */
export function computeLayout({ stringCount, fretCount }) {
  const strings = [];
  for (let i = 0; i < stringCount; i++) {
    strings.push(stringCount === 1 ? 0.5 : i / (stringCount - 1));
  }

  // Fret 0 is the nut (x=0). Fret positions go left-to-right.
  // Equal temperament spacing, normalized so the last fret reaches 1.0.
  const rawMax = 1 - 1 / Math.pow(2, fretCount / 12);
  const frets = [];
  for (let n = 0; n <= fretCount; n++) {
    frets.push((1 - 1 / Math.pow(2, n / 12)) / rawMax);
  }

  const markers = MARKER_FRETS.filter((f) => f <= fretCount).map((f) => ({
    fret: f,
    x: (frets[f] + frets[f - 1]) / 2, // midpoint between fret wire and previous
    isDouble: DOUBLE_MARKER_FRETS.includes(f),
  }));

  return { strings, frets, markers, stringCount, fretCount };
}

/**
 * Fit a fretboard rectangle inside canvas dimensions, maintaining
 * lap-steel proportions (long and narrow).
 */
export function fitFretboard(canvasW, canvasH) {
  const pad = Math.min(canvasW, canvasH) * 0.04;
  return {
    x: pad,
    y: pad,
    w: canvasW - pad * 2,
    h: canvasH - pad * 2,
  };
}

/**
 * Hit-test a point against the fretboard layout.
 *
 * Returns { string, fret } where string is the nearest integer index
 * and fret is a continuous float for glissando.
 */
export function hitTest(x, y, layout, rect) {
  // Normalize to 0..1 within the fretboard rect
  const nx = (x - rect.x) / rect.w;
  const ny = (y - rect.y) / rect.h;

  // Nearest string
  let closestString = 0;
  let closestDist = Infinity;
  for (let i = 0; i < layout.strings.length; i++) {
    const d = Math.abs(ny - layout.strings[i]);
    if (d < closestDist) {
      closestDist = d;
      closestString = i;
    }
  }

  // Fractional fret: inverse-map nx through the fret positions
  const fret = xToFret(nx, layout.frets);

  return { string: closestString, fret: Math.max(0, fret) };
}

/**
 * Convert normalized x to a continuous fret number.
 * Linearly interpolates between discrete fret positions.
 */
function xToFret(nx, frets) {
  if (nx <= frets[0]) return 0;
  if (nx >= frets[frets.length - 1]) return frets.length - 1;

  for (let i = 1; i < frets.length; i++) {
    if (nx <= frets[i]) {
      const t = (nx - frets[i - 1]) / (frets[i] - frets[i - 1]);
      return (i - 1) + t;
    }
  }
  return frets.length - 1;
}
