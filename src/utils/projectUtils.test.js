import { afterEach, describe, expect, it, vi } from "vitest";
import JSZip from "jszip";
import { loadProject } from "./projectUtils.js";
import { cropFromLegacy } from "../layout/crop.js";

// Minimal 1x1 JPEG.
const JPEG_BYTES = Uint8Array.from(
  atob(
    "/9j/4AAQSkZJRgABAQEAYABgAAD/2wBDAAEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQH/wAALCAABAAEBAREA/8QAFAABAAAAAAAAAAAAAAAAAAAACf/EABQQAQAAAAAAAAAAAAAAAAAAAAD/2gAIAQEAAD8AKp//2Q==",
  ),
  (c) => c.charCodeAt(0),
);

// A version 1 project: one page, two images, the second recorded with the wrong extension.
const legacyZip = async ({ secondFileName }) => {
  const zip = new JSZip();
  zip.file(
    "project.json",
    JSON.stringify({
      version: "1.0.0",
      pages: [
        {
          id: "page-1",
          images: [
            { id: "a", filename: "image_a.jpg", originalFileName: "0001.JPG", originalIndex: 0 },
            { id: "b", filename: secondFileName, originalFileName: "0002.JPG", originalIndex: 1 },
          ],
        },
      ],
      availableImages: [],
    }),
  );
  zip.file("images/image_a.jpg", JPEG_BYTES);
  zip.file("images/image_b.jpg", JPEG_BYTES);
  return zip.generateAsync({ type: "arraybuffer" });
};

describe("loadProject", () => {
  it("resolves images whose recorded extension does not match the stored file", async () => {
    // The v1 exporter wrote ".png" for an image it had stored as ".jpg".
    const project = await loadProject(await legacyZip({ secondFileName: "image_b.png" }));

    const images = project.pages[0].images;
    expect(images).toHaveLength(2);
    expect(images.every((image) => image.src.startsWith("data:image/jpeg"))).toBe(true);
  });

  it("reports every image it loaded, not only the ones with an exact filename match", async () => {
    const seen = [];
    await loadProject(await legacyZip({ secondFileName: "image_b.png" }), (progress) => seen.push(progress));

    expect(seen).toHaveLength(2);
    expect(seen.at(-1)).toMatchObject({ current: 2, total: 2 });
  });

  it("rejects when an image is genuinely absent from the zip", async () => {
    await expect(loadProject(await legacyZip({ secondFileName: "image_missing.jpg" }))).rejects.toThrow(
      /missing images\/image_missing\.jpg/,
    );
  });
});

// A version 1 page stored pan offsets in pixels of a 480px-wide preview, with no frame or photo size.
const croppedZip = async ({ settings, layoutId, cropping }) => {
  const zip = new JSZip();
  const image = (id) => ({ id, filename: `image_${id}.jpg`, originalIndex: 0, cropping });
  zip.file(
    "project.json",
    JSON.stringify({ version: "1.0.0", settings, pages: [{ id: "p", layoutId, images: [image("a"), image("b")] }] }),
  );
  zip.file("images/image_a.jpg", JPEG_BYTES);
  zip.file("images/image_b.jpg", JPEG_BYTES);
  return zip.generateAsync({ type: "arraybuffer" });
};

describe("loadProject: version 1 crops", () => {
  const stubPhotoSize = (width, height) =>
    vi.stubGlobal("createImageBitmap", async () => ({ width, height, close() {} }));
  afterEach(() => vi.unstubAllGlobals());

  const landscape = { pageSize: "a4", orientation: "landscape" };

  it("turns pixel offsets into the same crop the old preview showed", async () => {
    // Left and Right on A4: each frame is 240 x 339.4px. A 2000x1000 photo covers it at 678.8 x 339.4,
    // leaving 438.8px of horizontal slack, so an offset of half that pins the photo's left edge.
    stubPhotoSize(2000, 1000);
    const slack = 2 * ((480 * 210) / 297) - 240;
    const cropping = { scale: 1, cropOffsetX: slack / 2, cropOffsetY: 0 };
    const project = await loadProject(await croppedZip({ settings: landscape, layoutId: "2-horizontal", cropping }));

    const crop = cropFromLegacy(project.pages[0].images[0]);
    expect(crop.x).toBeCloseTo(0);
    expect(crop.y).toBe(0.5);
  });

  it("measures the frame inside an enabled page border, ignoring the picture gap", async () => {
    stubPhotoSize(2000, 1000);
    const settings = { ...landscape, pageBorderWidth: 29.7, pictureBorderWidth: 5 };
    const cropping = { scale: 1, cropOffsetX: 10, cropOffsetY: 0 };
    const zip = await JSZip.loadAsync(await croppedZip({ settings, layoutId: "2-horizontal", cropping }));
    const meta = JSON.parse(await zip.file("project.json").async("string"));
    meta.pages[0].enableLeftPageBorder = true;
    zip.file("project.json", JSON.stringify(meta));
    const project = await loadProject(await zip.generateAsync({ type: "arraybuffer" }));

    // 29.7mm of a 297mm page is 48px of the 480px preview.
    expect(project.pages[0].images[0].previewWidth).toBeCloseTo((480 - 48) / 2);
  });

  it("keeps the layout of a portrait page saved with the old id suffix", async () => {
    stubPhotoSize(1000, 1000);
    const settings = { pageSize: "a4", orientation: "portrait" };
    const cropping = { scale: 1, cropOffsetX: 0, cropOffsetY: 0 };
    const project = await loadProject(await croppedZip({ settings, layoutId: "2-70-30-portrait", cropping }));

    expect(project.pages[0].layoutId).toBe("2-70-30");
  });
});

describe("loadProject: version 1 page borders", () => {
  const load = async (page) => {
    const zip = new JSZip();
    zip.file("project.json", JSON.stringify({ version: "1.0.0", pages: [{ id: "p", images: [], ...page }] }));
    return (await loadProject(await zip.generateAsync({ type: "arraybuffer" }))).pages[0];
  };
  const sides = (page) => ["Top", "Right", "Bottom", "Left"].map((side) => page[`enable${side}PageBorder`]);

  it("frames all four sides for files saved before borders were per side", async () => {
    expect(sides(await load({ enablePageBorder: true }))).toEqual([true, true, true, true]);
    expect(sides(await load({ enablePageBorder: false }))).toEqual([false, false, false, false]);
  });

  it("leaves per-side choices alone", async () => {
    const page = await load({ enablePageBorder: true, enableTopPageBorder: true, enableLeftPageBorder: false });
    expect(sides(page)).toEqual([true, undefined, undefined, false]);
  });
});
