import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { initialState, step } from "../src/core/engine.js";
import { defaultConfig } from "../config.js";

function makeState() {
  return initialState(defaultConfig(), 1000, 400);
}

describe("initialState", () => {
  it("creates state with layout and empty touches", () => {
    const s = makeState();
    assert.ok(s.layout);
    assert.ok(s.rect);
    assert.equal(s.activeTouches.size, 0);
    assert.equal(s.canvasW, 1000);
  });
});

describe("step - touchStart", () => {
  it("adds a touch and returns midi + redraw effects", () => {
    const s = makeState();
    const { state, effects } = step(s, {
      type: "touchStart",
      touches: [{ id: 1, x: 500, y: 200, force: 0 }],
    });

    assert.equal(state.activeTouches.size, 1);

    const midi = effects.find((e) => e.type === "midi");
    assert.ok(midi);
    assert.ok(midi.effects.length > 0);

    const redraw = effects.find((e) => e.type === "redraw");
    assert.ok(redraw);
  });
});

describe("step - touchMove", () => {
  it("updates existing touch", () => {
    let s = makeState();
    ({ state: s } = step(s, {
      type: "touchStart",
      touches: [{ id: 1, x: 300, y: 200, force: 0 }],
    }));

    const { state, effects } = step(s, {
      type: "touchMove",
      touches: [{ id: 1, x: 600, y: 200, force: 0 }],
    });

    assert.equal(state.activeTouches.size, 1);
    const midi = effects.find((e) => e.type === "midi");
    assert.ok(midi);
  });
});

describe("step - touchEnd", () => {
  it("removes touch and produces noteOff", () => {
    let s = makeState();
    ({ state: s } = step(s, {
      type: "touchStart",
      touches: [{ id: 1, x: 500, y: 200, force: 0 }],
    }));

    const { state, effects } = step(s, {
      type: "touchEnd",
      touchIds: [1],
    });

    assert.equal(state.activeTouches.size, 0);
    const midi = effects.find((e) => e.type === "midi");
    const noteOff = midi.effects.find((e) => e.type === "noteOff");
    assert.ok(noteOff);
  });
});

describe("step - resize", () => {
  it("updates canvas dimensions and rect", () => {
    const s = makeState();
    const { state } = step(s, {
      type: "resize",
      canvasW: 1200,
      canvasH: 500,
    });

    assert.equal(state.canvasW, 1200);
    assert.equal(state.canvasH, 500);
    assert.ok(state.rect.w > 0);
  });
});

describe("step - configChange", () => {
  it("clears touches and updates layout", () => {
    let s = makeState();
    ({ state: s } = step(s, {
      type: "touchStart",
      touches: [{ id: 1, x: 500, y: 200, force: 0 }],
    }));

    const newConfig = { ...s.config, tuningName: "Open E", strings: [64, 59, 56, 52, 47, 40] };
    const { state, effects } = step(s, {
      type: "configChange",
      config: newConfig,
    });

    assert.equal(state.activeTouches.size, 0);
    assert.equal(state.config.tuningName, "Open E");
    const midi = effects.find((e) => e.type === "midi");
    const noteOff = midi.effects.find((e) => e.type === "noteOff");
    assert.ok(noteOff);
  });
});

describe("step - unknown event", () => {
  it("returns state unchanged with no effects", () => {
    const s = makeState();
    const { state, effects } = step(s, { type: "unknown" });
    assert.equal(state, s);
    assert.deepEqual(effects, []);
  });
});
