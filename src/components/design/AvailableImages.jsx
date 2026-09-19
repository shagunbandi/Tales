import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Button } from "flowbite-react";
import { HiOutlineArrowsExpand, HiOutlineMinus, HiPlus } from "react-icons/hi";
import ImageThumbnail from "./images/ImageThumbnail.jsx";
import ImageCarouselModal from "./images/ImageCarouselModal.jsx";

// The image pool: drag one (or the whole selection) onto a page, or use the buttons.
export default function AvailableImages({
  availableImages,
  totalImages,
  pages,
  onAddToPage,
  onAddPage,
  onRemoveImage,
  onAddMoreImages,
  isExpanded = false,
  onToggleExpanded,
  isProcessing = false,
}) {
  const [selectedIds, setSelectedIds] = useState(() => new Set());
  const [carouselIndex, setCarouselIndex] = useState(null);

  // Ids of images that no longer exist can linger in the set; ignore them everywhere.
  const live = useMemo(
    () => new Set(availableImages.filter((image) => selectedIds.has(image.id)).map((image) => image.id)),
    [availableImages, selectedIds],
  );

  const liveRef = useRef(live);
  liveRef.current = live;

  // Drop ids of images that left the pool, so an image coming back is not selected again.
  useEffect(() => {
    setSelectedIds((prev) => (prev.size === live.size ? prev : live));
  }, [live]);

  const toggleSelect = useCallback((id) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (!next.delete(id)) next.add(id);
      return next;
    });
  }, []);

  const clearSelection = useCallback(() => setSelectedIds(new Set()), []);
  const closeCarousel = useCallback(() => setCarouselIndex(null), []);

  // Dragging a selected thumbnail carries the whole selection.
  const getDragIds = useCallback(
    (image) => (liveRef.current.has(image.id) && liveRef.current.size > 1 ? [...liveRef.current] : [image.id]),
    [],
  );

  const addToPage = useCallback(
    (ids, pageId) => {
      onAddToPage(ids, pageId);
      clearSelection();
    },
    [onAddToPage, clearSelection],
  );

  return (
    <div className="flex h-full min-w-0 flex-col">
      <div className="mb-4 flex flex-col gap-2">
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <h3 className="text-lg font-semibold text-gray-800 dark:text-gray-100">Available Images</h3>
            <p className="text-sm text-gray-500 dark:text-gray-400" data-testid="available-images-count">
              {availableImages.length} of {totalImages} images
              {live.size > 0 && <span className="ml-2 text-blue-600 dark:text-blue-400">({live.size} selected)</span>}
            </p>
          </div>

          {onToggleExpanded && (
            <Button
              size="sm"
              color="gray"
              onClick={onToggleExpanded}
              aria-label={isExpanded ? "Minimize images view" : "Expand images view"}
              aria-pressed={isExpanded}
              data-testid="toggle-expand-button"
            >
              {isExpanded ? <HiOutlineMinus className="h-4 w-4" /> : <HiOutlineArrowsExpand className="h-4 w-4" />}
            </Button>
          )}
        </div>

        <div className="flex flex-wrap gap-2">
          <Button
            size="sm"
            color="blue"
            onClick={onAddMoreImages}
            disabled={isProcessing}
            data-testid="add-more-images-button"
          >
            <HiPlus className="mr-1 h-4 w-4" />
            Add More
          </Button>
          {availableImages.length > 0 && (
            <>
              <Button
                size="sm"
                color="light"
                onClick={() => setSelectedIds(new Set(availableImages.map((image) => image.id)))}
                disabled={live.size === availableImages.length}
                data-testid="select-all-images"
              >
                Select all
              </Button>
              <Button
                size="sm"
                color="light"
                onClick={clearSelection}
                disabled={live.size === 0}
                data-testid="clear-selection"
              >
                Clear
              </Button>
            </>
          )}
        </div>

        {live.size > 0 && (
          <div
            className="flex flex-col gap-2 rounded-lg bg-blue-50 p-3 dark:bg-blue-900/20"
            data-testid="selection-bar"
          >
            <p className="text-xs font-medium text-gray-700 dark:text-gray-300">
              {pages.length ? "Add selected to page:" : "Add a page first to place these images."}
            </p>
            <div className="flex flex-wrap gap-1">
              {pages.map((page, index) => (
                <Button
                  key={page.id}
                  size="xs"
                  color="blue"
                  onClick={() => addToPage([...live], page.id)}
                  data-testid={`add-selected-to-page-${index}`}
                >
                  Page {index + 1}
                </Button>
              ))}
            </div>
          </div>
        )}

        {isExpanded && (
          <p className="text-xs text-gray-500 dark:text-gray-400" data-testid="expanded-hint">
            Dragging is off while the images view is expanded — select images and use the "Add selected to page" buttons
            above, or minimize the view to drag.
          </p>
        )}
      </div>

      <div
        className="min-h-0 flex-1 border-2 border-dashed border-gray-300 bg-gray-50 p-4 dark:border-gray-600 dark:bg-gray-800/50"
        data-testid="available-images"
      >
        <div className="h-full overflow-y-auto">
          <div
            className={`grid gap-3 ${isExpanded ? "grid-cols-3 sm:grid-cols-4 md:grid-cols-6 lg:grid-cols-8" : "grid-cols-2"}`}
          >
            {availableImages.map((image, index) => (
              <ImageThumbnail
                key={image.id}
                image={image}
                index={index}
                isSelected={live.has(image.id)}
                selectedCount={live.has(image.id) ? live.size : 0}
                dragDisabled={isExpanded}
                getDragIds={getDragIds}
                onToggleSelect={toggleSelect}
                onRemove={onRemoveImage}
                onOpen={setCarouselIndex}
              />
            ))}

            {availableImages.length === 0 && (
              <div className="col-span-full py-8 text-center text-gray-500 dark:text-gray-400">
                {totalImages === 0 ? (
                  <>
                    <p className="text-sm">No images available</p>
                    <p className="text-xs">Upload some images to get started!</p>
                  </>
                ) : (
                  <p className="text-sm">All images are arranged on pages</p>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      {carouselIndex !== null && (
        <ImageCarouselModal
          images={availableImages}
          index={carouselIndex}
          onIndexChange={setCarouselIndex}
          onClose={closeCarousel}
          selectedIds={live}
          onToggleSelect={toggleSelect}
          onRemove={onRemoveImage}
          pages={pages}
          onAddToPage={addToPage}
          onAddPage={onAddPage}
        />
      )}
    </div>
  );
}
