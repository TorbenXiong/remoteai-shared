import type { BuiltinSound } from './soundSettings';

const SAMPLE_RATE = 44_100;
const DURATION = 0.85;
const tones: Record<BuiltinSound, readonly { start: number; frequency: number; decay: number }[]> = {
  chime: [{ start: 0, frequency: 659.25, decay: 9 }, { start: 0.16, frequency: 880, decay: 8 }],
  bell: [{ start: 0, frequency: 1046.5, decay: 6 }],
  bubble: [{ start: 0, frequency: 523.25, decay: 18 }, { start: 0.12, frequency: 783.99, decay: 20 }],
};

/** Short original tones with a soft attack and decay, generated locally for offline playback. */
export function createLoungeTone(context: BaseAudioContext, sound: BuiltinSound) {
  const buffer = context.createBuffer(1, Math.ceil(SAMPLE_RATE * DURATION), SAMPLE_RATE);
  const samples = buffer.getChannelData(0);
  for (const note of tones[sound]) {
    for (let index = Math.ceil(note.start * SAMPLE_RATE); index < samples.length; index++) {
      const time = index / SAMPLE_RATE - note.start;
      const envelope = Math.min(1, time / 0.008) * Math.exp(-note.decay * time);
      const phase = 2 * Math.PI * note.frequency * time;
      samples[index] += 0.22 * envelope * (Math.sin(phase) + 0.18 * Math.sin(phase * 2));
    }
  }
  return buffer;
}
