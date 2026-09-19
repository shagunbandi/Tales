import { Modal, ModalBody, ModalHeader } from "flowbite-react";
import { getLayouts, resolveLayout } from "../../../layout/layouts.js";
import { isPortrait } from "../../../layout/pageSize.js";
import PageCanvas from "../../page/PageCanvas.jsx";

// Shows every layout for the page's image count, rendered with the page's own images.
export default function LayoutSelectionModal({ isOpen, onClose, onSelectLayout, page, settings }) {
  if (!isOpen) return null;

  const count = page.images.length;
  const layouts = getLayouts(count, isPortrait(settings));
  const currentId = resolveLayout(count, page.layoutId, isPortrait(settings))?.id;

  return (
    <Modal show onClose={onClose} size="4xl" dismissible>
      <ModalHeader>
        Choose layout for {count} image{count === 1 ? "" : "s"}
      </ModalHeader>
      <ModalBody>
        <div className="grid grid-cols-2 gap-4 md:grid-cols-3">
          {layouts.map((layout) => (
            <button
              key={layout.id}
              type="button"
              aria-pressed={layout.id === currentId}
              onClick={() => {
                onSelectLayout(page.id, layout.id);
                onClose();
              }}
              className={`rounded-lg border-2 p-2 text-left transition hover:shadow-md ${
                layout.id === currentId
                  ? "border-blue-500"
                  : "border-gray-200 hover:border-gray-400 dark:border-gray-600"
              }`}
            >
              <PageCanvas page={{ ...page, layoutId: layout.id }} settings={settings} />
              <span className="mt-2 block text-sm font-medium text-gray-900 dark:text-white">{layout.name}</span>
            </button>
          ))}
        </div>
      </ModalBody>
    </Modal>
  );
}
