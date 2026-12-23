import { DEFAULT_CROP } from "../layout/crop.js";
import {
  BORDER_SIDES,
  createPage,
  maxImagesPerPage,
  normalizeImage,
  normalizePage,
  randomColor,
  uid,
} from "./pageModel.js";

export const initialAlbum = { pages: [], pool: [] };

const byOriginalIndex = (a, b) => a.originalIndex - b.originalIndex;

// Images going back to the pool lose their crop (it was for a specific cell).
const returnToPool = (pool, images) =>
  [...pool, ...images.map((image) => ({ ...image, crop: DEFAULT_CROP }))].sort(byOriginalIndex);

const nextOriginalIndex = (state) =>
  [...state.pool, ...state.pages.flatMap((p) => p.images)].reduce(
    (max, image) => Math.max(max, image.originalIndex + 1),
    0,
  );

const updatePage = (state, pageId, update) => ({
  ...state,
  pages: state.pages.map((page) => (page.id === pageId ? update(page) : page)),
});

const updatePages = (state, update) => ({ ...state, pages: state.pages.map(update) });

const insertAfter = (pages, afterId, page) => {
  if (afterId === "start") return [page, ...pages];
  const index = pages.findIndex((p) => p.id === afterId);
  return index === -1 ? [...pages, page] : [...pages.slice(0, index + 1), page, ...pages.slice(index + 1)];
};

const reducers = {
  hydrate: (_, { pages = [], pool = [] }) => ({ pages: pages.map(normalizePage), pool: pool.map(normalizeImage) }),

  clear: () => initialAlbum,

  appendUploads: (state, { images }) => {
    const next = nextOriginalIndex(state);
    const added = images.map((image, i) => normalizeImage({ ...image, originalIndex: next + i }));
    return { ...state, pool: [...state.pool, ...added] };
  },

  // Adds another project's pages and pool with fresh ids so nothing collides.
  merge: (state, { pages = [], pool = [] }) => {
    const offset = nextOriginalIndex(state);
    const remap = (image) => ({
      ...normalizeImage(image),
      id: uid("img"),
      originalIndex: (image.originalIndex ?? 0) + offset,
    });
    return {
      pages: [
        ...state.pages,
        ...pages.map((page) => ({ ...normalizePage(page), id: uid("page"), images: page.images.map(remap) })),
      ],
      pool: [...state.pool, ...pool.map(remap)].sort(byOriginalIndex),
    };
  },

  // Distributes the pool evenly over new pages, up to settings.maxNumberOfPages in total.
  autoArrange: (state, { settings }) => {
    const pageSlots = (settings.maxNumberOfPages || 1) - state.pages.length;
    const max = maxImagesPerPage(settings);
    const pool = [...state.pool];
    const created = [];
    for (let left = Math.min(pageSlots, pool.length); left > 0 && pool.length; left--) {
      created.push({ ...createPage(), images: pool.splice(0, Math.min(max, Math.ceil(pool.length / left))) });
    }
    return created.length ? { pages: [...state.pages, ...created], pool } : state;
  },

  // Undo for removeFromPool: keeps the image's id and its place in the upload order.
  restoreToPool: (state, { image }) => ({ ...state, pool: returnToPool(state.pool, [image]) }),

  removeFromPool: (state, { imageId }) => ({ ...state, pool: state.pool.filter((image) => image.id !== imageId) }),

  addPage: (state, { afterId }) => ({
    ...state,
    pages: insertAfter(state.pages, afterId ?? state.pages.at(-1)?.id, createPage()),
  }),

  removePage: (state, { pageId }) => {
    const page = state.pages.find((p) => p.id === pageId);
    if (!page) return state;
    return { pages: state.pages.filter((p) => p.id !== pageId), pool: returnToPool(state.pool, page.images) };
  },

  addImagesToPage: (state, { pageId, imageIds }) => {
    const byId = new Map(state.pool.map((image) => [image.id, image]));
    const moving = [...new Set(imageIds)].map((id) => byId.get(id)).filter(Boolean);
    if (!moving.length) return state;
    const ids = new Set(moving.map((image) => image.id));
    return {
      pool: state.pool.filter((image) => !ids.has(image.id)),
      pages: state.pages.map((page) => (page.id === pageId ? { ...page, images: [...page.images, ...moving] } : page)),
    };
  },

  returnImage: (state, { pageId, index }) => {
    const page = state.pages.find((p) => p.id === pageId);
    const image = page?.images[index];
    if (!image) return state;
    return {
      pool: returnToPool(state.pool, [image]),
      pages: state.pages.map((p) => (p === page ? { ...p, images: p.images.filter((_, i) => i !== index) } : p)),
    };
  },

  returnAllImages: (state, { pageId }) => {
    const page = state.pages.find((p) => p.id === pageId);
    if (!page?.images.length) return state;
    return {
      pool: returnToPool(state.pool, page.images),
      pages: state.pages.map((p) => (p === page ? { ...p, images: [] } : p)),
    };
  },

  moveImageToPage: (state, { fromId, index, toId }) => {
    const image = state.pages.find((p) => p.id === fromId)?.images[index];
    if (!image || !state.pages.some((p) => p.id === toId)) return state;
    return updatePages(state, (page) => {
      if (page.id === fromId) return { ...page, images: page.images.filter((_, i) => i !== index) };
      if (page.id === toId) return { ...page, images: [...page.images, { ...image, crop: DEFAULT_CROP }] };
      return page;
    });
  },

  swapImages: (state, { pageId, a, b }) =>
    updatePage(state, pageId, (page) => {
      if (!page.images[a] || !page.images[b]) return page;
      const images = [...page.images];
      [images[a], images[b]] = [images[b], images[a]];
      return { ...page, images };
    }),

  shufflePage: (state, { pageId }) =>
    updatePage(state, pageId, (page) => {
      const images = [...page.images];
      for (let i = images.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [images[i], images[j]] = [images[j], images[i]];
      }
      return { ...page, images };
    }),

  setLayout: (state, { pageId, layoutId }) => updatePage(state, pageId, (page) => ({ ...page, layoutId })),

  setCrop: (state, { pageId, index, crop }) =>
    updatePage(state, pageId, (page) => ({
      ...page,
      images: page.images.map((image, i) => (i === index ? { ...image, crop } : image)),
    })),

  setColor: (state, { pageId, color }) =>
    updatePage(state, pageId, (page) => ({ ...page, color: color ?? randomColor() })),

  setAllColors: (state, { color }) => updatePages(state, (page) => ({ ...page, color })),

  // patch: any of enablePageBorder / enable{Top,Right,Bottom,Left}PageBorder
  setBorders: (state, { pageId, patch }) => updatePage(state, pageId, (page) => ({ ...page, ...patch })),

  // fits: { [pageId]: { layoutId, order } }, order listing current image positions in their new sequence.
  fitLayouts: (state, { fits }) =>
    updatePages(state, (page) => {
      const fit = fits[page.id];
      // The page may have changed while its photos were being measured.
      if (!fit || fit.order.length !== page.images.length) return page;
      return { ...page, layoutId: fit.layoutId, images: fit.order.map((i) => page.images[i]) };
    }),

  setAllBorders: (state, { patch }) => updatePages(state, (page) => ({ ...page, ...patch })),

  // Spine = inner edge of each page in a spread: right edge of odd pages, left edge of even pages.
  setSpineBorders: (state, { enabled }) =>
    updatePages(state, (page, i) => ({
      ...page,
      [i % 2 === 0 ? "enableRightPageBorder" : "enableLeftPageBorder"]: enabled,
    })),
};

export const allSidesPatch = (enabled) =>
  Object.fromEntries(BORDER_SIDES.map((side) => [`enable${side}PageBorder`, enabled]));

export function albumReducer(state, action) {
  const reduce = reducers[action.type];
  if (!reduce) throw new Error(`Unknown album action: ${action.type}`);
  return reduce(state, action);
}
