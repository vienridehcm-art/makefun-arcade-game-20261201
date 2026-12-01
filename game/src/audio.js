// Synthesised sound only: every effect is an oscillator or a burst of filtered noise
// through the Web Audio API. No audio files, no network. The context is created lazily
// on the first user gesture (browsers block audio before one) and `M` toggles mute.

const MASTER_GAIN = 0.16;
const BEAT_INTERVAL = 0.46;

export function createAudio() {
  let context = null;
  let master = null;
  let muted = false;
  let beatTimer = 0;
  let beatStep = 0;

  function ensure() {
    if (context) return true;
    try {
      const AudioContext = window.AudioContext ?? window.webkitAudioContext;
      if (!AudioContext) return false;
      context = new AudioContext();
      master = context.createGain();
      master.gain.value = muted ? 0 : MASTER_GAIN;
      master.connect(context.destination);
    } catch {
      return false;
    }
    return true;
  }

  /** Resume (and create) the context from a user gesture. */
  function unlock() {
    if (ensure() && context.state === 'suspended') context.resume().catch(() => {});
  }

  function tone({ type = 'square', from = 440, to = null, seconds = 0.1, gain = 0.5, delay = 0 }) {
    if (!ensure() || muted) return;
    const start = context.currentTime + delay;
    const osc = context.createOscillator();
    const amp = context.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(from, start);
    if (to !== null) osc.frequency.exponentialRampToValueAtTime(Math.max(1, to), start + seconds);
    amp.gain.setValueAtTime(gain, start);
    amp.gain.exponentialRampToValueAtTime(0.001, start + seconds);
    osc.connect(amp).connect(master);
    osc.start(start);
    osc.stop(start + seconds + 0.02);
  }

  function noise({ seconds = 0.2, gain = 0.5, frequency = 1200, delay = 0 }) {
    if (!ensure() || muted) return;
    const start = context.currentTime + delay;
    const length = Math.max(1, Math.floor(context.sampleRate * seconds));
    const buffer = context.createBuffer(1, length, context.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
    const source = context.createBufferSource();
    source.buffer = buffer;
    const filter = context.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = frequency;
    const amp = context.createGain();
    amp.gain.setValueAtTime(gain, start);
    amp.gain.exponentialRampToValueAtTime(0.001, start + seconds);
    source.connect(filter).connect(amp).connect(master);
    source.start(start);
  }

  return {
    unlock,
    toggleMute() {
      muted = !muted;
      if (master) master.gain.value = muted ? 0 : MASTER_GAIN;
      return muted;
    },
    isMuted() {
      return muted;
    },
    shoot() {
      tone({ type: 'square', from: 920, to: 420, seconds: 0.07, gain: 0.22 });
    },
    enemyShoot() {
      tone({ type: 'sawtooth', from: 300, to: 180, seconds: 0.09, gain: 0.12 });
    },
    enemyDie(combo) {
      const lift = Math.min(combo, 8) * 40;
      noise({ seconds: 0.18, gain: 0.4, frequency: 2400 });
      tone({ type: 'sawtooth', from: 320 + lift, to: 60, seconds: 0.18, gain: 0.3 });
    },
    playerHit() {
      noise({ seconds: 0.35, gain: 0.6, frequency: 900 });
      tone({ type: 'sawtooth', from: 160, to: 38, seconds: 0.35, gain: 0.5 });
    },
    shieldBreak() {
      tone({ type: 'triangle', from: 700, to: 140, seconds: 0.2, gain: 0.4 });
      noise({ seconds: 0.12, gain: 0.3, frequency: 3200 });
    },
    powerup() {
      tone({ type: 'triangle', from: 523, seconds: 0.09, gain: 0.35 });
      tone({ type: 'triangle', from: 659, seconds: 0.09, gain: 0.35, delay: 0.08 });
      tone({ type: 'triangle', from: 784, seconds: 0.14, gain: 0.35, delay: 0.16 });
    },
    extraLife() {
      tone({ type: 'triangle', from: 659, seconds: 0.1, gain: 0.35 });
      tone({ type: 'triangle', from: 880, seconds: 0.16, gain: 0.35, delay: 0.09 });
    },
    waveStart() {
      tone({ type: 'triangle', from: 262, seconds: 0.1, gain: 0.3 });
      tone({ type: 'triangle', from: 392, seconds: 0.1, gain: 0.3, delay: 0.09 });
      tone({ type: 'triangle', from: 523, seconds: 0.18, gain: 0.32, delay: 0.18 });
    },
    waveClear() {
      tone({ type: 'triangle', from: 523, seconds: 0.09, gain: 0.3 });
      tone({ type: 'triangle', from: 784, seconds: 0.16, gain: 0.3, delay: 0.08 });
    },
    gameOver() {
      tone({ type: 'sawtooth', from: 392, seconds: 0.22, gain: 0.3 });
      tone({ type: 'sawtooth', from: 311, seconds: 0.22, gain: 0.3, delay: 0.2 });
      tone({ type: 'sawtooth', from: 233, seconds: 0.4, gain: 0.32, delay: 0.4 });
    },
    /** A quiet bass pulse that keeps time while a wave is running. */
    tick(dt, playing) {
      if (!playing || !ensure() || muted) return;
      beatTimer -= dt;
      if (beatTimer > 0) return;
      beatTimer = BEAT_INTERVAL;
      beatStep += 1;
      const root = beatStep % 8 === 0 ? 98 : beatStep % 4 === 0 ? 110 : 82.4;
      tone({ type: 'triangle', from: root, seconds: 0.22, gain: 0.14 });
    },
  };
}
