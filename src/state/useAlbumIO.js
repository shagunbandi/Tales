import { useState } from "react";
import toast from "react-hot-toast";
import { processFiles } from "../utils/imageUtils.js";
import { generatePDF } from "../utils/pdfUtils.js";
import { exportProject, loadProject } from "../utils/projectUtils.js";
import { clearAppState } from "../utils/storageUtils.js";
import { withProgressToast } from "../utils/progressToast.js";
import { normalizeSettings } from "./settings.js";

const plural = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`;

// Long-running album operations: uploads, PDF, project files. One at a time.
export function useAlbumIO({ pages, pool, actions }, settings, setSettings) {
  const [isProcessing, setIsProcessing] = useState(false);

  const run = async (id, task) => {
    if (isProcessing) return;
    setIsProcessing(true);
    try {
      const message = await withProgressToast(id, task);
      if (message) toast.success(message);
    } catch (error) {
      toast.error(error.message);
    } finally {
      setIsProcessing(false);
    }
  };

  return {
    isProcessing,

    addFiles: (files) =>
      run("upload", async (report) => {
        const { images, problems } = await processFiles(files, report);
        actions.appendUploads(images);
        problems.forEach((problem) => toast.error(problem));
        return `Added ${plural(images.length, "image")}`;
      }),

    generatePDF: (albumName) =>
      run("pdf", async (report) => {
        const failed = await generatePDF(pages, settings, report, albumName);
        if (failed.length) toast.error(`Couldn't render ${failed.length} image(s): ${failed.join(", ")}`);
        return "PDF generated";
      }),

    exportProject: () =>
      run("export", async (report) => {
        await exportProject(pages, pool, settings, report);
        return "Project exported";
      }),

    loadProject: (file, { merge = false } = {}) =>
      run("load", async (report) => {
        const project = await loadProject(file, report);
        if (merge) {
          actions.merge(project);
          return `Merged ${plural(project.pages.length, "page")}`;
        }
        actions.hydrate(project);
        if (project.settings) setSettings(normalizeSettings(project.settings));
        return "Project loaded";
      }),

    clearAll: async () => {
      actions.clear();
      await clearAppState();
      toast.success("Work area cleared");
    },
  };
}
