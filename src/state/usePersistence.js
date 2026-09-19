import { useEffect, useRef, useState } from "react";
import toast from "react-hot-toast";
import { loadAppState, saveAppState } from "../utils/storageUtils.js";
import { normalizeSettings } from "./settings.js";

const SAVE_DELAY = 1000;

// Restores saved work once, then autosaves. Autosave stays off if restoring failed,
// so a bad read never overwrites the stored album with an empty one.
export function usePersistence({ pages, pool, settings }, { hydrate, setSettings }) {
  const [status, setStatus] = useState("loading");
  const pendingSave = useRef(null);
  const warned = useRef(false);
  const restored = useRef(false);

  useEffect(() => {
    if (restored.current) return; // StrictMode runs effects twice; one restore is enough
    restored.current = true;
    loadAppState()
      .then((stored) => {
        if (stored?.settings) setSettings(normalizeSettings(stored.settings));
        if (stored) hydrate({ pages: stored.pages, pool: stored.pool });
        if (stored?.missing) toast.error(`${stored.missing} image(s) could not be restored and were removed.`);
        setStatus("ready");
      })
      .catch((error) => {
        console.warn("Restoring saved work failed", error);
        toast.error("Couldn't restore your saved work. Autosave is paused so it isn't overwritten.");
        setStatus("failed");
      });
  }, [hydrate, setSettings]);

  useEffect(() => {
    if (status !== "ready") return;
    pendingSave.current = () => {
      pendingSave.current = null;
      saveAppState({ pages, pool, settings })
        .then(() => {
          warned.current = false;
        })
        .catch((error) => {
          console.warn("Autosave failed", error);
          if (warned.current) return; // one toast per run of failures, not one per keystroke
          warned.current = true;
          const full = error?.name === "QuotaExceededError";
          toast.error(
            full
              ? "Couldn't save your work — storage is full. Export your project to keep a copy."
              : "Couldn't save your work. Export your project to keep a copy.",
            { duration: 8000 },
          );
        });
    };
    const timer = setTimeout(() => pendingSave.current?.(), SAVE_DELAY);
    return () => clearTimeout(timer);
  }, [status, pages, pool, settings]);

  // Without this, an edit made less than a second before a reload or tab close is lost.
  useEffect(() => {
    const flush = () => pendingSave.current?.();
    const flushIfHidden = () => document.visibilityState === "hidden" && flush();
    window.addEventListener("pagehide", flush);
    document.addEventListener("visibilitychange", flushIfHidden);
    return () => {
      window.removeEventListener("pagehide", flush);
      document.removeEventListener("visibilitychange", flushIfHidden);
    };
  }, []);

  return status === "loading";
}
