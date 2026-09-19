import { useState } from "react";
import { HiArrowLeft, HiChevronDown, HiChevronLeft, HiChevronRight, HiChevronUp, HiPencil } from "react-icons/hi";
import ImageEditModal from "../modals/ImageEditModal.jsx";

const ControlButton = ({ label, onClick, className, children }) => (
  <button
    type="button"
    aria-label={label}
    title={label}
    onPointerDown={(e) => e.stopPropagation()}
    onClick={(e) => {
      e.stopPropagation();
      onClick();
    }}
    className={`rounded-full p-1 text-white shadow-lg ${className}`}
  >
    {children}
  </button>
);

// Hover/focus controls for one image on a page.
export default function ImageControls({ page, index, rect, prevPageId, nextPageId, actions }) {
  const [isEditing, setIsEditing] = useState(false);
  const image = page.images[index];
  const last = page.images.length - 1;

  return (
    <>
      {/* Hidden until hover or keyboard focus, but always visible where there is no hover (touch). */}
      <div className="absolute inset-0 opacity-0 transition-opacity group-hover:opacity-100 focus-within:opacity-100 [@media(hover:none)]:opacity-100">
        <div className="absolute top-1 left-1">
          <ControlButton
            label="Adjust crop"
            onClick={() => setIsEditing(true)}
            className="bg-blue-500 hover:bg-blue-600"
          >
            <HiPencil className="h-3 w-3" />
          </ControlButton>
        </div>
        <div className="absolute top-1 right-1">
          <ControlButton
            label="Move back to available images"
            onClick={() => actions.returnImage(page.id, index)}
            className="bg-red-500 hover:bg-red-600"
          >
            <HiArrowLeft className="h-3 w-3" />
          </ControlButton>
        </div>
        <div className="absolute bottom-1 left-1 flex gap-1">
          {prevPageId && (
            <ControlButton
              label="Move to previous page"
              onClick={() => actions.moveImageToPage(page.id, index, prevPageId)}
              className="bg-purple-500 hover:bg-purple-600"
            >
              <HiChevronUp className="h-3 w-3" />
            </ControlButton>
          )}
          {nextPageId && (
            <ControlButton
              label="Move to next page"
              onClick={() => actions.moveImageToPage(page.id, index, nextPageId)}
              className="bg-purple-500 hover:bg-purple-600"
            >
              <HiChevronDown className="h-3 w-3" />
            </ControlButton>
          )}
        </div>
        <div className="absolute right-1 bottom-1 flex gap-1">
          {index > 0 && (
            <ControlButton
              label="Move earlier"
              onClick={() => actions.swapImages(page.id, index, index - 1)}
              className="bg-green-500 hover:bg-green-600"
            >
              <HiChevronLeft className="h-3 w-3" />
            </ControlButton>
          )}
          {index < last && (
            <ControlButton
              label="Move later"
              onClick={() => actions.swapImages(page.id, index, index + 1)}
              className="bg-green-500 hover:bg-green-600"
            >
              <HiChevronRight className="h-3 w-3" />
            </ControlButton>
          )}
        </div>
      </div>
      <ImageEditModal
        isOpen={isEditing}
        onClose={() => setIsEditing(false)}
        onSave={(crop) => actions.setCrop(page.id, index, crop)}
        image={image}
        aspect={rect.width / rect.height}
      />
    </>
  );
}
