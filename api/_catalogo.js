// Catálogo "vivo": productos.js + los cambios del editor (precios y agotados) guardados en la base de datos.
const CATALOGO = require("../js/productos.js");
const aplicarAjustes = require("../js/ajustes.js");
const db = require("./_db.js");

let cache = null, cacheHasta = 0;

// Productos y colores nuevos cargados desde el editor (base de datos, clave "powerup:extra"). Se suman a CATALOGO.productos
// para que todo el servidor (envíos, emails, stock) los conozca igual que a los de productos.js.
const BASE = CATALOGO.productos;
let extraCache = null, extraHasta = 0;
function usarExtra(extra) {
  extraCache = extra && typeof extra === "object" ? extra : { productos: [], colores: {} };
  extraHasta = Date.now() + 5000;
  CATALOGO.productos = aplicarAjustes.unir(BASE, extraCache);
  return extraCache;
}
async function cargarExtra(forzar) {
  if (!forzar && extraCache && Date.now() < extraHasta) return extraCache;
  if (!db.hayDB()) return usarExtra(null);
  try { return usarExtra(await db.leer("powerup:extra", null)); }
  catch (e) { console.error("No se pudieron leer los productos nuevos", e.message); return extraCache || usarExtra(null); }
}


// Precios y agotados del editor + las unidades que hay de cada talle
async function leerAjustes() {
  let ajustes = {}, pares = {};
  try { ajustes = await db.leer("powerup:ajustes", {}) || {}; }
  catch (e) { console.error("No se pudieron leer los ajustes", e.message); }
  try { pares = await db.leerPares(); }
  catch (e) { console.error("No se pudieron leer las unidades", e.message); }
  const extra = await cargarExtra(true);
  return { ...ajustes, pares, extra };
}

async function productosActuales() {
  if (cache && Date.now() < cacheHasta) return cache;
  const ajustes = await leerAjustes();
  cache = aplicarAjustes(BASE, ajustes);
  cacheHasta = Date.now() + 5000;
  return cache;
}
const olvidarCache = () => { cacheHasta = 0; extraHasta = 0; };

module.exports = { productosActuales, leerAjustes, olvidarCache, cargarExtra, usarExtra };
