// Editor de la tienda (lo usa admin.html). Todo, menos "entrar", necesita el permiso de login.
//   POST { accion: "entrar", clave }                → { permiso }
//   GET                                               → { ajustes, pedidos, config }
//   POST { accion: "guardar", ajustes, pares }       → guarda precios, agotados y las unidades por talle que cambiaron
//   POST { accion: "estado", numero, estado }        → marca un pedido (ej: "entregado")
//   POST { accion: "foto", imagen }                   → guarda una foto (JPG en base64) y devuelve { foto: "f/<código>.jpg" }
//   POST { accion: "nuevo-producto", producto }       → agrega un producto nuevo (queda en la base de datos, clave "powerup:extra")
//   POST { accion: "nuevo-color", id, color }        → agrega un color nuevo a un producto que ya está
const CATALOGO = require("../js/productos.js");
const aplicarAjustes = require("../js/ajustes.js");
const db = require("./_db.js");
const { login, permisoValido } = require("./_admin.js");
const { leerAjustes, olvidarCache, cargarExtra, usarExtra } = require("./_catalogo.js");

const { moverStock, crearEnvioZipnova } = require("./_procesar.js");
const { liberarCupon, usarCupon, listarSuscriptores, mandarNovedad } = require("./_cupones.js");

const ESTADOS = ["esperando-transferencia", "pagado", "envio-creado", "despachado", "listo-para-retirar", "entregado", "cancelado"];

// Talle válido: letras o números cortos ("S", "XXL", "40", "U")
const talleOk = t => /^[A-Z0-9]{1,5}$/.test(t);
const ORDEN_TALLES = ["XXS", "XS", "S", "M", "L", "XL", "XXL", "XXXL", "XXXXL"];
const ordenarTalles = ts => [...ts].sort((x, y) => {
  const a = ORDEN_TALLES.indexOf(x), b = ORDEN_TALLES.indexOf(y);
  if (a >= 0 && b >= 0) return a - b;
  if (a >= 0 || b >= 0) return a >= 0 ? -1 : 1;
  return (parseFloat(x) || 0) - (parseFloat(y) || 0) || x.localeCompare(y);
});
const listaTalles = v => ordenarTalles([...new Set((Array.isArray(v) ? v : []).map(t => String(t).trim().toUpperCase()).filter(talleOk))]).slice(0, 15);
const texto = (v, max) => typeof v === "string" ? v.replace(/[<>]/g, "").replace(/[ \t]+/g, " ").trim().slice(0, max) : "";

// Deja solo datos válidos: productos, colores y talles que existen, precios razonables
function limpiarAjustes(entrada) {
  const salida = { productos: {} };
  const ent = (entrada && entrada.productos) || {};
  for (const p of CATALOGO.productos) {
    const a = ent[p.id]; if (!a) continue;
    const r = {};
    if (a.eliminado) r.eliminado = true;   // sacado de la tienda desde el editor
    const nombre = texto(a.nombre, 120).replace(/\s+/g, " ");
    if (nombre && nombre !== p.nombre) r.nombre = nombre;
    const desc = texto(a.desc, 1000);
    if (desc && desc !== p.desc) r.desc = desc;
    if (typeof a.etiqueta === "string") { const et = texto(a.etiqueta, 24).replace(/\s+/g, " "); if (et !== (p.etiqueta || "")) r.etiqueta = et; }
    const talles = listaTalles(a.talles);
    if (talles.length && talles.join() !== p.talles.map(String).join()) r.talles = talles;
    const tallesFinal = r.talles || p.talles.map(String);
    const precio = Math.round(Number(a.precio));
    if (precio > 0 && precio <= 10000000) r.precio = precio;
    const antes = Math.round(Number(a.antes));
    if (a.antes != null && antes >= 0 && antes <= 10000000) r.antes = antes;
    if (a.agotado) r.agotado = true;
    const colores = {};
    for (const c of p.colores || []) {
      const ac = a.colores && a.colores[c.id]; if (!ac) continue;
      const rc = {};
      const precioColor = Math.round(Number(ac.precio));
      if (precioColor > 0 && precioColor <= 10000000) rc.precio = precioColor;
      if (ac.agotado) rc.agotado = true;
      if (ac.eliminado) rc.eliminado = true;   // color sacado de la tienda desde el editor
      if (aplicarAjustes.fotoOk(ac.foto)) rc.foto = ac.foto;   // foto cambiada desde el editor
      if (Array.isArray(ac.fotos)) rc.fotos = ac.fotos.filter(aplicarAjustes.fotoOk).slice(0, 6);
      const sin = (Array.isArray(ac.sinTalle) ? ac.sinTalle : []).map(String).filter(t => tallesFinal.includes(t));
      if (sin.length) rc.sinTalle = [...new Set(sin)].sort((x, y) => tallesFinal.indexOf(x) - tallesFinal.indexOf(y));
      if (Object.keys(rc).length) colores[c.id] = rc;
    }
    if (Object.keys(colores).length) r.colores = colores;
    if (Object.keys(r).length) salida.productos[p.id] = r;
  }
  return salida;
}
// Talles de un producto con los cambios del editor
const tallesDe = (p, ajustes) => (((ajustes && ajustes.productos) || {})[p.id] || {}).talles || p.talles.map(String);

// Unidades por talle: solo claves "id|color|talle" que existen; número de 0 a 9999, o null para dejar de contar
function limpiarPares(entrada, ajustes) {
  const salida = {};
  for (const [k, v] of Object.entries(entrada || {}).slice(0, 2000)) {
    const [id, cid, t] = String(k).split("|");
    const p = CATALOGO.productos.find(x => x.id === Number(id));
    if (!p || !(p.colores || []).some(c => c.id === cid)) continue;
    // Para dejar de contar alcanza con que el talle exista en productos.js o en el editor (puede que se haya sacado)
    const existe = tallesDe(p, ajustes).includes(String(t)) || p.talles.map(String).includes(String(t));
    if (!existe) continue;
    if (v == null || v === "") { salida[`${p.id}|${cid}|${t}`] = null; continue; }
    if (!tallesDe(p, ajustes).includes(String(t))) continue;
    const n = parseInt(v, 10);
    if (n >= 0 && n <= 9999) salida[`${p.id}|${cid}|${t}`] = n;
  }
  return salida;
}

// ---------- Productos y colores nuevos (cargados desde el editor) ----------
const slug = t => texto(t, 60).toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, "").slice(0, 30);
const precioOk = v => { const n = Math.round(Number(v)); return n > 0 && n <= 10000000 ? n : 0; };
const err = m => Object.assign(new Error(m), { status: 400 });
// Tipo de prenda → texto chico de la tarjeta ("detalle", también arma las secciones de la tienda) y paquete para el correo
const TIPOS = {
  "conjunto": { detalle: "Remera + short", caja: "conjunto" },
  "remera": { detalle: "Remera", caja: "conjunto" },
  "short": { detalle: "Short", caja: "conjunto" },
  "malla": { detalle: "Malla", caja: "conjunto", tipo: "mallas" },
  "chanclas": { detalle: "Chanclas", caja: "chanclas", tipo: "chanclas", pack: "chanclas" },   // entran solas en el combo de verano
  "conjunto-buzo": { detalle: "Buzo + pantalón", caja: "buzo" },
  "buzo": { detalle: "Buzo", caja: "conjunto" },
  "pantalon": { detalle: "Pantalón", caja: "conjunto" },
  "otro": { detalle: "", caja: "conjunto" }
};

function limpiarColor(c, usados) {
  const nombre = texto(c && c.nombre, 60).replace(/\s+/g, " ");
  if (!nombre) throw err("A cada color ponele un nombre (ej: Negro).");
  if (!aplicarAjustes.fotoSubida(c.foto)) throw err(`Falta la foto del color ${nombre}.`);
  let id = slug(nombre) || "color", n = 2;
  while (usados.has(id)) id = slug(nombre) + n++;
  usados.add(id);
  const hex = /^#[0-9a-f]{6}$/i.test(c.hex || "") ? c.hex : "#111111";
  const r = { id, nombre, hex, foto: c.foto };
  const fotos = (Array.isArray(c.fotos) ? c.fotos : []).filter(aplicarAjustes.fotoSubida).slice(0, 5);
  if (fotos.length) r.fotos = fotos;
  const precio = precioOk(c.precio); if (precio) r.precio = precio;
  return r;
}
// Unidades por talle del formulario: { talle: número } → claves "id|color|talle". Vacío = no se lleva la cuenta.
function paresDe(id, cid, talles, entrada) {
  const out = {};
  for (const t of talles) {
    const v = entrada && entrada[t];
    if (v == null || v === "") continue;
    const n = parseInt(v, 10);
    if (n >= 0 && n <= 9999) out[`${id}|${cid}|${t}`] = n;
  }
  return out;
}
async function guardarExtra(extra) {
  await db.guardar("powerup:extra", extra);
  usarExtra(extra);
  olvidarCache();
}
async function nuevoProducto(body) {
  const e = body.producto || {};
  const nombre = texto(e.nombre, 120).replace(/\s+/g, " ");
  if (!nombre) throw err("Poné el nombre del producto.");
  const cat = Object.keys(CATALOGO.lineas || {}).includes(e.cat) ? e.cat : null;
  if (!cat) throw err("Elegí la marca o línea.");
  const tipo = TIPOS[e.tipo] || TIPOS.otro;
  const precio = precioOk(e.precio);
  if (!precio) throw err("Poné el precio.");
  const talles = listaTalles(e.talles);
  if (!talles.length) throw err("Elegí al menos un talle.");
  const cols = Array.isArray(e.colores) ? e.colores.slice(0, 12) : [];
  if (!cols.length) throw err("Agregá al menos un color con su foto.");
  const usados = new Set(), colores = cols.map(c => limpiarColor(c, usados));
  const extra = await cargarExtra(true);
  // Número nuevo: uno más que el más alto de todos (también los ocultos, los borrados y los cargados antes desde el editor)
  const id = Math.max(49, ...CATALOGO.productos.map(p => p.id)) + 1;
  const producto = { id, cat, nombre, desc: texto(e.desc, 1000), precio, talles, colores, nuevoEditor: new Date().toISOString().slice(0, 10) };
  const detalle = texto(e.detalle, 40) || tipo.detalle;
  if (detalle) producto.detalle = detalle;
  if (tipo.caja !== "conjunto") producto.caja = tipo.caja;
  if (tipo.tipo) producto.tipo = tipo.tipo;
  if (e.pack && ((CATALOGO.descuento || {}).packs || {})[e.pack]) producto.pack = e.pack;
  if (tipo.pack) producto.pack = tipo.pack;
  const etiqueta = texto(e.etiqueta, 24);
  if (etiqueta) producto.etiqueta = etiqueta;
  const pares = {};
  cols.forEach((c, i) => Object.assign(pares, paresDe(id, colores[i].id, talles, c.pares)));
  await guardarExtra({ productos: [...(extra.productos || []), producto], colores: extra.colores || {} });
  if (Object.keys(pares).length) await db.cambiarPares(pares);
  return producto;
}
async function nuevoColor(body) {
  const id = Number(body.id);
  const extra = await cargarExtra(true);
  const p = CATALOGO.productos.find(x => x.id === id);
  if (!p) throw err("No encontré ese producto.");
  const color = limpiarColor(body.color || {}, new Set((p.colores || []).map(c => c.id)));
  const nuevos = extra.productos || [];
  const propio = nuevos.find(x => x.id === id);   // si el producto se cargó desde el editor, el color va adentro
  const sig = propio
    ? { productos: nuevos.map(x => x.id === id ? { ...x, colores: [...(x.colores || []), color] } : x), colores: extra.colores || {} }
    : { productos: nuevos, colores: { ...(extra.colores || {}), [id]: [...((extra.colores || {})[id] || []), color] } };
  await guardarExtra(sig);
  const aj = await db.leer("powerup:ajustes", {}) || {};
  const pares = paresDe(id, color.id, tallesDe(p, aj), (body.color || {}).pares);
  if (Object.keys(pares).length) await db.cambiarPares(pares);
  return color;
}
// Foto: JPG en base64 (el editor ya la achica). Se guarda con su huella como nombre, una sola vez.
async function guardarFoto(imagen) {
  const b64 = String(imagen || "").replace(/^data:image\/jpeg;base64,/, "");
  if (!/^[A-Za-z0-9+/]+=*$/.test(b64)) throw err("La foto no se pudo leer. Probá con otra.");
  const buf = Buffer.from(b64, "base64");
  if (buf.length < 2000 || buf[0] !== 0xFF || buf[1] !== 0xD8) throw err("La foto no se pudo leer. Probá con otra.");
  if (buf.length > 2500000) throw err("La foto es muy pesada. Probá con otra.");
  const codigo = require("crypto").createHash("sha256").update(buf).digest("hex").slice(0, 24);
  await db.comando("SET", "fotos:" + codigo, buf.toString("base64"), "NX");
  return `f/${codigo}.jpg`;
}

module.exports = async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  try {
    const body = typeof req.body === "string" ? JSON.parse(req.body || "{}") : (req.body || {});

    if (req.method === "POST" && body.accion === "entrar") {
      return res.status(200).json({ permiso: await login(req, String(body.clave || "")) });
    }
    if (!permisoValido(req)) return res.status(401).json({ error: "Tu sesión venció. Volvé a entrar." });
    await cargarExtra();   // así se conocen los productos nuevos cargados desde el editor

    if (req.method === "GET") {
      return res.status(200).json({
        ajustes: await leerAjustes({ estricto: true }),
        pedidos: await db.listarPedidos(),
        config: {
          baseDeDatos: db.hayDB(),
          mercadoPago: Boolean(process.env.MP_ACCESS_TOKEN),
          tarjetaEnPagina: Boolean(process.env.MP_ACCESS_TOKEN && process.env.MP_PUBLIC_KEY),
          zipnova: Boolean(process.env.ZIPNOVA_API_TOKEN && process.env.ZIPNOVA_API_SECRET && process.env.ZIPNOVA_ACCOUNT_ID),
          envioAutomatico: process.env.ZIPNOVA_CREAR_ENVIOS !== "no",
          emails: Boolean(process.env.RESEND_API_KEY && process.env.AVISOS_EMAIL),
          transferencia: Boolean(process.env.TRANSFERENCIA_ALIAS || process.env.TRANSFERENCIA_CBU),
          emailsClientes: Boolean(process.env.RESEND_API_KEY && process.env.RESEND_FROM),
          campana: { activa: Boolean((CATALOGO.campana || {}).activa), ultima: await db.leer("powerup:campana:ultima").catch(() => null) }
        },
        suscriptores: (await listarSuscriptores()).map(x => ({ email: x.email, fecha: x.fecha, codigo: x.codigo }))
      });
    }
    if (req.method !== "POST") return res.status(405).json({ error: "Método no permitido" });

    // Email de prueba: manda un aviso a AVISOS_EMAIL y, si falla, explica el motivo (no necesita base de datos)
    if (body.accion === "probar-email") {
      if (!process.env.RESEND_API_KEY) return res.status(200).json({ ok: false, error: "Falta cargar RESEND_API_KEY en Vercel (después hacé Redeploy)." });
      if (!process.env.AVISOS_EMAIL) return res.status(200).json({ ok: false, error: "Falta cargar AVISOS_EMAIL en Vercel (después hacé Redeploy)." });
      let r, d = {};
      try {
        r = await fetch("https://api.resend.com/emails", {
          method: "POST",
          headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, "Content-Type": "application/json" },
          body: JSON.stringify({ from: process.env.RESEND_FROM || "POWER UP <onboarding@resend.dev>", to: [process.env.AVISOS_EMAIL],
            subject: "Prueba de avisos · POWER UP", html: "<h2>¡Funciona!</h2><p>Así te van a llegar los avisos de cada venta de POWER UP.</p>" }),
          signal: AbortSignal.timeout(10000)
        });
        d = await r.json().catch(() => ({}));
      } catch (e) { return res.status(200).json({ ok: false, error: "No se pudo conectar con Resend. Probá de nuevo en un momento." }); }
      if (r.ok) return res.status(200).json({ ok: true, para: process.env.AVISOS_EMAIL });
      const msj = String(d.message || d.error || "");
      let error = `Resend respondió ${r.status}: ${msj}`;
      if (/own email|testing emails/i.test(msj)) error = `Con la cuenta gratis de Resend solo se puede mandar al email con el que te registraste en Resend. En Vercel, AVISOS_EMAIL tiene que ser exactamente ese email (ahora dice ${process.env.AVISOS_EMAIL}). (${msj})`;
      else if (r.status === 401 || (r.status === 403 && /api key/i.test(msj))) error = `La clave RESEND_API_KEY no es válida. Creá una nueva en Resend (API Keys), reemplazala en Vercel y hacé Redeploy. (${msj})`;
      else if (/domain/i.test(msj) && process.env.RESEND_FROM) error = `El remitente RESEND_FROM usa un dominio que no está verificado en Resend. Borrá RESEND_FROM en Vercel o verificá el dominio. (${msj})`;
      console.error("Email de prueba falló", r.status, msj);
      return res.status(200).json({ ok: false, error });
    }
    if (!db.hayDB()) return res.status(503).json({ error: "Falta conectar la base de datos (Upstash) en Vercel para guardar cambios." });

    if (body.accion === "guardar") {
      const ajustes = limpiarAjustes(body.ajustes);
      await db.guardar("powerup:ajustes", ajustes);
      await db.cambiarPares(limpiarPares(body.pares, ajustes));   // solo los talles que se tocaron: no pisa ventas recientes
      olvidarCache();
      return res.status(200).json({ ok: true, ajustes, pares: await db.leerPares() });
    }
    if (body.accion === "foto") return res.status(200).json({ foto: await guardarFoto(body.imagen) });
    if (body.accion === "nuevo-producto") {
      const producto = await nuevoProducto(body);
      return res.status(200).json({ ok: true, producto, ajustes: await leerAjustes({ estricto: true }) });
    }
    if (body.accion === "nuevo-color") {
      const color = await nuevoColor(body);
      return res.status(200).json({ ok: true, color, ajustes: await leerAjustes({ estricto: true }) });
    }
    // Volver a intentar crear el envío en Zipnova de un pedido pagado que falló (muestra el motivo real si vuelve a fallar)
    if (body.accion === "reintentar-envio") {
      const numero = String(body.numero);
      const pedido = await db.buscarPedido(numero);
      if (!pedido) return res.status(404).json({ error: "No encontré ese pedido." });
      if (pedido.envio) return res.status(200).json({ ok: true, pedido, aviso: "Ese pedido ya tiene el envío creado." });
      if (!(process.env.ZIPNOVA_API_TOKEN && process.env.ZIPNOVA_API_SECRET && process.env.ZIPNOVA_ACCOUNT_ID)) return res.status(400).json({ error: "Zipnova no está configurado en Vercel." });
      let d = pedido.datos;
      // Pedidos viejos pagados con Mercado Pago: los datos del envío están en el pago
      if (!d && pedido.pagoId && process.env.MP_ACCESS_TOKEN) {
        const r = await fetch(`https://api.mercadopago.com/v1/payments/${encodeURIComponent(pedido.pagoId)}`, { headers: { Authorization: `Bearer ${process.env.MP_ACCESS_TOKEN}` }, signal: AbortSignal.timeout(10000) });
        const pago = await r.json().catch(() => ({}));
        const m = pago.metadata || {};
        if (m.entrega) d = { productos: m.productos, entrega: m.entrega, cliente: m.cliente, subtotal: m.subtotal };
      }
      if (!d || !d.entrega) return res.status(400).json({ error: "No encontré los datos de entrega del pedido: crealo desde el panel de Zipnova." });
      if (d.entrega.tipo === "local") return res.status(400).json({ error: "Ese pedido es para retirar en persona: no lleva envío." });
      if (!d.entrega.zipnova) return res.status(400).json({ error: "Ese pedido se cobró con el precio fijo por zona (sin cotización de Zipnova): crealo desde el panel de Zipnova eligiendo el correo." });
      try {
        const envio = await crearEnvioZipnova(numero, d);
        const cambios = { envio, estado: "envio-creado", envioError: undefined, envioDetalle: undefined, datos: d };
        await db.actualizarPedido(numero, cambios);
        return res.status(200).json({ ok: true, pedido: { ...pedido, ...cambios }, aviso: envio.pendiente ? "🟡 Quedó cargado en Zipnova como PENDIENTE: procesalo desde el panel de Zipnova cuando se pueda." : "✅ Envío creado en Zipnova." });
      } catch (err) {
        const detalle = String(err.message || err).slice(0, 400);
        console.error("Reintento de envío falló", numero, detalle);
        await db.actualizarPedido(numero, { envioDetalle: detalle, datos: d });
        return res.status(502).json({ error: "Zipnova no lo aceptó: " + detalle });
      }
    }
    if (body.accion === "estado") {
      if (!ESTADOS.includes(body.estado)) return res.status(400).json({ error: "Estado desconocido." });
      const numero = String(body.numero);
      const pedido = await db.buscarPedido(numero);
      if (!pedido) return res.status(404).json({ error: "No encontré ese pedido." });
      const cambios = { estado: body.estado };
      let aviso = "";
      if (pedido.metodo === "transferencia") {
        // Cancelado: las unidades reservadas vuelven al stock (una sola vez)
        if (body.estado === "cancelado" && pedido.stockReservado) {
          await moverStock(pedido.datos && pedido.datos.productos, numero, -1);
          cambios.stockReservado = false;
          aviso = "Las unidades volvieron al stock.";
          if (pedido.cupon) { await liberarCupon(pedido.cupon, numero); aviso += " El código de descuento se puede volver a usar."; }
        }
        // Si se reactiva un pedido cancelado, se vuelven a reservar
        if (body.estado !== "cancelado" && pedido.estado === "cancelado" && pedido.stockReservado === false) {
          await moverStock(pedido.datos && pedido.datos.productos, numero);
          cambios.stockReservado = true;
          if (pedido.cupon) await usarCupon(pedido.cupon, numero);
        }
        // Pagado: se crea el envío en Zipnova, igual que con Mercado Pago
        const conZipnova = process.env.ZIPNOVA_API_TOKEN && process.env.ZIPNOVA_API_SECRET && process.env.ZIPNOVA_ACCOUNT_ID;
        const d = pedido.datos || {};
        if (body.estado === "pagado" && !pedido.envio && d.entrega && d.entrega.tipo !== "local" && d.entrega.zipnova && conZipnova && process.env.ZIPNOVA_CREAR_ENVIOS !== "no") {
          try {
            cambios.envio = await crearEnvioZipnova(numero, d);
            cambios.estado = "envio-creado"; cambios.envioError = undefined;
            aviso = "Envío creado en Zipnova.";
          } catch (err) {
            console.error("No se pudo crear el envío en Zipnova", numero, err.message);
            cambios.envioError = "No se pudo crear el envío automáticamente: crealo desde el panel de Zipnova.";
            aviso = cambios.envioError;
          }
        }
      }
      await db.actualizarPedido(numero, cambios);
      return res.status(200).json({ ok: true, pedido: { ...pedido, ...cambios }, aviso });
    }
    // Ejemplo de cada email automático, a AVISOS_EMAIL
    if (body.accion === "campana-prueba") {
      if (!process.env.RESEND_API_KEY || !process.env.RESEND_FROM) return res.status(400).json({ error: "Para mandar emails a los clientes falta verificar tu dominio en Resend y cargar RESEND_FROM en Vercel (mirá la pestaña Estado)." });
      if (!process.env.AVISOS_EMAIL) return res.status(400).json({ error: "Falta AVISOS_EMAIL en Vercel." });
      const r = await require("./_campana.js").prueba();
      return res.status(200).json({ ok: !r.error, ...r, para: process.env.AVISOS_EMAIL });
    }
    // Novedad por email a todos los suscriptores (o solo a AVISOS_EMAIL si es una prueba)
    if (body.accion === "novedad") {
      const asunto = String(body.asunto || "").trim().slice(0, 120), mensaje = String(body.mensaje || "").trim().slice(0, 5000);
      const link = /^https?:\/\//.test(String(body.link || "").trim()) ? String(body.link).trim().slice(0, 300) : "";
      if (!asunto || !mensaje) return res.status(400).json({ error: "Escribí el asunto y el mensaje." });
      if (!process.env.RESEND_API_KEY || !process.env.RESEND_FROM) return res.status(400).json({ error: "Para mandar emails a los clientes falta verificar tu dominio en Resend y cargar RESEND_FROM en Vercel (mirá la pestaña Estado)." });
      let lista = await listarSuscriptores();
      if (body.prueba) {
        if (!process.env.AVISOS_EMAIL) return res.status(400).json({ error: "Falta AVISOS_EMAIL en Vercel para mandarte la prueba." });
        lista = [{ email: process.env.AVISOS_EMAIL, token: "prueba" }];
      }
      if (!lista.length) return res.status(400).json({ error: "Todavía no tenés suscriptores." });
      const r = await mandarNovedad({ asunto, mensaje, boton: String(body.boton || "").trim().slice(0, 40), link }, lista);
      console.log("Novedad enviada", asunto, r.enviados, r.error || "");
      return res.status(200).json({ ok: !r.error, enviados: r.enviados, total: lista.length, error: r.error });
    }
    return res.status(400).json({ error: "Acción desconocida." });
  } catch (e) {
    if (!e.status) console.error("Error en el editor", e);
    return res.status(e.status || 500).json({ error: e.status ? e.message : e.cupo
      ? "La base de datos llegó al límite gratis de este mes. Se destraba sola el día 1, o en el momento si cargás una tarjeta en Upstash."
      : "Algo salió mal. Probá de nuevo." });
  }
};
