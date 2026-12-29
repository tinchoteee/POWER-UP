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
  catch (e) { console.error("No se pudieron leer los productos nuevos", e.message); if (forzar) throw e; return extraCache || usarExtra(null); }
}

// Precios y agotados del editor + las unidades que hay de cada talle. Son 2 comandos (Upstash gratis tiene un límite por mes).
// Si la base no responde: con { estricto: true } (editor) da error, para no mostrar ni guardar datos vacíos;
// si no, devuelve lo último que se leyó, o { fallo: true } si nunca se pudo leer.
let ultimo = null;
async function leerAjustes({ estricto } = {}) {
  if (!db.hayDB()) return { pares: {}, extra: usarExtra(null) };
  try {
    const [[ajustes, extra], pares] = await Promise.all([db.leerVarias(["powerup:ajustes", "powerup:extra"]), db.leerPares()]);
    ultimo = { ...(ajustes || {}), pares, extra: usarExtra(extra) };
    return ultimo;
  } catch (e) {
    console.error("No se pudieron leer los ajustes", e.message);
    if (estricto) throw e;
    return ultimo || { pares: {}, extra: extraCache || usarExtra(null), fallo: true };
  }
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
