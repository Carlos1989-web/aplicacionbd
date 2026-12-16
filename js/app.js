/* Punto de entrada de la aplicación. */
(async function () {
  "use strict";
  try {
    await DatabaseLocal.init();
    await Modelo.init(DatabaseLocal);
    Vista.init();
    await Controlador.init();
    Vista.renderDashboard();
  } catch (error) {
    document.body.innerHTML = `<main style="max-width:680px;margin:10vh auto;padding:28px;font:14px Arial;color:#24324a"><h1>No se pudo iniciar la aplicación</h1><p>${String(error.message||error).replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]))}</p><p>Comprueba la conexión a Internet para cargar sql.js desde la CDN y vuelve a abrir <b>index.html</b> en Chrome o Edge.</p></main>`;
  }
})();
