# Tales

Your story told in pictures. A frontend-only photo album builder: upload images,
arrange them across pages with full-cover layouts, and export a print-ready PDF.
Everything runs in the browser — no backend, no uploads.

## Features

- Upload images, drag them between pages and the image pool
- Full-cover layout templates per page (1–16 images, a generated grid beyond that)
- A4, A3, Letter or Legal, portrait or landscape
- Per-side page borders and per-page background colour
- Per-image crop that survives page-size and layout changes
- Album preview and PDF export via jsPDF
- Autosave to the browser, plus project export/import as a `.zip`

## Getting started

```bash
npm install
npm run dev     # http://localhost:5173
```

## Scripts

| Command              | Does                            |
| -------------------- | ------------------------------- |
| `npm run dev`        | Vite dev server                 |
| `npm run build`      | Production build into `dist/`   |
| `npm run preview`    | Serve the production build      |
| `npm test`           | Unit tests (Vitest, single run) |
| `npm run test:watch` | Unit tests in watch mode        |
| `npm run lint`       | ESLint over `.js`/`.jsx`        |
| `npm run format`     | Prettier                        |

`just` recipes wrap the same commands plus the Docker workflow (`just dev`,
`just test`, `just prod-up`). Requires Node 22+.

## How it works

Positions are derived, never stored. A page holds only intent — image order,
`layoutId`, border flags and colour — and each image keeps a resolution-independent
crop. `getImageRects(page, settings)` in `src/layout/geometry.js` turns that into
rectangles in millimetres, and both the on-screen preview and the PDF render from
it, so they cannot disagree.

```
src/layout/           page sizes, templates, geometry, crop maths
src/state/            album reducer, settings, persistence, project IO
src/components/       DesignTab and the page/preview components
src/utils/            image loading, PDF generation, project zip
```

## Deployment

`docker compose up -d` builds the app and serves `dist/` with nginx
(see `Dockerfile`, `nginx.conf`, `docker-compose.yml`).

## License

MIT — see [LICENSE](LICENSE).
