import { useEffect, useMemo, useReducer, useRef } from "react";
import toast from "react-hot-toast";
import { albumReducer, allSidesPatch, initialAlbum } from "./albumReducer.js";
import { maxImagesPerPage } from "./pageModel.js";

// Album state (pages + image pool) with stable action creators.
export function useAlbum(settings) {
  const [album, dispatch] = useReducer(albumReducer, initialAlbum);
  const latest = useRef({ album, settings });
  useEffect(() => {
    latest.current = { album, settings };
  });

  const actions = useMemo(() => {
    const act = (type) => (payload) => dispatch({ type, ...payload });
    const hasRoom = (pageId, adding) => {
      const { album, settings } = latest.current;
      const page = album.pages.find((p) => p.id === pageId);
      if (!page) return false; // the page was deleted mid-drag: drop it quietly
      const max = maxImagesPerPage(settings);
      if (page.images.length + adding <= max) return true;
      toast.error(`A page holds at most ${max} images. Remove some or add a new page.`);
      return false;
    };

    return {
      hydrate: act("hydrate"),
      merge: act("merge"),
      clear: act("clear"),
      appendUploads: (images) => dispatch({ type: "appendUploads", images }),
      removeFromPool: (imageId) => dispatch({ type: "removeFromPool", imageId }),
      restoreToPool: (image) => dispatch({ type: "restoreToPool", image }),
      addPage: (afterId) => dispatch({ type: "addPage", afterId }),
      removePage: (pageId) => dispatch({ type: "removePage", pageId }),
      addImagesToPage: (pageId, imageIds) => {
        const pool = new Set(latest.current.album.pool.map((image) => image.id));
        const adding = new Set(imageIds.filter((id) => pool.has(id)));
        if (adding.size && hasRoom(pageId, adding.size))
          dispatch({ type: "addImagesToPage", pageId, imageIds: [...adding] });
      },
      returnImage: (pageId, index) => dispatch({ type: "returnImage", pageId, index }),
      returnAllImages: (pageId) => dispatch({ type: "returnAllImages", pageId }),
      moveImageToPage: (fromId, index, toId) => {
        if (hasRoom(toId, 1)) dispatch({ type: "moveImageToPage", fromId, index, toId });
      },
      swapImages: (pageId, a, b) => dispatch({ type: "swapImages", pageId, a, b }),
      shufflePage: (pageId) => dispatch({ type: "shufflePage", pageId }),
      setLayout: (pageId, layoutId) => dispatch({ type: "setLayout", pageId, layoutId }),
      setCrop: (pageId, index, crop) => dispatch({ type: "setCrop", pageId, index, crop }),
      setColor: (pageId, color) => dispatch({ type: "setColor", pageId, color }),
      setAllColors: (color) => dispatch({ type: "setAllColors", color }),
      toggleBorder: (pageId, key) => {
        const page = latest.current.album.pages.find((p) => p.id === pageId);
        if (page) dispatch({ type: "setBorders", pageId, patch: { [key]: !page[key] } });
      },
      setAllPictureBorders: (enabled) => dispatch({ type: "setAllBorders", patch: { enablePageBorder: enabled } }),
      setAllPageBorders: (enabled) => dispatch({ type: "setAllBorders", patch: allSidesPatch(enabled) }),
      setSpineBorders: (enabled) => dispatch({ type: "setSpineBorders", enabled }),
      fitLayouts: (fits) => dispatch({ type: "fitLayouts", fits }),
      autoArrange: () => dispatch({ type: "autoArrange", settings: latest.current.settings }),
    };
  }, []);

  return { ...album, actions };
}
