import { COLOR_PALETTE } from "../constants.js";
import { cropFromLegacy } from "../layout/crop.js";

export const BORDER_SIDES = ["Top", "Right", "Bottom", "Left"];

export const randomColor = () => COLOR_PALETTE[Math.floor(Math.random() * COLOR_PALETTE.length)];

let seq = 0;
// Ids end up as IndexedDB keys for image blobs, so they must not repeat across sessions:
// the random tail is what makes that safe. (crypto.randomUUID needs a secure context.)
export const uid = (prefix) =>
  `${prefix}-${Date.now().toString(36)}-${(seq++).toString(36)}-${Math.random().toString(36).slice(2, 8)}`;

export const createPage = () => ({
  id: uid("page"),
  images: [],
  layoutId: null,
  color: randomColor(),
  enablePageBorder: true,
  enableTopPageBorder: false,
  enableRightPageBorder: false,
  enableBottomPageBorder: false,
  enableLeftPageBorder: false,
});

// Keeps only what an image *is*. Where it sits on the page is always derived from the layout.
export function normalizeImage(image) {
  return {
    id: String(image.id),
    src: image.originalSrc || image.src,
    name: image.name ?? image.file?.name ?? "",
    originalIndex: image.originalIndex ?? 0,
    crop: cropFromLegacy(image),
  };
}

export function normalizePage(page) {
  const base = createPage();
  const picked = Object.fromEntries(Object.keys(base).map((key) => [key, page[key] ?? base[key]]));
  return { ...picked, id: String(page.id), images: (page.images ?? []).map(normalizeImage) };
}

export const maxImagesPerPage = (settings) => settings?.imagesPerPage || 16;
