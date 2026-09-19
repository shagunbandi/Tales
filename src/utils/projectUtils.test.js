import { describe, expect, it } from "vitest";
import JSZip from "jszip";
import { loadProject } from "./projectUtils.js";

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
