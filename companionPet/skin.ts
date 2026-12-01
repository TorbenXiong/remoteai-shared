export const CELL_WIDTH = 192;
export const CELL_HEIGHT = 208;
export const COLUMNS = 8;
export const BASE_ROWS = 9;
export const EXTENDED_ROWS = 11;
const MAX_MANIFEST_BYTES = 64 * 1024;
const MAX_IMAGE_BYTES = 20 * 1024 * 1024;

export interface PetSkin {
  name: string;
  image: Blob;
  rows: number;
}

type Manifest = {
  id?: unknown;
  displayName?: unknown;
  spritesheetPath?: unknown;
  spriteVersionNumber?: unknown;
  frame?: { width?: number; height?: number; columns?: number; rows?: number };
};

function readSheetPath(path: unknown) {
  if (typeof path !== 'string' || !/\.(png|webp)$/i.test(path) || /[\\:%?#\x00-\x1f]/.test(path)) {
    throw new Error('invalid-sheet-path');
  }
  const segments = path.replace(/^\.\//, '').split('/');
  if (segments.some(part => !part || part === '.' || part === '..')) throw new Error('invalid-sheet-path');
  return segments.join('/');
}

async function readManifest(file: File) {
  if (file.size > MAX_MANIFEST_BYTES) throw new Error('invalid-manifest');
  const manifest: Manifest = JSON.parse(await file.text());
  if (!manifest || typeof manifest.id !== 'string' || !manifest.id.trim()) throw new Error('invalid-manifest');
  const name = typeof manifest.displayName === 'string' ? manifest.displayName.trim() : manifest.id.trim();
  return { manifest, name: name.slice(0, 120) || manifest.id.trim().slice(0, 120) };
}

function imageType(bytes: Uint8Array) {
  const starts = (...prefix: number[]) => prefix.every((byte, index) => bytes[index] === byte);
  if (starts(137, 80, 78, 71, 13, 10, 26, 10)) return 'image/png';
  const ascii = (start: number, end: number) => String.fromCharCode(...bytes.subarray(start, end));
  if (ascii(0, 4) === 'RIFF' && ascii(8, 12) === 'WEBP') return 'image/webp';
  throw new Error('invalid-image-format');
}

function validateGrid(width: number, height: number, manifest: Manifest) {
  const rows = height / CELL_HEIGHT;
  if (width !== COLUMNS * CELL_WIDTH || (rows !== BASE_ROWS && rows !== EXTENDED_ROWS)) {
    throw new Error('invalid-grid');
  }
  const frame = manifest.frame;
  if ((frame?.width !== undefined && frame.width !== CELL_WIDTH)
    || (frame?.height !== undefined && frame.height !== CELL_HEIGHT)
    || (frame?.columns !== undefined && frame.columns !== COLUMNS)
    || (frame?.rows !== undefined && frame.rows !== rows)) throw new Error('invalid-grid');
  if (manifest.spriteVersionNumber !== undefined && manifest.spriteVersionNumber !== (rows === BASE_ROWS ? 1 : 2)) {
    throw new Error('invalid-version');
  }
  return rows;
}

function dimensions(bytes: Uint8Array, type: string) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (type === 'image/png') return [view.getUint32(16), view.getUint32(20)];
  const encoding = String.fromCharCode(...bytes.subarray(12, 16));
  if (encoding === 'VP8X') {
    const read24 = (i: number) => 1 + (view.getUint32(i, true) & 0xffffff);
    return [read24(24), read24(27)];
  }
  if (encoding === 'VP8L' && bytes[20] === 0x2f) {
    const packed = view.getUint32(21, true);
    return [(packed & 0x3fff) + 1, ((packed >>> 14) & 0x3fff) + 1];
  }
  if (encoding === 'VP8 ') return [view.getUint16(26, true) & 0x3fff, view.getUint16(28, true) & 0x3fff];
  throw new Error('invalid-image-format');
}

export async function importPetSkin(files: File[]): Promise<PetSkin> {
  const manifests = files.filter(file => file.name === 'pet.json');
  if (manifests.length !== 1) throw new Error('missing-manifest');
  const file = manifests[0];
  const { manifest, name } = await readManifest(file);
  const path = readSheetPath(manifest.spritesheetPath ?? 'spritesheet.webp');
  const root = (file.webkitRelativePath || file.name).slice(0, -file.name.length);
  const matches = files.filter(candidate => (candidate.webkitRelativePath || candidate.name) === root + path);
  if (matches.length !== 1 || matches[0].size > MAX_IMAGE_BYTES) throw new Error('invalid-sheet');
  const source = matches[0];
  const header = new Uint8Array(await source.slice(0, 64).arrayBuffer());
  const type = imageType(header);
  const [width, height] = dimensions(header, type);
  const rows = validateGrid(width, height, manifest);
  const image = source.slice(0, source.size, type);
  const bitmap = await createImageBitmap(image);
  try { validateGrid(bitmap.width, bitmap.height, manifest); }
  finally { bitmap.close(); }
  return { image, name, rows };
}
