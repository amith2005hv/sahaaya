import fs from "node:fs";
import path from "node:path";

export const PHOTO_SLOTS = ["hero", "pension", "bank", "scan", "privacy"] as const;
export type PhotoSlot = (typeof PHOTO_SLOTS)[number];
export type PhotoMap = Partial<Record<PhotoSlot, string>>;

const EXTENSIONS = ["jpg", "jpeg", "webp", "png"];

/** Finds real photos dropped into public/images (hero.jpg, pension.jpg, ...). Server only. */
export function findPhotos(dir = path.join(process.cwd(), "public", "images")): PhotoMap {
  const found: PhotoMap = {};
  for (const slot of PHOTO_SLOTS) {
    for (const ext of EXTENSIONS) {
      if (fs.existsSync(path.join(dir, `${slot}.${ext}`))) {
        found[slot] = `/images/${slot}.${ext}`;
        break;
      }
    }
  }
  return found;
}
