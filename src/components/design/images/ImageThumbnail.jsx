import { memo } from "react";
import { useDraggable } from "@dnd-kit/core";
import { HiCheck, HiEye, HiX } from "react-icons/hi";

const stop = (e) => e.stopPropagation();

// One draggable image in the sidebar. Memoized: it only takes scalars and stable callbacks.
function ImageThumbnail({
  image,
  index,
  isSelected,
  selectedCount,
  dragDisabled,
  getDragIds,
  onToggleSelect,
  onRemove,
  onOpen,
}) {
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({
    id: image.id,
    data: { sourceId: "available-images", image, getDragIds },
    disabled: dragDisabled,
  });

  const name = image.name || "Untitled";
  const batch = isSelected && selectedCount > 1;

  // The select and remove buttons are siblings of the preview button, never nested inside it:
  // a button within a button is unreachable for screen readers.
  return (
    <div
      className={`group relative overflow-hidden rounded-lg bg-gray-50 transition-all dark:bg-gray-800 ${
        isSelected ? "ring-2 ring-blue-500" : "hover:ring-2 hover:ring-blue-300"
      } ${isDragging ? "opacity-40" : ""}`}
      data-testid={`available-image-${index}`}
    >
      <div className="relative aspect-square">
        <div
          ref={setNodeRef}
          // The overlay carries the drag, so the source only dims (it would be clipped by the scroll container).
          {...(dragDisabled ? {} : { ...attributes, ...listeners })}
          className={`h-full w-full ${dragDisabled ? "cursor-pointer" : "cursor-grab"}`}
          tabIndex={0}
          role="button"
          aria-label={`Preview ${name}`}
          onClick={() => onOpen(index)}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              onOpen(index);
            }
          }}
        >
          <img src={image.src} alt="" className="h-full w-full object-cover" draggable={false} />
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center opacity-0 transition-opacity group-hover:opacity-100">
            <HiEye className="h-5 w-5 text-white drop-shadow" />
          </div>
        </div>

        <button
          type="button"
          aria-label={isSelected ? `Deselect ${name}` : `Select ${name}`}
          aria-pressed={isSelected}
          onPointerDown={stop}
          onClick={(e) => {
            stop(e);
            onToggleSelect(image.id);
          }}
          className={`absolute top-1 left-1 flex h-6 w-6 items-center justify-center rounded-full border-2 text-xs font-semibold shadow transition-opacity ${
            isSelected
              ? "border-blue-500 bg-blue-500 text-white"
              : "border-gray-300 bg-white/90 text-transparent opacity-0 group-focus-within:opacity-100 group-hover:opacity-100 dark:border-gray-500 dark:bg-gray-700/90 [@media(hover:none)]:opacity-100"
          }`}
          data-testid={`select-available-image-${index}`}
        >
          {batch ? selectedCount : <HiCheck className="h-4 w-4" />}
        </button>

        <button
          type="button"
          aria-label={`Remove ${name}`}
          title="Remove image"
          onPointerDown={stop}
          onClick={(e) => {
            stop(e);
            onRemove(image);
          }}
          className="absolute top-1 right-1 flex h-6 w-6 items-center justify-center rounded-full bg-red-500 text-white shadow transition-colors hover:bg-red-600"
          data-testid={`remove-available-image-${index}`}
        >
          <HiX className="h-3.5 w-3.5" />
        </button>
      </div>
      <p className="truncate p-2 text-xs text-gray-600 dark:text-gray-300">{name}</p>
    </div>
  );
}

export default memo(ImageThumbnail);
