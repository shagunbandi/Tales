import { useCallback, useState } from "react";
import { Card } from "flowbite-react";
import toast from "react-hot-toast";
import AvailableImages from "./design/AvailableImages.jsx";
import PagesHeader from "./design/PagesHeader.jsx";
import PagesList from "./design/PagesList.jsx";
import GeneratePDFButton from "./design/GeneratePDFButton.jsx";
import ProjectActions from "./workspace/ProjectActions.jsx";
import BulkActions from "./workspace/BulkActions.jsx";

// Two-column workspace: the image pool on the left, the pages on the right.
export default function DesignTab({ album, io, settings, onSettingsChange, onAddMoreImages }) {
  const { pages, pool, actions } = album;
  const { isProcessing } = io;
  const [isImagesExpanded, setIsImagesExpanded] = useState(false);

  const totalImages = pool.length + pages.reduce((sum, page) => sum + page.images.length, 0);

  const addToPage = useCallback(
    (imageIds, pageId) => {
      actions.addImagesToPage(pageId, imageIds);
    },
    [actions],
  );

  // Removing an image is otherwise unrecoverable, so offer an undo instead of a prompt.
  const removeImage = useCallback(
    (image) => {
      actions.removeFromPool(image.id);
      toast((t) => (
        <span className="flex items-center gap-3">
          Image removed
          <button
            type="button"
            className="rounded bg-white/20 px-2 py-1 text-sm font-medium"
            onClick={() => {
              actions.restoreToPool(image);
              toast.dismiss(t.id);
            }}
          >
            Undo
          </button>
        </span>
      ));
    },
    [actions],
  );

  const imagePanel = (
    <AvailableImages
      availableImages={pool}
      totalImages={totalImages}
      pages={pages}
      onAddToPage={addToPage}
      onAddPage={() => actions.addPage()}
      onRemoveImage={removeImage}
      onAddMoreImages={onAddMoreImages}
      isExpanded={isImagesExpanded}
      onToggleExpanded={() => setIsImagesExpanded((v) => !v)}
      isProcessing={isProcessing}
    />
  );

  if (isImagesExpanded) {
    return (
      <div className="space-y-6 p-4 sm:p-6">
        <div className="w-full" data-testid="expanded-images-panel">
          <Card className="h-[calc(100vh-8rem)]">{imagePanel}</Card>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 p-4 sm:p-6">
      <div className="flex flex-col gap-6 lg:flex-row lg:items-start">
        <div
          className="w-full lg:sticky lg:top-6 lg:w-1/3 lg:min-w-0 lg:self-start"
          data-testid="available-images-panel"
        >
          <Card className="h-fit lg:h-[calc(100vh-8rem)]">{imagePanel}</Card>
        </div>

        <div className="w-full lg:w-2/3 lg:min-w-0" data-testid="pages-panel">
          <Card>
            <PagesHeader
              isProcessing={isProcessing}
              availableImages={pool}
              onAutoArrange={actions.autoArrange}
              settings={settings}
            />

            <ProjectActions pages={pages} pool={pool} io={io} settings={settings} onSettingsChange={onSettingsChange} />

            <BulkActions
              pages={pages}
              actions={actions}
              settings={settings}
              isProcessing={isProcessing}
              onFitLayouts={io.fitLayouts}
            />

            <div className="border-t border-gray-200 pt-4 dark:border-gray-700" />

            <PagesList pages={pages} actions={actions} settings={settings} isProcessing={isProcessing} />

            <GeneratePDFButton
              onGeneratePDF={io.generatePDF}
              pages={pages}
              isProcessing={isProcessing}
              settings={settings}
            />
          </Card>
        </div>
      </div>
    </div>
  );
}
