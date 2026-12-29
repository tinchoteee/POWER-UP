// Aplica al catálogo los cambios hechos desde el editor (admin.html): precios y productos agotados.
// Lo usan la página y el servidor, así los dos ven exactamente lo mismo.
//
// Forma de los ajustes guardados:
// { productos: { "1": { precio: 32000, antes: 40000, agotado: false,     ← antes: precio normal tachado (oferta)
//                       colores: { "negro": { precio: 34000, agotado: false, sinTalle: ["S", "XL"] } } } },
//   pares: { "1|negro|M": 3 },     ← unidades que hay de cada talle (se descuentan solas con cada venta).
//                                  Un talle sin número no lleva la cuenta; con 0 queda agotado.
//   extra: { productos: [ ...productos nuevos cargados desde el editor, con la misma forma que productos.js ],
//            colores: { "41": [ ...colores nuevos cargados desde el editor para un producto que ya estaba ] } } }
// Desde el editor también se puede cambiar: nombre, desc, etiqueta, talles (lista nueva), eliminado (sacado de la tienda),
// y en cada color: eliminado, foto y fotos (foto principal y las demás; "f/<código>.jpg" = foto subida desde el editor).
// Los talles se manejan siempre como texto ("S", "M", "40"…).
(function (fn) {
  if (typeof module !== "undefined" && module.exports) module.exports = fn;
  else window.aplicarAjustes = fn;
})((function () {
  function aplicarAjustes(productos, ajustes) {
    productos = aplicarAjustes.unir(productos, ajustes && ajustes.extra);
    const aj = (ajustes && ajustes.productos) || {};
    const pares = (ajustes && ajustes.pares) || {};
    // Los productos o colores con oculto:true están desactivados: no se muestran ni se pueden comprar.
    // Los que el dueño sacó desde el editor ("Sacar de la tienda") tienen eliminado:true en los ajustes (producto o color).
    const colorFuera = (a, c) => Boolean(a && a.colores && a.colores[c.id] && a.colores[c.id].eliminado);
    return productos.filter(p => !p.oculto && !(aj[p.id] && aj[p.id].eliminado)
      // si se sacaron todos sus colores, el modelo tampoco se muestra
      && !((p.colores || []).length && (p.colores || []).every(c => c.oculto || colorFuera(aj[p.id], c)))).map(original => {
      const a = aj[original.id] || {};
      const p = { ...original, talles: (original.talles || []).map(String), colores: (original.colores || []).filter(c => !c.oculto && !colorFuera(a, c)).map(c => ({ ...c })) };
      // Cambios de textos y talles hechos desde el editor (pisan a productos.js)
      if (typeof a.nombre === "string" && a.nombre.trim()) p.nombre = a.nombre.trim();
      if (typeof a.desc === "string" && a.desc.trim()) p.desc = a.desc.trim();
      if (typeof a.etiqueta === "string") p.etiqueta = a.etiqueta.trim();   // "" = sin etiqueta
      if (Array.isArray(a.talles) && a.talles.length) p.talles = a.talles.map(String);
      if (a.precio > 0) p.precio = a.precio;
      // Oferta cargada desde el editor: "antes" es el precio normal que se muestra tachado (0 = sin oferta)
      if (a.antes != null && a.antes >= 0) { p.antes = a.antes; p.antesEditor = true; }
      p.agotado = Boolean(a.agotado);
      for (const c of p.colores) {
        const ac = (a.colores && a.colores[c.id]) || {};
        if (ac.precio > 0) c.precio = ac.precio;
        if (aplicarAjustes.fotoOk(ac.foto)) { c.foto = ac.foto; if (!Array.isArray(ac.fotos)) c.fotos = []; }   // foto cambiada desde el editor
        if (Array.isArray(ac.fotos)) c.fotos = ac.fotos.filter(aplicarAjustes.fotoOk);
        c.agotado = Boolean(ac.agotado);
        c.sinTalle = Array.isArray(ac.sinTalle) ? ac.sinTalle.map(String) : [];
        c.pares = {};
        for (const t of p.talles) {
          const n = pares[`${p.id}|${c.id}|${t}`];
          if (n == null || n === "") continue;
          c.pares[t] = Math.max(0, parseInt(n, 10) || 0);
          if (c.pares[t] === 0 && !c.sinTalle.includes(t)) c.sinTalle.push(t);
        }
      }
      // Si todos los colores están agotados, o todos sus talles, el modelo queda agotado
      if (p.colores.length && p.colores.every(c => c.agotado || p.talles.every(t => c.sinTalle.includes(t)))) p.agotado = true;
      return p;
    });
  }
  // Foto subida desde el editor (se sirve desde la base de datos en /f/<código>.jpg) o una de img/
  aplicarAjustes.fotoSubida = f => typeof f === "string" && /^f\/[a-f0-9]{16,64}\.jpg$/.test(f);
  aplicarAjustes.fotoOk = f => aplicarAjustes.fotoSubida(f) || (typeof f === "string" && /^img\/[\w.\-\/]+\.(jpe?g|png|webp)$/i.test(f));
  // Suma al catálogo lo cargado desde el editor: productos nuevos y colores nuevos de productos que ya estaban.
  // No repite: si un producto o color ya está (mismo id), queda el que estaba. Devuelve una lista nueva.
  aplicarAjustes.unir = function (productos, extra) {
    if (!extra || (!(extra.productos || []).length && !Object.keys(extra.colores || {}).length)) return productos;
    const cols = extra.colores || {};
    const lista = productos.map(p => {
      const mas = (cols[p.id] || []).filter(c => c && c.id && !(p.colores || []).some(x => x.id === c.id));
      return mas.length ? { ...p, colores: [...(p.colores || []), ...mas] } : p;
    });
    const ids = new Set(lista.map(p => p.id));
    for (const p of extra.productos || []) if (p && p.id && !ids.has(p.id)) { lista.push(p); ids.add(p.id); }
    return lista;
  };
  // Precio de un producto en un color (el del color si tiene uno propio; si no, el del modelo). 0 = a consultar.
  aplicarAjustes.precioDe = function (p, colorId) {
    const c = (p.colores || []).find(x => x.id === colorId);
    return (c && c.precio > 0 ? c.precio : p.precio) || 0;
  };
  // Unidades que quedan de un talle en un color (null = no se lleva la cuenta)
  aplicarAjustes.paresDe = function (p, colorId, talle) {
    const c = (p.colores || []).find(x => x.id === colorId);
    return c && c.pares && c.pares[talle] != null ? c.pares[talle] : null;
  };
  // Rango de precios del modelo (para mostrar "Desde $X" cuando los colores tienen precios distintos)
  aplicarAjustes.rangoDe = function (p) {
    const lista = (p.colores && p.colores.length ? p.colores.map(c => aplicarAjustes.precioDe(p, c.id)) : [p.precio || 0]).filter(n => n > 0);
    return lista.length ? { min: Math.min(...lista), max: Math.max(...lista) } : null;
  };
  // Descuento por monto de compra (ver "descuento" en productos.js). Recibe [{ precio, cant }] y devuelve
  // el precio con descuento de cada línea (redondeado a centavos) y los totales. Página y servidor usan esta misma cuenta.
  // extra: porcentaje de descuento por pagar con transferencia (se aplica después del de monto, solo a los productos).
  // cupon: porcentaje del código de bienvenida (se aplica al final, también solo a los productos).
  // Promos de "llevá N y pagás $X" (cfg.packs, ej. 2 mallas por $48.500): cada línea trae pack = nombre de la promo.
  // Se arman grupos de N unidades con las más caras; lo que sobra va a su precio. Se aplica primero, antes que todo.
  // Combos (pk.partes, ej. una malla + unas chanclas por $45.000): un producto de cada parte. Una misma malla no cuenta dos veces:
  // se prueba cuántos combos armar y cuántos grupos de N con lo que queda, y se aplica lo que más le ahorra al cliente.
  aplicarAjustes.conPacks = function (lineas, packs) {
    for (const [k, pk] of Object.entries(packs || {})) {
      if (!Array.isArray(pk.partes)) continue;
      const { [k]: _, ...otros } = packs;
      const simple = aplicarAjustes.conPacks(lineas, otros), mejor = mejorCombo(lineas, pk, otros);
      return mejor && mejor.descuento > simple.descuento ? mejor : simple;
    }
    const base = lineas.map(l => l.precio), usados = [];
    let descuento = 0;
    for (const [k, pk] of Object.entries(packs || {})) {
      const n = Number(pk.cant) || 0, precioPack = Number(pk.precio) || 0;
      const idx = lineas.map((l, i) => i).filter(i => lineas[i].pack === k && lineas[i].precio > 0);
      const unidades = idx.flatMap(i => Array(Math.max(0, lineas[i].cant | 0)).fill(lineas[i].precio)).sort((a, b) => b - a);
      const grupos = n > 1 ? Math.floor(unidades.length / n) : 0;
      if (!grupos || !(precioPack > 0)) continue;
      const antes = unidades.reduce((a, x) => a + x, 0);
      const despues = grupos * precioPack + unidades.slice(grupos * n).reduce((a, x) => a + x, 0);
      if (despues >= antes) continue;
      const f = despues / antes;
      for (const i of idx) base[i] = Math.round(lineas[i].precio * f * 100) / 100;
      const real = Math.round(idx.reduce((a, i) => a + (lineas[i].precio - base[i]) * lineas[i].cant, 0) * 100) / 100;
      descuento += real;
      usados.push({ nombre: pk.nombre || k, grupos, descuento: real });
    }
    return { base, descuento: Math.round(descuento * 100) / 100, usados };
  };
  function mejorCombo(lineas, pk, otros) {
    const suma = l => l.reduce((a, x) => a + x, 0);
    const partes = pk.partes.map(k => ({ k, idx: lineas.map((l, i) => i).filter(i => lineas[i].pack === k && lineas[i].precio > 0) }));
    for (const p of partes) p.unidades = p.idx.flatMap(i => Array(Math.max(0, lineas[i].cant | 0)).fill(lineas[i].precio)).sort((a, b) => b - a);
    const tope = Math.min(...partes.map(p => p.unidades.length));
    let mejor = null;
    if (!(Number(pk.precio) > 0)) return null;
    for (let g = 1; g <= tope; g++) {
      const ahorroCombo = suma(partes.map(p => suma(p.unidades.slice(0, g)))) - g * pk.precio;
      if (ahorroCombo <= 0) continue;
      const usados = [{ nombre: pk.nombre, grupos: g, descuento: ahorroCombo }];
      for (const p of partes) {
        const o = otros[p.k], resto = p.unidades.slice(g), n = o ? Number(o.cant) || 0 : 0;
        const grupos = n > 1 ? Math.floor(resto.length / n) : 0;
        const ahorro = grupos && o.precio > 0 ? suma(resto.slice(0, grupos * n)) - grupos * o.precio : 0;
        if (ahorro > 0) usados.push({ nombre: o.nombre || p.k, grupos, descuento: ahorro });
      }
      const total = suma(usados.map(u => u.descuento));
      if (!mejor || total > mejor.total) mejor = { total, usados };
    }
    if (!mejor) return null;
    // El ahorro se reparte en proporción entre todas las líneas del combo (Mercado Pago cobra por unidad)
    const base = lineas.map(l => l.precio), idx = partes.flatMap(p => p.idx);
    const antes = suma(partes.map(p => suma(p.unidades))), f = (antes - mejor.total) / antes;
    for (const i of idx) base[i] = Math.round(lineas[i].precio * f * 100) / 100;
    const descuento = Math.round(suma(idx.map(i => (lineas[i].precio - base[i]) * lineas[i].cant)) * 100) / 100;
    return { base, descuento, usados: mejor.usados };
  }
  aplicarAjustes.conDescuento = function (lineas, cfg, extra, cupon) {
    const subtotal = lineas.reduce((a, l) => a + l.precio * l.cant, 0);
    const pk = aplicarAjustes.conPacks(lineas, cfg && cfg.packs);
    const subPack = Math.round((subtotal - pk.descuento) * 100) / 100;
    const pct = cfg && cfg.desde > 0 && subPack >= cfg.desde ? Number(cfg.porcentaje) || 0 : 0;
    const suma = ps => Math.round(ps.reduce((a, p, i) => a + p * lineas[i].cant, 0) * 100) / 100;
    const conMonto = pk.base.map(p => Math.round(p * (100 - pct)) / 100);
    const totalMonto = suma(conMonto);
    const pctT = Number(extra) > 0 ? Number(extra) : 0;
    const conTransf = pctT ? conMonto.map(p => Math.round(p * (100 - pctT)) / 100) : conMonto;
    const totalTransf = suma(conTransf);
    const pctC = Number(cupon) > 0 ? Number(cupon) : 0;
    const precios = pctC ? conTransf.map(p => Math.round(p * (100 - pctC)) / 100) : conTransf;
    const total = suma(precios);
    return { subtotal, descuentoPack: pk.descuento, packs: pk.usados, porcentaje: pct, descuento: Math.round((subPack - totalMonto) * 100) / 100,
      porcentajeTransferencia: pctT, descuentoTransferencia: Math.round((totalMonto - totalTransf) * 100) / 100,
      porcentajeCupon: pctC, descuentoCupon: Math.round((totalTransf - total) * 100) / 100, total, precios };
  };
  return aplicarAjustes;
})());
