/* Vista: renderizado y gestión de formularios. */
(function (global) {
  "use strict";
  const $ = id => document.getElementById(id);
  const escapeHTML = value => String(value ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const moneda = n => new Intl.NumberFormat("es-ES",{style:"currency",currency:"EUR"}).format(Number(n)||0);
  const fecha = value => {
    if (!value) return "—";
    const d = new Date(String(value).replace(" ", "T"));
    return isNaN(d) ? escapeHTML(value) : d.toLocaleString("es-ES",{dateStyle:"medium",timeStyle:"short"});
  };
  const Vista = {
    tablaActual: "clientes",
    modo: "crear",
    idEdicion: null,
    init() {
      $("fechaActual").textContent = new Date().toLocaleDateString("es-ES",{weekday:"long",day:"numeric",month:"long",year:"numeric"});
    },
    mostrarSeccion(nombre) {
      const inicio = nombre === "inicio";
      $("page-inicio").classList.toggle("hidden", !inicio);
      $("page-registros").classList.toggle("hidden", inicio);
      $("breadcrumbActual").textContent = inicio ? "Resumen" : Modelo.config(nombre).titulo;
      document.querySelectorAll(".nav-item[data-section]").forEach(b => b.classList.toggle("active", b.dataset.section === nombre));
      if (!inicio) {
        this.tablaActual = nombre;
        $("sectionTitle").textContent = Modelo.config(nombre).titulo;
        $("sectionDescription").textContent = Modelo.config(nombre).descripcion;
        $("sectionEyebrow").textContent = "GESTIÓN DE " + nombre.toUpperCase();
      }
    },
    renderDashboard() {
      const stats = Modelo.estadisticas();
      $("statClientes").textContent = stats.clientes;
      $("statProveedores").textContent = stats.proveedores;
      $("statProductos").textContent = stats.productos;
      $("statVentas").textContent = stats.ventas;
      const rows = Modelo.ventasRecientes();
      $("ventasRecientes").innerHTML = rows.length ? `<table class="recent-table"><thead><tr><th>CLIENTE</th><th>PRODUCTO</th><th>FECHA</th><th>TOTAL</th></tr></thead><tbody>${rows.map(r=>`<tr><td>${escapeHTML(r.cliente)}</td><td>${escapeHTML(r.producto)} × ${r.cantidad}</td><td>${fecha(r.fecha_venta)}</td><td class="money">${moneda(r.total)}</td></tr>`).join("")}</tbody></table>` : `<div class="empty-state"><p>Aún no hay ventas registradas.</p></div>`;
    },
    renderTabla(termino = "") {
      const cfg = Modelo.config(this.tablaActual);
      const rows = Modelo.listar(this.tablaActual, termino);
      $("tablaHead").innerHTML = `<tr>${cfg.columnas.map(c=>`<th>${escapeHTML(c.label.toUpperCase())}</th>`).join("")}<th>ACCIONES</th></tr>`;
      $("tablaBody").innerHTML = rows.map(row => `<tr>${cfg.columnas.map(c=>{
        let val = row[c.key];
        if (c.key === "precio" || c.key === "precio_unitario" || c.key === "total") val = moneda(val);
        if (c.key === "fecha_venta") val = fecha(val);
        return `<td>${escapeHTML(val ?? "—")}</td>`;
      }).join("")}<td><div class="actions"><button class="action-btn" data-edit="${row.id}" title="Editar">✎ Editar</button><button class="action-btn delete" data-delete="${row.id}" title="Eliminar">⌫ Eliminar</button></div></td></tr>`).join("");
      $("contadorRegistros").textContent = `${rows.length} ${rows.length === 1 ? "registro" : "registros"}`;
      $("estadoVacio").classList.toggle("hidden", rows.length > 0);
      $("tablaHead").parentElement.parentElement.classList.toggle("hidden", rows.length === 0);
    },
    abrirFormulario(tabla, modo, row = null) {
      this.tablaActual = tabla; this.modo = modo; this.idEdicion = row ? row.id : null;
      const cfg = Modelo.config(tabla);
      $("modalTitle").textContent = (modo === "editar" ? "Editar " : "Nuevo ") + cfg.singular;
      $("guardarRegistro").textContent = modo === "editar" ? "Guardar cambios" : "Guardar registro";
      $("formError").classList.add("hidden");
      $("formFields").innerHTML = cfg.campos.map(c => {
        const val = row && row[c.key] != null ? row[c.key] : (c.key === "fecha_venta" ? new Date().toISOString().slice(0,16) : "");
        let control;
        if (c.type === "select") {
          const opts = Modelo.opciones(c.source);
          control = `<select id="campo_${c.key}" name="${c.key}" ${c.required?"required":""}><option value="">Selecciona una opción</option>${opts.map(o=>`<option value="${o.id}" ${String(val)===String(o.id)?"selected":""}>${escapeHTML(o.nombre)}${c.source==="productos"?" (ID "+o.id+")":""}</option>`).join("")}</select>`;
        } else {
          control = `<input id="campo_${c.key}" name="${c.key}" type="${c.type}" value="${escapeHTML(val)}" ${c.required?"required":""} ${c.max?`maxlength="${c.max}"`:""} ${c.min!==undefined?`min="${c.min}"`:""} ${c.step?`step="${c.step}"`:""} ${c.type==="number"?'inputmode="decimal"':""}>`;
        }
        return `<div class="field ${c.type==="select"?"full":""}"><label for="campo_${c.key}">${escapeHTML(c.label)}${c.required?" *":""}</label>${control}</div>`;
      }).join("");
      $("modalBackdrop").classList.remove("hidden");
      setTimeout(()=>{$("formFields").querySelector("input,select")?.focus();},30);
    },
    cerrarFormulario() { $("modalBackdrop").classList.add("hidden"); $("registroForm").reset(); },
    leerFormulario() {
      const cfg = Modelo.config(this.tablaActual), datos = {}, errores = [];
      cfg.campos.forEach(c => {
        const el = $("campo_" + c.key);
        if (!el) return;
        const raw = el.value.trim();
        el.classList.remove("invalid");
        if (c.required && !raw) { errores.push(`El campo «${c.label}» es obligatorio.`); el.classList.add("invalid"); return; }
        if (!raw) { datos[c.key] = null; return; }
        if (c.type === "email" && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(raw)) { errores.push("Introduce un correo electrónico válido."); el.classList.add("invalid"); return; }
        if (c.type === "number") {
          const n = Number(raw);
          if (!Number.isFinite(n) || (c.min !== undefined && n < c.min) || (c.step === "1" && !Number.isInteger(n))) {
            errores.push(`El valor de «${c.label}» no es válido.`); el.classList.add("invalid"); return;
          }
          datos[c.key] = n;
        } else datos[c.key] = raw;
      });
      return {datos, errores};
    },
    mostrarError(mensaje) { $("formError").textContent = mensaje; $("formError").classList.remove("hidden"); },
    toast(mensaje, error = false) {
      const el = document.createElement("div"); el.className = "toast" + (error?" error":""); el.textContent = mensaje;
      $("toastContainer").appendChild(el); setTimeout(()=>el.remove(),3600);
    },
    refrescar() { this.renderDashboard(); if (!$("page-registros").classList.contains("hidden")) this.renderTabla($("buscador").value); }
  };
  global.Vista = Vista;
})(window);
