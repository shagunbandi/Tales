# Audit 03: PDF generation and image processing

Scope: `pdfUtils.js`, `imageUtils.js`, `imageOptimizationUtils.js`, `imageCropUtils.js`, `imageBorderUtils.js`, `GeneratePDFButton.jsx`, `ImageEditModal.jsx`, `SimpleImageEditModal.jsx`, and how `useImageManagement.js` calls them.

## Critical

### C1. Failed images are silently left out of the PDF, and the app still says it worked

**Where:** `src/utils/pdfUtils.js:266-269`, `350-353`, `388-390`; `src/hooks/useImageManagement.js:1648-1649`
**Problem:** Every per-image step (dynamic import, decode, crop, `addImage`, border drawing) sits inside a `catch` block that does nothing. The comments say "Fallback to standard cropping" and "Fallback to original image processing", but no fallback code exists. If one image fails to decode (corrupt file, the `"data:,"` source from H5, an empty `src` from the `imageUtils.js:69-83` fallback), that slot comes out as bare page background. The PDF still downloads and the toast says "PDF generated successfully!".
**Fix:** Delete the inner `try/catch` blocks. Keep one `catch` per image that records `image.name`. After `save()`, show a warning that lists the skipped images, or throw if any were skipped.

## High

### H1. The optimize step shrinks images to fit inside their slot, so cover-cropped slots print at about half the resolution

**Where:** `src/utils/imageOptimizationUtils.js:62-78` (called from `184-189`), then `src/utils/pdfUtils.js:274-283`
**Problem:** `optimizeImageForPDF` shrinks the image until it fits entirely inside the slot's 300 DPI pixel size. The full-cover path then crops that smaller image to fill the slot. Example: a 6000x4000 landscape photo in a half-page portrait slot of A4 landscape (1754x2480 px at 300 DPI). It is shrunk to 1754x1169, then cropped to about 827x1169, then stretched over 148.5x210 mm, which is about 141 DPI.
**Fix:** Size the image so it covers the slot (`Math.max` of the two ratios instead of `Math.min`). Better still, remove this step and use M1's single pass.

### H2. Edited crops differ between the modal, the preview and the PDF when scale is below 1 or an offset is out of range

**Where:** `src/components/modals/ImageEditModal.jsx:332-340`, `158-178`; `src/utils/imageCropUtils.js:361-385`
**Problem:** The scale slider goes down to 0.5. At scale < 1, `sourceWidth > img.width` and `sourceX` is clamped to 0. `drawImage` clips the source rectangle and shrinks the drawn area to match, so the photo sits at the top-left of the canvas and the rest stays transparent. The modal shows the photo centred with grey bars. The preview PNG shows it at the top-left with page colour to the right and bottom. The PDF path encodes JPEG (`pdfUtils.js:195`), so the transparent area becomes **black bars**. The same kind of mismatch happens when you drag at scale 3 and then lower the slider: `position` is never re-clamped on scale change, so the modal shows a grey gap while the crop code snaps the image to the edge.
**Fix:** Set the slider `min` to 1 (cover mode cannot legitimately show gaps). Re-clamp `position` inside the `onChange` handler, using the same max-offset calculation as in `handleMouseMove`.

### H3. After a layout change or move-back, the preview keeps an old crop while the PDF re-crops with current values

**Where:** `src/components/design/pageList/FullCoverImage.jsx:88-105`, `156-161`; `src/hooks/useImageManagement.js:1129-1141`, `1211-1222`; `src/utils/pdfUtils.js:173-199`
**Problem:** Saving an edit stores a pre-cropped `src` made for the slot size at that moment. Nothing in the hook re-crops when `previewWidth`/`previewHeight` change (layout cycling, moving to another page or slot, changing border width). `projectUtils.js:410-425` does re-crop, but only on project import. So the preview shows the old crop, cover-fitted a second time into the new slot, while the PDF crops `originalSrc` for the new slot. In `moveImageBack`/`moveAllImagesBack`, `src` is reset to the original but `scale`/`cropOffsetX`/`cropOffsetY` are kept. When the image is placed again, the preview shows an uncropped image and the PDF applies the old zoom and pan.
**Fix:** Stop storing a cropped `src`. Keep only `scale` and offsets, and render the preview from `originalSrc` with the same CSS transform the modal uses (`ImageEditModal.jsx:292`). The preview then always matches the current slot. Also clear `scale`/`cropOffset*` when an image moves back.

### H4. Picture borders are half as wide in the PDF as in the preview, and View Album draws them on all four sides

**Where:** `src/utils/pdfUtils.js:250-264`; `src/components/design/pageList/FullCoverImage.jsx:134-147`; `src/components/modals/AlbumViewModal.jsx:287-297`, `470-480`
**Problem:** The preview puts a `W` px `border-box` border inside each image on every edge it shares with another image, so a shared edge shows a `2W` divider. The PDF draws a line `W` wide centred on the edge. The next image is drawn over half of it and then adds its own centred line, so the divider is `W`. View Album (opened from `GeneratePDFButton`) uses `border: W solid` on all four sides, including page edges. You get three different results.
**Fix:** In the PDF, draw a filled `rect` of width `W` inside the image on each flagged edge, matching the preview's `border-box`. In AlbumViewModal, reuse `getImageBorderEdges` + `getBorderStyleObject`, as FullCoverImage does.

### H5. Every image is kept at full resolution, in several copies

**Where:** `src/utils/imageUtils.js:31-37`, `51`; `src/utils/imageCropUtils.js:402-408`; `src/components/design/pageList/FullCoverImage.jsx:96`; `src/hooks/useImageManagement.js:69-73`; `src/components/design/AvailableImages.jsx:286`, `358`
**Problem:**

- On upload, each file is re-encoded to a full-resolution base64 JPEG. The original `File` is also kept in state, where it is used only for `alt` text; `name` already exists.
- Each edit adds a PNG crop. The preview-mode multiplier is `min(r, max(2, 0.8r))`, not the "2x" in the comment. A 4000 px photo in a 240 px slot becomes a PNG of about 3200x4500 px, roughly 10 MB or more of base64, stored next to `originalSrc`.
- The whole state (data URLs plus `File`s) is structured-cloned to IndexedDB 1 s after every change.
- Thumbnails (`w-12 h-12`) decode the full-resolution source.
- On iOS Safari (16.7 MP canvas limit), a 48 MP photo makes `toDataURL` return `"data:,"`. That value is truthy, so `correctedSrc || event.target.result` keeps a broken `src`.
  **Fix:** In `loadImage`, downscale to the largest size print can need (long edge about 4961 px, A3 at 300 DPI) and store that. Drop `file` from the image object. Treat a `toDataURL` result shorter than about 30 chars as a failure. H3's fix removes the PNG crop copy entirely.

## Medium

### M1. The PDF pipeline decodes each image up to three times and holds every optimized copy at once

**Where:** `src/utils/pdfUtils.js:61-88`, `181-199`, `273-283`; `src/utils/imageOptimizationUtils.js:147-216`
**Problem:**

- For each image, `optimizeImageForPDF` decodes `image.src` and re-encodes it, then `cropForFullCover` / `cropImageWithScaleAndPosition` decodes and re-encodes again.
- For edited images, the optimize step works on the preview PNG crop, and the PDF then ignores that output because it crops `originalSrc`. The work is wasted.
- All pages are optimized before any page is written, so every optimized data URL for the whole album is held at the same time as the originals.
- `await import("./imageCropUtils.js")` runs once per image, even though the module is already imported statically elsewhere, so it is not split out anyway.
  **Fix:** Replace the optimize pass and both crop helpers (for PDF use) with one function, `renderSlot(src, slotMm, {scale, offsetX, offsetY})`. It decodes once, computes the cover crop rectangle with scale and offset, and draws into a canvas of `slotMm / 25.4 * 300` px (capped at source resolution). It returns one JPEG, which goes straight to `addImage`. Call it inside the page loop and use a static import.

### M2. Edited and unedited images come out of the PDF at different resolutions

**Where:** `src/utils/imageCropUtils.js:396-401`; `src/utils/pdfUtils.js:276-277`
**Problem:** In PDF mode, edited images are drawn at `min(r, max(3, 0.9r))` times the slot size in preview px, which is about 90% of the source and has no DPI cap. A 6000 px photo in a 148 mm slot ends up near 1000 DPI and bloats the file. Unedited images are capped by the 300 DPI optimize step. The `allocatedWidth * 2` passed to `cropForFullCover` does nothing, because only its aspect ratio is used.
**Fix:** Use one DPI-based target size for both paths, as in M1.

### M3. The `imageQuality` setting has no effect on the PDF, and each image is JPEG-encoded three times

**Where:** `src/utils/imageUtils.js:34-37`; `src/utils/imageOptimizationUtils.js:188`; `src/utils/pdfUtils.js:196`, `279`
**Problem:** `settings.imageQuality`, which is validated in DesignTab, is used only for the upload re-encode. The PDF steps hard-code `0.92`. An uploaded JPEG goes through three lossy encodes (upload at 0.9, optimize at 0.92, crop at 0.92) before it reaches the PDF, so a user who sets quality to 1.0 still gets reduced quality.
**Fix:** Encode once, at the final PDF step (M1), using `settings.imageQuality`. At upload, only downscale (H5).

### M4. Upload quietly loses transparency, drops HEIC files and keeps broken images

**Where:** `src/utils/imageUtils.js:7-20`, `34`, `94-99`, `138-141`
**Problem:**

- PNGs with transparency are re-encoded to JPEG, so transparent areas become black.
- iPhone `.heic` files are filtered out with no message when they are mixed with supported files. The error only appears if every file is unsupported.
- If a supported file fails to decode, the fallback still adds an image with the raw `src` and made-up dimensions (the preview size). It shows as broken in the preview and is then dropped by C1.
  **Fix:**
- Use `image/png` for sources that are PNG with transparency, or fill the canvas with white first. The white fill matches the PDF.
- Report how many files were skipped.
- On decode failure, reject and report instead of adding a placeholder.

### M5. Border drawing and mm conversion are copy-pasted

**Where:** `src/utils/pdfUtils.js:213-265` = `297-349` (identical), hex parsing `246-248` = `330-332` = `399-401`, `100-103`; `src/utils/layoutUtils.js:53-89`; `src/utils/imageOptimizationUtils.js:18-21`; `src/components/design/pageList/FullCoverImage.jsx:123-130`; `src/components/modals/AlbumViewModal.jsx:29-33`; `src/constants.js:143-152`
**Problem:**

- The 50-line border block is duplicated inside the two branches, which differ only in how `croppedImageSrc` is produced.
- `allImagesMm` is rebuilt for every image.
- The "page mm size for this orientation" plus "mm per preview px" calculation is repeated in 6 places.
- `previewToMm` has separate width, height and "average" factors, but `getPreviewDimensions` always keeps the page aspect ratio, so all three are the same number.
  **Fix:**
- Compute `croppedImageSrc` in the branch, then call `addImage` and draw borders once.
- Build `allImagesMm` once per page.
- Add `getPageMm(settings)` and `mmPerPreviewPx(settings)` to `constants.js`, delete the `dimensionType` parameter, and replace the copies.
- `pdf.setFillColor`/`setDrawColor` accept hex strings directly, so drop the `parseInt` code.

### M6. ImageEditModal can show the image stretched, and dragging only works with a mouse

**Where:** `src/components/modals/ImageEditModal.jsx:42-47`, `246`, `298-300`, `118-198`
**Problem:**

- Layout is calculated during render from `imageRef.current.naturalWidth`. On the first render the ref is `null`, so the container has no width or height. If the image is not decoded by the next render, it falls back to 100x100 and the explicit width and height stretch the image.
- `onLoad` is a no-op, so nothing re-renders once the real size is known, and the stretch stays until the user moves a control.
- Dragging uses `mousedown`/`mousemove` only, so it does not work on touch devices.
  **Fix:** In `onLoad`, store `{naturalWidth, naturalHeight}` in state and calculate from that state. Switch to `pointerdown`/`pointermove`/`pointerup` with `setPointerCapture`.

## Low

### L1. Dead code

**Where:**

- `src/components/modals/SimpleImageEditModal.jsx` (whole file, never imported)
- `src/utils/imageCropUtils.js:1` (`cropperjs` import), `129-216` (`cropImageToContain`), `224-265` (`createCropper`, `getCroppedCanvas`, written against the Cropper v1 API while `cropperjs@^2` is installed), `469-506` (`cropImagesForGrid`), `60-82` (offset branch that callers never reach), `421-430` (vendor-prefixed smoothing flags)
- `src/utils/fullCoverLayoutUtils.js:2` (unused import)
- `src/utils/imageBorderUtils.js:104-116` (`getBorderStyle`)
- `src/utils/pdfUtils.js:13-28`, `355-387` (`getImageFormat` and the "classic" branch; `DESIGN_STYLES` only contains `FULL_COVER`)
- `pdfUtils.js:189-190` (`?? allocatedWidth` fallback mixes mm into a px argument)

**Problem:** About 350 lines that never run, plus an unused `cropperjs` dependency.
**Fix:** Delete all of it and remove `cropperjs` from `package.json`. After M1, fold what is left of `imageCropUtils.js` and `imageOptimizationUtils.js` into one small module.

### L2. `albumName` is never passed, so the PDF name is always `images-<date>.pdf`

**Where:** `src/components/design/GeneratePDFButton.jsx:18`; `src/utils/pdfUtils.js:34`, `474-477`
**Problem:** No caller passes `albumName`. `isGeneratingPDF` repeats `isProcessing`, which the hook already sets.
**Fix:** Remove the `albumName` parameter and the local `isGeneratingPDF` state, or wire up a real name.

### L3. Uploads are sorted with plain string order

**Where:** `src/utils/imageUtils.js:99`
**Problem:** `IMG_10.jpg` sorts before `IMG_2.jpg`, so auto-arranged albums come out in the wrong order.
**Fix:** `a.name.localeCompare(b.name, undefined, { numeric: true })`.

### L4. PDF options that do nothing

**Where:** `src/utils/pdfUtils.js:111`, `209`, `293`, `383`
**Problem:** `"SLOW"` compression only applies to PNG/Flate images, and every image here is JPEG. `compress: false` makes page streams bigger with no quality gain.
**Fix:** Drop the extra `addImage` arguments and set `compress: true`.

### L5. Temporary canvases are never released

**Where:** `src/utils/imageUtils.js:26`; `src/utils/imageOptimizationUtils.js:53`; `src/utils/imageCropUtils.js:27`, `328`
**Problem:** A new full-size canvas is created per image, per step. Safari holds canvas backing memory until GC and throws "Total canvas memory use exceeds the maximum limit" on large batches.
**Fix:** Set `canvas.width = canvas.height = 0` after `toDataURL`, or reuse one canvas in the single-pass renderer (M1).
