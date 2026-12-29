"use strict";
/* Combo de verano (2026-12-29, pedido del dueño): una malla + unas chanclas por un precio fijo.
   Configuración: productos.js → descuento.packs.verano. La cuenta la hace ajustes.js (conPacks), igual en la página y en el servidor.
   Muestra: el armador del inicio (#combo), el aviso en la página de cada malla/chancla (#pCombo) y la pista en el carrito (#pistaCombo).
   Usa funciones de tienda.js. */
window.COMBO = (function () {
  const pk = ((CATALOGO.descuento || {}).packs || {}).verano;
  const activo = Boolean(pk && pk.precio > 0 && pk.partes);
  const elegido = { mallas: null, chanclas: null };                 // "id|color"
  const talle = { mallas: null, chanclas: null };
  const NOMBRE = { mallas: "Tu malla", chanclas: "Tus chanclas" };

  const disponible = (p, c) => p.talles.some(t => talleDisponible(p, c.id, t)) && precioDe(p, c.id) > 0;
  // Todo lo que entra en una parte del combo: una opción por modelo y color con stock
  const opciones = parte => PRODUCTOS.filter(p => p.pack === parte && !p.agotado)
    .flatMap(p => (p.colores || []).filter(c => disponible(p, c)).map(c => ({ p, c, k: `${p.id}|${c.id}` })));
  const actual = parte => { const o = opciones(parte); return o.find(x => x.k === elegido[parte]) || o[0]; };
  const hay = () => activo && pk.partes.every(k => opciones(k).length);
  const ahorroDe = sel => sel.reduce((a, o) => a + precioDe(o.p, o.c.id), 0) - pk.precio;

  function pintar() {
    const caja = $("#combo");
    const sel = hay() ? pk.partes.map(actual) : [];
    caja.hidden = !sel.length || ahorroDe(sel) <= 0;
    if (caja.hidden) return;
    const corrida = (caja.querySelector(".combo__modelos") || {}).scrollLeft || 0;
    const bloque = (parte, o) => {
      const ops = opciones(parte);
      if (talle[parte] && !(o.p.talles.includes(talle[parte]) && talleDisponible(o.p, o.c.id, talle[parte]))) talle[parte] = null;
      return `<div class="combo__parte" data-parte="${parte}">
        <p class="combo__lbl"><b>${NOMBRE[parte]}</b> ${esc(o.p.nombre)}</p>
        ${ops.length > 1 ? `<div class="combo__modelos">${ops.map(x => `<button type="button" data-k="${esc(x.k)}" aria-pressed="${x.k === o.k}" aria-label="${esc(x.p.nombre)}${x.p.colores.length > 1 ? " " + esc(x.c.nombre) : ""}">${img(x.c.foto, "", "chica")}</button>`).join("")}</div>` : ""}
        <div class="combo__talles" role="group" aria-label="Talle de ${parte}">${o.p.talles.map(t => `<button type="button" data-t="${esc(t)}" aria-pressed="${talle[parte] === t}"${talleDisponible(o.p, o.c.id, t) ? "" : " disabled"}>${esc(t)}</button>`).join("")}</div>
      </div>`;
    };
    const separado = ahorroDe(sel) + pk.precio;
    caja.innerHTML = `
      <div class="combo__fotos">${sel.map(o => `<a href="#p/${o.p.id}" aria-label="Ver ${esc(o.p.nombre)}">${img(o.c.foto, o.p.nombre)}</a>`).join(`<i aria-hidden="true">+</i>`)}</div>
      <div class="combo__info">
        <h2>COMBO DE <span>VERANO</span></h2>
        <p class="combo__precio"><strong>${pesos(pk.precio)}</strong> <small>Por separado ${pesos(separado)}. Ahorrás ${pesos(separado - pk.precio)}.</small></p>
        ${pk.partes.map((k, i) => bloque(k, sel[i])).join("")}
        <p class="combo__falta" aria-live="polite"></p>
        <button type="button" class="btn btn--white btn--full" id="sumarCombo">Sumar el combo al carrito</button>
      </div>`;
    const m = caja.querySelector(".combo__modelos"); if (m) m.scrollLeft = corrida;
  }

  // Al tocar se redibuja todo: el foco vuelve al mismo botón (para quien navega con teclado)
  function repintar(parte, attr, valor) {
    pintar();
    const b = $$(`#combo [data-parte="${parte}"] [data-${attr}]`).find(x => x.dataset[attr] === valor);
    if (b) b.focus({ preventScroll: true });
  }
  $("#combo").addEventListener("click", e => {
    const parte = (e.target.closest("[data-parte]") || { dataset: {} }).dataset.parte;
    const k = e.target.closest("[data-k]"), t = e.target.closest("[data-t]");
    if (k) { elegido[parte] = k.dataset.k; repintar(parte, "k", k.dataset.k); return; }
    if (t) { talle[parte] = t.dataset.t; repintar(parte, "t", t.dataset.t); return; }
    if (!e.target.closest("#sumarCombo")) return;
    const faltan = pk.partes.filter(x => !talle[x]);
    if (faltan.length) {
      $("#combo .combo__falta").textContent = `Elegí el talle de ${juntar(faltan.map(x => x === "mallas" ? "la malla" : "las chanclas"))}.`;
      faltan.forEach(x => { const c = $(`#combo [data-parte="${x}"] .combo__talles`); c.classList.remove("shake"); void c.offsetWidth; c.classList.add("shake"); });
      return;
    }
    pk.partes.forEach(x => { const o = actual(x); agregar(o.p.id, o.c.id, talle[x]); });
    toast("Combo de verano agregado");
    setTimeout(abrirCarrito, SIN_MOVIMIENTO ? 0 : 350);
  });

  // Página de una malla o de las chanclas: aviso con link al armador, ya con ese modelo elegido
  function enProducto(p) {
    const el = $("#pCombo"), parte = activo && pk.partes.includes(p.pack) ? p.pack : null;
    const cols = parte ? opciones(parte).filter(o => o.p.id === p.id) : [];
    const propio = cols.find(o => o.c.id === sel.color) || cols[0];
    const par = propio && hay() ? pk.partes.map(k => k === parte ? propio : actual(k)) : [];
    el.hidden = !par.length || ahorroDe(par) <= 0;
    if (el.hidden) return;
    el.innerHTML = `🌴 <b>Combo con ${parte === "mallas" ? "chanclas" : "una malla"}: ${pesos(pk.precio)}</b> (te ahorrás ${pesos(ahorroDe(par))}) <a class="link" href="#combo">Armar el combo</a>`;
    el.querySelector("a").onclick = () => { elegido[parte] = propio.k; talle[parte] = sel.talle; };
  }

  // Carrito: si sumando lo que falta del combo se ahorra más que ahora, se avisa
  function enCarrito(cta) {
    const el = $("#pistaCombo");
    const lineas = carrito.map(i => ({ precio: precioDe(producto(i.id), i.color), cant: i.cant, pack: producto(i.id).pack }));
    let mejor = null;
    if (hay()) for (const k of pk.partes) {
      const otra = pk.partes.find(x => x !== k);
      if (!lineas.some(l => l.pack === otra)) continue;
      const o = actual(k), nueva = aplicarAjustes.conPacks([...lineas, { precio: precioDe(o.p, o.c.id), cant: 1, pack: k }], DESCUENTO.packs);
      const extra = nueva.usados.some(u => u.nombre === pk.nombre) ? nueva.descuento - cta.descuentoPack : 0;
      if (extra > 0 && (!mejor || extra > mejor.extra)) mejor = { k, extra };
    }
    el.hidden = !mejor;
    if (mejor) el.innerHTML = `🌴 Sumá ${mejor.k === "mallas" ? "una malla" : "unas chanclas"} y ahorrás <b>${pesos(mejor.extra)}</b> con el combo de verano. <a class="link" href="#cat/${mejor.k}">Ver ${mejor.k}</a>`;
  }
  return { pintar, enProducto, enCarrito };
})();
// tienda.js ya dibujó la página antes de que cargue este archivo
COMBO.pintar(); pintarCarrito(); if (sel.id && !$("#vista-producto").hidden) pintarProducto();
if (location.hash === "#combo") $("#combo").scrollIntoView();
$("#pistaCombo").addEventListener("click", e => { if (e.target.closest("a")) cerrarCarrito(); });
