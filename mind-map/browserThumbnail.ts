import { thumbnailSize } from './thumbnail';
import { validMapThumbnail } from '../lounge/attachmentExchange';

export async function browserThumbnail(bytes: Uint8Array, mime: string) {
  const image = await createImageBitmap(new Blob([new Uint8Array(bytes)], { type: mime }));
  try {
    const canvas = document.createElement('canvas');
    Object.assign(canvas, thumbnailSize(image.width, image.height));
    const context = canvas.getContext('2d');
    if (!context) return null;
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    const result = canvas.toDataURL('image/webp', .85);
    return validMapThumbnail(result) ? result : canvas.toDataURL('image/jpeg', .85);
  } finally {
    image.close();
  }
}
