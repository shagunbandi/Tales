import { useRef, useState } from "react";
import { DndContext, DragOverlay, PointerSensor, useSensor, useSensors } from "@dnd-kit/core";
import { Toaster } from "react-hot-toast";
import { DarkThemeToggle } from "flowbite-react";
import { DEFAULT_SETTINGS } from "./constants";
import { useAlbum } from "./state/useAlbum.js";
import { useAlbumIO } from "./state/useAlbumIO.js";
import { usePersistence } from "./state/usePersistence.js";
import DesignTab from "./components/DesignTab";
import AppHeader from "./components/AppHeader";
import LoadingOverlay from "./components/LoadingOverlay";

const TOAST_OPTIONS = {
  duration: 4000,
  style: {
    background: "#363636",
    color: "#fff",
    padding: "12px",
    borderRadius: "8px",
    fontSize: "14px",
    maxWidth: "350px",
  },
  success: { style: { background: "#22c55e", color: "#fff" }, iconTheme: { primary: "#fff", secondary: "#22c55e" } },
  error: { style: { background: "#ef4444", color: "#fff" }, iconTheme: { primary: "#fff", secondary: "#ef4444" } },
};

function App() {
  const [settings, setSettings] = useState(DEFAULT_SETTINGS);
  const album = useAlbum(settings);
  const io = useAlbumIO(album, settings, setSettings);
  const isRestoring = usePersistence({ ...album, settings }, { hydrate: album.actions.hydrate, setSettings });
  const fileInputRef = useRef(null);
  const [dragging, setDragging] = useState(null);
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 8 } }));

  const dragIds = (drag) => drag.getDragIds?.(drag.image) ?? [drag.image.id];

  const handleDragStart = ({ active }) => {
    const drag = active.data.current;
    if (drag?.sourceId === "available-images") setDragging({ image: drag.image, count: dragIds(drag).length });
  };

  const handleDragEnd = ({ active, over }) => {
    setDragging(null);
    const drag = active.data.current;
    if (drag?.sourceId !== "available-images" || over?.data.current?.type !== "page") return;
    album.actions.addImagesToPage(over.id, dragIds(drag));
  };

  const openFilePicker = () => {
    fileInputRef.current.value = "";
    fileInputRef.current.click();
  };

  return (
    <div className="relative mx-auto min-h-screen max-w-4xl bg-white dark:bg-gray-900" data-testid="app-root">
      <input
        ref={fileInputRef}
        type="file"
        multiple
        accept="image/*"
        onChange={(e) => e.target.files.length && io.addFiles(Array.from(e.target.files))}
        className="hidden"
        data-testid="global-file-input"
      />
      <div className="absolute top-4 right-4 z-50">
        <DarkThemeToggle />
      </div>
      <AppHeader />

      <DndContext
        sensors={sensors}
        onDragStart={handleDragStart}
        onDragEnd={handleDragEnd}
        onDragCancel={() => setDragging(null)}
      >
        <div data-testid="design-tab">
          <DesignTab
            album={album}
            io={io}
            settings={settings}
            onSettingsChange={setSettings}
            onAddMoreImages={openFilePicker}
          />
        </div>

        {/* Rendered outside the sidebar so the scroll container can't clip the dragged thumbnail. */}
        <DragOverlay dropAnimation={null}>
          {dragging && (
            <div
              className="relative h-24 w-24 overflow-hidden rounded-lg shadow-2xl ring-2 ring-blue-400"
              data-testid="drag-overlay"
            >
              <img src={dragging.image.src} alt="" className="h-full w-full object-cover" />
              {dragging.count > 1 && (
                <span className="absolute top-1 left-1 flex h-6 w-6 items-center justify-center rounded-full bg-blue-500 text-xs font-semibold text-white">
                  {dragging.count}
                </span>
              )}
            </div>
          )}
        </DragOverlay>
      </DndContext>

      <Toaster position="bottom-right" toastOptions={TOAST_OPTIONS} />
      {isRestoring && <LoadingOverlay message="Restoring your work..." />}
    </div>
  );
}

export default App;
