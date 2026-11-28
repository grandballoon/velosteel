/** Web Audio fallback synth for development/testing. */

export function create() {
  let audioCtx = null;
  let ready = false;
  /** Map<channel, { osc, gain }> — one voice per string/channel. */
  const voices = new Map();
  /** Effects queued while context is resuming. */
  let pending = [];

  function ensureContext() {
    if (!audioCtx) {
      audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    }
    if (!ready) {
      if (audioCtx.state === "running") {
        ready = true;
      } else {
        audioCtx.resume().then(() => {
          ready = true;
          // Flush any effects that arrived while resuming
          for (const eff of pending) sendImmediate(eff);
          pending = [];
        });
      }
    }
  }

  function send(effect) {
    ensureContext();
    if (!ready) {
      pending.push(effect);
      return;
    }
    sendImmediate(effect);
  }

  function sendImmediate(effect) {
    const ch = effect.channel;

    switch (effect.type) {
      case "noteOn": {
        // Kill existing voice on this channel
        stopVoice(ch);

        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        osc.type = "sawtooth";
        osc.frequency.value = midiToFreq(effect.note);
        gain.gain.value = 0;
        osc.connect(gain);
        gain.connect(audioCtx.destination);
        osc.start();

        // Attack envelope
        gain.gain.setTargetAtTime(
          effect.velocity / 127 * 0.3,
          audioCtx.currentTime,
          0.01
        );

        voices.set(ch, { osc, gain, baseNote: effect.note });
        break;
      }

      case "noteOff": {
        const voice = voices.get(ch);
        if (!voice) break;
        // Release envelope
        voice.gain.gain.setTargetAtTime(0, audioCtx.currentTime, 0.05);
        const oscRef = voice.osc;
        setTimeout(() => {
          try { oscRef.stop(); } catch {}
        }, 300);
        voices.delete(ch);
        break;
      }

      case "pitchBend": {
        const voice = voices.get(ch);
        if (!voice) break;
        // Convert 14-bit bend (0..16383, center 8192) to semitone offset
        // assuming bend range of 2 semitones
        const semitones = ((effect.bend - 8192) / 8192) * 2;
        const freq = midiToFreq(voice.baseNote + semitones);
        voice.osc.frequency.setTargetAtTime(freq, audioCtx.currentTime, 0.005);
        break;
      }
    }
  }

  function stopVoice(ch) {
    const voice = voices.get(ch);
    if (!voice) return;
    try {
      voice.gain.gain.cancelScheduledValues(0);
      voice.gain.gain.value = 0;
      voice.osc.stop();
    } catch {}
    voices.delete(ch);
  }

  function isAvailable() {
    return typeof AudioContext !== "undefined";
  }

  return { send, isAvailable };
}

function midiToFreq(note) {
  return 440 * Math.pow(2, (note - 69) / 12);
}
