import { Button, Modal, ModalBody, ModalFooter, ModalHeader } from "flowbite-react";
import { PAGE_SIZES } from "../../layout/pageSize.js";
import { ORIENTATION_LABELS } from "../../constants.js";

const FLOAT_FIELDS = ["imageQuality", "pageBorderWidth", "pictureBorderWidth"];

const NUMBER_FIELDS = [
  {
    id: "pictureBorderWidth",
    label: "Picture Border Width (mm)",
    min: 0,
    step: 0.5,
    help: "Width of border around each picture (0 = no border)",
  },
  {
    id: "pageBorderWidth",
    label: "Page Border Width (mm)",
    min: 0,
    step: 0.5,
    help: "Creates a frame around entire page content (0 = no border)",
  },
  { id: "imagesPerPage", label: "Images Per Page", min: 1, help: "Preferred number of images per page" },
  {
    id: "maxNumberOfPages",
    label: "Max Number of Pages",
    min: 1,
    max: 100,
    help: "Maximum pages created by auto-arrange",
  },
  {
    id: "imageQuality",
    label: "Image Quality",
    min: 0.1,
    max: 1,
    step: 0.1,
    help: "Quality of images (0.1 = low, 1.0 = high)",
  },
];

const SELECT_CLASS =
  "w-full rounded border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900 focus:border-blue-500 focus:ring-blue-500 dark:border-gray-600 dark:bg-gray-700 dark:text-gray-100";

const outOfRange = (value, { min, max }) =>
  value === "" ||
  value === undefined ||
  value === null ||
  isNaN(value) ||
  value < min ||
  (max !== undefined && value > max);

// Album-wide settings. `dismissible` gives Escape, backdrop close and a focus trap.
export default function SettingsModal({ show, onClose, settings, onSettingsChange }) {
  if (!show) return null;

  const change = (key, value) => {
    const parsed =
      value === "" || isNaN(value) ? value : FLOAT_FIELDS.includes(key) ? parseFloat(value) : parseInt(value, 10);
    onSettingsChange({ ...settings, [key]: parsed });
  };

  // Leaving a field empty or out of range would persist to storage and project files.
  const hasErrors = NUMBER_FIELDS.some((field) => outOfRange(settings[field.id], field));

  const selects = [
    {
      id: "pageSize",
      label: "Page Size",
      help: "Paper size for your PDF",
      options: Object.entries(PAGE_SIZES).map(([k, v]) => [k, v.name]),
    },
    {
      id: "orientation",
      label: "Orientation",
      help: "Page orientation for your layout",
      options: Object.entries(ORIENTATION_LABELS),
    },
  ];

  return (
    <Modal show dismissible onClose={onClose} size="lg" data-testid="settings-modal">
      <ModalHeader>Layout Settings</ModalHeader>
      <ModalBody className="space-y-4">
        <p className="text-sm text-gray-600 dark:text-gray-300">
          Configure how your images will be arranged in the PDF pages.
        </p>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {selects.map(({ id, label, help, options }) => (
            <div key={id} className="space-y-1">
              <label htmlFor={id} className="block text-sm font-medium text-gray-700 dark:text-gray-200">
                {label}
              </label>
              <select
                id={id}
                value={settings[id] ?? ""}
                onChange={(e) => change(id, e.target.value)}
                className={SELECT_CLASS}
                data-testid={`settings-select-${id}`}
              >
                {options.map(([value, name]) => (
                  <option key={value} value={value}>
                    {name}
                  </option>
                ))}
              </select>
              <p className="text-xs text-gray-500 dark:text-gray-400">{help}</p>
            </div>
          ))}
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {NUMBER_FIELDS.map((field) => {
            const { id, label, min, max, step = 1, help } = field;
            const invalid = outOfRange(settings[id], field);
            return (
              <div key={id} className="space-y-1">
                <label htmlFor={id} className="block text-sm font-medium text-gray-700 dark:text-gray-200">
                  {label}
                </label>
                <input
                  type="number"
                  id={id}
                  value={settings[id] ?? ""}
                  onChange={(e) => change(id, e.target.value)}
                  min={min}
                  max={max}
                  step={step}
                  required
                  aria-invalid={invalid}
                  aria-describedby={`${id}-help`}
                  className={`w-full rounded border bg-white px-3 py-2 text-sm text-gray-900 dark:bg-gray-700 dark:text-gray-100 ${
                    invalid
                      ? "border-red-500 focus:border-red-500 focus:ring-red-500 dark:border-red-400"
                      : "border-gray-300 focus:border-blue-500 focus:ring-blue-500 dark:border-gray-600"
                  }`}
                  data-testid={`settings-input-${id}`}
                />
                <p
                  id={`${id}-help`}
                  className={`text-xs ${invalid ? "text-red-600 dark:text-red-400" : "text-gray-500 dark:text-gray-400"}`}
                >
                  {invalid ? `Must be between ${min} and ${max ?? "any"}` : help}
                </p>
              </div>
            );
          })}
        </div>

        {(settings.pageBorderWidth > 0 || settings.pictureBorderWidth > 0) && (
          <div className="rounded-lg bg-blue-50 p-3 dark:bg-blue-900/20">
            <p className="text-sm text-blue-800 dark:text-blue-200">
              <strong>Border colours:</strong> each page's "Page Color" sets its background, page border and picture
              borders together.
            </p>
          </div>
        )}
      </ModalBody>
      <ModalFooter className="justify-end">
        <Button onClick={onClose} disabled={hasErrors} data-testid="settings-done-button">
          Done
        </Button>
      </ModalFooter>
    </Modal>
  );
}
