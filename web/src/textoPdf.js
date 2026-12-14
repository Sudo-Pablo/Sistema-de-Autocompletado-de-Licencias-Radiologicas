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
