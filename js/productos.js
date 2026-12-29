// Catálogo de POWER UP Store.
// Lo usan la página (para mostrar los productos) y el servidor (para cobrar el precio correcto).
// precio: 0 = "Consultar precio" (no se puede pagar online hasta que tenga precio).
// Un color puede tener su propio precio (precio dentro del color); si no, usa el del modelo.
// foto: archivo dentro de la carpeta img/. Cada color tiene su propia foto.
// oculto: true = desactivado (no aparece ni se puede comprar).
(function (catalogo) {
  if (typeof module !== "undefined" && module.exports) module.exports = catalogo;
  else window.CATALOGO = catalogo;
})({
  // WhatsApp: 549 + código de área sin 0 + número sin 15
  whatsapp: "5491138196516",
  instagram: "https://www.instagram.com/powerupstore.ar/",
  metaPixel: "1177442774809587",   // Píxel de Meta "PowerUp Event Data" (portfolio vaperprimes) (opcional; en Vercel META_PIXEL_ID lo reemplaza)

  // Retiro gratis: con dirección aparece la opción en el checkout (nombre = cómo se muestra). Vacío = solo envíos por correo.
  // Es el local de calzados del mismo dueño (pedido del dueño 2026-10-03: mostrar la dirección exacta).
  local: { nombre: "Retiro en nuestra sucursal", direccion: "Av. de Mayo 1614, Ramos Mejía", cp: "1704" },

  // Descuento por monto: cuando los productos suman "desde" o más, se descuenta "porcentaje" a cada producto.
  // (No se aplica al envío.) desde: 0 = sin descuento.
  descuento: { desde: 120000, porcentaje: 10,
    // Promos "llevá N y pagás $X" (los productos con pack: "mallas" entran en esa promo). Se aplica antes que los otros descuentos.
    packs: { mallas: { nombre: "2 mallas", cant: 2, precio: 48500, texto: "(te ahorrás $10.500)" },
      // Combo (2026-12-29, pedido del dueño): un producto de cada parte (pack: "mallas" + pack: "chanclas") por este precio.
      // precio: 0 = combo apagado. Si al cliente le conviene más el 2 x mallas, se aplica lo más barato para él.
      verano: { nombre: "combo de verano", partes: ["mallas", "chanclas"], precio: 45000 } } },   // pedido del dueño 2026-10-31
  // Descuento extra por pagar con transferencia bancaria (sobre los productos, después del de monto). 0 = sin transferencia.
  // Los datos de la cuenta (alias, CBU, titular) se cargan en Vercel: TRANSFERENCIA_ALIAS, TRANSFERENCIA_CBU, TRANSFERENCIA_TITULAR.
  transferencia: { porcentaje: 10 },
  // Cartel de bienvenida: el cliente deja su email y recibe un código único de un solo uso con este descuento
  // (sobre los productos, se suma a los otros). Los emails quedan en el editor → Suscriptores. 0 = sin cartel.
  bienvenida: { porcentaje: 5 },
  // Emails automáticos a los suscriptores del Club (api/_campana.js; Vercel lo corre todos los días a las 12).
  // "dia" = días desde que dejó su email. Entre un email y otro pasan por lo menos "separacion" días.
  // Tipos: recordatorio (le recuerda su código de regalo), vidriera (productos nuevos), codigo (código personal con vencimiento).
  campana: {
    activa: true, separacion: 3, maximoPorDia: 80,
    pasos: [
      { dia: 2, tipo: "recordatorio" },
      { dia: 6, tipo: "vidriera" },
      { dia: 10, tipo: "codigo", porcentaje: 10, horas: 72 },
      { dia: 15, tipo: "vidriera" }
    ],
    // Después, para siempre: uno cada 7 días, alternando productos nuevos y un código chico de 7% por 48 horas
    repetir: { cada: 7, tipos: ["vidriera", "codigo"], porcentaje: 7, horas: 48 }
  },
  // Códigos de descuento para todos (los escribe el cliente al finalizar la compra). Sirven las veces que sea
  // hasta la fecha "hasta" (hora de Argentina); después quedan vencidos solos. Un solo código por compra.
  codigos: {
    POWER15: { porcentaje: 15, hasta: "2026-10-27T17:35:00-03:00" }   // 48 horas desde el 25/10 a las 17:35
  },

  envio: {
    // Envío gratis cuando los productos suman este monto o más. 0 = sin envío gratis.
    gratisDesde: 79999,   // 5 conjuntos (pedido del dueño 2026-10-31)
    // Transportista preferido: si ese correo cotiza, se muestran solo sus opciones. Vacío = todos los activos en Zipnova.
    transportista: "",
    // Paquete de cada producto (peso en gramos, medidas en cm). El correo cobra según peso y tamaño.
    // Un producto puede usar otro paquete con  caja: "nombre".
    cajas: {
      "conjunto": { peso: 500, alto: 8, ancho: 25, largo: 30 },
      "buzo":     { peso: 1100, alto: 12, ancho: 30, largo: 35 },  // buzo + pantalón (a confirmar con el dueño)
      "chanclas": { peso: 800, alto: 13, ancho: 24, largo: 35 },   // caja de calzado, igual que en Nací Reina
      "zapatillas": { peso: 1300, alto: 13, ancho: 22, largo: 33 }   // caja de zapatillas (a confirmar con el dueño)
    },
    // Solo se usa mientras Zipnova no esté configurado: costo fijo por zona.
    zonasDeRespaldo: { "CABA": 5000, "Buenos Aires": 6500, "resto": 9500 },
    // Días hábiles estimados hasta que llega (para "Si comprás hoy, te llega entre el … y el …" en la página
    // de producto). Estimado de Claude (2026-12-09), despacho en sucursal + correo: ajustarlo si tarda otra cosa.
    diasEstimados: { min: 3, max: 7 }
  },

  // Líneas / marcas: el orden de acá es el orden de los filtros y categorías.
  // Solo se muestran las que tienen al menos un producto.
  lineas: {
    powerup: "POWER UP",
    verano: "Verano",
    calvinklein: "Calvin Klein",
    ph: "PH",
    billabong: "Billabong", hurley: "Hurley", quiksilver: "Quiksilver", tavernity: "Tavernity",
    jordan: "Jordan",
    trapstar: "Trapstar",
    sp5der: "Sp5der",
    corteiz: "Corteiz",
    syna: "Syna World",
    bape: "Bape",
    guess: "Guess", nike: "Nike", adidas: "Adidas"
  },

  // Secciones de la tienda por tipo de prenda (el orden de acá es el orden de los filtros).
  // El tipo de cada producto sale de su "detalle": "Remera + short" o "Buzo + pantalón" = conjunto, "Remera" = remera, etc.
  // Un producto puede forzarlo con  tipo: "remeras".
  tipos: {
    mallas: "Mallas",
    chanclas: "Chanclas",
    conjuntos: "Conjuntos",
    remeras: "Remeras",
    shorts: "Shorts",
    buzos: "Buzos",
    pantalones: "Pantalones",
    zapatillas: "Zapatillas",
    accesorios: "Accesorios"
  },

  // Precio tachado ("antes"): SOLO el precio que el producto tuvo de verdad en la web hace poco (lo pide la ley de
  // Lealtad Comercial). Remeras y shorts estaban a $17.000 y los conjuntos a $29.999 hasta el 28-31/10/2026.
  // 2026-11-11 (pedido de Martín): remeras $11.000, shorts $12.000 y conjuntos remera + short $20.000.
  // Después de "ofertaHasta" el tachado deja de mostrarse solo (pasados ~30 días ya no es un precio anterior real).
  ofertaHasta: "2026-11-30",

  // detalle: texto chico debajo del nombre · drop: true = aparece en "El Drop" (los primeros 3) · etiqueta: cartelito sobre la foto
  // antes: precio anterior real que se muestra tachado (ver "ofertaHasta")
  productos: [
    // Neceseres Calvin Klein (2026-12-23, pedido del dueño): $29.500 cada uno, talle único. Ids 100+ para no chocar con lo cargado desde el editor.
    { id: 100, cat: "calvinklein", tipo: "accesorios", nombre: "Neceser Calvin Klein Logo Blanco", detalle: "Neceser",
      desc: "Neceser negro símil cuero con el logo CK bordado en blanco. Cierre principal, bolsillo delantero con cierre y manija lateral. Ideal para viaje o el gym.",
      precio: 29500, talles: ["U"],
      colores: [ { id: "negro", nombre: "Negro (logo blanco)", hex: "#111111", foto: "img/neceser-ck-logo-blanco.jpg", fotos: ["img/neceser-ck-logo-blanco-logo.jpg", "img/neceser-ck-logo-blanco-cierre.jpg"] } ] },
    { id: 101, cat: "calvinklein", tipo: "accesorios", nombre: "Neceser Calvin Klein Logo Negro", detalle: "Neceser",
      desc: "Neceser todo negro símil cuero con el logo CK bordado en negro. Cierre principal, bolsillo delantero con cierre y manija lateral. Ideal para viaje o el gym.",
      precio: 29500, talles: ["U"],
      colores: [ { id: "negro", nombre: "Negro (logo negro)", hex: "#111111", foto: "img/neceser-ck-logo-negro.jpg", fotos: ["img/neceser-ck-logo-negro-logo.jpg", "img/neceser-ck-logo-negro-cierre.jpg"] } ] },
    // Chanclas (2026-12-29, pedido del dueño). Entran en el combo de verano con cualquier malla (descuento.packs.verano).
    { id: 120, cat: "verano", tipo: "chanclas", caja: "chanclas", pack: "chanclas", nombre: "Chanclas Ondas Negras", detalle: "Chanclas", etiqueta: "VERANO",
      desc: "Chanclas negras de goma, livianas, con relieve de ondas en la faja y en la base. Unisex. Para la pileta, la playa o todos los días.",
      precio: 22000, talles: ["35", "36", "37", "38", "39", "40", "41", "42", "43", "44"],
      colores: [{ id: "negro", nombre: "Negro", hex: "#1A1A1A", foto: "img/chanclas-ondas-negras.jpg", fotos: ["img/chanclas-ondas-negras-2.jpg"] }] },
    // Mallas PH (2026-12-29, pedido del dueño). Fotos: sus fotos con las arrugas sacadas con IA (Canva); originales en img/originales/.
    { id: 121, cat: "ph", tipo: "mallas", pack: "mallas", nombre: "Malla PH", detalle: "Malla", etiqueta: "NUEVO",
      desc: "Malla lisa, azul marino o negra, con las letras PH bordadas en blanco. Cintura elastizada con cordón negro y ojalillos de metal. Entra en la promo de 2 mallas y en el combo de verano con chanclas.",
      precio: 29500, talles: ["M", "L", "XL"],
      colores: [
        { id: "azul", nombre: "Azul marino", hex: "#26366B", foto: "img/malla-ph-azul.jpg" },
        { id: "negro", nombre: "Negro", hex: "#151515", foto: "img/malla-ph-negra.jpg" }
      ] },
    // DROP 02 · mallas (2026-12-16, pedido del dueño): $29.500 cada una, 2 por $48.500 (descuento.packs.mallas). Talles M, L y XL, talles grandes old school.
    { id: 50, cat: "tavernity", tipo: "mallas", pack: "mallas", nombre: "Malla Tavernity Gris", detalle: "Malla", etiqueta: "DROP 02",
      desc: "Malla de baño Tavernity Gris, nueva con etiqueta. Talles grandes, corte old school: holgada y larga, calza más grande de lo normal. Llevando 2 mallas te quedan las 2 por $48.500.",
      precio: 29500, talles: ["M", "L", "XL"],
      colores: [
        { id: "gris", nombre: "Gris", hex: "#9A9A9A", foto: "img/malla-tavernity-gris.jpg" }
      ] },
    { id: 51, cat: "billabong", tipo: "mallas", pack: "mallas", nombre: "Malla Billabong Metallica Negra", detalle: "Malla", etiqueta: "DROP 02",
      desc: "Malla de baño Billabong Metallica Negra, nueva con etiqueta. Talles grandes, corte old school: holgada y larga, calza más grande de lo normal. Llevando 2 mallas te quedan las 2 por $48.500.",
      precio: 29500, talles: ["M", "L", "XL"],
      colores: [
        { id: "negro", nombre: "Negro", hex: "#151515", foto: "img/malla-billabong-metallica-negra.jpg", fotos: ["img/malla-billabong-metallica-negra-2.jpg"] }
      ] },
    { id: 52, cat: "billabong", tipo: "mallas", pack: "mallas", nombre: "Malla Billabong Metallica Gris", detalle: "Malla", etiqueta: "DROP 02",
      desc: "Malla de baño Billabong Metallica Gris, nueva con etiqueta. Talles grandes, corte old school: holgada y larga, calza más grande de lo normal. Llevando 2 mallas te quedan las 2 por $48.500.",
      precio: 29500, talles: ["M", "L", "XL"],
      colores: [
        { id: "gris", nombre: "Gris", hex: "#55525A", foto: "img/malla-billabong-metallica-gris.jpg", fotos: ["img/malla-billabong-metallica-gris-2.jpg"] }
      ] },
    { id: 53, cat: "billabong", tipo: "mallas", pack: "mallas", nombre: "Malla Billabong Tiburón", detalle: "Malla", etiqueta: "DROP 02",
      desc: "Malla de baño Billabong Tiburón, nueva con etiqueta. Talles grandes, corte old school: holgada y larga, calza más grande de lo normal. Llevando 2 mallas te quedan las 2 por $48.500.",
      precio: 29500, talles: ["M", "L", "XL"],
      colores: [
        { id: "blanco-negro", nombre: "Blanco y negro", hex: "#F4F4F4", foto: "img/malla-billabong-tiburon.jpg" }
      ] },
    { id: 54, cat: "billabong", tipo: "mallas", pack: "mallas", nombre: "Malla Billabong Rasta", detalle: "Malla", etiqueta: "DROP 02",
      desc: "Malla de baño Billabong Rasta, nueva con etiqueta. Talles grandes, corte old school: holgada y larga, calza más grande de lo normal. Llevando 2 mallas te quedan las 2 por $48.500.",
      precio: 29500, talles: ["M", "L", "XL"],
      colores: [
        { id: "rasta", nombre: "Rasta", hex: "#D93A2B", foto: "img/malla-billabong-rasta.jpg" }
      ] },
    { id: 55, cat: "billabong", tipo: "mallas", pack: "mallas", nombre: "Malla Billabong Naranja", detalle: "Malla", etiqueta: "DROP 02",
      desc: "Malla de baño Billabong Naranja, nueva con etiqueta. Talles grandes, corte old school: holgada y larga, calza más grande de lo normal. Llevando 2 mallas te quedan las 2 por $48.500.",
      precio: 29500, talles: ["M", "L", "XL"],
      colores: [
        { id: "naranja", nombre: "Naranja", hex: "#F07A2A", foto: "img/malla-billabong-naranja.jpg" }
      ] },
    { id: 56, cat: "billabong", tipo: "mallas", pack: "mallas", nombre: "Malla Billabong Franjas Azul", detalle: "Malla", etiqueta: "DROP 02",
      desc: "Malla de baño Billabong Franjas Azul, nueva con etiqueta. Talles grandes, corte old school: holgada y larga, calza más grande de lo normal. Llevando 2 mallas te quedan las 2 por $48.500.",
      precio: 29500, talles: ["M", "L", "XL"],
      colores: [
        { id: "azul", nombre: "Azul", hex: "#2447A8", foto: "img/malla-billabong-azul.jpg" }
      ] },
    { id: 57, cat: "hurley", tipo: "mallas", pack: "mallas", nombre: "Malla Hurley Degradé Rosa", detalle: "Malla", etiqueta: "DROP 02",
      desc: "Malla de baño Hurley Degradé Rosa, nueva con etiqueta. Talles grandes, corte old school: holgada y larga, calza más grande de lo normal. Llevando 2 mallas te quedan las 2 por $48.500.",
      precio: 29500, talles: ["M", "L", "XL"],
      colores: [
        { id: "rosa", nombre: "Rosa", hex: "#F0287A", foto: "img/malla-hurley-rosa.jpg" }
      ] },
    { id: 58, cat: "quiksilver", tipo: "mallas", pack: "mallas", nombre: "Malla Quiksilver Rayada Roja", detalle: "Malla", etiqueta: "DROP 02",
      desc: "Malla de baño Quiksilver Rayada Roja, nueva con etiqueta. Talles grandes, corte old school: holgada y larga, calza más grande de lo normal. Llevando 2 mallas te quedan las 2 por $48.500.",
      precio: 29500, talles: ["M", "L", "XL"],
      colores: [
        { id: "rojo-negro", nombre: "Rojo y negro", hex: "#E8321E", foto: "img/malla-quiksilver-roja.jpg" }
      ] },
    // DROP 01 de POWER UP (2026-11-19, pedido del dueño): diseños propios. Precios (2026-12-11): remera $20.000, short $23.000, conjunto $37.000
    { id: 41, cat: "powerup", caja: "conjunto", nombre: "Conjunto PU Rayos", detalle: "Remera + short", etiqueta: "DROP 01",
      desc: "Conjunto de remera y short, negro o blanco, del DROP 01 de POWER UP. Remera con la \"pu\" de rayos de POWER UP chica en el pecho y grande en toda la espalda; short con la \"pu\" de rayos grande en el costado. Estampa DTF.",
      precio: 37000, talles: ["S", "M", "L", "XL", "XXL"],
      colores: [
        { id: "negro", nombre: "Negro", hex: "#111111", foto: "img/pu-conjunto-rayos-negro-espalda.jpg", fotos: ["img/pu-conjunto-rayos-negro-frente.jpg"] },
        { id: "blanco", nombre: "Blanco", hex: "#F4F4F4", foto: "img/pu-conjunto-rayos-blanco-espalda.jpg", fotos: ["img/pu-conjunto-rayos-blanco-frente.jpg"] }
      ] },
    { id: 42, cat: "powerup", caja: "conjunto", nombre: "Remera PU Rayos", detalle: "Remera", etiqueta: "DROP 01",
      desc: "Remera negra o blanca del DROP 01 de POWER UP, con la \"pu\" de rayos de POWER UP chica en el pecho y grande en toda la espalda. Estampa DTF. También viene en conjunto con el short.",
      precio: 20000, talles: ["S", "M", "L", "XL", "XXL"],
      colores: [
        { id: "negro", nombre: "Negro", hex: "#111111", foto: "img/pu-remera-rayos-negro-espalda.jpg", fotos: ["img/pu-remera-rayos-negro-frente.jpg"] },
        { id: "blanco", nombre: "Blanco", hex: "#F4F4F4", foto: "img/pu-remera-rayos-blanco-espalda.jpg", fotos: ["img/pu-remera-rayos-blanco-frente.jpg"] }
      ] },
    { id: 43, cat: "powerup", caja: "conjunto", nombre: "Short PU Rayos", detalle: "Short", etiqueta: "DROP 01",
      desc: "Short negro o blanco del DROP 01 de POWER UP, con la \"pu\" de rayos grande en el costado. Estampa DTF. También viene en conjunto con la remera.",
      precio: 23000, talles: ["S", "M", "L", "XL", "XXL"],
      colores: [
        { id: "negro", nombre: "Negro", hex: "#111111", foto: "img/pu-short-rayos-negro-frente.jpg", fotos: ["img/pu-short-rayos-negro-espalda.jpg"] },
        { id: "blanco", nombre: "Blanco", hex: "#F4F4F4", foto: "img/pu-short-rayos-blanco-frente.jpg", fotos: ["img/pu-short-rayos-blanco-espalda.jpg"] }
      ] },
    { id: 44, cat: "powerup", caja: "conjunto", nombre: "Conjunto PU Monograma", detalle: "Remera + short", etiqueta: "DROP 01",
      desc: "Conjunto de remera y short, negro o blanco, del DROP 01 de POWER UP. Remera con la \"pu\" de rayos repetida por toda la prenda; short con la \"pu\" de rayos repetida por toda la prenda. Estampa DTF.",
      precio: 37000, talles: ["S", "M", "L", "XL", "XXL"],
      colores: [
        { id: "negro", nombre: "Negro", hex: "#111111", foto: "img/pu-conjunto-monograma-negro-frente.jpg" },
        { id: "blanco", nombre: "Blanco", hex: "#F4F4F4", foto: "img/pu-conjunto-monograma-blanco-frente.jpg" }
      ] },
    { id: 45, cat: "powerup", caja: "conjunto", nombre: "Remera PU Monograma", detalle: "Remera", etiqueta: "DROP 01",
      desc: "Remera negra o blanca del DROP 01 de POWER UP, con la \"pu\" de rayos repetida por toda la prenda. Estampa DTF. También viene en conjunto con el short.",
      precio: 20000, talles: ["S", "M", "L", "XL", "XXL"],
      colores: [
        { id: "negro", nombre: "Negro", hex: "#111111", foto: "img/pu-remera-monograma-negro-frente.jpg" },
        { id: "blanco", nombre: "Blanco", hex: "#F4F4F4", foto: "img/pu-remera-monograma-blanco-frente.jpg" }
      ] },
    { id: 46, cat: "powerup", caja: "conjunto", nombre: "Short PU Monograma", detalle: "Short", etiqueta: "DROP 01",
      desc: "Short negro o blanco del DROP 01 de POWER UP, con la \"pu\" de rayos repetida por toda la prenda. Estampa DTF. También viene en conjunto con la remera.",
      precio: 23000, talles: ["S", "M", "L", "XL", "XXL"],
      colores: [
        { id: "negro", nombre: "Negro", hex: "#111111", foto: "img/pu-short-monograma-negro-frente.jpg" },
        { id: "blanco", nombre: "Blanco", hex: "#F4F4F4", foto: "img/pu-short-monograma-blanco-frente.jpg" }
      ] },
    { id: 47, cat: "powerup", caja: "conjunto", nombre: "Conjunto Clothing Co.", detalle: "Remera + short", etiqueta: "DROP 01",
      desc: "Conjunto de remera y short, negro o blanco, del DROP 01 de POWER UP. Remera con el diseño POWER UP Clothing Co. EST. 2026 en la espalda y el \"PU. STORE\" chiquito en el pecho; short con el \"PU. STORE\" chiquito abajo, al costado. Estampa DTF.",
      precio: 37000, talles: ["S", "M", "L", "XL", "XXL"],
      colores: [
        { id: "negro", nombre: "Negro", hex: "#111111", foto: "img/pu-conjunto-clothing-negro-espalda.jpg", fotos: ["img/pu-conjunto-clothing-negro-frente.jpg"] },
        { id: "blanco", nombre: "Blanco", hex: "#F4F4F4", foto: "img/pu-conjunto-clothing-blanco-espalda.jpg", fotos: ["img/pu-conjunto-clothing-blanco-frente.jpg"] }
      ] },
    { id: 48, cat: "powerup", caja: "conjunto", nombre: "Remera Clothing Co.", detalle: "Remera", etiqueta: "DROP 01",
      desc: "Remera negra o blanca del DROP 01 de POWER UP, con el diseño POWER UP Clothing Co. EST. 2026 en la espalda y el \"PU. STORE\" chiquito en el pecho. Estampa DTF. También viene en conjunto con el short.",
      precio: 20000, talles: ["S", "M", "L", "XL", "XXL"],
      colores: [
        { id: "negro", nombre: "Negro", hex: "#111111", foto: "img/pu-remera-clothing-negro-espalda.jpg", fotos: ["img/pu-remera-clothing-negro-frente.jpg"] },
        { id: "blanco", nombre: "Blanco", hex: "#F4F4F4", foto: "img/pu-remera-clothing-blanco-espalda.jpg", fotos: ["img/pu-remera-clothing-blanco-frente.jpg"] }
      ] },
    { id: 49, cat: "powerup", caja: "conjunto", nombre: "Short Clothing Co.", detalle: "Short", etiqueta: "DROP 01",
      desc: "Short negro o blanco del DROP 01 de POWER UP, con el \"PU. STORE\" chiquito abajo, al costado. Estampa DTF. También viene en conjunto con la remera.",
      precio: 23000, talles: ["S", "M", "L", "XL", "XXL"],
      colores: [
        { id: "negro", nombre: "Negro", hex: "#111111", foto: "img/pu-short-clothing-negro-frente.jpg", fotos: ["img/pu-short-clothing-negro-espalda.jpg"] },
        { id: "blanco", nombre: "Blanco", hex: "#F4F4F4", foto: "img/pu-short-clothing-blanco-frente.jpg", fotos: ["img/pu-short-clothing-blanco-espalda.jpg"] }
      ] },
    { id: 1, cat: "jordan", caja: "conjunto", nombre: "Conjunto Jordan", detalle: "Remera + short", drop: true, etiqueta: "NUEVO",
      desc: "Remera con logo Jumpman estampado y short de básquet negro con paneles laterales blancos.",
      precio: 20000, antes: 29999, talles: ["S", "M", "L", "XL"],
      colores: [
        { id: "negro", nombre: "Negro", hex: "#111111", foto: "img/jordan-negro.jpg" },
        { id: "blanco", nombre: "Blanco", hex: "#F4F4F4", foto: "img/jordan-blanco.jpg" },
        { id: "rojo", nombre: "Rojo", hex: "#C8102E", foto: "img/jordan-rojo.jpg" }
      ] },
    { id: 2, cat: "sp5der", caja: "conjunto", nombre: "Conjunto Sp5der", detalle: "Remera + short", drop: true, etiqueta: "NUEVO",
      desc: "Conjunto negro con estampa de telaraña y logo sp5der en blanco en la remera, y logo sp5der en el short.",
      precio: 20000, antes: 29999, talles: ["S", "M", "L", "XL"],
      colores: [{ id: "negro", nombre: "Negro", hex: "#111111", foto: "img/sp5der-negro.jpg" }] },
    { id: 3, cat: "trapstar", caja: "conjunto", nombre: "Conjunto Trapstar Shooters", detalle: "Remera + short", drop: true, etiqueta: "NUEVO",
      desc: "Conjunto con estampa Trapstar London Shooters en la remera y en el short. En negro o en blanco.",
      precio: 20000, antes: 29999, talles: ["S", "M", "L", "XL"],
      colores: [{ id: "negro", nombre: "Negro", hex: "#111111", foto: "img/trapstar-shooters.jpg" },
                { id: "blanco", nombre: "Blanco", hex: "#F4F4F4", foto: "img/trapstar-shooters-blanco.jpg" }] },
    { id: 4, cat: "trapstar", caja: "conjunto", nombre: "Conjunto Trapstar It's a Secret", detalle: "Remera + short", etiqueta: "NUEVO",
      desc: "Conjunto negro con logo Trapstar \"It's a Secret\" en degradé azul en la remera y en el short.",
      precio: 20000, antes: 29999, talles: ["S", "M", "L", "XL"],
      colores: [{ id: "negro", nombre: "Negro", hex: "#111111", foto: "img/trapstar-its-a-secret.jpg" }] },
    { id: 5, cat: "jordan", caja: "conjunto", nombre: "Conjunto Jordan Jumpman", detalle: "Remera + short", etiqueta: "NUEVO",
      desc: "Conjunto negro con logo Jumpman blanco en la remera y Jumpman grande en el costado del short.",
      precio: 20000, antes: 29999, talles: ["S", "M", "L", "XL"],
      colores: [{ id: "negro", nombre: "Negro", hex: "#111111", foto: "img/jordan-jumpman-negro.jpg" }] },
    { id: 6, cat: "corteiz", caja: "conjunto", nombre: "Conjunto Corteiz Alcatraz", detalle: "Remera + short", etiqueta: "NUEVO",
      desc: "Conjunto negro con el logo Alcatraz de Corteiz en blanco en la remera y en el short.",
      precio: 20000, antes: 29999, talles: ["S", "M", "L", "XL"],
      colores: [{ id: "negro", nombre: "Negro", hex: "#111111", foto: "img/corteiz-alcatraz.jpg" }] },
    { id: 7, cat: "syna", caja: "conjunto", nombre: "Conjunto Syna World", detalle: "Remera + short", etiqueta: "NUEVO",
      desc: "Conjunto negro con el logo Syna estilo graffiti en blanco en la remera y en el short.",
      precio: 20000, antes: 29999, talles: ["S", "M", "L", "XL"],
      colores: [{ id: "negro", nombre: "Negro", hex: "#111111", foto: "img/syna-negro.jpg" }] },
    { id: 8, cat: "bape", caja: "conjunto", nombre: "Conjunto Bape Ape Head", detalle: "Remera + short", etiqueta: "NUEVO",
      desc: "Conjunto negro con la cabeza de mono camuflada en blanco en la remera y en el short.",
      precio: 20000, antes: 29999, talles: ["S", "M", "L", "XL"],
      colores: [{ id: "negro", nombre: "Negro", hex: "#111111", foto: "img/bape-ape-head.jpg" }] },
    { id: 9, cat: "guess", caja: "conjunto", nombre: "Conjunto Guess Los Angeles", detalle: "Remera + short", etiqueta: "NUEVO",
      desc: "Conjunto negro con el triángulo Guess en rojo y blanco en la remera, y estampa Guess Los Angeles al costado del short.",
      precio: 20000, antes: 29999, talles: ["S", "M", "L", "XL"],
      colores: [{ id: "negro", nombre: "Negro", hex: "#111111", foto: "img/guess-negro.jpg" }] },
    { id: 10, cat: "corteiz", caja: "buzo", nombre: "Conjunto Corteiz Alcatraz Buzo", detalle: "Buzo + pantalón", etiqueta: "NUEVO",
      desc: "Buzo con capucha y pantalón de frisa negros, con el logo Alcatraz de Corteiz en blanco en el pecho y en el pantalón.",
      precio: 39999, talles: ["M", "L", "XL"],
      colores: [{ id: "negro", nombre: "Negro", hex: "#111111", foto: "img/corteiz-alcatraz-buzo.jpg" }] },
    { id: 11, cat: "jordan", caja: "buzo", nombre: "Conjunto Jordan Buzo Gris", detalle: "Buzo + pantalón", etiqueta: "NUEVO",
      desc: "Buzo con capucha y pantalón de frisa gris melange, con el logo Jumpman blanco en el pecho y en la pierna.",
      precio: 39999, talles: ["M", "L", "XL"],
      colores: [{ id: "gris", nombre: "Gris", hex: "#C8C8C8", foto: "img/jordan-buzo-gris.jpg" }] },
    { id: 12, cat: "corteiz", caja: "conjunto", nombre: "Pantalón Corteiz Alcatraz", detalle: "Pantalón", etiqueta: "NUEVO",
      desc: "Pantalón de frisa negro con puño elastizado y el logo Alcatraz de Corteiz en blanco en la pierna. Es el pantalón del conjunto Corteiz Alcatraz Buzo, vendido por separado.",
      precio: 22000, talles: ["M", "L", "XL"],
      colores: [{ id: "negro", nombre: "Negro", hex: "#111111", foto: "img/pantalon-corteiz-alcatraz.jpg" }] },
    { id: 13, cat: "jordan", caja: "conjunto", nombre: "Pantalón Jordan Gris", detalle: "Pantalón", etiqueta: "NUEVO",
      desc: "Pantalón de frisa gris melange con el logo Jumpman blanco en la pierna. Es el pantalón del conjunto Jordan Buzo Gris, vendido por separado.",
      precio: 22000, talles: ["M", "L", "XL"],
      colores: [{ id: "gris", nombre: "Gris", hex: "#C8C8C8", foto: "img/pantalon-jordan-gris.jpg" }] },
    { id: 14, cat: "corteiz", caja: "conjunto", nombre: "Buzo Corteiz Alcatraz", detalle: "Buzo", etiqueta: "NUEVO",
      desc: "Buzo con capucha negro, de frisa, con bolsillo canguro y el logo Alcatraz de Corteiz en blanco en el pecho. Es el buzo del conjunto Corteiz Alcatraz Buzo, vendido por separado.",
      precio: 22000, talles: ["M", "L", "XL"],
      colores: [{ id: "negro", nombre: "Negro", hex: "#111111", foto: "img/buzo-corteiz-alcatraz.jpg" }] },
    { id: 15, cat: "jordan", caja: "conjunto", nombre: "Conjunto Jordan Letras", detalle: "Remera + short", etiqueta: "NUEVO",
      desc: "Conjunto negro con la palabra JORDAN en letras grandes gastadas y el logo Jumpman, en la remera y en el short.",
      precio: 20000, antes: 29999, talles: ["S", "M", "L", "XL"],
      colores: [{ id: "negro", nombre: "Negro", hex: "#111111", foto: "img/jordan-arco-negro.jpg" }] },
    { id: 16, cat: "jordan", caja: "conjunto", nombre: "Remera Jordan Letras", detalle: "Remera", etiqueta: "NUEVO",
      desc: "Remera negra con la palabra JORDAN en letras grandes gastadas y el logo Jumpman. Es la remera del Conjunto Jordan Letras, vendida por separado.",
      precio: 11000, antes: 17000, talles: ["S", "M", "L", "XL"],
      colores: [{ id: "negro", nombre: "Negro", hex: "#111111", foto: "img/remera-jordan-letras.jpg" }] },
    { id: 17, cat: "jordan", caja: "conjunto", nombre: "Short Jordan Letras", detalle: "Short", etiqueta: "NUEVO",
      desc: "Short negro con cintura elastizada, bolsillos y la palabra JORDAN en letras grandes gastadas con el logo Jumpman. Es el short del Conjunto Jordan Letras, vendido por separado.",
      precio: 12000, antes: 17000, talles: ["S", "M", "L", "XL"],
      colores: [{ id: "negro", nombre: "Negro", hex: "#111111", foto: "img/short-jordan-letras.jpg" }] },
    { id: 18, cat: "syna", caja: "conjunto", nombre: "Short Syna World", detalle: "Short", etiqueta: "NUEVO",
      desc: "Short negro con cintura elastizada y el logo Syna estilo graffiti en blanco.",
      precio: 12000, antes: 17000, talles: ["S", "M", "L", "XL"],
      colores: [{ id: "negro", nombre: "Negro", hex: "#111111", foto: "img/short-syna.jpg" }] },
    { id: 19, cat: "guess", caja: "conjunto", nombre: "Remera Guess Triángulo", detalle: "Remera", etiqueta: "NUEVO",
      desc: "Remera negra con el clásico triángulo de Guess al frente: letras y signo de pregunta en rojo con borde blanco.",
      precio: 11000, antes: 17000, talles: ["S", "M", "L", "XL"],
      colores: [{ id: "negro", nombre: "Negro", hex: "#111111", foto: "img/remera-guess-triangulo.jpg" }] },
    { id: 20, cat: "trapstar", caja: "conjunto", nombre: "Remera Trapstar Shooters", detalle: "Remera", etiqueta: "NUEVO",
      desc: "Remera negra o blanca con el logo Trapstar London Shooters y la pantera al frente, en gris con detalles rojos.",
      precio: 11000, antes: 17000, talles: ["S", "M", "L", "XL"],
      colores: [{ id: "negro", nombre: "Negro", hex: "#111111", foto: "img/remera-trapstar-shooters.jpg" },
                { id: "blanco", nombre: "Blanco", hex: "#F4F4F4", foto: "img/remera-trapstar-shooters-blanco.jpg" }] },
    { id: 21, cat: "jordan", caja: "conjunto", nombre: "Short Jordan Diamond", detalle: "Short", etiqueta: "NUEVO",
      desc: "Short de básquet con paneles laterales en diamante y el logo Jumpman. En negro y blanco o en rojo y negro.",
      precio: 12000, antes: 17000, talles: ["S", "M", "L", "XL"],
      colores: [{ id: "negro", nombre: "Negro y blanco", hex: "#111111", foto: "img/short-jordan-diamond.jpg" },
                { id: "rojo", nombre: "Rojo y negro", hex: "#d4202c", foto: "img/short-jordan-diamond-rojo.jpg" }] },
    { id: 22, cat: "corteiz", caja: "conjunto", nombre: "Remera Corteiz 4 Estrellas", detalle: "Remera", etiqueta: "NUEVO",
      desc: "Remera negra con el logo Alcatraz de Corteiz y cuatro estrellas al frente, en blanco.",
      precio: 11000, antes: 17000, talles: ["S", "M", "L", "XL"],
      colores: [{ id: "negro", nombre: "Negro", hex: "#111111", foto: "img/remera-corteiz-estrellas.jpg" }] },
    { id: 23, cat: "jordan", caja: "conjunto", nombre: "Short Jordan Jumpman", detalle: "Short", etiqueta: "NUEVO",
      desc: "Short negro de algodón con cintura elastizada, bolsillos y el logo Jumpman bordado en blanco.",
      precio: 12000, antes: 17000, talles: ["S", "M", "L", "XL"],
      colores: [{ id: "negro", nombre: "Negro", hex: "#111111", foto: "img/short-jordan-negro.jpg" }] },
    { id: 25, cat: "jordan", caja: "conjunto", nombre: "Remera Jordan Jumpman", detalle: "Remera", etiqueta: "NUEVO",
      desc: "Remera con el logo Jumpman grande al frente: negra o roja con Jumpman blanco, o blanca con Jumpman negro.",
      precio: 11000, talles: ["S", "M", "L", "XL"],
      colores: [
        { id: "negro", nombre: "Negro", hex: "#111111", foto: "img/remera-jordan-jumpman-negro.jpg" },
        { id: "blanco", nombre: "Blanco", hex: "#F4F4F4", foto: "img/remera-jordan-jumpman-blanco.jpg" },
        { id: "rojo", nombre: "Rojo", hex: "#C8102E", foto: "img/remera-jordan-jumpman-rojo.jpg" }
      ] },
    // Prendas de los conjuntos vendidas por separado (2026-10-29, pedido del dueño)
    { id: 26, cat: "sp5der", caja: "conjunto", nombre: "Remera Sp5der", detalle: "Remera", etiqueta: "NUEVO",
      desc: "Remera negra con estampa de telaraña y logo sp5der en blanco. Es la remera del Conjunto Sp5der, vendida por separado.",
      precio: 11000, talles: ["S", "M", "L", "XL"],
      colores: [{ id: "negro", nombre: "Negro", hex: "#111111", foto: "img/remera-sp5der.jpg" }] },
    { id: 27, cat: "sp5der", caja: "conjunto", nombre: "Short Sp5der", detalle: "Short", etiqueta: "NUEVO",
      desc: "Short negro con el logo sp5der en blanco. Es el short del Conjunto Sp5der, vendido por separado.",
      precio: 12000, antes: 17000, talles: ["S", "M", "L", "XL"],
      colores: [{ id: "negro", nombre: "Negro", hex: "#111111", foto: "img/short-sp5der.jpg" }] },
    { id: 28, cat: "trapstar", caja: "conjunto", nombre: "Short Trapstar Shooters", detalle: "Short", etiqueta: "NUEVO",
      desc: "Short negro o blanco con la estampa Trapstar London Shooters. Es el short del Conjunto Trapstar Shooters, vendido por separado.",
      precio: 12000, antes: 17000, talles: ["S", "M", "L", "XL"],
      colores: [{ id: "negro", nombre: "Negro", hex: "#111111", foto: "img/short-trapstar-shooters.jpg" },
                { id: "blanco", nombre: "Blanco", hex: "#F4F4F4", foto: "img/short-trapstar-shooters-blanco.jpg" }] },
    { id: 29, cat: "trapstar", caja: "conjunto", nombre: "Remera Trapstar It's a Secret", detalle: "Remera", etiqueta: "NUEVO",
      desc: "Remera negra con el logo Trapstar \"It's a Secret\" en degradé azul. Es la remera del conjunto, vendida por separado.",
      precio: 11000, talles: ["S", "M", "L", "XL"],
      colores: [{ id: "negro", nombre: "Negro", hex: "#111111", foto: "img/remera-trapstar-secret.jpg" }] },
    { id: 30, cat: "trapstar", caja: "conjunto", nombre: "Short Trapstar It's a Secret", detalle: "Short", etiqueta: "NUEVO",
      desc: "Short negro con el logo Trapstar en degradé azul. Es el short del conjunto, vendido por separado.",
      precio: 12000, antes: 17000, talles: ["S", "M", "L", "XL"],
      colores: [{ id: "negro", nombre: "Negro", hex: "#111111", foto: "img/short-trapstar-secret.jpg" }] },
    { id: 31, cat: "jordan", caja: "conjunto", nombre: "Short Jordan Logo Grande", detalle: "Short", etiqueta: "NUEVO",
      desc: "Short negro con el Jumpman grande en blanco al costado. Es el short del Conjunto Jordan Jumpman, vendido por separado.",
      precio: 12000, antes: 17000, talles: ["S", "M", "L", "XL"],
      colores: [{ id: "negro", nombre: "Negro", hex: "#111111", foto: "img/short-jordan-jumpman-grande.jpg" }] },
    { id: 32, cat: "corteiz", caja: "conjunto", nombre: "Remera Corteiz Alcatraz", detalle: "Remera", etiqueta: "NUEVO",
      desc: "Remera negra con el logo Alcatraz de Corteiz en blanco. Es la remera del Conjunto Corteiz Alcatraz, vendida por separado.",
      precio: 11000, talles: ["S", "M", "L", "XL"],
      colores: [{ id: "negro", nombre: "Negro", hex: "#111111", foto: "img/remera-corteiz-alcatraz.jpg" }] },
    { id: 33, cat: "corteiz", caja: "conjunto", nombre: "Short Corteiz Alcatraz", detalle: "Short", etiqueta: "NUEVO",
      desc: "Short negro con el logo Alcatraz de Corteiz en blanco. Es el short del Conjunto Corteiz Alcatraz, vendido por separado.",
      precio: 12000, antes: 17000, talles: ["S", "M", "L", "XL"],
      colores: [{ id: "negro", nombre: "Negro", hex: "#111111", foto: "img/short-corteiz-alcatraz.jpg" }] },
    { id: 34, cat: "syna", caja: "conjunto", nombre: "Remera Syna World", detalle: "Remera", etiqueta: "NUEVO",
      desc: "Remera negra con el logo Syna estilo graffiti en blanco. Es la remera del Conjunto Syna World, vendida por separado.",
      precio: 11000, talles: ["S", "M", "L", "XL"],
      colores: [{ id: "negro", nombre: "Negro", hex: "#111111", foto: "img/remera-syna.jpg" }] },
    { id: 35, cat: "bape", caja: "conjunto", nombre: "Remera Bape Ape Head", detalle: "Remera", etiqueta: "NUEVO",
      desc: "Remera negra con la cabeza de mono camuflada en blanco. Es la remera del Conjunto Bape Ape Head, vendida por separado.",
      precio: 11000, talles: ["S", "M", "L", "XL"],
      colores: [{ id: "negro", nombre: "Negro", hex: "#111111", foto: "img/remera-bape.jpg" }] },
    { id: 36, cat: "bape", caja: "conjunto", nombre: "Short Bape Ape Head", detalle: "Short", etiqueta: "NUEVO",
      desc: "Short negro con la cabeza de mono en blanco. Es el short del Conjunto Bape Ape Head, vendido por separado.",
      precio: 12000, antes: 17000, talles: ["S", "M", "L", "XL"],
      colores: [{ id: "negro", nombre: "Negro", hex: "#111111", foto: "img/short-bape.jpg" }] },
    { id: 37, cat: "guess", caja: "conjunto", nombre: "Short Guess Los Angeles", detalle: "Short", etiqueta: "NUEVO",
      desc: "Short negro con la estampa Guess Los Angeles al costado. Es el short del Conjunto Guess Los Angeles, vendido por separado.",
      precio: 12000, antes: 17000, talles: ["S", "M", "L", "XL"],
      colores: [{ id: "negro", nombre: "Negro", hex: "#111111", foto: "img/short-guess-la.jpg" }] },
    { id: 38, cat: "jordan", caja: "conjunto", nombre: "Buzo Jordan Gris", detalle: "Buzo", etiqueta: "NUEVO",
      desc: "Buzo gris melange con capucha y el Jumpman grande en blanco al frente. Es el buzo del Conjunto Jordan Buzo Gris, vendido por separado.",
      precio: 22000, talles: ["M", "L", "XL"],
      colores: [{ id: "gris", nombre: "Gris", hex: "#C8C8C8", foto: "img/buzo-jordan-gris.jpg" }] },
    { id: 39, cat: "nike", tipo: "zapatillas", caja: "zapatillas", nombre: "Zapatillas Air Force 1", detalle: "Zapatillas", etiqueta: "NUEVO",
      desc: "Zapatillas blancas de cuero sintético, con swoosh y detalles en el mismo tono. Total white, combinan con todo.",
      precio: 30000, talles: ["35", "36", "37", "38", "39", "40"],
      colores: [{ id: "blanco", nombre: "Blanco", hex: "#F4F4F4", foto: "img/zapatillas-air-force-plataforma.jpg" }] },
    { id: 40, cat: "adidas", tipo: "zapatillas", caja: "zapatillas", nombre: "Zapatillas Campus", detalle: "Zapatillas", etiqueta: "NUEVO",
      desc: "Zapatillas de gamuza con las tres tiras al costado, cordones anchos blancos y suela blanca con borde caramelo. En negro o gris.",
      precio: 38500, talles: ["35", "36", "37", "38", "39", "40", "41", "42", "43", "44", "45"],
      colores: [
        { id: "negro", nombre: "Negro", hex: "#111111", foto: "img/zapatillas-campus-negro-piernas.jpg" },
        { id: "gris", nombre: "Gris", hex: "#8E8E8E", foto: "img/zapatillas-campus-gris-piernas.jpg" }
      ] }
  ]
});
