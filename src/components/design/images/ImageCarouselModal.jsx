import { useEffect } from "react";
import { Button, Modal, ModalHeader } from "flowbite-react";
import { HiCheckCircle, HiChevronLeft, HiChevronRight, HiPlus, HiX } from "react-icons/hi";

const round = "flex items-center justify-center rounded-full bg-black/50 text-white hover:bg-black/70";

// Large preview of one available image, with select / remove / add-to-page.
export default function ImageCarouselModal({
  images,
  index,
  onIndexChange,
  onClose,
  selectedIds,
  onToggleSelect,
  onRemove,
  pages,
  onAddToPage,
  onAddPage,
}) {
  const count = images.length;
  const current = Math.min(index, count - 1);
  const image = images[current];

  // Nothing left to show, and ← / → navigation.
  useEffect(() => {
    if (count === 0) onClose();
  }, [count, onClose]);

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === "ArrowLeft") onIndexChange((current - 1 + count) % count);
      if (e.key === "ArrowRight") onIndexChange((current + 1) % count);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [current, count, onIndexChange]);

  if (!image) return null;

  const isSelected = selectedIds.has(image.id);
  const selectedCount = selectedIds.size;
  const name = image.name || "Untitled";

  return (
    <Modal show dismissible onClose={onClose} size="7xl" data-testid="image-carousel-modal">
      <ModalHeader>{name}</ModalHeader>
      <div className="relative">
        {count > 1 && (
          <>
            <button
              type="button"
              onClick={() => onIndexChange((current - 1 + count) % count)}
              aria-label="Previous image"
              className={`absolute top-1/2 left-4 z-10 h-10 w-10 -translate-y-1/2 ${round}`}
              data-testid="carousel-prev-button"
            >
              <HiChevronLeft className="h-6 w-6" />
            </button>
            <button
              type="button"
              onClick={() => onIndexChange((current + 1) % count)}
              aria-label="Next image"
              className={`absolute top-1/2 right-16 z-10 h-10 w-10 -translate-y-1/2 ${round}`}
              data-testid="carousel-next-button"
            >
              <HiChevronRight className="h-6 w-6" />
            </button>
          </>
        )}

        <div className="flex h-[70vh] items-center justify-center bg-black">
          <img
            src={image.src}
            alt={name}
            className="h-full max-w-full object-contain"
            data-testid="carousel-main-image"
          />
        </div>

        <div className="border-t border-gray-200 bg-white p-4 dark:border-gray-700 dark:bg-gray-800">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <div className="min-w-0">
              <h4 className="truncate text-lg font-medium text-gray-900 dark:text-white">{name}</h4>
              <p className="text-sm text-gray-500 dark:text-gray-400">
                Image {current + 1} of {count}
                {selectedCount > 0 && (
                  <span className="ml-2 text-blue-600 dark:text-blue-400">({selectedCount} selected)</span>
                )}
              </p>
            </div>

            <div className="flex gap-2">
              <Button
                size="sm"
                color={isSelected ? "gray" : "blue"}
                aria-pressed={isSelected}
                onClick={() => onToggleSelect(image.id)}
                data-testid="carousel-toggle-selection"
              >
                <HiCheckCircle className="mr-1 h-4 w-4" />
                {isSelected ? "Deselect" : "Select"}
              </Button>
              <Button size="sm" color="red" onClick={() => onRemove(image)} data-testid="carousel-remove-image">
                <HiX className="mr-1 h-4 w-4" />
                Remove
              </Button>
            </div>
          </div>

          <div className="border-t border-gray-200 pt-4 dark:border-gray-700">
            {pages.length === 0 ? (
              <div className="flex flex-wrap items-center gap-3">
                <p className="text-sm text-gray-600 dark:text-gray-300">There are no pages yet.</p>
                <Button size="sm" color="blue" onClick={onAddPage} data-testid="carousel-add-page">
                  <HiPlus className="mr-1 h-4 w-4" />
                  Add a page
                </Button>
              </div>
            ) : (
              <>
                <p className="mb-2 text-sm font-medium text-gray-700 dark:text-gray-300">
                  Add{" "}
                  {selectedCount > 0
                    ? `${selectedCount} selected image${selectedCount === 1 ? "" : "s"}`
                    : "this image"}{" "}
                  to page:
                </p>
                <div className="flex flex-wrap gap-2">
                  {pages.map((page, i) => (
                    <Button
                      key={page.id}
                      size="sm"
                      color="green"
                      onClick={() => {
                        onAddToPage(selectedCount > 0 ? [...selectedIds] : [image.id], page.id);
                        onClose();
                      }}
                      data-testid={`carousel-add-to-page-${i}`}
                    >
                      Page {i + 1}
                    </Button>
                  ))}
                </div>
              </>
            )}
          </div>
        </div>
      </div>
    </Modal>
  );
}
