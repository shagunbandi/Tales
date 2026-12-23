// Autosave storage, backed by IndexedDB.
//
// Two object stores:
//   `appState` — one small record with pages, pool and settings, image ids only.
//   `images`   — one Blob per image id, written when the image first appears.
//                Orphans are swept at load, never during a save: a second tab
//                saving a different album must not delete this one's images.
// So a save after a drag, a colour change or a settings slider writes a few KB and
// touches no image data. In app state an image `src` is a data URL; it is converted
// to a Blob on save and back on load, and nowhere else.

import { migratePage, withPhotoSize } from "./legacyCrop.js";

const DB_NAME = "TalesAppStorage";
const DB_VERSION = 2;
const STATE_STORE = "appState";
const IMAGE_STORE = "images";
const STATE_KEY = "currentState";
const SCHEMA = 2;
const LEGACY_BACKUP_KEY = "tales_settings_backup";

/* ---------------------------------------------------------------- pure logic */

const stripSrc = ({ src: _src, ...image }) => image;

/** The record kept in `appState`: everything except the image bytes. */
export function toRecord({ pages = [], pool = [], settings = null }) {
  return {
    schema: SCHEMA,
    timestamp: Date.now(),
    settings,
    pages: pages.map((page) => ({ ...page, images: (page.images ?? []).map(stripSrc) })),
    pool: pool.map(stripSrc),
  };
}

export const recordImageIds = (record) => [
  ...new Set(
    [...(record.pages ?? []).flatMap((page) => page.images ?? []), ...(record.pool ?? [])].map((image) => image.id),
  ),
];

/**
 * Rebuilds app state from a record plus the image sources found in the `images`
 * store. Images whose blob is gone are dropped, so the album stays consistent.
 * A record from the old single-record format (schema 1) already carries its data
 * URLs inline and is returned as-is; the next save rewrites it in the new format.
 */
export function fromRecord(record, srcById = new Map()) {
  if (!record) return null;
  if (record.schema > SCHEMA) throw new Error("This work was saved by a newer version of Tales");
  if (record.schema !== SCHEMA) {
    return {
      pages: record.pages ?? [],
      pool: record.availableImages ?? record.pool ?? [],
      settings: record.settings ?? null,
    };
  }
  const withSrc = (images) =>
    images.map((image) => ({ ...image, src: srcById.get(image.id) })).filter((image) => image.src);
  return {
    pages: (record.pages ?? []).map((page) => ({ ...page, images: withSrc(page.images ?? []) })),
    pool: withSrc(record.pool ?? []),
    settings: record.settings ?? null,
  };
}

/** Every image the album references, deduplicated: pages first, then the pool. */
export const albumImages = ({ pages = [], pool = [] }) => {
  const byId = new Map([...pages.flatMap((page) => page.images ?? []), ...pool].map((image) => [image.id, image]));
  return [...byId.values()];
};

/** The blobs this save has to write: the ones not already stored. */
export const planImageWrites = (images, storedIds) => images.filter((image) => !storedIds.has(image.id));

export function dataUrlToBlob(dataUrl) {
  const comma = dataUrl?.indexOf?.(",") ?? -1;
  if (comma === -1 || !dataUrl.startsWith("data:")) throw new Error(`not a data URL: ${String(dataUrl).slice(0, 32)}`);
  const header = dataUrl.slice(0, comma);
  const body = dataUrl.slice(comma + 1);
  const type = header.slice("data:".length).split(";")[0];
  if (!header.includes(";base64")) return new Blob([decodeURIComponent(body)], { type });
  const binary = atob(body);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return new Blob([bytes], { type });
}

const blobToDataUrl = (blob) =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });

/* -------------------------------------------------------------- indexeddb io */

const requested = (request) =>
  new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });

// A quota error aborts the transaction after the individual requests succeeded,
// so only `oncomplete` means the data is really on disk.
const committed = (transaction) =>
  new Promise((resolve, reject) => {
    transaction.oncomplete = () => resolve();
    transaction.onabort = transaction.onerror = () =>
      reject(transaction.error ?? new Error("The browser refused to store your work"));
  });

let dbPromise = null;
function forget(db) {
  db?.close();
  dbPromise = null;
  storedIds = null;
}

function openDB() {
  if (!dbPromise) {
    dbPromise = new Promise((resolve, reject) => {
      const open = indexedDB.open(DB_NAME, DB_VERSION);
      open.onupgradeneeded = () => {
        const db = open.result;
        if (!db.objectStoreNames.contains(STATE_STORE)) db.createObjectStore(STATE_STORE);
        if (!db.objectStoreNames.contains(IMAGE_STORE)) db.createObjectStore(IMAGE_STORE);
      };
      open.onsuccess = () => {
        const db = open.result;
        // Another tab upgrading, or the browser closing the connection, must not leave
        // a dead handle cached: drop it so the next call reopens.
        db.onversionchange = () => forget(db);
        db.onclose = () => forget(db);
        resolve(db);
      };
      open.onerror = () => reject(open.error);
      open.onblocked = () => reject(new Error("Another tab is holding the database open"));
    }).catch((error) => {
      dbPromise = null;
      throw error;
    });
  }
  return dbPromise;
}

const store = (db, name, mode = "readonly") => db.transaction(name, mode).objectStore(name);

// Ids of the blobs on disk, as far as this tab knows. Filled at load, added to after
// each successful save. Never used to delete anything (see the header comment).
let storedIds = null;
// Blobs encoded for a save that has not committed yet, so a retry does not re-encode.
const pendingBlobs = new Map();

// Saves and clears run one at a time: two overlapping writes would each decide what to
// store from a stale view of the other.
let queue = Promise.resolve();
function serialize(task) {
  const result = queue.then(task, task);
  queue = result.catch(() => {});
  return result;
}

// IndexedDB is best-effort storage: browsers evict it under pressure, and Safari
// drops it after a week of not visiting. Asking once makes the album durable.
let persistenceAsked = false;
function requestPersistence() {
  if (persistenceAsked) return;
  persistenceAsked = true;
  Promise.resolve(navigator.storage?.persist?.()).catch((error) =>
    console.warn("Persistent storage request failed", error),
  );
}

/* ----------------------------------------------------------------- public api */

export async function loadAppState() {
  dropLegacyBackup();
  const db = await openDB();
  requestPersistence();
  const record = await requested(store(db, STATE_STORE).get(STATE_KEY));
  if (!record) {
    storedIds = new Set();
    return null;
  }
  if (record.schema !== SCHEMA) {
    storedIds = new Set(); // legacy record: its images are inline and get written on the next save
    const state = fromRecord(record);
    // Old autosaves kept each image's frame size but not always its photo size, which crops need.
    state.pages = state.pages.map(migratePage);
    for (const page of state.pages) {
      for (const [i, image] of (page.images ?? []).entries()) page.images[i] = await withPhotoSize(image);
    }
    return state;
  }

  const ids = recordImageIds(record);
  const images = store(db, IMAGE_STORE);
  const blobs = await Promise.all(ids.map((id) => requested(images.get(id))));
  const entries = await Promise.all(blobs.map(async (blob, i) => [ids[i], blob ? await blobToDataUrl(blob) : null]));
  const found = new Map(entries.filter(([, src]) => src));
  storedIds = new Set(found.keys());
  await sweepOrphans(db, found);
  return { ...fromRecord(record, found), missing: ids.length - found.size };
}

// Blobs nothing in the restored album references are dead weight. Doing this at load,
// against the record just read, is what makes a second tab's images safe.
async function sweepOrphans(db, keep) {
  try {
    const transaction = db.transaction(IMAGE_STORE, "readwrite");
    const images = transaction.objectStore(IMAGE_STORE);
    for (const id of await requested(images.getAllKeys())) if (!keep.has(id)) images.delete(id);
    await committed(transaction);
  } catch (error) {
    console.warn("Could not remove unused stored images", error);
  }
}

/** Rejects if the write did not commit (quota, private mode, corrupted db). */
export const saveAppState = (state) => serialize(() => writeAppState(state));

async function writeAppState({ pages, pool, settings }) {
  const db = await openDB();
  if (!storedIds) storedIds = new Set(await requested(store(db, IMAGE_STORE).getAllKeys()));
  const blobs = planImageWrites(albumImages({ pages, pool }), storedIds).map((image) => {
    const blob = pendingBlobs.get(image.id) ?? dataUrlToBlob(image.src);
    pendingBlobs.set(image.id, blob);
    return [image.id, blob];
  });

  const transaction = db.transaction([STATE_STORE, IMAGE_STORE], "readwrite");
  transaction.objectStore(STATE_STORE).put(toRecord({ pages, pool, settings }), STATE_KEY);
  const images = transaction.objectStore(IMAGE_STORE);
  for (const [id, blob] of blobs) images.put(blob, id);

  await committed(transaction);
  for (const [id] of blobs) {
    storedIds?.add(id);
    pendingBlobs.delete(id);
  }
}

/** Best effort: the next autosave writes the now-empty album anyway. */
export const clearAppState = () => serialize(wipeAll);

async function wipeAll() {
  try {
    const db = await openDB();
    const transaction = db.transaction([STATE_STORE, IMAGE_STORE], "readwrite");
    transaction.objectStore(STATE_STORE).delete(STATE_KEY);
    transaction.objectStore(IMAGE_STORE).clear();
    await committed(transaction);
    storedIds = new Set();
    pendingBlobs.clear();
  } catch (error) {
    storedIds = null;
    console.warn("Clearing saved work failed", error);
  }
}

// The settings-only localStorage fallback is gone (it never restored an album);
// remove anything an older version left behind.
function dropLegacyBackup() {
  try {
    localStorage.removeItem(LEGACY_BACKUP_KEY);
  } catch (error) {
    console.warn("Could not remove the old settings backup", error);
  }
}
