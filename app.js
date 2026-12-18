const $ = id => document.getElementById(id);
const esc = escapeHtml;
const fmt = value => value.toLocaleString("es-PE");
const icon = name => `<svg aria-hidden="true"><use href="icons.svg#${name}"/></svg>`;
const categories = [...VALID_CATEGORIES];
const categoryLabels = ["Material editorial", "Papelería y cuadernos", "Merchandising y textil"];
const statusLabels = ["Crítico", "Bajo", "Normal"];
const statusOf = qty => qty <= 50 ? 0 : qty <= 300 ? 1 : 2;
const views = {
  inventory: ["Inventario de materiales", "Buscar por nombre o código…"],
  history: ["Movimientos", "Buscar por material, fecha o motivo…"],
  outputs: ["Cargos de salida", "Buscar cargo, material, destino o persona…"]
};
const pageSize = 10;
let tab = "inventory";
let page = 1;
let toastTimer;
let submitDialog;
let installEvent;
const modal = $("modal");

function notify(message) {
  clearTimeout(toastTimer);
  $("toast").textContent = message;
  $("toast").hidden = false;
  toastTimer = setTimeout(() => $("toast").hidden = true, 4200);
}

function options(labels, first) {
  return `<option value="">${first}</option>` +
    labels.map((name, i) => `<option value="${i}">${esc(name)}</option>`).join("");
}

function openView(key) {
  tab = key;
  for (const button of document.querySelectorAll("[data-tab]")) {
    if (button.dataset.tab === tab) button.setAttribute("aria-current", "page");
    else button.removeAttribute("aria-current");
  }
  $("title").textContent = views[tab][0];
  $("query").placeholder = views[tab][1];
  $("query").value = "";
  $("category").value = "";
  $("filter").hidden = tab === "outputs";
  $("filter").innerHTML = tab === "inventory" ? options(statusLabels, "Todos los estados")
    : options(["Ingresos", "Salidas"], "Todos los tipos");
  $("add").hidden = $("report").hidden = tab !== "inventory";
  $("register").innerHTML = icon("Plus") + (tab === "outputs" ? "Nuevo cargo" : "Registrar movimiento");
  page = 1;
  render();
}

function renderConnection() {
  $("connection").innerHTML = icon(config ? "Cloud" : "Database") +
    `<span>${config ? ready ? "Sincronizado" : "Sin sincronizar" : "Modo local"}</span>`;
  $("warning").hidden = ready;
  $("warning").textContent = config?.projectId === "kardex-dsam-web"
    ? "Versión de prueba. Usa el modo local para probar los cargos con datos de ejemplo."
    : "Firebase sin sincronizar. Vista de consulta. Verifica tu conexión y la configuración antes de registrar cambios.";
  $("register").disabled = $("add").disabled = !ready;
}

function renderSummary(sums) {
  const { materials, movements } = state;
  const total = materials.reduce((sum, m) => sum + m.und, 0);
  const critical = materials.filter(m => !statusOf(m.und)).length;
  const amount = type => [...sums.values()].reduce((sum, item) => sum + item[type], 0);
  const cargos = groupOutputs(movements).size;
  $("subtitle").textContent = tab === "inventory"
    ? `${materials.length} materiales en ${new Set(materials.map(m => m.category)).size} categorías`
    : tab === "outputs" ? `${cargos} cargos registrados` : `${movements.length} movimientos registrados`;
  $("summary").hidden = tab !== "inventory";
  $("summary").innerHTML = [
    ["Package", "Stock actual", total, "blue"],
    ["ArrowDownLeft", "Ingresos", amount("INGRESO"), "green"],
    ["ArrowUpRight", "Salidas", amount("EGRESO"), "red"],
    ["TriangleAlert", "Stock crítico", critical, "orange"]
  ].map(([symbol, label, number, color], index) =>
    `<div class="metric ${color}"><span class="tile">${icon(symbol)}</span>
      <div>${label}<strong>${fmt(number)} <small>${index === 3 ? "materiales" : "und."}</small></strong></div>
    </div>`).join("");
}

function category(item) {
  const i = categories.indexOf(item.category);
  return `<span class="category c${i}">${icon(["BookOpen", "NotebookPen", "Shirt"][i])}${categoryLabels[i]}</span>`;
}

function status(item) {
  const index = statusOf(item.und);
  const hint = ["Hasta 50 unidades", "De 51 a 300 unidades", "Más de 300 unidades"][index];
  return `<span class="status ${["red","orange","green"][index]}" title="${hint}">${statusLabels[index]}</span>`;
}

function action(key, id, symbol, label, style = "") {
  return `<button data-action="${key}" data-id="${esc(id)}" class="${style}">${icon(symbol)}${label}</button>`;
}

function cargoCode(line) {
  return line.cargoId.replace(/^MOV-/, "");
}

function dateOf(line) {
  const date = line.deliveryDate || localDate(new Date(line.timestamp));
  return date.split("-").reverse().join("/");
}

const sumLines = lines => lines.reduce((n, m) => n + m.qty, 0);
const searchText = value => String(value).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
function render() {
  const { materials, movements } = state;
  const sums = totals(state);
  renderSummary(sums);
  const term = searchText($("query").value.trim());
  const selected = $("category").value;
  const filter = $("filter").value;
  const matches = item => selected === "" || item?.category === categories[selected];
  const catalog = new Map(materials.map(item => [item.id, item]));
  const includes = (...values) => searchText(values.join(" ")).includes(term);
  const lineMatches = m => matches(catalog.get(m.materialId)) &&
    includes(m.materialName, m.materialId, m.lot, m.note, m.dateStr, m.destination, m.recipient, m.sender, cargoCode(m), dateOf(m));
  $("reset").hidden = !(term || selected || filter);
  let columns, rows, cells;
  if (tab === "inventory") {
    columns = ["Código","Material","Categoría","Inicial","Ingresos","Salidas","Stock","Estado","Acciones"];
    rows = materials.filter(m => matches(m) && includes(m.name, String(m.id).padStart(3, "0")) &&
      (filter === "" || statusOf(m.und) === Number(filter)));
    cells = m => {
      const sum = sums.get(m.id);
      return [
        String(m.id).padStart(3, "0"), `<b>${esc(m.name)}</b>`, category(m), fmt(m.baseUnd),
        `<span class="in">${sum.INGRESO ? "+" : ""}${fmt(sum.INGRESO)}</span>`,
        `<span class="out">${sum.EGRESO ? "−" : ""}${fmt(sum.EGRESO)}</span>`,
        `<strong>${fmt(m.und)}</strong>`, status(m),
        action("in", m.id, "Plus", "Ingreso", "in") + action("out", m.id, "Minus", "Salida", "out")
      ];
    };
  } else if (tab === "history") {
    columns = ["Fecha y hora","Operación","Material","Cantidad","Anterior","Saldo","Motivo","Acciones"];
    rows = movements.filter(m => lineMatches(m) &&
      (filter === "" || m.type === ["INGRESO","EGRESO"][filter]));
    cells = m => {
      const input = m.type === "INGRESO";
      return [
        esc(m.dateStr), `<span class="status ${input ? "green" : "red"}">${input ? "Ingreso" : "Salida"}</span>`,
        `<b>${esc(m.materialName)}</b>`, fmt(m.qty), fmt(m.prevStock), fmt(m.newStock), esc(m.note),
        input ? action("undo", m.id, "Undo2", "Anular") : action("view", m.cargoId, "FileText", "Ver cargo")
      ];
    };
  } else {
    columns = ["Código","Fecha","Materiales","Destino","Recibe","Unidades","Acciones"];
    rows = [...groupOutputs(movements).values()].filter(lines => lines.some(lineMatches));
    cells = lines => {
      const m = lines[0];
      return [esc(cargoCode(m)), esc(dateOf(m)), `<b>${esc(m.materialName)}</b>${lines.length > 1 ? " +" + (lines.length - 1) : ""}
        <small>${esc(m.note)}</small>`, esc(m.destination || "—"), esc(m.recipient || "—"), fmt(sumLines(lines)),
        action("edit", m.cargoId, "Pencil", "Editar") + action("view", m.cargoId, "Printer", "Ver e imprimir")];
    };
  }
  const last = Math.max(1, Math.ceil(rows.length / pageSize));
  page = Math.min(page, last);
  const start = (page - 1) * pageSize;
  const head = columns.map(label => `<th scope="col">${label}</th>`).join("");
  const body = rows.slice(start, start + pageSize).map(item => `<tr>${cells(item).map((value, i) =>
    `<td data-label="${columns[i]}">${value}</td>`).join("")}</tr>`).join("");
  $("table").className = tab;
  $("table").innerHTML = `<thead><tr>${head}</tr></thead><tbody>${body ||
    `<tr><td class="empty" colspan="${columns.length}">${$("reset").hidden ? "Aún no hay registros." : "No hay coincidencias con estos filtros."}</td></tr>`}</tbody>`;
  $("count").textContent = rows.length ? `${start + 1}–${Math.min(start + pageSize, rows.length)} de ${rows.length} registros` : "0 registros";
  $("pages").innerHTML = `<button data-page="${page-1}" aria-label="Anterior" ${page === 1 ? "disabled" : ""}>${icon("ChevronLeft")}</button>
    Página ${page} de ${last}
    <button data-page="${page+1}" aria-label="Siguiente" ${page === last ? "disabled" : ""}>${icon("ChevronRight")}</button>`;
}
function show(title, fields, primary, submit, extras = "") {
  $("modalTitle").textContent = title;
  $("fields").innerHTML = fields;
  $("error").textContent = "";
  $("actions").innerHTML = `${extras}<button type="button" data-close>${primary ? "Cancelar" : "Cerrar"}</button>` +
    (primary ? `<button type="submit" class="primary">${primary}</button>` : "");
  submitDialog = submit;
  if (!modal.open) modal.showModal();
  $("fields").scrollTop = 0;
  $("fields").querySelector("input:not([type=hidden]), select, textarea")?.focus();
}

function extra(id, symbol, label) {
  return `<button type="button" id="${id}">${icon(symbol)}${label}</button>`;
}

function openMaterial() {
  show("Nuevo material", `<label>Nombre del material<input required id="name" maxlength="180"></label>
    <div class="pair"><label>Categoría<select id="cat">${categories.map((c,i) =>
      `<option value="${i}">${categoryLabels[i]}</option>`).join("")}</select></label>
    <label>Saldo inicial<input type="number" min="0" required value="0" id="initial"></label></div>`,
    "Guardar material", async () => {
      await save(newMaterial(state, $("name").value, categories[$("cat").value], $("initial").valueAsNumber));
      modal.close();
      notify("Material registrado.");
    });
}

function findCargo(id) {
  const lines = groupOutputs(state.movements).get(id);
  if (!lines) throw Error("Este cargo ya no está disponible.");
  return lines;
}

function ensureCurrent(lines) {
  if (!lines.length) return;
  const m = lines[0];
  const latest = m.type === "EGRESO" ? findCargo(m.cargoId) : state.movements.filter(row => row.id === m.id);
  const same = lines.length === latest.length && lines.every(row =>
    equals(row, latest.find(m => m.id === row.id)));
  if (!same) throw Error("El registro cambió. Ciérralo y vuelve a abrirlo.");
}

function openOperation(type, materialId, original = []) {
  const first = original[0];
  const output = type === "EGRESO";
  const details = first || {};
  const title = first ? "Editar cargo de salida" : output ? "Registrar salida" : "Registrar ingreso";
  const switcher = first ? "" : `<div class="switch">
    <button type="button" id="inputMode" aria-pressed="${!output}">${icon("ArrowDownLeft")}Ingreso</button>
    <button type="button" id="outputMode" aria-pressed="${output}">${icon("ArrowUpRight")}Salida</button>
  </div>`;
  const delivery = output ? `<div class="pair">
    <label>Fecha de entrega<input id="delivery" type="date" required value="${esc(details.deliveryDate || localDate(new Date(details.timestamp ?? Date.now())))}"></label>
    <label>Destino o actividad<input id="destination" value="${esc(details.destination)}"></label>
    <label>Entregado por<input id="sender" value="${esc(details.sender)}"></label>
    <label>Recibido por<input id="recipient" value="${esc(details.recipient)}"></label>
  </div>` : "";
  show(title, `${switcher}${delivery}<div id="lines"></div>
    ${output ? extra("more", "Plus", "Agregar material") : ""}
    <label>Documento o motivo<textarea id="note" rows="2">${esc(details.note)}</textarea></label>
    ${output ? `<label>Observaciones<textarea id="remarks" rows="2">${esc(details.remarks)}</textarea></label>` : ""}`,
    first ? "Guardar cambios" : output ? "Guardar y revisar" : "Registrar ingreso", async () => {
      ensureCurrent(original);
      const draft = {
        type, lines: readLines(),
        details: {
          note: $("note").value.trim() || (output ? "Salida de almacén" : "Ingreso a almacén"),
          remarks: $("remarks")?.value.trim() || "",
          deliveryDate: $("delivery")?.value || "",
          recipient: $("recipient")?.value.trim() || "",
          sender: $("sender")?.value.trim() || "",
          destination: $("destination")?.value.trim() || ""
        }
      };
      const next = updateMovement(state, original, draft);
      const id = first?.cargoId ?? next.movements[0].cargoId;
      await save(next);
      if (output) preview(next.movements.filter(m => m.cargoId === id));
      else modal.close();
      notify(first ? "Cargo actualizado." : output ? "Salida registrada." : "Ingreso registrado.");
    });
  function readLines() {
    return [...$("lines").children].map(row => ({
      materialId: Number(row.querySelector("select").value),
      qty: row.querySelector("input[type=number]").valueAsNumber,
      lot: row.querySelector("input[type=text]").value.trim()
    }));
  }
  function updateBalances() {
    const lines = readLines();
    [...$("lines").children].forEach((row, i) => {
      const {materialId, qty} = lines[i];
      const item = state.materials.find(m => m.id === materialId);
      const oldQty = original.find(m => m.materialId === materialId)?.qty || 0;
      const result = (item?.und ?? 0) + oldQty + (output ? -qty : qty);
      const caption = row.querySelector("small");
      caption.textContent = item && Number.isFinite(qty)
        ? `Stock actual: ${fmt(item.und)} · Saldo al guardar: ${fmt(result)}` : "";
      caption.classList.toggle("out", result < 0);
      row.querySelector("button").hidden = lines.length === 1;
    });
  }
  function addLine(id, qty = 1, lot = "") {
    const row = document.createElement("div");
    row.className = "line";
    row.innerHTML = `<label>Material<select required><option value="">Selecciona un material</option>${
      state.materials.map(m => `<option value="${m.id}" ${m.id === id ? "selected" : ""}>${esc(m.name)}</option>`).join("")}
      </select></label><label>Lote<input type="text" placeholder="Sin lote" value="${esc(lot)}"></label>
      <label>Cantidad<input type="number" required min="1" value="${qty}"></label>
      <button type="button" aria-label="Quitar material">${icon("Trash2")}</button><small></small>`;
    row.querySelector("button").onclick = () => { row.remove(); updateBalances(); };
    $("lines").append(row);
    updateBalances();
  }
  if (first) original.forEach(m => addLine(m.materialId, m.qty, m.lot));
  else {
    addLine(materialId);
    const changeType = mode => {
      const [line] = readLines();
      if (type === mode) return;
      if (readLines().length > 1 && !confirm("¿Cambiar a ingreso y conservar solo la primera fila?")) return;
      const note = $("note").value;
      openOperation(mode, line.materialId);
      $("lines").querySelector("input[type=number]").value = line.qty || 1;
      $("lines").querySelector("input[type=text]").value = line.lot;
      $("lines").dispatchEvent(new Event("input"));
      $("note").value = note;
    };
    $("inputMode").onclick = () => changeType("INGRESO");
    $("outputMode").onclick = () => changeType("EGRESO");
  }
  $("lines").oninput = updateBalances;
  if (output) $("more").onclick = () => addLine();
}

function cancelMovement(lines) {
  const output = lines[0].type === "EGRESO";
  show(output ? "Anular cargo completo" : "Anular ingreso",
    `<p>¿Anular ${sumLines(lines)} unidades y actualizar los saldos del inventario?</p>
    <ul>${lines.map(m => `<li>${esc(m.materialName)} · ${fmt(m.qty)}</li>`).join("")}</ul>`, "Confirmar anulación",
    async () => {
      ensureCurrent(lines);
      await save(updateMovement(state, lines, null));
      modal.close();
      notify("Anulación registrada.");
    });
}

function documentHeader(title, reference) {
  return `<div class="docHead"><b>MINEM</b><span>Ministerio de Energía y Minas<br>DSAM · Gestión de materiales</span></div>
    <h2>${title}</h2><p>${esc(reference)}</p>`;
}

function printDocument() {
  $("paper").innerHTML = $("document").innerHTML;
  modal.close();
  window.print();
  modal.showModal();
}

function preview(lines) {
  const m = lines[0];
  const html = `<section id="document">
    ${documentHeader("Cargo de salida de materiales", "N.º " + cargoCode(m))}
    <p><b>Fecha de entrega</b> ${esc(dateOf(m))}</p>
    <p><b>Destino o actividad</b> ${esc(m.destination || "_____________________")}</p>
    <p><b>Documento o motivo</b> ${esc(m.note)}</p>
    <table><thead><tr><th>Código</th><th>Material</th><th>Lote</th><th>Unidades</th></tr></thead>
      <tbody>${lines.map(line => `<tr><td>${line.materialId}</td><td>${esc(line.materialName)}</td><td>${esc(line.lot || "—")}</td><td>${fmt(line.qty)}</td></tr>`).join("")}
        <tr><td colspan="3"><b>Total</b></td><td><b>${fmt(sumLines(lines))}</b></td></tr></tbody></table>
    <p><b>Observaciones</b> ${esc(m.remarks || "—")}</p>
    <div class="sign"><div>${esc(m.sender)}<br>Entregado por</div><div>${esc(m.recipient)}<br>Recibido por</div></div></section>`;
  show("Revisar cargo", html, icon("Printer") + "Imprimir", () => {
    ensureCurrent(lines);
    printDocument();
  }, ready ? extra("void", "Undo2", "Anular") + extra("edit", "Pencil", "Editar") : "");
  if (ready) {
    $("edit").onclick = () => openOperation("EGRESO", null, lines);
    $("void").onclick = () => cancelMovement(lines);
  }
}

function report() {
  const sums = totals(state);
  const rows = state.materials.map(m => `<tr><td>${m.id}</td><td>${esc(m.name)}</td><td>${fmt(m.baseUnd)}</td>
    <td>${fmt(sums.get(m.id).INGRESO)}</td><td>${fmt(sums.get(m.id).EGRESO)}</td><td>${fmt(m.und)}</td>
    <td>${statusLabels[statusOf(m.und)]}</td></tr>`).join("");
  const summary = categories.map((c,i) => {
    const group = state.materials.filter(m => m.category === c);
    return `<tr><td>${categoryLabels[i]}</td><td>${group.length}</td><td>${fmt(group.reduce((n,m) => n+m.und,0))}</td></tr>`;
  }).join("");
  show("Ficha de inventario", `<section id="document">${documentHeader("Inventario de materiales",
    new Date().toLocaleString("es-PE"))}
    <table><thead><tr><th>Categoría</th><th>Materiales</th><th>Stock</th></tr></thead><tbody>${summary}</tbody></table>
    <table><thead><tr><th>N.º</th><th>Material</th><th>Inicial</th><th>Ingresos</th><th>Salidas</th><th>Stock</th><th>Estado</th></tr></thead>
    <tbody>${rows}</tbody></table></section>`, icon("Printer") + "Imprimir o guardar PDF", printDocument);
}

function settings() {
  const description = config
    ? "Proyecto conectado: " + esc(config.projectId) + ". Las operaciones requieren conexión."
    : "Modo local. El inventario se guarda en este navegador. Para sincronizar con Firestore, ingresa la configuración web del proyecto.";
  const input = embedded ? "" : `<label>Configuración web de Firebase
    <textarea id="firebaseConfig" rows="6" placeholder="firebaseConfig">${esc(localStorage.getItem(configKey))}</textarea></label>`;
  show("Almacenamiento", `<p>${description}</p>${input}`, embedded ? "" : "Conectar", () => {
    const raw = $("firebaseConfig").value.trim();
    if (!raw) throw Error("Pega la configuración de Firebase.");
    configureCloud(raw);
  }, config && !embedded ? extra("disconnect", "Database", "Usar modo local") : "");
  if ($("disconnect")) $("disconnect").onclick = () => {
    if (confirm("¿Abrir el inventario local independiente de este navegador?")) configureCloud("");
  };
}

$("form").onsubmit = async event => {
  event.preventDefault();
  if (busy || !submitDialog) return;
  $("error").textContent = "";
  try { await submitDialog(); }
  catch (error) {
    $("error").textContent = error instanceof SyntaxError ? "Revisa la configuración web de Firebase." : error.message;
  }
};
modal.oncancel = event => { if (busy) event.preventDefault(); };
modal.onclick = event => { if (!busy && event.target.closest("[data-close]")) modal.close(); };
$("table").onclick = event => {
  const button = event.target.closest("[data-action]");
  if (!button || busy) return;
  const { action, id } = button.dataset;
  if (!ready && action !== "view") return notify("Espera la conexión con Firebase.");
  if (action === "view") preview(findCargo(id));
  if (action === "edit") openOperation("EGRESO", null, findCargo(id));
  if (action === "undo") cancelMovement(state.movements.filter(m => m.id === id));
  if (action === "in" || action === "out") openOperation(action === "in" ? "INGRESO" : "EGRESO", Number(id));
};
$("pages").onclick = event => {
  const control = event.target.closest("button");
  if (!control) return;
  page = Number(control.dataset.page);
  render();
  document.querySelector(".panel").scrollIntoView({block:"nearest"});
};
$("settings").onclick = $("connection").onclick = settings;
$("add").onclick = openMaterial;
$("register").onclick = () => openOperation(tab === "outputs" ? "EGRESO" : "INGRESO");
$("report").onclick = report;
$("category").innerHTML = options(categoryLabels, "Todas las categorías");
$("reset").onclick = () => openView(tab);
for (const id of ["query","filter","category"]) {
  $(id).oninput = () => { page = 1; render(); };
}
for (const node of document.querySelectorAll("[data-icon]")) {
  node.insertAdjacentHTML("afterbegin", icon(node.dataset.icon));
}
for (const button of document.querySelectorAll("[data-tab]")) {
  button.onclick = () => openView(button.dataset.tab);
}
openView(tab);
renderConnection();
connect().catch(error => {
  notify("No se pudo conectar con Firebase. Revisa la configuración y vuelve a cargar.");
  console.error(error.code || error.message);
});

window.addEventListener("beforeinstallprompt", event => {
  event.preventDefault();
  installEvent = event;
  $("install").hidden = false;
});
$("install").onclick = async () => {
  if (!installEvent) return;
  $("install").hidden = true;
  await installEvent.prompt();
  installEvent = null;
};
window.addEventListener("appinstalled", () => $("install").hidden = true);
if ("serviceWorker" in navigator) {
  navigator.serviceWorker.register("./sw.js").catch(() => notify("No se pudo activar el acceso sin conexión."));
}
