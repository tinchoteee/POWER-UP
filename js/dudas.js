"use strict";
/* =========================================================
   "Resolvé tus dudas acá" en la página de cada producto (2026-12-30, pedido del dueño: "que la página venda sola").
   Las respuestas salen de los datos reales (stock, precios, envío y promos): nada inventado.
   Lo que la página no puede contestar (cambios, si es original, mayorista…) ofrece WhatsApp con la duda ya escrita.
   Cada duda: t = pregunta, r = respuesta (HTML), k = comienzos de palabra con los que la gente la busca.
   ========================================================= */
window.DUDAS = (() => {
  const linkWa = (texto, msj) => WHATSAPP ? `<a class="link" href="${esc(wa(msj))}" target="_blank" rel="noopener">${texto}</a>` : "";
  const oY = l => l.map(t => `<b>${esc(t)}</b>`).join(", ");
  const libres = (p, c) => p.agotado ? [] : p.talles.filter(t => talleDisponible(p, c, t));

  function stock(p, talle) {
    const cols = p.colores || [], varios = cols.length > 1, colSel = colorDe(p, sel.color);
    if (talle) {
      const en = cols.filter(c => talleDisponible(p, c.id, talle));
      if (en.length) return `Sí, en talle <b>${esc(talle)}</b> hay${varios ? ` en ${en.map(c => esc(c.nombre)).join(" y ")}` : " stock"}. Elegilo arriba y agregalo al carrito.`;
      return `En talle <b>${esc(talle)}</b> no queda. ` + (libres(p).length ? `Hay en ${oY(libres(p))}. ` : "") + linkWa("Avisame cuando vuelva", `¡Hola POWER UP! Avisame cuando vuelva ${p.nombre} en talle ${talle}.`);
    }
    if (!libres(p).length) return `Este modelo está agotado. ${linkWa("Avisame cuando vuelva", `¡Hola POWER UP! Avisame cuando vuelva ${p.nombre}.`)}`;
    if (libres(p)[0] === "U") return "Sí, hay stock. Es talle único.";
    const lista = (colSel ? [colSel, ...cols.filter(c => c !== colSel)] : cols).map(c => ({ c, l: libres(p, c.id) })).filter(x => x.l.length);
    return (varios ? "Hay en " + lista.map(x => `${esc(x.c.nombre)}: ${oY(x.l)}`).join("; ") : `Hay en ${oY(lista[0].l)}`)
      + ". Lo que ves en la página es lo que tenemos: si te deja agregarlo al carrito, está disponible.";
  }

  function talle(p) {
    const medidas = linkWa("Pedinos las medidas por WhatsApp", `¡Hola POWER UP! ¿Me pasás las medidas de ${p.nombre}?`);
    if (p.talles[0] === "U") return "Es talle único.";
    if (claseTalle(p) === "calzado") return `Va por número de calzado: elegí el tuyo entre ${oY(libres(p).length ? libres(p) : p.talles)}. ¿Estás entre dos números? ${linkWa("Preguntanos", `¡Hola POWER UP! Estoy entre dos números en ${p.nombre}, ¿cuál me conviene?`)}.`;
    if (!$("#pGuia").hidden) {
      const f = (CATALOGO.guiaMallas || []).find(x => String(x[0]) === String(sel.talle || (p.talles.length === 1 ? p.talles[0] : "")));
      return (f ? `El talle <b>${f[0]}</b> mide <b>${f[1]} cm</b> de cintura (de lado a lado) y <b>${f[2]} cm</b> de largo. ` : "")
        + `Apoyá sobre la mesa una malla que te quede bien, medila y comparala con la <button type="button" class="link" data-ir="#pGuia">tabla de talles</button>.`;
    }
    if (tipoDe(p) === "mallas") return `Viene en ${oY(p.talles)} y la cintura es elastizada con cordón. ¿Dudás entre dos talles? ${medidas}.`;
    return `Nuestras prendas son de calce oversize. ¿Dudás entre dos talles? ${medidas}.`;
  }

  function lista(p, base, buscado) {
    const gratis = ENVIO.gratisDesde, dias = ENVIO.diasEstimados || {}, pct = transf && transf.porcentaje, d = DESCUENTO;
    const zapas = claseTalle(p) === "calzado";
    return [
      { id: "stock", t: buscado ? `¿Hay talle ${esc(buscado)}?` : "¿Hay stock de mi talle?", k: "stock qued hay dispon color", r: stock(p, buscado) },
      p.talles[0] !== "U" && { id: "talle", t: "¿Cómo sé qué talle me va?", k: "talle medid mide calce calza chic grand cintur ancho largo oversize ajust numero", r: talle(p) },
      { id: "envio", t: "¿Cuánto sale el envío?", k: "envi mand sale cuest costo interior provinc correo gratis domicil sucurs andreani oca " + PROVINCIAS.map(x => sinTildes(x).split(" ").pop()).join(" "),
        r: (gratis > 0 && base >= gratis ? "<b>Este producto ya tiene envío gratis.</b> "
          : `${gratis > 0 ? `<b>Gratis en compras desde ${pesos(gratis)}.</b> Si comprás menos, depende` : "Depende"} de tu código postal: <button type="button" class="link" data-ir="#calcForm">calculalo acá</button> y ves el precio antes de comprar. `)
          + "Enviamos a todo el país por correo, a tu casa o a una sucursal." },
      { id: "llega", t: "¿Cuándo me llega?", k: "lleg tard demor dia tiempo fecha entreg segui despach cuando rapid",
        r: `Despachamos dentro de las 48 horas hábiles de acreditado el pago${dias.max ? ` y en total suele tardar entre <b>${dias.min} y ${dias.max} días hábiles</b>` : ""}. El plazo para tu zona lo ves al <button type="button" class="link" data-ir="#calcForm">calcular el envío</button>. Cuando sale, te mandamos el número de seguimiento por email.` },
      cobraOnline && { id: "pago", t: "¿Cómo puedo pagar?", k: "pag cuota tarjeta credit debit transfer mercado descuent promo precio oferta sin interes",
        r: `Con tarjeta de crédito, débito o dinero en cuenta de Mercado Pago. Las cuotas disponibles aparecen al pagar.${pct ? ` Con transferencia tenés <b>${pct}% OFF</b>${base > 0 ? `: te queda en <b>${pesos(Math.round(base * (100 - pct) / 100))}</b>` : ""}.` : ""}${d.desde > 0 && d.porcentaje > 0 ? ` Y en compras desde ${pesos(d.desde)}, <b>${d.porcentaje}% OFF</b> extra.` : ""}` },
      cobraOnline && { id: "comprar", t: "¿Cómo compro?", k: "compr pedido cuenta registr crear carrito encarg pido paso",
        r: `Elegís ${(p.colores || []).length > 1 ? "color y talle" : p.talles[0] === "U" ? "el producto" : "el talle"}, tocás “Agregar al carrito” y después “Iniciar compra”. Completás tus datos, elegís envío o retiro y pagás. No hace falta crear una cuenta ni escribirnos.` },
      LOCAL && { id: "retiro", t: "¿Puedo retirarlo sin pagar envío?", k: "local retir busc direccion donde ubic ramos mejia estan showroom persona",
        r: `Sí, gratis, en <b>${esc(LOCAL.direccion)}</b>. Al finalizar la compra elegís “${esc(LOCAL.nombre || "Retiro en persona")}” y te avisamos por WhatsApp cuando está listo. <a class="link" href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(LOCAL.direccion + ", Buenos Aires")}" target="_blank" rel="noopener">Ver en el mapa</a>` },
      { id: "seguro", t: "¿Es seguro comprar acá?", k: "segur confia estaf dato",
        r: `Sí. El pago con tarjeta lo procesa Mercado Pago: los datos de tu tarjeta nunca pasan por esta página.${LOCAL ? ` Y si preferís, retirás tu pedido en persona en ${esc(LOCAL.direccion)}.` : ""}` },
      p.desc && { id: "como", t: zapas ? "¿Cómo son?" : "¿Cómo es?", k: "material tela algodon frisa como estamp bordad cuero goma bolsill cierre capuch describ detalle", r: esc(p.desc) },
      { id: "modelos", t: "¿Qué otros modelos hay?", k: "model otr mas catalog remer short conjunt buzo pantal malla chancl zapat neceser gorra campera",
        r: tiposActivos().map(k => ({ k, n: PRODUCTOS.filter(x => !x.agotado && tipoDe(x) === k).length })).filter(x => x.n)
          .map(x => `<a class="link" href="#cat/${x.k}">${esc(nombreTipo(x.k))} (${x.n})</a>`).join(" · ") }
    ].filter(Boolean);
  }

  // Cosas que la página no contesta: van directo a WhatsApp en vez de mostrar una respuesta que no es
  const SIN_RESPUESTA = /^(cambi|devol|devuel|arrepen|garant|fallad|original|autentic|replic|truch|imitac|copia|mayor|revend|factur|efectiv|horari|abier|abren|cierran)/;
  function buscar(p, texto, base) {
    const pal = sinTildes(texto).split(/[^a-z0-9]+/).filter(Boolean);
    if (pal.some(w => SIN_RESPUESTA.test(w))) return null;
    // "¿Hay M?", "tienen 38": un talle escrito tal cual
    const buscado = p.talles.find(t => t !== "U" && pal.includes(String(t).toLowerCase()));
    let mejor = null, puntos = 0;
    lista(p, base, buscado).forEach(d => {
      const claves = d.k.split(" ");
      const n = pal.filter(w => w.length > 2 && claves.some(k => k.length > 2 ? w.startsWith(k) : w === k)).length + (d.id === "stock" && buscado ? 1.5 : 0)
        + (d.id === "llega" && pal.some(w => /^(tard|demor|cuando)/.test(w)) ? 0.5 : 0);   // "¿cuánto tarda el envío?" pregunta por el plazo
      if (n > puntos) { puntos = n; mejor = d; }
    });
    return mejor;
  }

  const baseDe = p => sel.color ? precioDe(p, sel.color) : (rangoDe(p) || {}).min || 0;
  function enProducto(p) {
    const caja = $("#pDudasLista"), otro = caja.dataset.id !== String(p.id);
    const abiertas = otro ? [] : [...caja.querySelectorAll("details[open]")].map(d => d.dataset.duda);
    if (otro) { $("#pDudaIn").value = ""; $("#pDudaRes").innerHTML = ""; }
    caja.dataset.id = p.id;
    caja.innerHTML = lista(p, baseDe(p)).map(d => `<details data-duda="${d.id}"${abiertas.includes(d.id) ? " open" : ""}><summary>${d.t}</summary><p>${d.r}</p></details>`).join("");
  }

  $("#pDudaForm").addEventListener("submit", e => {
    e.preventDefault();
    const p = producto(sel.id), texto = $("#pDudaIn").value.trim();
    if (!p || !texto) { $("#pDudaIn").focus(); return; }
    const d = buscar(p, texto, baseDe(p));
    $("#pDudaRes").innerHTML = d ? `<b>${d.t}</b><p>${d.r}</p>`
      : `<p>Esa te la contestamos nosotros. ${linkWa("Mandala por WhatsApp", `¡Hola POWER UP! Tengo una duda sobre ${p.nombre}: ${texto}`)} (ya queda escrita).</p>`;
  });
  const bajar = (el, block) => el.scrollIntoView({ block, behavior: SIN_MOVIMIENTO ? "auto" : "smooth" });
  $("#pDudas").addEventListener("click", e => {
    const b = e.target.closest("[data-ir]"); if (!b) return;
    const el = $(b.dataset.ir);
    if (el.tagName === "DETAILS") el.open = true;
    bajar(el, "center");
    if (b.dataset.ir === "#calcForm") $("#calcCP").focus({ preventScroll: true });
  });
  $("#irADudas").addEventListener("click", () => bajar($("#pDudas"), "start"));

  if (sel.id && !$("#vista-producto").hidden) pintarProducto();
  return { enProducto, buscar };
})();
