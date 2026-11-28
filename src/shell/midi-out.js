/** Web MIDI output: note on/off, pitch bend, channel management. */

export function create() {
  let midiAccess = null;
  let output = null;

  async function init() {
    if (!navigator.requestMIDIAccess) return false;
    try {
      midiAccess = await navigator.requestMIDIAccess({ sysex: false });
      selectFirstOutput();
      return true;
    } catch {
      return false;
    }
  }

  function selectFirstOutput() {
    if (!midiAccess) return;
    for (const out of midiAccess.outputs.values()) {
      output = out;
      break;
    }
  }

  function selectOutput(id) {
    if (!midiAccess) return;
    output = midiAccess.outputs.get(id) || null;
  }

  function getOutputs() {
    if (!midiAccess) return [];
    const list = [];
    for (const [id, out] of midiAccess.outputs) {
      list.push({ id, name: out.name });
    }
    return list;
  }

  function send(effect) {
    if (!output) return;
    const ch = effect.channel & 0x0f;

    switch (effect.type) {
      case "noteOn":
        output.send([0x90 | ch, effect.note, effect.velocity]);
        break;
      case "noteOff":
        // Reset pitch bend to center before note off
        output.send([0xe0 | ch, 0x00, 0x40]); // 8192 = center
        output.send([0x80 | ch, effect.note, 0]);
        break;
      case "pitchBend": {
        const lsb = effect.bend & 0x7f;
        const msb = (effect.bend >> 7) & 0x7f;
        output.send([0xe0 | ch, lsb, msb]);
        break;
      }
    }
  }

  function isAvailable() {
    return output !== null;
  }

  return { init, send, isAvailable, getOutputs, selectOutput };
}
