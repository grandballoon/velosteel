/** Tuning presets and pitch math for lap steel guitar. */

export const TUNINGS = {
  "Open D":  [62, 57, 54, 50, 45, 38], // D4 A3 F#3 D3 A2 D2
  "Open E":  [64, 59, 56, 52, 47, 40], // E4 B3 G#3 E3 B2 E2
  "Open G":  [62, 59, 55, 50, 47, 38], // D4 B3 G3 D3 B2 D2
  "C6":      [64, 60, 57, 52, 48, 43], // E4 C4 A3 E3 C3 G2
};

const NOTE_NAMES = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];

/** MIDI note at a given fret on a string. */
export function noteAtFret(openNote, fret) {
  return openNote + fret;
}

/**
 * Given a fractional fret position, compute the nearest integer-fret note
 * and a 14-bit MIDI pitch bend value.
 *
 * bendRange is in semitones (typically 2).
 * Returns { note, bend } where bend is 0..16383 (8192 = center/no bend).
 */
export function fretAndBend(openNote, fractionalFret, bendRange) {
  const exactNote = openNote + fractionalFret;
  const nearestFret = Math.round(fractionalFret);
  const note = openNote + nearestFret;
  const offset = exactNote - note; // semitones from nearest fret

  // Clamp to bend range
  const clamped = Math.max(-bendRange, Math.min(bendRange, offset));
  const bend = Math.round(8192 + (clamped / bendRange) * 8191);
  return { note, bend: Math.max(0, Math.min(16383, bend)) };
}

/** Convert MIDI note number to name, e.g. 62 -> "D4". */
export function midiNoteToName(note) {
  const octave = Math.floor(note / 12) - 1;
  const name = NOTE_NAMES[note % 12];
  return `${name}${octave}`;
}
