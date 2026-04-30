// Generates two placeholder WAV clips for local development:
//   1. A pad-like sustained chord (good for EQ shaping practice)
//   2. A simple kick + hat drum loop (good for compression practice)
//
// Run: node scripts/generate-placeholder-clips.mjs
// Output: public/clips/*.wav

import fs from 'node:fs';
import path from 'node:path';

const SR = 44100;
const OUT_DIR = 'public/clips';

function writeWav(filename, samples) {
  const buf = Buffer.alloc(44 + samples.length * 2);
  buf.write('RIFF', 0);
  buf.writeUInt32LE(36 + samples.length * 2, 4);
  buf.write('WAVE', 8);
  buf.write('fmt ', 12);
  buf.writeUInt32LE(16, 16);
  buf.writeUInt16LE(1, 20);
  buf.writeUInt16LE(1, 22);
  buf.writeUInt32LE(SR, 24);
  buf.writeUInt32LE(SR * 2, 28);
  buf.writeUInt16LE(2, 32);
  buf.writeUInt16LE(16, 34);
  buf.write('data', 36);
  buf.writeUInt32LE(samples.length * 2, 40);
  for (let i = 0; i < samples.length; i++) {
    const s = Math.max(-1, Math.min(1, samples[i]));
    buf.writeInt16LE(Math.round(s * 30000), 44 + i * 2);
  }
  fs.mkdirSync(OUT_DIR, { recursive: true });
  fs.writeFileSync(path.join(OUT_DIR, filename), buf);
  console.log(`wrote ${filename}: ${samples.length / SR}s`);
}

// 1) Synth-pad-like sustained chord (Cmaj7-ish): 6 seconds.
{
  const dur = 6;
  const N = SR * dur;
  const out = new Float32Array(N);
  const partials = [
    { f: 130.81, a: 0.20 },
    { f: 164.81, a: 0.18 },
    { f: 196.00, a: 0.18 },
    { f: 246.94, a: 0.16 },
    { f: 261.63, a: 0.10 },
  ];
  for (let i = 0; i < N; i++) {
    let s = 0;
    const t = i / SR;
    for (const p of partials) {
      const detune = 1 + 0.0008 * Math.sin(2 * Math.PI * 0.4 * t + p.f);
      s += p.a * Math.sin(2 * Math.PI * p.f * detune * t);
      s += p.a * 0.3 * Math.sin(2 * Math.PI * p.f * 2 * detune * t);
    }
    const fade = Math.min(1, t / 0.1, (dur - t) / 0.1);
    out[i] = s * 0.4 * fade;
  }
  writeWav('synth-pad-1.wav', out);
}

// 2) Kick + hat drum loop, 4 bars at 100 BPM = 9.6 seconds.
{
  const bpm = 100;
  const beats = 16;
  const beatSec = 60 / bpm;
  const dur = beats * beatSec;
  const N = Math.floor(SR * dur);
  const out = new Float32Array(N);

  function addKick(at) {
    const start = Math.floor(at * SR);
    const len = Math.floor(0.25 * SR);
    for (let i = 0; i < len && start + i < N; i++) {
      const t = i / SR;
      const env = Math.exp(-t * 18);
      const pitch = 60 * Math.exp(-t * 25) + 30;
      const s = Math.sin(2 * Math.PI * pitch * t) * env * 0.9;
      out[start + i] += s;
    }
  }

  function addHat(at, accent = false) {
    const start = Math.floor(at * SR);
    const len = Math.floor(0.05 * SR);
    for (let i = 0; i < len && start + i < N; i++) {
      const t = i / SR;
      const env = Math.exp(-t * 80);
      const noise = (Math.random() * 2 - 1);
      out[start + i] += noise * env * (accent ? 0.30 : 0.18);
    }
  }

  for (let b = 0; b < beats; b++) {
    const at = b * beatSec;
    if (b % 4 === 0) addKick(at);
    if (b % 4 === 2) addKick(at);
    addHat(at, b % 4 === 0);
    addHat(at + beatSec / 2);
  }

  writeWav('drum-loop-1.wav', out);
}
