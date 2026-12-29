"use strict";
/* Combos de verano (2026-12-29, pedido del dueño): malla + chanclas, y malla + chanclas + neceser, con un ahorro fijo.
   Configuración: productos.js → descuento.packs. La cuenta la hace ajustes.js (conPacks), igual en la página y en el servidor.
   Muestra: el armador del inicio (#combo), el aviso en la página de cada producto que entra (#pCombo) y la pista en el carrito (#pistaCombo).
   Usa funciones de tienda.js. */
window.COMBO = (function () {
  const packs = (CATALOGO.descuento || {}).packs || {};
  const duo = packs.verano && packs.verano.ahorro > 0 ? packs.verano : null;
  const trio = packs.veranoNeceser && packs.veranoNeceser.ahorro > 0 ? packs.veranoNeceser : null;
  const BASE = ["mallas", "chanclas"];
  const elegido = { mallas: null, chanclas: null, neceser: null };   // "id|color"; el neceser es opcional (null = sin neceser)
  const talle = { mallas: null, chanclas: null };
  const NOMBRE = { mallas: "Tu malla", chanclas: "Tus chanclas" };
  const UNO = { mallas: "una malla", chanclas: "unas chanclas", neceser: "un neceser" };

  const disponible = (p, c) => p.talles.some(t => talleDisponible(p, c.id, t)) && precioDe(p, c.id) > 0;
  // Todo lo que entra en una parte del combo: una opción por modelo y color con stock
  const opciones = parte => PRODUCTOS.filter(p => p.pack === parte && !p.agotado)
    .flatMap(p => (p.colores || []).filter(c => disponible(p, c)).map(c => ({ p, c, k: `${p.id}|${c.id}` })));
  const actual = parte => { const o = opciones(parte); return o.find(x => x.k === elegido[parte]) || (parte === "neceser" ? null : o[0]); };
  const hayDuo = () => Boolean(duo) && BASE.every(k => opciones(k).length);
  const hayTrio = () => hayDuo() && Boolean(trio) && opciones("neceser").length > 0;
  const suma = lista => lista.reduce((a, o) => a + precioDe(o.p, o.c.id), 0);

  function pintar() {
    const caja = $("#combo");
    caja.hidden = !hayDuo();
    if (caja.hidden) return;
    const corrida = (caja.querySelector(".combo__modelos") || {}).scrollLeft || 0;
    const base = BASE.map(actual), nec = hayTrio() ? actual("neceser") : null;
    const lista = nec ? [...base, nec] : base;
    const separado = suma(lista), ahorro = (nec ? trio : duo).ahorro;
    const modelos = (parte, k) => `<div class="combo__modelos">${opciones(parte).map(x => `<button type="button" data-k="${esc(x.k)}" aria-pressed="${x.k === k}" aria-label="${esc(x.p.nombre)}${x.p.colores.length > 1 ? " " + esc(x.c.nombre) : ""}">${img(x.c.foto, "", "chica")}</button>`).join("")}</div>`;
    const bloque = (parte, o) => {
      if (talle[parte] && !(o.p.talles.includes(talle[parte]) && talleDisponible(o.p, o.c.id, talle[parte]))) talle[parte] = null;
      if (!talle[parte] && o.p.talles.length === 1) talle[parte] = o.p.talles[0];   // un solo talle: queda elegido
      return `<div class="combo__parte" data-parte="${parte}">
        <p class="combo__lbl"><b>${NOMBRE[parte]}</b> ${esc(o.p.nombre)}${o.p.colores.length > 1 ? " · " + esc(o.c.nombre) : ""}</p>
        ${opciones(parte).length > 1 ? modelos(parte, o.k) : ""}
        <div class="combo__talles" role="group" aria-label="Talle de ${parte}">${o.p.talles.map(t => `<button type="button" data-t="${esc(t)}" aria-pressed="${talle[parte] === t}"${talleDisponible(o.p, o.c.id, t) ? "" : " disabled"}>${esc(t)}</button>`).join("")}</div>
      </div>`;
    };
    const neceser = () => {
      const extra = precioDe(...(o => [o.p, o.c.id])(nec || opciones("neceser")[0])) - (trio.ahorro - duo.ahorro);
      return `<div class="combo__parte" data-parte="neceser">
        <p class="combo__lbl"><b>${nec ? "Tu neceser" : `Sumá un neceser por ${pesos(extra)} más`}</b> ${nec ? esc(nec.p.nombre) + ` <button type="button" class="link" data-sin-neceser>Sacarlo</button>` : ""}</p>
        ${modelos("neceser", nec && nec.k)}
      </div>`;
    };
    caja.innerHTML = `
      <div class="combo__fotos${nec ? " combo__fotos--3" : ""}">${lista.map((o, i) => `<a href="#p/${o.p.id}" aria-label="Ver ${esc(o.p.nombre)}">${img(o.c.foto, o.p.nombre)}</a>`).join("")}${nec ? "" : `<i aria-hidden="true">+</i>`}</div>
      <div class="combo__info">
        <h2>COMBO DE <span>VERANO</span></h2>
        <p class="combo__precio"><strong>${pesos(separado - ahorro)}</strong> <small>Por separado ${pesos(separado)}. Ahorrás ${pesos(ahorro)}.</small></p>
        ${BASE.map((k, i) => bloque(k, base[i])).join("")}
        ${hayTrio() ? neceser() : ""}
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
    if (e.target.closest("[data-sin-neceser]")) { elegido.neceser = null; pintar(); return; }
    if (k) { elegido[parte] = parte === "neceser" && elegido.neceser === k.dataset.k ? null : k.dataset.k; repintar(parte, "k", k.dataset.k); return; }
    if (t) { talle[parte] = t.dataset.t; repintar(parte, "t", t.dataset.t); return; }
    if (!e.target.closest("#sumarCombo")) return;
    const faltan = BASE.filter(x => !talle[x]);
    if (faltan.length) {
      $("#combo .combo__falta").textContent = `Elegí el talle de ${juntar(faltan.map(x => x === "mallas" ? "la malla" : "las chanclas"))}.`;
      faltan.forEach(x => { const c = $(`#combo [data-parte="${x}"] .combo__talles`); c.classList.remove("shake"); void c.offsetWidth; c.classList.add("shake"); });
      return;
    }
    const nec = hayTrio() ? actual("neceser") : null;
    BASE.forEach(x => { const o = actual(x); agregar(o.p.id, o.c.id, talle[x]); });
    if (nec) agregar(nec.p.id, nec.c.id, nec.p.talles.find(x => talleDisponible(nec.p, nec.c.id, x)));
    toast("Combo de verano agregado");
    setTimeout(abrirCarrito, SIN_MOVIMIENTO ? 0 : 350);
  });

  // Página de una malla, las chanclas o el neceser: aviso con link al armador, ya con ese modelo elegido
  function enProducto(p) {
    const el = $("#pCombo"), parte = p.pack;
    const conNec = parte === "neceser";
    const cols = (conNec ? hayTrio() : hayDuo() && BASE.includes(parte)) ? opciones(parte).filter(o => o.p.id === p.id) : [];
    const propio = cols.find(o => o.c.id === sel.color) || cols[0];
    el.hidden = !propio;
    if (el.hidden) return;
    const con = { mallas: "chanclas", chanclas: "una malla", neceser: "malla y chanclas" }[parte];
    // La otra parte puede tener varios precios: se muestra el combo más barato
    const min = k => Math.min(...opciones(k).map(o => precioDe(o.p, o.c.id)));
    const ahorro = (conNec ? trio : duo).ahorro;
    const total = precioDe(propio.p, propio.c.id) + (conNec ? BASE : BASE.filter(k => k !== parte)).reduce((a, k) => a + min(k), 0) - ahorro;
    const varia = (conNec ? BASE : BASE.filter(k => k !== parte)).some(k => opciones(k).some(o => precioDe(o.p, o.c.id) !== min(k)));
    el.innerHTML = `🌴 <b>Combo con ${con}${varia ? " desde" : ":"} ${pesos(total)}</b> (te ahorrás ${pesos(ahorro)}) <a class="link" href="#combo">Armar el combo</a>`;
    el.querySelector("a").onclick = () => { elegido[parte] = propio.k; if (!conNec) talle[parte] = sel.talle; };
  }

  // Carrito: si sumando lo que falta de un combo se ahorra más que ahora, se avisa
  function enCarrito(cta) {
    const el = $("#pistaCombo");
    const lineas = carrito.map(i => ({ precio: precioDe(producto(i.id), i.color), cant: i.cant, pack: producto(i.id).pack }));
    let mejor = null;
    if (lineas.some(l => l.pack)) for (const k of [...BASE, "neceser"]) {
      const o = opciones(k)[0]; if (!o || lineas.some(l => l.pack === k)) continue;
      const extra = Math.round(aplicarAjustes.conPacks([...lineas, { precio: precioDe(o.p, o.c.id), cant: 1, pack: k }], DESCUENTO.packs).descuento - cta.descuentoPack);
      if (extra > 0 && (!mejor || extra > mejor.extra)) mejor = { k, extra };
    }
    el.hidden = !mejor;
    if (mejor) el.innerHTML = `🌴 Sumá ${UNO[mejor.k]} y ahorrás <b>${pesos(mejor.extra)}</b>${cta.descuentoPack ? " más" : ""} con el combo de verano. <a class="link" href="#cat/${mejor.k === "neceser" ? "accesorios" : mejor.k}">Ver ${mejor.k === "neceser" ? "neceseres" : mejor.k}</a>`;
  }
  return { pintar, enProducto, enCarrito };
})();
// tienda.js ya dibujó la página antes de que cargue este archivo
COMBO.pintar(); pintarCarrito(); if (sel.id && !$("#vista-producto").hidden) pintarProducto();
if (location.hash === "#combo") $("#combo").scrollIntoView();
$("#pistaCombo").addEventListener("click", e => { if (e.target.closest("a")) cerrarCarrito(); });
