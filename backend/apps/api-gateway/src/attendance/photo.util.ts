import { existsSync, promises as fs } from 'fs';
import { basename, extname, join } from 'path';
import sharp from 'sharp';

/** Longest edge kept for the full-size proof photo. */
export const MAX_PHOTO_DIM = 1280;
/** Longest edge for list/table thumbnails. */
export const THUMB_DIM = 256;
const JPEG_QUALITY = 80;

export function thumbFileName(filename: string): string {
  const ext = extname(filename);
  const base = basename(filename, ext);
  return `${base}-thumb.jpg`;
}

/**
 * Normalise an uploaded proof photo: apply EXIF orientation, strip metadata,
 * cap the longest edge and re-encode as JPEG. The stored file always ends up
 * with a `.jpg` extension so the served Content-Type matches the bytes.
 * A small thumbnail is written next to it for list views.
 *
 * Returns the final on-disk filename (extension may change).
 */
export async function processProofPhoto(dir: string, filename: string): Promise<{ filename: string; bytes: number }> {
  const originalPath = join(dir, filename);
  const buffer = await fs.readFile(originalPath);

  const normalised = await sharp(buffer)
    .rotate()
    .resize(MAX_PHOTO_DIM, MAX_PHOTO_DIM, { fit: 'inside', withoutEnlargement: true })
    .jpeg({ quality: JPEG_QUALITY, mozjpeg: true })
    .toBuffer();

  const finalName = `${basename(filename, extname(filename))}.jpg`;
  const finalPath = join(dir, finalName);
  await fs.writeFile(`${finalPath}.tmp`, normalised);
  await fs.rename(`${finalPath}.tmp`, finalPath);
  if (finalName !== filename) await fs.rm(originalPath, { force: true });

  await fs.writeFile(
    join(dir, thumbFileName(finalName)),
    await sharp(normalised)
      .resize(THUMB_DIM, THUMB_DIM, { fit: 'cover', position: 'attention', withoutEnlargement: true })
      .jpeg({ quality: 70, mozjpeg: true })
      .toBuffer(),
  );

  return { filename: finalName, bytes: normalised.byteLength };
}

/** Generate the thumbnail on demand for photos uploaded before thumbnails existed. */
export async function ensureThumbnail(dir: string, filename: string): Promise<string | null> {
  const originalPath = join(dir, filename);
  if (!existsSync(originalPath)) return null;

  const thumbPath = join(dir, thumbFileName(filename));
  if (existsSync(thumbPath)) return thumbPath;

  try {
    const buffer = await fs.readFile(originalPath);
    const thumb = await sharp(buffer)
      .rotate()
      .resize(THUMB_DIM, THUMB_DIM, { fit: 'cover', position: 'attention', withoutEnlargement: true })
      .jpeg({ quality: 70, mozjpeg: true })
      .toBuffer();
    await fs.writeFile(thumbPath, thumb);
    return thumbPath;
  } catch {
    // Unreadable/corrupt legacy file: fall back to serving the original.
    return originalPath;
  }
}
