const configKey = "dsam_firebase_config";
const localKey = "dsam_kardex_v3";
const embedded = typeof __firebase_config !== "undefined" && __firebase_config;
const read = key => JSON.parse(localStorage.getItem(key));
const config = embedded ? JSON.parse(embedded) : read(configKey);
const stateKey = config ? localKey + ":" + config.projectId : localKey;
let cloudSave;
let ready = !config;
let busy = false;

function loadState() {
  const data = read(stateKey);
  if (data) return normalizeState(data.materials, data.movements);
  const old = read("dsam_classic_materials_v2");
  return normalizeState(old?.length ? old : INITIAL_MATERIALS, read("dsam_classic_movements_v2") || []);
}

let state = loadState();
let localVersion = localStorage.getItem(stateKey);
const equals = (a, b) => JSON.stringify(a) === JSON.stringify(b);

function cacheState(next) {
  const version = JSON.stringify(next);
  localStorage.setItem(stateKey, version);
  localVersion = version;
}

function refreshLocal() {
  if (config || busy || localVersion === localStorage.getItem(stateKey)) return;
  state = loadState();
  localVersion = localStorage.getItem(stateKey);
  render();
}
window.addEventListener("storage", refreshLocal);

async function save(next) {
  if (!ready || busy) throw Error("Espera a que se conecte el inventario.");
  busy = true;
  document.body.classList.add("saving");
  try {
    if (config) {
      await cloudSave(state, next);
    } else {
      const write = () => {
        if (localVersion !== localStorage.getItem(stateKey)) {
          throw Error("El inventario cambió en otra ventana. Vuelve a abrir el registro.");
        }
        cacheState(next);
        state = next;
        render();
      };
      if (navigator.locks) await navigator.locks.request(localKey, write);
      else write();
    }
  } finally {
    busy = false;
    document.body.classList.remove("saving");
    refreshLocal();
  }
}

function configureCloud(raw) {
  if (embedded || busy) return;
  if (!raw) {
    localStorage.removeItem(configKey);
  } else {
    const data = JSON.parse(raw.trim().replace(/^const\s+firebaseConfig\s*=\s*/, "")
      .replace(/;$/, "").replace(/([{,]\s*)(\w+)\s*:/g, '$1"$2":'));
    if (!data.projectId || !data.apiKey || data.private_key) throw Error("Usa la configuración web de Firebase.");
    localStorage.setItem(configKey, JSON.stringify(data));
  }
  location.reload();
}

async function connect() {
  if (!config) return;
  // La base de producción usa otra versión con cargos y permisos independientes.
  if (config.projectId === "kardex-dsam-web") {
    notify("La vista de prueba admite solo un proyecto de pruebas o el modo local.");
    return;
  }
  const base = "https://www.gstatic.com/firebasejs/11.6.1/firebase-";
  const [appSDK, authSDK, dbSDK] = await Promise.all([
    import(base + "app.js"), import(base + "auth.js"), import(base + "firestore.js")
  ]);
  const app = appSDK.initializeApp(config);
  const auth = authSDK.getAuth(app);
  if (typeof __initial_auth_token !== "undefined" && __initial_auth_token) {
    await authSDK.signInWithCustomToken(auth, __initial_auth_token);
  } else {
    // Algunos proyectos existentes permiten lectura sin autenticación anónima.
    await authSDK.signInAnonymously(auth).catch(() => {});
  }
  const db = dbSDK.getFirestore(app);
  const appId = typeof __app_id !== "undefined" ? __app_id : "kardex-dsam-app";
  const prefix = embedded ? ["artifacts", appId, "public", "data"] : [];
  const mats = dbSDK.collection(db, ...prefix, "materiales");
  const movs = dbSDK.collection(db, ...prefix, "kardex");
  const ref = (col, id) => dbSDK.doc(col, String(id));
  let revision = new Map();

  cloudSave = async (before, after) => {
    const changes = [];
    const touched = new Set();
    const expected = revision;
    const collect = (col, oldList, newList, normalize) => {
      const old = new Map(oldList.map(row => [row.id, row]));
      const current = new Map(newList.map(row => [row.id, row]));
      for (const id of new Set([...old.keys(), ...current.keys()])) {
        const prev = old.get(id);
        const next = current.get(id);
        if (equals(prev, next)) continue;
        changes.push({ target: ref(col, id), prev, next, normalize });
        if (col === movs) touched.add((next || prev).materialId);
      }
    };
    collect(movs, before.movements, after.movements, normalizeMovement);
    for (const item of after.materials) {
      if (touched.has(item.id)) continue;
      const previous = before.materials.find(m => m.id === item.id);
      if (!equals(previous, item)) touched.add(item.id);
    }
    for (const id of touched) {
      changes.push({
        target: ref(mats, id), material: true, normalize: normalizeMaterial,
        prev: before.materials.find(m => m.id === id), next: after.materials.find(m => m.id === id)
      });
    }
    if (!changes.length) return;
    if (changes.length > 500) throw Error("La corrección abarca demasiados registros para guardarla de una vez.");
    const revisionId = crypto.randomUUID();
    await dbSDK.runTransaction(db, async tx => {
      const snapshots = await Promise.all(changes.map(change => tx.get(change.target)));
      changes.forEach(({ target, prev, next, normalize, material }, i) => {
        const doc = snapshots[i];
        const actual = doc.data();
        if (doc.exists() !== Boolean(prev) ||
            (prev && !equals(normalize(actual), prev)) ||
            (material && actual?.revision !== expected.get(next.id))) {
          throw Error("Otro usuario cambió el inventario. Vuelve a abrir el registro.");
        }
        if (!next) tx.delete(target);
        else tx.set(target, material ? { ...next, revision: revisionId } : next, { merge: true });
      });
    });
  };

  const [items, entries] = await Promise.all([mats, movs].map(col => dbSDK.getDocsFromServer(col)));
  if (items.empty && entries.empty) {
    if (!confirm("El proyecto está vacío. ¿Copiar el inventario de este dispositivo a Firebase?")) {
      throw Error("Conexión en pausa. Revisa la configuración.");
    }
    await cloudSave({ materials: [], movements: [] }, state);
  } else if (items.empty) {
    throw Error("Hay movimientos sin catálogo. Revisa el proyecto seleccionado.");
  }

  let itemSnapshot, entrySnapshot;
  const options = { includeMetadataChanges: true };
  const fail = error => {
    ready = false;
    renderConnection();
    notify(error.message);
  };
  dbSDK.onSnapshot(mats, options, snap => { itemSnapshot = snap; }, fail);
  dbSDK.onSnapshot(movs, options, snap => { entrySnapshot = snap; }, fail);
  dbSDK.onSnapshotsInSync(db, () => {
    if (!itemSnapshot || !entrySnapshot) return;
    if ([itemSnapshot, entrySnapshot].some(s => s.metadata.hasPendingWrites)) return;
    ready = !itemSnapshot.empty && !itemSnapshot.metadata.fromCache && !entrySnapshot.metadata.fromCache;
    renderConnection();
    if (!ready) return;
    try {
      const data = itemSnapshot.docs.map(d => d.data());
      revision = new Map(data.map(d => [Number(d.id), d.revision]));
      state = normalizeState(data, entrySnapshot.docs.map(d => d.data()));
      render();
    } catch (error) { fail(error); return; }
    try { cacheState(state); } catch { notify("Sin espacio para guardar una copia local."); }
  });
}
