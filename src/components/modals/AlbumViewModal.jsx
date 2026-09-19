import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { HiChevronLeft, HiChevronRight, HiX } from "react-icons/hi";
import { getPageSizeMm } from "../../layout/pageSize.js";
import PageCanvas from "../page/PageCanvas.jsx";

const navButton =
  "flex items-center gap-2 rounded-lg px-4 py-2 font-medium text-white bg-blue-600 hover:bg-blue-700 disabled:cursor-not-allowed disabled:bg-gray-700 disabled:text-gray-400";

// Full-screen book preview: pages shown as spreads, exactly as they print.
export default function AlbumViewModal({ isOpen, onClose, pages, settings }) {
  const dialog = useRef(null);
  const [spread, setSpread] = useState(0);
  const [stacked, setStacked] = useState(false);
  const lastSpread = Math.max(0, Math.ceil(pages.length / 2) - 1);
  const current = Math.min(spread, lastSpread);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e) => {
      if (e.key === "Escape") onClose();
      if (e.key === "ArrowLeft") setSpread((s) => Math.max(0, s - 1));
      if (e.key === "ArrowRight") setSpread((s) => Math.min(lastSpread, s + 1));
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [isOpen, onClose, lastSpread]);

  // Move focus into the dialog and hand it back on close, so keyboard users aren't
  // left on a control behind the overlay.
  useEffect(() => {
    if (!isOpen) return;
    const previous = document.activeElement;
    dialog.current?.focus();
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = "";
      previous?.focus?.();
    };
  }, [isOpen]);

  if (!isOpen) return null;

  const { width, height } = getPageSizeMm(settings);
  const ratio = stacked ? width / (2 * height) : (2 * width) / height;
  const shown = [pages[current * 2], pages[current * 2 + 1]];

  return createPortal(
    <div
      ref={dialog}
      role="dialog"
      aria-modal="true"
      aria-label="Album preview"
      tabIndex={-1}
      className="fixed inset-0 z-50 flex flex-col bg-gray-900/95 outline-none"
      onClick={onClose}
    >
      <div className="flex justify-end gap-2 p-4" onClick={(e) => e.stopPropagation()}>
        <button
          type="button"
          onClick={() => setStacked((v) => !v)}
          className="rounded-lg bg-black/50 px-3 py-2 text-sm text-gray-200 hover:text-white"
        >
          {stacked ? "Side by side" : "Stacked"}
        </button>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close"
          className="rounded-full bg-black/50 p-2 text-gray-300 hover:text-white"
        >
          <HiX className="h-6 w-6" />
        </button>
      </div>

      <div className="flex flex-1 items-center justify-center p-4">
        <div
          className={`flex shadow-2xl ${stacked ? "flex-col" : ""}`}
          style={{ aspectRatio: ratio, width: `min(90vw, calc(70vh * ${ratio}))` }}
          onClick={(e) => e.stopPropagation()}
        >
          {shown.map((page, i) => (
            <div key={i} className="flex-1">
              {page ? (
                <PageCanvas page={page} settings={settings} />
              ) : (
                <div className="bg-gray-800" style={{ aspectRatio: `${width} / ${height}` }} />
              )}
            </div>
          ))}
        </div>
      </div>

      <div
        className="flex items-center justify-center gap-6 border-t border-gray-600 bg-black/30 px-8 py-4"
        onClick={(e) => e.stopPropagation()}
      >
        <button type="button" className={navButton} disabled={current === 0} onClick={() => setSpread(current - 1)}>
          <HiChevronLeft className="h-5 w-5" />
          Previous
        </button>
        <span className="text-white">
          {pages.length === 0
            ? "No pages"
            : `Pages ${current * 2 + 1}${shown[1] ? `–${current * 2 + 2}` : ""} of ${pages.length}`}
        </span>
        <button
          type="button"
          className={navButton}
          disabled={current >= lastSpread}
          onClick={() => setSpread(current + 1)}
        >
          Next
          <HiChevronRight className="h-5 w-5" />
        </button>
      </div>
    </div>,
    document.body,
  );
}
