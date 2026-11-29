// Tumbleworks sound: every effect is synthesised with WebAudio — no audio
// files, no network. The context starts on the first user gesture.
export function createSound() {
  let ctx = null;
  let muted = false;

  function ensure() {
    if (!ctx) {
      try {
        const AC = window.AudioContext ?? window.webkitAudioContext;
        ctx = new AC();
      } catch {
        ctx = null;
      }
    }
    if (ctx && ctx.state === 'suspended') ctx.resume().catch(() => {});
    return ctx;
  }

  function tone(freq, dur, type, gain, slideTo) {
    const ac = ensure();
    if (!ac || muted) return;
    const osc = ac.createOscillator();
    const g = ac.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, ac.currentTime);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, ac.currentTime + dur);
    g.gain.setValueAtTime(gain, ac.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + dur);
    osc.connect(g);
    g.connect(ac.destination);
    osc.start();
    osc.stop(ac.currentTime + dur);
  }

  function noise(dur, gain, lowpass) {
    const ac = ensure();
    if (!ac || muted) return;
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
    g.gain.setValueAtTime(gain, ac.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + dur);
    src.connect(filter);
    filter.connect(g);
    g.connect(ac.destination);
    src.start();
  }

  return {
    unlock() {
      ensure();
    },
    setMuted(value) {
      muted = value;
    },
    isMuted() {
      return muted;
    },
    playEvent(event) {
      if (muted) return;
      if (event.type === 'thud') {
        tone(90 + event.strength * 40, 0.09, 'sine', 0.12 * event.strength, 55);
      } else if (event.type === 'break') {
        noise(0.16, 0.22, 1800);
        tone(320, 0.08, 'square', 0.05, 140);
      } else if (event.type === 'explode') {
        noise(0.5, 0.4, 900);
        tone(70, 0.45, 'sine', 0.35, 32);
      } else if (event.type === 'pop') {
        tone(600, 0.08, 'sine', 0.15, 1200);
      } else if (event.type === 'win') {
        tone(523, 0.14, 'triangle', 0.18);
        setTimeout(() => tone(659, 0.14, 'triangle', 0.18), 130);
        setTimeout(() => tone(784, 0.28, 'triangle', 0.2), 260);
      }
    },
    click() {
      tone(440, 0.05, 'triangle', 0.08);
    },
  };
}
