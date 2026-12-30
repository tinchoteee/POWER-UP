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
  // Promos y combos (cfg.packs): juntando un producto de cada "parte" se descuenta "ahorro". Cada línea trae pack = qué parte es.
  // Se prueban todas las combinaciones posibles y se aplica la que más le ahorra al cliente (un producto nunca cuenta dos veces).
  // Se aplica primero, antes que todo.
  aplicarAjustes.conPacks = function (lineas, packs) {
    const promos = Object.values(packs || {}).filter(p => Array.isArray(p.partes) && p.partes.length && Number(p.ahorro) > 0);
    const hay = {};
    for (const l of lineas) if (l.pack && l.precio > 0) hay[l.pack] = (hay[l.pack] || 0) + Math.max(0, l.cant | 0);
    let mejor = { total: 0, veces: [] };
    (function probar(n, queda, total, veces) {
      if (n === promos.length) { if (total > mejor.total) mejor = { total, veces }; return; }
      const resto = { ...queda };
      for (let v = 0; ; v++) {
        probar(n + 1, resto, total + v * promos[n].ahorro, [...veces, v]);
        for (const k of promos[n].partes) resto[k] = (resto[k] || 0) - 1;
        if (promos[n].partes.some(k => resto[k] < 0)) return;
      }
    })(0, hay, 0, []);
    const base = lineas.map(l => l.precio), usados = [], claves = new Set();
    promos.forEach((p, n) => {
      const grupos = mejor.veces[n] || 0;
      if (!grupos) return;
      usados.push({ nombre: p.nombre, grupos, descuento: grupos * p.ahorro });
      p.partes.forEach(k => claves.add(k));
    });
    // El ahorro se reparte en proporción entre los productos de esas promos (Mercado Pago cobra por unidad)
    const idx = lineas.map((l, i) => i).filter(i => claves.has(lineas[i].pack) && lineas[i].precio > 0);
    const antes = idx.reduce((a, i) => a + lineas[i].precio * lineas[i].cant, 0);
    if (!usados.length || mejor.total >= antes) return { base, descuento: 0, usados: [] };
    for (const i of idx) base[i] = Math.round(lineas[i].precio * (1 - mejor.total / antes) * 100) / 100;
    const hecho = () => Math.round(idx.reduce((a, i) => a + (lineas[i].precio - base[i]) * lineas[i].cant, 0) * 100) / 100;
    // Los centavos que sobran del redondeo van a una línea de 1 unidad, así el total da justo
    const una = idx.find(i => lineas[i].cant === 1);
    if (una != null) base[una] = Math.round((base[una] + hecho() - mejor.total) * 100) / 100;
    return { base, descuento: hecho(), usados };
  };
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
