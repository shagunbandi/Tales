# 02 — State management (`useImageManagement.js`)

Scope: `src/hooks/useImageManagement.js` (1891 lines), its tests, and the util calls it makes. Root cause for most bugs: every handler writes a different subset of `{images[].x/y/w/h/gridSpan/rowIndex, page.layoutId, per-side border flags, layoutCycling module Map}`, so these fall out of sync. The geometry itself is covered in `01-page-size-and-layout.md` (L1–L4, L10, L16). Scenarios marked "verified" were run against the real utils.

## Critical

### S1. Reloading the app or loading a project re-lays out every page

**Where:** `useImageManagement.js:39-40`, `:76-129`, `:1766`; `App.jsx:23-40`
**Problem:** `previousBorderWidth`/`previousOrientation` are seeded from the hook's **first-render** settings, which are `DEFAULT_SETTINGS` (`pageBorderWidth: 0`, `landscape`). App restores the saved settings from IndexedDB later. Once `isInitialized` is true, the effects see `stored !== previous` and run `arrangeImages()` on every page. The same happens when `handleLoadProject` calls `onSettingsLoaded` with a project whose orientation or border differs. `arrangeImages` gets no `pageData`, so:

- every chosen layout is replaced by `layouts[0]`, and `page.layoutId` still points at the old layout
- per-side borders are ignored
- with `pageBorderWidth > 0`, images move by one border width and run past the right and bottom edges (verified: page width 480, images span x 16→496)

Autosave then writes the damaged state about 1s later, so it is permanent. It happens to any user with portrait orientation or a page border, on every reload.
**Fix:** Delete both effects. Re-layout explicitly in the settings-change handler, using the same per-page function every other action uses (see S3). If an effect must stay, track the previous values with `useRef` and seed them after hydration, not at mount.

## High

### S2. The swap arrows change the page's layout shape

**Where:** `:1592-1609` → `arrangeImagesWithCorrectLayout(..., true)` `:233-250` → `layoutCycling.reapplyCurrentLayout`
**Problem:** Pages without `layoutId` (every auto-arranged page) go through `reapplyCurrentLayout`. That reads a module-level Map filled as a render side effect (`PagePreview` → `getCurrentLayoutInfo` → `ensureFullCoverState`) with `GRID` entries, so the images are re-laid out by the grid engine instead of the hardcoded template. Verified with 3 images: "large left + 2 stacked" becomes "1 wide on top + 2 below" after one swap. When the Map is empty, the swap does nothing visible, because the images keep their own `x/y`. The result depends on whether the page has rendered.
**Fix:** A swap reorders `images` and re-runs the page's layout. Use `page.layoutId`, or the default for the image count when it is unset. Drop `reapplyCurrentLayout`, `detectCurrentLayout` and `placeImagesInOrder` from the hook.

### S3. Adding images leaves the page in a state where border toggles and swaps fail silently

**Where:** `preserveManualLayout` `:274-317`, used by `:423`, `:458`, `:1064`; failure in `recalculatePositionsPreservingLayout` (`fullCoverLayoutUtils.js:139-143`), caught at `:650`, `:694`, `:738`, `:782`, `:1616`
**Problem:** Drag-drop and "add selected" place images on a naive `maxImagesPerRow` grid. The old images keep their `gridSpan`; the new ones have none. `recalculatePositionsPreservingLayout` checks only `images[0].gridSpan`, then reads `img.gridSpan.rowEnd` for every image and throws (verified: `Cannot read properties of undefined (reading 'rowEnd')`). The empty `catch` hides the error:

- **Border toggles:** the flag flips but positions are not recalculated, so the border is drawn over the images.
- **Swaps:** nothing happens and no error is shown.
- **Layout:** until the user picks one, the page also ignores hardcoded layouts and borders.

**Fix:** Adding images calls the same `layoutPage(page, settings)` as every other action (default layout for the new count, clears any mismatched `layoutId`). Delete `preserveManualLayout`.

### S4. `page.layoutId` is never updated when the image count changes

**Where:** `:1172-1176` (move back), `:1524-1533` (move between pages), `:1359-1363` (shuffle), `:419-431` / `:1060-1072` (add), `:96-100` / `:123-127` (effects)
**Problem:** Only `selectLayout` (`:1429`) writes `layoutId`, and nothing clears it. After any of the operations above, `layoutId` describes a layout that is no longer applied. Paths that honor `layoutId` (`swapImagesInPage` `:1593`, border toggles, `projectUtils.loadProject:400`) snap the page back to that layout if the image count matches again, or drop into the `gridSpan` fallback (S3) if it doesn't. Example: choose a non-default 3-image layout, move one image to the next page and back (now `layouts[0]`), then toggle a border: the page jumps back to the chosen layout. Exported projects store the stale id.
**Fix:** Make `layoutId` the only source of truth. Any action that changes the count sets `layoutId` to the default for the new count (or `null`), then derives positions from it.

### S5. "Disable all picture borders" also removes page-border insets

**Where:** `enableAllImageBorders` `:572-599` vs `togglePageBorder` `:601-614`
**Problem:** `enablePageBorder` is the picture-border flag. The bulk action recalculates positions with `{ pageBorderWidth: 0, pictureBorderWidth: 0 }`, so images expand under the page border that `PagePreview` and the PDF still draw. The per-page toggle of the **same flag** changes only the flag. The result depends on which button was used, and the next per-side border toggle moves the images back.
**Fix:** Picture borders don't affect layout (the comment at `:608` says so). Make the bulk action `setPages(prev => prev.map(p => ({ ...p, enablePageBorder: enable })))`.

### S6. Drag-and-drop does nothing on pages added by "Merge project"

**Where:** `:383-386`; ids come from `projectUtils.js:498` (`(maxPageId + index + 1).toString()`)
**Problem:** Merged pages get ids `"1"`, `"2"`, …, but `handleDragEnd` only accepts drops whose id `startsWith("page-")`. Dropping onto a merged page is silently ignored.
**Fix:** Check `pages.some(p => p.id === over.id)` (or `over.data.current?.type === "page"`, which `PagePreview` already sets) instead of the prefix.

## Medium

### S7. `originalIndex` collides after the first batch is placed

**Where:** `:326-329` → `imageUtils.js:136`; `projectUtils.mergeProject` keeps loaded indices
**Problem:** New uploads are numbered from `availableImages.length`, and that shrinks as images move to pages. Upload 3 images (0,1,2), place them all, upload 2 more: the new ones are also 0 and 1. Returning images to the pool (`findCorrectInsertPosition`, `removePage` merge) then interleaves the batches unpredictably. Two concurrent `handleFiles` calls read the same length and collide the same way. Merged projects collide too.
**Fix:** Keep a monotonic counter (`useRef`, or `max(originalIndex) + 1` over pages and pool), and remap on merge.

### S8. Stale `pages` closures and whole-array overwrites

**Where:** `:508`, `:602`, `:617`, `:1033`, `:1118`, `:1198`, `:1247`, `:1315`, `:1395`, `:1464`, `:1574`; `:1103`
**Problem:** Handlers read `pages` from the render closure, compute new images (often after an `await`), then write `{ ...page, images: computed }`. That overwrites any update to the page made in between. Two fast "move back" clicks on the same page can duplicate an image: both start from the same page and the second write restores the image the first removed, which is also back in the pool. `autoArrangeImagesToPages` sets `setAvailableImages(remainingImages)` from a snapshot taken before its `await` loop, and dragging stays enabled while it runs. Because almost every callback depends on `pages`, they are all recreated on every edit. That defeats the `React.memo` added to `PagesList`/`PagePreview` in `5973089` (which also receive `pages` directly).
**Fix:** Move the logic into a pure reducer (`useReducer`) or into `setPages(prev => …)` updaters. The layout functions are synchronous, so they can run inside. Callbacks become stable and ordering bugs go away.

### S9. Three different ways to return images to the pool

**Where:** `removePage` `:506-548`, `moveImageBack` `:1128-1151`, `moveAllImagesBack` `:1196-1243`
**Problem:**

- `removePage` returns cropped images with the cropped `src`.
- The other two restore `src` but keep `scale`/`cropOffsetX/Y`. When such an image is placed again, the preview shows the uncropped original while `pdfUtils.js:173-190` re-crops using the old offsets, so preview and PDF differ.
- `moveAllImagesBack` does a `findIndex` + `splice` per image (O(n·m)), while `removePage` already has a linear merge.

**Fix:** One pure helper, `returnToPool(pool, images)`. It strips layout and crop fields (`x, y, previewWidth, previewHeight, rowIndex, colIndex, gridSpan, scale, cropOffsetX, cropOffsetY, originalSrc`), restores `src`, and does a single sorted merge. Use it in all three places.

### S10. Layout state from the previous project survives load and clear

**Where:** `:1761` `resetPageLayoutState()`; `clearCurrentWork` `:1660-1670`; `removePage`
**Problem:** `resetPageLayoutState(pageId)` deletes one key, so calling it without an argument deletes `undefined` and nothing is cleared. Clear, remove page and merge never reset it either. Loading the same project again (same page ids), or merging after a clear (ids `"1"`, `"2"` reused), picks up the old `HARDCODED` entries in `reapplyCurrentLayout`.
**Fix:** Stop using the module Map (01 L10). Until then, add `pageLayoutState.clear()` and call it on load, merge and clear.

### S11. Errors are swallowed everywhere

**Where:** empty or comment-only `catch` at `:58`, `:213`, `:262`, `:311`, `:593`, `:650`, `:694`, `:738`, `:782`, `:829`, `:887`, `:942`, `:1001`, `:1177`, `:1423`, `:1432`, `:1511`, `:1521`, `:1557`, `:1616`, `:1666`; `storageUtils.js:54-66`
**Problem:** This is what hides S3. `selectLayout`, `swapImagesInPage` and `moveImageToPreviousPage` fail with no feedback. When IndexedDB `put` fails (for example on quota), the save falls back to writing **settings only** to localStorage and nothing tells the user, who believes the work is saved. After a reload the pages are gone.
**Fix:** Remove the try/catch around pure code, so bugs surface in dev. For user-facing actions, show one `toast.error`. On a failed save, show a persistent toast.

### S12. Startup reads the full saved state twice and waits 300ms for nothing

**Where:** `:42-67` (`loadAppState` + `setTimeout 200`), `App.jsx:23-40` (`loadAppState` + `setTimeout 100`)
**Problem:** The whole state, including every base64 image, is read from IndexedDB twice: once for pages and once for settings. `isInitialized` and `isLoadingFromStorage` are always set together. The two independent loads are also what makes S1 possible.
**Fix:** Load once in the hook and return `{ pages, availableImages, settings }`. Use a single `hydrated` flag and remove both delays.

### S13. Autosave re-serializes every image on each change

**Where:** `:70-74`, `storageUtils.js:40-53`, `:193-203`
**Problem:** Any change (a colour click, a crop, a toggle) structured-clones all pages and pool images, all base64, into IndexedDB 1s later. That is tens of MB for a typical album. Nothing flushes the pending save on `pagehide`, so edits from the last second before closing are lost.
**Fix:** Keep the debounce, add a flush on `visibilitychange`/`pagehide`, and store image blobs separately (keyed by id) from the lightweight page JSON, so edits only rewrite the JSON.

### S14. The hook tests don't test the hook, and the suite is red

**Where:** `src/hooks/__tests__/useImageManagement-layoutPreservation.test.js`, `src/__tests__/layout-preservation-integration.test.js`, `eslint.config.js:12`
**Problem:** `npx vitest run` gives 17 failed out of 41 tests, plus an unhandled `ReferenceError: indexedDB is not defined`.

- **Hook test:** all 6 tests call `result.current.loadAlbumData`, which does not exist. It mocks `nextPageLayout`/`previousPageLayout`, which also don't exist, mocks `constants.js` without `getPreviewBorderWidth`/`getHardcodedLayoutsKey`, and doesn't mock `storageUtils`. It also expects `moveImageToPreviousPage` to call `reapplyCurrentLayout`, but that code path was replaced by the hardcoded-layout branch. Even when it ran, it only asserted that a mock was called.
- **Integration test:** 6 of 7 fail on the removed `nextPageLayout` and FLEXIBLE layout cycling.

No test covers pool/page consistency, `layoutId`, or hydration. Separately, ESLint only lints `**/*.{ts,tsx}`, so `react-hooks/exhaustive-deps` has never run on this `.js` hook.
**Fix:** Delete both files. Add plain unit tests for the pure reducer/helpers from "Proposed structure":

- add → return round-trip keeps the pool order and creates no duplicates
- `selectLayout` → border toggle keeps the layout
- adding an image never produces mixed `gridSpan`
- hydration does not re-layout

Extend the ESLint `files` glob to `**/*.{js,jsx,ts,tsx}`.

## Low

### S15. About 420 lines of copy-pasted border handlers

**Where:** `:616-790` (4 per-side toggles, identical except the key), `:792-906` (spine enable/disable), `:908-1024` (all on/off)
**Problem:** There are eight copies of "find page → flip flag → recalculate → fallback". They are marked `async` and wrap synchronous work in `Promise.all` for no reason. `toggleCenterSpineBorder` doesn't toggle; it only enables. Each copy has its own empty `catch` (S11).
**Fix:** One reducer action, `setBorders(pageIds | "all", patch | (page, index) => patch)`, followed by `layoutPage`. The UI calls it as:

- per-side toggle: `setBorders([id], p => ({ [key]: !p[key] }))`
- spine: `setBorders("all", (p, i) => i % 2 ? { enableLeftPageBorder: on } : { enableRightPageBorder: on })`
- all borders: `setBorders("all", { top: on, … })`

That is about 25 lines in total.

### S16. Dead code and YAGNI

**Where / what to delete:**

- `pageProcessing`, `markPageProcessing`, `isPageProcessing` (`:1378-1391`, `:1398-1400`, `:1435`, `:1889`). `selectLayout` is synchronous, so the flag is set and cleared in the same batch and never renders. `isPageProcessing` is also a new function on every render.
- `autoArrangePage` (`:1245-1311`): passed down to `PagePreview` but never called. `randomizePage` has the same fake 200ms "50%" progress toast (`:1323-1351`).
- `changeImageBorderColor` (`:558-564`), plus the `imageBorderColor` defaults (`:51`, `:478`, `:489`): nothing reads `imageBorderColor`. `FullCoverImage` uses `page.color`.
- `moveImageToNextPage` (`:1565-1570`): a pure alias. Rename `moveImageToPreviousPage` to `moveImageToPage`.
- Classic-mode branches: `DESIGN_STYLES` only has `FULL_COVER`, so every `designStyle === "full_cover"` check is always true. Delete the `else` at `:1534-1556` and `:251-261`, and the grid in `preserveManualLayout`.
- `detectCurrentLayout` and `placeImagesInOrder` (`:136-219`): only reached when `reapplyCurrentLayout` returns a different length.
- The no-op branch `:573-576`.
- Unused imports: `randomizePageLayout`, `randomizeLayoutStructure`, `cycleLayoutStructure`, `hasHardcodedLayouts`, `COLOR_PALETTE`.
- The `progressToast` variables (`:323`, `:1676`, `:1731`, `:1795`): `toast.custom` with the same `id` already updates the toast in place.
- The duplicate `pages.length` dependency at `:547`.

### S17. Duplicated logic

**Where:**

- max-images-per-page calculation: `:391-397`, `:1036-1042`, `:1472-1478`, plus `autoArrangeUtils.js:43-49`
- the batch and single paths of `handleDragEnd` (`:399-467`) re-implement `addSelectedToPage` (`:1030-1075`)
- the progress-toast boilerplate appears 7 times (`:330-349`, `:1086-1098`, `:1632-1644`, `:1683-1702`, `:1736-1755`, `:1803-1822`)
- the zip validation appears twice (`:1719-1727`, `:1783-1791`)
- the page factory appears twice (`:474-480`, `:485-491`)

**Fix:** Add `maxImagesPerPage(settings)`, have `handleDragEnd` call `addImagesToPage(images, pageId)`, add `withProgressToast(id, fn)`, and add `createPage()`. Use `crypto.randomUUID()` for ids: `page-${Date.now()}` can collide and doesn't match merged ids (S6).

### S18. Misleading success toast on upload

**Where:** `:354-357`; `imageUtils.js:139-141`
**Problem:** `processFiles` silently drops files that fail to decode, so a batch where every file fails still shows "Successfully processed 0 images!".
**Fix:** Return the failed file names and report `n added, m failed`. When `n === 0`, show an error.

## Proposed structure

The rule: **positions are derived, never hand-edited.** Every mutation changes intent (`images` order, `layoutId`, border flags), then calls one geometry function. Changes to settings re-derive; no effects.

```
src/state/
  album/
    pageModel.js        (~80)  pure: createPage(), maxImagesPerPage(settings),
                               layoutPage(page, settings)  <- single entry to geometry (01 L1),
                               returnToPool(pool, images), stripLayout(image)
    albumReducer.js     (~200) pure reducer: HYDRATE, ADD_PAGE{afterId}, REMOVE_PAGE,
                               ADD_IMAGES{pageId, ids}, RETURN_IMAGES{pageId, indices|all},
                               MOVE_IMAGE{from, index, to}, SWAP{pageId, i, j},
                               SET_LAYOUT{pageId, layoutId}, SET_BORDERS{pageIds, patch},
                               SET_COLOR{pageIds, color}, SHUFFLE{pageId}, RELAYOUT_ALL{settings},
                               APPEND_UPLOADS{images}, REPLACE{pages, pool}, CLEAR
                               (every action touching a page ends with layoutPage)
    albumReducer.test.js       round-trip / no-duplicate / layoutId / border tests (S14)
  useAlbum.js           (~60)  useReducer + stable action creators; capacity toasts
  usePersistence.js     (~50)  single hydrate (pages, pool, settings), debounced save + flush,
                               clear; exposes `hydrated`
  useAlbumIO.js         (~90)  handleFiles, export / load / merge, generatePDF
src/utils/progressToast.js (~20) withProgressToast(id, fn)
```

`App` then holds `settings` next to `usePersistence`. `handleSettingsChange` dispatches `RELAYOUT_ALL` only when geometry-relevant settings change. `layoutCycling.js`, `preserveManualLayout`, `arrangeImagesWithCorrectLayout`, `detectCurrentLayout`, `placeImagesInOrder`, `pageProcessing` and the eight border handlers are all deleted. The expected size is about 500 lines across the files above, down from 1891.
