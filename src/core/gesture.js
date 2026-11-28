/**
 * Touch-to-musical-gesture mapping.
 *
 * Active touches are a Map<touchId, { string, fret, force, note, bend }>.
 * String is locked on touchDown — no vertical string jumping.
 */

import { fretAndBend, noteAtFret } from "./tuning.js";

/**
 * Register a new touch. String is locked here and won't change on move.
 * Returns a new activeTouches map.
 */
export function touchDown(activeTouches, touchId, string, fret, force, tuning, bendRange) {
  const openNote = tuning[string];
  const { note, bend } = fretAndBend(openNote, fret, bendRange);
  const next = new Map(activeTouches);
  next.set(touchId, { string, fret, force, note, bend });
  return next;
}

/**
 * Update an existing touch's fret position and force.
 * String remains locked from touchDown.
 * Returns a new activeTouches map.
 */
export function touchMove(activeTouches, touchId, fret, force, tuning, bendRange) {
  const prev = activeTouches.get(touchId);
  if (!prev) return activeTouches;

  const openNote = tuning[prev.string];
  const { note, bend } = fretAndBend(openNote, fret, bendRange);
  const next = new Map(activeTouches);
  next.set(touchId, { ...prev, fret, force, note, bend });
  return next;
}

/**
 * Remove a touch.
 * Returns a new activeTouches map.
 */
export function touchUp(activeTouches, touchId) {
  const next = new Map(activeTouches);
  next.delete(touchId);
  return next;
}

/**
 * Diff previous and next touch maps to produce MIDI effects.
 * Each string uses its own MIDI channel (string index = channel).
 */
export function deriveEffects(prevTouches, nextTouches) {
  const effects = [];

  // Notes that ended (in prev but not in next, or note changed)
  for (const [id, prev] of prevTouches) {
    const next = nextTouches.get(id);
    if (!next || next.note !== prev.note) {
      effects.push({
        type: "noteOff",
        channel: prev.string,
        note: prev.note,
      });
    }
  }

  // Notes that started or changed
  for (const [id, next] of nextTouches) {
    const prev = prevTouches.get(id);
    if (!prev || prev.note !== next.note) {
      effects.push({
        type: "noteOn",
        channel: next.string,
        note: next.note,
        velocity: velocityFromForce(next.force),
      });
    }
    // Always send pitch bend for active touches (tracks sliding)
    effects.push({
      type: "pitchBend",
      channel: next.string,
      bend: next.bend,
    });
  }

  return effects;
}

/** Convert Touch.force (0..1) to MIDI velocity (1..127). Default 100 when unavailable. */
export function velocityFromForce(force) {
  if (force === undefined || force === null || force === 0) return 100;
  return Math.max(1, Math.min(127, Math.round(force * 127)));
}
