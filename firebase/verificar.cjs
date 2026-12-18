const fs=require("node:fs"),assert=require("node:assert/strict"),vmNode=require("node:vm");
process.chdir(__dirname);
const read=file=>fs.readFileSync("public/"+file,"utf8");
const html=read("index.html");
const resources=Array.from(html.matchAll(/<script defer src="(assets\/(kardex|cargos|pwa)-([a-f0-9]{16})\.js)"/g));
assert.deepEqual(resources.map(m=>m[2]),["cargos","kardex","pwa"]);
const scripts={};
for(const [,name,key,hash] of resources){
 const data=read(name);
 assert.equal(require("node:crypto").createHash("sha256").update(data).digest("hex").slice(0,16),hash);
 assert.ok(read("sw.js").includes(name));
 new vmNode.Script(data);
 scripts[key]=data;
}
new vmNode.Script(read("sw.js"));
const code=scripts.kardex;
assert.ok(!code.includes("import.meta")&&!html.includes("index-TwvF_rLQ.js"));
const ctx={assert,crypto,TextEncoder,TextDecoder,atob,ReadableStream,console,setTimeout,clearTimeout};
const settings=require("./datos.private.json");
ctx.staff=settings.equipo;
ctx.indices=settings.indices;
ctx.materialCount=settings.catalogo.length;
const rules=fs.readFileSync("firestore.rules","utf8");
for(const person of ctx.staff) {
 assert.ok(!code.includes(person.dni)&&!scripts.cargos.includes(person.dni));
 assert.ok(rules.includes(person.correo.toLowerCase()));
}
ctx.rules=rules;
const manifest=JSON.parse(read("manifest.webmanifest"));
for(const icon of manifest.icons){
 const b=fs.readFileSync("public/"+icon.src);
 assert.equal(b.readUInt32BE(16)+"x"+b.readUInt32BE(20),icon.sizes);
}
assert.equal(manifest.display,"standalone");
assert.ok(!code.includes("sampleState"));
assert.ok(read("index.html").includes('manifest.webmanifest'));
for(const path of read('sw.js').match(/"\.\/[^"]*"/g))assert.ok(fs.existsSync("public/"+JSON.parse(path)));
async function tests(){
 const build=(component,props={})=>h1(R.createElement(component,props));
 assert.ok(yt);
 assert.equal(ls.projectId,"kardex-dsam-web");
 assert.match(build($y),/Iniciar Sesión/);
 assert.match(build(S1),/Cargando/);
 const data=wm();
 assert.equal(data.materiales.length,materialCount);
 assert.equal(Qy().materiales.length,0);
 for(const [index,uid,rol] of [[indices.renzo,teamIds.renzo,"superadmin"],[indices.mario,teamIds.mario,"editor"],[indices.marco,teamIds.marco,"editor"]]){
   const email=await loginAddress(staff[index].dni);
   assert.equal(email,staff[index].correo);
   const sesion=await sessionFor({uid,email});
   assert.equal(sesion.rol,rol);
   assert.ok(canEdit(sesion));
   assert.ok(rules.includes(uid));
   const html=build(Uy,{...data,sesion,owner:rol==="superadmin",estadoNube:"conectado"});
   assert.equal(html.includes("Restablecer con Datos"),rol==="superadmin");
   assert.equal(html.includes("Importar Respaldo"),rol==="superadmin");
   assert.ok(html.includes("Ajustar Saldo"));
   assert.match(build(By,{sesion,conCuentas:true}),/Administración/);
 }
 assert.equal(await sessionFor({uid:teamIds.marco,email:staff[indices.mario].correo}),null);
 assert.equal(canEdit(await sessionFor({uid:"other",email:staff.find((_,i)=>!Object.values(indices).includes(i)).correo})),false);
 const mat=data.materiales[0];
 const move={id:"mov-1",materialId:mat.id,materialName:mat.name,type:"INGRESO",qty:10,note:"Ingreso",timestamp:125,dateStr:"1/1/2026",prevStock:mat.und,newStock:mat.und+10};
 mat.und+=10;
 data.movimientos=[move];
 const revised=reviseOperation(data,move,{qty:15,note:"Corrección"});
 assert.equal(revised.materiales[0].und,mat.und+5);
 assert.match(build(OperationEditor,{row:move}),/Guardar cambios/);
 assert.match(build(ry,{movimientos:[move],esAdmin:true}),/Editar/);
 assert.doesNotMatch(build(ry,{movimientos:[move],esAdmin:false}),/Editar|Anular/);
 const writes=[];
 let conflict=false;
 const tx={
   get:async ref=>({exists:()=>true,data:()=>ref.includes("materiales/")?{...mat,und:mat.und+(conflict?1:0)}:move}),
   update:(ref,body)=>writes.push([ref,body])
 };
 const fake={doc:(db,group,key)=>group+"/"+key,runTransaction:(db,fn)=>fn(tx)};
 await commitChanges({},fake,data,revised);
 assert.equal(writes.length,2);
 conflict=true;
 await assert.rejects(commitChanges({},fake,data,revised),/Otro usuario/);
 assert.equal(writes.length,2);
 const entry={materialId:mat.id,qty:2,lote:"Año 2026",materialName:mat.name};
 const cargo={id:"CARGO-DSAM-2026-0002",fecha:"02/01/2026",motivo:"Prueba",anio:2026,numero:2,entrega:"A",recibe:"B",timestamp:200,items:[entry],observaciones:"",movimientoIds:["mov-2"],estado:"EMITIDO"};
 data.cargos=[cargo];
 mat.und-=2;
 data.movimientos.unshift({...move,id:"mov-2",timestamp:200,cargoId:cargo.id,type:"EGRESO",qty:2,prevStock:mat.und+2,newStock:mat.und});
 const result=reviseCargo(data,cargo,{...cargo,fecha:"2026-01-02",items:[{...entry,qty:4}],detalleDpm:["3 afiches"]});
 assert.equal(result.materiales[0].und,mat.und-2);
 assert.equal(cloudChanges(data,result).length,3);
 assert.match(build(fy,{...data,cargo}),/Materiales entregados por DPM/);
 assert.match(build(by,{...data,esAdmin:true}),/Anular/);
 assert.doesNotMatch(build(by,{...data,esAdmin:false}),/Editar|Anular/);
 console.log("OK. PWA, inicio de sesión simulado, roles, saldos, cargos, movimientos y conflicto concurrente.");
}
const main=code.slice(code.indexOf("})();")+5,code.lastIndexOf("lm(document.getElementById"));
try {
 vmNode.runInNewContext(scripts.cargos+"\n"+main+"\n("+tests.toString()+")()",ctx).catch(error=>{console.error(error.name,error.stack.split("\n").filter(l=>l.trim().startsWith("at ")).slice(0,3));process.exitCode=1});
} catch(error){ console.error(error.name,error.message.slice(0,160));process.exitCode=1 }
