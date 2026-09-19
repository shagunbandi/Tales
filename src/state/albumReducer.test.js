import { describe, it, expect } from "vitest";
import { albumReducer, initialAlbum } from "./albumReducer.js";
import { cropFromLegacy } from "../layout/crop.js";

const run = (state, ...actions) => actions.reduce(albumReducer, state);
const img = (id, originalIndex) => ({ id, src: `data:${id}`, name: id, originalIndex });
const ids = (images) => images.map((image) => image.id);

const withPage = () => {
  const state = run(
    initialAlbum,
    { type: "hydrate", pool: [img("a", 0), img("b", 1), img("c", 2)] },
    { type: "addPage" },
  );
  return run(state, { type: "addImagesToPage", pageId: state.pages[0].id, imageIds: ["c", "a"] });
};

describe("albumReducer", () => {
  it("moves images between pool and page without duplicates, pool stays in upload order", () => {
    let state = withPage();
    const pageId = state.pages[0].id;
    expect(ids(state.pool)).toEqual(["b"]);
    expect(ids(state.pages[0].images)).toEqual(["c", "a"]);

    state = run(state, { type: "returnImage", pageId, index: 0 }, { type: "returnImage", pageId, index: 5 });
    expect(ids(state.pool)).toEqual(["b", "c"]);
    state = run(state, { type: "removePage", pageId });
    expect(ids(state.pool)).toEqual(["a", "b", "c"]);
    expect(state.pages).toEqual([]);
  });

  it("numbers new uploads after every existing image, including placed ones", () => {
    const state = run(withPage(), { type: "appendUploads", images: [img("d", 0)] });
    expect(state.pool.find((i) => i.id === "d").originalIndex).toBe(3);
  });

  it("resets the crop when an image leaves its cell", () => {
    let state = withPage();
    const [from] = state.pages;
    state = run(
      state,
      { type: "addPage" },
      { type: "setCrop", pageId: from.id, index: 0, crop: { zoom: 2, x: 0, y: 0 } },
    );
    state = run(state, { type: "moveImageToPage", fromId: from.id, index: 0, toId: state.pages[1].id });
    expect(state.pages[1].images[0]).toMatchObject({ id: "c", crop: { zoom: 1 } });
  });

  it("merges another project with fresh ids and indices", () => {
    const state = run(withPage(), { type: "merge", pages: [{ id: "1", images: [img("a", 0)] }], pool: [img("b", 1)] });
    const all = [...state.pool, ...state.pages.flatMap((p) => p.images)];
    expect(new Set(ids(all)).size).toBe(all.length);
    expect(new Set(all.map((i) => i.originalIndex)).size).toBe(all.length);
    expect(state.pages[1].id).not.toBe("1");
  });

  it("auto-arranges the pool evenly over the remaining page slots", () => {
    const pool = Array.from({ length: 10 }, (_, i) => img(`i${i}`, i));
    const state = run(
      initialAlbum,
      { type: "hydrate", pool },
      { type: "autoArrange", settings: { maxNumberOfPages: 4, imagesPerPage: 10 } },
    );
    expect(state.pages.map((p) => p.images.length)).toEqual([3, 3, 2, 2]);
    expect(state.pool).toEqual([]);
  });

  it("hydrates legacy pages: drops stored positions, restores originals", () => {
    const legacy = {
      id: "p",
      color: { color: "#000" },
      images: [{ ...img("a", 0), src: "data:cropped", originalSrc: "data:a", x: 5, previewWidth: 10 }],
    };
    const [page] = run(initialAlbum, { type: "hydrate", pages: [legacy] }).pages;
    expect(page.images[0]).toEqual({
      id: "a",
      src: "data:a",
      name: "a",
      originalIndex: 0,
      crop: { zoom: 1, x: 0.5, y: 0.5 },
    });
    expect(page.enablePageBorder).toBe(true);
  });
});

describe("cropFromLegacy", () => {
  it("converts pixel offsets to a focal point", () => {
    // 200x100 image in a 100x100 cell: cover scale 1, 100px of horizontal slack. Offset +50 = image dragged fully right.
    expect(
      cropFromLegacy({
        scale: 1,
        cropOffsetX: 50,
        previewWidth: 100,
        previewHeight: 100,
        originalWidth: 200,
        originalHeight: 100,
      }),
    ).toEqual({ zoom: 1, x: 0, y: 0.5 });
  });
});
