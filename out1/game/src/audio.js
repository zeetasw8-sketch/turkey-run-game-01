// Sound, all synthesized with Web Audio — no audio files, nothing over the network.
// A tiny helper that plays short blips; the game calls the named sounds. M toggles mute.

export function createAudio() {
  let ctx = null;
  let muted = false;

  function ensure() {
    if (!ctx) {
      try {
        ctx = new (window.AudioContext || window.webkitAudioContext)();
      } catch {
        ctx = null;
      }
    }
    if (ctx && ctx.state === 'suspended') ctx.resume();
    return ctx;
  }

  function tone(freq, dur, type, vol, when = 0, slideTo = 0) {
    const ac = ensure();
    if (!ac || muted) return;
    const t0 = ac.currentTime + when;
    const osc = ac.createOscillator();
    const gain = ac.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    osc.connect(gain);
    gain.connect(ac.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  return {
    toggleMute() {
      muted = !muted;
      return muted;
    },
    isMuted() {
      return muted;
    },
    /** The turkey's gobble: three quick low clucks. */
    gobble() {
      tone(320, 0.09, 'square', 0.12, 0, 180);
      tone(300, 0.09, 'square', 0.12, 0.11, 170);
      tone(340, 0.12, 'square', 0.14, 0.22, 200);
    },
    /** Corn pickup: a bright two-note chirp. */
    corn(golden) {
      tone(golden ? 880 : 660, 0.08, 'sine', 0.14, 0, golden ? 1320 : 880);
      tone(golden ? 1320 : 990, 0.1, 'sine', 0.12, 0.07);
    },
    /** A whoosh for the dash. */
    dash() {
      tone(500, 0.16, 'sawtooth', 0.07, 0, 1400);
    },
    /** A knife whizzing past. */
    whizz() {
      tone(1400, 0.18, 'sine', 0.05, 0, 500);
    },
    /** Getting hit: a low thud. */
    hit() {
      tone(160, 0.22, 'sawtooth', 0.2, 0, 60);
      tone(90, 0.3, 'triangle', 0.18, 0.05, 45);
    },
    /** The farmer spots the turkey: a sharp warning. */
    spotted() {
      tone(520, 0.1, 'square', 0.1);
      tone(780, 0.12, 'square', 0.1, 0.1);
    },
    /** Stage clear: a rising arpeggio. */
    stageClear() {
      [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.14, 'sine', 0.13, i * 0.09));
    },
    /** Escaped: a little fanfare. */
    escaped() {
      [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, 0.18, 'triangle', 0.14, i * 0.11));
      tone(1047, 0.5, 'sine', 0.1, 0.6);
    },
    /** Caught: a sad descending line. */
    caught() {
      [392, 330, 262, 196].forEach((f, i) => tone(f, 0.25, 'triangle', 0.13, i * 0.16));
    },
  };
}
