import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { computeLayout, fitFretboard, hitTest } from "../src/core/layout.js";

describe("computeLayout", () => {
  const layout = computeLayout({ stringCount: 6, fretCount: 22 });

  it("has correct number of strings", () => {
    assert.equal(layout.strings.length, 6);
  });

  it("strings span 0 to 1", () => {
    assert.equal(layout.strings[0], 0);
    assert.equal(layout.strings[5], 1);
  });

  it("has fretCount + 1 fret positions (including nut)", () => {
    assert.equal(layout.frets.length, 23);
  });

  it("fret 0 (nut) is at x=0", () => {
    assert.equal(layout.frets[0], 0);
  });

  it("frets increase monotonically", () => {
    for (let i = 1; i < layout.frets.length; i++) {
      assert.ok(layout.frets[i] > layout.frets[i - 1], `fret ${i} should be > fret ${i - 1}`);
    }
  });

  it("fret 12 is at the normalized octave position", () => {
    // After normalization, fret 12 = 0.5 / rawMax where rawMax = 1 - 1/2^(22/12)
    const rawMax = 1 - 1 / Math.pow(2, 22 / 12);
    const expected = 0.5 / rawMax;
    assert.ok(Math.abs(layout.frets[12] - expected) < 0.001);
  });

  it("includes markers", () => {
    assert.ok(layout.markers.length > 0);
    const frets = layout.markers.map((m) => m.fret);
    assert.ok(frets.includes(3));
    assert.ok(frets.includes(12));
  });

  it("marks fret 12 as double", () => {
    const m12 = layout.markers.find((m) => m.fret === 12);
    assert.ok(m12.isDouble);
  });
});

describe("fitFretboard", () => {
  it("returns a rect with padding", () => {
    const rect = fitFretboard(1000, 400);
    assert.ok(rect.x > 0);
    assert.ok(rect.y > 0);
    assert.ok(rect.w < 1000);
    assert.ok(rect.h < 400);
  });
});

describe("hitTest", () => {
  const layout = computeLayout({ stringCount: 6, fretCount: 22 });
  const rect = { x: 10, y: 10, w: 980, h: 380 };

  it("returns nearest string", () => {
    // Top of fretboard should hit string 0
    const hit = hitTest(500, 10, layout, rect);
    assert.equal(hit.string, 0);
  });

  it("returns fractional fret", () => {
    const hit = hitTest(500, 200, layout, rect);
    assert.ok(typeof hit.fret === "number");
    assert.ok(hit.fret >= 0);
  });

  it("fret at nut position is 0", () => {
    const hit = hitTest(10, 200, layout, rect);
    assert.ok(hit.fret <= 0.1, `expected near-zero fret, got ${hit.fret}`);
  });
});
