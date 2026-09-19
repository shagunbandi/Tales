import { SUPPORTED_FORMATS } from "../constants.js";
import { PAGE_SIZES } from "../layout/pageSize.js";
import { uid } from "../state/pageModel.js";

const PRINT_DPI = 300;
const MM_PER_INCH = 25.4;

export const mmToPx = (mm) => Math.round((mm / MM_PER_INCH) * PRINT_DPI);

// Upload cap. The biggest cell an image can ever print into is a whole page of the largest
// paper (A3, 420 mm) at 300 DPI, i.e. ~4961 px on the long side.
export const MAX_IMAGE_PX = mmToPx(Math.max(...Object.values(PAGE_SIZES).flatMap((size) => [size.width, size.height])));
// iOS Safari refuses canvases larger than ~16.7 MP: toDataURL then returns "data:,".
export const MAX_IMAGE_AREA = 16_000_000;

// Uploads are stored near-lossless; settings.imageQuality is applied once, when the PDF is written.
const UPLOAD_QUALITY = 0.95;

// Largest size that fits inside the box, never upscaling. Used for the upload cap and print cells.
export function fitWithin(width, height, maxWidth, maxHeight = maxWidth, maxArea = MAX_IMAGE_AREA) {
  const scale = Math.min(1, maxWidth / width, maxHeight / height, Math.sqrt(maxArea / (width * height)));
  // Floor, so the result never rounds back over maxWidth/maxHeight/maxArea.
  return { width: Math.max(1, Math.floor(width * scale)), height: Math.max(1, Math.floor(height * scale)) };
}

export async function decodeImage(src) {
  const img = new Image();
  img.src = src;
  await img.decode();
  if (!img.naturalWidth || !img.naturalHeight) throw new Error("could not decode image");
  return img;
}

// Draws part of a decoded image into a canvas of the given size and returns a data URL.
// The canvas is released straight away: Safari holds the backing store until GC and then
// throws "Total canvas memory use exceeds the maximum limit" on large batches.
export function drawToDataUrl(img, source, size, { type = "image/jpeg", quality, background } = {}) {
  const canvas = document.createElement("canvas");
  canvas.width = size.width;
  canvas.height = size.height;
  const ctx = canvas.getContext("2d");
  ctx.imageSmoothingQuality = "high";
  if (background) {
    ctx.fillStyle = background;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  }
  ctx.drawImage(img, source.x, source.y, source.width, source.height, 0, 0, canvas.width, canvas.height);
  const data = canvas.toDataURL(type, quality);
  canvas.width = canvas.height = 0;
  // iOS Safari returns "data:," when the canvas is over its memory limit.
  if (!data.startsWith("data:image/")) throw new Error("image is too large for this browser");
  return data;
}

// Matches either the MIME subtype or the file extension, so a file with no type still works.
const kind = (file, pattern) =>
  pattern.test((file.type ?? "").replace(/^image\//, "")) ||
  pattern.test((file.name?.match(/\.([a-z0-9]+)$/i)?.[1] ?? "").toLowerCase());

const isHeic = (file) => kind(file, /^(heic|heif)$/);
// HEIC is handed to the browser as well: some decode it natively, the rest are reported below.
export const isCandidate = (file) =>
  SUPPORTED_FORMATS.includes(file.type) || kind(file, /^(jpe?g|png|gif|webp|avif)$/) || isHeic(file);

// Only images that really use transparency are kept as PNG: re-encoding them as JPEG would
// turn it black, but storing an opaque photo as PNG costs about ten times the space.
export function hasAlpha(img) {
  if (!img.naturalWidth) return false;
  const width = Math.min(256, img.naturalWidth);
  const height = Math.max(1, Math.round((img.naturalHeight / img.naturalWidth) * width));
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  ctx.drawImage(img, 0, 0, width, height);
  const { data } = ctx.getImageData(0, 0, width, height);
  canvas.width = canvas.height = 0;
  for (let i = 3; i < data.length; i += 4) if (data[i] < 255) return true;
  return false;
}

// PNG, GIF, WebP and AVIF can carry transparency; the rest are always opaque.
export const outputType = (file, img) =>
  kind(file, /^(png|gif|webp|avif)$/) && hasAlpha(img) ? "image/png" : "image/jpeg";

// Decodes a file, downscales it to the largest size print can use and re-encodes it,
// which also bakes EXIF rotation into the pixels.
async function readImage(file) {
  const url = URL.createObjectURL(file);
  try {
    const img = await decodeImage(url);
    const { naturalWidth: width, naturalHeight: height } = img;
    return drawToDataUrl(img, { x: 0, y: 0, width, height }, fitWithin(width, height, MAX_IMAGE_PX), {
      type: outputType(file, img),
      quality: UPLOAD_QUALITY,
    });
  } finally {
    URL.revokeObjectURL(url);
  }
}

export async function processFiles(files, onProgress) {
  const all = Array.from(files);
  const imageFiles = all.filter(isCandidate).sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));
  const problems = [];

  const others = all.filter((file) => !isCandidate(file)).map((file) => file.name);
  if (others.length) problems.push(`Skipped ${others.length} file(s) that aren't images: ${others.join(", ")}`);

  const images = [];
  const unsupported = [];
  const unreadable = [];
  for (const [i, file] of imageFiles.entries()) {
    onProgress?.({
      current: i + 1,
      total: imageFiles.length,
      message: "Processing images...",
      currentFileName: file.name,
    });
    try {
      images.push({ id: uid("img"), name: file.name, src: await readImage(file) });
    } catch {
      (isHeic(file) ? unsupported : unreadable).push(file.name);
    }
  }
  if (unsupported.length)
    problems.push(`This browser can't open HEIC/HEIF photos, convert them to JPEG first: ${unsupported.join(", ")}`);
  if (unreadable.length) problems.push(`Couldn't read ${unreadable.join(", ")}`);

  if (images.length === 0)
    throw new Error(problems.join(". ") || "No supported images found. Please select JPG, PNG, GIF or WebP files.");
  return { images, problems };
}
