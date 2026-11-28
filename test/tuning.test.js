import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { noteAtFret, fretAndBend, midiNoteToName, TUNINGS } from "../src/core/tuning.js";

describe("noteAtFret", () => {
  it("adds fret to open note", () => {
    assert.equal(noteAtFret(62, 0), 62);
    assert.equal(noteAtFret(62, 5), 67);
    assert.equal(noteAtFret(38, 12), 50);
  });
});

describe("fretAndBend", () => {
  it("returns center bend at exact fret", () => {
    const { note, bend } = fretAndBend(62, 7, 2);
    assert.equal(note, 69);
    assert.equal(bend, 8192);
  });

  it("bends up for fractional fret above integer", () => {
    const { note, bend } = fretAndBend(62, 7.5, 2);
    assert.equal(note, 70); // rounds to 8
    // 7.5 is 0.5 below note 70, so bend should be negative
    // offset = 62 + 7.5 - 70 = -0.5, clamped / 2 * 8191 = -2048
    assert.ok(bend < 8192, "bend should be below center");
  });

  it("clamps bend within range", () => {
    const { bend } = fretAndBend(62, 7.0, 2);
    assert.ok(bend >= 0 && bend <= 16383);
  });

  it("handles fret 0", () => {
    const { note, bend } = fretAndBend(62, 0, 2);
    assert.equal(note, 62);
    assert.equal(bend, 8192);
  });
});

describe("midiNoteToName", () => {
  it("converts known notes", () => {
    assert.equal(midiNoteToName(60), "C4");
    assert.equal(midiNoteToName(62), "D4");
    assert.equal(midiNoteToName(69), "A4");
    assert.equal(midiNoteToName(38), "D2");
  });
});

describe("TUNINGS", () => {
  it("has Open D with 6 strings", () => {
    assert.equal(TUNINGS["Open D"].length, 6);
    assert.equal(TUNINGS["Open D"][0], 62);
  });

  it("has multiple presets", () => {
    assert.ok(Object.keys(TUNINGS).length >= 4);
  });
});
