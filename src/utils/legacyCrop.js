import { getImageRects } from "../layout/geometry.js";
import { getPageSizeMm } from "../layout/pageSize.js";
import { BORDER_SIDES } from "../state/pageModel.js";
import { dataUrlToBlob } from "./storageUtils.js";

// Version 1 stored pan offsets in pixels of the old preview, which was 480px wide.
const PREVIEW_WIDTH = 480;

const SIDE_FLAGS = BORDER_SIDES.map((side) => `enable${side}PageBorder`);

export function migratePage(page) {
  // Before borders were per side, enablePageBorder alone framed the whole page.
  const sides = SIDE_FLAGS.every((flag) => page[flag] === undefined)
    ? Object.fromEntries(SIDE_FLAGS.map((flag) => [flag, page.enablePageBorder !== false]))
    : {};
  // Old portrait layouts had their own ids; layout ids are now orientation-independent.
  return { ...page, ...sides, layoutId: page.layoutId?.replace(/-portrait$/, "") };
}

// The frame each image was cropped in. Old frames included page borders but not the gap between pictures.
export function legacyFrames(page, settings) {
  const scale = PREVIEW_WIDTH / getPageSizeMm(settings).width;
  return getImageRects(page, { ...settings, pictureBorderWidth: 0 }).map(({ width, height }) => ({
    previewWidth: width * scale,
    previewHeight: height * scale,
  }));
}

// Converting a pan offset needs the photo's pixel size, which version 1 did not save.
// Call one image at a time: each decode holds the whole bitmap in memory.
export async function withPhotoSize(image) {
  if (image.crop || (!image.cropOffsetX && !image.cropOffsetY)) return image;
  const bitmap = await createImageBitmap(dataUrlToBlob(image.originalSrc || image.src));
  const { width: originalWidth, height: originalHeight } = bitmap;
  bitmap.close();
  return { ...image, originalWidth, originalHeight };
}
