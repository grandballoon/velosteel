/** Entry point: state management, DOM wiring, effect runner. */

import { defaultConfig } from "../../config.js";
import { TUNINGS } from "../core/tuning.js";
import { initialState, step } from "../core/engine.js";
import { render } from "./draw.js";
import { create as createMidi } from "./midi-out.js";
import { create as createAudio } from "./audio-out.js";
import { create as createWsMidi } from "./ws-midi-out.js";

const canvas = document.getElementById("fretboard");
const ctx = canvas.getContext("2d");
const tuningSelect = document.getElementById("tuning-select");
const midiSelect = document.getElementById("midi-output");
const statusEl = document.getElementById("status");

let state = null;
let redrawScheduled = false;

// Output backends — resolved during init
const midi = createMidi();
const audio = createAudio();
let wsMidi = null;

/** "audio" | "webmidi" | "wsmidi" */
let outputMode = "audio";

// --- Initialization ---

function init() {
  resizeCanvas();
  const config = defaultConfig();
  state = initialState(config, canvas.width / dpr(), canvas.height / dpr());
  populateTuningSelect();
  scheduleRedraw();
  bindEvents();
  initWsMidi();
  setStatus("Touch the fretboard to play");
}

function dpr() {
  return window.devicePixelRatio || 1;
}

function resizeCanvas() {
  const r = dpr();
  const w = canvas.clientWidth;
  const h = canvas.clientHeight;
  canvas.width = w * r;
  canvas.height = h * r;
}

// --- Event binding ---

function bindEvents() {
  canvas.addEventListener("pointerdown", onPointerDown);
  canvas.addEventListener("pointermove", onPointerMove);
  canvas.addEventListener("pointerup", onPointerUp);
  canvas.addEventListener("pointercancel", onPointerUp);
  canvas.addEventListener("pointerleave", onPointerUp);

  // Block scroll/zoom on touch
  canvas.addEventListener("touchstart", (e) => e.preventDefault(), { passive: false });
  canvas.addEventListener("touchmove", (e) => e.preventDefault(), { passive: false });

  tuningSelect.addEventListener("change", onTuningChange);
  midiSelect.addEventListener("change", onMidiOutputChange);

  new ResizeObserver(() => {
    resizeCanvas();
    const r = dpr();
    dispatch({ type: "resize", canvasW: canvas.width / r, canvasH: canvas.height / r });
  }).observe(canvas);
}

// --- Pointer handlers ---

const activePointers = new Set();

function onPointerDown(e) {
  e.preventDefault();
  canvas.setPointerCapture(e.pointerId);
  activePointers.add(e.pointerId);
  tryInitWebMidi();

  const rect = canvas.getBoundingClientRect();
  dispatch({
    type: "touchStart",
    touches: [{
      id: e.pointerId,
      x: e.clientX - rect.left,
      y: e.clientY - rect.top,
      force: e.pressure || 0,
    }],
  });
}

function onPointerMove(e) {
  if (!activePointers.has(e.pointerId)) return;
  e.preventDefault();

  const rect = canvas.getBoundingClientRect();
  dispatch({
    type: "touchMove",
    touches: [{
      id: e.pointerId,
      x: e.clientX - rect.left,
      y: e.clientY - rect.top,
      force: e.pressure || 0,
    }],
  });
}

function onPointerUp(e) {
  if (!activePointers.has(e.pointerId)) return;
  activePointers.delete(e.pointerId);
  dispatch({ type: "touchEnd", touchIds: [e.pointerId] });
}

// --- Dispatch & effects ---

function dispatch(event) {
  const result = step(state, event);
  state = result.state;
  runEffects(result.effects);
}

function runEffects(effects) {
  for (const eff of effects) {
    switch (eff.type) {
      case "midi":
        for (const me of eff.effects) {
          sendToOutput(me);
        }
        break;
      case "redraw":
        scheduleRedraw();
        break;
    }
  }
}

function sendToOutput(effect) {
  switch (outputMode) {
    case "webmidi":
      midi.send(effect);
      break;
    case "wsmidi":
      wsMidi.send(effect);
      break;
    default:
      audio.send(effect);
      break;
  }
}

function scheduleRedraw() {
  if (redrawScheduled) return;
  redrawScheduled = true;
  requestAnimationFrame(() => {
    redrawScheduled = false;
    render(ctx, state);
  });
}

// --- WebSocket MIDI (primary path for iPad → MacBook GarageBand) ---

function initWsMidi() {
  wsMidi = createWsMidi({
    onOutputs: (outputs, selected) => {
      populateOutputSelect(outputs, selected);
    },
    onStatus: (msg) => {
      setStatus(msg);
    },
    onUnavailable: () => {
      // No MIDI server (e.g. GitHub Pages) — fall back to Web Audio
      outputMode = "audio";
      setStatus("Web Audio (no MIDI server)");
    },
  });

  // Default to WebSocket MIDI — it connects to the server which has
  // hardware MIDI outputs. Web MIDI and Web Audio are fallbacks.
  outputMode = "wsmidi";
}

// --- Web MIDI (direct, for Brave/Chrome on MacBook) ---

let webMidiInitAttempted = false;

async function tryInitWebMidi() {
  if (webMidiInitAttempted) return;
  webMidiInitAttempted = true;

  const ok = await midi.init();
  if (ok && midi.getOutputs().length > 0) {
    // Web MIDI is available — add its outputs to the dropdown too
    const webOutputs = midi.getOutputs();
    for (const out of webOutputs) {
      addOutputOption(`webmidi:${out.id}`, `${out.name} (direct)`);
    }
  }
}

// --- Output selector ---

function populateOutputSelect(serverOutputs, selectedId) {
  midiSelect.innerHTML = '<option value="audio">Web Audio (built-in)</option>';

  for (const out of serverOutputs) {
    const opt = document.createElement("option");
    opt.value = `wsmidi:${out.id}`;
    opt.textContent = out.name;
    midiSelect.appendChild(opt);
  }

  // Auto-select the server's current output
  if (selectedId >= 0) {
    midiSelect.value = `wsmidi:${selectedId}`;
    outputMode = "wsmidi";
  }
}

function addOutputOption(value, label) {
  const opt = document.createElement("option");
  opt.value = value;
  opt.textContent = label;
  midiSelect.appendChild(opt);
}

function onMidiOutputChange() {
  const val = midiSelect.value;

  if (val === "audio") {
    outputMode = "audio";
    setStatus("Web Audio (built-in)");
  } else if (val.startsWith("wsmidi:")) {
    const id = parseInt(val.slice(7), 10);
    wsMidi.selectOutput(id);
    outputMode = "wsmidi";
  } else if (val.startsWith("webmidi:")) {
    const id = val.slice(8);
    midi.selectOutput(id);
    outputMode = "webmidi";
    setStatus(`MIDI: ${midiSelect.selectedOptions[0].textContent}`);
  }
}

// --- Tuning selector ---

function populateTuningSelect() {
  for (const name of Object.keys(TUNINGS)) {
    const opt = document.createElement("option");
    opt.value = name;
    opt.textContent = name;
    tuningSelect.appendChild(opt);
  }
  tuningSelect.value = state.config.tuningName;
}

function onTuningChange() {
  const name = tuningSelect.value;
  const strings = TUNINGS[name];
  if (!strings) return;
  const config = { ...state.config, tuningName: name, strings };
  dispatch({ type: "configChange", config });
}

// --- Status ---

function setStatus(msg) {
  statusEl.textContent = msg;
}

// --- Orientation ---

function requestLandscape() {
  try {
    screen.orientation?.lock?.("landscape").catch(() => {});
  } catch {}
}

// --- Go ---
requestLandscape();
init();
