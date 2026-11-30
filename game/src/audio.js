// All sound is synthesised with WebAudio: no audio files, no network.
// Each effect is a short oscillator/noise gesture; the context is created on
// the first user gesture, so the page stays silent until the player acts.

export function createAudio() {
  let context = null;
  let master = null;

  function ensure() {
    if (context) {
      if (context.state === 'suspended') context.resume();
      return true;
    }
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      context = new AudioContext();
      master = context.createGain();
      master.gain.value = 0.22;
      master.connect(context.destination);
      return true;
    } catch {
      return false;
    }
  }

  function tone(freq, dur, type, vol, slideTo) {
    if (!ensure()) return;
    const t0 = context.currentTime;
    const osc = context.createOscillator();
    const gain = context.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    osc.connect(gain);
    gain.connect(master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  function noise(dur, vol, lowFreq) {
    if (!ensure()) return;
    const t0 = context.currentTime;
    const len = Math.max(1, Math.floor(context.sampleRate * dur));
    const buffer = context.createBuffer(1, len, context.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const source = context.createBufferSource();
    source.buffer = buffer;
    const filter = context.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = lowFreq;
    const gain = context.createGain();
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    source.connect(filter);
    filter.connect(gain);
    gain.connect(master);
    source.start(t0);
  }

  return {
    unlock() { ensure(); },
    click() { tone(660, 0.07, 'triangle', 0.5); },
    chop() { noise(0.09, 0.8, 900); tone(140, 0.08, 'square', 0.25, 70); },
    pickup() { tone(520, 0.09, 'sine', 0.5, 780); },
    eat() { tone(300, 0.12, 'sine', 0.5, 520); tone(420, 0.1, 'sine', 0.35, 640); },
    build() { tone(220, 0.1, 'triangle', 0.5); tone(330, 0.12, 'triangle', 0.5); tone(440, 0.18, 'triangle', 0.5); },
    fire() { noise(0.5, 0.35, 500); tone(90, 0.4, 'sine', 0.3, 55); },
    hurt() { tone(180, 0.25, 'sawtooth', 0.55, 70); noise(0.15, 0.4, 600); },
    growl() { tone(95, 0.7, 'sawtooth', 0.4, 55); tone(70, 0.7, 'square', 0.22, 45); },
    dawn() { tone(392, 0.25, 'sine', 0.4); tone(523, 0.3, 'sine', 0.4); tone(659, 0.45, 'sine', 0.35); },
    sleep() { tone(330, 0.4, 'sine', 0.3, 262); tone(262, 0.6, 'sine', 0.28, 196); },
    denied() { tone(160, 0.15, 'square', 0.35, 120); },
  };
}
