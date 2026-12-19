/**
 * One-off maintenance: re-encode already-uploaded proof photos so legacy
 * multi-megabyte files become small and every photo gets a list thumbnail.
 *
 *   npx ts-node scripts/compress-uploads.ts
 *
 * Safe to re-run: already-small files and existing thumbnails are skipped.
 */
import { existsSync, readdirSync, statSync } from 'fs';
import { join, resolve } from 'path';
import sharp from 'sharp';
import { ensureThumbnail, MAX_PHOTO_DIM, processProofPhoto, thumbFileName } from '../apps/api-gateway/src/attendance/photo.util';

const SHRINK_ABOVE_BYTES = 300 * 1024;
const IMAGE_RX = /\.(jpe?g|png|webp)$/i;

const dirs = [
  resolve(process.cwd(), '..', 'uploads'),
  resolve(process.cwd(), '..', 'backend', 'uploads'),
];

async function main() {
  let processed = 0;
  let skipped = 0;
  let thumbs = 0;

  for (const dir of dirs) {
    if (!existsSync(dir)) continue;
    for (const name of readdirSync(dir)) {
      if (!IMAGE_RX.test(name) || name.includes('-thumb')) continue;
      const filePath = join(dir, name);
      const size = statSync(filePath).size;

      if (size > SHRINK_ABOVE_BYTES) {
        const result = await processProofPhoto(dir, name);
        console.log(`compressed ${name} ${Math.round(size / 1024)}KB -> ${Math.round(result.bytes / 1024)}KB`);
        processed++;
      } else {
        skipped++;
      }

      const target = existsSync(join(dir, thumbFileName(name))) ? name : name;
      const thumbPath = join(dir, thumbFileName(target));
      if (!existsSync(thumbPath)) {
        const made = await ensureThumbnail(dir, target);
        if (made) thumbs++;
      }
    }
  }

  console.log(`\nDone. compressed=${processed} already-small=${skipped} thumbnails-created=${thumbs} (max ${MAX_PHOTO_DIM}px)`);
  void sharp;
}

main().catch((err) => {
  console.error('compress-uploads failed:', err);
  process.exit(1);
});
