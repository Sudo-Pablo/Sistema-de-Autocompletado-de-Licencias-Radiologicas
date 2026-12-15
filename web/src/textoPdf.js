// Texto de un PDF en orden de lectura: los trozos se agrupan por renglón (misma altura) y se ordenan de izquierda a derecha.
// Así los formularios con casillas (p. ej. "FECHA DE EMISIÓN: 2026 | 0 8 | 0 5") quedan en una sola línea.
// Funciona igual en el navegador y en Node (pdf.js).

/** Texto de una página (objeto de pdf.js). */
export async function textoDePagina(pagina) {
  const { items } = await pagina.getTextContent();
  const trozos = items.filter(i => i.str && i.str.trim()).map(i => ({ x: i.transform[4], y: i.transform[5], alto: Math.abs(i.transform[3]) || 8, s: i.str }));
  trozos.sort((a, b) => b.y - a.y || a.x - b.x);
  const renglones = [];
  for (const t of trozos) {
    const r = renglones.find(r => Math.abs(r.y - t.y) <= Math.max(2, Math.min(r.alto, t.alto) * 0.45));
    if (r) r.trozos.push(t); else renglones.push({ y: t.y, alto: t.alto, trozos: [t] });
  }
  renglones.sort((a, b) => b.y - a.y);
  return renglones.map(r => r.trozos.sort((a, b) => a.x - b.x).map(t => t.s.trim()).join(' ')).join('\n');
}

/** Caracteres "útiles" de un texto: sin espacios ni la marca de agua de TCPDF, que no dice nada del documento. */
export const caracteresUtiles = texto => String(texto || '').replace(/Powered by TCPDF \(www\.tcpdf\.org\)/gi, '').replace(/\s/g, '').length;

/**
 * Títulos de la tabla de la SENESCYT dentro del «Dato Seguro» (página con «Títulos de Tercer Nivel»).
 * La tabla sale mezclada al leerla como texto (el nombre de la universidad se cruza con el título), así que se usa
 * la posición: la columna «Título» está entre las columnas «IES» y «Num. de Registro».
 * Devuelve {tercer: [títulos], cuarto: [títulos]}.
 */
export async function titulosDeTabla(pagina) {
  const { items } = await pagina.getTextContent();
  const it = items.filter(i => i.str && i.str.trim()).map(i => ({ x: i.transform[4], y: i.transform[5], w: i.width || 0, s: i.str.trim() }));
  const res = { tercer: [], cuarto: [] };
  const secciones = it.filter(i => /^T[ií]tulos (de )?(Tercer|Cuarto) Nivel/i.test(i.s)).sort((a, b) => b.y - a.y);
  for (const [k, sec] of secciones.entries()) {
    const fin = secciones[k + 1]?.y ?? -Infinity;
    const enSec = it.filter(i => i.y < sec.y && i.y > fin);
    const enc = n => enSec.filter(i => n.test(i.s)).sort((a, b) => b.y - a.y)[0];
    const ies = enc(/^IES$/), tit = enc(/^T[ií]tulo$/), num = enc(/^Num\.? de/);
    if (!ies || !tit || !num) continue;
    const centro = i => i.x + i.w / 2;
    const desde = (centro(ies) + centro(tit)) / 2, hasta = (centro(tit) + centro(num)) / 2;
    // celdas debajo del encabezado y antes del pie de la sección («* La información…», «Exportar»)
    const pie = enSec.filter(i => /^\*|^Exportar$|^Servicio de Rentas|^Campo$|^Registro (Civil|de la Propiedad|Mercantil)/.test(i.s) && i.y < tit.y - 4)
      .sort((a, b) => b.y - a.y)[0]?.y ?? -Infinity;
    const celdas = enSec.filter(i => i.y < tit.y - 4 && i.y > pie && i.x >= desde && i.x < hasta).sort((a, b) => b.y - a.y);
    // un título por fila: las filas empiezan con la fecha de grado, a la izquierda
    const fechas = enSec.filter(i => /^\d{2}\/\d{2}\/\d{4}$/.test(i.s) && i.x < ies.x && i.y < tit.y).map(i => i.y).sort((a, b) => b - a);
    const grupos = [];
    for (const c of celdas) {
      // las celdas de una fila están centradas en su altura: va con la fecha más cercana
      let fila = 0;
      fechas.forEach((y, k) => { if (Math.abs(y - c.y) < Math.abs(fechas[fila] - c.y)) fila = k; });
      (grupos[fila] = grupos[fila] || []).push(c.s);
    }
    const lista = grupos.filter(Boolean)
      .map(g => g.join(' ').replace(/\s+/g, ' ').replace(/\s+\d{5,}.*$/, '').replace(/\/\s+/g, '/').trim())
      .filter(t => /[A-ZÁÉÍÓÚÑ]{3}/.test(t));
    res[/tercer/i.test(sec.s) ? 'tercer' : 'cuarto'].push(...lista);
  }
  return res;
}
