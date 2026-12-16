/* Modelo: esquema SQLite y operaciones CRUD de las cuatro entidades. */
(function (global) {
  "use strict";
  const esquema = `
    CREATE TABLE IF NOT EXISTS clientes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      nombre TEXT NOT NULL,
      correo_electronico TEXT NOT NULL UNIQUE,
      telefono TEXT
    );
    CREATE TABLE IF NOT EXISTS proveedores (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      nombre TEXT NOT NULL,
      telefono TEXT
    );
    CREATE TABLE IF NOT EXISTS productos (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      nombre TEXT NOT NULL,
      precio NUMERIC(10,2) NOT NULL CHECK (precio >= 0),
      unidades_disponibles INTEGER NOT NULL CHECK (unidades_disponibles >= 0),
      proveedor_id INTEGER NOT NULL,
      FOREIGN KEY (proveedor_id) REFERENCES proveedores(id) ON DELETE RESTRICT
    );
    CREATE TABLE IF NOT EXISTS ventas (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      fecha_venta TEXT NOT NULL,
      cliente_id INTEGER NOT NULL,
      producto_id INTEGER NOT NULL,
      cantidad INTEGER NOT NULL CHECK (cantidad > 0),
      precio_unitario NUMERIC(10,2) NOT NULL CHECK (precio_unitario >= 0),
      FOREIGN KEY (cliente_id) REFERENCES clientes(id) ON DELETE RESTRICT,
      FOREIGN KEY (producto_id) REFERENCES productos(id) ON DELETE RESTRICT
    );`;
  const definiciones = {
    clientes: {
      singular: "cliente", titulo: "Clientes", descripcion: "Administra la información y los datos de contacto de tus clientes.",
      columnas: [{key:"id",label:"ID"},{key:"nombre",label:"Nombre"},{key:"correo_electronico",label:"Correo electrónico"},{key:"telefono",label:"Teléfono"}],
      campos: [{key:"nombre",label:"Nombre completo",type:"text",required:true,max:160},{key:"correo_electronico",label:"Correo electrónico",type:"email",required:true,max:254},{key:"telefono",label:"Teléfono",type:"tel",max:40}]
    },
    proveedores: {
      singular: "proveedor", titulo: "Proveedores", descripcion: "Gestiona tus proveedores y sus datos de contacto.",
      columnas: [{key:"id",label:"ID"},{key:"nombre",label:"Nombre"},{key:"telefono",label:"Teléfono"}],
      campos: [{key:"nombre",label:"Nombre del proveedor",type:"text",required:true,max:160},{key:"telefono",label:"Teléfono",type:"tel",max:40}]
    },
    productos: {
      singular: "producto", titulo: "Productos", descripcion: "Controla el catálogo, los precios y las unidades disponibles.",
      columnas: [{key:"id",label:"ID"},{key:"nombre",label:"Producto"},{key:"precio",label:"Precio"},{key:"unidades_disponibles",label:"Unidades"},{key:"proveedor_nombre",label:"Proveedor"}],
      campos: [{key:"nombre",label:"Nombre del producto",type:"text",required:true,max:160},{key:"precio",label:"Precio unitario (€)",type:"number",required:true,min:0,step:"0.01"},{key:"unidades_disponibles",label:"Unidades disponibles",type:"number",required:true,min:0,step:"1"},{key:"proveedor_id",label:"Proveedor",type:"select",required:true,source:"proveedores"}]
    },
    ventas: {
      singular: "venta", titulo: "Ventas", descripcion: "Registra operaciones y consulta el historial de ventas.",
      columnas: [{key:"id",label:"ID"},{key:"fecha_venta",label:"Fecha"},{key:"cliente_nombre",label:"Cliente"},{key:"producto_nombre",label:"Producto"},{key:"cantidad",label:"Cantidad"},{key:"precio_unitario",label:"Precio unitario"},{key:"total",label:"Total"}],
      campos: [{key:"fecha_venta",label:"Fecha y hora de venta",type:"datetime-local",required:true},{key:"cliente_id",label:"Cliente",type:"select",required:true,source:"clientes"},{key:"producto_id",label:"Producto",type:"select",required:true,source:"productos"},{key:"cantidad",label:"Cantidad",type:"number",required:true,min:1,step:"1"},{key:"precio_unitario",label:"Precio unitario (€)",type:"number",required:true,min:0,step:"0.01"}]
    }
  };
  const consultas = {
    clientes: "SELECT id,nombre,correo_electronico,telefono FROM clientes",
    proveedores: "SELECT id,nombre,telefono FROM proveedores",
    productos: "SELECT p.id,p.nombre,p.precio,p.unidades_disponibles,p.proveedor_id,pr.nombre AS proveedor_nombre FROM productos p JOIN proveedores pr ON pr.id=p.proveedor_id",
    ventas: "SELECT v.id,v.fecha_venta,v.cliente_id,v.producto_id,v.cantidad,v.precio_unitario,c.nombre AS cliente_nombre,p.nombre AS producto_nombre,ROUND(v.cantidad*v.precio_unitario,2) AS total FROM ventas v JOIN clientes c ON c.id=v.cliente_id JOIN productos p ON p.id=v.producto_id"
  };
  const Modelo = {
    db: null,
    async init(database) {
      this.db = database;
      // db.run() de sql.js prepara una sola sentencia. El esquema contiene
      // varias instrucciones CREATE TABLE, por lo que debe ejecutarse con db.exec().
      this.db.db.exec("PRAGMA foreign_keys = ON;");
      this.db.db.exec(esquema);
      await this.db.persistir();
    },
    config(tabla) { return definiciones[tabla]; },
    listar(tabla, termino = "") {
      if (!consultas[tabla]) throw new Error("Tabla no reconocida.");
      let rows = this.db.consultar(consultas[tabla] + (tabla === "ventas" ? " ORDER BY v.fecha_venta DESC,v.id DESC" : " ORDER BY id DESC"));
      if (termino.trim()) {
        const q = termino.trim().toLocaleLowerCase("es");
        rows = rows.filter(row => Object.values(row).some(v => String(v ?? "").toLocaleLowerCase("es").includes(q)));
      }
      return rows;
    },
    obtener(tabla, id) {
      const row = this.db.consultar("SELECT * FROM " + tabla + " WHERE id = ?", [id]);
      return row[0] || null;
    },
    opciones(tabla) {
      if (tabla === "productos") return this.db.consultar("SELECT id,nombre FROM productos ORDER BY nombre");
      return this.db.consultar("SELECT id,nombre FROM " + tabla + " ORDER BY nombre");
    },
    async crear(tabla, datos) {
      const keys = Object.keys(datos);
      this.db.ejecutar(`INSERT INTO ${tabla} (${keys.join(",")}) VALUES (${keys.map(() => "?").join(",")})`, keys.map(k => datos[k]));
      await this.db.persistir();
    },
    async actualizar(tabla, id, datos) {
      const keys = Object.keys(datos);
      this.db.ejecutar(`UPDATE ${tabla} SET ${keys.map(k => k + " = ?").join(",")} WHERE id = ?`, [...keys.map(k => datos[k]), id]);
      await this.db.persistir();
    },
    async eliminar(tabla, id) {
      this.db.ejecutar(`DELETE FROM ${tabla} WHERE id = ?`, [id]);
      await this.db.persistir();
    },
    estadisticas() {
      const resultado = {};
      ["clientes","proveedores","productos","ventas"].forEach(t => resultado[t] = this.db.consultar(`SELECT COUNT(*) AS n FROM ${t}`)[0].n);
      return resultado;
    },
    ventasRecientes() { return this.db.consultar("SELECT v.id,v.fecha_venta,c.nombre AS cliente,p.nombre AS producto,v.cantidad,ROUND(v.cantidad*v.precio_unitario,2) AS total FROM ventas v JOIN clientes c ON c.id=v.cliente_id JOIN productos p ON p.id=v.producto_id ORDER BY v.fecha_venta DESC,v.id DESC LIMIT 5"); }
  };
  global.Modelo = Modelo;
})(window);
