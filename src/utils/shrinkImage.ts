/** Longest side, in pixels, a photo is scaled down to before upload. Plenty for a full-width phone screen. */
const MAX_SIDE = 1600;
/** Photos already this small are sent as they are. */
const SKIP_BELOW_BYTES = 350 * 1024;
const JPEG_QUALITY = 0.82;

/**
 * Shrinks a big photo (a phone camera shot is often 5 to 10 MB) to a web-sized JPEG before it is uploaded.
 * Photos are stored in the database, so this keeps it small and makes uploads fast on a slow connection.
 * Never throws: if anything goes wrong (an odd format, an old browser), the original file is used.
 */
export async function shrinkImage(file: File): Promise<File> {
  try {
    if (file.size <= SKIP_BELOW_BYTES || file.type === 'image/gif') return file;
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
    const width = Math.round(bitmap.width * scale);
    const height = Math.round(bitmap.height * scale);

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) return file;
    // JPEG has no transparency: put a PNG's see-through areas on white, not black.
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, width, height);
    ctx.drawImage(bitmap, 0, 0, width, height);
    bitmap.close();

    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', JPEG_QUALITY));
    if (!blob || blob.size >= file.size) return file;
    return new File([blob], `${file.name.replace(/\.[^.]+$/, '')}.jpg`, { type: 'image/jpeg' });
  } catch {
    return file;
  }
}
