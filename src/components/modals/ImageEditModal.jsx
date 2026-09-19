import { useEffect, useRef, useState } from "react";
import { Button, Modal, ModalBody, ModalFooter, ModalHeader } from "flowbite-react";
import { HiCheck, HiRefresh } from "react-icons/hi";
import { DEFAULT_CROP, clamp01, cropStyle } from "../../layout/crop.js";

const MAX_SIDE = 400;

// Pan (drag) and zoom an image inside its layout cell. Edits the resolution-independent crop.
export default function ImageEditModal({ isOpen, onClose, onSave, image, aspect }) {
  const [crop, setCrop] = useState(DEFAULT_CROP);
  const [natural, setNatural] = useState(null);
  const drag = useRef(null);

  useEffect(() => {
    if (isOpen) setCrop(image?.crop ?? DEFAULT_CROP);
  }, [isOpen, image]);

  if (!isOpen || !image) return null;

  const width = aspect >= 1 ? MAX_SIDE : MAX_SIDE * aspect;
  const height = width / aspect;
  // How far (in box pixels) the scaled image overhangs the box on each axis.
  const cover = natural ? Math.max(width / natural.width, height / natural.height) * crop.zoom : 0;
  const slackX = natural ? natural.width * cover - width : 0;
  const slackY = natural ? natural.height * cover - height : 0;

  const onPointerDown = (e) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { x: e.clientX, y: e.clientY, crop };
  };
  const onPointerMove = (e) => {
    if (!drag.current) return;
    const start = drag.current;
    setCrop({
      ...start.crop,
      x: slackX > 0 ? clamp01(start.crop.x - (e.clientX - start.x) / slackX) : 0.5,
      y: slackY > 0 ? clamp01(start.crop.y - (e.clientY - start.y) / slackY) : 0.5,
    });
  };
  const onPointerUp = () => (drag.current = null);

  const nudge = (dx, dy) => setCrop((c) => ({ ...c, x: clamp01(c.x + dx), y: clamp01(c.y + dy) }));
  const onKeyDown = (e) => {
    const step = 0.05;
    const moves = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] };
    if (moves[e.key]) {
      e.preventDefault();
      nudge(...moves[e.key]);
    }
  };

  return (
    <Modal show onClose={onClose} size="2xl" dismissible>
      <ModalHeader>Adjust crop</ModalHeader>
      <ModalBody className="space-y-4">
        <div
          role="application"
          aria-label="Crop area. Drag or use arrow keys to reposition."
          tabIndex={0}
          className="relative mx-auto cursor-grab touch-none overflow-hidden rounded border border-gray-300 focus:ring-2 focus:ring-blue-500 focus:outline-none dark:border-gray-600"
          style={{ width, height }}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
          onKeyDown={onKeyDown}
        >
          <img
            src={image.src}
            alt={image.name || "Image"}
            className="pointer-events-none select-none"
            style={cropStyle(crop)}
            draggable={false}
            onLoad={(e) => setNatural({ width: e.currentTarget.naturalWidth, height: e.currentTarget.naturalHeight })}
          />
          <div className="pointer-events-none absolute inset-0 grid grid-cols-3 grid-rows-3">
            {Array.from({ length: 9 }, (_, i) => (
              <div key={i} className="border border-white/30" />
            ))}
          </div>
        </div>
        <label className="block text-sm font-medium text-gray-700 dark:text-gray-200">
          Zoom: {crop.zoom.toFixed(1)}×
          <input
            type="range"
            min="1"
            max="3"
            step="0.05"
            value={crop.zoom}
            onChange={(e) => setCrop((c) => ({ ...c, zoom: Number(e.target.value) }))}
            className="mt-2 w-full"
          />
        </label>
      </ModalBody>
      <ModalFooter className="justify-between">
        <Button color="gray" onClick={() => setCrop(DEFAULT_CROP)}>
          <HiRefresh className="mr-2 h-4 w-4" />
          Reset
        </Button>
        <div className="flex gap-2">
          <Button color="gray" onClick={onClose}>
            Cancel
          </Button>
          <Button
            onClick={() => {
              onSave(crop);
              onClose();
            }}
          >
            <HiCheck className="mr-2 h-4 w-4" />
            Save
          </Button>
        </div>
      </ModalFooter>
    </Modal>
  );
}
