import { useState } from "react";
import { Button } from "flowbite-react";
import { HiColorSwatch, HiTemplate } from "react-icons/hi";
import ColorPalette from "../common/ColorPalette.jsx";

const EnableDisable = ({ label, onSet, disabled }) => (
  <div className="space-y-1.5">
    <div className="text-xs font-medium tracking-wide text-gray-600 uppercase dark:text-gray-400">{label}</div>
    <div className="grid grid-cols-2 gap-2">
      {[true, false].map((on) => (
        <Button
          key={String(on)}
          onClick={() => onSet(on)}
          size="xs"
          color="gray"
          disabled={disabled}
          className="w-full"
        >
          {on ? "Enable all" : "Disable all"}
        </Button>
      ))}
    </div>
  </div>
);

// Actions that apply to every page at once.
export default function BulkActions({ pages, actions, settings, isProcessing, onFitLayouts }) {
  const [showColors, setShowColors] = useState(false);
  if (pages.length === 0) return null;

  // Highlight a swatch only when every page already uses it.
  const first = pages[0].color?.color;
  const sharedColor = pages.every((page) => page.color?.color === first) ? first : null;
  const hasBorders = settings?.pageBorderWidth > 0 || settings?.pictureBorderWidth > 0;

  return (
    <div
      className="space-y-3 rounded-lg border border-gray-200 bg-gray-50 p-3 dark:border-gray-700 dark:bg-gray-800"
      data-testid="bulk-actions"
    >
      <div className="text-sm font-semibold text-gray-800 dark:text-gray-200">Bulk Operations</div>

      <Button
        onClick={() => setShowColors((v) => !v)}
        size="xs"
        color="light"
        disabled={isProcessing}
        className="w-full"
        aria-expanded={showColors}
        data-testid="bulk-color-button"
      >
        <HiColorSwatch className="mr-1.5 h-3.5 w-3.5" />
        Set Color for All Pages
      </Button>

      <Button onClick={onFitLayouts} size="xs" color="light" disabled={isProcessing} className="w-full">
        <HiTemplate className="mr-1.5 h-3.5 w-3.5" />
        Fit layouts to photos
      </Button>

      {settings?.pictureBorderWidth > 0 && (
        <EnableDisable label="Picture borders" onSet={actions.setAllPictureBorders} disabled={isProcessing} />
      )}

      {settings?.pageBorderWidth > 0 && (
        <>
          <EnableDisable label="Page borders" onSet={actions.setAllPageBorders} disabled={isProcessing} />
          <EnableDisable label="Spine centre border" onSet={actions.setSpineBorders} disabled={isProcessing} />
        </>
      )}

      {showColors && (
        <ColorPalette
          value={sharedColor}
          onChange={actions.setAllColors}
          onDone={() => setShowColors(false)}
          label="Choose Color for All Pages"
          hint={hasBorders ? "Sets the background, page border and picture borders on every page" : undefined}
          testId="bulk-color-palette"
        />
      )}
    </div>
  );
}
