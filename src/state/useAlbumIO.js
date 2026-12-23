import { useState } from "react";
import toast from "react-hot-toast";
import { processFiles, decodeImage } from "../utils/imageUtils.js";
import { generatePDF } from "../utils/pdfUtils.js";
import { fitPage } from "../layout/fit.js";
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

    // Picks each page's layout and photo order to suit the current page shape.
    fitLayouts: () =>
      run("fit", async (report) => {
        const total = pages.reduce((sum, page) => sum + page.images.length, 0);
        const fits = {};
        let current = 0;
        // One decode at a time: each holds a full-size bitmap.
        for (const page of pages) {
          if (!page.images.length) continue;
          const aspects = [];
          for (const image of page.images) {
            report({ current: current++, total, message: "Measuring photos..." });
            const { naturalWidth, naturalHeight } = await decodeImage(image.src);
            aspects.push(naturalWidth / naturalHeight);
          }
          fits[page.id] = fitPage(page, aspects, settings);
        }
        actions.fitLayouts(fits);
        return `Fitted ${plural(Object.keys(fits).length, "page")}`;
      }),

    clearAll: async () => {
      actions.clear();
      await clearAppState();
      toast.success("Work area cleared");
    },
  };
}
