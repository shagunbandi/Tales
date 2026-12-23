import { describe, it, expect } from "vitest";
import { TEMPLATES } from "./templates.js";
import { getLayouts, gridLayout, resolveLayout, transposeName } from "./layouts.js";
import { getImageRects } from "./geometry.js";
import { getPageSizeMm } from "./pageSize.js";
import { getCropSourceRect } from "./crop.js";

const tiles = ({ rows, cols, cells, open }) => {
  const seen = new Set();
  for (const [r, c, rs, cs] of cells)
    for (let i = r; i < r + rs; i++)
      for (let j = c; j < c + cs; j++) {
        if (i >= rows || j >= cols || seen.has(`${i},${j}`)) return false;
        seen.add(`${i},${j}`);
      }
  return open ? seen.size < rows * cols : seen.size === rows * cols;
};

const page = (count, extra = {}) => ({ images: Array(count).fill({}), ...extra });

describe("layouts", () => {
  it("every template has one cell per image and tiles its grid, or is marked open", () => {
    for (const [count, layouts] of Object.entries(TEMPLATES))
      for (const l of layouts) {
        expect(l.cells.length, l.id).toBe(Number(count));
        expect(tiles(l), l.id).toBe(true);
      }
  });

  it("generated grids tile for counts without templates", () => {
    for (let n = 1; n <= 40; n++) expect(tiles(gridLayout(n)), `grid ${n}`).toBe(true);
    expect(getLayouts(13)[0].cells).toHaveLength(13);
  });

  it("keeps the layout id across orientations and falls back when count changes", () => {
    expect(resolveLayout(2, "2-70-30", true).id).toBe("2-70-30");
    expect(resolveLayout(2, "2-70-30", true).rows).toBe(10);
    expect(resolveLayout(3, "2-70-30").id).toBe(TEMPLATES[3][0].id);
  });

  it("transposes the name with the grid in portrait", () => {
    expect(resolveLayout(2, "2-horizontal").name).toBe("Left and Right");
    expect(resolveLayout(2, "2-horizontal", true).name).toBe("Top and Bottom");
    expect(resolveLayout(3, "3-large-left", true).name).toBe("Large Top + 2 Bottom");
    expect(resolveLayout(6, "6-grid-2x3", true).name).toBe("3x2 Grid");
    expect(resolveLayout(6, "6-featured-top-right-3x3", true).name).toBe("Featured Bottom-Left (3x3)");
    // Names on the diagonal are unchanged.
    expect(resolveLayout(5, "5-featured-top-left", true).name).toBe("Featured Top-Left");
  });
  it("flipping a name twice returns the original", () => {
    for (const layouts of Object.values(TEMPLATES))
      for (const layout of layouts) expect(transposeName(transposeName(layout.name)), layout.id).toBe(layout.name);
  });

  it("no two layouts for a count share a name or a shape", () => {
    for (const [count, layouts] of Object.entries(TEMPLATES)) {
      const names = layouts.map((l) => l.name);
      const shapes = layouts.map((l) => `${l.rows}x${l.cols}:${JSON.stringify(l.cells)}`);
      expect(new Set(names).size, count).toBe(names.length);
      expect(new Set(shapes).size, count).toBe(shapes.length);
    }
  });
});

describe("getImageRects", () => {
  it("follows paper size and orientation", () => {
    const settings = { pageSize: "legal", orientation: "portrait" };
    const [rect] = getImageRects(page(1), settings);
    expect(rect).toEqual({ x: 0, y: 0, ...getPageSizeMm(settings) });
    expect(rect.height).toBeCloseTo(355.6);
  });

  it("insets only enabled page borders", () => {
    const settings = { pageBorderWidth: 10 };
    const [rect] = getImageRects(page(1, { enableLeftPageBorder: true, enableBottomPageBorder: true }), settings);
    expect(rect).toEqual({ x: 10, y: 0, width: 287, height: 200 });
  });

  it("puts picture borders only between images, gap equals border width", () => {
    const settings = { pictureBorderWidth: 4 };
    const [a, b] = getImageRects(page(2, { layoutId: "2-horizontal" }), settings);
    expect(a.x).toBe(0);
    expect(b.x - (a.x + a.width)).toBeCloseTo(4);
    expect(b.x + b.width).toBeCloseTo(297);
    expect(getImageRects(page(2, { layoutId: "2-horizontal", enablePageBorder: false }), settings)[0].width).toBe(
      148.5,
    );
  });
});

describe("getCropSourceRect", () => {
  it("centres a cover crop by default", () => {
    expect(getCropSourceRect(400, 200, 100, 100)).toEqual({ x: 100, y: 0, width: 200, height: 200 });
  });

  it("zooms around the focal point", () => {
    expect(getCropSourceRect(400, 200, 100, 100, { zoom: 2, x: 1, y: 0 })).toEqual({
      x: 300,
      y: 0,
      width: 100,
      height: 100,
    });
  });
});
