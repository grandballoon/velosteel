import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { touchDown, touchMove, touchUp, deriveEffects, velocityFromForce } from "../src/core/gesture.js";

const tuning = [62, 57, 54, 50, 45, 38];
const bendRange = 2;

describe("touchDown", () => {
  it("adds a touch to the map", () => {
    const touches = touchDown(new Map(), 1, 2, 7, 0.5, tuning, bendRange);
    assert.equal(touches.size, 1);
    const t = touches.get(1);
    assert.equal(t.string, 2);
    assert.equal(t.note, 61); // 54 + 7
  });
});

describe("touchMove", () => {
  it("updates fret but preserves string", () => {
    let touches = touchDown(new Map(), 1, 2, 7, 0.5, tuning, bendRange);
    touches = touchMove(touches, 1, 8.3, 0.6, tuning, bendRange);
    const t = touches.get(1);
    assert.equal(t.string, 2); // locked
    assert.equal(t.fret, 8.3);
  });

  it("ignores unknown touch id", () => {
    const touches = new Map();
    const result = touchMove(touches, 999, 5, 0.5, tuning, bendRange);
    assert.equal(result, touches); // same reference
  });
});

describe("touchUp", () => {
  it("removes a touch", () => {
    let touches = touchDown(new Map(), 1, 0, 5, 0.5, tuning, bendRange);
    touches = touchUp(touches, 1);
    assert.equal(touches.size, 0);
  });
});

describe("deriveEffects", () => {
  it("produces noteOn for new touch", () => {
    const prev = new Map();
    const next = touchDown(prev, 1, 0, 5, 0.5, tuning, bendRange);
    const effects = deriveEffects(prev, next);

    const noteOn = effects.find((e) => e.type === "noteOn");
    assert.ok(noteOn);
    assert.equal(noteOn.channel, 0);
    assert.equal(noteOn.note, 67); // 62 + 5
  });

  it("produces noteOff for removed touch", () => {
    const active = touchDown(new Map(), 1, 0, 5, 0.5, tuning, bendRange);
    const after = touchUp(active, 1);
    const effects = deriveEffects(active, after);

    const noteOff = effects.find((e) => e.type === "noteOff");
    assert.ok(noteOff);
    assert.equal(noteOff.note, 67);
  });

  it("produces pitchBend for active touch", () => {
    const prev = new Map();
    const next = touchDown(prev, 1, 0, 5.5, 0.5, tuning, bendRange);
    const effects = deriveEffects(prev, next);

    const bend = effects.find((e) => e.type === "pitchBend");
    assert.ok(bend);
    assert.equal(bend.channel, 0);
  });

  it("produces noteOff then noteOn when note changes", () => {
    const prev = touchDown(new Map(), 1, 0, 5, 0.5, tuning, bendRange);
    // Move far enough to change note
    const next = touchMove(prev, 1, 8, 0.5, tuning, bendRange);
    const effects = deriveEffects(prev, next);

    const noteOff = effects.find((e) => e.type === "noteOff");
    const noteOn = effects.find((e) => e.type === "noteOn");
    assert.ok(noteOff);
    assert.ok(noteOn);
    assert.equal(noteOff.note, 67); // old note
    assert.equal(noteOn.note, 70); // new note
  });
});

describe("velocityFromForce", () => {
  it("returns 100 when force is 0 or unavailable", () => {
    assert.equal(velocityFromForce(0), 100);
    assert.equal(velocityFromForce(undefined), 100);
    assert.equal(velocityFromForce(null), 100);
  });

  it("scales force to 1..127", () => {
    assert.equal(velocityFromForce(1), 127);
    assert.equal(velocityFromForce(0.5), 64);
    assert.ok(velocityFromForce(0.01) >= 1);
  });
});
