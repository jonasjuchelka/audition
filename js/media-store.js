// Keeps the latest screen recording (a video Blob) in this browser's IndexedDB, so the report can play it after a reload.
const DB = "audition-media", STORE = "files", KEY = "recording";
let memory = null;

function open() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}
async function run(mode, fn) {
  const db = await open();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, mode);
    const req = fn(tx.objectStore(STORE));
    tx.oncomplete = () => { db.close(); resolve(req?.result); };
    tx.onerror = () => { db.close(); reject(tx.error); };
  });
}

export async function saveRecording(blob) {
  memory = blob;
  try { await run("readwrite", s => s.put(blob, KEY)); return true; } catch { return false; }
}
export async function loadRecording() {
  try { return (await run("readonly", s => s.get(KEY))) || memory; } catch { return memory; }
}
export async function clearRecording() {
  memory = null;
  try { await run("readwrite", s => s.delete(KEY)); } catch { /* ignore */ }
}
