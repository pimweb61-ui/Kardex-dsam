"use strict";
// El servidor identifica a los tres responsables por UID. El DNI solo se usa en el formulario.
const roleFor = uid => uid === teamIds.renzo ? "superadmin" :
  [teamIds.mario,teamIds.marco].includes(uid) ? "editor" : "usuario";
const canEdit = session => ["superadmin","editor"].includes(session?.rol);
const previewOnly = typeof location==="undefined" || !["kardex-dsam-web.web.app","kardex-dsam-web.firebaseapp.com"].includes(location.hostname);
async function sessionFor(user) {
  const digest=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(user.email?.toLowerCase()||""));
  const emailName=knownEmails[Array.from(new Uint8Array(digest),n=>n.toString(16).padStart(2,"0")).join("")];
  const name = staffNames[user.uid] || emailName;
  if (name!==emailName) return null;
  if (!name) return null;
  return {nombre:name,rol:roleFor(user.uid),uid:user.uid};
}

async function loginAddress(dni) {
  const encoder=new TextEncoder();
  const bytes=value=>Uint8Array.from(atob(value),ch=>ch.charCodeAt(0));
  const material=await crypto.subtle.importKey("raw",encoder.encode(dni.trim()),"PBKDF2",false,["deriveKey"]);
  const key=await crypto.subtle.deriveKey({name:"PBKDF2",iterations:310000,hash:"SHA-256",salt:bytes(directory.salt)},
    material,{name:"AES-GCM",length:256},false,["decrypt"]);
  for (const [nonce,cipher] of directory.accounts) {
    try {
      return new TextDecoder().decode(await crypto.subtle.decrypt({name:"AES-GCM",iv:bytes(nonce)},key,bytes(cipher)));
    } catch {}
  }
  throw Error("Revise el DNI y la contraseña.");
}

async function xy(){
  const sdk="https://www.gstatic.com/firebasejs/13.5.1/";
  const [appMod,authMod,fsMod]=await Promise.all(["app","auth","firestore"].map(x=>import(sdk+"firebase-"+x+".js")));
  const app=appMod.initializeApp(ls,"dsam-kardex");
  const auth=authMod.getAuth(app);
  await auth.authStateReady();
  return {app,auth,db:fsMod.getFirestore(app),authMod,fsMod};
}
let connection;
function Sr(){return connection??=xy().catch(error=>{connection=null;throw error});}
async function pm(dni,password){
  const address=await loginAddress(dni);
  const {auth,authMod}=await Sr();
  try {
    const {user}=await authMod.signInWithEmailAndPassword(auth,address,password);
    if (!await sessionFor(user)) {
      await authMod.signOut(auth);
      throw Error("Acceso no habilitado.");
    }
  } catch(error){throw Error(qo(error,"No se pudo iniciar sesión. Verifique su conexión y sus datos."));}
}
function wy(change) {
  let active=true,stop;
  Sr().then(({auth,authMod})=>{
    if(active)stop=authMod.onAuthStateChanged(auth,async user=>{
      const session=user?await sessionFor(user):null;
      if(active && auth.currentUser===user)change(session);
    });
  }).catch(()=>{if(active){change(null);document.getElementById("sdk-error").hidden=false}});
  return ()=>{active=false;stop?.()};
}
async function Ny(dni){
  if(previewOnly)throw Error("La recuperación está disponible solo en el sitio principal.");
  const address=await loginAddress(dni);
  const {auth,authMod}=await Sr();
  await authMod.sendPasswordResetEmail(auth,address);
  return "su correo registrado";
}

function cloudChanges(previous,next) {
  const changes=[];
  for(const [group,normalize] of [["materiales",vm],["movimientos",Wy],["cargos",Gy]]) {
    const before=new Map(previous[group].map(row=>[row.id,row]));
    const after=new Map(next[group].map(row=>[row.id,row]));
    for(const key of new Set([...before.keys(),...after.keys()])) {
      const old=before.get(key),value=after.get(key);
      if(old===value||JSON.stringify(old)===JSON.stringify(value))continue;
      changes.push({group,key,old,value,normalize});
    }
  }
  return changes;
}
async function commitChanges(db,fs,previous,next) {
  const changes=cloudChanges(previous,next);
  if (changes.length>450) throw Error("La operación modifica demasiados registros a la vez.");
  await fs.runTransaction(db,async tx=>{
    const refs=changes.map(c=>fs.doc(db,yn[c.group],String(c.key)));
    const docs=await Promise.all(refs.map(ref=>tx.get(ref)));
    changes.forEach(({old,normalize},i)=>{
      if(docs[i].exists()!==Boolean(old) || (old && JSON.stringify(normalize(docs[i].data()))!==JSON.stringify(normalize(old)))) {
        throw Error("Otro usuario cambió los datos. Vuelva a abrir el registro.");
      }
    });
    changes.forEach(({old,value},i)=>{
      if(!value)tx.delete(refs[i]);
      else if(!old)tx.set(refs[i],value);
      else {
        const patch=Object.fromEntries(Object.entries(value).filter(([key,v])=>JSON.stringify(v)!==JSON.stringify(old[key])));
        if(Object.keys(patch).length)tx.update(refs[i],patch);
      }
    });
  });
}

async function Xy(setData,setStatus) {
  const {db,fsMod:fs}=await Sr();
  const values={},ready=new Set();
  let closed=false;
  function fail(){if(!closed)setStatus("error")}
  function update(){
    if(closed||ready.size!==4)return;
    if(values.config?.versionBase!==yl){setStatus("desactualizada");return}
    const data=km(values);
    if(!data){fail();return}
    data.materiales.sort((a,b)=>a.id-b.id);
    setData(data);
    setStatus("ok");
  }
  const listeners=Object.keys(yn).map(group=>{
    const config=group==="config";
    const ref=config?fs.doc(db,yn.config,"base"):fs.collection(db,yn[group]);
    return fs.onSnapshot(ref,{includeMetadataChanges:true},snap=>{
      if(closed)return;
      if(snap.metadata.fromCache||snap.metadata.hasPendingWrites){
        ready.delete(group);
        if(snap.metadata.fromCache)setStatus("offline");
        return;
      }
      values[group]=config?snap.data():snap.docs.map(doc=>doc.data());
      ready.add(group);
      update();
    },fail);
  });
  return {
    close(){closed=true;listeners.forEach(stop=>stop())},
    async save(previous,next){
      if(previewOnly)throw Error("Vista previa de solo lectura. No se guardaron cambios.");
      if(ready.size!==4||closed)throw Error("Espere a que termine la sincronización.");
      await commitChanges(db,fs,previous,next);
    }
  };
}
