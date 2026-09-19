# Codebase audit

| Doc                                                              | Area                                                           |
| ---------------------------------------------------------------- | -------------------------------------------------------------- |
| [01-page-size-and-layout.md](01-page-size-and-layout.md)         | Page size, orientation, layout templates, preview/PDF geometry |
| [02-state-management.md](02-state-management.md)                 | The old `useImageManagement` hook                              |
| [03-pdf-and-images.md](03-pdf-and-images.md)                     | Upload, cropping, PDF output                                   |
| [04-persistence-and-projects.md](04-persistence-and-projects.md) | Autosave, restore, project export/load/merge                   |
| [05-ui-components.md](05-ui-components.md)                       | Components, UX, accessibility, re-renders                      |
| [06-dead-code-and-tooling.md](06-dead-code-and-tooling.md)       | Dead code, dependencies, lint/test/build                       |

Line numbers in 02–06 refer to the code **before** the phase 1 fix below.

## Phase 1 (done): page size & layout rendering

The core change is that **positions are derived, never stored**. A page stores only intent: image order, `layoutId`, border flags and colour. Each image stores a resolution-independent `crop`. One function, `getImageRects(page, settings)`, returns rectangles in mm. The preview (CSS %) and the PDF both use it, so they can't disagree, and changing page size, orientation or borders needs no re-layout code.

```
src/layout/      pageSize.js · templates.js · layouts.js · geometry.js · crop.js (+ tests)
src/state/       albumReducer.js (pure, tested) · pageModel.js · settings.js
                 useAlbum.js · useAlbumIO.js · usePersistence.js
src/components/page/  PageCanvas.jsx (shared renderer) · ImageControls.jsx
```

Deleted: `useImageManagement.js`, `layoutUtils`, `fullCoverLayoutUtils`, `hardcodedLayouts`, `layoutCycling`, `autoArrangeUtils`, `randomizeUtils`, `layoutValidator`, `imageCropUtils`, `imageBorderUtils`, `imageOptimizationUtils`, `FullCoverImage`, `SimpleImageEditModal`, `ProgressBar`, and 5 broken test files. Net change: about −10,500 lines.

Checked with 15 unit tests, `vite build`, and a headless-browser run: upload → auto-arrange → switch A4 landscape to Legal portrait (no overflow) → choose layout → borders on selected sides → crop edit → PDF (page size verified) → reload restores state. No console errors.

## Phase 2 (done): persistence, images, UI, tooling

Five parallel fix agents, each reviewed by a separate agent; every review finding worth acting on was applied.

- **Persistence** — images are stored as one Blob per id in their own object store, so a drag or colour change writes a few KB instead of every photo. Saves never delete blobs (a second tab used to wipe the first tab's images); orphans are swept once at load. Writes are serialized, quota failures surface a toast, edits flush on `pagehide`, and old single-record saves migrate on first load.
- **Images** — uploads are downscaled once to what print can use and capped by canvas area (phone browsers refuse large canvases); real transparency is kept as PNG, opaque photos stay JPEG; HEIC is handed to the browser and reported when it can't decode; the PDF applies `imageQuality` once and paints the page colour under each cell (transparent pixels used to come out black); the album name reaches the PDF filename; a failed image no longer discards the finished PDF.
- **UI** — `DesignTab` 659→100 lines and `AvailableImages` 539→166, with `ConfirmModal`, `ColorPalette`, `SettingsModal`, `ProjectActions`, `BulkActions`, `ImageThumbnail` and `ImageCarouselModal` split out. Selection is by image id, drag carries the whole selection under a `DragOverlay`, destructive actions confirm or offer undo, and dialogs, labels, roles and touch targets were fixed throughout.
- **Tooling** — ESLint now actually lints `.js`/`.jsx` (it had matched only `.ts`, so an undefined import first failed in the browser); 467 unused packages removed (Capacitor, Cypress, TypeScript, cropperjs, heroicons, react-router, testing-library); `index.html` is no longer cacheable, so a redeploy can't white-screen returning visitors; README, CLAUDE.md, justfile, Docker and nginx brought in line.
- **Layout names** — names are transposed with the grid, so portrait layouts read correctly; 4 duplicate templates removed and 4 misleading names fixed.

Checked with 39 unit tests, `npm run lint` (clean at `--max-warnings 0`), `npm run build`, `prettier --check`, and browser runs covering: upload → auto-arrange → select/add/return (selection no longer resurrects) → A3 portrait with per-side borders → layout picker → crop edit → album view → PDF (named file) → project export → reload → re-import, plus a two-tab persistence test and a seeded v1 database migration. No console errors.

### Status of findings

**Fixed by phase 1**

- 01: all (portrait layout names are a follow-up, item 5 below)
- 02: S1–S10, S12, S14–S17; S11 and S18 partly (hook-level errors now show toasts, and unreadable uploads are reported)
- 03: C1, H1–H4, M1–M3, M5, M6, L1, L3–L5; M4 partly (broken files are skipped and reported)
- 04: C1, H3, H4, M1, M6, M7, L3, L4, L6; H2, M4 and M5 partly (a failed restore pauses autosave; settings and pages are normalized on load; the project format is v2 and still reads v1)
- 05: C1 (Album View now uses the shared renderer), H8, H9 (pages), M1, M4, M11, M12, L6; partly H6 (controls also show on keyboard focus), H7 (layout, crop and album modals), M3 and M5/M6 (page-level toggles)
- 06: classic-style code, dead files and unused exports in the deleted modules

**Fixed by phase 2**: everything listed as open above, plus review findings the audits had missed (multi-tab image loss, transparency flattened to black in the PDF, selection resurrecting when images return to the pool, undo not restoring an image's place).

**Still open (small, none blocking)**

- Storage is only tested through pure logic and browser runs; `fake-indexeddb` would let the IndexedDB paths be tested in CI.
- No keyboard sensor for drag and drop: placing images with the keyboard goes through select → "Add selected to page".
- The "add to page" button row is duplicated between the pool and the carousel.
- `DesignTab` is no longer a tab and could move to `components/workspace/`.
- 65 `data-testid` attributes remain with no test suite consuming them (the browser scripts in the scratchpad use them).
