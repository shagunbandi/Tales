// Paper sizes in mm, landscape.
export const PAGE_SIZES = {
  a4: { name: "A4", width: 297, height: 210 },
  a3: { name: "A3", width: 420, height: 297 },
  letter: { name: "Letter", width: 279.4, height: 215.9 },
  legal: { name: "Legal", width: 355.6, height: 215.9 },
  // Photo book page. Set to portrait it is 9 wide by 12 tall, so a two-page sheet is 18 × 12 in.
  "12x9": { name: "12 × 9 in", width: 304.8, height: 228.6 },
};

export const isPortrait = (settings) => settings?.orientation === "portrait";

// Single-page size in mm for the selected paper and orientation.
export function getPageSizeMm(settings) {
  const { width, height } = PAGE_SIZES[settings?.pageSize] ?? PAGE_SIZES.a4;
  return isPortrait(settings) ? { width: height, height: width } : { width, height };
}
