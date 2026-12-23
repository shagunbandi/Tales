import JSZip from "jszip";
import { saveAs } from "file-saver";
import { legacyFrames, migratePage, withPhotoSize } from "./legacyCrop.js";

const PROJECT_VERSION = 2;
const EXTENSIONS = { "image/png": "png", "image/gif": "gif", "image/webp": "webp" };

const mimeOf = (dataUrl) => dataUrl.slice(5, dataUrl.indexOf(";"));
const fileNameFor = (image) => `images/image_${image.id}.${EXTENSIONS[mimeOf(image.src)] ?? "jpg"}`;

const mimeFromName = (name) => {
  const ext = name.split(".").pop().toLowerCase();
  return Object.keys(EXTENSIONS).find((mime) => EXTENSIONS[mime] === ext) ?? "image/jpeg";
};

const blobToDataUrl = (blob) =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });

const imageMeta = (image) => ({
  id: image.id,
  file: fileNameFor(image),
  name: image.name,
  originalIndex: image.originalIndex,
  crop: image.crop,
});

export async function exportProject(pages, pool, settings, onProgress) {
  const images = [...pages.flatMap((page) => page.images), ...pool];
  if (images.length === 0 && pages.length === 0) throw new Error("Nothing to export yet");

  const zip = new JSZip();
  zip.file(
    "project.json",
    JSON.stringify({
      version: PROJECT_VERSION,
      exportDate: new Date().toISOString(),
      settings,
      pages: pages.map((page) => ({ ...page, images: page.images.map(imageMeta) })),
      pool: pool.map(imageMeta),
    }),
  );

  for (const [i, image] of images.entries()) {
    onProgress?.({ current: i, total: images.length, message: "Adding images...", currentFileName: image.name });
    const blob = await (await fetch(image.src)).blob();
    zip.file(fileNameFor(image), blob);
  }

  onProgress?.({ current: images.length, total: images.length, message: "Creating zip file..." });
  const blob = await zip.generateAsync({ type: "blob" });
  saveAs(blob, `tales-project-${new Date().toISOString().replace(/[:.]/g, "-").slice(0, -5)}.zip`);
}

// Version 1 files stored crops as preview-pixel offsets and used different field names.
const legacyImageMeta = (meta) => ({
  id: meta.id,
  file: `images/${meta.filename}`,
  name: meta.originalFileName,
  originalIndex: meta.originalIndex,
  scale: meta.cropping?.scale,
  cropOffsetX: meta.cropping?.cropOffsetX,
  cropOffsetY: meta.cropping?.cropOffsetY,
  previewWidth: meta.dimensions?.previewWidth,
  previewHeight: meta.dimensions?.previewHeight,
  originalWidth: meta.dimensions?.originalWidth,
  originalHeight: meta.dimensions?.originalHeight,
});

const escapeRegExp = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// Version 1 exports recorded the extension the image was re-encoded to rather than the one it was
// stored under, so half an album can point at "…/image_x.png" when the zip holds "…/image_x.jpg".
// The id in the stem is unique, so falling back to it resolves those without guessing.
const findEntry = (zip, path) => {
  const exact = zip.file(path);
  if (exact) return exact;
  const stem = escapeRegExp(path.replace(/\.[^./]+$/, ""));
  return zip.file(new RegExp(`^${stem}\\.[^./]+$`))[0] ?? null;
};

// Returns raw { pages, pool, settings }; the album reducer normalizes and validates them.
export async function loadProject(file, onProgress) {
  const zip = await JSZip.loadAsync(file);
  const metaFile = zip.file("project.json");
  if (!metaFile) throw new Error("Not a Tales project: project.json is missing");

  const meta = JSON.parse(await metaFile.async("string"));
  const legacy = meta.version !== PROJECT_VERSION;
  const toImage = legacy ? legacyImageMeta : (image) => image;
  let pages = (meta.pages ?? []).map((page) => ({ ...page, images: (page.images ?? []).map(toImage) }));
  if (legacy) {
    pages = pages.map((page) => {
      const migrated = migratePage(page);
      const frames = legacyFrames(migrated, meta.settings);
      return { ...migrated, images: page.images.map((image, i) => ({ ...image, ...frames[i] })) };
    });
  }
  const pool = (legacy ? meta.availableImages : meta.pool)?.map(toImage) ?? [];
  const all = [...pages.flatMap((page) => page.images), ...pool];

  let loaded = 0;
  const withSrc = async (image) => {
    const entry = findEntry(zip, image.file);
    if (!entry) throw new Error(`Project is missing ${image.file}`);
    // The entry's own name, not image.file: a legacy mismatch there would mislabel JPEG bytes as PNG.
    const src = await blobToDataUrl(new Blob([await entry.async("arraybuffer")], { type: mimeFromName(entry.name) }));
    onProgress?.({ current: ++loaded, total: all.length, message: "Loading images...", currentFileName: image.name });
    return { ...image, src };
  };

  const loadedPages = await Promise.all(
    pages.map(async (page) => ({ ...page, images: await Promise.all(page.images.map(withSrc)) })),
  );
  if (legacy) {
    for (const page of loadedPages) {
      for (const [i, image] of page.images.entries()) page.images[i] = await withPhotoSize(image);
    }
  }

  return {
    settings: meta.settings ?? null,
    pages: loadedPages,
    pool: await Promise.all(pool.map(withSrc)),
  };
}
