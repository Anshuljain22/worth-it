import type { PhotoRecord } from '@/lib/schemas/notebook';

export const MAX_PHOTOS_PER_ENTRY = 4;
export const MAX_PHOTO_EDGE_PX = 1200;

/**
 * Re-encodes an image File onto an HTMLCanvasElement, clamping its longest edge
 * to 1200px and stripping all EXIF/GPS metadata in the output Data URL.
 */
export async function compressPhotoFile(file: File): Promise<PhotoRecord> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Only image files are supported.');
  }

  const bitmap = await loadImageElement(file);
  const scale = Math.min(1, MAX_PHOTO_EDGE_PX / Math.max(bitmap.width, bitmap.height));
  const width = Math.max(1, Math.round(bitmap.width * scale));
  const height = Math.max(1, Math.round(bitmap.height * scale));

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Canvas 2D context unavailable.');
  }

  ctx.drawImage(bitmap, 0, 0, width, height);
  const dataUrl = canvas.toDataURL('image/jpeg', 0.82);

  return {
    id: crypto.randomUUID(),
    dataUrl,
    width,
    height,
  };
}

function loadImageElement(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('Could not decode image file.'));
    };
    img.src = objectUrl;
  });
}
