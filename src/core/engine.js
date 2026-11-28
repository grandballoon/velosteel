/**
 * The single step function: step(state, event) -> { state, effects }.
 *
 * All game logic flows through here. The shell calls step() on every event
 * and interprets the returned effects.
 */

import { computeLayout, fitFretboard, hitTest } from "./layout.js";
import { touchDown, touchMove, touchUp, deriveEffects } from "./gesture.js";

/** Create the initial application state. */
export function initialState(config, canvasW, canvasH) {
  const layout = computeLayout({
    stringCount: config.strings.length,
    fretCount: config.fretCount,
  });
  const rect = fitFretboard(canvasW, canvasH);

  return {
    config,
    layout,
    rect,
    canvasW,
    canvasH,
    activeTouches: new Map(),
  };
}

/** Process an event and return new state + effects. */
export function step(state, event) {
  switch (event.type) {
    case "touchStart":
      return handleTouchStart(state, event);
    case "touchMove":
      return handleTouchMove(state, event);
    case "touchEnd":
      return handleTouchEnd(state, event);
    case "resize":
      return handleResize(state, event);
    case "configChange":
      return handleConfigChange(state, event);
    default:
      return { state, effects: [] };
  }
}

function handleTouchStart(state, event) {
  const { layout, rect, config } = state;
  let touches = state.activeTouches;
  const prevTouches = touches;

  for (const t of event.touches) {
    const hit = hitTest(t.x, t.y, layout, rect);
    touches = touchDown(
      touches, t.id, hit.string, hit.fret, t.force,
      config.strings, config.bendRange
    );
  }

  const midiEffects = deriveEffects(prevTouches, touches);
  const nextState = { ...state, activeTouches: touches };

  return {
    state: nextState,
    effects: [
      { type: "midi", effects: midiEffects },
      { type: "redraw" },
    ],
  };
}

function handleTouchMove(state, event) {
  const { layout, rect, config } = state;
  let touches = state.activeTouches;
  const prevTouches = touches;

  for (const t of event.touches) {
    const hit = hitTest(t.x, t.y, layout, rect);
    touches = touchMove(
      touches, t.id, hit.fret, t.force,
      config.strings, config.bendRange
    );
  }

  const midiEffects = deriveEffects(prevTouches, touches);
  const nextState = { ...state, activeTouches: touches };

  return {
    state: nextState,
    effects: [
      { type: "midi", effects: midiEffects },
      { type: "redraw" },
    ],
  };
}

function handleTouchEnd(state, event) {
  let touches = state.activeTouches;
  const prevTouches = touches;

  for (const id of event.touchIds) {
    touches = touchUp(touches, id);
  }

  const midiEffects = deriveEffects(prevTouches, touches);
  const nextState = { ...state, activeTouches: touches };

  return {
    state: nextState,
    effects: [
      { type: "midi", effects: midiEffects },
      { type: "redraw" },
    ],
  };
}

function handleResize(state, event) {
  const rect = fitFretboard(event.canvasW, event.canvasH);
  const nextState = {
    ...state,
    canvasW: event.canvasW,
    canvasH: event.canvasH,
    rect,
  };

  return {
    state: nextState,
    effects: [{ type: "redraw" }],
  };
}

function handleConfigChange(state, event) {
  const config = event.config;
  const layout = computeLayout({
    stringCount: config.strings.length,
    fretCount: config.fretCount,
  });

  // Clear all active touches on config change
  const prevTouches = state.activeTouches;
  const nextTouches = new Map();
  const midiEffects = deriveEffects(prevTouches, nextTouches);

  const nextState = {
    ...state,
    config,
    layout,
    activeTouches: nextTouches,
  };

  return {
    state: nextState,
    effects: [
      { type: "midi", effects: midiEffects },
      { type: "redraw" },
    ],
  };
}
