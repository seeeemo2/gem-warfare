import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawn } from 'node:child_process';
import ffmpeg from 'ffmpeg-static';

const SAMPLE_RATE = 44100;
const BPM = 92;
const BEAT_DURATION = 60 / BPM;
const BAR_BEATS = 4;
const BAR_DURATION = BAR_BEATS * BEAT_DURATION;
const TARGET_DURATION = 42; // seconds
const TOTAL_SAMPLES = Math.floor(SAMPLE_RATE * TARGET_DURATION);

const progression = [
  { name: 'Cmaj7', midi: [60, 64, 67, 71], bass: 48 },
  { name: 'Am9', midi: [57, 60, 64, 69], bass: 45 },
  { name: 'Fmaj7', midi: [53, 57, 60, 64], bass: 41 },
  { name: 'Gsus4', midi: [55, 60, 62, 67], bass: 43 },
];

const bellMelody = [72, 74, 76, 77, 76, 74, 72, 69];
const marimbaPattern = [60, 64, 67, 64, 62, 65, 69, 65];

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const outputMp3 = path.resolve(__dirname, '../relaxing_match3_music.mp3');
const tempWav = path.resolve(__dirname, '../relaxing_match3_music.wav');

function midiToFreq(midi) {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

function softClamp(value) {
  return Math.max(-1, Math.min(1, value));
}

function lfo(t, rate, depth = 1, phase = 0) {
  return Math.sin(2 * Math.PI * rate * t + phase) * depth;
}

function envelope(t, attack, release, length) {
  if (t < 0) return 0;
  if (t < attack) {
    return t / attack;
  }
  const tail = Math.max(0, 1 - (t - attack) / Math.max(0.0001, release));
  const life = Math.max(0, 1 - t / length);
  return Math.min(1, tail) * life;
}

function floatTo16BitPCM(float32Array) {
  const buffer = new Int16Array(float32Array.length);
  for (let i = 0; i < float32Array.length; i++) {
    buffer[i] = Math.max(-1, Math.min(1, float32Array[i])) * 0x7fff;
  }
  return buffer;
}

async function main() {
  const left = new Float32Array(TOTAL_SAMPLES);
  const right = new Float32Array(TOTAL_SAMPLES);

  for (let i = 0; i < TOTAL_SAMPLES; i++) {
    const t = i / SAMPLE_RATE;
    const barIdx = Math.floor(t / BAR_DURATION);
    const chord = progression[barIdx % progression.length];
    const chordTime = t % BAR_DURATION;

    // Pad layer
    let pad = 0;
    chord.midi.forEach((note, idx) => {
      const freq = midiToFreq(note);
      const phaseShift = idx * 0.3;
      const padEnv = envelope(chordTime, 1.2, 2.5, BAR_DURATION) * 0.6;
      pad += Math.sin(2 * Math.PI * freq * t + phaseShift) * padEnv * 0.18;
    });

    // Bass swell
    const bassFreq = midiToFreq(chord.bass);
    const bassEnv = envelope(chordTime, 0.8, 3.2, BAR_DURATION) * 0.8;
    const bass = Math.sin(2 * Math.PI * bassFreq * t) * 0.15 * bassEnv;

    // Marimba plucks (gentle arpeggio)
    const stepIdx = Math.floor((t * BPM) / 60 * 2) % marimbaPattern.length; // 8th notes
    const marimbaNote = marimbaPattern[stepIdx];
    const marimbaPhase = (t * SAMPLE_RATE) % (SAMPLE_RATE / 8);
    const marimbaEnv = Math.exp(-marimbaPhase / (SAMPLE_RATE * 0.05));
    const marimba = Math.sin(2 * Math.PI * midiToFreq(marimbaNote) * t) * 0.06 * marimbaEnv;

    // Bell melody every bar half
    const melodyStep = Math.floor(chordTime / (BAR_DURATION / bellMelody.length));
    const melodyNote = bellMelody[melodyStep % bellMelody.length];
    const melodyPhase = chordTime % (BAR_DURATION / bellMelody.length);
    const bellEnv = envelope(melodyPhase, 0.05, 0.9, BAR_DURATION / bellMelody.length);
    const bell = (
      Math.sin(2 * Math.PI * midiToFreq(melodyNote) * t) * 0.08 * bellEnv +
      Math.sin(2 * Math.PI * midiToFreq(melodyNote + 12) * t) * 0.03 * bellEnv
    );

    // Gentle shimmer + noise
    const shimmer = Math.sin(2 * Math.PI * midiToFreq(chord.midi[0] + 24) * t) * 0.015;
    const noise = (Math.random() * 2 - 1) * 0.003 * (0.5 + 0.5 * lfo(t, 0.1));

    const mix = pad + bass + marimba + bell + shimmer + noise;
    const stereoSpread = 0.15 * Math.sin(2 * Math.PI * 0.03 * t);

    left[i] = softClamp(mix * (1 - stereoSpread));
    right[i] = softClamp(mix * (1 + stereoSpread));
  }

  const leftPCM = floatTo16BitPCM(left);
  const rightPCM = floatTo16BitPCM(right);

  const wavBuffer = createWavBuffer(leftPCM, rightPCM, SAMPLE_RATE);
  fs.writeFileSync(tempWav, wavBuffer);
  console.log(`WAV written to ${tempWav}`);

  await convertWavToMp3(tempWav, outputMp3);

  fs.unlinkSync(tempWav);
  console.log(`Generated relaxing track: ${outputMp3}`);
}

main().catch((err) => {
  console.error('Failed to generate relaxing track:', err);
  process.exitCode = 1;
});

function createWavBuffer(leftPCM, rightPCM, sampleRate) {
  const blockAlign = 4;
  const byteRate = sampleRate * blockAlign;
  const dataSize = leftPCM.length * blockAlign;
  const buffer = Buffer.alloc(44 + dataSize);
  buffer.write('RIFF', 0);
  buffer.writeUInt32LE(36 + dataSize, 4);
  buffer.write('WAVE', 8);
  buffer.write('fmt ', 12);
  buffer.writeUInt32LE(16, 16);
  buffer.writeUInt16LE(1, 20);
  buffer.writeUInt16LE(2, 22);
  buffer.writeUInt32LE(sampleRate, 24);
  buffer.writeUInt32LE(byteRate, 28);
  buffer.writeUInt16LE(blockAlign, 32);
  buffer.writeUInt16LE(16, 34);
  buffer.write('data', 36);
  buffer.writeUInt32LE(dataSize, 40);

  let offset = 44;
  for (let i = 0; i < leftPCM.length; i++) {
    buffer.writeInt16LE(leftPCM[i], offset);
    buffer.writeInt16LE(rightPCM[i], offset + 2);
    offset += 4;
  }
  return buffer;
}

function convertWavToMp3(input, output) {
  return new Promise((resolve, reject) => {
    const ff = spawn(ffmpeg, ['-y', '-i', input, '-codec:a', 'libmp3lame', '-b:a', '192k', output], {
      stdio: 'inherit',
    });
    ff.on('error', reject);
    ff.on('close', (code) => {
      if (code === 0) resolve();
      else reject(new Error(`ffmpeg exited with code ${code}`));
    });
  });
}
