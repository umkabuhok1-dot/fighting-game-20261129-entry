// Synthesised sound effects: no audio files, everything is a WebAudio
// oscillator or noise burst built at run time. The context starts on the
// first key press or click, so browsers never block it.
export function createAudio() {
  let ctx = null;
  let muted = false;

  function ensure() {
    if (ctx) return ctx;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
    } catch {
      return null;
    }
    return ctx;
  }

  function tone(freq, dur, type, gain, slideTo) {
    const ac = ensure();
    if (!ac || muted) return;
    try {
      const osc = ac.createOscillator();
      const g = ac.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, ac.currentTime);
      if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, ac.currentTime + dur);
      g.gain.setValueAtTime(gain, ac.currentTime);
      g.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + dur);
      osc.connect(g).connect(ac.destination);
      osc.start();
      osc.stop(ac.currentTime + dur);
    } catch {
      // Audio is decoration; a failure never stops the game.
    }
  }

  function noise(dur, gain, lowpass) {
    const ac = ensure();
    if (!ac || muted) return;
    try {
      const len = Math.floor(ac.sampleRate * dur);
      const buffer = ac.createBuffer(1, len, ac.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
      const src = ac.createBufferSource();
      src.buffer = buffer;
      const filter = ac.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = lowpass;
      const g = ac.createGain();
      g.gain.value = gain;
      src.connect(filter).connect(g).connect(ac.destination);
      src.start();
    } catch {
      // Audio is decoration; a failure never stops the game.
    }
  }

  return {
    unlock() {
      const ac = ensure();
      if (ac && ac.state === 'suspended') ac.resume().catch(() => {});
    },
    toggleMute() {
      muted = !muted;
      return muted;
    },
    punch() { noise(0.09, 0.5, 900); tone(140, 0.1, 'sine', 0.5, 60); },
    heavy() { noise(0.16, 0.6, 600); tone(100, 0.18, 'sine', 0.6, 45); },
    block() { tone(1200, 0.06, 'square', 0.12, 900); noise(0.05, 0.2, 4000); },
    whoosh() { noise(0.12, 0.25, 2500); },
    special() { tone(220, 0.3, 'sawtooth', 0.25, 880); noise(0.25, 0.3, 3000); },
    ko() { noise(0.5, 0.7, 400); tone(70, 0.5, 'sine', 0.7, 30); },
    bell() { tone(880, 0.4, 'sine', 0.3); tone(1320, 0.5, 'sine', 0.15); },
    select() { tone(660, 0.07, 'square', 0.15); },
    confirm() { tone(523, 0.08, 'square', 0.18); tone(784, 0.12, 'square', 0.18); },
  };
}
