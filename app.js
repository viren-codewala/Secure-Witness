const DB_NAME = "securewitness-db";
const STORE = "evidence";
const $ = (id) => document.getElementById(id);

function openDB() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => request.result.createObjectStore(STORE, { keyPath: "id" });
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}
async function dbAction(mode, action) {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, mode);
    const store = tx.objectStore(STORE);
    const req = action(store);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
    tx.oncomplete = () => db.close();
    tx.onerror = () => reject(tx.error);
  });
}
const getAll = () => dbAction("readonly", s => s.getAll());
const put = item => dbAction("readwrite", s => s.put(item));
const remove = id => dbAction("readwrite", s => s.delete(id));

async function sha256(blob) {
  const bytes = await blob.arrayBuffer();
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return [...new Uint8Array(digest)].map(b => b.toString(16).padStart(2, "0")).join("");
}
function safeDate(value) { return new Date(value).toLocaleString(); }
function escapeHTML(value) {
  return String(value).replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
}
function formatBytes(n) {
  if (n < 1024) return `${n} B`;
  if (n < 1048576) return `${(n/1024).toFixed(1)} KB`;
  return `${(n/1048576).toFixed(2)} MB`;
}
async function render() {
  const items = await getAll();
  $("recordCount").textContent = items.length;
  const host = $("records");
  if (!items.length) { host.innerHTML = '<p class="empty">No evidence has been added yet.</p>'; return; }
  host.innerHTML = "";
  items.sort((a,b) => b.savedAt - a.savedAt).forEach(item => {
    const el = document.createElement("article");
    el.className = "record";
    el.innerHTML = `<div class="record-title">${escapeHTML(item.name)}</div>
      <div class="meta">${escapeHTML(item.type || "Unknown type")} · ${formatBytes(item.size)} · Saved ${safeDate(item.savedAt)}</div>
      <div class="meta">SHA-256 fingerprint</div><div class="hash">${item.hash}</div>
      <div class="record-actions">
        <button class="button secondary" data-verify="${item.id}">Verify integrity</button>
        <button class="button secondary" data-export="${item.id}">Export file</button>
        <button class="button danger" data-delete="${item.id}">Delete</button>
      </div><p class="status" id="status-${item.id}" aria-live="polite"></p>`;
    host.appendChild(el);
  });
}
$("evidenceFile").addEventListener("change", async (event) => {
  const file = event.target.files?.[0];
  if (!file) return;
  $("captureStatus").textContent = "Calculating SHA-256 and saving locally…";
  try {
    const hash = await sha256(file);
    const item = { id: crypto.randomUUID(), name: file.name, type: file.type, size: file.size,
      savedAt: Date.now(), hash, blob: file };
    await put(item);
    $("captureStatus").textContent = "Saved in this browser. Keep a separate backup; this prototype is not encrypted.";
    await render();
  } catch (err) {
    $("captureStatus").textContent = `Could not save file: ${err.message}`;
  }
  event.target.value = "";
});
$("records").addEventListener("click", async (event) => {
  const btn = event.target.closest("button");
  if (!btn) return;
  const id = btn.dataset.verify || btn.dataset.export || btn.dataset.delete;
  if (!id) return;
  const items = await getAll();
  const item = items.find(x => x.id === id);
  if (!item) return;
  const status = $(`status-${id}`);
  if (btn.dataset.verify) {
    status.textContent = "Recalculating hash…";
    const current = await sha256(item.blob);
    status.textContent = current === item.hash ? "PASS — current file matches the saved SHA-256 fingerprint." : "WARNING — hash mismatch detected.";
  } else if (btn.dataset.export) {
    const url = URL.createObjectURL(item.blob);
    const a = document.createElement("a"); a.href = url; a.download = item.name; a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
    status.textContent = "Export requested. Check your downloads.";
  } else if (btn.dataset.delete) {
    if (confirm("Delete this locally stored evidence record? This cannot be undone.")) {
      await remove(id); await render();
    }
  }
});
$("exportManifest").addEventListener("click", async () => {
  const items = await getAll();
  const manifest = { project: "SecureWitness", prototypeVersion: "0.1", exportedAt: new Date().toISOString(),
    note: "Prototype metadata only. This manifest is not a certified chain-of-custody record.",
    records: items.map(({blob, ...metadata}) => ({...metadata, savedAt: new Date(metadata.savedAt).toISOString()})) };
  const blob = new Blob([JSON.stringify(manifest, null, 2)], {type:"application/json"});
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a"); a.href = url; a.download = "securewitness-manifest.json"; a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
  $("researchStatus").textContent = "Manifest export requested. It contains metadata and hashes, not the evidence files.";
});
function updateConnection() {
  $("connection").textContent = navigator.onLine ? "Online" : "Offline";
}
window.addEventListener("online", updateConnection);
window.addEventListener("offline", updateConnection);
updateConnection();
render().catch(err => $("records").textContent = `Storage error: ${err.message}`);
if ("serviceWorker" in navigator && location.protocol.startsWith("http")) {
  window.addEventListener("load", () => navigator.serviceWorker.register("./sw.js").catch(() => {}));
}
