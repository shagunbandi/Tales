import { getPageSizeMm } from "../../layout/pageSize.js";
import { getImageRects } from "../../layout/geometry.js";
import { cropStyle } from "../../layout/crop.js";

const pct = (value, total) => `${(value / total) * 100}%`;

// Renders a page exactly as it prints: page colour, then each image in its layout cell.
// Scales to its container width. `renderOverlay(index, rect)` adds per-image controls.
function PageCanvas({ page, settings, ref, className = "", style, renderOverlay, children }) {
  const size = getPageSizeMm(settings);
  const rects = getImageRects(page, settings);

  return (
    <div
      ref={ref}
      className={`relative w-full overflow-hidden ${className}`}
      style={{ aspectRatio: `${size.width} / ${size.height}`, backgroundColor: page.color?.color, ...style }}
    >
      {rects.map((rect, index) => {
        const image = page.images[index];
        return (
          <div
            key={image.id ?? index}
            className="group absolute overflow-hidden"
            style={{
              left: pct(rect.x, size.width),
              top: pct(rect.y, size.height),
              width: pct(rect.width, size.width),
              height: pct(rect.height, size.height),
            }}
          >
            <img
              src={image.src}
              alt={image.name || `Image ${index + 1}`}
              className="pointer-events-none select-none"
              style={cropStyle(image.crop)}
              draggable={false}
            />
            {renderOverlay?.(index, rect)}
          </div>
        );
      })}
      {children}
    </div>
  );
}

export default PageCanvas;
