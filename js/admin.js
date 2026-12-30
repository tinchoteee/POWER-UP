"use strict";
// Editor de POWER UP: stock (talles, colores y modelos agotados), precios y pedidos.

const $ = s => document.querySelector(s);
const esc = t => String(t == null ? "" : t).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const pesos = n => "$" + Math.round(n).toLocaleString("es-AR");
let extra = { productos: [], colores: {} };   // productos y colores nuevos cargados desde el editor
let PRODUCTOS = CATALOGO.productos.filter(p => !p.oculto);
const armarProductos = () => { PRODUCTOS = aplicarAjustes.unir(CATALOGO.productos, extra).filter(p => !p.oculto); };
// Lo que se ve en la tienda: lo cambiado desde el editor o lo de productos.js
const nombreDe = p => { const n = (ajustes.productos[p.id] || {}).nombre; return typeof n === "string" && n.trim() ? n.trim() : p.nombre; };
const tallesDe = p => { const t = (ajustes.productos[p.id] || {}).talles; return Array.isArray(t) && t.length ? t.map(String) : (p.talles || []).map(String); };
const fotoColor = (p, c) => { const f = ((((ajustes.productos[p.id] || {}).colores) || {})[c.id] || {}).foto; return aplicarAjustes.fotoOk(f) ? f : c.foto || ""; };
const fotoDe = p => { for (const c of p.colores || []) { const f = fotoColor(p, c); if (f) return f; } return p.foto || ""; };
// Miniatura liviana (img/r/*-480.webp) en vez de la foto grande; si falta, usa la grande
const fotoChica = f => /^img\/([^/]+)\.(jpe?g|png)$/i.test(f) ? f.replace(/^img\/([^/]+)\.\w+$/, "img/r/$1-480.webp") : f;
const imgChica = (f, cls = "") => `<img${cls ? ` class="${cls}"` : ""} src="${esc(fotoChica(f))}" data-grande="${esc(f)}" alt="" loading="lazy" decoding="async" onerror="if(this.dataset.grande&&this.src.indexOf(this.dataset.grande)<0){this.src=this.dataset.grande}">`;

let permiso = sessionStorage.getItem("pu-permiso") || "";
let guardado = { productos: {} };   // lo que está en la base de datos
let ajustes = { productos: {} };    // lo que se está editando
let pedidos = [];
let suscriptores = [];
let cfgServidor = {};
let paresGuardado = {};             // unidades por talle en la base de datos ("id|color|talle" → número)
let pares = {};                     // lo que se está editando (sin clave = no se lleva la cuenta)

async function api(metodo, datos) {
  let r;
  try {
    r = await fetch("/api/admin", {
      method: metodo,
      headers: { "Content-Type": "application/json", ...(permiso ? { Authorization: "Bearer " + permiso } : {}) },
      ...(datos ? { body: JSON.stringify(datos) } : {})
    });
  } catch (e) { throw new Error("Sin conexión. Revisá internet y probá de nuevo."); }
  if (r.status === 404) throw new Error("El editor funciona cuando la página está publicada en Vercel.");
  const d = await r.json().catch(() => ({}));
  if (r.status === 401 && permiso) { salir(); throw new Error(d.error || "Tu sesión venció."); }
  if (!r.ok) throw new Error(d.error || "Algo salió mal.");
  return d;
}

// ---------- Login ----------
$("#formLogin").addEventListener("submit", async e => {
  e.preventDefault();
  $("#errorLogin").textContent = "";
  try {
    const d = await api("POST", { accion: "entrar", clave: $("#clave").value });
    permiso = d.permiso; sessionStorage.setItem("pu-permiso", permiso);
    $("#clave").value = "";
    await cargar();
  } catch (err) { $("#errorLogin").textContent = err.message; }
});
function salir() {
  permiso = ""; sessionStorage.removeItem("pu-permiso");
  $("#pantallaEditor").hidden = true; $("#pantallaLogin").hidden = false;
}
$("#salir").addEventListener("click", () => { if (!hayCambios() || confirm("Tenés cambios sin guardar. ¿Salir igual?")) salir(); });

async function cargar() {
  const d = await api("GET");
  guardado = d.ajustes && d.ajustes.productos ? d.ajustes : { productos: {} };
  ajustes = structuredClone(guardado);
  paresGuardado = (d.ajustes && d.ajustes.pares) || {};
  pares = { ...paresGuardado };
  extra = (d.ajustes && d.ajustes.extra) || { productos: [], colores: {} }; armarProductos();
  pedidos = d.pedidos || [];
  suscriptores = d.suscriptores || [];
  cfgServidor = d.config || {};
  $("#pantallaLogin").hidden = true; $("#pantallaEditor").hidden = false;
  pintarStock(); pintarPedidos(); pintarSuscriptores(); pintarCampana(); pintarEstado(d.config || {});
  if (!d.config.baseDeDatos) mostrarTab("estado");
}

// ---------- Pestañas ----------
function mostrarTab(t) {
  document.querySelectorAll(".tab").forEach(b => b.setAttribute("aria-selected", b.dataset.tab === t));
  ["stock", "pedidos", "suscriptores", "estado"].forEach(x => { $("#tab-" + x).hidden = x !== t; });
  $("#barraGuardar").hidden = t !== "stock" || !hayCambios();
}
document.querySelector(".tabs").addEventListener("click", e => { const b = e.target.closest(".tab"); if (b) mostrarTab(b.dataset.tab); });

// ---------- Stock y precios ----------
const aj = id => (ajustes.productos[id] = ajustes.productos[id] || {});
const ajColor = (id, cid) => { const a = aj(id); a.colores = a.colores || {}; return (a.colores[cid] = a.colores[cid] || {}); };
const clavePar = (id, cid, t) => `${id}|${cid}|${t}`;
// Talles cuyo número de unidades cambió (null = se borró el número y deja de llevar la cuenta)
function paresCambiados(id) {
  const out = {};
  for (const k of new Set([...Object.keys(pares), ...Object.keys(paresGuardado)])) {
    if (id != null && !k.startsWith(id + "|")) continue;
    const a = pares[k] ?? null, b = paresGuardado[k] ?? null;
    if (a !== b) out[k] = a;
  }
  return out;
}
const hayCambios = () => JSON.stringify(limpio(ajustes)) !== JSON.stringify(limpio(guardado)) || Object.keys(paresCambiados()).length > 0;
const cambiado = id => JSON.stringify(limpio({ productos: { [id]: ajustes.productos[id] } })) !== JSON.stringify(limpio({ productos: { [id]: guardado.productos[id] } }))
  || Object.keys(paresCambiados(id)).length > 0;

// Saca lo vacío para poder comparar
function limpio(a) {
  const out = {};
  for (const [id, p] of Object.entries((a && a.productos) || {})) {
    if (!p) continue;
    const prod = PRODUCTOS.find(x => String(x.id) === String(id)) || {};
    const r = {};
    if (p.eliminado) r.eliminado = true;
    if (typeof p.nombre === "string" && p.nombre.trim()) r.nombre = p.nombre.trim();
    if (typeof p.desc === "string" && p.desc.trim()) r.desc = p.desc.trim();
    if (typeof p.etiqueta === "string") r.etiqueta = p.etiqueta.trim();
    if (Array.isArray(p.talles) && p.talles.length) r.talles = p.talles.map(String);
    const talles = r.talles || (prod.talles || []).map(String);
    if (p.precio > 0) r.precio = Math.round(p.precio);
    if (p.antes != null && p.antes >= 0) r.antes = Math.round(p.antes);
    if (p.agotado) r.agotado = true;
    const cols = {};
    for (const [cid, c] of Object.entries(p.colores || {})) {
      const rc = {};
      if (c.precio > 0) rc.precio = Math.round(c.precio);
      if (c.agotado) rc.agotado = true;
      if (c.eliminado) rc.eliminado = true;
      if (aplicarAjustes.fotoOk(c.foto)) rc.foto = c.foto;
      if (Array.isArray(c.fotos)) rc.fotos = c.fotos.filter(aplicarAjustes.fotoOk);
      const sinT = (c.sinTalle || []).map(String).filter(t => talles.includes(t));
      if (sinT.length) rc.sinTalle = [...new Set(sinT)].sort((x, y) => talles.indexOf(x) - talles.indexOf(y));
      if (Object.keys(rc).length) cols[cid] = rc;
    }
    if (Object.keys(cols).length) r.colores = cols;
    if (Object.keys(r).length) out[id] = r;
  }
  return { productos: out };
}

// Oferta: el precio tachado de productos.js vale hasta "ofertaHasta"; el que se carga acá no vence
const OFERTA_VIGENTE = !CATALOGO.ofertaHasta || Date.now() <= new Date(CATALOGO.ofertaHasta + "T23:59:59-03:00").getTime();
const antesBase = p => (OFERTA_VIGENTE && p.antes) || 0;
function preciosDe(p) {
  const a = ajustes.productos[p.id] || {};
  const precio = a.precio > 0 ? a.precio : p.precio;
  const antes = a.antes != null ? a.antes : antesBase(p);
  return antes > precio ? { normal: antes, oferta: precio } : { normal: precio, oferta: 0 };
}
// Talles que se pueden elegir (ropa). Si un producto tiene otros (ej. zapatillas 40, 41…), también aparecen.
const TALLES_ROPA = ["XS", "S", "M", "L", "XL", "XXL", "XXXL"];
const ORDEN_TALLES = ["XXS", "XS", "S", "M", "L", "XL", "XXL", "XXXL", "XXXXL"];
const ordenarTalles = ts => [...new Set(ts.map(String))].sort((x, y) => {
  const a = ORDEN_TALLES.indexOf(x), b = ORDEN_TALLES.indexOf(y);
  if (a >= 0 && b >= 0) return a - b;
  if (a >= 0 || b >= 0) return a >= 0 ? -1 : 1;
  return (parseFloat(x) || 0) - (parseFloat(y) || 0) || x.localeCompare(y);
});
const fueraColor = (a, c) => Boolean(((a.colores || {})[c.id] || {}).eliminado);
const descDe = p => { const d = (ajustes.productos[p.id] || {}).desc; return typeof d === "string" && d.trim() ? d.trim() : p.desc || ""; };
const etiquetaDe = p => { const e = (ajustes.productos[p.id] || {}).etiqueta; return typeof e === "string" ? e : p.etiqueta || ""; };

function ficha(p) {
  const a = ajustes.productos[p.id] || {};
  // Sacado de la tienda: ficha chiquita con el botón para volver a mostrarlo
  if (a.eliminado) return `<article class="ficha eliminada" data-id="${p.id}">
    <div class="ficha-h">${imgChica(fotoDe(p))}<div><b>${esc(nombreDe(p))}</b><small>No se ve en la tienda</small></div></div>
    <button class="btn btn-borde" data-restaurar>↩ Volver a mostrar en la tienda</button>
  </article>`;
  const { normal, oferta } = preciosDe(p);
  const talles = tallesDe(p);
  const opciones = ordenarTalles([...TALLES_ROPA, ...(p.talles || []), ...talles]);
  const sacados = (p.colores || []).filter(c => fueraColor(a, c));
  return `<article class="ficha${a.agotado ? " off" : ""}${cambiado(p.id) ? " cambiada" : ""}" data-id="${p.id}">
    <div class="ficha-h">${imgChica(fotoDe(p))}<div><b>${esc(nombreDe(p))}</b><small>${esc((CATALOGO.lineas || {})[p.cat] || p.cat)}${p.detalle ? " · " + esc(p.detalle) : ""}${p.nuevoEditor ? ` · <span class="tag-nuevo">cargado desde el editor</span>` : ""}</small></div>
      <button type="button" class="sacar" data-eliminar aria-label="Sacar ${esc(nombreDe(p))} de la tienda" title="Sacar de la tienda">🗑</button></div>
    <label class="fila-nombre"><span>Nombre</span>
      <input class="in" data-nombre value="${esc(nombreDe(p))}" maxlength="120" aria-label="Nombre de ${esc(nombreDe(p))}"></label>
    ${a.nombre ? `<small class="nombre-orig">Antes: ${esc(p.nombre)} · <button type="button" class="btn-mini" data-nombre-orig>↩ Volver al nombre de antes</button></small>` : ""}
    <label class="fila-precio"><span style="font-weight:600">Precio normal $</span>
      <input class="in" inputmode="numeric" data-precio value="${normal > 0 ? normal : ""}" placeholder="Consultar" aria-label="Precio normal de ${esc(nombreDe(p))}"></label>
    <label class="fila-precio"><span style="font-weight:600">Oferta $</span>
      <input class="in" inputmode="numeric" data-oferta value="${oferta > 0 ? oferta : ""}" placeholder="Sin oferta" aria-label="Precio de oferta de ${esc(nombreDe(p))}"></label>
    ${oferta > 0 ? `<p class="oferta-nota">En la tienda: <s>${pesos(normal)}</s> <b>${pesos(oferta)}</b> · -${Math.round((1 - oferta / normal) * 100)}%</p>` : ""}
    <div class="talles-modelo"><span>Talles que vendés <small>(tocá para sumar o sacar)</small></span>
      <div class="chips-t">${opciones.map(t => `<button type="button" class="chip-t" data-talle-modelo="${esc(t)}" aria-pressed="${talles.includes(t)}">${esc(t)}</button>`).join("")}
        <input class="in otro-talle" data-talle-nuevo maxlength="5" placeholder="Otro" aria-label="Agregar otro talle"></div>
      ${a.talles ? `<small class="nombre-orig">Antes: ${esc((p.talles || []).join(", "))} · <button type="button" class="btn-mini" data-talles-orig>↩ Volver a los de antes</button></small>` : ""}</div>
    <label class="interruptor">Modelo agotado <input type="checkbox" class="sw" data-agotado${a.agotado ? " checked" : ""}></label>
    <details class="mas-datos"${a.desc || a.etiqueta != null ? " open" : ""}><summary>Descripción y etiqueta</summary>
      <label class="f-campo">Descripción<textarea class="in" data-desc rows="3" maxlength="1000">${esc(descDe(p))}</textarea></label>
      <label class="f-campo">Etiqueta de la foto <small>(ej: DROP 02, NUEVO, OFERTA; vacío = sin etiqueta)</small><input class="in" data-etiqueta maxlength="24" value="${esc(etiquetaDe(p))}"></label>
    </details>
    ${(p.colores || []).filter(c => !fueraColor(a, c)).map(c => { const ac = (a.colores || {})[c.id] || {}; const sin = (ac.sinTalle || []).map(String);
      const precioColor = ac.precio > 0 ? ac.precio : c.precio > 0 ? c.precio : "";
      const otras = Array.isArray(ac.fotos) ? ac.fotos : ac.foto ? [] : (c.fotos || []);
      return `
      <div class="color-box${ac.agotado ? " off" : ""}" data-cid="${esc(c.id)}">
        <label class="interruptor"><span class="color-nom"><i style="--sw:${esc(c.hex)}"></i>${esc(c.nombre)}</span>
          <span style="display:flex;align-items:center;gap:8px;font-weight:500;font-size:14px">Color agotado <input type="checkbox" class="sw" data-color-agotado${ac.agotado ? " checked" : ""}>
          <button type="button" class="sacar-color" data-eliminar-color aria-label="Sacar el color ${esc(c.nombre)} de la tienda" title="Sacar este color">🗑</button></span></label>
        <div class="fila-foto">${imgChica(fotoColor(p, c))}${otras.map(f => imgChica(f, "otra")).join("")}
          <button type="button" class="btn-mini" data-cambiar-foto>📷 Cambiar fotos</button>
          ${ac.foto || Array.isArray(ac.fotos) ? `<button type="button" class="btn-mini" data-foto-antes>↩ Volver a las fotos de antes</button>` : ""}</div>
        <label class="fila-precio" style="font-size:14px"><span>Precio de este color $</span>
          <input class="in" inputmode="numeric" data-precio-color value="${precioColor}" placeholder="igual al modelo" aria-label="Precio de ${esc(nombreDe(p))} en ${esc(c.nombre)}" style="padding:8px 10px"></label>
        <div class="chips">${talles.map(t => { const n = pares[clavePar(p.id, c.id, t)]; const hay = !sin.includes(t) && !(n != null && n <= 0);
          return `<div class="talle-box"><button class="chip" data-talle="${esc(t)}" aria-pressed="${hay}" aria-label="Talle ${t} ${hay ? "disponible" : "agotado"}">${t}</button>
            <input class="pares" inputmode="numeric" data-pares="${esc(t)}" value="${n != null ? n : ""}" placeholder="–" aria-label="Unidades del talle ${t} en ${esc(c.nombre)}"></div>`; }).join("")}</div>
      </div>`; }).join("")}
    <button type="button" class="btn btn-borde agregar-color" data-agregar-color>+ Agregar otro color de este modelo</button>
    ${sacados.length ? `<div class="colores-sacados"><span>Colores sacados:</span>${sacados.map(c => `<button type="button" class="btn-mini" data-restaurar-color="${esc(c.id)}">↩ ${esc(c.nombre)}</button>`).join("")}</div>` : ""}
  </article>`;
}
function pintarStock() {
  const q = $("#buscar").value.trim().toLowerCase();
  const lista = PRODUCTOS.filter(p => !q || nombreDe(p).toLowerCase().includes(q) || p.nombre.toLowerCase().includes(q) || p.cat.includes(q));
  const fuera = p => Boolean((ajustes.productos[p.id] || {}).eliminado);
  const sacados = lista.filter(fuera);
  // Los cargados desde el editor (los más nuevos) van primero
  const orden = [...lista.filter(p => !fuera(p) && p.nuevoEditor).sort((x, y) => y.id - x.id), ...lista.filter(p => !fuera(p) && !p.nuevoEditor)];
  $("#listaProd").innerHTML = (orden.map(ficha).join("")
    + (sacados.length ? `<h3 class="titulo-sacados">Sacados de la tienda (${sacados.length})</h3>` + sacados.map(ficha).join("") : ""))
    || `<p class="ayuda">No hay productos con “${esc(q)}”.</p>`;
  actualizarBarra();
}
function repintarFicha(id) {
  const vieja = document.querySelector(`.ficha[data-id="${id}"]`);
  const t = document.createElement("div"); t.innerHTML = ficha(PRODUCTOS.find(p => p.id === id));
  if (vieja) vieja.replaceWith(t.firstElementChild);
  actualizarBarra();
}
function actualizarBarra() {
  const n = PRODUCTOS.filter(p => cambiado(p.id)).length;
  $("#barraGuardar").hidden = !n || $("#tab-stock").hidden;
  $("#txtCambios").textContent = n === 1 ? "1 producto con cambios" : `${n} productos con cambios`;
}
let esperaBuscar;
$("#buscar").addEventListener("input", () => { clearTimeout(esperaBuscar); esperaBuscar = setTimeout(pintarStock, 150); });

// Sacar un producto de la tienda (o volver a mostrarlo): se guarda en el momento
$("#listaProd").addEventListener("click", async e => {
  const b = e.target.closest("[data-eliminar], [data-restaurar]"); if (!b) return;
  const id = +b.closest(".ficha").dataset.id, p = PRODUCTOS.find(x => x.id === id);
  const sacar = b.matches("[data-eliminar]");
  if (sacar && !confirm(`¿Sacar “${nombreDe(p)}” de la tienda?\n\nDeja de verse y nadie lo puede comprar. Lo podés volver a mostrar cuando quieras desde abajo de todo de esta lista.`)) return;
  aj(id).eliminado = sacar || undefined;
  await guardarTodo(sacar ? `✓ “${nombreDe(p)}” ya no se ve en la tienda.` : `✓ “${nombreDe(p)}” se ve de nuevo en la tienda.`);
});
// Sacar un color (variante) de la tienda, o volver a mostrarlo. Se guarda en el momento.
$("#listaProd").addEventListener("click", async e => {
  const b = e.target.closest("[data-eliminar-color], [data-restaurar-color]"); if (!b) return;
  e.preventDefault();
  const id = +b.closest(".ficha").dataset.id, p = PRODUCTOS.find(x => x.id === id);
  if (b.matches("[data-restaurar-color]")) {
    const c = p.colores.find(x => x.id === b.dataset.restaurarColor);
    ajColor(id, c.id).eliminado = undefined;
    return guardarTodo(`✓ “${nombreDe(p)}” en ${c.nombre} se ve de nuevo en la tienda.`);
  }
  const c = p.colores.find(x => x.id === b.closest(".color-box").dataset.cid);
  const quedan = p.colores.filter(x => !fueraColor(aj(id), x)).length;
  if (quedan <= 1) return alert(`${c.nombre} es el único color que queda de “${nombreDe(p)}”.\n\nSi querés sacar el modelo entero, usá el tachito grande de arriba.`);
  if (!confirm(`¿Sacar el color ${c.nombre} de “${nombreDe(p)}”?\n\nEse color deja de verse y nadie lo puede comprar. Los otros colores siguen igual. Lo podés volver a mostrar desde abajo de esta misma ficha.`)) return;
  ajColor(id, c.id).eliminado = true;
  await guardarTodo(`✓ Se sacó el color ${c.nombre} de “${nombreDe(p)}”.`);
});
// Volver al nombre o a los talles de antes (los de productos.js)
$("#listaProd").addEventListener("click", e => {
  const b = e.target.closest("[data-nombre-orig], [data-talles-orig]"); if (!b) return;
  e.preventDefault();
  const id = +b.closest(".ficha").dataset.id;
  if (b.matches("[data-nombre-orig]")) aj(id).nombre = undefined; else aj(id).talles = undefined;
  repintarFicha(id);
});
// Talles que vende el modelo: tocar suma o saca el talle
function cambiarTalles(id, cambio) {
  const p = PRODUCTOS.find(x => x.id === id);
  const lista = ordenarTalles(cambio(tallesDe(p)));
  if (!lista.length) { alert("Tiene que quedar al menos un talle. Si no lo vendés más, usá “Modelo agotado” o el tachito."); return; }
  aj(id).talles = lista.join() === (p.talles || []).map(String).join() ? undefined : lista;
  repintarFicha(id);
}
$("#listaProd").addEventListener("click", e => {
  const b = e.target.closest("[data-talle-modelo]"); if (!b) return;
  const id = +b.closest(".ficha").dataset.id, t = b.dataset.talleModelo;
  cambiarTalles(id, ts => ts.includes(t) ? ts.filter(x => x !== t) : [...ts, t]);
});
$("#listaProd").addEventListener("keydown", e => {
  const inp = e.target.closest("[data-talle-nuevo]"); if (!inp || e.key !== "Enter") return;
  e.preventDefault(); inp.blur();
});
// Un talle vuelve a estar a la venta: se saca de "sin talle" y, si el color o el modelo estaban marcados
// como agotados, se desmarcan (si entraron unidades, se quieren vender). Toca la ficha sin redibujarla.
function reponerTalle(id, cid, t) {
  const a = aj(id), c = ajColor(id, cid);
  if (c.sinTalle) c.sinTalle = c.sinTalle.map(String).filter(x => x !== t);
  const f = document.querySelector(`.ficha[data-id="${id}"]`);
  if (c.agotado) {
    c.agotado = false;
    const box = f && f.querySelector(`.color-box[data-cid="${CSS.escape(cid)}"]`);
    if (box) { box.classList.remove("off"); box.querySelector("[data-color-agotado]").checked = false; }
  }
  if (a.agotado) {
    a.agotado = false;
    if (f) { f.classList.remove("off"); f.querySelector("[data-agotado]").checked = false; }
  }
}
$("#listaProd").addEventListener("click", e => {
  const chip = e.target.closest(".chip"); if (!chip) return;
  const id = +chip.closest(".ficha").dataset.id, cid = chip.closest(".color-box").dataset.cid, t = chip.dataset.talle;
  const kp = clavePar(id, cid, t);
  const c = ajColor(id, cid);
  // También cuenta como agotado si está marcado "Color agotado" o "Modelo agotado"
  const marcadoSin = (c.sinTalle || []).map(String).includes(t) || Boolean(c.agotado || aj(id).agotado);
  // Talle que lleva la cuenta de unidades:
  //  · a la venta (con unidades) → un toque lo pasa a 0 (agotado)
  //  · agotado (en 0 o marcado sin stock) → un toque lo vuelve a poner a la venta con 1 unidad
  //    (o con las que ya tenía) y queda listo el cuadradito para cambiar el número
  if (pares[kp] != null) {
    if (pares[kp] > 0 && !marcadoSin) { pares[kp] = 0; repintarFicha(id); return; }
    reponerTalle(id, cid, t);
    if (!(pares[kp] > 0)) pares[kp] = 1;
    repintarFicha(id);
    const inp = document.querySelector(`.ficha[data-id="${id}"] .color-box[data-cid="${CSS.escape(cid)}"] [data-pares="${CSS.escape(t)}"]`);
    if (inp) { inp.focus({ preventScroll: true }); inp.select(); }
    return;
  }
  const sin = new Set((c.sinTalle || []).map(String));
  if (marcadoSin) reponerTalle(id, cid, t); else { sin.add(t); c.sinTalle = [...sin]; }
  repintarFicha(id);
});
// Unidades por talle: se actualiza mientras escribe, sin redibujar (para poder pasar de un cuadradito al otro)
$("#listaProd").addEventListener("input", e => {
  const inp = e.target.closest("[data-pares]"); if (!inp) return;
  const f = inp.closest(".ficha"), id = +f.dataset.id, cid = inp.closest(".color-box").dataset.cid, t = inp.dataset.pares;
  const v = inp.value.replace(/\D/g, "").slice(0, 4);
  if (inp.value !== v) inp.value = v;
  const k = clavePar(id, cid, t);
  if (v === "") delete pares[k]; else pares[k] = parseInt(v, 10);
  if (pares[k] > 0) reponerTalle(id, cid, t);   // entraron unidades: ese talle vuelve a la venta
  const sin = ((((ajustes.productos[id] || {}).colores || {})[cid] || {}).sinTalle || []).map(String);
  const hay = !sin.includes(t) && !(pares[k] != null && pares[k] <= 0);
  const chip = inp.previousElementSibling;
  chip.setAttribute("aria-pressed", hay); chip.setAttribute("aria-label", `Talle ${t} ${hay ? "disponible" : "agotado"}`);
  f.classList.toggle("cambiada", cambiado(id));
  actualizarBarra();
});
$("#listaProd").addEventListener("change", e => {
  if (e.target.matches("[data-pares]")) return;
  const f = e.target.closest(".ficha"); if (!f) return;
  const id = +f.dataset.id, p = PRODUCTOS.find(x => x.id === id);
  if (e.target.matches("[data-nombre]")) {
    const v = e.target.value.replace(/[<>]/g, "").replace(/\s+/g, " ").trim();
    aj(id).nombre = v && v !== p.nombre ? v : undefined;   // vacío = vuelve al nombre de siempre
  } else if (e.target.matches("[data-desc]")) {
    const v = e.target.value.replace(/[<>]/g, "").trim();
    aj(id).desc = v && v !== (p.desc || "") ? v : undefined;
  } else if (e.target.matches("[data-etiqueta]")) {
    const v = e.target.value.replace(/[<>]/g, "").replace(/\s+/g, " ").trim();
    aj(id).etiqueta = v !== (p.etiqueta || "") ? v : undefined;
  } else if (e.target.matches("[data-talle-nuevo]")) {
    const t = e.target.value.trim().toUpperCase();
    if (!t) return;
    if (!/^[A-Z0-9]{1,5}$/.test(t)) { alert("El talle puede tener solo letras y números (ej: XXL, 42, U)."); return; }
    return cambiarTalles(id, ts => [...ts, t]);
  } else if (e.target.matches("[data-agotado]")) aj(id).agotado = e.target.checked;
  else if (e.target.matches("[data-color-agotado]")) ajColor(id, e.target.closest(".color-box").dataset.cid).agotado = e.target.checked;
  else if (e.target.matches("[data-precio], [data-oferta]")) {
    // Con oferta menor al precio normal: se cobra la oferta y el normal se muestra tachado
    const num = sel => parseInt(f.querySelector(sel).value.replace(/\D/g, ""), 10) || 0;
    const normal = num("[data-precio]"), oferta = num("[data-oferta]");
    const hayOferta = oferta > 0 && oferta < normal;
    const precio = hayOferta ? oferta : normal, antes = hayOferta ? normal : 0;
    aj(id).precio = precio > 0 && precio !== p.precio ? precio : undefined;
    aj(id).antes = antes !== antesBase(p) ? antes : undefined;
  } else if (e.target.matches("[data-precio-color]")) {
    const cid = e.target.closest(".color-box").dataset.cid;
    const v = parseInt(e.target.value.replace(/\D/g, ""), 10) || 0;
    const base = (p.colores.find(c => c.id === cid) || {}).precio;
    ajColor(id, cid).precio = v > 0 && v !== base ? v : undefined;
  } else return;
  repintarFicha(id);
});

$("#descartar").addEventListener("click", () => { ajustes = structuredClone(guardado); pares = { ...paresGuardado }; pintarStock(); });
async function guardarTodo(aviso = "✓ Guardado. La tienda ya muestra los cambios.") {
  const b = $("#guardar"); b.disabled = true; b.textContent = "Guardando…";
  try {
    const d = await api("POST", { accion: "guardar", ajustes: limpio(ajustes), pares: paresCambiados() });
    guardado = d.ajustes; ajustes = structuredClone(guardado);
    paresGuardado = d.pares || {}; pares = { ...paresGuardado };
    pintarStock();
    avisar(aviso);
  } catch (err) { alert(err.message); ajustes = structuredClone(guardado); pintarStock(); }
  b.disabled = false; b.textContent = "Guardar";
}
$("#guardar").addEventListener("click", () => guardarTodo());
window.addEventListener("beforeunload", e => { if (hayCambios()) { e.preventDefault(); e.returnValue = ""; } });

function avisar(texto) {
  const d = document.createElement("div");
  d.textContent = texto;
  d.setAttribute("role", "status");
  d.style.cssText = "position:fixed;left:50%;top:76px;transform:translateX(-50%);background:var(--ok);color:#fff;padding:10px 16px;border-radius:99px;font-weight:700;z-index:50;box-shadow:0 6px 18px rgba(0,0,0,.2)";
  document.body.appendChild(d); setTimeout(() => d.remove(), 2600);
}

// ---------- Fotos, colores y productos nuevos ----------
// Las fotos se achican en la compu/celu antes de subirlas: 1200 × 1500 (4:5), como las de la tienda.
//   "recortar": llena el cuadro (se recortan los bordes que sobran)
//   "entera": entra entera y lo que falta se completa con el gris de la tienda
//   "ia": la IA recorta la prenda y la pone sobre el gris de la tienda (fondo-ia.js, corre en el navegador)
const FONDO = "#f2f2f2", AN = 1200, AL = 1500;
async function prepararFoto(archivo, modo, progreso = () => {}) {
  let img;
  try { img = await createImageBitmap(archivo, { imageOrientation: "from-image" }); }
  catch (e) {
    try { img = await new Promise((ok, mal) => { const i = new Image(); i.onload = () => ok(i); i.onerror = mal; i.src = URL.createObjectURL(archivo); }); }
    catch (e2) { throw new Error("Esa foto no se pudo abrir. Probá con una foto JPG o PNG (las de iPhone en formato HEIC a veces no abren: mandátela por WhatsApp a la compu y probá de nuevo)."); }
  }
  const cv = document.createElement("canvas"); cv.width = AN; cv.height = AL;
  const g = cv.getContext("2d"), w = img.width, h = img.height;
  if (modo === "ia") {
    const ia = await import("./fondo-ia.js?v=1");
    g.drawImage(await ia.cambiarFondo(img, progreso, AN, AL), 0, 0);
    return cv.toDataURL("image/jpeg", 0.88);
  }
  g.fillStyle = FONDO; g.fillRect(0, 0, AN, AL);
  const k = modo === "entera" ? Math.min(AN / w, AL / h) * 0.94 : Math.max(AN / w, AL / h);
  g.imageSmoothingQuality = "high";
  g.drawImage(img, (AN - w * k) / 2, (AL - h * k) / 2, w * k, h * k);
  let q = 0.86, url = cv.toDataURL("image/jpeg", q);
  while (url.length > 1500000 && q > 0.5) { q -= 0.08; url = cv.toDataURL("image/jpeg", q); }
  return url;
}
const subirFoto = async dataUrl => (await api("POST", { accion: "foto", imagen: dataUrl })).foto;

// Colores con nombre conocido → color de la bolita (se puede cambiar a mano)
const HEX = { negro: "#111111", blanco: "#F4F4F4", gris: "#8A8A8A", rojo: "#C62828", bordo: "#7A1F2B", rosa: "#F06292", fucsia: "#E0157F",
  azul: "#1F3A93", celeste: "#81C3EA", verde: "#2E7D32", oliva: "#6B6B3A", amarillo: "#F2C230", naranja: "#EF6C1A", violeta: "#6A3D9A",
  beige: "#D8C3A5", crema: "#EFE6D2", marron: "#5A3A26", camel: "#B07A4E", jean: "#4A6E9A", plateado: "#C9CCD1", dorado: "#C9A45C" };
const sinAcento = t => String(t || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
const hexDe = nombre => { const n = sinAcento(nombre); const k = Object.keys(HEX).find(x => n.split(/\s+/).includes(x)) || Object.keys(HEX).find(x => n.includes(x)); return k ? HEX[k] : "#111111"; };
const TIPOS = [["conjunto", "Conjunto remera + short"], ["remera", "Remera"], ["short", "Short"], ["malla", "Malla"], ["chanclas", "Chanclas"], ["conjunto-buzo", "Conjunto buzo + pantalón"], ["buzo", "Buzo"], ["pantalon", "Pantalón"], ["otro", "Otra cosa"]];
const numero = v => parseInt(String(v || "").replace(/\D/g, ""), 10) || 0;

let form = null;   // { modo: "producto" | "color" | "foto", id, cid, colores: [{ nombre, hex, fotos: [{ archivo, modo, vista }], pares: {} }], ... }
const dlg = $("#dlg");
const nuevaFoto = () => ({ archivo: null, modo: "recortar", vista: "", vistaIA: "" });
const nuevoColorForm = talles => ({ nombre: "", hex: "#111111", hexAMano: false, fotos: [nuevaFoto()], pares: Object.fromEntries(talles.map(t => [t, "1"])) });

// Arma la vista previa de una foto con el modo elegido. La de IA se guarda para no repetirla al ir y volver.
async function actualizarVista(ci, fi) {
  const c = form.colores[ci], f = c.fotos[fi];
  if (f.modo === "ia" && f.vistaIA) { f.vista = f.vistaIA; return; }
  const ok = $("#dlgOk");
  const estado = txt => { const e = dlg.querySelector(`.f-foto[data-ci="${ci}"][data-fi="${fi}"] .f-ia-estado`); if (e) e.textContent = txt; };
  form.ocupado = true; ok.disabled = true;
  dlg.querySelectorAll(`.f-foto[data-ci="${ci}"][data-fi="${fi}"] input`).forEach(x => { x.disabled = true; });
  if (f.modo === "ia") estado("Preparando la IA…");
  try {
    let aviso;
    f.vista = await prepararFoto(f.archivo, f.modo, txt => {
      estado(txt); clearTimeout(aviso);
      if (/recortando/.test(txt)) aviso = setTimeout(() => estado(txt + " En compus sin placa de video puede tardar unos minutos: no cierres esta ventana."), 8000);
    });
    clearTimeout(aviso);
    if (f.modo === "ia") f.vistaIA = f.vista;
  } finally { form.ocupado = false; ok.disabled = false; }
}

function bloqueFoto(ci, fi) {
  const f = form.colores[ci].fotos[fi], nm = `modo${ci}_${fi}`;
  return `<div class="f-foto" data-ci="${ci}" data-fi="${fi}">
    <div class="f-vista">${f.vista ? `<img src="${f.vista}" alt="Así se va a ver">` : `<span>${fi ? "Otra foto" : "Foto principal"}</span>`}</div>
    <div class="f-foto-acc">
      <b class="f-foto-tit">${fi ? `Foto ${fi + 1} <small>(espalda, detalle…)</small>` : "Foto principal"}</b>
      <label class="btn btn-borde f-elegir">📷 ${f.vista ? "Elegir otra" : "Elegir foto"}<input type="file" accept="image/*" data-archivo hidden></label>
      ${fi ? `<button type="button" class="btn-mini" data-quitar-foto>Quitar esta foto</button>` : ""}
      ${f.vista ? `<div class="f-modos" role="radiogroup" aria-label="Cómo acomodar la foto">
        <label><input type="radio" name="${nm}" data-modo="recortar"${f.modo === "recortar" ? " checked" : ""}> Llenar el cuadro</label>
        <label><input type="radio" name="${nm}" data-modo="entera"${f.modo === "entera" ? " checked" : ""}> Que entre entera</label>
        <label><input type="radio" name="${nm}" data-modo="ia"${f.modo === "ia" ? " checked" : ""}> ✨ Sacar el fondo con IA (gris de la tienda)</label></div>
        <small class="ayuda f-ia-estado" aria-live="polite">${f.modo === "ia" ? "Revisá que la IA no se haya comido ninguna parte de la prenda (un cordón, una etiqueta). Si pasó, elegí otra opción o sacá otra foto." : "Así se va a ver en la tienda. Si se corta la prenda, elegí “Que entre entera”."}</small>` : `<small class="ayuda">Sacala con buena luz, la prenda estirada y en el centro.</small>`}
    </div></div>`;
}
function bloqueColor(ci, talles, conQuitar) {
  const c = form.colores[ci];
  return `<fieldset class="f-color" data-ci="${ci}">
    <legend>${form.modo === "producto" ? `Color ${ci + 1}` : "Color nuevo"}</legend>
    ${conQuitar ? `<button type="button" class="btn-mini f-quitar" data-quitar-color>Quitar este color</button>` : ""}
    <div class="f-fila"><label class="f-campo" style="flex:1">Nombre del color<input class="in" data-c="nombre" value="${esc(c.nombre)}" placeholder="Ej: Negro, Blanco, Gris" maxlength="60"></label>
      <label class="f-campo">Bolita<input type="color" data-c="hex" value="${esc(c.hex)}" class="f-hex"></label></div>
    ${c.fotos.map((f, fi) => bloqueFoto(ci, fi)).join("")}
    ${c.fotos.length < 4 ? `<button type="button" class="btn btn-borde f-mas-foto" data-mas-foto>+ Otra foto (espalda, detalle)</button>` : ""}
    <div class="f-campo">Unidades por talle <small>(0 = no hay; vacío = no llevar la cuenta)</small>
      <div class="chips">${talles.map(t => `<label class="talle-box"><span class="chip" aria-hidden="true">${esc(t)}</span>
        <input class="pares" inputmode="numeric" data-par="${esc(t)}" value="${esc(c.pares[t] ?? "")}" placeholder="–" aria-label="Unidades del talle ${esc(t)}"></label>`).join("")}</div></div>
  </fieldset>`;
}
function pintarForm() {
  const f = form, talles = f.modo === "producto" ? ordenarTalles(f.talles) : f.talles;
  let html = "";
  if (f.modo === "producto") {
    const lineas = Object.entries(CATALOGO.lineas || {});
    const pack = ((CATALOGO.descuento || {}).packs || {}).mallas;
    html = `<h2 id="dlgTitulo">Agregar producto nuevo</h2>
      <p class="ayuda">Si es un modelo que ya está en la tienda pero en otro color, no lo cargues acá: buscalo en la lista y tocá “+ Agregar otro color de este modelo”.</p>
      <label class="f-campo">Nombre<input class="in" id="fNombre" value="${esc(f.nombre)}" placeholder="Ej: Conjunto PU Rayos" maxlength="120"></label>
      <div class="f-fila"><label class="f-campo" style="flex:1">Qué es<select class="in" id="fTipo">${TIPOS.map(([v, n]) => `<option value="${v}"${v === f.tipo ? " selected" : ""}>${n}</option>`).join("")}</select></label>
        <label class="f-campo" style="flex:1">Marca / línea<select class="in" id="fCat">${lineas.map(([v, n]) => `<option value="${v}"${v === f.cat ? " selected" : ""}>${esc(n)}</option>`).join("")}</select></label></div>
      ${f.tipo === "malla" && pack ? `<label class="f-check"><input type="checkbox" id="fPack"${f.pack ? " checked" : ""}> Entra en la promo de 2 mallas y en los combos de verano</label>` : ""}
      <label class="f-campo">Descripción <small>(opcional: tela, estampa, cómo calza…)</small><textarea class="in" id="fDesc" rows="2" maxlength="1000" placeholder="Ej: Remera de algodón peinado, estampa DTF adelante y atrás. Calce oversize.">${esc(f.desc)}</textarea></label>
      <div class="f-fila"><label class="f-campo">Precio $<input class="in" id="fPrecio" inputmode="numeric" value="${f.precio || ""}" placeholder="20000"></label>
        <label class="f-campo">Etiqueta <small>(opcional)</small><input class="in" id="fEtiqueta" value="${esc(f.etiqueta)}" placeholder="Ej: DROP 03" maxlength="24"></label></div>
      <div class="f-campo">Talles <small>(tocá para sumar o sacar)</small>
        <div class="chips-t">${ordenarTalles([...TALLES_ROPA, ...f.talles]).map(t => `<button type="button" class="chip-t" data-f-talle="${esc(t)}" aria-pressed="${f.talles.includes(t)}">${esc(t)}</button>`).join("")}
          <input class="in otro-talle" id="fOtroTalle" maxlength="5" placeholder="Otro" aria-label="Agregar otro talle"></div></div>
      ${f.colores.map((c, ci) => bloqueColor(ci, talles, f.colores.length > 1)).join("")}
      <button type="button" class="btn btn-borde" data-mas-color>+ Otro color</button>`;
  } else if (f.modo === "color") {
    html = `<h2 id="dlgTitulo">Otro color de “${esc(f.nombreProducto)}”</h2>
      <p class="ayuda">Mismo precio y talles que el modelo (después podés poner un precio distinto para este color en su ficha).</p>
      ${bloqueColor(0, talles, false)}`;
  } else {
    html = `<h2 id="dlgTitulo">Cambiar fotos</h2><p class="ayuda">${esc(f.nombreProducto)} · ${esc(f.nombreColor)}. Las fotos nuevas reemplazan a todas las de este color.</p>
      ${f.colores[0].fotos.map((x, fi) => bloqueFoto(0, fi)).join("")}
      ${f.colores[0].fotos.length < 4 ? `<button type="button" class="btn btn-borde f-mas-foto" data-mas-foto>+ Otra foto (espalda, detalle)</button>` : ""}`;
  }
  $("#dlgCuerpo").innerHTML = html + `<p class="aviso-error" id="fError" aria-live="polite"></p>`;
  $("#dlgOk").textContent = f.modo === "producto" ? "Publicar producto" : f.modo === "color" ? "Agregar color" : "Guardar fotos";
}
function abrirForm(datos) { form = datos; $("#dlgOk").disabled = false; pintarForm(); dlg.showModal(); $("#dlgCuerpo").scrollTop = 0; }
function cerrarForm() { dlg.close(); form = null; }

$("#nuevoProducto").addEventListener("click", () => {
  const talles = ["S", "M", "L", "XL", "XXL"];
  abrirForm({ modo: "producto", nombre: "", tipo: "conjunto", cat: Object.keys(CATALOGO.lineas || { powerup: 1 })[0], desc: "", precio: 0, etiqueta: "", pack: true, talles, colores: [nuevoColorForm(talles)] });
});
$("#listaProd").addEventListener("click", e => {
  const b = e.target.closest("[data-agregar-color], [data-cambiar-foto], [data-foto-antes]"); if (!b) return;
  const id = +b.closest(".ficha").dataset.id, p = PRODUCTOS.find(x => x.id === id);
  if (b.matches("[data-agregar-color]")) return abrirForm({ modo: "color", id, nombreProducto: nombreDe(p), talles: tallesDe(p), colores: [nuevoColorForm(tallesDe(p))] });
  const cid = b.closest(".color-box").dataset.cid, c = p.colores.find(x => x.id === cid);
  if (b.matches("[data-foto-antes]")) {
    if (!confirm(`¿Volver a las fotos de antes de ${nombreDe(p)} en ${c.nombre}?`)) return;
    ajColor(id, cid).foto = undefined; ajColor(id, cid).fotos = undefined;
    return guardarTodo("✓ Volvieron las fotos de antes.");
  }
  abrirForm({ modo: "foto", id, cid, nombreProducto: nombreDe(p), nombreColor: c.nombre, colores: [nuevoColorForm([])] });
});

// Lo que se escribe en el formulario se guarda en "form" sin redibujar (para no perder el lugar)
dlg.addEventListener("input", e => {
  if (!form) return;
  const t = e.target, fs = t.closest(".f-color"), c = fs ? form.colores[+fs.dataset.ci] : null;
  if (t.id === "fNombre") form.nombre = t.value;
  else if (t.id === "fDesc") form.desc = t.value;
  else if (t.id === "fPrecio") form.precio = numero(t.value);
  else if (t.id === "fEtiqueta") form.etiqueta = t.value;
  else if (c && t.dataset.c === "nombre") { c.nombre = t.value; if (!c.hexAMano) { c.hex = hexDe(t.value); fs.querySelector("[data-c=hex]").value = c.hex; } }
  else if (c && t.dataset.c === "hex") { c.hex = t.value; c.hexAMano = true; }
  else if (c && t.dataset.par) { const v = t.value.replace(/\D/g, "").slice(0, 4); if (t.value !== v) t.value = v; c.pares[t.dataset.par] = v; }
});
dlg.addEventListener("keydown", e => { if (e.target.id === "fOtroTalle" && e.key === "Enter") { e.preventDefault(); e.target.blur(); } });
dlg.addEventListener("change", async e => {
  if (!form) return;
  const t = e.target;
  if (t.id === "fTipo") { form.tipo = t.value; return pintarForm(); }
  if (t.id === "fCat") { form.cat = t.value; return; }
  if (t.id === "fPack") { form.pack = t.checked; return; }
  if (t.id === "fOtroTalle") {
    const v = t.value.trim().toUpperCase(); if (!v) return;
    if (!/^[A-Z0-9]{1,5}$/.test(v)) { $("#fError").textContent = "El talle puede tener solo letras y números (ej: XXL, 42, U)."; return; }
    if (!form.talles.includes(v)) { form.talles.push(v); for (const col of form.colores) if (!(v in col.pares)) col.pares[v] = "1"; }
    return pintarForm();
  }
  const ff = t.closest(".f-foto"); if (!ff) return;
  const ci = +ff.dataset.ci, fi = +ff.dataset.fi, f = form.colores[ci].fotos[fi];
  if (t.matches("[data-archivo]") && t.files[0]) {
    f.archivo = t.files[0]; f.vistaIA = "";
    try { await actualizarVista(ci, fi); $("#fError").textContent = ""; }
    catch (err) { f.archivo = null; f.vista = ""; pintarForm(); $("#fError").textContent = err.message; return; }
    return pintarForm();
  }
  if (t.matches("[data-modo]")) {
    const antes = f.modo; f.modo = t.dataset.modo;
    try { await actualizarVista(ci, fi); }
    catch (err) { f.modo = antes; pintarForm(); $("#fError").textContent = err.message; return; }
    return pintarForm();
  }
});
dlg.addEventListener("click", e => {
  if (!form || form.ocupado) return;
  const tb = e.target.closest("[data-f-talle]");
  if (tb) {
    const t = tb.dataset.fTalle;
    if (form.talles.includes(t)) { if (form.talles.length > 1) form.talles = form.talles.filter(x => x !== t); }
    else { form.talles.push(t); for (const col of form.colores) if (!(t in col.pares)) col.pares[t] = "1"; }
    return pintarForm();
  }
  if (e.target.closest("[data-mas-color]")) { form.colores.push(nuevoColorForm(form.talles)); pintarForm(); dlg.querySelector(".f-color:last-of-type").scrollIntoView({ behavior: "smooth" }); return; }
  const mf = e.target.closest("[data-mas-foto]");
  if (mf) { const fs = mf.closest(".f-color"); form.colores[fs ? +fs.dataset.ci : 0].fotos.push(nuevaFoto()); return pintarForm(); }
  const qf = e.target.closest("[data-quitar-foto]");
  if (qf) { const ff = qf.closest(".f-foto"); form.colores[+ff.dataset.ci].fotos.splice(+ff.dataset.fi, 1); return pintarForm(); }
  const q = e.target.closest("[data-quitar-color]");
  if (q) { form.colores.splice(+q.closest(".f-color").dataset.ci, 1); pintarForm(); }
});
$("#dlgCancelar").addEventListener("click", () => { if (!form || form.ocupado) return; if (form.colores.some(c => c.fotos.some(f => f.vista)) && !confirm("¿Cerrar sin guardar?")) return; cerrarForm(); });
dlg.addEventListener("cancel", e => { e.preventDefault(); $("#dlgCancelar").click(); });

// Después de agregar algo, se toma lo nuevo de la base de datos sin perder lo que se estaba editando
function tomarDelServidor(a) {
  const cambios = paresCambiados();
  extra = a.extra || extra; armarProductos();
  paresGuardado = a.pares || paresGuardado; pares = { ...paresGuardado };
  for (const [k, v] of Object.entries(cambios)) { if (v == null) delete pares[k]; else pares[k] = v; }
}
$("#dlgOk").addEventListener("click", async () => {
  const f = form; if (!f || f.ocupado) return;
  const error = m => { $("#fError").textContent = m; };
  const talles = f.modo === "producto" ? ordenarTalles(f.talles) : f.talles || [];
  if (f.modo === "producto") {
    if (!f.nombre.trim()) return error("Poné el nombre del producto.");
    if (!f.precio) return error("Poné el precio.");
    if (!talles.length) return error("Elegí al menos un talle.");
  }
  for (const [i, c] of f.colores.entries()) {
    const quien = f.modo === "producto" && f.colores.length > 1 ? ` (color ${i + 1})` : "";
    if (f.modo !== "foto" && !c.nombre.trim()) return error("Poné el nombre del color" + quien + ".");
    if (!c.fotos[0] || !c.fotos[0].vista) return error("Elegí la foto principal" + quien + ".");
  }
  const ok = $("#dlgOk"); f.ocupado = true; ok.disabled = true;
  try {
    const todas = f.colores.flatMap(c => c.fotos.filter(x => x.vista));
    const subidas = new Map();
    let n = 0;
    for (const x of todas) { n++; ok.textContent = todas.length > 1 ? `Subiendo foto ${n} de ${todas.length}…` : "Subiendo foto…"; subidas.set(x, await subirFoto(x.vista)); }
    ok.textContent = "Guardando…";
    const fotosDe = c => c.fotos.filter(x => x.vista).map(x => subidas.get(x));
    const color = c => { const fs = fotosDe(c); return { nombre: c.nombre.trim(), hex: c.hex, foto: fs[0], fotos: fs.slice(1), pares: Object.fromEntries(talles.map(t => [t, c.pares[t] ?? ""])) }; };
    if (f.modo === "foto") {
      const fs = fotosDe(f.colores[0]);
      ajColor(f.id, f.cid).foto = fs[0]; ajColor(f.id, f.cid).fotos = fs.slice(1);
      cerrarForm();
      return guardarTodo("✓ Fotos cambiadas. Ya se ven en la tienda.");
    }
    if (f.modo === "color") {
      const d = await api("POST", { accion: "nuevo-color", id: f.id, color: color(f.colores[0]) });
      tomarDelServidor(d.ajustes); cerrarForm(); pintarStock();
      avisar(`✓ Se agregó el color ${d.color.nombre}. Ya se ve en la tienda.`);
      return;
    }
    const d = await api("POST", { accion: "nuevo-producto", producto: { nombre: f.nombre.trim(), tipo: f.tipo, cat: f.cat, desc: f.desc.trim(), precio: f.precio,
      etiqueta: f.etiqueta.trim(), pack: f.tipo === "malla" && f.pack ? "mallas" : "", talles, colores: f.colores.map(color) } });
    tomarDelServidor(d.ajustes); cerrarForm();
    $("#buscar").value = ""; pintarStock();
    const fi = document.querySelector(`.ficha[data-id="${d.producto.id}"]`);
    if (fi) { fi.scrollIntoView({ behavior: "smooth", block: "center" }); fi.classList.add("recien"); }
    avisar(`✓ “${d.producto.nombre}” ya está en la tienda.`);
  } catch (err) {
    f.ocupado = false; ok.disabled = false;
    if (form === f) { pintarForm(); error(err.message); } else alert(err.message);
  }
});

// ---------- Pedidos ----------
const ESTADOS = { "esperando-transferencia": "Esperando transferencia", "pagado": "Pagado · preparar", "envio-creado": "Envío creado", "despachado": "Despachado", "listo-para-retirar": "Listo para retirar", "entregado": "Entregado", "cancelado": "Cancelado" };
const telWa = t => { let d = String(t || "").replace(/\D/g, ""); if (d.startsWith("549")) return d; if (d.startsWith("54")) d = d.slice(2); if (d.startsWith("0")) d = d.slice(1); d = d.replace(/^(\d{2,4})15/, "$1"); return "549" + d; };

// Resumen de envíos por mes: cuánto se les cobró a los clientes y cuánto cobra Zipnova (para cargar saldo de una vez)
function pintarResumenEnvios() {
  const cuentan = pedidos.filter(p => p.entrega && p.entrega.tipo && p.entrega.tipo !== "local" && !["cancelado", "esperando-transferencia"].includes(p.estado));
  const hoy = new Date();
  const meses = [0, 1].map(atras => {
    const d = new Date(hoy.getFullYear(), hoy.getMonth() - atras, 1);
    const lista = cuentan.filter(p => { const f = new Date(p.fecha); return f.getFullYear() === d.getFullYear() && f.getMonth() === d.getMonth(); });
    const cobrado = lista.reduce((a, p) => a + (Number(p.entrega.precio) || 0), 0);
    const costo = lista.reduce((a, p) => a + (Number(p.entrega.costo ?? p.entrega.precio) || 0), 0);
    const gratis = lista.filter(p => !(Number(p.entrega.precio) > 0)).length;
    return { nombre: d.toLocaleDateString("es-AR", { month: "long", year: "numeric" }), n: lista.length, cobrado, costo, gratis };
  });
  $("#resumenEnvios").innerHTML = `<div class="resumen-envios"><h3>🚚 Plata de envíos (para cargar en Zipnova)</h3>
    <div class="meses">${meses.map((m, i) => `<div class="mes"><span>${i ? "Mes pasado" : "Este mes"} · ${esc(m.nombre.charAt(0).toUpperCase() + m.nombre.slice(1))}</span>
      ${m.n ? `<span>Cobraste a clientes: <b class="grande">${pesos(m.cobrado)}</b></span>
      <span>Costo aproximado en Zipnova: <b>${pesos(m.costo)}</b> (${m.n} ${m.n === 1 ? "envío" : "envíos"}${m.gratis ? `, ${m.gratis} con envío gratis que pagás vos` : ""})</span>` : `<span>Sin envíos por correo.</span>`}</div>`).join("")}</div>
    <p class="ayuda">Lo cobrado por envío entra a Mercado Pago junto con la venta. Cargá en Zipnova el costo aproximado de una vez. Los pedidos cancelados o esperando transferencia no cuentan.</p></div>`;
}

function pintarPedidos() {
  pintarResumenEnvios();
  if (!pedidos.length) { $("#listaPedidos").innerHTML = `<p class="ayuda">Todavía no hay ventas online. Cuando alguien pague, el pedido aparece acá (y te llega por email).</p>`; return; }
  $("#listaPedidos").innerHTML = pedidos.map(p => {
    const e = p.entrega || {}, c = p.cliente || {};
    const entrega = e.tipo === "local" ? "Retira en persona" : e.tipo === "sucursal" ? `${esc(e.opcion)} · ${esc(e.sucursal)}` : `${esc(e.opcion)} · ${esc(e.calle)} ${esc(e.numero)}${e.piso ? " " + esc(e.piso) : ""}, ${esc(e.localidad)}, ${esc(e.provincia)} (CP ${esc(e.cp)})`;
    const msj = p.estado === "esperando-transferencia"
      ? `¡Hola ${String(c.nombre || "").split(" ")[0]}! Te escribimos de POWER UP por tu pedido ${p.numero}: ¿pudiste hacer la transferencia de ${pesos(p.total)}? Cuando puedas, mandanos el comprobante. ¡Gracias!`
      : e.tipo === "local"
      ? `¡Hola ${String(c.nombre || "").split(" ")[0]}! Tu pedido ${p.numero} de POWER UP ya está listo para retirar${(CATALOGO.local || {}).direccion ? " en " + CATALOGO.local.direccion : ""}.`
      : `¡Hola ${String(c.nombre || "").split(" ")[0]}! Tu pedido ${p.numero} de POWER UP ya fue despachado${e.opcion ? " por " + String(e.opcion).split(" · ")[0] : ""}.${p.envio && p.envio.seguimiento ? " Seguimiento: " + p.envio.seguimiento : ""}`;
    return `<article class="pedido">
      <div class="pedido-h"><b>${esc(p.numero)} · ${pesos(p.total)}</b><span class="estado-pill ${esc(p.estado)}">${esc(ESTADOS[p.estado] || p.estado)}</span></div>
      <small style="color:var(--tinta-2)">${new Date(p.fecha).toLocaleString("es-AR", { dateStyle: "short", timeStyle: "short" })} · ${esc(c.nombre)} · ${esc(c.telefono)}${c.dni ? " · DNI " + esc(c.dni) : ""}</small>
      <ul>${(p.detalle || []).map(d => `<li>${esc(d)}</li>`).join("")}</ul>
      ${p.metodo === "transferencia" ? `<div>💸 <b>Pago por transferencia</b>${p.estado === "esperando-transferencia" ? " · cuando veas la plata en tu cuenta, pasalo a <b>Pagado</b> (se crea el envío). Si no paga, pasalo a <b>Cancelado</b> y las unidades vuelven al stock." : ""}</div>` : ""}
      <div><b>Entrega:</b> ${entrega}</div>
      ${p.envio && p.envio.pendiente ? `<div>🟡 <b>Envío cargado en Zipnova pero PENDIENTE</b>: Zipnova no lo pudo procesar en este momento (feriado, sin retiro o sin saldo). Entrá al panel de Zipnova, buscá el envío en Pendientes y tocá Procesar cuando se pueda.<br><small>Motivo: ${esc(p.envio.motivoPendiente || "")}</small></div>` : ""}${p.envio && !p.envio.pendiente ? `<div>✅ Envío creado en Zipnova${p.envio.seguimiento ? ` · seguimiento <b>${esc(p.envio.seguimiento)}</b>` : ""}. Imprimí la etiqueta desde el panel de Zipnova.</div>` : ""}
      ${p.envioError ? `<div class="aviso-error">⚠️ ${esc(p.envioError)}${p.envioDetalle ? `<br><small>Motivo de Zipnova: ${esc(p.envioDetalle)}</small>` : ""}
        <br><button class="btn btn-borde" data-reintentar="${esc(p.numero)}" style="width:auto;margin-top:8px">Reintentar envío</button></div>` : ""}
      <div class="acc">
        <select class="in" data-estado="${esc(p.numero)}" aria-label="Estado del pedido">${Object.entries(ESTADOS).map(([k, v]) => `<option value="${k}"${k === p.estado ? " selected" : ""}>${v}</option>`).join("")}</select>
        <a class="btn btn-wa" href="https://wa.me/${telWa(c.telefono)}?text=${encodeURIComponent(msj)}" target="_blank" rel="noopener">Avisar al cliente</a>
      </div>
    </article>`;
  }).join("");
}
$("#listaPedidos").addEventListener("click", async e => {
  const b = e.target.closest("[data-reintentar]"); if (!b) return;
  b.disabled = true; b.textContent = "Creando el envío…";
  try {
    const d = await api("POST", { accion: "reintentar-envio", numero: b.dataset.reintentar });
    const i = pedidos.findIndex(x => x.numero === b.dataset.reintentar);
    if (i >= 0 && d.pedido) pedidos[i] = d.pedido;
    pintarPedidos(); avisar(d.aviso || "✓ Listo");
  } catch (err) { alert(err.message); b.disabled = false; b.textContent = "Reintentar envío"; }
});
$("#listaPedidos").addEventListener("change", async e => {
  const s = e.target.closest("[data-estado]"); if (!s) return;
  try {
    const d = await api("POST", { accion: "estado", numero: s.dataset.estado, estado: s.value });
    const i = pedidos.findIndex(x => x.numero === s.dataset.estado);
    if (i >= 0) pedidos[i] = d.pedido || { ...pedidos[i], estado: s.value };
    pintarPedidos(); avisar("✓ Estado actualizado" + (d.aviso ? ". " + d.aviso : ""));
    // Cancelar o reactivar un pedido mueve unidades: se actualizan en la pestaña de stock (si no hay cambios sin guardar)
    if (!hayCambios()) { const n = await api("GET"); paresGuardado = (n.ajustes && n.ajustes.pares) || {}; pares = { ...paresGuardado }; pintarStock(); }
  } catch (err) { alert(err.message); }
});

// ---------- Estado de la configuración ----------
function pintarEstado(cfg) {
  const items = [
    [cfg.mercadoPago, "Mercado Pago", "Cobros online con tarjeta, débito y dinero en cuenta.", "Falta MP_ACCESS_TOKEN en Vercel: sin esto no se puede cobrar."],
    [cfg.tarjetaEnPagina, "Pago con tarjeta en la página", "El cliente carga su tarjeta sin salir de la tienda (formulario seguro de Mercado Pago).", "Falta MP_PUBLIC_KEY en Vercel: por ahora el cliente paga en la página de Mercado Pago."],
    [cfg.baseDeDatos, "Base de datos (Upstash)", "Guarda el stock, los precios y los pedidos.", "Falta conectar Upstash en Vercel: sin esto no se guardan los cambios de este editor ni los pedidos."],
    [cfg.zipnova, "Zipnova · envíos por correo", "Cotiza el envío según el código postal.", "Falta configurar Zipnova: mientras tanto el envío se cobra con los precios fijos por zona."],
    [cfg.zipnova && cfg.baseDeDatos && cfg.envioAutomatico, "Envío automático", "Cada venta pagada crea sola el envío en Zipnova.", "Desactivado: los envíos se crean a mano desde el panel de Zipnova."],
    [cfg.transferencia, `Pago por transferencia (${(CATALOGO.transferencia || {}).porcentaje || 0}% OFF)`, "El cliente ve tu alias al confirmar el pedido; lo pasás a Pagado cuando llega la plata.", "Falta cargar TRANSFERENCIA_ALIAS (o TRANSFERENCIA_CBU) y TRANSFERENCIA_TITULAR en Vercel: por ahora no aparece la opción."],
    [cfg.emails, "Avisos por email", "Te llega un email con cada venta.", "Falta RESEND_API_KEY y AVISOS_EMAIL: no vas a recibir emails de las ventas."],
    [cfg.emailsClientes, "Emails a clientes (código de regalo y novedades)", "El código de descuento le llega al mail del cliente, y podés mandar novedades a los suscriptores.", "Falta verificar tu dominio powerupstore.website en Resend y cargar RESEND_FROM en Vercel. Mientras tanto, el código de regalo se le muestra al cliente en la pantalla y no se pueden mandar novedades."]
  ];
  $("#listaEstado").innerHTML = items.map(([ok, tit, si, no]) => `<div class="check"><span class="ic">${ok ? "✅" : "⚠️"}</span><div><b>${tit}</b><p>${ok ? si : no}</p></div></div>`).join("")
    + `<div class="check"><span class="ic">✉️</span><div><b>Probar los avisos por email</b><p>Te manda un email de prueba. Si no llega, acá te dice por qué.</p>
        <button class="btn btn-borde" id="probarEmail" style="width:auto;margin-top:10px">Mandar email de prueba</button>
        <p id="resEmail" style="margin-top:8px"></p></div></div>`
    + `<p class="ayuda">Los pasos para configurar cada cosa están en el archivo CONFIGURACION.md.</p>`;
}
$("#listaEstado").addEventListener("click", async e => {
  const b = e.target.closest("#probarEmail"); if (!b) return;
  b.disabled = true; b.textContent = "Mandando…"; $("#resEmail").textContent = "";
  try {
    const d = await api("POST", { accion: "probar-email" });
    $("#resEmail").style.color = d.ok ? "var(--ok)" : "var(--error)";
    $("#resEmail").textContent = d.ok ? `✓ Enviado a ${d.para}. Si en unos minutos no lo ves, fijate en Spam y marcalo como "No es spam".` : "⚠️ " + d.error;
  } catch (err) { $("#resEmail").style.color = "var(--error)"; $("#resEmail").textContent = "⚠️ " + err.message; }
  b.disabled = false; b.textContent = "Mandar email de prueba";
});

// ---------- Suscriptores (cartel de bienvenida) ----------
function pintarSuscriptores() {
  const pct = (CATALOGO.bienvenida || {}).porcentaje || 0;
  const semana = suscriptores.filter(x => Date.now() - new Date(x.fecha) < 7 * 864e5).length;
  $("#resumenSusc").innerHTML = `<h3>💌 ${suscriptores.length} ${suscriptores.length === 1 ? "suscriptor" : "suscriptores"}${semana ? ` · ${semana} esta semana` : ""}</h3>
    <p class="ayuda">Son los clientes que dejaron su email en el cartel de bienvenida. A cada uno le llega un código único de <b>${pct}% OFF</b> para usar una sola vez.</p>
    ${cfgServidor.emailsClientes ? "" : `<p class="aviso-error">⚠️ Todavía no podés mandarles emails: falta verificar tu dominio en Resend (mirá la pestaña Estado). Mientras tanto el código se les muestra en la pantalla.</p>`}
    ${suscriptores.length ? `<button class="btn btn-borde" id="bajarCsv" style="width:auto">Descargar lista (Excel / CSV)</button>` : ""}`;
  $("#listaSusc").innerHTML = suscriptores.length
    ? `<div style="display:grid;gap:4px;font-size:14px">${suscriptores.map(x => `<div style="display:flex;justify-content:space-between;gap:10px;border-bottom:1px solid var(--borde);padding:6px 0"><span>${esc(x.email)}</span><small style="color:var(--tinta-2)">${new Date(x.fecha).toLocaleDateString("es-AR")}</small></div>`).join("")}</div>`
    : `<p class="ayuda">Todavía nadie se suscribió. El cartel aparece a los pocos segundos de entrar a la tienda.</p>`;
}
function pintarCampana() {
  const c = cfgServidor.campana || {}, u = c.ultima;
  const cfg = CATALOGO.campana || {};
  const desc = { recordatorio: "le recuerda su código de regalo", vidriera: "le muestra productos nuevos", codigo: "le regala un código personal" };
  const pasos = (cfg.pasos || []).map(p => `<li>Día ${p.dia}: ${desc[p.tipo] || p.tipo}${p.tipo === "codigo" ? ` de ${p.porcentaje}% OFF por ${p.horas} horas` : ""}.</li>`).join("");
  const r = cfg.repetir;
  $("#campanaBox").innerHTML = `<h3>📬 Emails automáticos ${c.activa && cfgServidor.emailsClientes ? "· activos ✅" : "· en pausa ⚠️"}</h3>
    <p class="ayuda">Todos los días a las 12 la tienda les escribe sola a los suscriptores para que compren (cada uno recibe uno cada ${cfg.separacion || 3} días como mucho; si compró hace poco, no le llega nada):</p>
    <ul class="ayuda" style="margin:0;padding-left:18px">${pasos}${r ? `<li>Después, uno cada ${r.cada} días: productos nuevos y un código de ${r.porcentaje}% OFF por ${r.horas} horas, alternados.</li>` : ""}</ul>
    ${cfgServidor.emailsClientes ? "" : `<p class="aviso-error">Para que salgan falta verificar tu dominio en Resend y cargar RESEND_FROM en Vercel (pestaña Estado).</p>`}
    <p class="ayuda">${u ? `Última vez: ${new Date(u.fecha).toLocaleString("es-AR", { dateStyle: "short", timeStyle: "short" })} · ${u.enviados ? `se mandaron ${u.enviados} emails` : esc(u.motivo || "no había emails para mandar ese día")}${u.error ? ` · ⚠️ ${esc(u.error)}` : ""}.` : "Todavía no corrió ninguna vez."}</p>
    <div><button class="btn btn-borde" id="campanaPrueba" style="width:auto">Mandarme un ejemplo de cada email</button></div>
    <p class="ayuda" id="campanaRes" aria-live="polite"></p>`;
}
$("#campanaBox").addEventListener("click", async e => {
  const b = e.target.closest("#campanaPrueba"); if (!b) return;
  b.disabled = true; $("#campanaRes").textContent = "Mandando…";
  try { const d = await api("POST", { accion: "campana-prueba" }); $("#campanaRes").textContent = d.ok ? `✓ Te mandamos ${d.enviados} emails de ejemplo a ${d.para}.` : `⚠️ ${d.error}`; }
  catch (err) { $("#campanaRes").textContent = "⚠️ " + err.message; }
  b.disabled = false;
});
$("#resumenSusc").addEventListener("click", e => {
  if (!e.target.closest("#bajarCsv")) return;
  const csv = "email,fecha\n" + suscriptores.map(x => `${x.email},${new Date(x.fecha).toLocaleDateString("es-AR")}`).join("\n");
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob(["\ufeff" + csv], { type: "text/csv;charset=utf-8" }));
  a.download = "suscriptores-powerup.csv"; a.click();
});
async function mandarNovedad(prueba) {
  const datos = { accion: "novedad", prueba, asunto: $("#novAsunto").value, mensaje: $("#novMensaje").value, boton: $("#novBoton").value, link: $("#novLink").value };
  if (!datos.asunto.trim() || !datos.mensaje.trim()) { $("#novRes").textContent = "⚠️ Escribí el asunto y el mensaje."; return; }
  if (!prueba && !confirm(`¿Mandar este email a ${suscriptores.length} ${suscriptores.length === 1 ? "persona" : "personas"}?`)) return;
  const b = prueba ? $("#novPrueba") : $("#novEnviar"); b.disabled = true; $("#novRes").textContent = "Mandando…";
  try {
    const d = await api("POST", datos);
    $("#novRes").textContent = d.ok ? (prueba ? "✓ Te mandamos la prueba a tu email de avisos." : `✓ Enviado a ${d.enviados} ${d.enviados === 1 ? "persona" : "personas"}.`)
      : `⚠️ Se mandaron ${d.enviados} de ${d.total}. Resend dijo: ${d.error}`;
  } catch (err) { $("#novRes").textContent = "⚠️ " + err.message; }
  b.disabled = false;
}
$("#novPrueba").addEventListener("click", () => mandarNovedad(true));
$("#formNovedad").addEventListener("submit", e => { e.preventDefault(); mandarNovedad(false); });

// Si ya había entrado en esta pestaña, entra directo
if (permiso) cargar().catch(err => { salir(); $("#errorLogin").textContent = err.message; });
