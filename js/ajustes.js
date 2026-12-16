// Aplica al catálogo los cambios hechos desde el editor (admin.html): precios y productos agotados.
// Lo usan la página y el servidor, así los dos ven exactamente lo mismo.
//
// Forma de los ajustes guardados:
// { productos: { "1": { precio: 32000, antes: 40000, agotado: false,     ← antes: precio normal tachado (oferta)
//                       colores: { "negro": { precio: 34000, agotado: false, sinTalle: ["S", "XL"] } } } },
//   pares: { "1|negro|M": 3 } }   ← unidades que hay de cada talle (se descuentan solas con cada venta).
//                                  Un talle sin número no lleva la cuenta; con 0 queda agotado.
// Los talles se manejan siempre como texto ("S", "M", "40"…).
(function (fn) {
  if (typeof module !== "undefined" && module.exports) module.exports = fn;
  else window.aplicarAjustes = fn;
})((function () {
  function aplicarAjustes(productos, ajustes) {
    const aj = (ajustes && ajustes.productos) || {};
    const pares = (ajustes && ajustes.pares) || {};
    // Los productos o colores con oculto:true están desactivados: no se muestran ni se pueden comprar
    return productos.filter(p => !p.oculto).map(original => {
      const a = aj[original.id] || {};
      const p = { ...original, talles: (original.talles || []).map(String), colores: (original.colores || []).filter(c => !c.oculto).map(c => ({ ...c })) };
      if (a.precio > 0) p.precio = a.precio;
      // Oferta cargada desde el editor: "antes" es el precio normal que se muestra tachado (0 = sin oferta)
      if (a.antes != null && a.antes >= 0) { p.antes = a.antes; p.antesEditor = true; }
      p.agotado = Boolean(a.agotado);
      for (const c of p.colores) {
        const ac = (a.colores && a.colores[c.id]) || {};
        if (ac.precio > 0) c.precio = ac.precio;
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
  aplicarAjustes.conPacks = function (lineas, packs) {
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
