import { DEFAULT_SETTINGS } from "../constants.js";
import { PAGE_SIZES } from "../layout/pageSize.js";

// Settings from storage or a project file: known keys only, invalid values fall back to defaults.
export function normalizeSettings(stored) {
  const settings = Object.fromEntries(
    Object.entries(DEFAULT_SETTINGS).map(([key, value]) => [key, stored?.[key] ?? value]),
  );
  if (!PAGE_SIZES[settings.pageSize]) settings.pageSize = DEFAULT_SETTINGS.pageSize;
  if (settings.orientation !== "portrait") settings.orientation = "landscape";
  settings.imageQuality = Math.min(1, Math.max(0.1, Number(settings.imageQuality) || DEFAULT_SETTINGS.imageQuality));
  return settings;
}
