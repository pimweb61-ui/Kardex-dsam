"use strict";

// Cantidades actuales por sede. Los movimientos antiguos conservan su origen desconocido.
const pendingPlace = "Por ubicar";
const placeText = value => String(value ?? "").trim().replace(/\s+/g," ");
const placeKey = value => placeText(value).normalize("NFC").toLocaleLowerCase("es-PE");
const sumPlaces = rows => rows.reduce((total,row)=>total+Number(row.und),0);
function checkedPlaces(rows,total) {
  const used = new Set();
  const result = rows.map(row=>{
    const nombre=placeText(row.nombre),und=Number(row.und);
    if(!nombre || nombre.length>90)throw Error("Escriba el nombre de cada ubicación.");
    if(used.has(placeKey(nombre)))throw Error("Agrupe las unidades de la misma ubicación en una fila.");
    if(row.und==="" || !Number.isSafeInteger(und) || und<0)throw Error("Use cantidades enteras, desde cero.");
    used.add(placeKey(nombre));
    return {nombre,und};
  });
  if(sumPlaces(result)!==total)throw Error("La distribución debe sumar "+U(total)+" unidades.");
  return result.filter(row=>row.und>0);
}
function placesOf(mat) {
  if(!mat)return [];
  if(!Array.isArray(mat.ubicaciones))return mat.und?[{nombre:placeText(mat.ubicacion)||pendingPlace,und:mat.und}]:[];
  return checkedPlaces(mat.ubicaciones,mat.und);
}
function materialMeta(row,und) {
  const result={};
  if(Array.isArray(row.ubicaciones))result.ubicaciones=checkedPlaces(row.ubicaciones,und);
  if(Array.isArray(row.traslados))result.traslados=row.traslados.filter(v=>v&&Number.isFinite(v.timestamp)).map(v=>({
    timestamp:v.timestamp,detalle:String(v.detalle||""),usuario:String(v.usuario||""),saldo:Number(v.saldo)
  }));
  return result;
}
function adjustPlace(rows,name,delta){
  if(!delta)return;
  const target=placeText(name)||pendingPlace;
  let row=rows.find(r=>placeKey(r.nombre)===placeKey(target));
  if(!row){row={nombre:target,und:0};rows.push(row)}
  if(row.und+delta<0)throw Error(target+" tiene "+U(row.und)+" UND. Revise la ubicación antes de retirar "+U(-delta)+".");
  row.und+=delta;
}
function withReservation(mat,item) {
  const rows=placesOf(mat);
  if(item)adjustPlace(rows,item.ubicacion,item.qty);
  return rows;
}
// Sumar diferencias por movimiento evita descontar dos veces al editar un cargo.
function syncPlaces(before,next,kind) {
  if(kind==="todo"||kind==="distribucion")return next;
  const oldById=new Map(before.materiales.map(mat=>[mat.id,mat]));
  const diff=new Map();
  function add(id,place,qty){
    if(!qty)return;
    if(!diff.has(id))diff.set(id,new Map());
    const map=diff.get(id),key=placeKey(place||pendingPlace);
    map.set(key,{name:place,qty:(map.get(key)?.qty||0)+qty});
  }
  for(const [rows,sign] of [[before.movimientos,-1],[next.movimientos,1]]) {
    for(const row of rows)add(row.materialId,row.ubicacion,sign*(row.type==="INGRESO"?row.qty:-row.qty));
  }
  const materiales=next.materiales.map(mat=>{
    const old=oldById.get(mat.id);
    if(!old)return {...mat,ubicaciones:placesOf(mat)};
    add(mat.id,old.ubicacion,mat.baseUnd-old.baseUnd);
    const deltas=Array.from(diff.get(mat.id)?.values()||[]).filter(change=>change.qty);
    if(!deltas.length&&mat.und===old.und)return mat;
    const rows=placesOf(old);
    for(const delta of deltas)adjustPlace(rows,delta.name,delta.qty);
    return {...mat,ubicaciones:checkedPlaces(rows,mat.und)};
  });
  return {...next,materiales};
}

function saveDistribution(data,opened,form,editor,usuario) {
  const mat=data.materiales.find(row=>row.id===opened.id);
  if(!mat||JSON.stringify(mat)!==JSON.stringify(opened))throw Error("Los datos cambiaron. Vuelva a abrir el material.");
  const lot=String(form.lote||"").trim();
  const updated={...mat,lote:lot||lotFor(mat.mes)};
  if(editor){
    const name=form.name.trim().toUpperCase();
    if(!name||data.materiales.some(m=>m.id!==mat.id&&m.name.toUpperCase()===name))throw Error("Revise el nombre del material. Debe ser único.");
    updated.name=name;
    updated.category=form.category;
    const rows=checkedPlaces(form.rows,mat.und);
    const old=placesOf(mat);
    if(JSON.stringify(rows)!==JSON.stringify(old)){
      const describe=list=>list.map(row=>row.nombre+" ("+U(row.und)+")").join(", ");
      updated.ubicaciones=rows;
      updated.traslados=[...(mat.traslados||[]),{timestamp:Date.now(),detalle:describe(old)+" → "+describe(rows),usuario:usuario||"DSAM",saldo:mat.und}];
    }
  }
  const movimientos=data.movimientos.map(row=>{
    if(row.materialId!==mat.id||row.type!=="INGRESO"||!form.lots.has(row.id))return row;
    const item=form.lots.get(row.id);
    if(item.original!==row.lote)throw Error("El lote cambió. Vuelva a abrir el material.");
    return {...row,lote:item.value.trim()||lotFor(row.mes)};
  });
  return {...data,materiales:Mr(data.materiales,updated),movimientos};
}
function materialSheetRows(mat,movs,cargos) {
  const list=ledgerRows([mat],movs.filter(r=>r.materialId===mat.id),cargos).filter(r=>r.type!=="ALTA");
  const opening={id:"base",type:"BASE",timestamp:mat.alta?.timestamp||0,dateStr:mat.alta?.dateStr||"Sin fecha",
    note:"Saldo inicial",lote:mat.lote,ubicacion:mat.ubicacion,qty:mat.baseUnd,newStock:mat.baseUnd};
  const transfers=(mat.traslados||[]).map((v,i)=>({id:"transfer-"+i,timestamp:v.timestamp,dateStr:Wo(new Date(v.timestamp)),
    note:"Redistribución",type:"TRASLADO",ubicacion:v.detalle,usuario:v.usuario}));
  let saldo=mat.baseUnd;
  return [opening,...[...list.reverse(),...transfers].sort((a,b)=>a.timestamp-b.timestamp).map(row=>{
    if(row.type==="INGRESO")saldo+=row.qty;
    if(row.type==="EGRESO")saldo-=row.qty;
    return {...row,newStock:saldo};
  })];
}

const uiStock=(...args)=>R.createElement(...args);
function StockButtons({mat,open}){
  function button(label,type,path){
    return uiStock("button",{type:"button",className:"stock-button "+type,title:label+" · "+mat.name,
      onClick:()=>open(mat.id,type)},uiStock("svg",{width:14,height:14,viewBox:"0 0 24 24",fill:"none",stroke:"currentColor",
      strokeWidth:1.8,strokeLinecap:"round",strokeLinejoin:"round","aria-hidden":true},uiStock("path",{d:path})),label);
  }
  return uiStock("div",{className:"stock-buttons"},
    button("Editar","distribuir","M4 16 16 4l4 4L8 20H4v-4Zm10-10 4 4"),
    button("Historial","fichaMaterial","M4 6v5h5M4 11a8.5 8.5 0 1 1 2 7M12 7v5l3 2"));
}
function PlaceSummary({mat}){
  const rows=placesOf(mat);
  return uiStock("div",{className:"site-summary"},rows.length?rows.map(row=>uiStock("div",{key:row.nombre},
    uiStock("span",null,row.nombre),uiStock("b",null,U(row.und)))):"Sin stock");
}
function PlaceField({mat,materials=[],outgoing=false,value,setValue,reserved,qty=0,compact=false}){
  const el=uiStock,rows=withReservation(mat,reserved);
  const id=R.useId();
  const selected=rows.find(row=>placeKey(row.nombre)===placeKey(value));
  const options=new Set(["Yanacotao","Almacén MINEM",...materials.flatMap(m=>placesOf(m).map(row=>row.nombre))]);
  const label=outgoing?"Ubicación de salida":"Ubicación de ingreso";
  const attrs={id,"aria-label":label,value,onChange:event=>setValue(event.target.value),required:qty>0};
  const field=outgoing?el("select",{...attrs,className:"form-select"},
      el("option",{value:"",disabled:true},"Elegir ubicación"),
      rows.map(r=>el("option",{value:r.nombre,key:r.nombre},r.nombre+" · "+U(r.und)+" UND"))):
    el(R.Fragment,null,el("input",{...attrs,className:"form-input",list:id+"list",maxLength:90,pattern:".*\\S.*",placeholder:"Escriba o elija una ubicación"}),
      el("datalist",{id:id+"list"},[...options].map(n=>el("option",{key:n,value:n}))));
  return el("div",{className:"field-group site-field"+(compact?" compact":" field-mb")},
    !compact&&el("label",{htmlFor:id},label),field,
    outgoing&&selected&&qty>selected.und&&el("small",{className:"site-error",role:"alert"},"Solo hay "+U(selected.und)+" UND aquí."));
}
function defaultPlace(mat,reserved) {
  const rows=withReservation(mat,reserved);
  return reserved?.ubicacion||(rows.length===1?rows[0].nombre:"");
}

function DistributionEditor({mat,movs,materials,editor,save,open,close}){
  const el=uiStock;
  const [name,setName]=R.useState(mat.name),[category,setCategory]=R.useState(mat.category);
  const [lot,setLot]=R.useState(mat.lote||lotFor(mat.mes));
  const [error,setError]=R.useState(""),[busy,setBusy]=R.useState(false);
  const [rows,setRows]=R.useState(()=>placesOf(mat).map(r=>({...r,und:String(r.und)})));
  const [lots,setLots]=R.useState(()=>new Map(movs.filter(m=>m.materialId===mat.id&&m.type==="INGRESO").map(m=>[m.id,{date:m.dateStr,original:m.lote,initial:m.lote||lotFor(m.mes),value:m.lote||lotFor(m.mes)}])));
  const diff=mat.und-sumPlaces(rows);
  const changed=JSON.stringify(rows)!==JSON.stringify(placesOf(mat).map(r=>({...r,und:String(r.und)})))||
    lot!==(mat.lote||lotFor(mat.mes))||name!==mat.name||category!==mat.category||[...lots.values()].some(item=>item.value!==item.initial);
  const options=new Set(["Yanacotao","Almacén MINEM",...materials.flatMap(m=>placesOf(m).map(r=>r.nombre))]);
  const change=(i,patch)=>{setRows(prev=>prev.map((row,index)=>index===i?{...row,...patch}:row));setError("")};
  async function submit(event){
    event.preventDefault();
    setBusy(true);
    try{
      const res=await save(mat,{name,category,lote:lot,rows,lots});
      if(res.ok)close();else setError(res.mensaje);
    }finally{setBusy(false)}
  }
  const operation=(text,type)=>el("button",{type:"button",className:"btn "+(type==="EGRESO"?"btn-salida":"btn-ingreso"),
    disabled:changed||busy,onClick:()=>open(mat.id,type)},text);
  return el(Ht,{titulo:"Editar · "+mat.name,ancho:"ficha",onClose:close},
    el("form",{className:"distribution",onSubmit:submit},
      el("div",{className:"distribution-top"},el("div",null,el("small",null,"SALDO ACTUAL"),el("strong",null,U(mat.und)+" UND")),
        el("div",{className:"stock-buttons"},operation("Registrar ingreso","INGRESO"),operation("Registrar egreso","EGRESO"))),
      changed&&el("small",null,"Guarda los cambios antes de registrar otro movimiento."),
      el("div",{className:"stock-fields"},
        el("label",{className:"field-group"},"Material",el("input",{className:"form-input",required:true,value:name,readOnly:!editor,onChange:e=>setName(e.target.value)})),
        el("label",{className:"field-group"},"Categoría",el("select",{className:"form-select",value:category,disabled:!editor,onChange:e=>setCategory(e.target.value)},xr.map(c=>el("option",{key:c},c)))),
        el("label",{className:"field-group"},"Lote inicial",el("input",{className:"form-input",value:lot,placeholder:"Escriba el lote",maxLength:80,onChange:e=>setLot(e.target.value)}))),
      lots.size>0&&el("details",{className:"received-lots"},el("summary",null,"Editar lotes de ingresos ("+lots.size+")"),
        [...lots].map(([id,entry])=>el("label",{key:id},entry.date,el("input",{className:"form-input",value:entry.value,placeholder:"Lote",maxLength:80,
          onChange:e=>setLots(new Map(lots).set(id,{...entry,value:e.target.value}))})))),
      el("section",{className:"stock-places"},
        el("div",{className:"place-heading"},el("h4",null,"Distribución por ubicación"),el("span",{className:diff?"pending":"ok","aria-live":"polite"},
          diff===0?U(mat.und)+" de "+U(mat.und)+" UND":(diff>0?"Faltan ":"Sobran ")+U(Math.abs(diff))+" UND")),
        el("p",null,"Reparte el saldo entre las sedes. Un traslado conserva el total del material."),
        el("datalist",{id:"site-options"},[...options].map(n=>el("option",{key:n,value:n}))),
        rows.length>0&&el("div",{className:"site-edit-row site-labels"},el("span",null,"Ubicación"),el("span",null,"Unidades")),
        rows.map((row,i)=>el("div",{className:"site-edit-row",key:i},
          el("input",{className:"form-input",list:"site-options",placeholder:"Nombre del almacén","aria-label":"Ubicación "+(i+1),value:row.nombre,maxLength:90,required:true,readOnly:!editor,onChange:e=>change(i,{nombre:e.target.value})}),
          el("input",{type:"number",className:"form-input","aria-label":"Unidades "+(i+1),min:0,step:1,value:row.und,required:true,readOnly:!editor,onChange:e=>change(i,{und:e.target.value})}),
          editor&&el("button",{type:"button",className:"stock-button remove","aria-label":"Quitar ubicación "+(i+1),onClick:()=>setRows(rows.filter((_,index)=>index!==i))},"×"))),
        editor&&el("button",{type:"button",className:"btn btn-outline btn-sm",onClick:()=>setRows([...rows,{nombre:"",und:String(Math.max(0,diff))}])},"Agregar ubicación")),
      error&&el("p",{className:"site-error",role:"alert"},error),
      el("div",{className:"modal-footer"},el("button",{type:"button",className:"btn btn-outline",onClick:close},"Cancelar"),
        el("button",{type:"submit",className:"btn btn-dark",disabled:busy||diff!==0},busy?"Guardando…":"Guardar cambios"))));
}

function MaterialHistory({mat,movs,cargos,close}){
  const el=uiStock,rows=materialSheetRows(mat,movs,cargos);
  const total=type=>rows.reduce((n,row)=>n+(row.type===type?row.qty:0),0);
  const cols=["Fecha y hora","Detalle / documento","Lote","Ubicación","Ingreso","Egreso","Saldo"];
  const cells=r=>[r.dateStr,r.note,r.lote||"—",r.ubicacion||"—",r.type==="INGRESO"?r.qty:"",r.type==="EGRESO"?r.qty:"",r.newStock];
  function download(){
    const quote=v=>o0(typeof v==="string"&&/^\s*[=+@-]/.test(v)?"'"+v:v);
    const csv=[["Material",...cols],...rows.map(r=>[mat.name,...cells(r)])].map(row=>row.map(quote).join(";")).join("\r\n");
    Cm("Kardex_material_"+mat.id+".csv","\uFEFF"+csv,"text/csv;charset=utf-8");
  }
  return el(Ht,{titulo:"Historial del material",ancho:"ficha",onClose:close,acciones:el(R.Fragment,null,
    el("button",{className:"btn btn-outline btn-sm",onClick:download},"Descargar CSV"),
    el("button",{className:"btn btn-dark btn-sm",onClick:()=>window.print()},"Imprimir / PDF"))},
    el("article",{className:"stock-sheet"},
      el("img",{src:mm,alt:"Ministerio de Energía y Minas"}),el("h2",null,mat.name),
      el("p",null,"Kardex N.° "+mat.id+" · "+mat.category),
      el("div",{className:"sheet-stats"},[["Saldo inicial",mat.baseUnd],["Ingresos",total("INGRESO")],["Egresos",total("EGRESO")],["Saldo actual",mat.und]].map(([key,n])=>el("div",{key},el("small",null,key),el("strong",null,U(n))))),
      el("div",{className:"sheet-places"},el("b",null,"Ubicaciones actuales"),el(PlaceSummary,{mat})),
      el("div",{className:"table-container"},el("table",null,
        el("thead",null,el("tr",null,cols.map(label=>el("th",{key:label},label)))),
        el("tbody",null,rows.map(row=>el("tr",{key:row.id},cells(row).map((v,i)=>el("td",{key:i},typeof v==="number"?U(v):v||"—"))))))),
      rows.length===1&&el("p",null,"Aún no hay ingresos ni egresos registrados.")));
}
