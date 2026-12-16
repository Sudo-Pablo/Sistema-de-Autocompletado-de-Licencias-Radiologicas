// Cuánto texto cabe en una celda de la licencia impresa (hoja FORMATO).
// La geometría de cada celda la calcula construir.js (mapeo → tipos → celdas_formato): ancho y alto en puntos, fuente.
// En el navegador el ancho del texto se mide con la fuente real (canvas); en Node se estima con un ancho medio por letra.

const ANCHO_MEDIO_EM = 0.66;   // estimación sin navegador: ancho medio de una letra (mayúsculas en negrita) en em
const MARGEN = 0.94;           // Excel deja un pequeño margen a cada lado y la impresión no es exacta: se usa el 94 %

let contexto;
function medidor() {
  if (contexto !== undefined) return contexto;
  contexto = null;
  try {
    const lienzo = typeof OffscreenCanvas !== 'undefined' ? new OffscreenCanvas(1, 1)
      : typeof document !== 'undefined' ? document.createElement('canvas') : null;
    contexto = lienzo?.getContext('2d') || null;
  } catch { contexto = null; }
  return contexto;
}

/** Ancho del texto en puntos con la fuente de la celda. */
function anchoTexto(texto, celda) {
  const ctx = medidor();
  if (ctx) {
    ctx.font = `${celda.negrita ? 'bold ' : ''}${celda.fuente_pt}pt "${celda.nombre_fuente || 'Arial'}", Arial, sans-serif`;
    return ctx.measureText(texto).width * 0.75; // px CSS -> pt
  }
  return texto.length * celda.fuente_pt * ANCHO_MEDIO_EM;
}

/** Líneas que ocupa el texto en la celda (ajuste de texto de Excel: corta entre palabras). */
export function lineasEnCelda(texto, celda) {
  const util = celda.ancho_pt * MARGEN - 3;
  let total = 0;
  for (const parrafo of String(texto ?? '').split('\n')) {
    const palabras = parrafo.split(/\s+/).filter(Boolean);
    if (!palabras.length) { total++; continue; }
    if (!celda.ajustar) { total++; continue; }
    let lineas = 1, actual = 0;
    const espacio = anchoTexto(' ', celda);
    for (const p of palabras) {
      const w = anchoTexto(p, celda);
      if (actual && actual + espacio + w <= util) { actual += espacio + w; continue; }
      if (actual) lineas++;
      if (w > util) { lineas += Math.ceil(w / util) - 1; actual = w % util; } else actual = w;
    }
    total += lineas;
  }
  return total;
}

/** Líneas que caben a lo alto de la celda. */
export function lineasQueCaben(celda) {
  const alto = celda.fuente_pt * 1.25 + 1; // alto de línea de Excel (Arial 8 ≈ 11 pt; Calibri 11 ≈ 15 pt)
  return Math.max(1, Math.floor((celda.alto_pt - 1) / alto));
}

/** {lineas, caben, cabe} del texto en la celda; null si no se conoce la celda. */
export function cabeEnCelda(texto, celda) {
  if (!celda) return null;
  const lineas = lineasEnCelda(texto, celda), caben = lineasQueCaben(celda);
  return { lineas, caben, cabe: lineas <= caben };
}
