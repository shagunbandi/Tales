import { getPageSizeMm, isPortrait } from "./pageSize.js";
import { resolveLayout } from "./layouts.js";

// Image rectangles in mm for a page. The single source of truth for preview and PDF.
// Page borders inset the whole grid; picture borders inset interior edges by half the width each,
// so the page colour shows through as the border.
export function getImageRects(page, settings) {
  const size = getPageSizeMm(settings);
  const layout = resolveLayout(page.images.length, page.layoutId, isPortrait(settings));
  if (!layout) return [];

  const border = settings?.pageBorderWidth || 0;
  const left = page.enableLeftPageBorder ? border : 0;
  const top = page.enableTopPageBorder ? border : 0;
  const right = page.enableRightPageBorder ? border : 0;
  const bottom = page.enableBottomPageBorder ? border : 0;
  const cellW = (size.width - left - right) / layout.cols;
  const cellH = (size.height - top - bottom) / layout.rows;
  const half = page.enablePageBorder !== false ? (settings?.pictureBorderWidth || 0) / 2 : 0;

  return layout.cells.map(([row, col, rowSpan, colSpan]) => {
    const x0 = left + col * cellW + (col > 0 ? half : 0);
    const y0 = top + row * cellH + (row > 0 ? half : 0);
    const x1 = left + (col + colSpan) * cellW - (col + colSpan < layout.cols ? half : 0);
    const y1 = top + (row + rowSpan) * cellH - (row + rowSpan < layout.rows ? half : 0);
    return { x: x0, y: y0, width: x1 - x0, height: y1 - y0 };
  });
}
