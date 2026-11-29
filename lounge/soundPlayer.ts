import { loungeSoundSettings } from './soundSettings';
import { createLoungeTone } from './soundTones';

export const MAX_SOUND_BYTES = 10 * 1024 * 1024;
export const MAX_SOUND_SECONDS = 5;
const NOTIFICATION_INTERVAL_MS = 1000;
let context: AudioContext | undefined;
let source: AudioBufferSourceNode | undefined;
let custom: { audio: Blob; buffer: Promise<AudioBuffer> } | undefined;
let generation = 0;
let lastNotification = -Infinity;

function audioContext() { return context ??= new AudioContext(); }

export function stopLoungeSound() {
  generation++;
  source?.stop();
  source?.disconnect();
  source = undefined;
}

/** Called during a gesture so browser autoplay permission is available before a message arrives. */
export function unlockLoungeSound() {
  try { void audioContext().resume().catch(() => {}); }
  catch { /* Unsupported audio stays silent; an explicit preview reports the playback failure. */ }
}

function decode(audio: Blob) {
  if (custom?.audio !== audio) {
    custom = { audio, buffer: audio.arrayBuffer().then(bytes => audioContext().decodeAudioData(bytes)) };
  }
  return custom.buffer;
}

export async function validateLoungeSound(file: File) {
  if (!file.size || file.size > MAX_SOUND_BYTES) throw new Error('client.lounge.soundFileSize');
  try { await decode(file); }
  catch { throw new Error('client.lounge.soundFileInvalid'); }
}

export async function playLoungeSound(preview = false) {
  // Resume inside the click handler, before IndexedDB or audio decoding yields control.
  const audio = audioContext();
  if (preview) await audio.resume();
  await loungeSoundSettings.load();
  const { settings } = loungeSoundSettings.snapshot();
  if (!preview && (!settings.enabled || Date.now() - lastNotification < NOTIFICATION_INTERVAL_MS)) return;
  // Do not queue old notifications while a browser is waiting for its first user gesture.
  if (audio.state !== 'running') return;
  if (!preview) lastNotification = Date.now();
  stopLoungeSound();
  const current = generation;
  const builtin = settings.sound === 'custom' ? 'chime' : settings.sound;
  const buffer = settings.sound === 'custom' && settings.custom
    ? await decode(settings.custom.audio) : createLoungeTone(audio, builtin);
  if (current !== generation) return;
  const next = audio.createBufferSource();
  next.buffer = buffer;
  next.connect(audio.destination);
  next.onended = () => { next.disconnect(); if (source === next) source = undefined; };
  source = next;
  next.start(0, 0, Math.min(buffer.duration, MAX_SOUND_SECONDS));
}

export function notifyLoungeSound() {
  void playLoungeSound().catch(error => console.warn('Could not play private message sound', error));
}
