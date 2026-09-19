# 05 — UI Components Audit

Scope: `src/App.jsx`, `src/components/**`. Every item below was checked against the code at commit `5973089`. Page size, orientation and layout math belong to a separate audit and only come up here in passing.

Note: CLAUDE.md is out of date. There are no tabs (only `DesignTab` is rendered, and it isn't a tab), and there's only one design style (`DESIGN_STYLES = { FULL_COVER }`, `constants.js:72`). "Classic" no longer exists.

---

## Critical

### C1. Album View borders don't match the preview or the PDF

**Where:** `src/components/modals/AlbumViewModal.jsx:287-298`, `:470-481`, `:38-42`
**Problem:** Two separate bugs:

1. **Picture borders:** Album View draws a border on all 4 sides of every image (`border: ${w}px solid`). `FullCoverImage.jsx:134-138` and `pdfUtils.js:243` only draw edges that touch another image (`getImageBorderEdges`). Album View is supposed to show what the PDF will look like, but it doesn't.
2. **Page borders:** `calculatePageBorderInset` passes `page.enablePageBorder` (the _picture_-border flag) to `getPreviewBorderWidth`. Turning off "Picture Borders" on a page hides its page frame in Album View, but the frame still shows in `PagePreview.jsx:53` (hard-coded `true`) and in the PDF (`pdfUtils.js:394`, which doesn't check that flag). The extra inset `<div>` at `:263-281` / `:446-464` draws a frame in the page's own color on top of the page's own color, so it's invisible (dead code).
   **Fix:** Pull one `PageCanvas({ page, settings, scale })` component out of `PagePreview` (background, per-side borders, images drawn with `getImageBorderEdges`). Render it both in `PagePreview` and, with `scale={albumScale}`, in `AlbumViewModal`. Delete `calculatePictureBorderWidth`, `calculatePageBorderInset` and the inset div.

### C2. "Load Project" wipes current work without asking

**Where:** `src/components/DesignTab.jsx:415-424` → `useImageManagement.js:1760` ("Clear current work and load new project")
**Problem:** "Start Fresh" has a confirmation modal (`DesignTab.jsx:673`). "Load Project" deletes every page and image the same way, but with no prompt.
**Fix:** When `pages.length || availableImages.length`, reuse the Start Fresh confirm modal before calling `projectFileInputRef.current.click()`. Make the modal generic: `ConfirmModal({ title, body, confirmLabel, onConfirm })`.

---

## High

### H1. Available-image selection is stored by array index and goes stale

**Where:** `src/components/design/AvailableImages.jsx:16, 21-35, 50-51, 225, 332, 351, 384`
**Problem:** `selectedImages` is a `Set` of indexes. Removing an image (`removeAvailableImage(carouselIndex)`, `:332`), dropping one onto a page, or removing a page (which merges its images back by `originalIndex`, `useImageManagement.js:516`) shifts the indexes. The selection then points at different images, and "Add selected to page" adds the wrong ones. The carousel's add-to-page (`:381-392`) never clears the selection either, so stale indexes stay selected.
**Fix:** Store `image.id` in the Set and look images up by id. Clear the selection after the carousel's add-to-page.

### H2. Multi-image ("batch") drag can never start

**Where:** `src/components/design/AvailableImages.jsx:422-444, 509-513`
**Problem:** In selection mode, dragging is turned off (`disabled: isDragDisabled = selectionMode`). Every way out of selection mode clears the selection (`toggleSelectionMode` → `clearSelection`, `:42-47`). So `isSelected && selectedImages.size > 1 && !selectionMode` is never true. The batch payload, the count badge, and the batch branch in `handleDragEnd` (`useImageManagement.js:399-470`) are all unreachable.
**Fix:** Either leave dragging on in selection mode for selected thumbnails (and apply listeners in selection mode too), or delete the batch code path (YAGNI). The buttons already cover multi-add.

### H3. Dragged thumbnail gets clipped by its scroll container (no `DragOverlay`)

**Where:** `src/components/design/AvailableImages.jsx:216, 446-450`; `src/App.jsx:145`
**Problem:** The draggable moves itself with `transform` inside `<div className="h-full overflow-y-auto">`. That container clips it, so the thumbnail disappears as soon as it leaves the sidebar, right when the user is aiming at a page. No `DragOverlay` exists anywhere in `src`.
**Fix:** Add `<DragOverlay>` in `App.jsx` inside `DndContext`, driven by `onDragStart` (`active.data.current.image`). Stop applying `transform` to the source item (dim it with `isDragging` instead).

### H4. The expanded images view has nothing to drop on

**Where:** `src/components/DesignTab.jsx:350-365`
**Problem:** When `isImagesExpanded` is true, `PagesList` isn't rendered, so no page droppables exist. Thumbnails can still be dragged (`AvailableImages.jsx:468-469`), but every drop does nothing (`handleDragEnd` needs `destinationId.startsWith("page-")`).
**Fix:** Turn off dragging when `isExpanded` (pass `disabled`), or keep the pages column visible in a collapsed form. Show a hint that adding is done with the "Add selected to page" buttons.

### H5. Clicking a thumbnail silently switches on selection mode and turns off drag

**Where:** `src/components/design/AvailableImages.jsx:59-66, 452-462`
**Problem:** Any click on a thumbnail opens the carousel, and `openCarousel` forces `setSelectionMode(true)`. When the carousel closes, the sidebar stays in selection mode, and in that mode drag is off and the remove buttons are hidden. People who clicked to preview can't drag anymore and don't know why.
**Fix:** Don't change `selectionMode` in `openCarousel`. The carousel already has its own Select/Deselect button.

### H6. Page image controls only appear on mouse hover

**Where:** `src/components/design/pageList/FullCoverImage.jsx:170-171, 181-254`; `PagePreview.jsx:581-590`
**Problem:** Edit, move-back, prev/next page and left/right buttons only render when `isHovered` is true (set by `onMouseEnter`). Touch devices never fire hover, so none of these actions are reachable on phones or tablets. Keyboard users can't reach them either, because the buttons aren't in the DOM until hovered.
**Fix:** Always render the controls. Hide them visually with `opacity-0 group-hover:opacity-100 group-focus-within:opacity-100` on a `group` container, and keep them visible on `(hover: none)` (`[@media(hover:none)]:opacity-100`).

### H7. Modals have no dialog semantics or focus handling

**Where:** `src/components/modals/AlbumViewModal.jsx:115-120`; `src/components/modals/ImageEditModal.jsx:249-256`
**Problem:** Custom portals with no `role="dialog"`, `aria-modal` or `aria-labelledby`. Focus isn't moved in on open, trapped, or restored on close. In Album View, the `onKeyDown` handler sits on a `tabIndex={-1}` div that never receives focus, so Esc and the arrow keys do nothing until the user clicks the backdrop. The page behind still scrolls.
**Fix:** Use Flowbite `Modal` (already used by Settings, Layout and Carousel), which provides a focus trap, Esc and aria. If the custom full-screen look must stay: add `role="dialog" aria-modal="true"`, a `ref` with `useEffect(() => ref.current?.focus(), [isOpen])`, a `document` keydown listener (as in `ImageEditModal.jsx:225`), and restore focus to the opener on close.

### H8. Nothing is memoized in practice; every page re-renders on any change

**Where:** `src/hooks/useImageManagement.js:1889`; `src/components/design/PagesList.jsx:53, 74`; `PagePreview.jsx:449, 466`
**Problem:**

- `isPageProcessing: (pageId) => ...` is a new function on every hook render, so `PagesList`'s `React.memo` never skips a render.
- `pages={pages}` goes to every `PagePreview`, `FullCoverImage` and `PageImage`. Any change to one page re-renders all of them.
- Most callbacks list `pages` in their deps (`removePage` `:547`, `selectLayout` `:1438`, `moveImageBack` `:1193`, …), so they get a new identity on every pages change anyway.

The hook itself is out of scope here; the UI side is fixable on its own.
**Fix:** In `PagesList`, pass `prevPageId` / `nextPageId` / `isLastPage` instead of `pages`. In `FullCoverImage`, use `page.images.length` instead of `pages.find(...)` (`FullCoverImage.jsx:149-151`). Pass `isPageBusy` as a boolean computed from `pageProcessing` (a Set), not a function. In the hook, move `isPageProcessing` into `useCallback`, and read `pages` from functional `setPages` so it can come out of the deps.

### H9. Prop drilling: ~40 props go through App → DesignTab → PagesList → PagePreview → FullCoverImage

**Where:** `src/App.jsx:50-92, 147-189`; `DesignTab.jsx:231-273`; `PagesList.jsx:5-31`; `PagePreview.jsx:18-42`
**Problem:** `App` destructures 41 values only to rename them `on*` and pass them down. `DesignTab` uses about 10 of them itself and forwards the rest. Adding one page action means touching 5 files.
**Fix:** Create `ImageManagementContext` in `App` holding `{ state, actions }` (the hook's return value, memoized). `PagePreview` and `FullCoverImage` call `useImageActions()` directly. Pass only `page`, `pageIndex`, `settings` and `isPageBusy` as props.

---

## Medium

### M1. `PageImage` is dead code and would crash if it ever rendered

**Where:** `src/components/design/pageList/PagePreview.jsx:4-12, 458-473, 503-659`
**Problem:** `designStyle` can only be `"full_cover"`, so the `else` branch that renders `PageImage` is never taken. If it ever were (for example, old persisted settings with a different `designStyle` merged in at `App.jsx:28`), hovering an image would throw `ReferenceError: HiChevronLeft is not defined`, since `HiChevronLeft` and `HiChevronRight` aren't imported. Other `designStyle === "full_cover"` checks that are always true or false: `PagePreview.jsx:157, 175, 281, 349-355, 368, 437`; `DesignTab.jsx:478, 507, 573`.
**Fix:** Delete `PageImage` and the ternary, and always render `FullCoverImage`. Remove the always-true `designStyle` checks.

### M2. Unused components, props and imports

**Where / Problem:**

- `src/components/modals/SimpleImageEditModal.jsx` (204 lines) isn't imported anywhere.
- `src/components/ProgressBar.jsx` isn't imported anywhere.
- `PagesList.jsx:16-17` destructures `onSetAllPageColors` and `onEnableAllPageBorders`, which are never passed or used.
- `PagesList.jsx:71` passes `isLastPage`, but `PagePreview` doesn't read it.
- `AddPageSection.jsx:5` has a `position` prop that's never used.
- `DesignTab.jsx:9` imports `DESIGN_STYLES` without using it. `App.jsx:14` imports `DarkThemeToggle` (used), but `App.jsx:119-121` `handleMergeProjectKeepSettings` is a no-op wrapper, and `handleSettingsChange` (`:101`) is `async` for no reason.
- `onChangeImageBorderColor` is passed App → DesignTab → PagesList → PagePreview and never called.
- `PagePreview.jsx:88-92` `handleSelectLayout` and `:94-96` `handlePageColorApply` just wrap other functions. `LayoutSelectionModal` always gets `currentLayoutId={null}` (`:496`).
- `DesignTab.jsx:296-314`: the non-`.zip` branches are empty, and their comment says "the hook will show the error toast", but the hook is never called in that branch, so nothing is shown.
  **Fix:** Delete all of the above. For the `.zip` check, call `onLoadProject(file)` without it, since the hook already checks and shows the toast (`useImageManagement.js:1724`).

### M3. Duplicated JSX: color picker, border toggles, border strips, album pages

**Where:**

- Color palette picker: `DesignTab.jsx:565-620` and `PagePreview.jsx:273-326` (almost identical).
- Enable/Disable button pairs: `DesignTab.jsx:483-502, 513-532, 540-559`.
- T/R/B/L toggles: `PagePreview.jsx:179-225` (4 copies).
- Per-side border divs: `PagePreview.jsx:370-432`, `AlbumViewModal.jsx:320-375`, `:503-558` (12 copies in total).
- Album left and right page: `AlbumViewModal.jsx:232-412` vs `:415-595` (about 180 lines each, differing only in radius and rotation).
- Hidden file inputs with the same reset-and-click handler: `App.jsx:94-99`, `DesignTab.jsx:282-294`.
  **Fix:** `ColorPalettePicker({ value, onChange, onDone, hint })`; `EnableDisablePair({ label, onEnable, onDisable, disabled })`; `SIDES.map(side => <BorderSideToggle/>)`; `PageBorderStrips({ page, width })` (part of `PageCanvas`, see C1); `AlbumPage({ page, side, orientation, ... })`; `useFilePicker(onFile)`.

### M4. The per-page color picker can highlight the wrong color

**Where:** `src/components/design/pageList/PagePreview.jsx:61, 303, 318-321`; `DesignTab.jsx:278, 598, 613-616`
**Problem:** `tempPageColor` is copied from `page.color` once, at mount. After "Set Color for All Pages", after loading a project, or after undo, each page's picker still highlights its old color. The bulk picker always starts on `#FFFFFF` no matter what colors the pages actually have.
**Fix:** Drop the local state and use `page.color.color` directly. For the bulk picker, show no selection (or the shared color only if every page has it).

### M5. Border and spine buttons don't show their current state and are labeled confusingly

**Where:** `src/components/DesignTab.jsx:540-559`; `PagePreview.jsx:157-172`
**Problem:**

- "Spine Center Border → Enable" calls `onToggleCenterSpineBorder`, a _toggle_, so pressing Enable twice may turn the spine off.
- The per-page "Picture Borders" switch is bound to `page.enablePageBorder` and calls `onTogglePageBorder`. The same field is named "page" in data and "picture" in the UI, and that mismatch is the root cause of C1.2.
- The T/R/B/L buttons show state only through color: no `aria-pressed`, and the only label is a single letter.
  **Fix:** Point the hook's spine action at an explicit `setCenterSpineBorder(true)`. Rename the field or its label so they match (`enablePictureBorder`). Add `aria-pressed={on}` and `aria-label="Top border"` to the side toggles.

### M6. Toggles and icon-only buttons have no accessible names

**Where:**

- `PagePreview.jsx:159-170`: the "Picture Borders:" `<label>` isn't linked to the `sr-only` checkbox (no `htmlFor`/`id`, and the wrapping `<label>` has no text).
- `PagePreview.jsx:140-148`: the delete-page button is icon-only with no `title` or `aria-label`.
- `AvailableImages.jsx:254-278`: carousel close/prev/next are icon-only.
- `AvailableImages.jsx:115-127`: expand button (`title` only).
- `AddPageSection.jsx:8-16`: `title` only.
- Color swatches: `DesignTab.jsx:591-604`, `PagePreview.jsx:299-309` (`title` only, no `aria-pressed`).
- `AlbumViewModal.jsx:643-652`: spread dots.

There are zero `aria-*` attributes anywhere in `src/components`.
**Fix:** Add `aria-label` to every icon-only button. Wrap the "Picture Borders" text inside the checkbox's `<label>`. Use `aria-pressed` on swatches and toggles.

### M7. Thumbnails can't be operated from the keyboard

**Where:** `src/components/design/AvailableImages.jsx:466-471`; `src/App.jsx:42-48`
**Problem:** `useDraggable` attributes give the thumbnail `role="button" tabIndex=0`, but only a `PointerSensor` is registered, so the keyboard can't drag. The `onClick` (open carousel / toggle select) is on a `div`, so Enter and Space don't trigger it. In selection mode the attributes aren't spread at all, so thumbnails can't even be focused.
**Fix:** Add `useSensor(KeyboardSensor)` in `App.jsx`. Add an `onKeyDown` handler for Enter/Space that calls `handleClick`, and always set `tabIndex={0} role="button"`.

### M8. Wrong loading labels and missing disabled states

**Where:**

- `PagesHeader.jsx:39` shows "Auto-arranging..." for _any_ `isProcessing` (upload, PDF generation, project load).
- `GeneratePDFButton.jsx:60-64` shows "Generating PDF..." during image upload and auto-arrange.
- `GeneratePDFButton.jsx:43` enables "View Album" when there are no pages (opens a modal saying "No pages").
- `PagePreview.jsx:128-148`: "Move All Back" and delete page aren't disabled while `isPageBusy`/`isProcessing`, but Shuffle and Choose Layout are.
- `AvailableImages.jsx:132-140`: "Add More" isn't disabled while processing.
  **Fix:** Show the busy label only for that button's own action (the hook would need to expose `processingKind`, or use a local flag as `GeneratePDFButton` already does with `isGeneratingPDF`). Disable View Album when `!hasPages`. Disable destructive page actions when `isPageBusy || isProcessing`.

### M9. Deleting pages and images has no confirmation or undo

**Where:** `PagePreview.jsx:143` (remove page); `AvailableImages.jsx:517-527, 332` (remove image, a 20×20px red X that sits over the drag surface)
**Problem:** Removing an available image is permanent (`useImageManagement.js:1026-1028` filters it out of state, and there's no undo). The tap target is 20px, below the 24px WCAG 2.2 minimum and far below the 44px touch guideline, and it sits on the draggable. Removing a page returns its images, but the page's layout, color and borders are lost without a warning.
**Fix:** Show an undo toast (`toast` with an "Undo" button that re-inserts the item) for both actions. Make the remove X at least `h-6 w-6` and add `onPointerDown={e => e.stopPropagation()}`.

### M10. Page header rows overflow on mobile

**Where:** `src/components/design/pageList/PagePreview.jsx:111-150, 154-270`
**Problem:** Row 1 (Page N, count, layout name, "Move All Back", delete) has no `flex-wrap`. In row 2, the right-hand group (`flex gap-2`, holding "Page Color", "Shuffle Images" and "Choose Layout") doesn't wrap either. At 360–400px those buttons plus the T/R/B/L group are wider than the card and push the page horizontally.
**Fix:** Add `flex-wrap` to both outer rows and the right-hand group. Use `min-w-0 truncate` on the layout name. Consider icon-only buttons with `aria-label` below `sm`.

### M11. A failed crop is ignored without telling the user

**Where:** `src/components/design/pageList/FullCoverImage.jsx:106-110`
**Problem:** If cropping fails, the catch block quietly saves only the offsets without a cropped `src`. The preview then doesn't change, and the user gets no message.
**Fix:** `toast.error("Couldn't apply crop")` in the catch, then keep the fallback.

### M12. Album View keeps its spread index when pages change, and doesn't track resize

**Where:** `src/components/modals/AlbumViewModal.jsx:18, 45-46, 85`
**Problem:** `currentSpread` isn't clamped when `pages` gets shorter, so reopening after deleting pages can show two "Empty page" placeholders. Viewport size is read from `window.innerWidth` during render with no resize listener. The sizing math itself belongs to the other audit.
**Fix:** `const spread = Math.min(currentSpread, totalSpreads - 1)`, and reset it to 0 on open. Recompute the size on `resize`.

---

## Low

### L1. `AppHeader` and `LoadingOverlay` animate constantly and ignore reduced motion

**Where:** `src/components/AppHeader.jsx:7, 10-11, 17-24`; `LoadingOverlay.jsx:10-11, 22-24`
**Problem:** The logo text has a permanent `animate-pulse` and there's a looping `animate-bounce` and `animate-ping`. None of it respects `prefers-reduced-motion` (no `motion-safe:` anywhere). The pulsing gradient-clipped text also fades in and out of readability. The header is `<p>`, not a heading, so the page has no `<h1>`.
**Fix:** Use the `motion-safe:` prefix, or drop the decorative dots. Make "Tales" an `<h1>`.

### L2. Dark mode gaps

**Where:**

- `AlbumViewModal.jsx:384, 567`: empty page `bg-gray-100 text-gray-400`, with `border: '1px solid #e5e5e5'` in inline styles.
- `FullCoverImage.jsx:167`: hover `border-gray-300`.
- `SimpleImageEditModal.jsx:62`: hard-coded `white` (dead file, see M2).
- `App.jsx:128`: `dark:bg-gray-900` only on the `max-w-4xl` column, so on wide screens the body outside it stays light unless Flowbite sets `body` (not configured in `index.css`).
  **Fix:** Add `dark:` variants, and move the background to `body` in `index.css` (`@apply bg-white dark:bg-gray-900`).

### L3. Theme toggle and page width

**Where:** `src/App.jsx:128, 140`
**Problem:** `DarkThemeToggle` is `absolute` with no positioned parent, so it's pinned to the viewport corner and scrolls away. `max-w-4xl` (896px) combined with `lg:w-1/3` (`DesignTab.jsx:371`) leaves about 270px for the sticky image sidebar on desktop, where the 2-column thumbnail grid is cramped.
**Fix:** Put the toggle in `AppHeader`'s flow. Widen the container to `max-w-7xl` for the two-column layout.

### L4. Minor re-render waste in `AvailableImages`

**Where:** `src/components/design/AvailableImages.jsx:219-231, 425-437`
**Problem:** `DraggableImage` isn't memoized and gets inline arrows plus the entire `selectedImages` and `availableImages` on every render. It also builds `batchImages` on every render. Toggling one selection re-renders every thumbnail.
**Fix:** After H1/H2, pass `isSelected` and `id` only, memoize the component, and use `useCallback((id) => …)` handlers.

### L5. The carousel dead-ends when there are no pages or no images left

**Where:** `src/components/design/AvailableImages.jsx:283, 342`
**Problem:** With zero pages, the "Add to page" section is hidden and nothing suggests creating a page. After removing the last image, `availableImages[carouselIndex]` is undefined and the modal shows only a floating close button. There's also no arrow-key navigation.
**Fix:** Close the carousel when `availableImages.length === 0`, and clamp `carouselIndex` after removal. With no pages, show an "Add a page" button. Add ←/→ key handlers.

### L6. Page ids can collide

**Where:** `useImageManagement.js:475, 486` (id: `page-${Date.now()}`), used as the React key in `PagesList.jsx:49` and as the droppable id in `PagePreview.jsx:44`
**Problem:** Two pages created in the same millisecond (a programmatic double add, or an auto-arrange that creates several pages) get the same key and droppable id. The hook belongs to another audit, but this is where the UI breaks.
**Fix:** `page-${crypto.randomUUID()}`.

### L7. Emoji inside the orientation badge

**Where:** `src/components/design/PagesHeader.jsx:24`
**Problem:** Screen readers announce "📱 Portrait" as "mobile phone Portrait". The `settings?.orientation &&` guard is always true.
**Fix:** Plain text, or wrap the emoji in `aria-hidden`. Remove the guard.

---

## Proposed component structure

```
src/
  App.jsx                         // settings load, DndContext (+KeyboardSensor, DragOverlay), providers
  context/
    ImageManagementContext.jsx    // { state, actions } from useImageManagement; useImageActions()
  components/
    AppHeader.jsx                 // <h1>, theme toggle inside
    LoadingOverlay.jsx
    ProgressToast.jsx             // (used by hook)
    common/
      ConfirmModal.jsx            // Start Fresh, Load Project, (optionally) Remove page
      ColorPalettePicker.jsx      // shared by bulk + per-page
      EnableDisablePair.jsx
      useFilePicker.js            // hidden input + reset/click
    workspace/                    // was DesignTab.jsx (725 → ~120)
      Workspace.jsx               // two-column shell + expanded toggle
      ProjectToolbar.jsx          // Settings / Load / Merge / Export / Start Fresh
      BulkOperationsPanel.jsx     // color-all, image borders, page borders, spine
      SettingsModal.jsx           // moved out of DesignTab.jsx:17-229
    images/                       // was AvailableImages.jsx (539 → ~3×150)
      AvailableImagesPanel.jsx    // header, selection bar, grid (selection by id)
      ImageThumbnail.jsx          // memoized draggable
      ImageCarouselModal.jsx
    pages/
      PagesList.jsx               // passes prevPageId/nextPageId, no `pages`
      AddPageButton.jsx
      PageCard.jsx                // was PagePreview.jsx (661 → ~150): header + toolbar + canvas
      PageToolbar.jsx             // borders toggles (SIDES.map), color, shuffle, layout
      PageCanvas.jsx              // SHARED: background, PageBorderStrips, images w/ edge borders; `scale` prop
      PageImageTile.jsx           // was FullCoverImage.jsx; controls via group-hover/focus-within
      LayoutSelectionModal.jsx
    album/
      AlbumViewModal.jsx          // Flowbite Modal or dialog w/ focus mgmt (680 → ~150)
      AlbumPage.jsx               // wraps <PageCanvas scale={albumScale}/> with book styling
    modals/
      ImageEditModal.jsx
  // deleted: SimpleImageEditModal.jsx, ProgressBar.jsx, PageImage (in PagePreview.jsx)
```

Key rule: `PageCanvas` is the only code that turns a `page` into pixels on screen. `PageCard` and `AlbumPage` differ only in `scale` and what surrounds the canvas, which fixes C1 and removes about 400 duplicated lines.
