import { Button } from "flowbite-react";
import { ORIENTATION_LABELS } from "../../constants.js";

export default function PagesHeader({ isProcessing, availableImages, onAutoArrange, settings }) {
  return (
    <div className="mb-4 min-w-0 space-y-3">
      <div>
        <h3 className="text-lg font-semibold text-gray-800 dark:text-gray-100">PDF Pages</h3>
        <p className="text-sm text-gray-500 dark:text-gray-400">
          Arrange your images on pages
          <span className="ml-2 rounded bg-blue-100 px-2 py-0.5 text-xs font-medium text-blue-800 dark:bg-blue-900 dark:text-blue-200">
            {ORIENTATION_LABELS[settings?.orientation] ?? ORIENTATION_LABELS.landscape}
          </span>
        </p>
      </div>
      <Button
        color="gray"
        size="sm"
        onClick={onAutoArrange}
        disabled={isProcessing || availableImages.length === 0}
        data-testid="auto-arrange-button"
      >
        Auto-arrange
      </Button>
    </div>
  );
}
