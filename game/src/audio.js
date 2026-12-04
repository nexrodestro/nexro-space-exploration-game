// Starlight Surveyor — synthesized sound: no audio files, every effect is built
// from WebAudio oscillators and noise at play time. The context starts on the
// first user gesture; M mutes everything.

export function createAudio() {
  let ctx = null;
  let muted = false;
  let thrustNodes = null;

  function ensure() {
    if (ctx) return ctx;
    try {
      const AudioContextClass = window.AudioContext || window.webkitAudioContext;
      if (!AudioContextClass) return null;
      ctx = new AudioContextClass();
    } catch {
      return null;
    }
    return ctx;
  }

  function tone(freq, dur, type, gain, slideTo) {
    if (muted) return;
    const ac = ensure();
    if (!ac) return;
    if (ac.state === 'suspended') ac.resume().catch(() => {});
    const osc = ac.createOscillator();
    const amp = ac.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, ac.currentTime);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, ac.currentTime + dur);
    amp.gain.setValueAtTime(gain, ac.currentTime);
    amp.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + dur);
    osc.connect(amp);
    amp.connect(ac.destination);
    osc.start();
    osc.stop(ac.currentTime + dur);
  }

  function noise(dur, gain, filterFreq) {
    if (muted) return;
    const ac = ensure();
    if (!ac) return;
    if (ac.state === 'suspended') ac.resume().catch(() => {});
    const len = Math.floor(ac.sampleRate * dur);
    const buffer = ac.createBuffer(1, len, ac.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ac.createBufferSource();
    src.buffer = buffer;
    const filter = ac.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = filterFreq;
    const amp = ac.createGain();
    amp.gain.value = gain;
    src.connect(filter);
    filter.connect(amp);
    amp.connect(ac.destination);
    src.start();
  }

  return {
    unlock() {
      ensure();
    },
    toggleMute() {
      muted = !muted;
      if (muted) this.setThrust(false);
      return muted;
    },
    get muted() {
      return muted;
    },
    /** A soft engine hum while thrusting; call every frame with the thrust state. */
    setThrust(on) {
      if (muted) on = false;
      const ac = ensure();
      if (!ac) return;
      if (on && !thrustNodes) {
        const osc = ac.createOscillator();
        const amp = ac.createGain();
        osc.type = 'sawtooth';
        osc.frequency.value = 52;
        amp.gain.value = 0.035;
        const filter = ac.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.value = 320;
        osc.connect(filter);
        filter.connect(amp);
        amp.connect(ac.destination);
        osc.start();
        thrustNodes = { osc, amp };
      } else if (!on && thrustNodes) {
        try {
          thrustNodes.amp.gain.setValueAtTime(0.0001, ac.currentTime);
          thrustNodes.osc.stop(ac.currentTime + 0.08);
        } catch {
          // The nodes were already stopped.
        }
        thrustNodes = null;
      }
    },
    scanTick() {
      tone(1180, 0.07, 'sine', 0.08);
    },
    survey() {
      tone(523, 0.16, 'sine', 0.12);
      setTimeout(() => tone(784, 0.2, 'sine', 0.12), 110);
      setTimeout(() => tone(1046, 0.28, 'sine', 0.12), 230);
    },
    collect() {
      tone(880, 0.08, 'triangle', 0.07, 1320);
    },
    depleted() {
      tone(660, 0.12, 'triangle', 0.1);
      setTimeout(() => tone(990, 0.16, 'triangle', 0.1), 100);
    },
    hit() {
      noise(0.22, 0.25, 900);
      tone(140, 0.25, 'square', 0.12, 60);
    },
    complete() {
      const notes = [523, 659, 784, 1046, 1318];
      notes.forEach((n, i) => setTimeout(() => tone(n, 0.35, 'sine', 0.12), i * 140));
    },
    fail() {
      tone(330, 0.5, 'sawtooth', 0.1, 110);
      setTimeout(() => tone(220, 0.7, 'sawtooth', 0.1, 70), 300);
    },
    click() {
      tone(700, 0.05, 'sine', 0.06);
    },
  };
}
