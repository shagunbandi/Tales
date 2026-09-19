import { describe, it, expect } from "vitest";
import { fitWithin, mmToPx, MAX_IMAGE_AREA, MAX_IMAGE_PX, processFiles } from "./imageUtils.js";
import { getCropSourceRect } from "../layout/crop.js";

describe("fitWithin", () => {
  it("never upscales", () => {
    expect(fitWithin(800, 600, 4000)).toEqual({ width: 800, height: 600 });
  });

  it("caps the long side and keeps the aspect ratio", () => {
    expect(fitWithin(8000, 4000, 4000)).toEqual({ width: 4000, height: 2000 });
    expect(fitWithin(4000, 8000, 4000)).toEqual({ width: 2000, height: 4000 });
  });

  it("honours both axes of the box", () => {
    expect(fitWithin(1000, 1000, 500, 200)).toEqual({ width: 200, height: 200 });
  });

  it("never returns a zero dimension", () => {
    expect(fitWithin(1000, 2, 10)).toEqual({ width: 10, height: 1 });
  });
});

describe("print cell sizing", () => {
  // A landscape photo cover-cropped into a full-bleed A4 page must still fill the cell at 300 DPI:
  // the crop throws pixels away, so the stored image has to keep enough of them.
  it("reaches full print resolution for a source whose shape differs from the cell", () => {
    const stored = fitWithin(6000, 4000, MAX_IMAGE_PX);
    const source = getCropSourceRect(stored.width, stored.height, 297, 210);
    const cell = fitWithin(source.width, source.height, mmToPx(297), mmToPx(210));
    expect(cell.width).toBeGreaterThanOrEqual(mmToPx(297) - 1);
    expect(cell.height).toBeGreaterThanOrEqual(mmToPx(210) - 1);
  });

  // A full-bleed A3 cell would need 17.4 MP, past what phone browsers will put on a canvas,
  // so the largest paper prints slightly under 300 DPI. Everything up to A4 is unaffected.
  it("never exceeds the canvas area limit", () => {
    for (const [w, h] of [
      [6000, 6000],
      [6000, 4500],
      [12000, 3000],
    ]) {
      const fitted = fitWithin(w, h, MAX_IMAGE_PX);
      expect(fitted.width * fitted.height, `${w}x${h}`).toBeLessThanOrEqual(MAX_IMAGE_AREA);
    }
  });
});

describe("the upload cap", () => {
  it("is the long side of the largest paper (A3, 420 mm) at 300 DPI", () => {
    expect(mmToPx(420)).toBe(4961);
    expect(MAX_IMAGE_PX).toBe(4961);
  });
});

// jsdom cannot decode images, so every candidate file fails: this only checks how files are sorted
// into "not an image", "HEIC the browser can't open" and "couldn't read".
describe("processFiles", () => {
  const file = (name, type = "") => new File(["x"], name, { type });

  it("reports HEIC separately from other failures and from non-images", async () => {
    await expect(
      processFiles([file("notes.txt", "text/plain"), file("a.heic"), file("b.jpg", "image/jpeg")]),
    ).rejects.toThrow(/aren't images: notes\.txt.*HEIC\/HEIF.*a\.heic.*Couldn't read b\.jpg/s);
  });

  it("falls back to a generic message when nothing was selected", async () => {
    await expect(processFiles([])).rejects.toThrow(/No supported images found/);
  });
});
