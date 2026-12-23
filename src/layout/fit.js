import { getImageRects } from "./geometry.js";
import { getLayouts, resolveLayout } from "./layouts.js";
import { isPortrait } from "./pageSize.js";

// Trying every order is only affordable for small pages; larger ones keep theirs.
const MAX_REORDER = 8;

// Share of a photo cut away by covering a cell. Both arguments are width / height.
export const cropLoss = (photo, cell) => 1 - Math.min(photo / cell, cell / photo);

function* permutations(items) {
  if (items.length <= 1) return yield items;
  for (const [i, item] of items.entries())
    for (const rest of permutations(items.toSpliced(i, 1))) yield [item, ...rest];
}

const areas = (layout) => layout.cells.map(([, , rows, cols]) => rows * cols);

// Only layouts that fill the page are considered: cutting a photo is preferred to leaving bare page.
// The layout and photo order that cut the least off a page's photos. `aspects` are width / height,
// in the page's current order. A photo that alone had the biggest cell keeps a biggest cell.
export function fitPage(page, aspects, settings) {
  const count = aspects.length;
  const portrait = isPortrait(settings);
  const current = resolveLayout(count, page.layoutId, portrait);
  const currentAreas = areas(current);
  const largest = Math.max(...currentAreas);
  const hero = currentAreas.filter((a) => a === largest).length === 1 ? currentAreas.indexOf(largest) : -1;
  const identity = aspects.map((_, i) => i);
  const orders = count <= MAX_REORDER ? [...permutations(identity)] : [identity];

  let best;
  for (const layout of getLayouts(count, portrait).filter((l) => !l.open)) {
    const sizes = areas(layout);
    const cells = getImageRects({ ...page, layoutId: layout.id }, settings).map((r) => r.width / r.height);
    for (const order of orders) {
      if (hero >= 0 && sizes[order.indexOf(hero)] !== Math.max(...sizes)) continue;
      const losses = order.map((image, cell) => cropLoss(aspects[image], cells[cell]));
      const moved = order.filter((image, cell) => image !== cell).length;
      const score =
        losses.reduce((a, b) => a + b, 0) / count +
        0.1 * Math.max(...losses) +
        0.002 * moved + // between near-equals, leave the page as it was
        (layout.id === current.id ? 0 : 0.001);
      if (!best || score < best.score) best = { layoutId: layout.id, order, score };
    }
  }
  return { layoutId: best.layoutId, order: best.order };
}
