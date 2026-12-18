const crypto=require("node:crypto");
const fs=require("node:fs");
const {ids,equipo:staff,indices}=require("./datos.private.json");
const roles=["renzo","mario","marco"];
if(roles.some(key=>!ids[key]||!staff[indices[key]]?.nombre) ||
    new Set(roles.map(key=>ids[key])).size!==3 || new Set(roles.map(key=>indices[key])).size!==3 ||
    staff.some(p=>!/^\d{8}$/.test(p.dni)||!p.correo||!p.nombre) ||
    new Set(staff.map(p=>p.dni)).size!==staff.length ||
    new Set(staff.map(p=>p.correo.toLowerCase())).size!==staff.length)throw Error("Revise el equipo.");
const salt=crypto.randomBytes(16);
const accounts=staff.map(person=>{
  const key=crypto.pbkdf2Sync(person.dni,salt,310000,32,"sha256");
  const iv=crypto.randomBytes(12);
  const aes=crypto.createCipheriv("aes-256-gcm",key,iv);
  return [iv.toString("base64"),Buffer.concat([aes.update(person.correo,"utf8"),aes.final(),aes.getAuthTag()]).toString("base64")];
});
const names=Object.fromEntries(Object.entries(ids).map(([name,uid])=>[uid,staff[indices[name]].nombre]));
let rules=fs.readFileSync("reglas.template","utf8").replace("__EMAILS__", JSON.stringify(staff.map(p=>p.correo.toLowerCase()),null,8));
for(const [name,uid] of Object.entries(ids))rules=rules.replaceAll("__"+name.toUpperCase()+"__",uid);
fs.writeFileSync("firestore.rules",rules);
const dir={salt:salt.toString("base64"),accounts};
const allNames=staff.map(p=>p.nombre);
const known=Object.fromEntries(staff.map(p=>[crypto.createHash("sha256").update(p.correo.toLowerCase()).digest("hex"),p.nombre]));
process.stdout.write("const teamIds="+JSON.stringify(ids)+",staffNames="+JSON.stringify(names)+",directory="+JSON.stringify(dir)+",recipients="+JSON.stringify(allNames)+",knownEmails="+JSON.stringify(known)+";\n");
