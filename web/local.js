"use strict";

document.getElementById("back").onclick = () => document.getElementById("receipt").close();
document.getElementById("print").onclick = () => window.print();

const installBar = document.getElementById("pwa-bar");
window.addEventListener("beforeinstallprompt", event => {
  event.preventDefault();
  installBar.hidden = false;
  document.getElementById("install-kardex").onclick = async () => {
    installBar.hidden = true;
    await event.prompt();
  };
});
window.addEventListener("appinstalled", () => { installBar.hidden = true; });
if ("serviceWorker" in navigator && window.isSecureContext) {
  navigator.serviceWorker.register("./sw.js").catch(error => console.warn(error.message));
}
