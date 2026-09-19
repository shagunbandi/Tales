# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

This is a React-based image-to-PDF generator called "Tales" that allows users to upload multiple images and arrange them into PDFs with customizable layouts and background colors. The app is frontend-only with no backend dependencies.

## Development Commands

```bash
# Start development server
npm run dev

# Build for production
npm run build

# Lint code
npm run lint

# Format code with prettier
npm run format

# Check formatting
npm run format:check

# Preview production build
npm run preview

# Unit tests (Vitest, single run)
npm test

# Unit tests in watch mode
npm run test:watch
```

`just` recipes wrap the same commands plus the Docker workflow.

## Key Architecture

Positions are **derived, never stored**. A page holds `images` (order), `layoutId`, border flags and `color`; each image holds a resolution-independent `crop` ({ zoom, x, y }).

- `src/layout/`: pure geometry. `pageSize.js` (mm sizes), `templates.js` (layouts by image count, validated by tests), `layouts.js` (orientation + fallback grid), `geometry.js` (`getImageRects` → mm rects, the single source of truth), `crop.js` (CSS crop + matching source rect for the PDF)
- `src/state/`: `albumReducer.js` (pure, tested), `useAlbum.js` (stable actions), `useAlbumIO.js` (uploads, PDF, project files), `usePersistence.js` (IndexedDB restore/autosave)
- `src/components/page/PageCanvas.jsx`: renders a page for the preview, layout picker and album view; the PDF (`src/utils/pdfUtils.js`) uses the same rects
- Audit of known issues: `docs/audit/README.md`

## Technical Stack

- **React 19** with Vite build system
- **Tailwind CSS 4** for styling
- **Flowbite React** for UI components
- **jsPDF** for PDF generation
- **@dnd-kit/core** for drag and drop functionality
- **jszip** + **file-saver** for project export/import
- **Vitest** for unit tests, **ESLint** (flat config) over `.js`/`.jsx`

## Development Notes

- Node 22+ (`engines`); the Docker image builds on Node 24
- Plain JavaScript/JSX — there is no TypeScript setup and no `tsc` in the build
- ESLint cannot detect a named import that the module does not export; `vite build` warns about it, so run a build before trusting a refactor
- Dark mode support via Flowbite React
- All image processing happens client-side in browser memory
- Layout geometry is in mm; the preview renders it as CSS percentages and the PDF uses it directly
