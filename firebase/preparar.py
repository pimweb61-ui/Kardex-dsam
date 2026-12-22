from pathlib import Path
import os, json, subprocess, shutil, re
os.chdir(Path(__file__).resolve().parent)
web=Path('../web')
out=Path('public')
out.mkdir(exist_ok=True)
(out/'assets').mkdir(exist_ok=True)
bundle='assets/index-TwvF_rLQ.js'
def read(path): return Path(path).read_text('utf8')
def emit(name,code): (out/name).write_bytes(code.encode('utf8'))
datos=json.loads(read('datos.private.json'))
def literal(value):return json.dumps(value,ensure_ascii=False,separators=(',',':'))
s=read(web/bundle)
def cut(start,end,new):
    global s
    i=s.index(start)
    s=s[:i]+new+s[s.index(end,i):]
def sub(old,new):
    global s
    assert s.count(old)==1,(old,s.count(old))
    s=s.replace(old,new)
directory=subprocess.check_output(['node','directorio.cjs']).decode('utf8')
firebase=read('sesion.fragment.js').rstrip().replace('__CONFIG_WEB__',literal(datos['firebase']))
cut('const yt=false','function _y(',firebase)
sender=datos['equipo'][datos['indices']['mario']]['nombre']
cut('const sm="Almacén DSAM"',',sy="CARGO-DSAM"','const sm='+literal(sender)+',ay=recipients.filter(n=>n!==sm).sort((a,b)=>a.localeCompare(b,"es"))')
cut('const My="Prueba local"','function hm(','const My="inventario-base.xlsx",Py="inventario-base.xlsx#14212#25",Ay='+literal(datos['catalogo'])+',mu={fuente:My,version:Py,materiales:Ay},yl=mu.version,Dy=mu.fuente;')
cut('const Sm="minem_dsam_local_ubicaciones_v2"','function km(','const wm=()=>({materiales:hm(),movimientos:[],cargos:[]});')
cut('function Qy(','function Ji(','function Qy(){return {materiales:[],movimientos:[],cargos:[]}}')
cut('const Xy=async()=>null;', 'const Yy=', '')
cut('function S1(){','{toast:o,notificar:i}', 'function S1(){const[e,t]=R.useState(null),[n,r]=R.useState(false),l=canEdit(e),owner=e?.rol==="superadmin",')
sub('h=R.useRef(null);const g=R.useCallback','h=R.useRef(null);R.useEffect(()=>wy(k=>{t(k);r(true)}),[]);const g=R.useCallback')
sub('V=async()=>{v("dashboard")}','V=async()=>{await ky();t(null);v("dashboard")}')
cut('function By(e)','function Vy(',read('barra.fragment.js').rstrip())
sub('n=((r=e.sesion)==null?void 0:r.rol)==="superadmin"','n=canEdit(e.sesion)')
sub('n?"Super Admin":"Usuario"','e.sesion.rol==="superadmin"?"Super Admin":n?"Editor":"Usuario"')
sub('children:"Perfil de demostración"','children:e.sesion.rol==="superadmin"?"Super Administrador":"Editor de inventario"')
sub('function Jy(e,t,n,r){','function Jy(e,t,n,r,owner){')
sub('yt&&e!==null),{materiales:u','yt&&e!==null,owner),{materiales:u')
cut('w=R.useCallback(A=>{x.current=A,Ky(A)',',h=R.useCallback(async(A,M,B,Q,mes=', '''
w=R.useCallback(value=>{x.current=value;o(value)},[]),saving=R.useRef(false);
R.useEffect(()=>{
 if(!r)return;
 let active=true;
 Xy(value=>{if(active)w(value)},status=>{if(active){d(status);a(status==="ok"?"conectado":"error")}})
 .then(channel=>{if(active)S.current=channel;else channel.close()})
 .catch(()=>{if(active){a("error");d("error")}});
 return ()=>{active=false;S.current?.close();S.current=null};
},[r,w]);
const m=R.useCallback(async(next,kind,msg)=>{
 if(!S.current||f.current!=="ok")return K("Espere a que se confirme la conexión a Firebase.");
 if(kind==="todo"&&!owner)return Pr;
 if(saving.current)return K("Hay otra operación en curso.");
 saving.current=true;
 try{
  const previous=x.current;
  await S.current.save(previous,syncPlaces(previous,next,kind));
  return Yy(msg)
 }catch(err){
  return K(err.code?"Firebase no confirmó el cambio. Revise los permisos y la conexión.":err.message)
 }finally{saving.current=false}
},[owner])''')
sub('E=R.useCallback(async A=>{if(!e)return Pr;', 'E=R.useCallback(async A=>{if(!owner)return Pr;')
sub('j=R.useCallback(async(A,M)=>e?m(A,"todo",M):Pr,[m,e])','j=R.useCallback(async(A,M)=>owner?m(A,"todo",M):Pr,[m,owner])')
sub('if(!e&&((O=z[0])==null?void 0:O.id)!==Q.id)','if(!e)')
sub('admin:{editarCargo:', '''admin:{
 editarMovimiento:async(row,form)=>{
  if(!e)return Pr;
  try{return await m(reviseOperation(x.current,row,form),"editar","Movimiento actualizado.")}
  catch(error){return K(error.message)}
 },
 anularAlta:async row=>{
  if(!e)return Pr;
  const data=x.current,mat=data.materiales.find(item=>item.id===row.materialId);
  if(!mat?.alta||mat.alta.anulada||mat.baseUnd!==row.qty)return K("Revise el alta seleccionada.");
  if(data.movimientos.some(m=>m.materialId===mat.id))return K("Anule primero los movimientos relacionados con este material.");
  const item={...mat,baseUnd:0,und:0,alta:{...mat.alta,anulada:true,original:mat.baseUnd}};
  return m({...data,materiales:Mr(data.materiales,item)},"editar","Se anuló el saldo inicial. Se conserva el registro del material.");
 },
 editarCargo:''')
sub('alta:{timestamp:t.alta.timestamp','alta:{anulada:!!t.alta.anulada,original:Number(t.alta.original)||0,timestamp:t.alta.timestamp')
sub('return await m(updated,"local"', 'return await m(updated,"editar"')
sub('if(!Number.isSafeInteger(M.baseUnd)||M.baseUnd<0)', 'if(B.find(row=>row.id===A)?.alta?.anulada&&M.baseUnd!==0)return K("El alta se anuló. Registre un ingreso.");if(!Number.isSafeInteger(M.baseUnd)||M.baseUnd<0)')
sub('s.jsx("button",{type:"button",className:"btn btn-outline",onClick:()=>{var r;return(r=t.current)', 'e.owner&&s.jsx("button",{type:"button",className:"btn btn-outline",onClick:()=>{var r;return(r=t.current)')
sub('s.jsx("button",{type:"button",className:"btn btn-danger",onClick:e.onRestablecer','e.owner&&s.jsx("button",{type:"button",className:"btn btn-danger",onClick:e.onRestablecer')
sub('s.jsx("button",{type:"button",className:"btn btn-salida btn-row",onClick:()=>e.onEliminar(r)', 'r.alta&&!r.alta.anulada&&s.jsx("button",{type:"button",className:"btn btn-salida btn-row",onClick:()=>e.onAnularAlta(r),children:"Anular alta"}),e.owner&&s.jsx("button",{type:"button",className:"btn btn-salida btn-row",onClick:()=>e.onEliminar(r)')
sub('s.jsx(Uy,{sesion:e,','s.jsx(Uy,{sesion:e,owner,onAnularAlta:mat=>m({tipo:"anularAlta",row:{materialId:mat.id,qty:mat.baseUnd}}),')
sub('esAdmin:r,verCargo})','esAdmin:r,verCargo,abrir})')
cut('children:opening?"—":d.cargoId?', '})]},d.id)', 'children:s.jsx(LedgerActions,{row:d,editor:r,open:abrir,view:verCargo})')
sub('s.jsx(ry,{movimientos:ledger,','''s.jsx(ry,{movimientos:ledger,abrir:(row,cancel)=>{
 if(!l)return;
 if(row.cargoId){
   const cargo=d.find(item=>item.id===row.cargoId);
   if(!cargo)return i(K("No se encontró el cargo."));
   return m({tipo:cancel?"anularCargo":"cargo",cargo})
 }
 if(row.type==="ALTA")return m({tipo:cancel?"anularAlta":"editar",material:u.find(item=>item.id===row.materialId),row});
 m({tipo:cancel?"anularMov":"editarMov",row})
},''')
sub('(w==null?void 0:w.tipo)==="operacion"&&','''
w?.tipo==="contrasena"&&s.jsx(Iy,{onClose:g,onListo:i}),
w?.tipo==="editarMov"&&s.jsx(OperationEditor,{row:w.row,save:y(f.editarMovimiento),close:g}),
w?.tipo==="anularMov"&&s.jsx(Tr,{titulo:"Anular movimiento",palabra:"ANULAR",textoBoton:"Anular",onClose:g,onConfirmar:()=>I(w.row.id),children:"Se recalcularán los saldos de "+w.row.materialName+" por "+w.row.qty+" UND."}),
w?.tipo==="anularAlta"&&s.jsx(Tr,{titulo:"Anular saldo inicial",palabra:"ANULAR",textoBoton:"Anular alta",onClose:g,onConfirmar:()=>y(f.anularAlta)(w.row),children:"Se retirarán "+w.row.qty+" UND de saldo inicial y se conservará el material. Requiere que no queden movimientos asociados."}),
(w==null?void 0:w.tipo)==="operacion"&&''')
cut('yt&&a.estadoBase==="desactualizada"','N==="dashboard"&&','''a.estadoBase!=="ok"&&s.jsx("div",{className:"aviso-base",role:"status",children:a.estadoBase==="verificando"?"Consultando Firebase…":a.estadoBase==="desactualizada"?"Revise la versión de la base de datos. Se bloqueó la escritura.":"Sin sincronización con Firebase. No se pueden guardar cambios. Verifique la conexión y los permisos."}),''')
sub('async function Ey(e,t){','async function Ey(e,t){if(previewOnly)throw Error("Cambie la contraseña desde el sitio principal.");')
sub('s.jsx(InstitutionHeader,{}),','s.jsx(InstitutionHeader,{}),previewOnly&&s.jsx("div",{className:"aviso-base",children:"Vista previa de solo lectura · Datos reales de Firebase. Los cambios no se guardan."}),')
sub('s.jsx("p",{className:"login-sub",children:u?', 'previewOnly&&s.jsx("p",{className:"login-sub",children:"Vista previa de solo lectura"}),s.jsx("p",{className:"login-sub",children:u?')
assert all(t not in s for t in ['sampleState','sampleMaterials','Prueba local','import.meta','minem_dsam_local'])
helpers=read(web/'cargos.js')+'\n'+read(web/'ubicaciones.js')
helpers=helpers[:helpers.index('function sampleMaterials')]+helpers[helpers.index('function validMonth'):]
helpers=helpers.replace("Prueba local · DSAM","Inventario DSAM").replace('"Prueba local"','"DSAM"')
helpers=helpers.replace('note:"Alta de material · saldo inicial"', 'note:mat.alta.anulada?"Alta anulada · "+mat.alta.original+" UND":"Alta de material · saldo inicial"')
helpers=helpers.replace('if (mat.lote || mat.mes)', 'if (!mat.alta?.anulada && (mat.lote || mat.mes))')
helpers=helpers.replace('if (original !== opened)', 'if (JSON.stringify(Gy(original)) !== JSON.stringify(Gy(opened)))')
emit('cargos.js',directory+helpers+'\n'+read('conexion.js')+'\n\n'+read('operaciones.js')+'\n')
emit(bundle,s)
for name in ['minem.css','assets/index-C8J_cIw9.css','assets/logo-minem-BHp7IO90.png','icon-192.png','icon-512.png','local.js']:
    shutil.copyfile(web/name,out/name)
manifest=json.loads(read(web/'manifest.webmanifest'))
manifest.update(name='Kardex de Inventario DSAM',short_name='Kardex DSAM',description='Inventario, libro de movimientos y cargos de salida de materiales DSAM.')
emit('manifest.webmanifest',json.dumps(manifest,ensure_ascii=False,indent=2))
html=read(web/'index.html').replace(' · Local','').replace("connect-src 'none';", "script-src 'self' https://www.gstatic.com; connect-src 'self' https://*.googleapis.com https://www.gstatic.com wss://*.googleapis.com; frame-src https://kardex-dsam-web.firebaseapp.com;")
html=html.replace('<div id="root">','<div id="sdk-error" hidden role="alert">No se pudo conectar con Firebase. Verifique su conexión y recargue la página.</div><div id="root">')
emit('index.html',html.replace('  <script defer src="ubicaciones.js"></script>', ''))
emit('sw.js',read(web/'sw.js').replace('"./ubicaciones.js", ', '').replace('dsam-preview-v3','kardex-dsam-20261218-1').replace('caches.delete("dsam-preview-v2").then(()=>self.clients.claim())','self.clients.claim()'))
for name in [bundle,'cargos.js','local.js','sw.js']:
    subprocess.run(['node','--check',str(out/name)],check=True)
from versionar import versionar
versionar(out)
preview=web/'verificar-pwa'
shutil.copytree(out,preview,dirs_exist_ok=True)
print('Versión de Firebase preparada. No se ha publicado.')
