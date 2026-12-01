import assert from 'node:assert/strict';
import test from 'node:test';
import { petActivity } from './activity.ts';
import { importPetSkin } from './skin.ts';

const item = (id, status, updatedAt = 0) => ({ id, title: id, status, updatedAt });

test('attention takes priority, offers a single direct target, and sorts multiple pending requests', () => {
  const pending = item('first', 'waiting', 1);
  const progress = [item('work', 'running'), item('done', 'completed'), item('error', 'error')];
  assert.deepEqual(petActivity([...progress, pending]), { status: 'waiting', waiting: 1, targets: [pending] });
  const newer = item('new', 'waiting', 2);
  assert.deepEqual(petActivity([...progress, newer, pending]).targets, [newer, pending, ...progress.toReversed()]);
  assert.deepEqual(petActivity([progress[0]]), { status: 'running', waiting: 0, targets: [progress[0]] });
  assert.deepEqual(petActivity([]), { status: 'idle', waiting: 0, targets: [] });
});

const manifestFile = (extra, path) => {
  const file = new File([JSON.stringify({ id: 'whale', ...extra })], 'pet.json');
  Object.defineProperty(file, 'webkitRelativePath', { value: path ?? '' });
  return file;
};

test('unsupported packages fail before image decoding', async () => {
  for (const path of ['../other.png', 'https://example.org/pet.png', '/pet.webp', 'a\\b.png']) {
    await assert.rejects(importPetSkin([manifestFile({ spritesheetPath: path })]), /invalid-sheet-path/);
  }
  await assert.rejects(importPetSkin([manifestFile({}), manifestFile({})]), /missing-manifest/);
  await assert.rejects(importPetSkin([manifestFile({}), new File(['text'], 'spritesheet.webp')]),
    /invalid-image-format/);
});

test('standard Codex atlases resolve against the manifest and validate geometry before decoding', async t => {
  const width = 1536;
  let height = 1872;
  const close = t.mock.fn();
  globalThis.createImageBitmap = async () => ({ width, height, close });
  t.after(() => { delete globalThis.createImageBitmap; });
  const png = () => {
    const header = new Uint8Array(30);
    header.set([137, 80, 78, 71, 13, 10, 26, 10]);
    const view = new DataView(header.buffer);
    view.setUint32(16, width);
    view.setUint32(20, height);
    const file = new File([header], 'cat.png');
    Object.defineProperty(file, 'webkitRelativePath', { value: 'pet/art/cat.png' });
    return file;
  };
  const manifest = manifestFile({ spritesheetPath: 'art/cat.png' }, 'pet/pet.json');
  assert.equal((await importPetSkin([manifest, png()])).rows, 9);
  const limit = 20 * 1024 * 1024;
  const exactLimit = png();
  Object.defineProperty(exactLimit, 'size', { value: limit });
  assert.equal((await importPetSkin([manifest, exactLimit])).rows, 9);
  const tooLarge = png();
  Object.defineProperty(tooLarge, 'size', { value: limit + 1 });
  await assert.rejects(importPetSkin([manifest, tooLarge]), /invalid-sheet/);
  height = 2288;
  assert.equal((await importPetSkin([manifest, png()])).rows, 11);
  height = 512;
  await assert.rejects(importPetSkin([manifest, png()]), /invalid-grid/);
  assert.equal(close.mock.callCount(), 3);
});
