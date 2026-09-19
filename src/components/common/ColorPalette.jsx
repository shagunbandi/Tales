import { Button } from "flowbite-react";
import { COLOR_PALETTE } from "../../constants.js";

// The only colour picker in the app: used for one page and for all pages at once.
// `value` is the currently applied hex, or null when the pages disagree.
export default function ColorPalette({ value, onChange, label, hint, onDone, testId }) {
  return (
    <div
      className="space-y-3 rounded-lg border border-gray-300 bg-gray-50 p-3 dark:border-gray-600 dark:bg-gray-800"
      data-testid={testId}
    >
      {(label || onDone) && (
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            {label && <p className="text-sm font-medium text-gray-700 dark:text-gray-200">{label}</p>}
            {hint && <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">{hint}</p>}
          </div>
          {onDone && (
            <Button size="xs" color="blue" onClick={onDone}>
              Done
            </Button>
          )}
        </div>
      )}

      <div className="grid grid-cols-6 gap-2">
        {COLOR_PALETTE.map((color) => {
          const selected = value === color.color;
          return (
            <button
              key={color.name}
              type="button"
              aria-label={color.name}
              aria-pressed={selected}
              title={color.name}
              onClick={() => onChange(color)}
              className={`h-10 w-full rounded border-2 transition-transform motion-safe:hover:scale-110 ${
                selected ? "border-blue-500 ring-2 ring-blue-300" : "border-gray-300 dark:border-gray-600"
              }`}
              style={{ backgroundColor: color.color }}
            />
          );
        })}
      </div>
    </div>
  );
}
