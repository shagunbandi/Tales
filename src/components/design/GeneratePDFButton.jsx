import { useState } from "react";
import { Button, Spinner, TextInput } from "flowbite-react";
import { HiEye } from "react-icons/hi";
import AlbumViewModal from "../modals/AlbumViewModal.jsx";

const GeneratePDFButton = ({ onGeneratePDF, pages, isProcessing, settings }) => {
  const [albumName, setAlbumName] = useState("");
  const [isAlbumViewOpen, setIsAlbumViewOpen] = useState(false);

  const hasPages = pages.length > 0 && pages.some((p) => p.images.length > 0);

  return (
    <>
      <div className="min-w-0">
        <div className="border-t border-gray-200 pt-6 dark:border-gray-700">
          <div className="flex flex-col justify-center gap-3 sm:flex-row">
            <TextInput
              id="album-name"
              aria-label="Album name, used for the PDF file name"
              value={albumName}
              onChange={(event) => setAlbumName(event.target.value)}
              placeholder="Album name (optional)"
              disabled={isProcessing}
              className="w-full sm:w-64"
              data-testid="album-name-input"
            />

            <Button
              size="lg"
              color="gray"
              onClick={() => setIsAlbumViewOpen(true)}
              disabled={isProcessing || !hasPages}
              className="w-full sm:w-auto"
              data-testid="view-album-button"
            >
              <HiEye className="mr-2 h-5 w-5" />
              View Album
            </Button>

            <Button
              size="lg"
              color="blue"
              onClick={() => onGeneratePDF(albumName.trim())}
              disabled={!hasPages || isProcessing}
              className="w-full sm:w-auto"
              data-testid="generate-pdf-button"
            >
              {isProcessing ? (
                <>
                  <Spinner size="sm" className="mr-2" />
                  Generating PDF...
                </>
              ) : (
                "Generate PDF"
              )}
            </Button>
          </div>
        </div>
      </div>

      <AlbumViewModal
        isOpen={isAlbumViewOpen}
        onClose={() => setIsAlbumViewOpen(false)}
        pages={pages}
        settings={settings}
      />
    </>
  );
};

export default GeneratePDFButton;
