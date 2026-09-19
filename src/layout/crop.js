// Crop = { zoom >= 1, x, y } where x/y (0..1) is the focal point, same meaning as CSS object-position.
export const DEFAULT_CROP = { zoom: 1, x: 0.5, y: 0.5 };

// CSS that renders an image inside its cell with the crop applied.
export function cropStyle(crop = DEFAULT_CROP) {
  const origin = `${crop.x * 100}% ${crop.y * 100}%`;
  return {
    width: "100%",
    height: "100%",
    objectFit: "cover",
    objectPosition: origin,
    transformOrigin: origin,
    transform: crop.zoom === 1 ? undefined : `scale(${crop.zoom})`,
  };
}

// Visible part of the source image (in source pixels) for a cell of the given aspect.
// Mirrors cropStyle exactly, so the PDF matches the preview.
export function getCropSourceRect(imgW, imgH, cellW, cellH, crop = DEFAULT_CROP) {
  const scale = Math.max(cellW / imgW, cellH / imgH) * crop.zoom;
  const width = cellW / scale;
  const height = cellH / scale;
  return { x: crop.x * (imgW - width), y: crop.y * (imgH - height), width, height };
}

export const clamp01 = (v) => Math.min(1, Math.max(0, v));

// Old saves stored scale + pixel offsets relative to the preview cell. Convert once on load.
export function cropFromLegacy(image) {
  if (image.crop) return image.crop;
  const {
    scale = 1,
    cropOffsetX = 0,
    cropOffsetY = 0,
    previewWidth,
    previewHeight,
    originalWidth,
    originalHeight,
  } = image;
  const zoom = Math.max(1, scale);
  if (zoom === 1 && !cropOffsetX && !cropOffsetY) return DEFAULT_CROP;
  if (!previewWidth || !previewHeight || !originalWidth || !originalHeight) return { ...DEFAULT_CROP, zoom };
  const cover = Math.max(previewWidth / originalWidth, previewHeight / originalHeight) * zoom;
  const axis = (offset, cell, img) => {
    const slack = img - cell / cover;
    return slack > 0 ? clamp01(0.5 - offset / cover / slack) : 0.5;
  };
  return {
    zoom,
    x: axis(cropOffsetX, previewWidth, originalWidth),
    y: axis(cropOffsetY, previewHeight, originalHeight),
  };
}
