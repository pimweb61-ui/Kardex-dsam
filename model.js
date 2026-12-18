const VALID_CATEGORIES = new Set([
  "Material Editorial / Impreso",
  "Papelería y Cuadernos",
  "Merchandising y Textil"
]);


// Catálogo de demostración independiente del inventario institucional.
const INITIAL_MATERIALS = [
  ["Cuaderno de notas", 1, 120],
  ["Carpeta de cartón", 1, 32],
  ["Guía de actividades", 0, 420],
  ["Bolsa de tela", 2, 85],
  ["Libreta de bolsillo", 1, 25],
  ["Folleto informativo", 0, 600],
  ["Lapicero", 1, 105],
  ["Camiseta", 2, 16],
  ["Agenda", 1, 62],
  ["Revista", 0, 345],
  ["Gorra", 2, 90],
  ["Manual de trabajo", 0, 150]
].map(([name, index, und], i) => ({
  id: i + 1, name, category: [...VALID_CATEGORIES][index], baseUnd: und, und
}));

function escapeHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

function isLegacyOpeningMovement(mov) {
  return mov?.note === "Saldo inicial de apertura" &&
    mov?.type === "INGRESO" &&
    Number(mov?.prevStock) === 0;
}

function normalizeMaterial(raw) {
  const id = Number(raw?.id);
  const name = String(raw?.name ?? "").trim();
  const und = Number(raw?.und);
  const baseUnd = raw?.baseUnd === undefined ? und : Number(raw.baseUnd);
  if (!Number.isSafeInteger(id) || id <= 0 || !name ||
      !Number.isSafeInteger(und) || und < 0 ||
      !Number.isSafeInteger(baseUnd) || baseUnd < 0) {
    return null;
  }
  const category = VALID_CATEGORIES.has(raw?.category)
    ? raw.category
    : "Material Editorial / Impreso";
  return { id, name, category, baseUnd, und };
}

function normalizeMovement(raw) {
  const materialId = Number(raw?.materialId);
  const qty = Number(raw?.qty);
  const prevStock = Number(raw?.prevStock);
  const newStock = Number(raw?.newStock);
  const timestamp = Number(raw?.timestamp);
  const type = raw?.type;
  if (!raw?.id || !Number.isSafeInteger(materialId) || materialId <= 0 ||
      (type !== "INGRESO" && type !== "EGRESO") ||
      !Number.isSafeInteger(qty) || qty <= 0 ||
      !Number.isSafeInteger(prevStock) || prevStock < 0 ||
      !Number.isSafeInteger(newStock) || newStock < 0) {
    return null;
  }
  return {
    id: String(raw.id),
    timestamp: Number.isFinite(timestamp) ? timestamp : Date.now(),
    dateStr: String(raw.dateStr ?? ""),
    materialId,
    materialName: String(raw.materialName ?? ""),
    type,
    qty,
    prevStock,
    newStock,
    note: String(raw.note ?? ""),
    cargoId: String(raw.cargoId || raw.id),
    lot: String(raw.lot ?? ""),
    remarks: String(raw.remarks ?? ""),
    recipient: String(raw.recipient ?? ""),
    destination: String(raw.destination ?? ""),
    sender: String(raw.sender ?? ""),
    deliveryDate: String(raw.deliveryDate ?? "")
  };
}


function normalizeState(items, history) {
  const materials = items.map(normalizeMaterial);
  const movements = history.map(normalizeMovement);
  if (materials.includes(null) || movements.includes(null)) {
    throw Error("Hay registros con formato inválido. Revisa los datos antes de continuar.");
  }
  return {
    materials: materials.sort((a, b) => a.id - b.id),
    movements: movements.filter(m => !isLegacyOpeningMovement(m))
      .sort((a, b) => b.timestamp - a.timestamp)
  };
}

function groupOutputs(movements) {
  const groups = new Map();
  for (const mov of movements) {
    if (mov.type !== "EGRESO") continue;
    if (!groups.has(mov.cargoId)) groups.set(mov.cargoId, []);
    groups.get(mov.cargoId).push(mov);
  }
  return groups;
}

function totals(state) {
  const byId = new Map(state.materials.map(item => [item.id, { INGRESO: 0, EGRESO: 0 }]));
  for (const mov of state.movements) {
    if (byId.has(mov.materialId)) byId.get(mov.materialId)[mov.type] += mov.qty;
  }
  return byId;
}

function newMaterial(state, name, category, count) {
  name = name.trim().toUpperCase();
  if (!name || !VALID_CATEGORIES.has(category)) throw Error("Revisa el nombre y la categoría.");
  if (state.materials.some(item => item.name.toUpperCase() === name)) {
    throw Error("Ya existe un material con ese nombre.");
  }
  if (!Number.isSafeInteger(count) || count < 0) throw Error("Revisa el saldo inicial.");
  const id = Math.max(0, ...state.materials.map(m => m.id)) + 1;
  return {
    ...state,
    materials: [...state.materials, { id, name, category, baseUnd: count, und: count }]
  };
}

const localDate = date => [date.getFullYear(), String(date.getMonth()+1).padStart(2, "0"),
  String(date.getDate()).padStart(2, "0")].join("-");

function updateMovement(state, original, draft) {
  const first = original[0];
  const previous = new Map(original.map(m => [m.materialId, m]));
  const type = first?.type || draft?.type;
  const factor = type === "INGRESO" ? 1 : -1;
  const rows = draft?.lines ?? [];
  if (!["INGRESO", "EGRESO"].includes(type) || (draft && !rows.length)) {
    throw Error("Agrega un material.");
  }
  if (new Set(rows.map(row => row.materialId)).size !== rows.length) {
    throw Error("Hay un material repetido. Combina las cantidades en una sola fila.");
  }
  const catalog = new Map(state.materials.map(m => [m.id, m]));
  const timestamp = first?.timestamp ?? Math.max(Date.now(), (state.movements[0]?.timestamp ?? 0) + 1);
  const dateStr = first?.dateStr || new Date(timestamp).toLocaleString("es-PE");
  const newId = () => "MOV-" + timestamp + "-" + crypto.randomUUID().slice(0, 8);
  const cargoId = first?.cargoId || newId();
  const records = rows.map(({ materialId, qty, lot = "" }, index) => {
    const mat = catalog.get(materialId);
    if (!mat) throw Error("Selecciona un material.");
    if (!Number.isSafeInteger(qty) || qty < 1) throw Error("Ingresa una cantidad entera positiva.");
    return {
      ...draft.details, id: previous.get(materialId)?.id || (!first && !index ? cargoId : newId()),
      materialId, materialName: mat.name, qty, type, timestamp, dateStr, cargoId, lot
    };
  });

  // Conservar el orden de registro y ajustar solo los saldos afectados.
  // El saldo actual es la referencia incluso si hubo anulaciones en la versión anterior.
  const oldIds = new Set(original.map(m => m.id));
  const position = first ? state.movements.findIndex(m => m.id === first.id) : 0;
  if (position < 0) throw Error("El cargo ya no existe. Vuelve a abrir el historial.");
  const history = state.movements.filter(m => !oldIds.has(m.id));
  history.splice(position, 0, ...records);
  const affected = new Set([...previous.keys(), ...rows.map(row => row.materialId)]);
  const balance = new Map();
  const materials = state.materials.map(mat => {
    if (!affected.has(mat.id)) return mat;
    const oldQty = previous.get(mat.id)?.qty ?? 0;
    const newQty = records.find(r => r.materialId === mat.id)?.qty ?? 0;
    const und = mat.und + factor * (newQty - oldQty);
    if (!Number.isSafeInteger(und) || und < 0) {
      throw Error("Saldo insuficiente o cantidad fuera de rango para " + mat.name + ".");
    }
    balance.set(mat.id, und);
    return { ...mat, und };
  });
  if (balance.size !== affected.size) throw Error("Falta un material del cargo en el catálogo.");
  const movements = history.map((m, index) => {
    if (!affected.has(m.materialId) || index >= position + records.length) return m;
    const newStock = balance.get(m.materialId);
    const prevStock = newStock + (m.type === "INGRESO" ? -m.qty : m.qty);
    if (prevStock < 0 || !Number.isSafeInteger(prevStock)) {
      throw Error("El cambio dejaría un saldo histórico inválido para " + m.materialName + ".");
    }
    balance.set(m.materialId, prevStock);
    return { ...m, newStock, prevStock };
  });
  return normalizeState(materials, movements);
}
