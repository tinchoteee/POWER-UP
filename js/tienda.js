"use strict";
/* =========================================================
   POWER UP — tienda: catálogo, página de producto, carrito y checkout por pasos.
   Los productos, precios y la configuración del envío están en productos.js.
   Los precios y agotados que se cambian desde el editor (admin.html) llegan de /api/stock.
   ========================================================= */

let PRODUCTOS = aplicarAjustes(CATALOGO.productos, {});
const ENVIO = CATALOGO.envio;
const WHATSAPP = CATALOGO.whatsapp || "";
const LOCAL = CATALOGO.local && CATALOGO.local.direccion ? CATALOGO.local : null;
const PROVINCIAS = ["CABA", "Buenos Aires", "Catamarca", "Chaco", "Chubut", "Córdoba", "Corrientes", "Entre Ríos", "Formosa",
  "Jujuy", "La Pampa", "La Rioja", "Mendoza", "Misiones", "Neuquén", "Río Negro", "Salta", "San Juan", "San Luis",
  "Santa Cruz", "Santa Fe", "Santiago del Estero", "Tierra del Fuego", "Tucumán"];
const SIN_MOVIMIENTO = matchMedia("(prefers-reduced-motion: reduce)").matches;

// ---------- Utilidades ----------
const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];
const esc = t => String(t == null ? "" : t).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const pesos = n => "$" + Math.round(n).toLocaleString("es-AR");
const producto = id => PRODUCTOS.find(p => p.id === id);
const precioDe = aplicarAjustes.precioDe;   // precio del color elegido (o del modelo)
const rangoDe = aplicarAjustes.rangoDe;     // { min, max } entre todos los colores, o null si es a consultar
const paresDe = aplicarAjustes.paresDe;     // unidades que quedan de un talle (null = no se lleva la cuenta)
const precioTxt = p => { const r = rangoDe(p); return !r ? "Consultar precio" : r.min !== r.max ? "Desde " + pesos(r.min) : pesos(r.min); };
// Precio tachado: el precio anterior real del producto ("antes" en productos.js), hasta "ofertaHasta"
const OFERTA_VIGENTE = !CATALOGO.ofertaHasta || Date.now() <= new Date(CATALOGO.ofertaHasta + "T23:59:59-03:00").getTime();
const antesDe = (p, precio) => (OFERTA_VIGENTE || p.antesEditor) && precio > 0 && p.antes > precio ? p.antes : 0;
const offDe = (antes, precio) => Math.round((1 - precio / antes) * 100);
const conTachado = (p, precio, txt) => { const a = antesDe(p, precio); return a ? `<s class="antes">${pesos(a)}</s> ${txt}` : txt; };
const colorDe = (p, cid) => (p.colores || []).find(c => c.id === cid);
const nombreLinea = id => (CATALOGO.lineas || {})[id] || id;
const fotoDe = (p, cid) => (colorDe(p, cid) || {}).foto || p.foto || ((p.colores || []).find(c => c.foto) || {}).foto || "";
// Fotos livianas: cada foto de producto tiene versiones WebP de 480 y 960 px en img/r/ (el navegador elige según la pantalla)
const ligera = (src, w) => { const m = /^img\/([^/]+)\.(jpe?g|png)$/i.exec(src || ""); return m ? `img/r/${m[1]}-${w}.webp` : ""; };
const srcset = (src, sizes) => ligera(src, 480) ? ` srcset="${ligera(src, 480)} 480w, ${ligera(src, 960)} 960w" sizes="${sizes}"` : "";
const TAM = { card: "(max-width: 700px) 50vw, (max-width: 1100px) 33vw, 25vw", grande: "(max-width: 900px) 100vw, 50vw", chica: "120px" };
const img = (src, alt = "", tam = "card") => src ? `<img src="${esc(src)}"${srcset(src, TAM[tam])} alt="${esc(alt)}" loading="lazy" decoding="async">` : "";
const wa = texto => (WHATSAPP ? `https://wa.me/${WHATSAPP}` : "https://wa.me/") + (texto ? "?text=" + encodeURIComponent(texto) : "");
const leer = (k, def) => { try { return JSON.parse(localStorage.getItem(k)) ?? def; } catch (e) { return def; } };
const escribir = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} };
const juntar = l => l.length > 1 ? l.slice(0, -1).join(", ") + " y " + l[l.length - 1] : l[0];
// Líneas (marcas) con al menos un producto, en el orden de productos.js
const lineasActivas = () => Object.keys(CATALOGO.lineas || {}).filter(k => PRODUCTOS.some(p => p.cat === k));
// Tipo de prenda (secciones de la tienda): sale del "detalle" salvo que el producto tenga "tipo"
const tipoDe = p => p.tipo || (/\+/.test(p.detalle || "") ? "conjuntos" : /remera/i.test(p.detalle || "") ? "remeras"
  : /short/i.test(p.detalle || "") ? "shorts" : /buzo/i.test(p.detalle || "") ? "buzos" : /pantal/i.test(p.detalle || "") ? "pantalones" : "otros");
const nombreTipo = id => (CATALOGO.tipos || {})[id] || id;
const tiposActivos = () => Object.keys(CATALOGO.tipos || {}).filter(k => PRODUCTOS.some(p => tipoDe(p) === k));

// ---------- Datos públicos del servidor y Píxel de Meta ----------
const configPublica = fetch("/api/config").then(r => r.ok ? r.json() : {}).catch(() => ({}));
const pixelListo = configPublica.then(c => {
  if (!c.metaPixelId) return false;
  /* Código oficial de Meta */
  !function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version="2.0";n.queue=[];t=b.createElement(e);t.async=!0;t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window,document,"script","https://connect.facebook.net/en_US/fbevents.js");
  fbq("init", String(c.metaPixelId));
  fbq("track", "PageView");
  return true;
});
const medir = (evento, datos, id) => pixelListo.then(ok => { if (ok) fbq("track", evento, { currency: "ARS", ...datos }, id ? { eventID: id } : undefined); });
// Pasos del checkout que el Píxel no trae de fábrica (para ver en qué paso abandonan)
const medirPaso = (evento, datos) => pixelListo.then(ok => { if (ok) fbq("trackCustom", evento, { currency: "ARS", ...datos }); });

async function api(ruta, datos) {
  let r;
  try {
    r = await fetch(ruta, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(datos) });
  } catch (e) { throw new Error("No pudimos conectarnos. Revisá tu conexión y probá de nuevo."); }
  if (r.status === 404 || r.status === 405 || r.status === 501) throw new Error("Esto funciona cuando la página está publicada en Vercel.");
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(d.error || "Algo salió mal. Probá de nuevo en un momento.");
  return d;
}

// Último stock conocido (para que la página no parpadee mientras llega el actualizado)
PRODUCTOS = aplicarAjustes(CATALOGO.productos, leer("powerup-stock", {}));

// ---------- Stock ----------
// ¿Hay stock de ese talle? (si no se eligió color, alcanza con que algún color lo tenga)
function talleDisponible(p, cid, t) {
  if (p.agotado) return false;
  const cols = p.colores || [];
  if (!cols.length) return true;
  return (cid ? cols.filter(c => c.id === cid) : cols).some(c => !c.agotado && !c.sinTalle.includes(t));
}
// Máximo que se puede llevar de un talle: las unidades que quedan (si se lleva la cuenta), hasta 10
const maxCant = (p, cid, t) => Math.min(10, paresDe(p, cid, t) ?? 10);
function problemaItem(i) {
  const p = producto(i.id);
  if (!(precioDe(p, i.color) > 0)) return "Precio a consultar";
  if (!talleDisponible(p, i.color, i.talle)) return "Se agotó";
  return null;
}

// ---------- Carrito ----------
let carrito = leer("powerup-carrito", []).filter(i => i && producto(i.id) && producto(i.id).talles.includes(String(i.talle)) && (!(producto(i.id).colores || []).length || colorDe(producto(i.id), i.color)));
carrito.forEach(i => { i.talle = String(i.talle); });
const subtotal = () => carrito.reduce((a, i) => a + precioDe(producto(i.id), i.color) * i.cant, 0);
// Descuento por monto (ver "descuento" en productos.js): misma cuenta que hace el servidor al cobrar
const DESCUENTO = CATALOGO.descuento || { desde: 0, porcentaje: 0 };
// Código de descuento del cartel de bienvenida ({ codigo, porcentaje }); el servidor lo vuelve a revisar al cobrar
let cupon = leer("powerup-cupon", null);
if (cupon && cupon.hasta && Date.now() > new Date(cupon.hasta).getTime()) { cupon = null; escribir("powerup-cupon", null); }
const cuenta = extra => aplicarAjustes.conDescuento(carrito.map(i => ({ precio: precioDe(producto(i.id), i.color), cant: i.cant, pack: (producto(i.id) || {}).pack })), DESCUENTO, extra, cupon ? cupon.porcentaje : 0);
const totalProductos = () => cuenta().total;
const hayConsultar = () => carrito.some(problemaItem);
const detalleItem = i => { const p = producto(i.id), c = colorDe(p, i.color); return `${c && (p.colores || []).length > 1 ? c.nombre + " · " : ""}${i.talle === "U" ? "Talle único" : "Talle " + i.talle}`; };

// ¿Se puede cobrar online? Mientras Mercado Pago no esté configurado en Vercel (o la página esté en un hosting sin
// servidor, como GitHub Pages), el carrito cierra la compra por WhatsApp, como antes.
let cobraOnline = true;
// Descuento por transferencia: lo confirma el servidor (/api/config)
let transf = null;
configPublica.then(c => {
  cobraOnline = Boolean(c && c.cobraOnline);
  if (!cobraOnline && !$("#vista-checkout").hidden) { location.hash = ""; abrirCarrito(); }
  pintarCarrito();
  transf = c && c.transferencia ? c.transferencia : null;
  const faq = $("[data-transf-faq]");
  if (faq && transf && transf.porcentaje) faq.textContent = `También podés pagar con transferencia bancaria y tenés ${transf.porcentaje}% OFF en los productos.`;
  if (transf && transf.porcentaje) {
    $("#perkPago").textContent = `Tarjeta, débito, Mercado Pago o transferencia con ${transf.porcentaje}% OFF.`;
    $("#pPagoTxt").textContent = `Pagá con tarjeta, débito, Mercado Pago o transferencia con ${transf.porcentaje}% OFF.`;
  }
  if (!$("#vista-producto").hidden && sel.id) pintarProducto();
  if (!$("#vista-checkout").hidden) pintarCheckout();
  pintarAvisoTransf();
});
// Cartelito en el carrito y en el resumen del checkout: "con transferencia pagás $X (5% OFF)"
function pintarAvisoTransf() {
  const hay = transf && transf.porcentaje && carrito.length && !hayConsultar();
  const txt = hay ? `💸 <b>${transf.porcentaje}% OFF pagando con transferencia</b>: tus productos te quedan en <b>${pesos(cuenta(transf.porcentaje).total)}</b>${$("#vista-checkout").hidden ? "" : ". Elegilo en el paso 3 (Pago)"}.` : "";
  $$("[data-aviso-transf]").forEach(el => { el.hidden = !hay; el.innerHTML = txt; });
}

function guardarCarrito() {
  escribir("powerup-carrito", carrito);
  pintarCarrito();
  if (!$("#vista-checkout").hidden) {
    if (!carrito.length || hayConsultar()) { location.hash = ""; return; }
    ck.cot = null; ck.opcion = null; ck.sucursal = null; if (ck.paso > 2) ck.paso = 2; pintarCheckout();
  }
}
function agregar(id, color, talle) {
  const ex = carrito.find(i => i.id === id && i.talle === talle && i.color === color);
  if (ex) ex.cant = Math.min(maxCant(producto(id), color, talle), ex.cant + 1); else carrito.push({ id, color, talle, cant: 1 });
  guardarCarrito();
  const p = producto(id);
  medir("AddToCart", { content_ids: [String(id)], content_name: p.nombre, content_type: "product", value: precioDe(p, color) || 0 });
}

function pintarCarrito() {
  const cant = carrito.reduce((a, i) => a + i.cant, 0);
  const c = $("#cartCount"), antes = Number(c.textContent) || 0;
  c.textContent = cant;
  if (cant > antes) { c.classList.remove("bump"); void c.offsetWidth; c.classList.add("bump"); }
  $("#cartOpen").setAttribute("aria-label", `Ver carrito (${cant} ${cant === 1 ? "producto" : "productos"})`);
  $("#cartFoot").hidden = !carrito.length;
  pintarAvisoTransf();
  $("#cartItems").innerHTML = carrito.length ? carrito.map((i, n) => { const p = producto(i.id); const prob = problemaItem(i); return `
    <div class="cart-item">
      <a class="cart-item__img" href="#p/${p.id}">${img(fotoDe(p, i.color), p.nombre, "chica")}</a>
      <div>
        <p class="cart-item__name">${esc(p.nombre)}</p>
        <p class="cart-item__meta">${esc(detalleItem(i))}</p>
        ${prob === "Se agotó" ? `<p class="aviso-error">Se agotó · <button class="link" data-quitar="${n}">Sacar del carrito</button></p>` : ""}
        <div class="qty"><button data-menos="${n}" aria-label="Quitar uno">−</button><span>${i.cant}</span><button data-mas="${n}" aria-label="Sumar uno">+</button></div>
      </div>
      <div class="cart-item__right">
        <span class="cart-item__price">${precioDe(p, i.color) > 0 ? pesos(precioDe(p, i.color) * i.cant) : "A consultar"}</span>
        <button class="cart-item__remove" data-quitar="${n}">Quitar</button>
      </div>
    </div>`; }).join("") : `<div class="cart__empty"><strong>VACÍO</strong>Todavía no sumaste nada.<br><br><a class="link" href="#tienda">Ver productos</a></div>`;

  const sub = subtotal();
  const sinPrecio = carrito.some(i => !(precioDe(producto(i.id), i.color) > 0));
  const cta = cuenta();
  $("#cartTotal").textContent = sinPrecio ? (sub ? pesos(cta.total) + " + a consultar" : "A consultar") : pesos(cta.total);
  $("#filaPack").hidden = !cta.descuentoPack;
  if (cta.descuentoPack) $("#filaPack").innerHTML = `<span>Promo ${esc(cta.packs.map(x => x.nombre).join(" + "))}</span><span>−${pesos(cta.descuentoPack)}</span>`;
  if (window.COMBO) COMBO.enCarrito(cta);
  $("#filaDescuento").hidden = !cta.porcentaje;
  if (cta.porcentaje) $("#filaDescuento").innerHTML = `<span>Descuento ${cta.porcentaje}% OFF</span><span>−${pesos(cta.descuento)}</span>`;
  $("#filaCupon").hidden = !cta.porcentajeCupon;
  if (cta.porcentajeCupon) $("#filaCupon").innerHTML = `<span>Código ${esc(cupon.codigo)} · ${cta.porcentajeCupon}% OFF</span><span>−${pesos(cta.descuentoCupon)}</span>`;
  pintarBarraBeneficios(sub);
  $("#notaConsultar").hidden = !hayConsultar();
  $("#notaConsultar").textContent = carrito.some(i => problemaItem(i) === "Se agotó")
    ? "Hay productos que se agotaron. Sacalos del carrito para seguir con la compra."
    : "Hay productos con precio a consultar. Para pagar online, consultalos por WhatsApp o sacalos del carrito.";
  $("#iniciarCompra").classList.toggle("is-off", hayConsultar());
  $("#iniciarCompra").toggleAttribute("aria-disabled", hayConsultar());
  $("#iniciarCompra").hidden = !cobraOnline;
  $("#waCarrito").classList.toggle("btn--white", !cobraOnline);
  $("#waCarrito").classList.toggle("btn--ghost", cobraOnline);
  $("#waCarrito").textContent = cobraOnline ? "Consultar por WhatsApp" : "Finalizar compra por WhatsApp";
  $("#notaEnvio").textContent = cobraOnline ? "El envío se calcula en el siguiente paso." : "Coordinamos el pago y el envío por WhatsApp.";
  const lineasWa = carrito.map(i => `• ${i.cant} x ${producto(i.id).nombre} - ${detalleItem(i)}${precioDe(producto(i.id), i.color) > 0 ? " - " + pesos(precioDe(producto(i.id), i.color) * i.cant) : ""}`).join("\n");
  $("#waCarrito").href = wa(cobraOnline ? "¡Hola POWER UP! Quiero consultar por:\n\n" + lineasWa
    : `¡Hola POWER UP! ⚡ Quiero hacer este pedido:\n\n${lineasWa}\n\nTOTAL: ${pesos(cta.total)}${cta.porcentaje ? ` (con ${cta.porcentaje}% OFF)` : ""}\n\n¿Cómo seguimos con el pago y el envío?`);
}
// Barra de beneficios del carrito: se llena a medida que se suman productos (envío gratis y descuento)
function pintarBarraBeneficios(sub) {
  const metas = [];
  if (ENVIO.gratisDesde > 0) metas.push({ monto: ENVIO.gratisDesde, texto: "envío gratis", logrado: "¡Tenés envío gratis!", ic: "🚚" });
  if (DESCUENTO.desde > 0 && DESCUENTO.porcentaje > 0) metas.push({ monto: DESCUENTO.desde, texto: `${DESCUENTO.porcentaje}% OFF`, logrado: `¡Tenés ${DESCUENTO.porcentaje}% OFF en tu compra!`, ic: "🏷️" });
  metas.sort((a, b) => a.monto - b.monto);
  $("#barraGratis").hidden = !metas.length;
  pintarDock(sub, metas);
  if (!metas.length) return;
  const tope = metas[metas.length - 1].monto;
  const proxima = metas.find(m => sub < m.monto);
  const logradas = metas.filter(m => sub >= m.monto);
  let msj;
  if (!proxima) msj = `<span class="ok">¡Tenés ${metas.map(m => m.texto).join(" y ")}!</span>`;
  else msj = (logradas.length ? `<span class="ok">${logradas[logradas.length - 1].logrado}</span> ` : "")
    + `Te faltan <b>${pesos(proxima.monto - sub)}</b> para ${logradas.length ? "sumar " : "tener "}<b>${proxima.texto}</b>`;
  $("#barraGratis").innerHTML = `<div class="barra-msj">${msj}</div>
    <div class="barra"><i style="width:${Math.min(100, sub / tope * 100)}%"></i>
      ${metas.map(m => `<span class="meta${sub >= m.monto ? " ok" : ""}" style="left:${m.monto / tope * 100}%" title="${esc(m.texto)} desde ${pesos(m.monto)}">${m.ic}</span>`).join("")}</div>
    <div class="barra-metas">${metas.map(m => `<span style="left:${m.monto / tope * 100}%">${esc(m.texto)}<br>${pesos(m.monto)}</span>`).join("")}</div>`;
}
// La misma barra, fija abajo de la pantalla mientras se recorre la tienda, para que el cliente siempre vea cuánto le falta.
// Se esconde con el carrito abierto y en el checkout (ver .dock en styles.css). Tocarla abre el carrito.
var dockAntes = 0;
function pintarDock(sub, metas) {
  const d = $("#dock");
  const REMERA_MIN = Math.min(...PRODUCTOS.filter(p => tipoDe(p) === "remeras" && !p.agotado).map(p => precioDe(p)).filter(n => n > 0));
  d.hidden = !carrito.length || !metas.length || !(sub > 0);
  document.body.classList.toggle("con-dock", !d.hidden);
  if (d.hidden) { dockAntes = 0; return; }
  const tope = metas[metas.length - 1].monto;
  const proxima = metas.find(m => sub < m.monto);
  const logradas = metas.filter(m => sub >= m.monto);
  let msj, pista = "";
  if (!proxima) msj = `<b>¡Tenés ${metas.map(m => m.texto).join(" + ")}!</b>`;
  else {
    const falta = proxima.monto - sub;
    const ya = logradas.length ? logradas[logradas.length - 1].texto : "";
    msj = (ya ? `<span class="ok">✓ ${esc(ya[0].toUpperCase() + ya.slice(1))}</span> · Faltan` : "Te faltan")
      + ` <b>${pesos(falta)}</b> para <b class="up">${esc(proxima.texto)}</b>`;
    const n = REMERA_MIN > 0 ? Math.ceil(falta / REMERA_MIN) : 0;
    if (n > 0 && n <= 3) pista = `Con ${n === 1 ? "una remera más" : n + " remeras más"} llegás`;
  }
  d.innerHTML = `<span class="dock__ic" aria-hidden="true">${proxima ? proxima.ic : "🔥"}</span>
    <span class="dock__txt"><span class="dock__msj">${msj}</span>${pista ? `<span class="dock__pista">${pista}</span>` : ""}
      <span class="dock__barra"><i style="width:${Math.min(100, sub / tope * 100)}%"></i>${metas.slice(0, -1).map(m => `<em class="${sub >= m.monto ? "ok" : ""}" style="left:${m.monto / tope * 100}%"></em>`).join("")}</span></span>
    <span class="dock__ver">Ver carrito</span>`;
  d.setAttribute("aria-label", `${d.querySelector(".dock__msj").textContent}. Ver carrito`);
  d.classList.toggle("is-listo", !proxima);
  // Cada vez que sube el monto, la barra late para que se note el avance
  // (con el carrito abierto, late cuando se cierra)
  if (sub > dockAntes && !SIN_MOVIMIENTO) { dockLatir = true; if (!$("#cart").classList.contains("is-open")) latirDock(); }
  dockAntes = sub;
}
var dockLatir = false;
function latirDock() {
  if (!dockLatir) return;
  dockLatir = false;
  const d = $("#dock"); d.classList.remove("late"); void d.offsetWidth;
  setTimeout(() => d.classList.add("late"), 450);
}
$("#dock").addEventListener("click", abrirCarrito);

function abrirCarrito() { $("#cart").classList.add("is-open"); $("#overlay").classList.add("is-open"); $("#cartClose").focus(); }
function cerrarCarrito() { $("#cart").classList.remove("is-open"); $("#overlay").classList.remove("is-open"); latirDock(); }

$("#cartOpen").addEventListener("click", abrirCarrito);
$("#cartClose").addEventListener("click", cerrarCarrito);
$("#overlay").addEventListener("click", cerrarCarrito);
$("#cartItems").addEventListener("click", e => {
  const m = e.target.closest("[data-mas]"), n = e.target.closest("[data-menos]"), q = e.target.closest("[data-quitar]");
  if (m) { const i = carrito[+m.dataset.mas]; const tope = maxCant(producto(i.id), i.color, i.talle); if (i.cant >= tope) toast(tope === 1 ? "Queda 1 sola unidad de ese talle" : `Quedan ${tope} unidades de ese talle`); i.cant = Math.min(tope, i.cant + 1); guardarCarrito(); }
  else if (n) { const k = +n.dataset.menos; carrito[k].cant--; if (carrito[k].cant <= 0) carrito.splice(k, 1); guardarCarrito(); }
  else if (q) { carrito.splice(+q.dataset.quitar, 1); guardarCarrito(); }
  if (e.target.closest("a")) cerrarCarrito();
});
$("#iniciarCompra").addEventListener("click", e => { if (hayConsultar()) { e.preventDefault(); return; } cerrarCarrito(); });

// ---------- Inicio y catálogo ----------
let catActual = "todos";
// Buscador y "¿Qué talle usás?" (2026-12-30). talle = "clase:talle", porque el 38 de malla no es el 38 de calzado
const filtro = { q: "", talle: "" };
const sinTildes = t => String(t || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const claseTalle = p => ["zapatillas", "chanclas"].includes(tipoDe(p)) ? "calzado" : /^\d/.test(p.talles[0] || "") ? "malla" : p.talles[0] === "U" ? "" : "ropa";
const ORDEN_TALLE = ["XS", "S", "M", "L", "XL", "XXL", "XXXL"];
const ordenarTalles = l => [...l].sort((a, b) => ORDEN_TALLE.indexOf(a) - ORDEN_TALLE.indexOf(b) || a - b);
const tallesLibres = p => p.agotado ? [] : p.talles.filter(t => talleDisponible(p, null, t));
// Otras palabras con las que la gente busca cada tipo de prenda
const SINONIMOS = { mallas: "short de bano traje pileta playa", chanclas: "ojotas sandalias calzado", zapatillas: "zapas calzado", conjuntos: "equipo",
  remeras: "camiseta", shorts: "bermuda", buzos: "hoodie canguro abrigo", pantalones: "jogging jogger", accesorios: "bolso" };
const RELLENO = ["talle", "talles", "de", "del", "la", "el", "los", "las", "en", "con", "para", "un", "una", "color", "hay", "tenes", "tienen", "busco", "quiero"];
// Raíz de la palabra: "negras" y "negro" buscan lo mismo
const raiz = w => { w = w.replace(/s$/, ""); return w.length > 4 ? w.replace(/[aeo]$/, "") : w; };
const empieza = (texto, w) => sinTildes(texto).split(/[^a-z0-9]+/).some(x => x.startsWith(w));
function pasaFiltro(p) {
  if (filtro.talle) {
    const [clase, t] = filtro.talle.split(":");
    if (claseTalle(p) !== clase || !tallesLibres(p).includes(t)) return false;
  }
  const texto = [p.nombre, p.detalle, nombreLinea(p.cat), nombreTipo(tipoDe(p)), SINONIMOS[tipoDe(p)], ...(p.colores || []).map(c => c.nombre)].join(" ");
  return palabrasBuscadas().every(w => p.talles.some(t => t.toLowerCase() === w) ? tallesLibres(p).some(t => t.toLowerCase() === w) : empieza(texto, raiz(w)));
}
const palabrasBuscadas = () => sinTildes(filtro.q).split(/[^a-z0-9]+/).filter(w => w && !RELLENO.includes(w));
function pintarTalles() {
  const grupos = { ropa: new Set(), malla: new Set(), calzado: new Set() };
  PRODUCTOS.forEach(p => { const g = grupos[claseTalle(p)]; if (g) tallesLibres(p).forEach(t => g.add(t)); });
  const nombres = { ropa: "Ropa", malla: "Mallas (en número)", calzado: "Zapatillas y chanclas" };
  if (filtro.talle && !grupos[filtro.talle.split(":")[0]].has(filtro.talle.split(":")[1])) filtro.talle = "";
  $("#fTalle").innerHTML = `<option value="">Todos</option>` + Object.keys(grupos).filter(k => grupos[k].size).map(k =>
    `<optgroup label="${nombres[k]}">${ordenarTalles(grupos[k]).map(t => `<option value="${k}:${esc(t)}">${k === "ropa" ? "" : k === "malla" ? "Malla " : "Calzado "}${esc(t)}</option>`).join("")}</optgroup>`).join("");
  $("#fTalle").value = filtro.talle;
}
// "S, M y L" o "35 al 44" para la tarjeta
function tallesTxt(p) {
  const l = ordenarTalles(tallesLibres(p));
  if (!l.length) return "";
  if (l[0] === "U") return "Talle único";
  const corridos = l.length > 3 && l.every((t, i) => /^\d+$/.test(t) && +t === +l[0] + i);
  return `${l.length > 1 ? "Talles" : "Talle"} <b>${corridos ? `${l[0]} al ${l[l.length - 1]}` : esc(juntar(l))}</b>`;
}

function tarjeta(p) {
  const cols = p.colores || [];
  // Carrusel: si los colores tienen fotos distintas, la tarjeta las va pasando sola (ver "Carrusel de las tarjetas")
  const fotos = [...new Set(cols.map(c => c.foto).filter(Boolean))];
  const carrusel = fotos.length > 1 && !p.agotado;
  const fotoHtml = carrusel
    ? fotos.map((f, i) => `<img src="${esc(f)}"${srcset(f, TAM.card)} alt="${i ? "" : esc(p.nombre)}" loading="lazy" decoding="async"${i ? "" : ' class="on"'}>`).join("")
    : img(fotoDe(p), p.nombre);
  const tag = p.agotado ? "AGOTADO" : !rangoDe(p) ? "CONSULTAR" : p.etiqueta;
  const min = (rangoDe(p) || {}).min || 0, antes = p.agotado ? 0 : antesDe(p, min);
  return `<a class="card${p.agotado ? " is-agotado" : ""}" href="#p/${p.id}" data-cat="${esc(p.cat)}">
    <div class="card__media${carrusel ? " carrusel" : ""}">
      ${tag ? `<span class="card__tag">${esc(tag)}</span>` : ""}
      ${antes ? `<span class="card__off">-${offDe(antes, min)}%</span>` : ""}
      ${fotoHtml}
      <span class="card__quick">+ VER PRODUCTO</span>
    </div>
    <div class="card__info">
      <div>
        <h3 class="card__name">${esc(p.nombre)}</h3>
        <p class="card__cat">${esc(p.detalle || nombreLinea(p.cat))}${cols.length > 1 ? ` · ${cols.length} colores` : ""}</p>
        ${tallesTxt(p) ? `<p class="card__talles">${tallesTxt(p)}</p>` : ""}
        ${cols.length > 1 ? `<div class="puntos">${cols.map(c => `<i style="--sw:${esc(c.hex)}" title="${esc(c.nombre)}"${carrusel && c.foto ? ` data-foto="${fotos.indexOf(c.foto)}"${c.foto === fotos[0] ? ' class="on"' : ""}` : ""}></i>`).join("")}</div>` : ""}
      </div>
      <span class="card__price">${antes ? conTachado(p, min, precioTxt(p)) : precioTxt(p)}</span>
    </div>
  </a>`;
}
function pintarCatalogo() {
  const tipos = tiposActivos(), lineas = lineasActivas();
  if (catActual !== "todos" && !tipos.includes(catActual)) catActual = "todos";
  pintarTalles();
  const filtrando = Boolean(filtro.talle || palabrasBuscadas().length);
  const pasan = filtrando ? PRODUCTOS.filter(pasaFiltro) : PRODUCTOS;
  const cuantos = k => pasan.filter(p => !p.agotado && (k === "todos" || tipoDe(p) === k)).length;
  $("#filters").innerHTML = ["todos", ...tipos].filter(k => !filtrando || k === "todos" || k === catActual || pasan.some(p => tipoDe(p) === k)).map(k => `<button class="filter${k === catActual ? " is-active" : ""}" data-filter="${k}" aria-pressed="${k === catActual}">${k === "todos" ? "Todo" : esc(nombreTipo(k))} <small>${cuantos(k)}</small></button>`).join("");
  $("#footerLineas").innerHTML = tipos.map(k => `<a href="#cat/${k}">${esc(nombreTipo(k))}</a>`).join("");
  // Agrupados por tipo de prenda y, dentro de cada tipo, por marca; los agotados van al final
  const orden = p => tipos.indexOf(tipoDe(p)) * 100 + lineas.indexOf(p.cat);
  // Buscando "remera" van primero las remeras y después los conjuntos que la traen
  const enNombre = p => filtrando ? -palabrasBuscadas().filter(w => empieza(p.nombre, raiz(w))).length : 0;
  const lista = pasan.filter(p => catActual === "todos" || tipoDe(p) === catActual)
    .sort((a, b) => a.agotado - b.agotado || enNombre(a) - enNombre(b) || orden(a) - orden(b));
  const talleElegido = filtro.talle ? filtro.talle.split(":")[1] : "", hay = lista.filter(p => !p.agotado).length;
  $("#hallados").innerHTML = filtrando && lista.length ? `${hay ? `${hay} ${hay === 1 ? "producto" : "productos"}${talleElegido ? ` con stock en talle ${esc(talleElegido)}` : " con stock"}` : "Por ahora está agotado"}. <button class="link" data-limpiar>Ver todo</button>` : "";
  $("#productGrid").innerHTML = lista.length ? lista.map(tarjeta).join("") : `<div class="nada"><b>No encontramos eso${catActual === "todos" ? "" : ` en ${esc(nombreTipo(catActual))}`}</b>
    ${pasan.length ? `<button class="btn btn--white btn--sm" data-todas-cat>Ver ${pasan.length === 1 ? "el producto" : `los ${pasan.length} productos`} en otras secciones</button>` : `<span>Probá con otra palabra o con otro talle.</span>`}
    <button class="link" data-limpiar>Ver todos los productos</button>
    ${WHATSAPP ? `<a class="link" href="${esc(wa(`¡Hola POWER UP! Busco ${[filtro.q.trim(), talleElegido && "talle " + talleElegido].filter(Boolean).join(", ")}.`))}" target="_blank" rel="noopener">Preguntar si va a entrar</a>` : ""}</div>`;
  if (window.COMBO) COMBO.pintar();
  animarEntrada($("#vista-inicio"));
}
$("#filters").addEventListener("click", e => {
  const b = e.target.closest(".filter"); if (!b) return;
  catActual = b.dataset.filter; pintarCatalogo();
});
let esperaBuscar;
$("#buscar").addEventListener("input", e => { clearTimeout(esperaBuscar); esperaBuscar = setTimeout(() => { filtro.q = e.target.value; pintarCatalogo(); }, 200); });
$("#buscar").addEventListener("keydown", e => { if (e.key === "Enter") e.target.blur(); });   // en el celular cierra el teclado y se ven los resultados
$("#fTalle").addEventListener("change", e => { filtro.talle = e.target.value; pintarCatalogo(); });
$("#tienda").addEventListener("click", e => {
  if (e.target.closest("[data-todas-cat]")) { catActual = "todos"; pintarCatalogo(); }
  else if (e.target.closest("[data-limpiar]")) { filtro.q = filtro.talle = $("#buscar").value = ""; catActual = "todos"; pintarCatalogo(); }
});
// Lupa del encabezado: lleva al buscador desde cualquier parte
$("#irABuscar").addEventListener("click", () => {
  cerrarMenu();
  const ir = () => { $("#tienda").scrollIntoView({ behavior: "instant" }); $("#buscar").focus({ preventScroll: true }); };
  if (!$("#vista-inicio").hidden) return ir();
  location.hash = "tienda"; setTimeout(ir, 450);   // después de la transición entre vistas
});

// ---------- Página de producto ----------
const sel = { id: null, color: null, talle: null, foto: null };

// Cartel cuando tocan un talle sin stock: dice qué pasa, ofrece el mismo talle en otro color y "avisame por WhatsApp"
// Tabla de talles de las mallas (productos.js → guiaMallas): resalta el talle elegido, o los que tiene esta malla
function pintarGuia(p) {
  const filas = CATALOGO.guiaMallas || [], tiene = p.talles.map(String);
  const va = p.tipo === "mallas" && filas.some(f => tiene.includes(String(f[0])));
  $("#pGuia").hidden = !va;
  if (!va) return;
  $("#pGuiaFilas").innerHTML = filas.map(([t, cintura, largo]) => {
    const marca = sel.talle ? String(sel.talle) === String(t) : tiene.includes(String(t));
    return `<tr${marca ? ' class="es-tu-talle"' : ""}><th scope="row">${esc(t)}</th><td>${esc(cintura)} cm</td><td>${esc(largo)} cm</td></tr>`;
  }).join("");
}

function pintarSinStock(p, cols, colSel) {
  const box = $("#pSinStock"); if (!box) return;
  const st = sel.sinStock && sel.sinStock.id === p.id ? sel.sinStock.t : null;
  if (!st || talleDisponible(p, sel.color, st)) { box.innerHTML = ""; return; }
  const otros = cols.filter(c => c.id !== sel.color && talleDisponible(p, c.id, st));
  const aviso = `¡Hola POWER UP! Avisame cuando vuelva ${p.nombre}${colSel && cols.length > 1 ? " color " + colSel.nombre : ""} en talle ${st}.`;
  box.innerHTML = `<b>Sin stock en ${esc(st)}${colSel && cols.length > 1 ? " en " + esc(colSel.nombre) : ""}.</b>`
    + (otros.length ? `<span>En ${esc(st)} tenemos: ${otros.map(c => `<button type="button" class="otro-color" data-otro-color="${esc(c.id)}" data-t="${esc(st)}"><i style="--sw:${esc(c.hex)}"></i>${esc(c.nombre)}</button>`).join(" ")}</span>` : "")
    + `<a class="avisame" href="${wa(aviso)}" target="_blank" rel="noopener">🔔 Avisame por WhatsApp cuando vuelva</a>`;
}

// "Si comprás hoy, te llega entre el … y el …" (días hábiles estimados de productos.js → envio.diasEstimados)
function fechaLlegada() {
  const d = (CATALOGO.envio || {}).diasEstimados; if (!d || !d.min) return "";
  const habiles = n => { const f = new Date(); let k = 0; while (k < n) { f.setDate(f.getDate() + 1); const w = f.getDay(); if (w && w < 6) k++; } return f; };
  const txt = f => `${f.toLocaleDateString("es-AR", { weekday: "long" })} ${f.getDate()}/${f.getMonth() + 1}`;
  return d.max && d.max !== d.min ? `Si comprás hoy, te llega entre el <b>${txt(habiles(d.min))}</b> y el <b>${txt(habiles(d.max))}</b>` : `Si comprás hoy, te llega el <b>${txt(habiles(d.min))}</b>`;
}

function mostrarProducto(id) {
  const p = producto(id);
  // Un producto cargado desde el editor puede no estar todavía: se espera al stock actualizado antes de volver al inicio
  if (!p) { if (!stockListo) { productoPendiente = true; return; } location.hash = ""; return; }
  const cambia = sel.id !== id;
  if (cambia) medir("ViewContent", { content_ids: [String(id)], content_name: p.nombre, content_type: "product", value: (rangoDe(p) || {}).min || 0 });
  if (cambia) Object.assign(sel, { id, color: p.colores && p.colores.length === 1 ? p.colores[0].id : null, talle: null, foto: null });
  // Si venía filtrando por su talle en la tienda, ya queda elegido
  const [claseF, talleF] = filtro.talle.split(":");
  if (cambia && talleF && claseF === claseTalle(p) && talleDisponible(p, sel.color, talleF)) sel.talle = talleF;
  // Talle único (ej. neceser, talle "U"): queda elegido solo
  if (sel.talle == null && p.talles.length === 1 && talleDisponible(p, sel.color, p.talles[0])) sel.talle = p.talles[0];
  document.title = `${p.nombre} · POWER UP Store`;
  $("#migas").innerHTML = `<a href="#">Inicio</a> / <a href="#cat/${esc(tipoDe(p))}">${esc(nombreTipo(tipoDe(p)))}</a> / ${esc(p.nombre)}`;
  $("#pCat").textContent = [nombreLinea(p.cat), p.detalle].filter(Boolean).join(" · ");
  $("#pNombre").textContent = p.nombre;
  $("#pDesc").textContent = p.desc || "";
  $("#pDesc").hidden = !p.desc;
  $("#pFalta").textContent = "";
  $("#calcRes").innerHTML = "";
  pintarProducto();

  // Sugeridos: primero la misma marca (para armar el conjunto), después el mismo tipo de prenda
  const rel = PRODUCTOS.filter(x => x.id !== p.id && x.cat === p.cat);
  const otros = PRODUCTOS.filter(x => x.id !== p.id && x.cat !== p.cat).sort((a, b) => (tipoDe(b) === tipoDe(p)) - (tipoDe(a) === tipoDe(p)));
  const sugeridos = [...rel, ...otros].filter(x => !x.agotado).slice(0, 4);
  $("#grillaRel").innerHTML = sugeridos.map(tarjeta).join("");
  $("#relacionados").hidden = !sugeridos.length;
}
function pintarProducto() {
  const p = producto(sel.id);
  if (!p) return;
  const cols = p.colores || [];
  // Galería: una foto por color, sus fotos extra (fotos: [...]) y la foto general si la hay
  const fotos = [];
  cols.forEach(c => {
    if (c.foto) fotos.push({ src: c.foto, color: c.id });
    (c.fotos || []).forEach(src => fotos.push({ src, color: c.id }));
  });
  if (p.foto && !fotos.some(f => f.src === p.foto)) fotos.unshift({ src: p.foto, color: null });
  const actual = sel.foto || fotoDe(p, sel.color);
  $("#fotoGrande").innerHTML = img(actual, p.nombre, "grande").replace(' loading="lazy"', "");
  $("#miniaturas").innerHTML = fotos.length > 1 ? fotos.map(f => `<button data-foto="${esc(f.src)}" data-color="${esc(f.color || "")}" aria-pressed="${f.src === actual}" aria-label="Ver foto">${img(f.src, "", "chica").replace(' loading="lazy"', "")}</button>`).join("") : "";

  const colSel = colorDe(p, sel.color);
  const colAgotado = c => c.agotado || p.talles.every(t => c.sinTalle.includes(t));
  $("#pColoresBox").hidden = cols.length < 2;
  $("#pColorNombre").textContent = colSel ? colSel.nombre + (colAgotado(colSel) ? " · agotado" : "") : "· elegí uno";
  $("#pColores").innerHTML = cols.map(c => `<button class="swatch${colAgotado(c) ? " sin-stock" : ""}" data-c="${esc(c.id)}" aria-pressed="${sel.color === c.id}" aria-label="${esc(c.nombre)}${colAgotado(c) ? " (agotado)" : ""}" title="${esc(c.nombre)}${colAgotado(c) ? " · agotado" : ""}" style="--sw:${esc(c.hex)}"></button>`).join("");
  // Talle sin stock: se puede tocar y dice qué pasa (antes quedaba tachado y no respondía).
  // Idea de un reel guardado por el dueño (2026-12-09): "Sin stock en M" + otra opción + "avisame cuando vuelva" por WhatsApp.
  $("#pTalles").innerHTML = p.talles.map(t => { const hay = talleDisponible(p, sel.color, t);
    return `<button class="size${sel.talle === t ? " is-active" : ""}${hay ? "" : " sin"}" data-t="${esc(t)}" aria-pressed="${sel.talle === t}"${hay ? "" : ` aria-disabled="true" aria-label="Talle ${esc(t)}, sin stock"`}>${t === "U" ? "ÚNICO" : esc(t)}</button>`; }).join("");
  pintarSinStock(p, cols, colSel);
  pintarGuia(p);
  // Pocas unidades del talle elegido: se avisa
  const quedan = sel.color && sel.talle ? paresDe(p, sel.color, sel.talle) : null;
  $("#pQuedan").textContent = quedan > 0 && quedan <= 3 ? (quedan === 1 ? "¡Queda la última unidad de este talle!" : `¡Quedan solo ${quedan} unidades de este talle!`) : "";

  // Precio: el del color elegido; si todavía no eligió color, "Desde $X" cuando los colores cuestan distinto
  const precioSel = colSel ? precioDe(p, colSel.id) : 0;
  const tienePrecio = colSel ? precioSel > 0 : Boolean(rangoDe(p));
  const base = colSel ? precioSel : (rangoDe(p) || {}).min;
  const antes = p.agotado ? 0 : antesDe(p, base);
  const txtPrecio = colSel ? (precioSel > 0 ? pesos(precioSel) : "Consultar precio") : precioTxt(p);
  $("#pPrecio").innerHTML = antes ? `${conTachado(p, base, `<span>${txtPrecio}</span>`)} <em class="off">-${offDe(antes, base)}% OFF</em>` : txtPrecio;
  // Ahorro: contra el precio anterior y, en los conjuntos, contra comprar la remera y el short por separado
  const ahorros = [];
  if (antes) ahorros.push(`Ahorrás <b>${pesos(antes - base)}</b> sobre el precio anterior`);
  if (tipoDe(p) === "conjuntos" && base > 0) {
    const resto = p.nombre.replace(/^Conjunto /, "");
    const partes = ["Remera ", "Short "].map(pre => PRODUCTOS.find(x => x.nombre === pre + resto && !x.oculto));
    const separado = partes.every(Boolean) ? partes.reduce((a, x) => a + ((rangoDe(x) || {}).min || 0), 0) : 0;
    if (separado > base) ahorros.push(`Remera + short por separado: ${pesos(separado)}. Con el conjunto ahorrás <b>${pesos(separado - base)}</b>`);
  }
  $("#pAhorro").hidden = !ahorros.length;
  $("#pAhorro").innerHTML = ahorros.join("<br>");
  // Promo "llevá 2 mallas" (productos.js → descuento.packs.mallas): se avisa en la página del producto
  const pkm = ((CATALOGO.descuento || {}).packs || {}).mallas;
  const pk = p.pack === "mallas" && pkm && pkm.ahorro > 0 ? pkm : null;
  $("#pPack").hidden = !pk;
  if (pk) $("#pPack").innerHTML = `🔥 <b>Llevá ${esc(pk.nombre)} y ahorrás ${pesos(pk.ahorro)}</b>`;
  if (window.COMBO) COMBO.enProducto(p);
  $("#pTransf").hidden = !(transf && transf.porcentaje && base > 0);
  if (!$("#pTransf").hidden) $("#pTransf").innerHTML = `${colSel || !rangoDe(p) || rangoDe(p).min === rangoDe(p).max ? "" : "Desde "}<b>${pesos(Math.round(base * (100 - transf.porcentaje) / 100))}</b> con transferencia (${transf.porcentaje}% OFF)`;

  const llega = !p.agotado && tienePrecio ? fechaLlegada() : "";
  $("#pLlega").hidden = !llega; $("#pLlega").innerHTML = llega ? `🚚 ${llega} <span>(estimado, por correo)</span>` : "";

  const consulta = `¡Hola POWER UP! Quiero consultar por ${p.nombre}${colSel && cols.length > 1 ? " color " + colSel.nombre : ""}${sel.talle ? " talle " + sel.talle : ""}.`;
  const botonWa = texto => `<a class="btn btn--ghost btn--full btn--wa" href="${wa(consulta)}" target="_blank" rel="noopener">${texto}</a>`;
  if (p.agotado) $("#pAcciones").innerHTML = `<button class="btn btn--white btn--full" disabled>Agotado</button>` + botonWa("Consultar si vuelve a entrar");
  else if (colSel && colAgotado(colSel)) $("#pAcciones").innerHTML = `<button class="btn btn--white btn--full" disabled>Agotado en ${esc(colSel.nombre)}</button>` + botonWa("Consultar por WhatsApp");
  else if (tienePrecio) $("#pAcciones").innerHTML = `<button class="btn btn--white btn--full" id="agregarBtn">Agregar al carrito</button>` + botonWa("Consultar por WhatsApp");
  else $("#pAcciones").innerHTML = botonWa("Consultar precio por WhatsApp");
  if (window.DUDAS) DUDAS.enProducto(p);
  pintarComprarFijo();
}

// Botón "Agregar" fijo abajo en el celular mientras el botón de verdad no se ve (la foto ocupa toda la pantalla al entrar)
let accionesSeVen = true;
function pintarComprarFijo() {
  const b = $("#comprarFijo"), p = producto(sel.id), boton = $("#agregarBtn");
  const ver = Boolean(p && boton && !$("#vista-producto").hidden && !accionesSeVen);
  b.hidden = !ver;
  document.body.classList.toggle("con-comprar", ver);
  if (!ver) return;
  const precio = precioDe(p, sel.color) || (rangoDe(p) || {}).min || 0;
  const faltaColor = (p.colores || []).length > 1 && !sel.color;
  const txt = faltaColor ? (sel.talle ? "Elegí el color" : "Elegí color y talle") : sel.talle ? (sel.talle === "U" ? "Agregar al carrito" : `Agregar · talle ${esc(sel.talle)}`) : "Elegí tu talle";
  b.innerHTML = `<span>${txt}</span><b>${conTachado(p, precio, pesos(precio))}</b>`;
}
if ("IntersectionObserver" in window) new IntersectionObserver(es => { accionesSeVen = es[0].isIntersecting; pintarComprarFijo(); }).observe($("#pAcciones"));
$("#comprarFijo").addEventListener("click", () => {
  const p = producto(sel.id);
  if (p && sel.talle && (!(p.colores || []).length || sel.color)) { $("#agregarBtn").click(); return; }
  $("#pTalles").scrollIntoView({ behavior: SIN_MOVIMIENTO ? "auto" : "smooth", block: "center" });
  setTimeout(() => $("#agregarBtn") && $("#agregarBtn").click(), SIN_MOVIMIENTO ? 0 : 450);   // muestra "Elegí tu talle" y sacude los talles
});
$("#vista-producto").addEventListener("click", e => {
  const p = producto(sel.id); if (!p) return;
  const f = e.target.closest("[data-foto]");
  if (f && f.closest("#miniaturas")) { sel.foto = f.dataset.foto; if (f.dataset.color) { sel.color = f.dataset.color; if (sel.talle && !talleDisponible(p, sel.color, sel.talle)) sel.talle = null; } pintarProducto(); return; }
  const s = e.target.closest(".swatch");
  if (s) {
    sel.color = s.dataset.c; sel.foto = null; $("#pFalta").textContent = "";
    if (sel.talle && !talleDisponible(p, sel.color, sel.talle)) sel.talle = null; // ese talle no hay en este color
    pintarProducto(); return;
  }
  const otro = e.target.closest("[data-otro-color]");
  if (otro) { sel.color = otro.dataset.otroColor; sel.talle = otro.dataset.t; sel.foto = null; sel.sinStock = null; $("#pFalta").textContent = ""; pintarProducto(); return; }
  const t = e.target.closest(".size");
  if (t && t.classList.contains("sin")) { sel.sinStock = { id: p.id, t: t.dataset.t }; sel.talle = null; pintarProducto(); return; }
  if (t) { sel.talle = t.dataset.t; sel.sinStock = null; $("#pFalta").textContent = ""; pintarProducto(); return; }
  if (e.target.closest("#agregarBtn")) {
    const faltaColor = (p.colores || []).length && !sel.color;
    if (faltaColor || !sel.talle) {
      $("#pFalta").textContent = faltaColor && !sel.talle ? "Elegí el color y tu talle." : faltaColor ? "Elegí un color." : "Elegí tu talle.";
      const box = faltaColor ? $("#pColores") : $("#pTalles"); box.classList.remove("shake"); void box.offsetWidth; box.classList.add("shake");
      return;
    }
    agregar(p.id, sel.color, sel.talle);
    if (navigator.vibrate) try { navigator.vibrate(12); } catch (e) {}   // toquecito en el celular (Android)
    toast(`${p.nombre} (${sel.talle}) agregado`);
    setTimeout(abrirCarrito, SIN_MOVIMIENTO ? 0 : 350);
  }
});

// Zoom de la foto grande al pasar el mouse (solo compu): sigue al puntero para ver los estampados de cerca
if (matchMedia("(hover: hover) and (pointer: fine)").matches) {
  const fg = $("#fotoGrande");
  fg.addEventListener("mousemove", e => {
    const im = fg.querySelector("img"); if (!im) return;
    const r = fg.getBoundingClientRect();
    im.style.transformOrigin = `${(e.clientX - r.left) / r.width * 100}% ${(e.clientY - r.top) / r.height * 100}%`;
    fg.classList.add("zoom");
  });
  fg.addEventListener("mouseleave", () => fg.classList.remove("zoom"));
}

// Calculadora de envío en la página de producto
const opcionesProv = `<option value="">Provincia</option>` + PROVINCIAS.map(p => `<option>${p}</option>`).join("");
$("#calcProv").innerHTML = opcionesProv;
$("#ckProv").innerHTML = opcionesProv;
const zonaGuardada = leer("powerup-cp", {});
$("#calcCP").value = zonaGuardada.cp || ""; $("#calcProv").value = zonaGuardada.provincia || "";
const diasTxt = d => d && d.min ? (d.max && d.max !== d.min ? `Llega entre ${d.min} y ${d.max} días hábiles` : `Llega en ${d.min} días hábiles`) : "";

$("#calcForm").addEventListener("submit", async e => {
  e.preventDefault();
  const cp = $("#calcCP").value.trim(), provincia = $("#calcProv").value;
  if (!/\d{4}/.test(cp) || !provincia) { $("#calcRes").innerHTML = `<p class="aviso-error">Ingresá tu código postal y provincia.</p>`; return; }
  escribir("powerup-cp", { cp, provincia });
  $("#calcRes").innerHTML = `<p class="cargando">Calculando…</p>`;
  try {
    const r = await api("/api/cotizar-envio", { cp, provincia, items: [{ id: sel.id, color: sel.color, cant: 1 }] });
    $("#calcRes").innerHTML = `<ul class="opciones-envio">${r.opciones.map(o => `<li><span>${esc(o.nombre)}<small>${esc(o.tipo === "local" ? o.detalle : diasTxt(o.dias))}</small></span><b class="${o.precio ? "" : "ok"}">${o.precio ? pesos(o.precio) : "Gratis"}</b></li>`).join("")}</ul>`;
  } catch (err) {
    $("#calcRes").innerHTML = `<p class="aviso-error">${esc(err.message)}</p>`;
  }
});

// ---------- Checkout por pasos ----------
const ck = { paso: 1, cot: null, opcion: null, sucursal: null };
const datos = leer("powerup-datos", {});
[["ckEmail", "email"], ["ckNombre", "nombre"], ["ckTel", "telefono"], ["ckDni", "dni"], ["ckCalle", "calle"], ["ckNum", "numero"], ["ckPiso", "piso"], ["ckLoc", "localidad"]]
  .forEach(([id, k]) => { if (datos[k]) document.getElementById(id).value = datos[k]; });
$("#ckCP").value = zonaGuardada.cp || ""; $("#ckProv").value = zonaGuardada.provincia || "";
const val = id => document.getElementById(id).value.trim();
const opcionLocal = () => ({ id: "local", tipo: "local", nombre: LOCAL.nombre || "Retiro en persona", precio: 0, detalle: LOCAL.direccion });

function mostrarCheckout() {
  if (!carrito.length || hayConsultar() || !cobraOnline) { location.hash = ""; setTimeout(abrirCarrito, 60); return; }   // se abre después del cambio de dirección (que cierra el carrito)
  document.title = "Finalizar compra · POWER UP Store";
  medir("InitiateCheckout", { value: cuenta().total, num_items: carrito.reduce((a, i) => a + i.cant, 0), content_ids: carrito.map(i => String(i.id)), content_type: "product" });
  // Si ya calculó el envío en la página del producto, se completa solo
  const z = leer("powerup-cp", {});
  if (!val("ckCP") && z.cp) { $("#ckCP").value = z.cp; $("#ckProv").value = z.provincia || ""; }
  pintarCheckout();
}
function pintarCheckout() {
  // Resumen
  $("#resLineas").innerHTML = carrito.map(i => { const p = producto(i.id); return `
    <div class="linea"><div class="linea__img">${img(fotoDe(p, i.color), p.nombre, "chica")}<span class="q">${i.cant}</span></div>
      <div><b>${esc(p.nombre)}</b><span>${esc(detalleItem(i))}</span></div><div class="m">${pesos(precioDe(p, i.color) * i.cant)}</div></div>`; }).join("");
  const envio = ck.opcion ? ck.opcion.precio : null;
  const cta = cuenta();
  $("#resCuentas").innerHTML = `<div><span>Subtotal</span><span>${pesos(cta.subtotal)}</span></div>
    ${cta.descuentoPack ? `<div class="ok"><span>Promo ${esc(cta.packs.map(x => x.nombre).join(" + "))}</span><span>−${pesos(cta.descuentoPack)}</span></div>` : ""}
    ${cta.porcentaje ? `<div class="ok"><span>Descuento ${cta.porcentaje}% OFF</span><span>−${pesos(cta.descuento)}</span></div>` : ""}
    ${cta.porcentajeCupon ? `<div class="ok"><span>Código ${esc(cupon.codigo)} · ${cta.porcentajeCupon}% OFF</span><span>−${pesos(cta.descuentoCupon)}</span></div>` : ""}
    <div><span>Envío</span><span>${envio == null ? '<span class="gris">Se calcula en el paso 2</span>' : envio ? pesos(envio) : '<span class="ok">Gratis</span>'}</span></div>
    <div class="tot"><span>Total</span><span>${pesos(cta.total + (envio || 0))}</span></div>`;
  if (!$("#pagar").disabled) $("#pagarTxt").textContent = pagoTarjeta.brick ? "Pagar con mi cuenta de Mercado Pago" : `Pagar ${pesos(cta.total + (envio || 0))} con Mercado Pago`;
  pintarAvisoTransf();
  // Transferencia: mismo pedido con el descuento extra (sobre los productos, no sobre el envío)
  $("#conTransf").hidden = !(transf && transf.porcentaje);
  if (transf && transf.porcentaje) {
    const ct = cuenta(transf.porcentaje);
    $("#pctTransf").textContent = transf.porcentaje;
    $("#totalTransf").textContent = pesos(ct.total + (envio || 0));
    $("#ahorroTransf").textContent = ` (ahorrás ${pesos(ct.descuentoTransferencia)})`;
  }
  pintarCupon();

  // Pasos
  for (let n = 1; n <= 3; n++) {
    const el = $("#paso" + n);
    el.classList.toggle("cerrado", n !== ck.paso);
    el.classList.toggle("bloqueado", n > ck.paso);
    const li = document.querySelector(`#pasosCk li[data-p="${n}"]`);
    li.classList.toggle("hecho", n < ck.paso);
    if (n === ck.paso) li.setAttribute("aria-current", "step"); else li.removeAttribute("aria-current");
    const ed = el.querySelector("[data-editar]"); if (ed) ed.hidden = !(n < ck.paso);
    const res = $("#res" + n); if (res) res.hidden = !(n < ck.paso);
  }
  $("#res1").textContent = [val("ckNombre"), val("ckTel"), val("ckEmail")].filter(Boolean).join(" · ");
  if (ck.opcion) {
    const o = ck.opcion;
    $("#res2").textContent = o.tipo === "local" ? `${o.nombre} · ${o.detalle || ""}`
      : o.tipo === "sucursal" ? `${o.nombre} · ${ck.sucursal ? ck.sucursal.nombre : ""}`
      : `${o.nombre} · ${val("ckCalle")} ${val("ckNum")}${val("ckPiso") ? " " + val("ckPiso") : ""}, ${val("ckLoc")}`;
  }
  pintarOpciones();
  pintarTarjeta();
}
function irPaso(n) { ck.paso = n; pintarCheckout(); $("#paso" + n).scrollIntoView({ behavior: SIN_MOVIMIENTO ? "auto" : "smooth", block: "start" }); }

$("#vista-checkout").addEventListener("click", e => {
  const ed = e.target.closest("[data-editar]");
  if (ed) irPaso(+ed.dataset.editar);
});

// Paso 1: datos
// Al corregir un campo marcado en rojo, se le saca la marca
document.addEventListener("input", e => { if (e.target.classList && e.target.classList.contains("mal")) e.target.classList.remove("mal"); });
$("#form1").addEventListener("submit", e => {
  e.preventDefault();
  $$("#form1 .in").forEach(i => i.classList.remove("mal"));
  const faltan = [];
  const marcar = (id, txt) => { document.getElementById(id).classList.add("mal"); faltan.push(txt); };
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(val("ckEmail"))) marcar("ckEmail", "tu email");
  if (val("ckNombre").split(/\s+/).length < 2) marcar("ckNombre", "tu nombre y apellido");
  if (val("ckTel").replace(/\D/g, "").length < 8) marcar("ckTel", "tu teléfono con código de área");
  if (!/^\d{7,8}$/.test(val("ckDni").replace(/\D/g, ""))) marcar("ckDni", "tu DNI (7 u 8 números)");
  if (faltan.length) { $("#falta1").textContent = "Completá " + juntar(faltan) + "."; $("#form1 .mal").focus(); return; }
  $("#falta1").textContent = "";
  guardarDatos();
  irPaso(2);
  if (!ck.cot && val("ckCP") && $("#ckProv").value) cotizarCheckout();
  medirPaso("CheckoutEntrega", { value: cuenta().total });
  anotarCarrito(2);
});
// Rescate de carritos: si no termina de pagar, al local le llega su WhatsApp para escribirle (api/_abandonos.js)
function anotarCarrito(paso) {
  fetch("/api/club", { method: "POST", headers: { "Content-Type": "application/json" }, keepalive: true,
    body: JSON.stringify({ accion: "abandono", paso, nombre: val("ckNombre"), telefono: val("ckTel"), email: val("ckEmail"),
      envio: ck.opcion ? ck.opcion.precio : null, items: carrito.map(i => ({ id: i.id, color: i.color, talle: i.talle, cant: i.cant })) })
  }).catch(() => {});
}
function guardarDatos() {
  escribir("powerup-datos", { email: val("ckEmail"), nombre: val("ckNombre"), telefono: val("ckTel"), dni: val("ckDni"),
    calle: val("ckCalle"), numero: val("ckNum"), piso: val("ckPiso"), localidad: val("ckLoc") });
}

// Paso 2: entrega
$("#formCP").addEventListener("submit", e => { e.preventDefault(); cotizarCheckout(); });
["ckCP", "ckProv"].forEach(id => document.getElementById(id).addEventListener("change", () => { ck.cot = null; ck.opcion = null; ck.sucursal = null; pintarCheckout(); }));

async function cotizarCheckout() {
  const cp = val("ckCP"), provincia = $("#ckProv").value;
  if (!/\d{4}/.test(cp) || !provincia) { $("#falta2").textContent = "Ingresá tu código postal y provincia."; return; }
  escribir("powerup-cp", { cp, provincia });
  $("#falta2").textContent = "";
  ck.cot = null; ck.opcion = null; ck.sucursal = null;
  $("#opcionesCk").innerHTML = `<p class="cargando">Buscando opciones de envío…</p>`;
  try {
    ck.cot = await api("/api/cotizar-envio", { cp, provincia, localidad: val("ckLoc"), items: carrito.map(i => ({ id: i.id, color: i.color, cant: i.cant })) });
  } catch (err) {
    $("#opcionesCk").innerHTML = "";
    // Si no se puede cotizar y hay retiro en persona, se ofrece igual
    ck.cot = LOCAL ? { opciones: [opcionLocal()] } : null;
    $("#falta2").textContent = err.message;
  }
  pintarCheckout();
}
function pintarOpciones() {
  if (!ck.cot) { if (!$("#opcionesCk .cargando")) $("#opcionesCk").innerHTML = ""; $("#ckDomicilio").hidden = true; $("#ckSucursal").hidden = true; return; }
  $("#opcionesCk").innerHTML = ck.cot.opciones.map(o => `
    <label class="radio"><input type="radio" name="opcion" value="${esc(o.id)}"${ck.opcion && ck.opcion.id === o.id ? " checked" : ""}>
      <span class="txt"><b>${esc(o.nombre)}</b><small>${esc(o.tipo === "local" ? o.detalle : o.tipo === "sucursal" ? `${diasTxt(o.dias) || "Retirás en la sucursal que elijas"}` : diasTxt(o.dias))}</small></span>
      <span class="pr">${o.precio ? pesos(o.precio) : `<span class="ok">Gratis</span>`}${o.precioOriginal > o.precio ? `<br><s>${pesos(o.precioOriginal)}</s>` : ""}</span>
    </label>`).join("");
  const o = ck.opcion;
  $("#ckDomicilio").hidden = !o || o.tipo !== "domicilio";
  $("#ckSucursal").hidden = !o || o.tipo !== "sucursal";
  if (o && o.tipo === "sucursal") {
    $("#listaSucursales").innerHTML = o.sucursales.map(s => `
      <label class="radio"><input type="radio" name="sucursal" value="${esc(s.id)}"${ck.sucursal && ck.sucursal.id === s.id ? " checked" : ""}>
        <span class="txt"><b>${esc(s.nombre)}</b><small>${esc(s.direccion)}${s.horario ? " · " + esc(s.horario) : ""}</small></span></label>`).join("");
  }
}
$("#paso2").addEventListener("change", e => {
  if (e.target.name === "opcion") { ck.opcion = ck.cot.opciones.find(o => o.id === e.target.value); ck.sucursal = null; $("#falta2").textContent = ""; pintarCheckout(); }
  if (e.target.name === "sucursal") { ck.sucursal = ck.opcion.sucursales.find(s => s.id === e.target.value); $("#falta2").textContent = ""; }
});
$("#continuar2").addEventListener("click", () => {
  $$("#paso2 .in").forEach(i => i.classList.remove("mal"));
  const o = ck.opcion;
  if (!ck.cot) { $("#falta2").textContent = "Ingresá tu código postal y tocá “Ver opciones de envío”."; return; }
  if (!o) { $("#falta2").textContent = "Elegí cómo querés recibir tu pedido."; return; }
  const faltan = [];
  const marcar = (id, txt) => { document.getElementById(id).classList.add("mal"); faltan.push(txt); };
  if (o.tipo === "domicilio") {
    if (!val("ckCalle")) marcar("ckCalle", "la calle");
    if (!val("ckNum")) marcar("ckNum", "el número");
    if (!val("ckLoc")) marcar("ckLoc", "la localidad");
  }
  if (o.tipo === "sucursal") {
    if (!val("ckLoc")) marcar("ckLoc", "la localidad");
    if (!ck.sucursal && !faltan.length) { $("#falta2").textContent = "Elegí la sucursal del correo donde vas a retirar."; return; }
  }
  if (faltan.length) { $("#falta2").textContent = "Completá " + juntar(faltan) + "."; return; }
  $("#falta2").textContent = "";
  guardarDatos();
  irPaso(3);
  medirPaso("CheckoutPago", { value: cuenta().total + (o.precio || 0), envio: o.precio || 0, tipo_envio: o.tipo });
  anotarCarrito(3);
});

// Paso 3: pago
function datosPedido() {
  const o = ck.opcion;
  return {
    items: carrito.map(i => ({ id: i.id, talle: i.talle, color: i.color, cant: i.cant })),
    cliente: { nombre: val("ckNombre"), telefono: val("ckTel"), email: val("ckEmail"), dni: val("ckDni") },
    entrega: { opcion: o.id, sucursal: ck.sucursal ? ck.sucursal.id : null, cp: val("ckCP"), provincia: $("#ckProv").value,
      localidad: val("ckLoc"), calle: val("ckCalle"), numero: val("ckNum"), piso: val("ckPiso") },
    ...(cupon ? { cupon: cupon.codigo } : {})
  };
}
// Si al pagar el servidor dice que el código ya no sirve, se saca para que pueda seguir sin él
function revisarErrorCupon(msj) {
  if (!cupon || !/código/i.test(msj)) return;
  ponerCupon(null);
  $("#errCupon").textContent = msj;
}
function recordarPedido(numero, total, cliente) {
  escribir("powerup-ultimo-pedido", {
    numero, total,
    lineas: carrito.map(i => `${i.cant} x ${producto(i.id).nombre} - ${detalleItem(i)}`),
    cliente, entrega: $("#res2").textContent, local: ck.opcion.tipo === "local"
  });
}
$("#pagar").addEventListener("click", async () => {
  const o = ck.opcion;
  if (!o) { irPaso(2); return; }
  const pedido = datosPedido();
  $("#pagar").disabled = true; $("#pagarTxt").textContent = "Conectando con Mercado Pago…"; $("#falta3").textContent = "";
  try {
    const r = await api("/api/crear-pago", pedido);
    recordarPedido(r.pedido, totalProductos() + o.precio, pedido.cliente);
    location.href = r.url;
  } catch (err) {
    $("#pagar").disabled = false; revisarErrorCupon(err.message); pintarCheckout();
    $("#falta3").textContent = err.message;
    if (/agot|quedan|queda 1/i.test(err.message)) actualizarStock();   // algo se agotó mientras compraba
  }
});

// ---------- Pago por transferencia ----------
$("#pagarTransf").addEventListener("click", async () => {
  const o = ck.opcion;
  if (!o) { irPaso(2); return; }
  const pedido = datosPedido();
  const b = $("#pagarTransf"); b.disabled = true; b.textContent = "Registrando tu pedido…"; $("#falta3").textContent = "";
  try {
    const r = await api("/api/transferencia", pedido);
    const lineas = carrito.map(i => `${i.cant} x ${producto(i.id).nombre} - ${detalleItem(i)}`);
    carrito = []; escribir("powerup-carrito", carrito); cupon = null; escribir("powerup-cupon", null); pintarCarrito();
    const c = r.cuenta || {};
    const dato = (t, v, copiar) => v ? `<div class="dato-transf"><span>${t}</span><b>${esc(v)}</b>${copiar ? `<button class="link" data-copiar="${esc(copiar)}">Copiar</button>` : ""}</div>` : "";
    const hayDatos = Boolean(c.alias || c.cbu);
    const msj = hayDatos ? `¡Hola POWER UP! Hice la transferencia del pedido ${r.pedido} por ${pesos(r.total)}. Te mando el comprobante.`
      : `¡Hola POWER UP! Hice el pedido ${r.pedido} para pagar con transferencia (${pesos(r.total)}). ¿Me pasan el alias?`;
    $("#resTit").textContent = "¡Pedido reservado!";
    $("#resCuerpo").innerHTML = (hayDatos
      ? `<p class="m0">Tu pedido <b>${esc(r.pedido)}</b> quedó reservado. Para confirmarlo, transferí <b>${pesos(r.total)}</b> a esta cuenta:</p>
      <div class="datos-transf">${dato("Alias", c.alias, c.alias)}${dato("CBU/CVU", c.cbu, c.cbu)}${dato("Titular", c.titular)}${dato("Banco", c.banco)}${dato("Monto", pesos(r.total), String(r.total).replace(".", ","))}</div>`
      : `<p class="m0">Tu pedido <b>${esc(r.pedido)}</b> quedó reservado con el descuento. Tenés que transferir <b>${pesos(r.total)}</b>: escribinos por WhatsApp y te pasamos el alias para hacerlo.</p>`) + `
      <ul>${lineas.map(l => `<li>${esc(l)}</li>`).join("")}</ul>
      <p class="m0">Después mandanos el comprobante por WhatsApp. Cuando veamos el pago, te avisamos y preparamos tu pedido.</p>
      ${WHATSAPP ? `<a class="btn btn--white btn--full btn--wa" href="${wa(msj)}" target="_blank" rel="noopener">${hayDatos ? "Mandar comprobante por WhatsApp" : "Pedir el alias por WhatsApp"}</a>` : ""}`;
    history.pushState(null, "", location.pathname); ruta();   // vuelve al inicio sin cerrar el cartel
    $("#resultado").hidden = false;
  } catch (err) {
    $("#falta3").textContent = err.message;
    revisarErrorCupon(err.message);
    if (/agot|quedan|queda 1/i.test(err.message)) actualizarStock();
  }
  b.disabled = false; b.textContent = "Confirmar y pagar con transferencia";
});
document.addEventListener("click", e => {
  const b = e.target.closest("[data-copiar]"); if (!b) return;
  if (navigator.clipboard) navigator.clipboard.writeText(b.dataset.copiar).then(() => { b.textContent = "¡Copiado!"; setTimeout(() => { b.textContent = "Copiar"; }, 1500); });
});
$("#seguirComprando").addEventListener("click", e => { e.preventDefault(); location.hash = "tienda"; });

// ---------- Pago con tarjeta dentro de la página (formulario de Mercado Pago) ----------
// Los datos de la tarjeta los carga el formulario de Mercado Pago, que los convierte en un código de un solo uso:
// a nuestro servidor solo llega ese código. Si falta la clave pública, se paga solo con el botón de Mercado Pago.
const pagoTarjeta = { clave: undefined, mp: null, brick: null, monto: null, armando: false };
function cargarScript(src) {
  return new Promise((ok, mal) => { const s = document.createElement("script"); s.src = src; s.onload = ok; s.onerror = mal; document.head.appendChild(s); });
}
async function prepararTarjeta() {
  if (pagoTarjeta.clave === undefined) {
    try { pagoTarjeta.clave = (await configPublica).mpPublicKey || null; } catch (e) { pagoTarjeta.clave = null; }
  }
  if (!pagoTarjeta.clave) return false;
  if (!window.MercadoPago) { try { await cargarScript("https://sdk.mercadopago.com/js/v2"); } catch (e) { pagoTarjeta.clave = null; return false; } }
  if (!pagoTarjeta.mp) pagoTarjeta.mp = new MercadoPago(pagoTarjeta.clave, { locale: "es-AR" });
  return true;
}
function sacarTarjeta() {
  if (pagoTarjeta.brick) { try { pagoTarjeta.brick.unmount(); } catch (e) {} }
  pagoTarjeta.brick = null; pagoTarjeta.monto = null;
}
async function pintarTarjeta() {
  const enPago = !$("#vista-checkout").hidden && ck.paso === 3 && ck.opcion;
  if (!enPago) { sacarTarjeta(); return; }
  const monto = Math.round((totalProductos() + (ck.opcion.precio || 0)) * 100) / 100;
  if ((pagoTarjeta.brick && pagoTarjeta.monto === monto) || pagoTarjeta.armando) return;
  pagoTarjeta.armando = true;
  try {
    if (!(await prepararTarjeta())) { $("#conTarjeta").hidden = true; return; }
    sacarTarjeta();
    $("#conTarjeta").hidden = false; $("#tarjetaCargando").hidden = false;
    $("#textoMP").textContent = "Pagá con tu cuenta de Mercado Pago (dinero en cuenta o tarjetas guardadas).";
    $("#pagarTxt").textContent = "Pagar con mi cuenta de Mercado Pago";
    pagoTarjeta.monto = monto;
    pagoTarjeta.brick = await pagoTarjeta.mp.bricks().create("cardPayment", "tarjetaBrick", {
      initialization: { amount: monto, payer: { email: val("ckEmail") } },
      customization: {
        visual: { style: { theme: "default", customVariables: { baseColor: "#000000", borderRadiusLarge: "0px", borderRadiusMedium: "0px", borderRadiusSmall: "0px" } } },
        paymentMethods: { maxInstallments: 12 }
      },
      callbacks: {
        onReady: () => { $("#tarjetaCargando").hidden = true; },
        onError: err => { console.error("Formulario de tarjeta", err); },
        onSubmit: formData => pagarConTarjeta(formData)
      }
    });
  } catch (e) {
    console.error("No se pudo cargar el formulario de tarjeta", e);
    $("#conTarjeta").hidden = true;
  } finally { pagoTarjeta.armando = false; }
}
async function pagarConTarjeta(formData) {
  $("#falta3").textContent = "";
  const pedido = datosPedido();
  try {
    const r = await api("/api/pagar-tarjeta", { ...pedido, tarjeta: formData });
    if (r.estado === "aprobado" || r.estado === "pendiente") {
      recordarPedido(r.pedido, r.total, pedido.cliente);
      location.href = `${location.pathname}?pago=${r.estado}`;
      return;
    }
    $("#falta3").textContent = r.error || "El pago fue rechazado. Probá con otra tarjeta.";
  } catch (err) {
    $("#falta3").textContent = err.message;
    revisarErrorCupon(err.message);
    if (/agot|quedan|queda 1/i.test(err.message)) actualizarStock();
  }
  // El código de la tarjeta sirve una sola vez: se vuelve a armar el formulario para reintentar
  sacarTarjeta(); setTimeout(pintarTarjeta, 50);
  $("#falta3").scrollIntoView({ behavior: SIN_MOVIMIENTO ? "auto" : "smooth", block: "center" });
}

// ---------- Código de descuento (checkout) ----------
let bienvenida = null;   // { porcentaje } si el cartel de bienvenida está activo (lo confirma /api/config)
function ponerCupon(c) {
  cupon = c; escribir("powerup-cupon", c);
  pintarCarrito();
  if (!$("#vista-checkout").hidden) pintarCheckout();
}
function pintarCupon() {
  const hayCodigos = Object.values(CATALOGO.codigos || {}).some(c => !c.hasta || Date.now() < new Date(c.hasta).getTime());
  $("#cuponBox").hidden = !bienvenida && !cupon && !hayCodigos;
  $("#formCupon").hidden = Boolean(cupon);
  $("#cuponOk").hidden = !cupon;
  if (cupon) $("#cuponOk").innerHTML = `✓ Código <b>${esc(cupon.codigo)}</b> aplicado: ${cupon.porcentaje}% OFF en los productos (un código por compra). <button class="link" id="quitarCupon" type="button">Quitar</button>`;
}
$("#formCupon").addEventListener("submit", async e => {
  e.preventDefault();
  const codigo = $("#inCupon").value.trim();
  if (!codigo) { $("#errCupon").textContent = "Escribí el código."; return; }
  const b = $("#aplicarCupon"); b.disabled = true; $("#errCupon").textContent = "";
  try { const r = await api("/api/club", { accion: "cupon", codigo }); $("#inCupon").value = ""; ponerCupon({ codigo: r.codigo, porcentaje: r.porcentaje, ...(r.hasta ? { hasta: r.hasta } : {}) }); toast(`¡${r.porcentaje}% OFF aplicado!`); }
  catch (err) { $("#errCupon").textContent = err.message; }
  b.disabled = false;
});
$("#cuponBox").addEventListener("click", e => { if (e.target.closest("#quitarCupon")) { ponerCupon(null); $("#errCupon").textContent = ""; } });

// ---------- Cartel de bienvenida y club (email → código de descuento) ----------
const SUSC = "powerup-suscripto", CERRADO = "powerup-bienv-cerrado";
function abrirBienvenida() {
  if (!bienvenida || leer(SUSC, false) || cupon) return;
  if (!$("#vista-checkout").hidden || $("#cart").classList.contains("is-open") || !$("#resultado").hidden || $("#nav").classList.contains("is-open")) return;
  $("#bienvenida").hidden = false;
  medir("ViewContent", { content_name: "Cartel de bienvenida" });
}
function cerrarBienvenida() {
  if ($("#bienvenida").hidden) return;
  $("#bienvenida").hidden = true;
  if (!leer(SUSC, false)) escribir(CERRADO, Date.now());   // no vuelve a aparecer por 3 días
}
document.addEventListener("click", e => {
  if (e.target.closest("[data-cerrar-bienv]") || e.target === $("#bienvenida")) cerrarBienvenida();
  const cp = e.target.closest("[data-copiar-cupon]");
  if (cp && navigator.clipboard) navigator.clipboard.writeText(cp.dataset.copiarCupon).then(() => { cp.textContent = "¡Copiado!"; });
});
document.addEventListener("submit", async e => {
  const f = e.target.closest("[data-form-susc]"); if (!f) return;
  e.preventDefault();
  const caja = f.closest(".bienv__cuerpo, .club__box");
  const err = caja.querySelector("[data-err-susc]"), ok = caja.querySelector("[data-ok-susc]");
  const email = f.email.value.trim();
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]{2,}$/.test(email)) { err.textContent = "Ingresá un email válido."; f.email.focus(); return; }
  const b = f.querySelector("button"); b.disabled = true; err.textContent = "";
  try {
    const r = await api("/api/club", { accion: "suscribir", email, origen: f.dataset.formSusc });
    escribir(SUSC, true);
    if (f.dataset.formSusc === "cartel") $("#club").hidden = true;
    medir("Lead", { content_name: "Suscripción" });
    if (r.codigo) ponerCupon({ codigo: r.codigo, porcentaje: r.porcentaje });   // sin email al cliente: se aplica solo
    ok.innerHTML = r.usado ? `<b class="club__okTit">¡YA ESTABAS ADENTRO!</b><p>Ese email ya usó su código de regalo. Igual te vamos a avisar de todos los drops nuevos.</p>`
      : r.codigo ? `<b class="club__okTit">¡LISTO! 🎁</b><p>Este es tu código de <b>${r.porcentaje}% OFF</b>. Ya quedó aplicado en tu carrito:</p>
        <div class="club__codigo"><span>${esc(r.codigo)}</span><button type="button" class="link" data-copiar-cupon="${esc(r.codigo)}">Copiar</button></div>`
      : `<b class="club__okTit">¡LISTO! 🎁</b><p>${r.nuevo ? "Te mandamos" : "Te volvimos a mandar"} tu código de <b>${r.porcentaje}% OFF</b> a <b>${esc(email)}</b>. Si no lo ves en unos minutos, fijate en Promociones o Spam.</p>`;
    ok.innerHTML += f.dataset.formSusc === "cartel" ? `<button type="button" class="btn btn--white btn--full" data-cerrar-bienv>Ir a la tienda</button>` : "";
    ok.hidden = false;
    caja.querySelectorAll("[data-form-wrap], .club__form, .club__legal").forEach(x => { x.hidden = true; });
  } catch (er) { err.textContent = er.message; }
  b.disabled = false;
});
configPublica.then(c => {
  bienvenida = c && c.bienvenida ? c.bienvenida : null;
  if (!bienvenida) return;
  $$("[data-pct-club]").forEach(el => { el.textContent = bienvenida.porcentaje; });
  $("#club").hidden = leer(SUSC, false);
  $$("[data-club-cta]").forEach(a => { a.hidden = leer(SUSC, false); });
  animarEntrada($("#club"));
  if (!$("#vista-checkout").hidden) pintarCheckout();
  // No aparece al entrar: espera a que el cliente ya haya visto el catálogo (pasó la grilla de productos o
  // abrió un producto) y lleve al menos 25 s en la tienda. Si no se suscribió ni lo cerró hace poco.
  const cerrado = leer(CERRADO, 0);
  if (leer(SUSC, false) || Date.now() - cerrado <= 3 * 864e5) return;
  const t0 = Date.now(), MIN = 25000;
  let armado = true;
  const vio = () => {
    if (!armado) return;
    const t = $("#tienda"), enInicio = !$("#vista-inicio").hidden;
    const pasoCatalogo = enInicio && t && t.getBoundingClientRect().bottom < innerHeight * 0.6;
    const abrioProducto = !$("#vista-producto").hidden;
    if (!pasoCatalogo && !abrioProducto) return;
    armado = false;
    window.removeEventListener("scroll", vio); window.removeEventListener("hashchange", vio);
    const mostrar = (n = 0) => {
      const falta = MIN - (Date.now() - t0);
      if (falta > 0) return setTimeout(mostrar, falta, n);
      const ocupado = !$("#vista-checkout").hidden || $("#cart").classList.contains("is-open") || !$("#resultado").hidden || $("#nav").classList.contains("is-open");
      if (ocupado && n < 6) return setTimeout(mostrar, 8000, n + 1);   // el cliente está en otra cosa: reintenta más tarde
      abrirBienvenida();
    };
    mostrar();
  };
  window.addEventListener("scroll", vio, { passive: true });
  window.addEventListener("hashchange", () => setTimeout(vio, 50));
});

// ---------- Navegación entre vistas ----------
// Al volver de un producto a la tienda, se vuelve al mismo lugar donde estaba (antes saltaba arriba de todo)
let vistaActual = null, hashActual = "", posTienda = null;
// Al cambiar de vista se salta directo (sin el scroll suave de la página, que se veía como un tirón)
const irA = y => window.scrollTo({ top: y, behavior: "instant" });
function ruta() {
  const h = decodeURIComponent(location.hash.slice(1));
  const vista = h.startsWith("p/") ? "producto" : h === "checkout" ? "checkout" : "inicio";
  if (vistaActual === "inicio" && vista === "producto") posTienda = { y: scrollY, h: hashActual };
  const volver = vistaActual === "producto" && vista === "inicio" && posTienda && posTienda.h === h ? posTienda.y : null;
  if (vista === "inicio") posTienda = null;
  vistaActual = vista; hashActual = h;
  ["inicio", "producto", "checkout"].forEach(v => { $("#vista-" + v).hidden = v !== vista; });
  document.body.classList.toggle("en-checkout", vista === "checkout");
  pintarComprarFijo();
  $("#flotante").hidden = !WHATSAPP || vista === "checkout";
  if (vista === "producto") { mostrarProducto(+h.slice(2)); irA(0); return; }
  if (vista === "checkout") { mostrarCheckout(); irA(0); return; }
  document.title = "POWER UP Store | Conjuntos urbanos con envío a todo el país";
  if (h.startsWith("cat/")) catActual = h.slice(4);
  if (volver != null) { pintarCatalogo(); irA(volver); return; }
  if (h.startsWith("cat/")) { pintarCatalogo(); $("#tienda").scrollIntoView(); return; }
  pintarCatalogo();
  const destino = h && document.getElementById(h);
  if (destino && destino.tagName === "DETAILS") destino.open = true;
  if (destino) destino.scrollIntoView(); else irA(0);
}
window.addEventListener("hashchange", () => { $("#resultado").hidden = true; cerrarCarrito(); cerrarMenu(); conTransicion(ruta); });

// Transición entre vistas (navegadores nuevos; en los demás cambia de golpe como siempre):
// la foto "vuela" de la tarjeta a la página del producto y, al volver, de nuevo a su tarjeta. El resto se funde.
let fotoTocada = null;
document.addEventListener("click", e => {
  const c = e.target.closest && e.target.closest("a.card");
  fotoTocada = c ? c.querySelector(".card__media img.on") || c.querySelector(".card__media img") : null;
}, true);
const fotoDeLaTarjeta = id => [...$$(`a.card[href="#p/${id}"] .card__media img`)].find(i => {
  if (i.closest(".carrusel") && !i.classList.contains("on")) return false;
  const r = i.getBoundingClientRect(); return r.bottom > 0 && r.top < innerHeight && r.width > 0;
});
function conTransicion(cambio) {
  const tocada = fotoTocada; fotoTocada = null;
  if (SIN_MOVIMIENTO || !document.startViewTransition) return cambio();
  const nombrar = el => { if (el) el.style.viewTransitionName = "foto-prod"; return el; };
  const idAntes = vistaActual === "producto" ? sel.id : null;
  const viejo = nombrar(tocada && tocada.isConnected ? tocada : vistaActual === "producto" ? $("#fotoGrande img") : null);
  let nuevo = null, hecho = false;
  const hacer = () => {
    if (hecho) return;
    hecho = true;
    if (viejo) viejo.style.viewTransitionName = "";
    cambio();
    if (!viejo) return;
    if (vistaActual === "producto") nuevo = nombrar($("#fotoGrande img"));
    else if (vistaActual === "inicio" && idAntes) nuevo = nombrar(fotoDeLaTarjeta(idAntes));
  };
  const t = document.startViewTransition(hacer);
  // Si la página no está dibujando (pestaña de fondo, equipo trabado), no se espera: cambia de golpe
  setTimeout(() => { if (!hecho) { hacer(); t.skipTransition(); } }, 300);
  t.ready.catch(() => {}); t.updateCallbackDone.catch(() => {});
  t.finished.finally(() => { if (viejo) viejo.style.viewTransitionName = ""; if (nuevo) nuevo.style.viewTransitionName = ""; });
}
document.addEventListener("keydown", e => {
  if (e.key !== "Escape") return;
  if (!$("#bienvenida").hidden) cerrarBienvenida();
  else if (!$("#resultado").hidden) $("#resultado").hidden = true;
  else { cerrarCarrito(); cerrarMenu(); }
});

// ---------- Textos que dependen de la configuración (productos.js) ----------
// Franja de arriba: el descuento por transferencia aparece solo si el servidor lo confirma (/api/config)
function pintarFranja(pctTransf) {
  const avisos = ["ENVÍOS A TODO EL PAÍS",
    ENVIO.gratisDesde > 0 && `ENVÍO GRATIS DESDE ${pesos(ENVIO.gratisDesde)}`,
    DESCUENTO.desde > 0 && DESCUENTO.porcentaje > 0 && `${DESCUENTO.porcentaje}% OFF DESDE ${pesos(DESCUENTO.desde)}`,
    pctTransf > 0 && `${pctTransf}% OFF CON TRANSFERENCIA`,
    "PAGÁ CON TARJETA O MERCADO PAGO"].filter(Boolean);
  const vuelta = avisos.map(t => `<span>${t}</span><span>✦</span>`).join("");
  $("#topbar").innerHTML = vuelta + vuelta;
}
pintarFranja(0);
// Beneficios a la vista en cada producto (los mismos montos que la barrita del carrito)
$("#pBenef").innerHTML = [
  ENVIO.gratisDesde > 0 && `<b>Envío gratis</b> desde ${pesos(ENVIO.gratisDesde)}`,
  DESCUENTO.desde > 0 && DESCUENTO.porcentaje > 0 && `<b>${DESCUENTO.porcentaje}% OFF extra</b> desde ${pesos(DESCUENTO.desde)}`
].filter(Boolean).map(t => `<li>${t}</li>`).join("");
configPublica.then(c => { if (c && c.transferencia && c.transferencia.porcentaje) pintarFranja(c.transferencia.porcentaje); });
{
  if (ENVIO.gratisDesde > 0) {
    $("#perkEnvio").textContent = `A domicilio o a sucursal. Gratis desde ${pesos(ENVIO.gratisDesde)}.`;
    $("#pGratis").textContent = `Envíos a todo el país. Gratis en compras desde ${pesos(ENVIO.gratisDesde)}.`;
  }
  $$("[data-gratis]").forEach(el => { el.textContent = ENVIO.gratisDesde > 0 ? `En compras desde ${pesos(ENVIO.gratisDesde)} el envío es gratis.` : ""; });
  if (LOCAL) {
    $$("[data-local]").forEach(el => { el.hidden = false; });
    $$("[data-local-dir]").forEach(el => { el.textContent = LOCAL.direccion; });
    $$("[data-local-nombre]").forEach(el => { el.textContent = LOCAL.nombre || "Retiro en persona"; });
    $("#perkEnvio").textContent += ` O retiralo gratis en ${LOCAL.direccion.split(",").pop().trim()}.`;
  }
  $$("[data-wa]").forEach(a => { a.href = wa(a.dataset.wa); });
  if (!WHATSAPP) $$("[data-wa]").forEach(a => { a.hidden = true; });
  if (ENVIO.diasEstimados) $$("[data-dias]").forEach(el => { el.textContent = `${ENVIO.diasEstimados.min} y ${ENVIO.diasEstimados.max}`; });
  $("#year").textContent = new Date().getFullYear();
}

// ---------- Vuelta de Mercado Pago ----------
(function () {
  const estado = new URLSearchParams(location.search).get("pago");
  if (!estado) return;
  history.replaceState(null, "", location.pathname);
  const ult = leer("powerup-ultimo-pedido", null);
  const items = ult ? `<ul>${ult.lineas.map(l => `<li>${esc(l)}</li>`).join("")}</ul><p class="m0"><b>Total: ${pesos(ult.total)}</b>` : "";
  const lista = ult ? `${items}<br>${esc(ult.entrega)}</p>` : "";
  let tit, cuerpo;
  if (estado === "aprobado" || estado === "pendiente") { carrito = []; escribir("powerup-carrito", carrito); cupon = null; escribir("powerup-cupon", null); }
  if (estado === "aprobado") {
    tit = "¡Gracias por tu compra!";
    if (ult) medir("Purchase", { value: ult.total, content_type: "product" }, ult.numero);
    cuerpo = `<p class="m0">Recibimos tu pago${ult ? ` del pedido <b>${esc(ult.numero)}</b>` : ""}.</p>`;
    if (ult) {
      const pasos = ult.local
        ? ["Preparamos tu pedido.", "Te avisamos por WhatsApp cuando esté listo.", "Lo retirás en el local con tu número de pedido."]
        : ["Preparamos tu pedido y lo despachamos.", "Te mandamos el número de seguimiento por WhatsApp.", "Lo recibís en la dirección o la sucursal que elegiste."];
      cuerpo += `<div class="gracias-llega"><b>${ult.local ? "Retiro" : "Entrega"}</b><span>${esc(ult.entrega)}</span></div>`
        + `<ol class="gracias-pasos">${pasos.map(x => `<li>${x}</li>`).join("")}</ol>${items}</p>`;
    }
    if (WHATSAPP && ult) {
      const t = `¡Hola POWER UP! Ya pagué el pedido ${ult.numero}:\n\n${ult.lineas.map(l => "• " + l).join("\n")}\n\nTotal: ${pesos(ult.total)}\nNombre: ${ult.cliente.nombre}\nEntrega: ${ult.entrega}`;
      cuerpo += `<a class="btn btn--white btn--full btn--wa" href="${wa(t)}" target="_blank" rel="noopener">¿Dudas con tu pedido? Escribinos por WhatsApp</a>`;
    }
    if (CATALOGO.instagram) cuerpo += `<a class="btn btn--ghost btn--full" href="${esc(CATALOGO.instagram)}" target="_blank" rel="noopener">Seguinos en Instagram</a>`;
  } else if (estado === "pendiente") {
    tit = "Tu pago está en proceso";
    cuerpo = `<p class="m0">Mercado Pago todavía está procesando el pago${ult ? ` del pedido <b>${esc(ult.numero)}</b>` : ""}. Cuando se apruebe, te contactamos.</p>${lista}`;
  } else {
    tit = "El pago no se completó";
    cuerpo = `<p class="m0">No se hizo ningún cobro. Tu carrito sigue guardado: podés intentar de nuevo con otro medio de pago.</p><a class="btn btn--white btn--full" href="#checkout" id="reintentar">Volver a intentar</a>`;
  }
  $("#resTit").textContent = tit; $("#resCuerpo").innerHTML = cuerpo; $("#resultado").hidden = false;
  const re = $("#reintentar"); if (re) re.addEventListener("click", () => { $("#resultado").hidden = true; });
})();
$("#resCerrar").addEventListener("click", () => { $("#resultado").hidden = true; });
$("#resultado").addEventListener("click", e => { if (e.target === $("#resultado")) $("#resultado").hidden = true; });

// ---------- Carrusel de las tarjetas ----------
// Cada 2,8 segundos, las tarjetas que se ven en pantalla pasan a la foto del color siguiente.
if (!SIN_MOVIMIENTO) {
  setInterval(() => {
    if (document.hidden) return;
    $$(".card .card__media.carrusel").forEach(f => {
      const r = f.getBoundingClientRect();
      if (r.bottom < 0 || r.top > innerHeight || r.right < 0 || r.left > innerWidth) return;
      const imgs = f.querySelectorAll("img");
      const i = [...imgs].findIndex(x => x.classList.contains("on"));
      const sig = (i + 1) % imgs.length;
      if (!imgs[sig].complete) return;   // espera a que cargue la próxima foto
      imgs[i].classList.remove("on"); imgs[sig].classList.add("on");
      f.closest(".card").querySelectorAll(".puntos i[data-foto]").forEach(p => p.classList.toggle("on", +p.dataset.foto === sig));
    });
  }, 2800);
}

// ---------- Stock actualizado ----------
// Se pide al abrir la página y cada vez que se vuelve a la pestaña (por si algo se agotó mientras tanto)
function refrescarVista() {
  pintarCarrito();
  if (!$("#vista-producto").hidden && sel.id) pintarProducto();
  else if (!$("#vista-checkout").hidden) { if (!carrito.length || hayConsultar()) { location.hash = ""; abrirCarrito(); } else pintarCheckout(); }
  else pintarCatalogo();
}
let stockListo = false, productoPendiente = false;
async function actualizarStock() {
  try {
    const r = await fetch("/api/stock", { cache: "no-store" });
    if (!r.ok) return;
    const ajustes = await r.json();
    escribir("powerup-stock", ajustes);
    PRODUCTOS = aplicarAjustes(CATALOGO.productos, ajustes);
    // Si en el carrito hay más unidades de las que quedan, se baja a las que hay
    let bajo = false;
    for (const i of carrito) { const p = producto(i.id); const m = p ? maxCant(p, i.color, i.talle) : 10; if (m > 0 && i.cant > m) { i.cant = m; bajo = true; } }
    // Lo que se sacó de la tienda desde el editor (producto o color) sale del carrito
    const antes = carrito.length;
    carrito = carrito.filter(i => { const p = producto(i.id); return p && (!i.color || !(p.colores || []).length || (p.colores || []).some(c => c.id === i.color)); });
    if (bajo || carrito.length !== antes) escribir("powerup-carrito", carrito);
    stockListo = true;
    if (productoPendiente) { productoPendiente = false; ruta(); } else refrescarVista();
  } catch (e) { /* sin conexión: se usa el último stock conocido */ }
  finally { if (!stockListo) { stockListo = true; if (productoPendiente) { productoPendiente = false; ruta(); } } }
}
document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") actualizarStock(); });

// ---------- Menú del celular ----------
const burger = $("#burger");
function cerrarMenu() {
  burger.classList.remove("is-open"); $("#nav").classList.remove("is-open"); $("#header").classList.remove("menu-open");
  burger.setAttribute("aria-expanded", "false");
  document.body.style.overflow = "";
}
burger.addEventListener("click", () => {
  const open = burger.classList.toggle("is-open");
  $("#nav").classList.toggle("is-open", open);
  $("#header").classList.toggle("menu-open", open);
  burger.setAttribute("aria-expanded", open ? "true" : "false");
  document.body.style.overflow = open ? "hidden" : "";
});
$$("#nav a, #header .logo").forEach(a => a.addEventListener("click", cerrarMenu));

// ---------- Aviso chiquito ----------
let toastTimer;
function toast(text) {
  const t = $("#toast");
  t.textContent = text;
  t.classList.add("is-show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove("is-show"), 2200);
}

// ---------- Animaciones al scrollear ----------
// Solo lo que se puede comprar hoy (antes contaba los 40 modelos, agotados y no-conjuntos incluidos, y decía "40 conjuntos")
const valoresContar = () => ({ modelos: PRODUCTOS.filter(p => !p.agotado).length, lineas: lineasActivas().length });
function countUp(el) {
  const fin = valoresContar()[el.dataset.count] ?? Number(el.dataset.count);
  if (SIN_MOVIMIENTO) { el.textContent = fin; return; }
  const start = performance.now(), dur = 1400;
  const step = now => {
    const t = Math.min((now - start) / dur, 1);
    el.textContent = Math.round(fin * (1 - Math.pow(1 - t, 3)));
    if (t < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}
const io = "IntersectionObserver" in window ? new IntersectionObserver(entries => {
  entries.forEach(en => {
    if (!en.isIntersecting) return;
    en.target.classList.add("is-in");
    const counter = en.target.querySelector("[data-count]");
    if (counter) countUp(counter);
    io.unobserve(en.target);
  });
}, { threshold: 0.15 }) : null;
function animarEntrada(raiz) {
  // Las fotos de los productos aparecen con una cortina cuando entran en pantalla
  if (io && !SIN_MOVIMIENTO) raiz.querySelectorAll(".card:not(.al-entrar)").forEach(c => { c.classList.add("al-entrar"); io.observe(c); });
  raiz.querySelectorAll(".reveal:not(.is-in)").forEach(el => { if (io) io.observe(el); else { el.classList.add("is-in"); const c = el.querySelector("[data-count]"); if (c) countUp(c); } });
}

// ---------- Cursor (solo compu) ----------
if (matchMedia("(hover: hover) and (pointer: fine)").matches && !SIN_MOVIMIENTO) {
  const cursor = $(".cursor");
  let x = -100, y = -100, cx = x, cy = y, siguiendo = false;
  // Se mueve solo mientras el cursor no llegó al mouse (quieto = no gasta nada)
  const seguir = () => {
    cx += (x - cx) * 0.2; cy += (y - cy) * 0.2;
    if (Math.abs(x - cx) < 0.3 && Math.abs(y - cy) < 0.3) { cx = x; cy = y; siguiendo = false; }
    cursor.style.transform = `translate(${cx}px, ${cy}px) translate(-50%, -50%)`;
    if (siguiendo) requestAnimationFrame(seguir);
  };
  document.addEventListener("mousemove", e => {
    x = e.clientX; y = e.clientY;
    if (!siguiendo) { siguiendo = true; requestAnimationFrame(seguir); }
  }, { passive: true });
  document.addEventListener("mouseover", e => {
    const card = e.target.closest(".card");
    cursor.classList.toggle("is-hover", !!e.target.closest("a, button, .card, summary, label"));
    cursor.classList.toggle("is-ver", !!card);   // sobre un producto dice "VER"
  });

  // Luz que sigue al mouse en la portada
  const hero = $(".hero");
  // Luz de la portada, botones "imán" y tarjetas que se inclinan en 3D con un brillo.
  // Todo junto y una vez por cuadro como mucho: el mouse manda más eventos que cuadros, y medir en cada uno traba.
  let ev = null, pendiente = false, iman = null, tilt = null;
  const mover = () => {
    pendiente = false;
    const e = ev, t = e.target.closest ? e.target : document.body;
    if (t.closest(".hero")) {
      const r = hero.getBoundingClientRect();
      hero.style.setProperty("--mx", (e.clientX - r.left) + "px");
      hero.style.setProperty("--my", (e.clientY - r.top) + "px");
    }
    const b = t.closest(".magnet");
    if (iman && iman !== b) { iman.classList.remove("is-mag"); iman.style.transform = ""; iman = null; }
    if (b) {
      const r = b.getBoundingClientRect();
      b.classList.add("is-mag"); iman = b;
      b.style.transform = `translate(${(e.clientX - r.left - r.width / 2) * 0.25}px, ${(e.clientY - r.top - r.height / 2) * 0.35}px)`;
    }
    const card = t.closest(".card");
    if (tilt && tilt !== card) { tilt.style.transform = ""; tilt = null; }
    if (card) {
      const r = card.getBoundingClientRect(), px = (e.clientX - r.left) / r.width, py = (e.clientY - r.top) / r.height;
      card.style.transform = `perspective(900px) rotateX(${(0.5 - py) * 7}deg) rotateY(${(px - 0.5) * 9}deg)`;
      card.style.setProperty("--gx", px * 100 + "%"); card.style.setProperty("--gy", py * 100 + "%");
      tilt = card;
    }
  };
  document.addEventListener("mousemove", e => { ev = e; if (!pendiente) { pendiente = true; requestAnimationFrame(mover); } }, { passive: true });
}

// ---------- Barra de avance y textos que se inclinan con la velocidad del scroll ----------
// Solo trabaja mientras se scrollea (antes corría 60 veces por segundo siempre y recalculaba toda la página).
// La inclinación va solo en las marquesinas, no en toda la página.
if (!SIN_MOVIMIENTO) {
  const barra = $("#progreso"), cintas = $$(".marquee");
  let ultimoY = scrollY, skew = 0, andando = false, max = 1;
  const medirMax = () => { max = Math.max(1, document.documentElement.scrollHeight - innerHeight); };
  medirMax(); addEventListener("resize", medirMax); addEventListener("load", medirMax);
  if ("ResizeObserver" in window) new ResizeObserver(medirMax).observe(document.body);
  const loop = () => {
    barra.style.transform = `scaleX(${Math.min(1, scrollY / max)})`;
    const v = scrollY - ultimoY; ultimoY = scrollY;
    skew += (Math.max(-12, Math.min(12, v * 0.25)) - skew) * 0.12;
    if (Math.abs(skew) < 0.05 && v === 0) skew = 0;
    cintas.forEach(c => c.style.setProperty("--skew", skew.toFixed(2) + "deg"));
    if (skew === 0 && v === 0) { andando = false; return; }
    requestAnimationFrame(loop);
  };
  addEventListener("scroll", () => { if (!andando) { andando = true; requestAnimationFrame(loop); } }, { passive: true });
  requestAnimationFrame(loop);
}

// Alto del encabezado (para que los filtros de la tienda queden pegados justo debajo)
const medirHeader = () => document.documentElement.style.setProperty("--alto-header", $("#header").offsetHeight + "px");
medirHeader(); addEventListener("resize", medirHeader);

// Portada 3D: reemplazada el 2026-11-26 por la portada "colección" (js/coleccion.js), más liviana y fluida.

pintarCarrito();
ruta();
animarEntrada(document);
actualizarStock();

// ---------- Encabezado que se esconde al bajar y vuelve al subir ----------
// Reel guardado por el dueño (2026-12-09): en la prueba de Joseph Joseph, la cabecera que vuelve al subir
// dio +6 % de compras. Mientras mira prendas no tapa nada; cuando sube para buscar, el menú está ahí.
{
  let y0 = scrollY;
  addEventListener("scroll", () => {
    const y = scrollY, dy = y - y0;
    if (Math.abs(dy) < 8) return;
    const abierto = document.querySelector(".header.menu-open");
    document.body.classList.toggle("top-oculto", !abierto && dy > 0 && y > 200);
    y0 = y;
  }, { passive: true });
}
