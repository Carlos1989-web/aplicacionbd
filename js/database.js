/* Capa de persistencia: sql.js + IndexedDB. No requiere servidor local. */
(function (global) {
  "use strict";
  const DB_NAME = "gestion_comercial_storage";
  const STORE = "archivos";
  const KEY = "base_sqlite";
  const CDN_WASM = "https://cdnjs.cloudflare.com/ajax/libs/sql.js/1.10.3/";

  function abrirIndexedDB() {
    return new Promise((resolve, reject) => {
      const request = indexedDB.open(DB_NAME, 1);
      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE);
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error || new Error("No se pudo abrir IndexedDB."));
    });
  }

  async function leerArchivo() {
    const db = await abrirIndexedDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE, "readonly");
      const req = tx.objectStore(STORE).get(KEY);
      req.onsuccess = () => { resolve(req.result || null); db.close(); };
      req.onerror = () => { reject(req.error); db.close(); };
    });
  }

  async function guardarArchivo(bytes) {
    const db = await abrirIndexedDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE, "readwrite");
      tx.objectStore(STORE).put(bytes, KEY);
      tx.oncomplete = () => { db.close(); resolve(); };
      tx.onerror = () => { db.close(); reject(tx.error || new Error("No se pudo guardar la base de datos.")); };
      tx.onabort = () => { db.close(); reject(tx.error || new Error("Se canceló el guardado.")); };
    });
  }

  const Database = {
    db: null,
    SQL: null,
    async init() {
      if (!global.initSqlJs) throw new Error("No se pudo cargar sql.js. Comprueba tu conexión a Internet y vuelve a abrir index.html.");
      this.SQL = await global.initSqlJs({ locateFile: file => CDN_WASM + file });
      const stored = await leerArchivo();
      this.db = stored ? new this.SQL.Database(new Uint8Array(stored)) : new this.SQL.Database();
      this.db.run("PRAGMA foreign_keys = ON;");
      this.db.run("PRAGMA busy_timeout = 5000;");
      return this;
    },
    async persistir() {
      if (!this.db) throw new Error("La base de datos no está inicializada.");
      await guardarArchivo(this.db.export());
    },
    ejecutar(sql, params = []) {
      this.db.run("PRAGMA foreign_keys = ON;");
      this.db.run(sql, params);
    },
    consultar(sql, params = []) {
      this.db.run("PRAGMA foreign_keys = ON;");
      const stmt = this.db.prepare(sql);
      try {
        stmt.bind(params);
        const rows = [];
        while (stmt.step()) rows.push(stmt.getAsObject());
        return rows;
      } finally { stmt.free(); }
    },
    async importar(buffer) {
      const nueva = new this.SQL.Database(new Uint8Array(buffer));
      nueva.run("PRAGMA foreign_keys = ON;");
      const integridad = nueva.exec("PRAGMA integrity_check;");
      if (!integridad.length || integridad[0].values[0][0] !== "ok") {
        nueva.close();
        throw new Error("El archivo seleccionado no parece ser una base de datos SQLite válida.");
      }
      const fk = nueva.exec("PRAGMA foreign_key_check;");
      if (fk.length && fk[0].values.length) {
        nueva.close();
        throw new Error("La base de datos contiene relaciones con referencias no válidas.");
      }
      const anterior = this.db;
      this.db = nueva;
      try { await this.persistir(); anterior.close(); }
      catch (e) { this.db.close(); this.db = anterior; throw e; }
    },
    async exportar() {
      const bytes = this.db.export();
      const blob = new Blob([bytes], { type: "application/vnd.sqlite3" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url; a.download = "gestion_comercial_" + new Date().toISOString().slice(0,10) + ".sqlite";
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    }
  };
  global.DatabaseLocal = Database;
})(window);
