/** Canvas rendering of the fretboard and active touches. */

import { midiNoteToName } from "../core/tuning.js";

const BG_COLOR = "#1a1a2e";
const FRET_COLOR = "#c0c0c0";
const NUT_COLOR = "#e0d0b0";
const STRING_COLOR = "#d4d4d4";
const MARKER_COLOR = "rgba(255,255,255,0.12)";
const TOUCH_GLOW = "rgba(100,200,255,0.6)";
const TOUCH_CORE = "rgba(100,200,255,0.9)";
const NOTE_LABEL_COLOR = "#fff";

/** String gauge multipliers (thinnest to thickest). */
const GAUGE = [0.5, 0.65, 0.8, 1.0, 1.2, 1.5];

/** Render the full fretboard state to a canvas context. */
export function render(ctx, state) {
  const { canvasW, canvasH, layout, rect, activeTouches } = state;
  const dpr = window.devicePixelRatio || 1;

  ctx.save();
  ctx.scale(dpr, dpr);

  // Background
  ctx.fillStyle = BG_COLOR;
  ctx.fillRect(0, 0, canvasW, canvasH);

  drawFretboard(ctx, layout, rect);
  drawMarkers(ctx, layout, rect);
  drawStrings(ctx, layout, rect);
  drawTouches(ctx, activeTouches, layout, rect);

  ctx.restore();
}

function drawFretboard(ctx, layout, rect) {
  // Fretboard body
  ctx.fillStyle = "#2a1f14";
  ctx.fillRect(rect.x, rect.y, rect.w, rect.h);

  // Fret wires
  for (let i = 0; i <= layout.fretCount; i++) {
    const x = rect.x + layout.frets[i] * rect.w;
    const isNut = i === 0;
    ctx.strokeStyle = isNut ? NUT_COLOR : FRET_COLOR;
    ctx.lineWidth = isNut ? 4 : 1;
    ctx.beginPath();
    ctx.moveTo(x, rect.y);
    ctx.lineTo(x, rect.y + rect.h);
    ctx.stroke();
  }
}

function drawMarkers(ctx, layout, rect) {
  const radius = Math.min(rect.w * 0.008, rect.h * 0.04);

  for (const marker of layout.markers) {
    const x = rect.x + marker.x * rect.w;
    ctx.fillStyle = MARKER_COLOR;

    if (marker.isDouble) {
      const offset = rect.h * 0.15;
      const cy = rect.y + rect.h * 0.5;
      fillCircle(ctx, x, cy - offset, radius);
      fillCircle(ctx, x, cy + offset, radius);
    } else {
      fillCircle(ctx, x, rect.y + rect.h * 0.5, radius);
    }
  }
}

function drawStrings(ctx, layout, rect) {
  const gaugeCount = GAUGE.length;

  for (let i = 0; i < layout.stringCount; i++) {
    const y = rect.y + layout.strings[i] * rect.h;
    const gaugeIdx = Math.min(i, gaugeCount - 1);
    const thickness = 1 + GAUGE[gaugeIdx] * 2;

    ctx.strokeStyle = STRING_COLOR;
    ctx.lineWidth = thickness;
    ctx.beginPath();
    ctx.moveTo(rect.x, y);
    ctx.lineTo(rect.x + rect.w, y);
    ctx.stroke();
  }
}

function drawTouches(ctx, activeTouches, layout, rect) {
  const radius = Math.min(rect.w * 0.02, rect.h * 0.1);

  for (const [, touch] of activeTouches) {
    const x = rect.x + fretToX(touch.fret, layout.frets) * rect.w;
    const y = rect.y + layout.strings[touch.string] * rect.h;

    // Glow
    ctx.beginPath();
    ctx.arc(x, y, radius * 2, 0, Math.PI * 2);
    ctx.fillStyle = TOUCH_GLOW;
    ctx.fill();

    // Core dot
    fillCircle(ctx, x, y, radius);
    ctx.fillStyle = TOUCH_CORE;
    ctx.fill();

    // Note name
    const name = midiNoteToName(touch.note);
    ctx.fillStyle = NOTE_LABEL_COLOR;
    ctx.font = `bold ${Math.round(radius * 1.2)}px sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "bottom";
    ctx.fillText(name, x, y - radius * 1.5);
  }
}

/** Convert fractional fret to normalized x position. */
function fretToX(fret, frets) {
  const lo = Math.floor(fret);
  const hi = Math.ceil(fret);
  if (lo === hi || hi >= frets.length) return frets[Math.min(lo, frets.length - 1)];
  const t = fret - lo;
  return frets[lo] + t * (frets[hi] - frets[lo]);
}

function fillCircle(ctx, x, y, r) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
}
