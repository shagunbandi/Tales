import { memo, useState } from "react";
import { useDroppable } from "@dnd-kit/core";
import { Button } from "flowbite-react";
import { HiArrowLeft, HiColorSwatch, HiRefresh, HiTrash, HiViewGrid } from "react-icons/hi";
import { resolveLayout } from "../../../layout/layouts.js";
import { isPortrait } from "../../../layout/pageSize.js";
import { BORDER_SIDES } from "../../../state/pageModel.js";
import ColorPalette from "../../common/ColorPalette.jsx";
import ConfirmModal from "../../common/ConfirmModal.jsx";
import PageCanvas from "../../page/PageCanvas.jsx";
import ImageControls from "../../page/ImageControls.jsx";
import LayoutSelectionModal from "./LayoutSelectionModal.jsx";

const toggleClass = (on) =>
  `rounded px-2 py-0.5 text-xs transition-colors ${on ? "bg-blue-500 text-white" : "bg-gray-200 text-gray-600 dark:bg-gray-600 dark:text-gray-300"}`;

function PagePreview({ page, pageIndex, prevPageId, nextPageId, actions, settings, isProcessing }) {
  const { setNodeRef, isOver } = useDroppable({ id: page.id, data: { type: "page" } });
  const [isLayoutModalOpen, setIsLayoutModalOpen] = useState(false);
  const [showColorPicker, setShowColorPicker] = useState(false);
  const [confirmRemove, setConfirmRemove] = useState(false);

  const count = page.images.length;
  const layout = resolveLayout(count, page.layoutId, isPortrait(settings));
  return (
    <div className="mb-6 min-w-0" data-testid={`page-preview-${pageIndex}`}>
      <div className="mb-4 space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-4">
            <span className="text-sm font-medium text-gray-700 dark:text-gray-200">Page {pageIndex + 1}</span>
            <span className="text-xs text-gray-500 dark:text-gray-400">
              {count} {count === 1 ? "image" : "images"}
            </span>
            {layout && (
              <span className="min-w-0 truncate text-xs font-medium text-blue-600 dark:text-blue-400">
                {layout.name}
              </span>
            )}
          </div>
          <div className="flex items-center gap-2">
            {count > 0 && (
              <Button
                size="xs"
                color="yellow"
                onClick={() => actions.returnAllImages(page.id)}
                disabled={isProcessing}
                data-testid={`move-all-back-${pageIndex}`}
              >
                <HiArrowLeft className="mr-1 h-3 w-3" />
                Move All Back
              </Button>
            )}
            <Button
              size="xs"
              color="red"
              onClick={() => (count > 0 ? setConfirmRemove(true) : actions.removePage(page.id))}
              disabled={isProcessing}
              aria-label={`Remove page ${pageIndex + 1}`}
              data-testid={`remove-page-${pageIndex}`}
            >
              <HiTrash className="h-3 w-3" />
            </Button>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-3">
            {settings?.pictureBorderWidth > 0 && (
              <button
                type="button"
                className={toggleClass(page.enablePageBorder)}
                aria-pressed={page.enablePageBorder}
                onClick={() => actions.toggleBorder(page.id, "enablePageBorder")}
              >
                Picture borders
              </button>
            )}
            {settings?.pageBorderWidth > 0 && (
              <div className="flex items-center gap-1.5 rounded bg-gray-100 px-2 py-1 dark:bg-gray-700">
                <span className="text-xs font-medium text-gray-600 dark:text-gray-300">Page:</span>
                {BORDER_SIDES.map((side) => {
                  const key = `enable${side}PageBorder`;
                  return (
                    <button
                      key={side}
                      type="button"
                      className={toggleClass(page[key])}
                      aria-pressed={page[key]}
                      aria-label={`${side} page border`}
                      title={`${side} border`}
                      onClick={() => actions.toggleBorder(page.id, key)}
                    >
                      {side[0]}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          <div className="flex flex-wrap gap-2">
            <Button
              size="xs"
              color="gray"
              onClick={() => setShowColorPicker((v) => !v)}
              aria-expanded={showColorPicker}
              data-testid={`change-page-color-${pageIndex}`}
            >
              <HiColorSwatch className="mr-1 h-3 w-3" />
              Page Color
            </Button>
            {count > 1 && (
              <Button
                size="xs"
                color="blue"
                onClick={() => actions.shufflePage(page.id)}
                disabled={isProcessing}
                title="Shuffle images within the same layout"
                data-testid={`shuffle-images-${pageIndex}`}
              >
                <HiRefresh className="mr-1 h-3 w-3" />
                Shuffle
              </Button>
            )}
            {count > 0 && (
              <Button
                size="xs"
                color="purple"
                onClick={() => setIsLayoutModalOpen(true)}
                disabled={isProcessing}
                data-testid={`choose-layout-${pageIndex}`}
              >
                <HiViewGrid className="mr-1 h-3 w-3" />
                Choose Layout
              </Button>
            )}
          </div>
        </div>

        {showColorPicker && (
          <ColorPalette
            value={page.color?.color}
            onChange={(color) => actions.setColor(page.id, color)}
            onDone={() => setShowColorPicker(false)}
            label={`Color for page ${pageIndex + 1}`}
            testId={`page-color-palette-${pageIndex}`}
          />
        )}
      </div>

      <div className="border-t border-gray-200 pt-4 dark:border-gray-700">
        <PageCanvas
          ref={setNodeRef}
          page={page}
          settings={settings}
          className={isOver ? "ring-4 ring-blue-400" : ""}
          renderOverlay={(index, rect) => (
            <ImageControls
              page={page}
              index={index}
              rect={rect}
              prevPageId={prevPageId}
              nextPageId={nextPageId}
              actions={actions}
            />
          )}
        >
          {count === 0 && (
            <div
              className="absolute inset-0 flex items-center justify-center text-xs text-gray-500 dark:text-gray-400"
              data-testid={`page-droppable-${pageIndex}`}
            >
              Drag images here
            </div>
          )}
        </PageCanvas>
      </div>

      <LayoutSelectionModal
        isOpen={isLayoutModalOpen}
        onClose={() => setIsLayoutModalOpen(false)}
        onSelectLayout={actions.setLayout}
        page={page}
        settings={settings}
      />

      <ConfirmModal
        show={confirmRemove}
        title={`Remove page ${pageIndex + 1}?`}
        confirmLabel="Remove page"
        onCancel={() => setConfirmRemove(false)}
        onConfirm={() => {
          setConfirmRemove(false);
          actions.removePage(page.id);
        }}
        testId={`remove-page-confirm-${pageIndex}`}
        body={
          <p>
            Its {count} {count === 1 ? "image goes" : "images go"} back to Available Images, but the page's layout,
            colour and borders are lost.
          </p>
        }
      />
    </div>
  );
}

export default memo(PagePreview);
