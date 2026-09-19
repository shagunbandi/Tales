# 04 — Persistence and project files

Scope: `src/utils/storageUtils.js`, `src/utils/projectUtils.js`, `capacitor.config.ts`, restore/autosave in `src/App.jsx` and `src/hooks/useImageManagement.js`. Note: autosave already uses IndexedDB (not localStorage); localStorage is only a settings-only fallback. The round-trip claims in C1 and M6 were checked by running `exportProject` → `loadProject` → `mergeProject` under vite-node.

## Critical

### C1. Export → Load drops image positions for every page without `layoutId`

**Where:** `src/utils/projectUtils.js:62-74` (export), `:346-359`, `:399-437` (load)
**Problem:** Page images are exported with only `id`, `cropping`, name and timestamp. No `x/y`, `previewWidth/previewHeight`, `width/height`, `rowIndex/colIndex`. On load, positions are only rebuilt when `page.layoutId` is set, and only `selectLayout` sets it (`useImageManagement.js:1429`). Pages from auto-arrange (`autoArrangeUtils.js:110-114, 212-216`) have no `layoutId`. Checked: a page with images at x=0/210, 200x150 loads back with none of those fields. Every image then renders at `left:0; top:0; 100x100` (`PagePreview.jsx:562-565`, `FullCoverImage.jsx:140-143`), and `pdfUtils.js:164` gets `image.x === undefined`. Exported backups of auto-arranged albums can't be restored.
**Fix:** In `createProjectMetadata`, write `position` (`x,y,rowIndex,colIndex`) and `dimensions` (`previewWidth,previewHeight,originalWidth,originalHeight`) for page images. The loader already reads both (`:346-359`). Add a round-trip test (export → load deep-equals layout fields).

## High

### H1. Quota/write failures are silent; work quietly stops being saved

**Where:** `src/utils/storageUtils.js:52-56`, `:196-203`
**Problem:** The whole project is saved as one IndexedDB record, with each image as a base64 data URL (and a second copy in `originalSrc`). With many photos, the write goes over the storage quota. A `QuotaExceededError` aborts the _transaction_, but the promise resolves on `request.onsuccess` and never listens to `transaction.onabort`/`onerror`, so a failed commit can still count as a success. Real rejections also get lost: the promise is `return`ed (not `await`ed) inside `try`, so the `catch`/localStorage fallback never runs, and `debouncedSaveAppState` drops the promise (unhandled rejection). The user keeps working, reloads, and gets an older state or nothing back. No toast is shown.
**Fix:** Resolve on `transaction.oncomplete`, reject on `onabort`/`onerror` (use `transaction.error`). `await` inside `try`. In `debouncedSaveAppState`, `.catch()` the promise and show a one-time `toast.error("Autosave failed: storage full — export your project")`.

### H2. A failed restore counts as "empty", and autosave then overwrites the stored project

**Where:** `src/hooks/useImageManagement.js:43-75`
**Problem:** If `loadAppState()` rejects (e.g. a `get` request error at `storageUtils.js:81`), the `catch` is empty and `finally` still sets `isInitialized = true`. The autosave effect then runs with `pages=[]`, `availableImages=[]`, and 1 s later writes that empty state over the only copy of the user's album.
**Fix:** Set a `restoreOk` flag only when the load succeeds (including the `null` "nothing stored" case). Gate autosave on it. On failure, show a toast and don't autosave.

### H3. Merge lays out incoming pages using the _other_ project's settings

**Where:** `src/utils/projectUtils.js:399-407`, `:458-522`
**Problem:** `mergeProject` calls `loadProject`, which works out positions with `getPreviewDimensions(metadata.settings)` (the merged file's page size and orientation). Merge then keeps `currentSettings` (`:519`) and uses those positions as-is. Merging a portrait/A3 project into a landscape/A4 one gives pages whose images overflow or leave gaps. Nothing re-arranges them, because settings didn't change.
**Fix:** Pass a `layoutSettings` argument to `loadProject` (default `metadata.settings`). `mergeProject` passes `currentSettings`.

### H4. Restore re-arranges all pages on every reload when orientation/border differs from defaults

**Where:** `src/hooks/useImageManagement.js:39-40`, `:77-129`; `src/App.jsx:18,28`
**Problem:** `previousOrientation`/`previousBorderWidth` are set from the _first render's_ settings, which are always `DEFAULT_SETTINGS` (landscape, border 0), because App restores settings asynchronously. After restore, if the stored orientation is `portrait` (or the full-cover border isn't 0), the effect sees a "change" once `isInitialized` flips. It then runs `arrangeImages` on every page, replacing layouts the user picked and their manual positions, on every reload. Loading a portrait project file (`App.jsx:114-116`) triggers the same thing and overwrites the positions `loadProject` just worked out.
**Fix:** When restore/load finishes, sync `previousOrientation`/`previousBorderWidth` to the restored settings before setting `isInitialized`. Simplest way: restore settings and pages in one place (see M1) and set both "previous" values there.

## Medium

### M1. Two separate restores of the same record, ordered only by magic timeouts

**Where:** `src/App.jsx:23-40`, `src/hooks/useImageManagement.js:43-67`
**Problem:** App reads the full state (every image data URL) just to get `settings`. Then the hook reads and deserializes the whole thing again. That's double memory and startup time on large albums. Correctness depends on App's `setSettings` landing (100 ms delay) before the hook's `isInitialized` (200 ms delay). Otherwise the first autosave writes `DEFAULT_SETTINGS` over the stored settings. The delays exist only "to ensure loading indicator is visible".
**Fix:** Do one `loadAppState()` in the hook and return `restoredSettings` (or take an `onSettingsRestored` callback). Remove the App-level load and both `setTimeout`s.

### M2. Every autosave rewrites all image data; settings share the image record

**Where:** `src/utils/storageUtils.js:44-53`, `src/hooks/useImageManagement.js:70-74`
**Problem:** Any change (a drag, a color, a settings slider) re-serializes all `src` + `originalSrc` base64 strings into one `put`, 1 s after the last change. With a few hundred MB of images, this blocks the main thread on each save and doubles peak memory. Base64 also takes about 33% more space than the binary, which makes H1 more likely.
**Fix:** IndexedDB is the right store, but the schema is wrong. Use an `images` store keyed by image id holding `Blob`s (written once on upload, deleted on remove), plus a small `state` record with pages/settings and image ids only. Short term, at least drop `originalSrc` when it equals `src`.

### M3. Pending edits lost on reload/close

**Where:** `src/utils/storageUtils.js:195-204`
**Problem:** Saves are debounced 1 s and nothing flushes them. There's no `pagehide`/`visibilitychange` handler anywhere in `src`. An edit followed by a reload or tab close within 1 s is lost.
**Fix:** Keep the latest args and add `flushSave()`. Call it from a `visibilitychange` (hidden) listener.

### M4. No versioning or migration; defaults applied inconsistently

**Where:** `src/utils/storageUtils.js:49,90`; `src/utils/projectUtils.js:49,443`; `src/hooks/useImageManagement.js:50-53`; `src/App.jsx:115`
**Problem:** Both formats write a `version` (`'1.0'` / `'1.0.0'`) that's never read. Restore only backfills `imageBorderColor`. `loadProject` backfills the border flags separately. Loading a project replaces settings with the file's object _without_ merging `DEFAULT_SETTINGS` (`App.jsx:115`), unlike startup restore (`App.jsx:28`). An older file with no newer settings keys leaves those keys `undefined` in state, and autosave then persists them.
**Fix:** One `normalizeState({pages, availableImages, settings, version})` in a shared module, used by restore, load and merge. It merges `DEFAULT_SETTINGS` and applies page defaults. Branch on `version` for real migrations.

### M5. Project file input is not validated (trust boundary)

**Where:** `src/utils/projectUtils.js:225`, `:275`, `:339-341`, `:371`, `:383-384`, `:442`
**Problem:** `metadata.pages.map` / `metadata.availableImages.map` throw if either is missing. `imageMetadata.cropping.scale` (`:339`) throws when `cropping` is absent, even though `:297` guards it. `dimensions.originalWidth` (`:383`) throws for available images without `dimensions`. `settings` goes into state unchecked: `pageSize: "foo"` makes `PAGE_SIZES[...]` undefined and `getPreviewDimensions` throws `pageSize.width` (`constants.js:113-120`) during render. There's no error boundary, so the app white-screens. Every file in `images/` is also decoded into memory, including files the metadata never references.
**Fix:** Add a small `validateProjectMetadata()` that checks array shapes, whitelists `pageSize`/`orientation`/`designStyle` against constants, and uses `?.` defaults for `cropping`/`dimensions`. Throw a readable error. Only decode images whose ids appear in the metadata.

### M6. Loaded images lose their MIME type

**Where:** `src/utils/projectUtils.js:253-258`
**Problem:** JSZip `async('blob')` returns a Blob with `type: ""` (checked: `zipObject.js:65` passes `""`). `readAsDataURL` then produces `data:application/octet-stream;base64,...` (checked in the round-trip). As a result, `getExtensionFromMimeType` falls back to `.jpg` on re-export (PNGs get renamed `.jpg`), and `pdfUtils.getImageFormat` sees an unknown type.
**Fix:** `new Blob([await file.async('uint8array')], { type: mimeFromExtension(path) })`.

### M7. Silent data dropping during export/load

**Where:** `src/utils/projectUtils.js:146-159`, `:287-290`, `:373-376`; `src/utils/storageUtils.js:57-70`
**Problem:** Export skips images whose `src` isn't a `data:` URL, or that fail to convert, with an empty `catch`. It still reports "Project exported successfully!", while `project.json` references files that aren't in the zip. Load drops those images with no warning. When IndexedDB can't be used, the storage fallback keeps settings only, so pages/images stop persisting and the user isn't told.
**Fix:** Count skipped/missing images and return the count. The hook shows a warning toast (`"3 images could not be exported"`). Also show a one-time toast when the settings-only fallback is used.

### M8. No persistent-storage request

**Where:** `src/utils/storageUtils.js` (no `navigator.storage.persist` call in `src`)
**Problem:** IndexedDB data is "best-effort". Browsers may evict it under storage pressure, and Safari deletes script-writable storage after 7 days without use. For a tool whose only copy of the work lives in the browser, that means lost albums.
**Fix:** Call `navigator.storage?.persist?.()` once after the first successful save. Optionally, say in the UI that export is the real backup.

## Low

### L1. `clearState` never clears the localStorage fallback when IndexedDB works

**Where:** `src/utils/storageUtils.js:130-144`
**Problem:** `return new Promise(...)` inside `try` exits the function, so `localStorage.removeItem('tales_settings_backup')` (`:141`) only runs when IndexedDB threw. A stale settings backup survives "Clear all" and comes back through `loadFromLocalStorageFallback` whenever the IndexedDB record is missing.
**Fix:** `await` the delete promise, then fall through to the removal.

### L2. Empty catch blocks

**Where:** `src/utils/storageUtils.js:67-69, 98-99, 118-120, 135-137, 142-144, 167-168`; `src/utils/projectUtils.js:157-159, 321-322`; `src/hooks/useImageManagement.js:61-62, 1664-1667`; `src/App.jsx:32-33`
**Problem:** Failures leave no trace, even in the console, so users can't report problems like H1/H2.
**Fix:** At minimum `console.warn(context, error)`. Surface user-impacting ones (see H1, M7).

### L3. Metadata `filename` is wrong for cropped images and never read

**Where:** `src/utils/projectUtils.js:64` vs `:150-151`
**Problem:** For page images, the metadata filename's extension comes from `image.src`, but the zip entry's comes from `originalSrc || src`. A cropped PNG `src` with a JPEG original gives `.png` in the metadata and `.jpg` in the zip. The loader ignores `filename` and parses ids from zip paths (`:261`), so the field is misleading dead data.
**Fix:** Remove `filename` from the metadata, or compute it with the same `originalSrc || src` expression and use it on load.

### L4. Merge id remapping only works by accident

**Where:** `src/utils/projectUtils.js:463-473`
**Problem:** Real ids are `img-<ts>-<rand>` / `page-<ts>`, so `parseInt` gives `NaN → 0` and merged items get `"1"`, `"2"`… Checked: no collision today, because the only numeric ids ever created come from earlier merges. The code looks like it avoids conflicts by "max id", but it doesn't work that way.
**Fix:** Use `crypto.randomUUID()` for remapped page and image ids, and remove the max-id scan.

### L5. Capacitor is unused (YAGNI)

**Where:** `capacitor.config.ts`, `package.json:25-30`, `justfile:61-84`
**Problem:** No `@capacitor/*` imports in `src`, and no `android/`/`ios/` folders. Six runtime `dependencies` (including `filesystem` and `preferences`) plus a config ship for nothing. If the app were wrapped, `file-saver`'s `saveAs` and `<input type=file>` zip loading would need Filesystem/Share plugins anyway.
**Fix:** Remove the `@capacitor/*` deps, `capacitor.config.ts` and the `cap` just-recipes until native builds are actually worked on.

### L6. Duplicated serialization and progress-toast code (DRY)

**Where:** `src/utils/projectUtils.js:52-61` vs `:275-284`; `src/hooks/useImageManagement.js:50-53`, `:474-491`; progress toast blocks `:1683-1702`, `:1735-1755`, `:1802-1822`
**Problem:** Page default fields are hand-copied in 4 places, and they already disagree (restore only defaults `imageBorderColor`). The same progress-toast callback is pasted three times with an unused `progressToast` variable.
**Fix:** One `normalizePage()` (see M4) and one `makeProgressToast(id)` helper.

### L7. Unused exports

**Where:** `src/utils/storageUtils.js:147-171, 178-180, 190-192`
**Problem:** `getStorageSize` isn't used outside the file. It would also `JSON.stringify` the whole album to measure it. `saveAppState` is only used inside the file.
**Fix:** Delete `getStorageSize`, and stop exporting `saveAppState`. Use `navigator.storage.estimate()` if a size readout is ever needed.
