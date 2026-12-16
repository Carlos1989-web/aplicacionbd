/* Controlador: coordina eventos, modelo y vista. */
(function (global) {
  "use strict";
  const $ = id => document.getElementById(id);
  const Controlador = {
    async init() {
      document.querySelectorAll(".nav-item[data-section]").forEach(btn => btn.addEventListener("click",()=>this.navegar(btn.dataset.section)));
      document.querySelectorAll("[data-go]").forEach(btn=>btn.addEventListener("click",()=>this.navegar(btn.dataset.go)));
      document.querySelectorAll("[data-new]").forEach(btn=>btn.addEventListener("click",()=>this.nuevo(btn.dataset.new)));
      $("nuevoRegistro").addEventListener("click",()=>this.nuevo(Vista.tablaActual));
      $("crearDesdeVacio").addEventListener("click",()=>this.nuevo(Vista.tablaActual));
      $("buscador").addEventListener("input",e=>Vista.renderTabla(e.target.value));
      $("tablaBody").addEventListener("click",e=>{
        const edit=e.target.closest("[data-edit]"), del=e.target.closest("[data-delete]");
        if(edit) this.editar(Vista.tablaActual,Number(edit.dataset.edit));
        if(del) this.eliminar(Vista.tablaActual,Number(del.dataset.delete));
      });
      $("registroForm").addEventListener("submit",e=>{e.preventDefault();this.guardar();});
      ["cerrarModal","cancelarModal"].forEach(id=>$(id).addEventListener("click",()=>Vista.cerrarFormulario()));
      $("modalBackdrop").addEventListener("click",e=>{if(e.target===$("modalBackdrop"))Vista.cerrarFormulario();});
      $("exportarBtn").addEventListener("click",()=>DatabaseLocal.exportar().catch(e=>Vista.toast(e.message,true)));
      $("importarArchivo").addEventListener("change",e=>this.importar(e));
      $("menuToggle").addEventListener("click",()=>$("sidebar").classList.toggle("open"));
      document.addEventListener("keydown",e=>{if(e.key==="Escape")Vista.cerrarFormulario();});
    },
    navegar(nombre) {
      Vista.mostrarSeccion(nombre);
      if(nombre!=="inicio") { $("buscador").value=""; Vista.renderTabla(); }
      $("sidebar").classList.remove("open");
    },
    nuevo(tabla) {
      const cfg=Modelo.config(tabla);
      if(cfg.campos.some(c=>c.type==="select") && cfg.campos.some(c=>c.type==="select" && Modelo.opciones(c.source).length===0)) {
        Vista.toast("Antes debes crear los registros relacionados necesarios.",true);
        return;
      }
      Vista.mostrarSeccion(tabla); this.navegar(tabla); Vista.abrirFormulario(tabla,"crear");
    },
    editar(tabla,id) {
      const row=Modelo.obtener(tabla,id);
      if(!row) return Vista.toast("No se encontró el registro.",true);
      Vista.abrirFormulario(tabla,"editar",row);
    },
    async guardar() {
      const {datos,errores}=Vista.leerFormulario();
      if(errores.length){Vista.mostrarError(errores[0]);return;}
      try {
        if(Vista.modo==="editar") await Modelo.actualizar(Vista.tablaActual,Vista.idEdicion,datos);
        else await Modelo.crear(Vista.tablaActual,datos);
        const mensaje=Vista.modo==="editar"?"Registro actualizado correctamente.":"Registro creado correctamente.";
        Vista.cerrarFormulario(); Vista.refrescar(); Vista.toast(mensaje);
      } catch(e) { Vista.mostrarError(this.mensajeError(e)); }
    },
    async eliminar(tabla,id) {
      if(!confirm("¿Seguro que deseas eliminar este registro? Esta acción no se puede deshacer.")) return;
      try { await Modelo.eliminar(tabla,id); Vista.refrescar(); Vista.toast("Registro eliminado correctamente."); }
      catch(e) { Vista.toast(this.mensajeError(e),true); }
    },
    mensajeError(e) {
      const msg=String(e.message||e);
      if(/UNIQUE constraint failed/i.test(msg)) return "Ese correo electrónico ya está registrado. Utiliza otro.";
      if(/FOREIGN KEY constraint failed/i.test(msg)) return "No se puede completar la operación porque este registro está relacionado con otros datos. Elimina o modifica primero los registros dependientes.";
      if(/CHECK constraint failed/i.test(msg)) return "El valor introducido incumple una restricción de la base de datos.";
      if(/NOT NULL constraint failed/i.test(msg)) return "Falta completar un campo obligatorio.";
      return "No se pudo guardar la operación: "+msg;
    },
    async importar(evento) {
      const file=evento.target.files[0]; if(!file)return;
      if(!confirm("La importación reemplazará los datos actuales. ¿Deseas continuar?")){evento.target.value="";return;}
      try {
        await DatabaseLocal.importar(await file.arrayBuffer());
        Vista.refrescar(); Vista.toast("Base de datos importada correctamente.");
        this.navegar("inicio");
      } catch(e) { Vista.toast(this.mensajeError(e),true); }
      finally { evento.target.value=""; }
    }
  };
  global.Controlador=Controlador;
})(window);
