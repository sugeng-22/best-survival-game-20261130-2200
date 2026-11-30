// Synthesized sound effects with plain WebAudio: no audio files, nothing fetched.
// The context is created on the first user gesture (browsers require it) and every
// effect is a short oscillator or filtered-noise burst.

export function createAudio() {
  let ctx = null;
  let master = null;
  let noiseBuffer = null;

  function ensure() {
    if (ctx) {
      if (ctx.state === 'suspended') ctx.resume().catch(() => {});
      return ctx;
    }
    try {
      const AudioContext = window.AudioContext ?? window.webkitAudioContext;
      if (!AudioContext) return null;
      ctx = new AudioContext();
      master = ctx.createGain();
      master.gain.value = 0.16;
      master.connect(ctx.destination);
      const length = Math.floor(ctx.sampleRate * 0.25);
      noiseBuffer = ctx.createBuffer(1, length, ctx.sampleRate);
      const data = noiseBuffer.getChannelData(0);
      for (let i = 0; i < length; i += 1) data[i] = Math.random() * 2 - 1;
    } catch {
      ctx = null;
    }
    return ctx;
  }

  function tone({ type = 'sine', from = 440, to = null, seconds = 0.12, delay = 0, volume = 1 }) {
    if (!ensure()) return;
    const start = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(from, start);
    if (to !== null) osc.frequency.exponentialRampToValueAtTime(Math.max(1, to), start + seconds);
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(volume, start + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + seconds);
    osc.connect(gain).connect(master);
    osc.start(start);
    osc.stop(start + seconds + 0.02);
  }

  function noise({ seconds = 0.08, delay = 0, volume = 1, lowpass = 1200 }) {
    if (!ensure()) return;
    const start = ctx.currentTime + delay;
    const source = ctx.createBufferSource();
    source.buffer = noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = lowpass;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(volume, start);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + seconds);
    source.connect(filter).connect(gain).connect(master);
    source.start(start);
    source.stop(start + seconds + 0.02);
  }

  return {
    /** Call from any real gesture so the context is allowed to start. */
    unlock() {
      ensure();
    },
    chop() {
      noise({ seconds: 0.07, volume: 0.9, lowpass: 900 });
      tone({ type: 'square', from: 170, to: 90, seconds: 0.08, volume: 0.5 });
    },
    mine() {
      noise({ seconds: 0.06, volume: 0.8, lowpass: 2400 });
      tone({ type: 'triangle', from: 620, to: 340, seconds: 0.07, volume: 0.4 });
    },
    pickup() {
      tone({ type: 'sine', from: 520, to: 780, seconds: 0.09, volume: 0.6 });
    },
    eat() {
      tone({ type: 'sine', from: 300, to: 420, seconds: 0.08, volume: 0.7 });
      tone({ type: 'sine', from: 420, to: 560, seconds: 0.09, delay: 0.09, volume: 0.6 });
    },
    hurt() {
      tone({ type: 'sawtooth', from: 220, to: 70, seconds: 0.22, volume: 0.8 });
      noise({ seconds: 0.12, volume: 0.5, lowpass: 700 });
    },
    craft() {
      tone({ type: 'triangle', from: 392, seconds: 0.1, volume: 0.6 });
      tone({ type: 'triangle', from: 523, seconds: 0.1, delay: 0.09, volume: 0.6 });
      tone({ type: 'triangle', from: 659, seconds: 0.16, delay: 0.18, volume: 0.6 });
    },
    denied() {
      tone({ type: 'square', from: 180, to: 140, seconds: 0.12, volume: 0.45 });
    },
    swing() {
      noise({ seconds: 0.1, volume: 0.4, lowpass: 3000 });
    },
    wolfHit() {
      tone({ type: 'sawtooth', from: 160, to: 60, seconds: 0.14, volume: 0.7 });
      noise({ seconds: 0.1, volume: 0.5, lowpass: 800 });
    },
    wolfDie() {
      tone({ type: 'sawtooth', from: 320, to: 50, seconds: 0.35, volume: 0.7 });
    },
    howl() {
      tone({ type: 'sine', from: 480, to: 760, seconds: 0.9, volume: 0.28 });
      tone({ type: 'sine', from: 480, to: 700, seconds: 0.9, delay: 0.15, volume: 0.2 });
    },
    nightfall() {
      tone({ type: 'sine', from: 330, to: 220, seconds: 0.5, volume: 0.35 });
      tone({ type: 'sine', from: 220, to: 165, seconds: 0.6, delay: 0.4, volume: 0.3 });
    },
    dawn() {
      tone({ type: 'triangle', from: 262, seconds: 0.12, volume: 0.4 });
      tone({ type: 'triangle', from: 330, seconds: 0.12, delay: 0.11, volume: 0.4 });
      tone({ type: 'triangle', from: 392, seconds: 0.2, delay: 0.22, volume: 0.45 });
    },
    gameOver() {
      tone({ type: 'triangle', from: 392, to: 370, seconds: 0.3, volume: 0.5 });
      tone({ type: 'triangle', from: 311, to: 294, seconds: 0.35, delay: 0.28, volume: 0.5 });
      tone({ type: 'triangle', from: 262, to: 196, seconds: 0.6, delay: 0.6, volume: 0.5 });
    },
    cricket() {
      tone({ type: 'sine', from: 4200, seconds: 0.05, volume: 0.12 });
      tone({ type: 'sine', from: 4200, seconds: 0.05, delay: 0.08, volume: 0.1 });
      tone({ type: 'sine', from: 3800, seconds: 0.05, delay: 0.16, volume: 0.1 });
    },
  };
}
