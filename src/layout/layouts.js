import { TEMPLATES } from "./templates.js";

// Reflecting a grid across its diagonal also reflects the wording of its name:
// left becomes top, a row becomes a column, an NxM grid becomes MxN. Top-left and
// bottom-right corners are on the diagonal, so they stay put.
const FLIPPED_WORDS = {
  Left: "Top",
  Top: "Left",
  Right: "Bottom",
  Bottom: "Right",
  Row: "Column",
  Column: "Row",
  Rows: "Columns",
  Columns: "Rows",
  Horizontal: "Vertical",
  Vertical: "Horizontal",
  Wide: "Tall",
  Tall: "Wide",
  Narrow: "Short",
  Short: "Narrow",
  "Top-Right": "Bottom-Left",
  "Bottom-Left": "Top-Right",
  "Top-Left": "Top-Left",
  "Bottom-Right": "Bottom-Right", // on the diagonal, so unchanged
};
// Longest key first: "-" is a word boundary, so \b alone would let Top match inside Top-Left.
const FLIPPABLE = new RegExp(
  `\\b(?:${Object.keys(FLIPPED_WORDS)
    .sort((a, b) => b.length - a.length)
    .join("|")}|(\\d+)x(\\d+))\\b`,
  "g",
);

export const transposeName = (name) => name.replace(FLIPPABLE, (word, a, b) => (a ? `${b}x${a}` : FLIPPED_WORDS[word]));

const transpose = (layout) => ({
  ...layout,
  name: transposeName(layout.name),
  rows: layout.cols,
  cols: layout.rows,
  cells: layout.cells.map(([r, c, rs, cs]) => [c, r, cs, rs]),
});

const gcd = (a, b) => (b ? gcd(b, a % b) : a);

// Plain grid for counts without templates; the last row stretches to fill.
export function gridLayout(count) {
  const perRow = Math.ceil(Math.sqrt(count));
  const rows = Math.ceil(count / perRow);
  const lastRow = count - perRow * (rows - 1);
  const cols = (perRow * lastRow) / gcd(perRow, lastRow);
  const cells = Array.from({ length: count }, (_, i) => {
    const row = Math.floor(i / perRow);
    const inRow = row === rows - 1 ? lastRow : perRow;
    const span = cols / inRow;
    return [row, (i % perRow) * span, 1, span];
  });
  return { id: `grid-${count}`, name: "Grid", rows, cols, cells };
}

const cache = new Map();

// Layouts for an image count, oriented for the page. Ids are orientation-independent.
export function getLayouts(count, portrait = false) {
  if (count < 1) return [];
  const key = `${count}-${portrait}`;
  if (!cache.has(key)) {
    const base = TEMPLATES[count] ?? [gridLayout(count)];
    cache.set(key, portrait ? base.map(transpose) : base);
  }
  return cache.get(key);
}

// The page's chosen layout if it still fits the image count, else the default.
export function resolveLayout(count, layoutId, portrait = false) {
  const layouts = getLayouts(count, portrait);
  return layouts.find((l) => l.id === layoutId) ?? layouts[0] ?? null;
}
