# 01 — Page size, orientation & layout rendering

Root cause behind most issues here: **image positions are stored in state as preview pixels** (`x`, `y`, `previewWidth`, `previewHeight`) and recomputed by ~8 different code paths, each with its own border math. Anything that changes the page geometry has to remember to rewrite every page, and most paths don't.

## Critical

### L1. Changing page size does not re-layout pages

**Where:** `src/hooks/useImageManagement.js:76-129` (effects exist only for `pageBorderWidth` and `orientation`)
**Problem:** Preview width is fixed (480px) and height derives from the paper ratio. Switching A4 → Legal changes height 339 → 291px but stored positions stay A4-sized: bottom row spills off the page in preview and PDF. Legal → A4 leaves an empty strip at the bottom.
**Fix:** Stop storing positions. Derive rects at render time from `(page.layoutId, image count, settings)`.

### L2. Double border offset in auto-arrange

**Where:** `src/utils/fullCoverLayoutUtils.js:36-80` + `:229-234`
**Problem:** `arrangeImagesFullCover` shrinks the usable area by the per-side page borders and adds `offsetX/offsetY`; `arrangeImagesHardcoded` then adds `getPreviewBorderWidth()` _again_ (gated on `enablePageBorder`, which is the picture-border flag). With `pageBorderWidth > 0` every image is shifted right/down by one border width and overflows the right/bottom edge — in the PDF spread, into the facing page.
**Fix:** One geometry function; borders applied once.

### L3. Four inconsistent border models

**Where:** `recalculatePositionsPreservingLayout` (per-side flags), `reapplyCurrentLayout` / `isLayoutApplied` / `selectLayout` / `LayoutSelectionModal` (uniform `2 * borderWidth` regardless of flags), `moveImageToPreviousPage` (no border at all), `handleDragEnd`/`addSelectedToPage` via `preserveManualLayout` (no border, ignores hardcoded layouts, uses `maxImagesPerRow` grid).
**Problem:** Result depends on which button was pressed last. "Choose Layout" with only the right border enabled insets all four sides; dragging an image onto a page discards the chosen layout and any borders.
**Fix:** Same as L1.

### L4. Orientation change drops page borders and chosen layout

**Where:** `useImageManagement.js:104-129`
**Problem:** Calls `arrangeImages(images, w, h, settings)` without `pageData`, so per-side borders are ignored and `layoutId` is replaced with the first layout for the count.
**Fix:** Same as L1.

### L0. 13 of 110 layout templates are broken

**Where:** `src/utils/hardcodedLayouts.js` (the comment says invalid ones were filtered, but `filterValidLayouts` is never called)
**Problem:** Checked every template for overlaps and uncovered cells:

- overlapping images: `7-corner-focus`, `7-featured-center-2`, `8-featured-left`, `8-featured-right`, `9-featured-center-3x3`
- empty cells (bare background on a "full cover" page): `7-t-shape` (2), `8-featured-center-2` (2), `10-pyramid` (4), `10-magazine-style` (2), `10-featured-center-2` (15 of 25 cells), `11-diagonal-flow` (1), `11-featured-center-3x4` (2), `12-featured-center-4x4` (1)
  **Fix:** Delete them, and add a test that checks every template for full coverage with no overlap.

## High

### L5. Edited crops are baked at preview resolution and go stale

**Where:** `FullCoverImage.jsx:79-111`, `pdfUtils.js:181-205`, `projectUtils.js:398-425`, `imageCropUtils.js:317`
**Problem:** Crop edit renders a PNG sized to the cell in _preview pixels_ (~100–480px) and replaces `src`. The PDF re-crops using the same preview-pixel box → low-resolution output. `cropOffsetX/Y` are preview pixels, so after any cell size change (page size, orientation, layout, border) the crop is wrong.
**Fix:** Store crop as resolution-independent values (zoom + focal point in 0..1). Preview renders with CSS (`object-fit: cover`, `object-position`, `transform: scale`); PDF crops from the original at print resolution.

### L6. PDF crop resolution ~2px per mm (~50 DPI)

**Where:** `pdfUtils.js:260-266`
**Problem:** `cropForFullCover(src, allocatedWidth * 2, allocatedHeight * 2)` — `allocatedWidth` is in **mm**. A 150mm cell becomes a 300px image.
**Fix:** Crop in source pixels (never upscale), or place the full image with a clip path.

### L7. Picture border width differs between preview and PDF

**Where:** `FullCoverImage.jsx:115-136` (CSS border inside each box → gap = 2×width), `pdfUtils.js:208-251` (stroke centered on edge → gap = 1×width, drawn over the image)
**Problem:** Preview shows gaps twice as wide as the PDF. Adjacency is found by an O(n²) geometric search with pixel tolerance, per image, per render.
**Fix:** Inset interior edges by `width/2` in the geometry function. Page colour shows through, so there's nothing to draw, and it's the same in preview and PDF. Grid spans already say which edges are interior (no search needed).

### L8. Portrait pages are clipped in the preview

**Where:** `PagePreview.jsx:363` `maxHeight: portrait ? 600 : 400`
**Problem:** A4 portrait preview is 679px tall, Letter 621px; the page background stops at 600px while images keep going.
**Fix:** Remove `maxHeight`; size the page with `aspect-ratio`.

### L9. Page borders drawn twice

**Where:** `PagePreview.jsx:367-434`, `pdfUtils.js:404-455`
**Problem:** Images are already inset by the border, and the strips use the page colour, so they're painted over plain background. Redundant code in both renderers.
**Fix:** Delete; the inset is the border.

### L10. Global module-level layout state

**Where:** `src/utils/layoutCycling.js:13` (`pageLayoutState` Map)
**Problem:** Not persisted, not reset on clear/remove page, keyed by page id, holds stale layouts across orientation changes. `getCurrentLayoutInfo` runs on every `PagePreview` render and does `layouts × images` position comparisons to _guess_ the current layout (N+1 per page render), even though `page.layoutId` is stored. The header says "Layout 1/12" even when a different layout is applied (`LayoutSelectionModal` always gets `currentLayoutId={null}`).
**Fix:** Delete the file. Use `page.layoutId`.

### L16. "Shuffle Images" and "Move image back" reset the chosen layout

**Where:** `randomizeUtils.js:19-37`, `useImageManagement.js:1162` (`arrangeImagesWithCorrectLayout(..., false)`)
**Problem:** Both call `arrangeImages`, which ignores `page.layoutId` and always picks the first template. The button's tooltip says "within same layout". `autoArrangePage` does the same.
**Fix:** Shuffle = shuffle the `images` array order. Layout comes from `layoutId`.

## Medium

### L11. Per-paper-size layouts are dead data

**Where:** `hardcodedLayouts.js:1498-1722` (Letter/Legal blocks), `:1724-1732`, `getHardcodedLayoutsKey` in `constants.js`
**Problem:** All sizes map to the A4 set, so ~220 lines are unused, plus the key mapping. `filterValidLayouts`, `validateLayout`, `getAllLayouts`, `getLayoutSelectionOptions`, `hasHardcodedLayouts`, `detectCurrentLayoutId` (always null), `SUPPORTED_PAPER_SIZES` aren't used by the app.
**Fix:** One layout table keyed by image count. Delete the rest.

### L12. No layouts for 13–15 or >16 images, so a separate grid engine is used

**Where:** `fullCoverLayoutUtils.js:237-1086`
**Problem:** Grid, "smart" scoring, flexible templates, backtracking generators (~850 lines) exist only to cover missing counts. The flexible path is unreachable (`_fullCoverLayoutType` is always `"hardcoded"`).
**Fix:** Generate a plain `rows × cols` grid in the same layout format for counts without templates (the last row spans to fill). Delete the engine.

### L13. Paper sizes are duplicated four times

**Where:** `PAGE_SIZES`, `PAGE_SIZE_LABELS`, `getHardcodedLayoutsKey`, and landscape/portrait swap logic copied into `constants.js`, `layoutUtils.previewToMm`, `pdfUtils`, `FullCoverImage`, `AlbumViewModal`, `imageOptimizationUtils`
**Fix:** A single `getPageSizeMm(settings)` returns `{ width, height }` for the orientation. `PAGE_SIZES[k].name` is the label.

### L14. Portrait layouts only transpose

**Where:** `hardcodedLayouts.js:1764`
**Problem:** Fine, but it gives ids a `-portrait` suffix, so a saved `layoutId` stops matching after an orientation flip.
**Fix:** Keep the base id; transpose geometry only.

### L15. Letter size is rounded

**Where:** `constants.js` `letter: 279 × 216`
**Problem:** Real size is 279.4 × 215.9 mm; Legal is 355.6 × 215.9. The PDF comes out 0.4mm off.
**Fix:** Use exact values.

## Low

- `PageImage` in `PagePreview.jsx:503-659` is unreachable (design style is always full cover) and uses `HiChevronLeft/Right` without importing them.
- `page.imageBorderColor` / `changeImageBorderColor` / `fullCoverBorderColor` are written but never rendered.
- `PagePreview` scale uses `window.resize` only; the container can change width without a window resize. Using CSS percentages / `aspect-ratio` removes the measurement entirely.
- `LayoutPreviewCard` recomputes rects in a `useEffect` + `setState` (extra render per card); it's a pure computation.
