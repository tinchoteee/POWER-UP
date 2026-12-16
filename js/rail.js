// LOOKS + EL PERCHERO (2026-12-07): estilo del reel que mandó el dueño (web de ropa con modelos y perchero).
// Usa las funciones de tienda.js (producto, precioDe, maxCant, agregar, abrirCarrito, toast).
// Solo transform/opacity en las animaciones: fluido en celular.
(function () {
  "use strict";
  const $ = s => document.querySelector(s);
  const escena = $("#looksEscena"), panel = $("#looksPanel"), fila = $("#perFila");
  if (!escena || !fila || typeof producto !== "function") return;
  const quieto = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const plata = n => "$" + Math.round(n).toLocaleString("es-AR");
  const TALLES = ["S", "M", "L", "XL", "XXL"];

  const DIS = {
    rayos:     { nombre: "PU Rayos",     conjunto: 41, remera: 42, short: 43, quien: "LO LLEVA ÉL" },
    monograma: { nombre: "PU Monograma", conjunto: 44, remera: 45, short: 46, quien: "LO LLEVA ÉL" },
    clothing:  { nombre: "Clothing Co.", conjunto: 47, remera: 48, short: 49, quien: "LO LLEVA ÉL" },
  };
  const existe = id => { const p = producto(id); return p && !p.oculto; };
  const disenios = Object.keys(DIS).filter(d => existe(DIS[d].conjunto));
  if (!disenios.length) return;
  let color = "negro", look = null;
  const img = (pieza, d, c) => `img/rail/${pieza}-${d}-${c}.webp`;
  const precio = (id, c) => { const p = producto(id); return p ? precioDe(p, c) : 0; };
  const hayTalle = (id, c, t) => { const p = producto(id); return p && p.talles.includes(t) && maxCant(p, c, t) > 0; };

  // ---------- Bolsa: aparece con la primera prenda y "se traga" lo que sumás ----------
  const bolsa = $("#bolsa"), bolsaCant = $("#bolsaCant");
  function contarBolsa() {
    const n = (typeof carrito !== "undefined" ? carrito : []).reduce((a, i) => a + i.cant, 0);
    bolsaCant.textContent = n; bolsa.hidden = n === 0;
  }
  bolsa.addEventListener("click", () => { if (typeof abrirCarrito === "function") abrirCarrito(); });
  const cc = $("#cartCount"); if (cc) new MutationObserver(contarBolsa).observe(cc, { childList: true, characterData: true, subtree: true });
  contarBolsa();
  function volar(desde) {
    bolsa.hidden = false;
    if (quieto || !desde) return Promise.resolve();
    const a = desde.getBoundingClientRect(), b = bolsa.getBoundingClientRect();
    const c = desde.cloneNode(true); c.className = "vuela";
    Object.assign(c.style, { left: a.left + "px", top: a.top + "px", width: a.width + "px", height: a.height + "px" });
    document.body.appendChild(c);
    const dx = b.left + b.width / 2 - (a.left + a.width / 2), dy = b.top + b.height * 0.45 - (a.top + a.height / 2);
    const s = Math.min(0.9, (b.width * 0.7) / a.width);
    const anim = c.animate([
      { transform: "translate(0,0) scale(1) rotate(0)", opacity: 1 },
      { transform: `translate(${dx * 0.55}px, ${dy * 0.35 - 80}px) scale(${(1 + s) / 2}) rotate(-8deg)`, opacity: 1, offset: 0.55 },
      { transform: `translate(${dx}px, ${dy}px) scale(${s * 0.5}) rotate(6deg)`, opacity: 0.2 },
    ], { duration: 820, easing: "cubic-bezier(.5,0,.2,1)" });
    return anim.finished.then(() => { c.remove(); bolsa.classList.remove("traga"); void bolsa.offsetWidth; bolsa.classList.add("traga"); });
  }
  function sumar(id, c, t, nodo) {
    if (!t) { toast("Elegí tu talle"); return false; }
    if (!hayTalle(id, c, t)) { toast("Ese talle está agotado"); return false; }
    volar(nodo).then(() => { agregar(id, c, t); contarBolsa(); });
    return true;
  }
  const chips = (sel, ids) => TALLES.map(t => {
    const ok = ids.every(id => hayTalle(id, color, t));
    return `<button class="talle${sel === t ? " on" : ""}" data-t="${t}"${ok ? "" : " disabled"}>${t}</button>`;
  }).join("");

  // ---------- LOOKS ----------
  escena.innerHTML = disenios.map((d, i) => `<button class="modelo" data-d="${d}" style="--i:${i}" aria-label="Ver el look ${DIS[d].nombre}">
      <img src="${img("modelo", d, color)}" alt="Modelo con el conjunto ${DIS[d].nombre}" width="420" height="1100" decoding="async"${i ? ' loading="lazy"' : ""}>
      <span class="modelo__nombre"><i>${String(i + 1).padStart(2, "0")}</i><em> — ${DIS[d].nombre.toUpperCase()}</em></span>
    </button>`).join("");
  let talleLook = "";
  function pintarPanel() {
    if (!look) { panel.innerHTML = `<p class="looks__hint">TOCÁ UN LOOK<br><b>Y LLEVATELO.</b></p>`; return; }
    const D = DIS[look], ids = [D.remera, D.short];
    const prenda = (pieza, id) => `<div class="colgada colgada--${pieza}">
        <span class="percha" aria-hidden="true"></span>
        <img src="${img(pieza, look, color)}" alt="${(producto(id) || {}).nombre} ${color}" decoding="async">
        <div class="colgada__dato"><span>${pieza === "remera" ? "REMERA" : "SHORT"}</span><b>${plata(precio(id, color))}</b></div>
        <button class="mas" data-id="${id}" data-pieza="${pieza}" aria-label="Sumar ${(producto(id) || {}).nombre}">+ SUMAR</button>
      </div>`;
    panel.innerHTML = `<div class="looks__ficha">
        <p class="eti">EN ESTE LOOK</p>
        <p class="eti eti--fuerte">DOS PIEZAS · ${D.quien}</p>
        <h3>${D.nombre}</h3>
        <div class="looks__barra"></div>
        <div class="looks__prendas">${prenda("remera", D.remera)}${prenda("short", D.short)}</div>
        <p class="eti">TU TALLE</p>
        <div class="talles">${chips(talleLook, ids)}</div>
        <button class="btn-look" data-id="${D.conjunto}">SUMAR EL LOOK · ${plata(precio(D.conjunto, color))}</button>
        <button class="volver" id="lookCerrar">← VER LOS TRES</button>
      </div>`;
  }
  function elegir(d) {
    look = d; talleLook = "";
    escena.classList.toggle("elegido", !!d);
    [...escena.children].forEach(b => b.classList.toggle("on", b.dataset.d === d));
    pintarPanel();
    if (d && innerWidth < 900) panel.scrollIntoView({ behavior: quieto ? "auto" : "smooth", block: "nearest" });
  }
  escena.addEventListener("click", e => { const b = e.target.closest(".modelo"); if (b) elegir(look === b.dataset.d ? null : b.dataset.d); });
  panel.addEventListener("click", e => {
    const t = e.target.closest(".talle"); if (t && !t.disabled) { talleLook = t.dataset.t; panel.querySelectorAll(".talle").forEach(x => x.classList.toggle("on", x === t)); return; }
    const m = e.target.closest(".mas"); if (m) { sumar(+m.dataset.id, color, talleLook, m.parentElement.querySelector("img")); return; }
    const l = e.target.closest(".btn-look"); if (l) { sumar(+l.dataset.id, color, talleLook, escena.querySelector(".modelo.on img")); return; }
    if (e.target.closest("#lookCerrar")) elegir(null);
  });
  document.querySelectorAll(".looks__color button").forEach(b => b.addEventListener("click", () => {
    color = b.dataset.color;
    document.querySelectorAll(".looks__color button").forEach(x => x.classList.toggle("on", x === b));
    escena.querySelectorAll(".modelo img").forEach((im, i) => { im.src = img("modelo", disenios[i], color); });
    pintarPanel();
  }));

  // ---------- EL PERCHERO ----------
  const prendas = [];
  ["negro", "blanco"].forEach(c => disenios.forEach(d => ["remera", "short"].forEach(pieza => { if (existe(DIS[d][pieza])) prendas.push({ d, pieza, c, id: DIS[d][pieza] }); })));
  $("#perCant").textContent = prendas.length;
  const det = $("#perDetalle"), grande = $("#perGrande"), info = $("#perInfo");
  function pintarFila() {
    fila.innerHTML = prendas.map((p, i) => `<button class="perchita perchita--${p.pieza}" data-i="${i}" style="--i:${i}" aria-label="${(producto(p.id) || {}).nombre}">
        <span class="percha" aria-hidden="true"></span>
        <img src="${img(p.pieza, p.d, p.c)}" alt="" decoding="async" loading="lazy">
      </button>`).join("");
  }
  pintarFila();
  let abierta = null, tallePer = "", colorPer = "negro";
  function pintarInfo() {
    const p = prendas[abierta], pr = producto(p.id);
    info.innerHTML = `<p class="eti">${p.pieza === "remera" ? "REMERAS" : "SHORTS"} · DROP 01</p>
      <h3>${pr.nombre}</h3>
      <p class="perchero__desc">${(pr.desc || "").replace(/</g, "&lt;")}</p>
      <p class="perchero__precio">${plata(precio(p.id, colorPer))}</p>
      <div class="looks__color looks__color--chico" role="group" aria-label="Color">
        <button class="${colorPer === "negro" ? "on" : ""}" data-c="negro">NEGRO</button><button class="${colorPer === "blanco" ? "on" : ""}" data-c="blanco">BLANCO</button>
      </div>
      <div class="talles">${TALLES.map(t => `<button class="talle${tallePer === t ? " on" : ""}" data-t="${t}"${hayTalle(p.id, colorPer, t) ? "" : " disabled"}>${t}</button>`).join("")}</div>
      <button class="btn-look" id="perSumar">SUMAR A LA BOLSA</button>
      <button class="volver" id="perColgar">COLGAR DE NUEVO ↩</button>`;
  }
  function abrir(i, desde) {
    abierta = i; tallePer = ""; colorPer = prendas[i].c;
    const p = prendas[i];
    grande.innerHTML = `<span class="percha percha--grande" aria-hidden="true"></span><img src="${img(p.pieza, p.d, colorPer)}" alt="${(producto(p.id) || {}).nombre}">`;
    pintarInfo(); det.hidden = false; fila.classList.add("apagada");
    [...fila.children].forEach(b => b.classList.toggle("fuera", +b.dataset.i === i));
    const im = grande.querySelector("img");
    if (!quieto && desde) {
      const a = desde.getBoundingClientRect(), b = im.getBoundingClientRect();
      if (b.width) im.animate([
        { transform: `translate(${a.left - b.left}px, ${a.top - b.top}px) scale(${a.width / b.width})`, transformOrigin: "top left" },
        { transform: "translate(0,0) scale(1)", transformOrigin: "top left" },
      ], { duration: 650, easing: "cubic-bezier(.2,.8,.2,1)" });
    }
    if (innerWidth < 900) det.scrollIntoView({ behavior: quieto ? "auto" : "smooth", block: "nearest" });
  }
  function colgar() {
    abierta = null; det.hidden = true; fila.classList.remove("apagada");
    [...fila.children].forEach(b => b.classList.remove("fuera"));
  }
  fila.addEventListener("click", e => { const b = e.target.closest(".perchita"); if (b) abrir(+b.dataset.i, b.querySelector("img")); });
  info.addEventListener("click", e => {
    const t = e.target.closest(".talle"); if (t && !t.disabled) { tallePer = t.dataset.t; info.querySelectorAll(".talle").forEach(x => x.classList.toggle("on", x === t)); return; }
    const c = e.target.closest("[data-c]"); if (c) { colorPer = c.dataset.c; tallePer = ""; const p = prendas[abierta]; grande.querySelector("img").src = img(p.pieza, p.d, colorPer); pintarInfo(); return; }
    if (e.target.closest("#perSumar")) { const p = prendas[abierta]; if (sumar(p.id, colorPer, tallePer, grande.querySelector("img"))) setTimeout(colgar, 850); return; }
    if (e.target.closest("#perColgar")) colgar();
  });
  addEventListener("keydown", e => { if (e.key === "Escape") { if (abierta !== null) colgar(); else if (look) elegir(null); } });
})();
