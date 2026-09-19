import { useRef, useState } from "react";
import { Button } from "flowbite-react";
import { HiCog, HiDownload, HiTrash, HiUpload } from "react-icons/hi";
import ConfirmModal from "../common/ConfirmModal.jsx";
import SettingsModal from "./SettingsModal.jsx";

const summary = (pages, pool) =>
  [pages && `${pages} page${pages === 1 ? "" : "s"}`, pool && `${pool} available image${pool === 1 ? "" : "s"}`]
    .filter(Boolean)
    .join(" and ");

// Settings, project files and "start fresh". Both actions that throw away the
// current album (load and start fresh) go through the same confirmation.
export default function ProjectActions({ pages, pool, io, settings, onSettingsChange }) {
  const [showSettings, setShowSettings] = useState(false);
  const [confirm, setConfirm] = useState(null); // "load" | "clear"
  const loadInput = useRef(null);
  const mergeInput = useRef(null);
  const { isProcessing } = io;

  const hasWork = pages.length > 0 || pool.length > 0;

  const pick = (ref) => {
    ref.current.value = "";
    ref.current.click();
  };

  const loadProject = () => (hasWork ? setConfirm("load") : pick(loadInput));

  const onConfirm = async () => {
    const kind = confirm;
    setConfirm(null);
    if (kind === "load") pick(loadInput);
    else await io.clearAll();
  };

  return (
    <div className="space-y-3 pb-4">
      <input
        ref={loadInput}
        type="file"
        accept=".zip"
        className="hidden"
        data-testid="load-project-input"
        onChange={(e) => e.target.files[0] && io.loadProject(e.target.files[0])}
      />
      <input
        ref={mergeInput}
        type="file"
        accept=".zip"
        className="hidden"
        data-testid="merge-project-input"
        onChange={(e) => e.target.files[0] && io.loadProject(e.target.files[0], { merge: true })}
      />

      <Button
        onClick={() => setShowSettings(true)}
        size="sm"
        color="gray"
        className="w-full"
        data-testid="settings-button"
      >
        <HiCog className="mr-2 h-4 w-4" />
        Settings
      </Button>

      <div className="grid grid-cols-2 gap-2">
        <Button onClick={loadProject} size="sm" color="blue" disabled={isProcessing} data-testid="load-project-button">
          <HiUpload className="mr-1.5 h-3.5 w-3.5" />
          Load Project
        </Button>
        <Button
          onClick={() => pick(mergeInput)}
          size="sm"
          color="purple"
          disabled={isProcessing}
          data-testid="merge-project-button"
        >
          <HiUpload className="mr-1.5 h-3.5 w-3.5" />
          Merge Project
        </Button>
        <Button
          onClick={io.exportProject}
          size="sm"
          color="green"
          disabled={isProcessing || !hasWork}
          data-testid="export-project-button"
        >
          <HiDownload className="mr-1.5 h-3.5 w-3.5" />
          Export Project
        </Button>
        <Button
          onClick={() => setConfirm("clear")}
          size="sm"
          color="red"
          disabled={isProcessing || !hasWork}
          data-testid="start-fresh-button"
        >
          <HiTrash className="mr-1.5 h-3.5 w-3.5" />
          Start Fresh
        </Button>
      </div>

      <SettingsModal
        show={showSettings}
        onClose={() => setShowSettings(false)}
        settings={settings}
        onSettingsChange={onSettingsChange}
      />

      <ConfirmModal
        show={confirm !== null}
        title={confirm === "load" ? "Load a project?" : "Start fresh?"}
        confirmLabel={confirm === "load" ? "Discard and load" : "Yes, start fresh"}
        onCancel={() => setConfirm(null)}
        onConfirm={onConfirm}
        testId="clear-confirm-modal"
        body={
          <>
            <p>
              {confirm === "load"
                ? "Loading a project replaces everything in the work area. This cannot be undone."
                : "This removes all pages and imported media. This action cannot be undone."}
            </p>
            {hasWork && (
              <div className="rounded-lg bg-yellow-50 p-3 dark:bg-yellow-900/20">
                <p className="text-sm text-yellow-800 dark:text-yellow-200">
                  <strong>Warning:</strong> you currently have {summary(pages.length, pool.length)}.
                </p>
              </div>
            )}
          </>
        }
      />
    </div>
  );
}
