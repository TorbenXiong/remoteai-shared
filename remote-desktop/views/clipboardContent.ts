import { decodeClipboardBytes, encodeClipboardBytes, MAX_CLIPBOARD_BYTES, MAX_CLIPBOARD_FILES,
  type ClipboardContent, type LocalDesktopClipboard } from '../clipboard';
import { downloadBlob } from '../../remote-chat/views/fileDownloadTarget';
import { copyText } from '../../clipboard';
import { ClipboardPasteCancelledError, readClipboardData } from '../../clipboardPaste';
import { readPastedContent, MISSING_CLIPBOARD_IMAGES } from '../../chat/clipboard';

const BASELINE_READ_TIMEOUT_MS = 250;

export async function filesContent(files: File[], image = false): Promise<ClipboardContent> {
  if (!files.length || files.length > MAX_CLIPBOARD_FILES
    || files.reduce((total, file) => total + file.size, 0) > MAX_CLIPBOARD_BYTES) {
    throw new Error('剪贴板内容过大，请分批复制（每次最多 64 MB、32 个文件）。');
  }
  if (image && files.length === 1 && files[0].type.startsWith('image/')) {
    return { format: 'image', data: encodeClipboardBytes(new Uint8Array(await (await pngImage(files[0])).arrayBuffer())) };
  }
  return { format: 'files', files: await Promise.all(files.map(async file => ({
    name: file.name, data: encodeClipboardBytes(new Uint8Array(await file.arrayBuffer())),
  }))) };
}

async function pngImage(file: Blob) {
  const bitmap = await createImageBitmap(file).catch(() => { throw new Error('图片未能读取，请重新复制。'); });
  try {
    if (bitmap.width * bitmap.height > 16_777_216) throw new Error('图片过大，请缩小后再复制。');
    const canvas = document.createElement('canvas'); canvas.width = bitmap.width; canvas.height = bitmap.height;
    const context = canvas.getContext('2d');
    if (!context) throw new Error('图片未能读取，请重新复制。');
    context.drawImage(bitmap, 0, 0);
    return await new Promise<Blob>((resolve, reject) => canvas.toBlob(blob => {
      if (blob) resolve(blob); else reject(new Error('图片未能读取，请重新复制。'));
    }, 'image/png'));
  } finally { bitmap.close(); }
}

export async function readBrowserClipboard(manual = true): Promise<ClipboardContent> {
  const data = await readClipboardData({ rich: true, manual });
  if (!data) throw new ClipboardPasteCancelledError();
  const { files, text, missingImages } = readPastedContent(data);
  if (missingImages) throw new Error(MISSING_CLIPBOARD_IMAGES);
  if (files.length) return filesContent(files, !data.getData('text/plain'));
  if (text) return { format: 'text', text };
  if (!manual) return { format: 'text', text: '' };
  throw new Error('剪贴板中没有可发送的内容，请重新复制或选择文件。');
}

/** Observing provenance during copy or file sending must not request clipboard-read permission. */
export async function readBrowserClipboardBaseline(): Promise<ClipboardContent | undefined> {
  // Baseline reads are optional and must not hold the gesture open if the browser or system stalls.
  let timeout: ReturnType<typeof setTimeout> | undefined;
  let current = true;
  try {
    return await Promise.race([readGrantedClipboard(() => current), new Promise<undefined>(resolve => {
      timeout = setTimeout(() => resolve(undefined), BASELINE_READ_TIMEOUT_MS);
    })]);
  } finally { current = false; clearTimeout(timeout); }
}

async function readGrantedClipboard(isCurrent: () => boolean): Promise<ClipboardContent | undefined> {
  try {
    const permission = await navigator.permissions?.query({ name: 'clipboard-read' as PermissionName });
    if (permission?.state !== 'granted' || !isCurrent()) return undefined;
    return await readNativeBaseline();
  } catch { /* Browsers without a readable baseline conservatively preserve the remote clipboard. */ }
  return undefined;
}

async function readNativeBaseline(): Promise<ClipboardContent | undefined> {
  const clipboard = navigator.clipboard;
  if (!clipboard) return undefined;
  // Background observation must not depend on paste-event objects or open manual paste UI.
  if (!clipboard.read) return clipboard.readText ? { format: 'text', text: await clipboard.readText() } : undefined;
  const items = await clipboard.read();
  const textItem = items.find(item => item.types.includes('text/plain'));
  const text = textItem ? await (await textItem.getType('text/plain')).text() : '';
  const image = items.find(item => item.types.includes('image/png'));
  if (image) return filesContent([new File([await image.getType('image/png')], 'clipboard-image',
    { type: 'image/png' })], !text);
  return textItem ? { format: 'text', text } : undefined;
}

export async function writeBrowserClipboard(content: ClipboardContent) {
  if (content.format === 'text') return copyText(content.text);
  if (content.format === 'image') {
    if (!navigator.clipboard?.write || typeof ClipboardItem === 'undefined') {
      throw new Error('client.clipboard.imageCopySaveInstead');
    }
    const bytes = decodeClipboardBytes(content.data);
    return navigator.clipboard.write([new ClipboardItem({ 'image/png': new Blob([bytes], { type: 'image/png' }) })]);
  }
}
export function downloadClipboardImage(content: Extract<ClipboardContent, { format: 'image' }>) {
  downloadBlob(new Blob([decodeClipboardBytes(content.data)], { type: 'image/png' }), 'clipboard.png');
}
export function downloadClipboardFile(file: { name: string; data: string }) {
  const name = file.name.split(/[\\/]/).at(-1)?.replace(/[\u0000-\u001f]/g, '') || 'clipboard-file';
  downloadBlob(new Blob([decodeClipboardBytes(file.data)], { type: 'application/octet-stream' }), name);
}

export const browserDesktopClipboard: LocalDesktopClipboard = {
  files: false, read: readBrowserClipboard, write: writeBrowserClipboard,
};
