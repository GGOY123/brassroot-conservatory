// All sound is synthesized with WebAudio: no audio files, no network.
// The context starts on the first user gesture, as browsers require.

let context = null;
let muted = false;

export function ensureAudio() {
  if (!context) {
    const AudioCtor = window.AudioContext || window.webkitAudioContext;
    if (AudioCtor) context = new AudioCtor();
  }
  if (context && context.state === 'suspended') context.resume();
  return context;
}

export function setMuted(value) { muted = value; }
export function isMuted() { return muted; }

function tone({ freq, endFreq, type = 'sine', seconds = 0.15, gain = 0.12, delay = 0 }) {
  if (muted || !context) return;
  const start = context.currentTime + delay;
  const osc = context.createOscillator();
  const amp = context.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, start);
  if (endFreq) osc.frequency.exponentialRampToValueAtTime(endFreq, start + seconds);
  amp.gain.setValueAtTime(gain, start);
  amp.gain.exponentialRampToValueAtTime(0.0001, start + seconds);
  osc.connect(amp).connect(context.destination);
  osc.start(start);
  osc.stop(start + seconds + 0.02);
}

function noiseBurst({ seconds = 0.08, gain = 0.08, delay = 0, lowpass = 1200 }) {
  if (muted || !context) return;
  const start = context.currentTime + delay;
  const length = Math.max(1, Math.floor(context.sampleRate * seconds));
  const buffer = context.createBuffer(1, length, context.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
  const source = context.createBufferSource();
  source.buffer = buffer;
  const filter = context.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = lowpass;
  const amp = context.createGain();
  amp.gain.value = gain;
  source.connect(filter).connect(amp).connect(context.destination);
  source.start(start);
}

export const sounds = {
  step() { noiseBurst({ seconds: 0.045, gain: 0.025, lowpass: 700 }); },
  bump() { tone({ freq: 120, endFreq: 70, type: 'triangle', seconds: 0.09, gain: 0.07 }); },
  seed() {
    tone({ freq: 880, seconds: 0.18, gain: 0.1 });
    tone({ freq: 1318, seconds: 0.24, gain: 0.09, delay: 0.07 });
    tone({ freq: 1760, seconds: 0.3, gain: 0.06, delay: 0.14 });
  },
  shears() {
    noiseBurst({ seconds: 0.06, gain: 0.1, lowpass: 3200 });
    noiseBurst({ seconds: 0.06, gain: 0.1, lowpass: 3200, delay: 0.09 });
    tone({ freq: 1560, seconds: 0.12, gain: 0.05, delay: 0.05 });
  },
  snip() {
    noiseBurst({ seconds: 0.07, gain: 0.14, lowpass: 2600 });
    tone({ freq: 520, endFreq: 240, type: 'triangle', seconds: 0.16, gain: 0.08, delay: 0.03 });
  },
  thorn() {
    tone({ freq: 340, endFreq: 140, type: 'sawtooth', seconds: 0.22, gain: 0.07 });
    noiseBurst({ seconds: 0.12, gain: 0.06, lowpass: 1800 });
  },
  gateOpen() {
    tone({ freq: 196, endFreq: 392, type: 'triangle', seconds: 0.55, gain: 0.1 });
    tone({ freq: 587, seconds: 0.4, gain: 0.07, delay: 0.18 });
    noiseBurst({ seconds: 0.4, gain: 0.03, lowpass: 500 });
  },
  gateCreak() { tone({ freq: 90, endFreq: 130, type: 'sawtooth', seconds: 0.3, gain: 0.025 }); },
  locked() { tone({ freq: 220, endFreq: 185, type: 'square', seconds: 0.14, gain: 0.04 }); },
  deadEnd() { tone({ freq: 392, endFreq: 330, type: 'triangle', seconds: 0.18, gain: 0.05 }); },
  win() {
    [523, 659, 784, 1046, 1318].forEach((freq, i) =>
      tone({ freq, seconds: 0.42, gain: 0.1, delay: i * 0.13 }));
    noiseBurst({ seconds: 0.6, gain: 0.025, lowpass: 4000, delay: 0.2 });
  },
};
