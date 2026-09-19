import { describe, it, expect } from "vitest";
import { albumImages, dataUrlToBlob, fromRecord, planImageWrites, recordImageIds, toRecord } from "./storageUtils.js";

const img = (id) => ({ id, src: `data:image/jpeg;base64,${id}`, name: id, originalIndex: 0 });
const album = () => ({
  pages: [{ id: "page-1", layoutId: "grid", color: "#fff", images: [img("a"), img("b")] }],
  pool: [img("c")],
  settings: { pageSize: "A4" },
});

describe("state record", () => {
  it("keeps everything except the image bytes", () => {
    const record = toRecord(album());
    expect(record.schema).toBe(2);
    expect(record.pages[0]).toMatchObject({ id: "page-1", layoutId: "grid", color: "#fff" });
    expect(record.pages[0].images).toEqual([
      { id: "a", name: "a", originalIndex: 0 },
      { id: "b", name: "b", originalIndex: 0 },
    ]);
    expect(record.pool[0].src).toBeUndefined();
    expect(JSON.stringify(record)).not.toContain("data:");
  });

  it("round-trips through the image store", () => {
    const original = album();
    const record = toRecord(original);
    const srcById = new Map(recordImageIds(record).map((id) => [id, `data:image/jpeg;base64,${id}`]));
    expect(fromRecord(record, srcById)).toEqual({ ...original, missing: undefined });
  });

  it("drops images whose blob is gone instead of restoring them without a source", () => {
    const restored = fromRecord(toRecord(album()), new Map([["a", "data:image/jpeg;base64,a"]]));
    expect(restored.pages[0].images.map((image) => image.id)).toEqual(["a"]);
    expect(restored.pool).toEqual([]);
  });

  it("migrates the old single-record format, which had data URLs inline", () => {
    const legacy = {
      version: "1.0",
      pages: [{ id: "page-1", images: [{ id: "a", src: "data:image/jpeg;base64,a" }] }],
      availableImages: [{ id: "c", src: "data:image/jpeg;base64,c" }],
      settings: { pageSize: "A3" },
    };
    expect(fromRecord(legacy)).toEqual({
      pages: legacy.pages,
      pool: legacy.availableImages,
      settings: { pageSize: "A3" },
    });
  });

  it("returns null when nothing is stored", () => {
    expect(fromRecord(null)).toBeNull();
  });
});

describe("planImageWrites", () => {
  it("writes only the images not stored yet, and never plans a deletion", () => {
    // A second tab holds a different album; its blobs are in the store but not in this one.
    const write = planImageWrites(albumImages(album()), new Set(["a", "other-tab-image"]));
    expect(write.map((image) => image.id)).toEqual(["b", "c"]);
  });

  it("writes nothing when only pages or settings changed", () => {
    expect(planImageWrites(albumImages(album()), new Set(["a", "b", "c"]))).toEqual([]);
  });

  it("collects each image once, from pages and the pool together", () => {
    const shared = { pages: [{ images: [img("a"), img("a")] }], pool: [img("a"), img("c")] };
    expect(albumImages(shared).map((image) => image.id)).toEqual(["a", "c"]);
  });
});

describe("record version", () => {
  it("refuses a record written by a newer version instead of mangling it", () => {
    expect(() => fromRecord({ schema: 3, pages: [], pool: [] })).toThrow(/newer version/);
  });
});

describe("dataUrlToBlob", () => {
  it("decodes base64 payloads with their mime type", async () => {
    const blob = dataUrlToBlob("data:image/png;base64,AAEC");
    expect(blob.type).toBe("image/png");
    expect(new Uint8Array(await blob.arrayBuffer())).toEqual(new Uint8Array([0, 1, 2]));
  });

  it("decodes plain (non-base64) payloads", async () => {
    const blob = dataUrlToBlob("data:text/plain,hello%20there");
    expect(await blob.text()).toBe("hello there");
  });

  it("throws on anything that is not a data URL, rather than storing garbage", () => {
    expect(() => dataUrlToBlob("blob:http://localhost/9b1c")).toThrow(/not a data URL/);
    expect(() => dataUrlToBlob(undefined)).toThrow(/not a data URL/);
  });
});
