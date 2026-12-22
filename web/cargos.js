"use strict";

function InstitutionHeader() {
  return s.jsxs("header", {className: "minem-brand", children: [
    s.jsx("img", {src: mm, alt: "Ministerio de Energía y Minas · Dirección General de Promoción y Sostenibilidad Minera"}),
    s.jsx("span", {children: "Prueba local · DSAM"})
  ]});
}

function sampleMaterials() {
  return [
    ["MORRALES PIM", 2, 125], ["POLOS PIM", 2, 150], ["BOLSAS TIMDS", 2, 40],
    ["BOLSAS MUJERES M.", 2, 25], ["MEMORIA ANUAL 2024", 0, 90],
    ["MEMORIA ANUAL 2023", 0, 38], ["BLOCKS PIM", 1, 350], ["CUBOS DE MINERALES", 2, 280],
    ["BROCHURE PIM 2025", 0, 460], ["TARJETAS MUJERES M.", 0, 210],
    ["TRÍPTICO DE ACTIVIDADES", 0, 550], ["CUADERNO TAPA DURA GRANDE", 1, 930],
    ["GORRAS PIM", 2, 160], ["GUÍA DE PASANTÍAS MINERAS", 0, 830]
  ].map(([name, category, und], i) => ({id:i+1, name, category:xr[category], und}));
}

function sampleState() {
  let data = wm();
  const polos=data.materiales.find(mat=>mat.id===2);
  const incoming=new Date(Date.now()-6*86400000);
  const opening=new Date(Date.now()-10*86400000);
  Object.assign(polos,{und:450,lote:"Año 2025",ubicacion:"Almacén MINEM",
    alta:{timestamp:opening.getTime(),dateStr:Wo(opening),usuario:"Prueba local"}});
  data.movimientos.push({id:Qc(),timestamp:incoming.getTime(),dateStr:Wo(incoming),materialId:2,
    materialName:polos.name,type:"INGRESO",qty:300,prevStock:150,newStock:450,note:"Recepción de polos PIM",
    lote:"PIM-02",mes:incoming.getFullYear()+"-"+String(incoming.getMonth()+1).padStart(2,"0"),ubicacion:"Yanacotao",usuario:"Prueba local"});
  const examples = [
    ["Taller de integración minera", [[3, 5], [2, 10]]],
    ["Capacitación regional", [[1, 10], [7, 20]]],
    ["Encuentro de promotores", [[2, 40], [1, 30], [12, 30]]]
  ];
  examples.forEach(([motivo, rows], index) => {
    const date = new Date(Date.now() - (4-index)*86400000);
    const year = date.getFullYear();
    const numero = index + 2;
    const id = cy(year, numero);
    const items = rows.map(([materialId, qty]) => ({
      materialId, qty, lote:"Año 2025",ubicacion:materialId===2?"Almacén MINEM":pendingPlace,
      materialName:data.materiales.find(m => m.id === materialId).name
    }));
    const cargo = {id, numero, anio:year, timestamp:date.getTime(),
      fecha:date.toLocaleDateString("es-PE", {day:"2-digit", month:"2-digit", year:"numeric"}),
      motivo, entrega:sm, recibe:ay[index], observaciones:"", items, estado:"EMITIDO",
      movimientoIds:[], usuario:"Prueba local"};
    items.forEach((item, i) => {
      const material = data.materiales.find(m => m.id === item.materialId);
      const movId = Qc();
      cargo.movimientoIds.push(movId);
      const prevStock = material.und;
      material.und -= item.qty;
      data.movimientos.unshift({
        id:movId, cargoId:id, timestamp:cargo.timestamp+i, dateStr:Wo(date),
        materialId:material.id, materialName:material.name, qty:item.qty, type:"EGRESO", ...lotInfo(item),
        prevStock, newStock:material.und, note:id+" – "+motivo, usuario:cargo.usuario
      });
    });
    data.cargos.unshift(cargo);
  });
  polos.ubicaciones=[{nombre:"Yanacotao",und:300},{nombre:"Almacén MINEM",und:100}];
  return data;
}

function validMonth(value) {
  return typeof value === "string" && /^[1-9]\d{3}-(0[1-9]|1[0-2])$/.test(value);
}

function currentMonth() { return dy().slice(0,7); }

function monthName(month) {
  if (!validMonth(month)) return "";
  return ["Enero","Febrero","Marzo","Abril","Mayo","Junio","Julio","Agosto",
    "Septiembre","Octubre","Noviembre","Diciembre"][Number(month.slice(-2))-1];
}

function lotFor(month) {
  return validMonth(month) ? "Año " + month.slice(0,4) : "";
}

function lotInfo(row) {
  const mes = validMonth(row.mes) ? row.mes : "";
  return {lote:String(row.lote ?? "").trim() || lotFor(mes), mes, ...(placeText(row.ubicacion)?{ubicacion:placeText(row.ubicacion)}:{})};
}

function LotFields({month, setMonth, fixed=false, lot, setLot, hideMonth=false}) {
  const el = R.createElement;
  return el("div", {className:"grid-2 lot-fields"},
    el("div", {className:"field-group"},
      el("label", {htmlFor:"lotCode"}, "Lote"),
      el("input", {id:"lotCode", className:"form-input", maxLength:80, placeholder:"Escriba el lote", value:lot??(hideMonth?"":lotFor(month)),onChange:e=>setLot(e.target.value)})),
    !hideMonth&&el("div", {className:"field-group"},
      el("label", {htmlFor:"lotMonth"}, "Mes de ingreso"),
      el("input", {id:"lotMonth", className:"form-input", type:"month", min:"1000-01",
        max:"9999-12", required:true, readOnly:fixed, value:month, placeholder:"AAAA-MM",
        onChange:event=>setMonth?.(event.target.value)})));
}

// Las altas se proyectan en el libro sin sumar el saldo inicial otra vez.
function ledgerRows(materials, movements, cargos) {
  const openings = materials.filter(mat=>mat.alta).map(mat=>({
    ...mat.alta, ...lotInfo(mat), id:"alta-"+mat.id, type:"ALTA",
    materialId:mat.id, materialName:mat.name, qty:mat.baseUnd, prevStock:0,
    newStock:mat.baseUnd, note:"Alta de material · saldo inicial"
  }));
  const byId = new Map(cargos.map(c=>[c.id,c]));
  const rows = movements.map(row=>{
    if (!row.cargoId) return row;
    const item = byId.get(row.cargoId)?.items.find(it=>it.materialId===row.materialId);
    return item ? {...row,...lotInfo(item)} : row;
  });
  return rows.concat(openings).sort((a,b)=>b.timestamp-a.timestamp);
}

function incomingLots(materials, movements) {
  const map = new Map(materials.map(m=>[m.id, []]));
  for (const row of movements) {
    if (row.type === "INGRESO" && map.has(row.materialId)) map.get(row.materialId).push(row);
  }
  for (const mat of materials) {
    const rows = map.get(mat.id);
    if (mat.lote || mat.mes) rows.push(mat);
    const unique = new Map();
    for (const row of rows) {
      const info = lotInfo(row);
      if (info.lote) unique.set(info.lote+"|"+info.mes, info);
    }
    map.set(mat.id, Array.from(unique.values()));
  }
  return map;
}

function LotSummary({lots}) {
  const el = R.createElement;
  if (!lots?.length) return el("span",{className:"cell-muted"},"Sin registro");
  const label = entry=>[entry.lote,monthName(entry.mes)].filter(Boolean).join(" · ");
  if (lots.length===1) return label(lots[0]);
  return el("details", {className:"lot-summary"},
    el("summary",null,label(lots[0])+" (+"+(lots.length-1)+")"),
    lots.slice(1).map((entry,i)=>el("div",{key:i},label(entry))));
}

function lotMatches(row, search) {
  return [row.ubicacion,row.lote,row.mes,monthName(row.mes),row.mes?.slice(0,4)].join(" ").toLowerCase().includes(search);
}

function defaultLot(lots) {
  return lots?.length===1 ? {lote:lots[0].lote,mes:lots[0].mes} : {lote:"",mes:""};
}

function CargoLot({item, lots, update}) {
  const el = R.createElement;
  const id=R.useId();
  return el(R.Fragment,null,el("input",{className:"form-input","aria-label":"Lote",
    list:id,placeholder:"Escriba el lote",maxLength:80,value:item.lote||"",onChange:e=>{
      const lote=e.target.value;
      update({lote,mes:lots?.find(l=>l.lote===lote)?.mes||""});
    }}),el("datalist",{id},lots?.map((row,i)=>el("option",{key:i,value:row.lote},monthName(row.mes)))));
}

function dpmLines(value) {
  return (Array.isArray(value) ? value : [value]).filter(v=>typeof v==="string")
    .flatMap(v=>v.split(/\r\n?|\n/)).map(v=>v.trim()).filter(Boolean);
}

function DpmField({value, change}) {
  const el = R.createElement;
  const lines = dpmLines(value);
  return el("div",{className:"field-group dpm-field"},
    el("label",{htmlFor:"cgDpm"},"Materiales entregados por DPM (opcional)"),
    el("small",{id:"dpmHelp"},"Escriba o pegue un material por línea, con su cantidad. Esta lista no descuenta stock de DSAM."),
    el("textarea",{id:"cgDpm",rows:4,className:"form-input","aria-describedby":"dpmHelp",
      value,onChange:e=>change(e.target.value),placeholder:"2 banners institucionales\n50 folletos informativos"}),
    lines.length>0 && el("ol",{className:"dpm-list","aria-label":"Lista para impresión"},
      lines.map((line,i)=>el("li",{key:i},line))));
}

function availableForCargo(materials, cargo) {
  const reserved = new Map(cargo?.items.map(row => [row.materialId, row.qty]));
  return zn(materials).map(m => ({...m, und:m.und+(reserved.get(m.id)||0)})).filter(m=>m.und>0);
}

// Se calcula el estado completo antes de confirmar los cambios en la copia.
function reviseCargo(data, opened, draft) {
  const original = data.cargos.find(c => c.id === opened.id);
  if (!original || original.estado !== "EMITIDO") throw Error("El cargo ya no está disponible.");
  if (original !== opened) throw Error("El cargo cambió. Vuelva a abrirlo.");
  const {fecha, items} = draft;
  const motivo = draft.motivo.trim().toUpperCase();
  const recibe = draft.recibe.trim().toUpperCase();
  const entrega = draft.entrega.trim().toUpperCase();
  if (!fecha || !motivo || !recibe || !entrega || !items.length) {
    throw Error("Complete los datos de entrega y los materiales.");
  }
  const oldRows = data.movimientos.filter(m => m.cargoId === original.id);
  const previous = new Map(oldRows.map(m => [m.materialId, m]));
  if (oldRows.length !== original.items.length || previous.size !== oldRows.length ||
      original.items.some(row => previous.get(row.materialId)?.qty !== row.qty)) {
    throw Error("Revise la relación entre el cargo y sus movimientos.");
  }
  const catalog = new Map(data.materiales.map(m => [m.id,m]));
  const seen = new Set();
  const updatedItems = items.map(({materialId, qty, lote, mes, ubicacion}) => {
    const mat = catalog.get(materialId);
    if (!mat || !Number.isSafeInteger(qty) || qty <= 0) throw Error("Verifique el material y la cantidad.");
    if (seen.has(materialId)) throw Error("Combine las cantidades del mismo material.");
    seen.add(materialId);
    return {materialId, materialName:mat.name, qty, ...lotInfo({lote,mes,ubicacion})};
  });
  const updatedRows = updatedItems.map((item,i) => {
    const prior = previous.get(item.materialId);
    return {
      id:prior?.id || Qc(), type:"EGRESO", cargoId:original.id,
      materialName:item.materialName, materialId:item.materialId, qty:item.qty, ...lotInfo(item),
      timestamp:prior?.timestamp ?? original.timestamp+i,
      dateStr:prior?.dateStr || Wo(new Date(original.timestamp)),
      note:`${original.id} – ${motivo} – Recibe: ${recibe}`,
      usuario:prior?.usuario || original.usuario || "Prueba local"
    };
  });
  const affected = new Set([...previous.keys(), ...seen]);
  const movements = data.movimientos.filter(m => m.cargoId !== original.id).concat(updatedRows);
  const changed = new Map();
  const materiales = data.materiales.map(mat => {
    if (!affected.has(mat.id)) return mat;
    const history = movements.filter(m => m.materialId === mat.id);
    const result = Ji(mat.baseUnd, history);
    if (!result || !Number.isSafeInteger(result.und)) {
      throw Error("Stock insuficiente en el historial de " + mat.name + ".");
    }
    result.movimientos.forEach(m => changed.set(m.id, m));
    return {...mat, und:result.und};
  });
  const cargo = {...original, fecha:fecha.split("-").reverse().join("/"),
    motivo, entrega, recibe, observaciones:draft.observaciones.trim(), items:updatedItems,
    detalleDpm:dpmLines(draft.detalleDpm), movimientoIds:updatedRows.map(m => m.id)};
  return {
    materiales,
    movimientos:movements.map(m => changed.get(m.id) || m).sort((a,b) => b.timestamp-a.timestamp),
    cargos:data.cargos.map(c => c.id === original.id ? cargo : c)
  };
}

function showReceipt(cargo, edit) {
  const panel = document.getElementById("receipt");
  const button = document.getElementById("edit-receipt");
  button.hidden = !edit || cargo.estado !== "EMITIDO";
  button.onclick = button.hidden ? null : () => {
    panel.close();
    edit();
  };
  const doc = panel.querySelector("article");
  const add = (parent, name, text) => {
    const element = document.createElement(name);
    if (text !== undefined) element.textContent = text;
    parent.append(element);
    return element;
  };
  doc.replaceChildren();
  const logo = add(doc, "img");
  logo.src = mm;
  logo.alt = "Ministerio de Energía y Minas";
  add(doc,"h2","CARGO DE SALIDA MATERIAL DSAM");
  if (cargo.estado === "ANULADO") add(doc,"h2","ANULADO");
  const data = add(doc, "table");
  for (const [key,value] of [["FECHA",cargo.fecha],["MOTIVO",cargo.motivo]]) {
    const tr = add(data,"tr");
    add(tr,"th",key);
    add(tr,"td",value);
  }
  const table = add(doc,"table");
  const head = add(add(table,"thead"),"tr");
  for (const label of ["N°","ITEM","CANTIDAD"]) add(head,"th",label);
  const body = add(table,"tbody");
  cargo.items.forEach((item, index) => {
    const tr = add(body,"tr");
    add(tr,"td",index+1);
    const lot = [item.lote,monthName(item.mes)].filter(Boolean).join(" · ");
    add(tr,"td",item.materialName + (lot ? " (Lote "+lot+")" : "") + (item.ubicacion?" · "+item.ubicacion:""));
    add(tr,"td",item.qty);
  });
  const dpm = add(doc,"div");
  dpm.className = "receipt-dpm";
  add(dpm,"h3","MATERIALES ENTREGADOS POR DPM");
  const list = add(dpm,"ol");
  dpmLines(cargo.detalleDpm).forEach(line=>add(list,"li",line));
  const tail = add(doc,"section");
  for (const pair of [["ENTREGA - "+cargo.entrega,"RECIBE - "+cargo.recibe],["DEVUELVE","OBSERVACIONES"]]) {
    const box = add(tail,"table");
    const labels = add(box,"tr");
    const values = add(box,"tr");
    pair.forEach(label => {
      add(labels,"th",label);
      add(values,"td",label === "OBSERVACIONES" ? cargo.observaciones : "");
    });
  }
  add(tail,"strong",cargo.id);
  panel.showModal();
  panel.scrollTop=0;
  return true;
}
