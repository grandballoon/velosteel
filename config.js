/** Default configuration for the lap steel guitar. */
export function defaultConfig() {
  return {
    tuningName: "Open D",
    strings: [62, 57, 54, 50, 45, 38], // D4, A3, F#3, D3, A2, D2
    fretCount: 22,
    bendRange: 2, // semitones, matches GarageBand default
  };
}
