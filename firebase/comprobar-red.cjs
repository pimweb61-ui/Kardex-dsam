const fs=require("node:fs");
const html=fs.readFileSync(__dirname+"/public/index.html","utf8");
const modules=fs.readFileSync(__dirname+"/public/"+html.match(/src="(assets\/cargos-[a-f0-9]{16}\.js)"/)[1],"utf8");
const base=modules.match(/https:\/\/www\.gstatic\.com\/firebasejs\/[\d.]+\//)[0];
async function check(name){
 const url=base+"firebase-"+name+".js";
 const response=await fetch(url,{signal:AbortSignal.timeout(18000)});
 if(!response.ok||!response.headers.get("content-type")?.includes("javascript"))throw Error("Revise "+url);
 await response.arrayBuffer();
}
Promise.all(["app","auth","firestore"].map(check)).then(()=>console.log("SDK de Firebase disponible.")).catch(err=>{
 console.error("No se pudo comprobar el SDK de Firebase. "+err.message);
 process.exitCode=1;
});
