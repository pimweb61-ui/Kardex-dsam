const fs=require("node:fs"),vm=require("node:vm"),assert=require("node:assert/strict");
const read=name=>fs.readFileSync(__dirname+"/web/"+name,"utf8");
const bundle=read("assets/index-TwvF_rLQ.js");
const main=bundle.slice(bundle.indexOf("})();")+5,bundle.lastIndexOf("lm(document.getElementById"));
const ctx={assert,crypto,TextEncoder,TextDecoder,ReadableStream,console,setTimeout,clearTimeout,
  localStorage:{setItem(k,v){this[k]=v},getItem(k){return this[k]}}};
async function pruebas(){
  const render=(component,props={})=>h1(R.createElement(component,props));
  const start=(editor=true)=>{
    let api;
    function Probe(){api=Jy(editor,()=>{},"DSAM",false);return null}
    render(Probe);
    return api;
  };
  const api=start();
  const mat=api.materiales.find(m=>m.id===2),movs=api.movimientos,cargos=api.cargos;
  const props={mat,movs,cargos,materials:api.materiales,editor:true};
  const panel=render(S1);
  for(const label of ["Editar","Historial","Yanacotao","Almacén MINEM","POLOS PIM"])assert.ok(panel.includes(label),label);
  assert.doesNotMatch(panel,/bar-mini-actions/);
  for(const editor of [true,false]){
    const form=render(DistributionEditor,{...props,editor});
    assert.match(form,/400 de 400 UND/);
    assert.equal(form.includes("Agregar ubicación"),editor);
    assert.match(form,/Lote inicial<input[^>]+value="Año 2025"/);
  }
  const sheet=render(MaterialHistory,props);
  for(const label of ["Fecha y hora","Ingreso","Egreso","Saldo","PIM-02","Descargar CSV","Imprimir / PDF"])assert.ok(sheet.includes(label),label);
  assert.equal(materialSheetRows(mat,movs,cargos).map(r=>r.newStock).join(","),"150,450,440,400");
  assert.match(render(fy,{...api,cargo:cargos[0]}),/Almacén MINEM/);
  assert.match(render(_y),/Ubicación de ingreso/);
  assert.match(render(Ty,{materiales:api.materiales,materialInicial:2,tipoInicial:"EGRESO"}),/Ubicación de salida/);
  const current=()=>Qy().materiales.find(m=>m.id===2);
  const check=(a,b,total)=>{
    const m=current(),u=placesOf(m);
    assert.equal(u.find(row=>row.nombre==="Yanacotao")?.und||0,a);
    assert.equal(u.find(row=>row.nombre==="Almacén MINEM")?.und||0,b);
    assert.equal(m.und,total);
    assert.equal(sumPlaces(u),total);
    assert.equal(materialSheetRows(m,Qy().movimientos,Qy().cargos).at(-1).newStock,total);
  };
  const form={name:mat.name,category:mat.category,lote:"Inicial",rows:placesOf(mat),lots:new Map()};
  const save=rows=>api.distribuir(mat,{...form,rows});
  assert.equal((await save([{nombre:"A",und:399}])).ok,false);
  assert.equal((await save([{nombre:"A",und:1},{nombre:"a ",und:399}])).ok,false);
  assert.ok((await save([{nombre:"Yanacotao",und:250},{nombre:"Almacén MINEM",und:150}])).ok);
  check(250,150,400);
  assert.equal(current().traslados.length,1);
  assert.equal((await save(form.rows)).ok,false);
  const outgoing=q=>api.registrarMovimiento(2,"EGRESO",q,"Taller",currentMonth(),"Inicial","Almacén MINEM");
  assert.equal((await outgoing(151)).ok,false);
  check(250,150,400);
  assert.ok((await outgoing(150)).ok);
  check(250,0,250);
  assert.ok((await api.anularMovimiento(Qy().movimientos[0].id)).ok);
  check(250,150,400);
  assert.ok((await api.registrarMovimiento(2,"INGRESO",15,"Compra",currentMonth(),"Pedido","Yanacotao")).ok);
  check(265,150,415);
  const draft={fecha:dy(),motivo:"Prueba",recibe:"Recepción",entrega:"DSAM",observaciones:"",
    items:[{materialId:2,qty:50,ubicacion:"Yanacotao",lote:"Prueba"}]};
  const res=await api.registrarCargo(draft);
  assert.ok(res.ok,res.mensaje);
  check(215,150,365);
  const revised=await api.admin.editarCargo(res.cargo,{...draft,items:[{materialId:2,qty:40,ubicacion:"Almacén MINEM",lote:"Otro"}]});
  assert.ok(revised.ok,revised.mensaje);
  check(265,110,375);
  assert.ok((await api.admin.anularCargo(res.cargo.id)).ok);
  check(265,150,415);
  const basic=start(false);
  const income=basic.movimientos.find(m=>m.type==="INGRESO");
  const lots=new Map([[income.id,{original:income.lote,value:"Modificado"}]]);
  const result=await basic.distribuir(basic.materiales.find(m=>m.id===2),{...form,lote:"Equipo",lots,name:"Cambio no permitido",rows:[]});
  assert.ok(result.ok,result.mensaje);
  assert.equal(current().lote,"Equipo");
  assert.equal(current().name,mat.name);
  assert.equal(Qy().movimientos.find(r=>r.id===income.id).lote,"Modificado");
  check(265,150,415);
  assert.ok((await api.agregarMaterial("Nuevo",xr[0],25,currentMonth(),"Prueba","Sede C")).ok);
  assert.equal(placesOf(Qy().materiales.at(-1))[0].nombre,"Sede C");
  console.log("OK. Panel, ficha, lote para el equipo, altas, distribución, stock insuficiente, ingresos, salidas, edición, anulación y recarga.");
}
vm.runInNewContext([read("cargos.js"),read("ubicaciones.js"),main,"("+pruebas.toString()+")()"].join("\n"),ctx)
  .catch(err=>{console.error(err.stack.slice(0,900));process.exitCode=1});
