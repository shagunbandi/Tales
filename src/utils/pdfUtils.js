import jsPDF from "jspdf";
import { getPageSizeMm } from "../layout/pageSize.js";
import { getImageRects } from "../layout/geometry.js";
import { getCropSourceRect } from "../layout/crop.js";
import { decodeImage, drawToDataUrl, fitWithin, mmToPx } from "./imageUtils.js";

// Crops one image to its cell at print resolution (never upscales). Same crop math as the preview.
// One decode and one JPEG encode per image: settings.imageQuality is applied here and nowhere else.
async function renderCell(image, rect, pageColor, quality) {
  const img = await decodeImage(image.src);
  const source = getCropSourceRect(img.naturalWidth, img.naturalHeight, rect.width, rect.height, image.crop);
  const size = fitWithin(source.width, source.height, mmToPx(rect.width), mmToPx(rect.height));
  // JPEG has no alpha, so paint the page colour under transparent pixels, as the preview does.
  return drawToDataUrl(img, source, size, { type: "image/jpeg", quality, background: pageColor });
}

// Pages are laid out as spreads: two pages side by side per PDF sheet.
export async function generatePDF(pages, settings, onProgress, albumName) {
  if (pages.length === 0) throw new Error("No pages to generate PDF from");

  const { width, height } = getPageSizeMm(settings);
  const quality = Math.min(1, Math.max(0.1, Number(settings?.imageQuality) || 0.92));
  const pdf = new jsPDF({ orientation: "landscape", unit: "mm", format: [width * 2, height], compress: true });
  const total = pages.reduce((sum, page) => sum + page.images.length, 0) || 1;
  const failed = [];
  let done = 0;

  for (const [index, page] of pages.entries()) {
    if (index > 0 && index % 2 === 0) pdf.addPage();
    const offsetX = index % 2 === 0 ? 0 : width;

    const pageColor = page.color?.color ?? "#FFFFFF";
    pdf.setFillColor(pageColor);
    pdf.rect(offsetX, 0, width, height, "F");

    const rects = getImageRects(page, settings);
    for (const [i, rect] of rects.entries()) {
      const image = page.images[i];
      onProgress?.({ current: done, total, message: `Page ${index + 1}: image ${i + 1} of ${rects.length}` });
      try {
        const data = await renderCell(image, rect, pageColor, quality);
        pdf.addImage(data, "JPEG", offsetX + rect.x, rect.y, rect.width, rect.height);
      } catch {
        failed.push(image.name || `page ${index + 1} image ${i + 1}`);
      }
      done++;
    }
  }

  onProgress?.({ current: total, total, message: "Saving PDF..." });
  const date = new Date().toISOString().slice(0, 10);
  const base = albumName ? albumName.replace(/[^a-z0-9]/gi, "_").slice(0, 64) : "images";
  pdf.save(`${base}-${date}.pdf`);
  // The PDF is saved either way: losing one image is no reason to throw away the whole album.
  return failed;
}
