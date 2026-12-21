// Vista previa de la licencia imprimible (hoja FORMATO), dibujada en HTML: solo para mirar, no se puede editar.
// Se arma con la plantilla (anchos, altos, celdas combinadas, colores, bordes, logos del encabezado/pie) y los datos
// que se van a escribir (las mismas «escrituras» que usa el llenado), sin generar el Excel.
import { norm, sinTildes } from './extractor.js';

const PT_POR_PX = 0.75;
const PAPEL = { 9: [595.3, 841.9], 1: [612, 792], 5: [612, 1008] }; // A4, carta, oficio (pt)
const letraANum = l => [...l].reduce((n, ch) => n * 26 + ch.charCodeAt(0) - 64, 0);
const numALetra = n => { let s = ''; for (; n > 0; n = Math.floor((n - 1) / 26)) s = String.fromCharCode(65 + ((n - 1) % 26)) + s; return s; };
const parsearRango = r => {
  const m = String(r || '').replace(/\$/g, '').replace(/^.*!/, '').match(/^([A-Z]+)(\d+):([A-Z]+)(\d+)$/);
  return m && { c1: letraANum(m[1]), f1: +m[2], c2: letraANum(m[3]), f2: +m[4] };
};

// ----------------------------------------------------------------------------- valores (fórmulas sencillas de las plantillas)
/** Valor que mostrará la celda: los datos nuevos sobre la plantilla, resolviendo «=DATOS!C2», «=UPPER(LICENCIAA!C2)», «=A2». */
function crearLector(wb, hojaDatos, escrituras) {
  const nuevo = new Map(escrituras.map(e => [`${e.hoja || hojaDatos}!${e.fila}:${e.col}`, e.valor])); // e.hoja: otra hoja (p. ej. el código en FORMATO)
  // undefined = celda vacía (como en Excel: una referencia directa a una celda vacía muestra 0; dentro de MAYUSC, vacío)
  const bruto = (hoja, dir, prof = 0) => {
    const ws = wb.getWorksheet(hoja);
    if (!ws || prof > 8) return '';
    const celda = ws.getCell(dir);
    const clave = `${hoja}!${celda.row}:${celda.col}`;
    if (nuevo.has(clave)) return nuevo.get(clave) ?? undefined;
    const f = celda.formula;
    if (f) return evaluar(f, hoja, prof + 1);
    const v = celda.value;
    if (v && typeof v === 'object' && !(v instanceof Date)) {
      if (v.richText) return v.richText.map(t => t.text).join('');
      if ('result' in v) return v.result ?? '';
      if (v.text) return v.text;
      return '';
    }
    return v === '' || v == null ? undefined : v;
  };
  const evaluar = (f, hoja, prof, enTexto = false) => {
    const t = String(f).trim().replace(/^[=+]+/, '').trim();
    let m = t.match(/^UPPER\((.*)\)$/i);
    if (m) return String(texto(evaluar(m[1], hoja, prof, true) ?? '')).toLocaleUpperCase('es');
    const ref = (h, d) => { const v = bruto(h, d, prof); return v === undefined ? (enTexto ? '' : 0) : v; };
    m = t.match(/^(?:'([^']+)'|([A-Za-z_][\w.]*))!\$?([A-Z]+)\$?(\d+)$/);
    if (m) return ref(m[1] || m[2], `${m[3]}${m[4]}`);
    m = t.match(/^\$?([A-Z]+)\$?(\d+)$/);
    if (m) return ref(hoja, `${m[1]}${m[2]}`);
    return ''; // fechas calculadas, #REF!…: la herramienta no las llena
  };
  return (hoja, dir) => bruto(hoja, dir) ?? '';
}
const texto = v => (v instanceof Date
  ? `${String(v.getUTCDate()).padStart(2, '0')}/${String(v.getUTCMonth() + 1).padStart(2, '0')}/${v.getUTCFullYear()}`
  : String(v ?? ''));

// ----------------------------------------------------------------------------- estilos
const TEMA = ['FFFFFF', '000000', 'E7E6E6', '44546A', '4472C4', 'ED7D31', 'A5A5A5', 'FFC000', '5B9BD5', '70AD47'];
function color(c, defecto = '') {
  if (!c) return defecto;
  let hex = c.argb ? c.argb.slice(-6) : c.theme !== undefined ? TEMA[c.theme] : c.indexed === 64 ? '000000' : '';
  if (!hex) return defecto;
  if (c.tint) { // aclarar u oscurecer como Excel (aproximado)
    const k = c.tint;
    hex = [0, 2, 4].map(i => { let x = parseInt(hex.slice(i, i + 2), 16); x = k < 0 ? x * (1 + k) : x + (255 - x) * k; return Math.round(x).toString(16).padStart(2, '0'); }).join('');
  }
  return `#${hex}`;
}
const GROSOR = { hair: '0.5pt solid', thin: '0.75pt solid', dotted: '0.75pt dotted', dashed: '0.75pt dashed', dashDot: '0.75pt dashed',
  mediumDashed: '1.5pt dashed', medium: '1.5pt solid', thick: '2.25pt solid', double: '2.25pt double' };
const borde = b => (b?.style ? `${GROSOR[b.style] || '0.75pt solid'} ${color(b.color, '#000')}` : '');

// ----------------------------------------------------------------------------- encabezado y pie (logos)
const cacheLogos = new Map();
/** Imágenes del encabezado/pie de la hoja (VML: LH, CH, RH, LF, CF, RF) con su tamaño y recorte. */
async function logosDe(JSZip, nombre, bytes, hoja) {
  const clave = `${nombre}|${hoja}`;
  if (cacheLogos.has(clave)) return cacheLogos.get(clave);
  const res = [];
  try {
    const zip = await JSZip.loadAsync(bytes);
    const leer = async r => (zip.file(r) ? zip.file(r).async('string') : '');
    const relDe = async ruta => {
      const xml = await leer(ruta.replace(/([^/]+)$/, '_rels/$1.rels'));
      return new Map([...xml.matchAll(/<Relationship\b[^>]*>/g)].map(m => [m[0].match(/Id="([^"]+)"/)[1], m[0].match(/Target="([^"]+)"/)[1]]));
    };
    const resolver = (base, t) => { const p = base.split('/').slice(0, -1); for (const x of t.split('/')) x === '..' ? p.pop() : p.push(x); return p.join('/'); };
    const libro = await leer('xl/workbook.xml');
    const id = [...libro.matchAll(/<sheet\b[^>]*>/g)].map(m => m[0]).find(s => s.includes(`name="${hoja}"`))?.match(/r:id="([^"]+)"/)?.[1];
    const rutaHoja = id && resolver('xl/workbook.xml', (await relDe('xl/workbook.xml')).get(id));
    const xmlHoja = rutaHoja ? await leer(rutaHoja) : '';
    const idVml = xmlHoja.match(/<legacyDrawingHF\b[^>]*r:id="([^"]+)"/)?.[1];
    if (idVml) {
      const rutaVml = resolver(rutaHoja, (await relDe(rutaHoja)).get(idVml));
      const vml = await leer(rutaVml), rels = await relDe(rutaVml);
      for (const m of vml.matchAll(/<v:shape\b([^>]*)>([\s\S]*?)<\/v:shape>/g)) {
        const pos = m[1].match(/\bid="([LCR][HF])"/)?.[1];
        const img = m[2].match(/<v:imagedata\b[^>]*>/)?.[0];
        if (!pos || !img) continue;
        const pt = n => { const x = m[1].match(new RegExp(`${n}:([\\d.]+)(pt|in)`)); return x ? +x[1] * (x[2] === 'in' ? 72 : 1) : 0; };
        const frac = n => { const x = img.match(new RegExp(`${n}="(-?[\\d.]+)(f?)"`)); return x ? (x[2] ? +x[1] / 65536 : +x[1]) : 0; };
        const destino = rels.get(img.match(/o:relid="([^"]+)"/)?.[1]);
        const archivo = destino && zip.file(resolver(rutaVml, destino));
        if (!archivo) continue;
        const ext = destino.split('.').pop().toLowerCase().replace('jpg', 'jpeg');
        const url = URL.createObjectURL(new Blob([await archivo.async('uint8array')], { type: `image/${ext}` }));
        res.push({ pos, url, ancho: pt('width'), alto: pt('height'),
          recorte: { l: frac('cropleft'), r: frac('cropright'), t: frac('croptop'), b: frac('cropbottom') } });
      }
    }
  } catch { /* sin logos: la vista previa se ve igual, sin ellos */ }
  cacheLogos.set(clave, res);
  return res;
}

// ----------------------------------------------------------------------------- dibujo
/**
 * @param wb       libro de la plantilla (ExcelJS, sin modificar)
 * @param mt       tipo de licencia del mapeo
 * @param escrituras  [{fila, col, valor}] en la hoja de datos
 * @param foto     {url} o null
 * @param logos    {JSZip, nombre, bytes} para leer el encabezado y pie
 * @returns elemento HTML de la página
 */
export async function dibujarVistaPrevia({ wb, mt, escrituras, foto, logos }) {
  const nombreHoja = mt.foto?.hoja || 'FORMATO';
  const ws = wb.getWorksheet(nombreHoja);
  if (!ws) throw new Error(`La plantilla no tiene la hoja ${nombreHoja}.`);
  // como en el archivo generado (llenador.quitarTildesFormato): la licencia impresa no lleva tildes
  const leer = crearLector(wb, mt.hoja_datos, escrituras);
  const valor = (h, d) => { const v = leer(h, d); return typeof v === 'string' ? sinTildes(v) : v; };
  const ps = ws.pageSetup || {};
  const [anchoPapel, altoPapel] = ps.orientation === 'landscape' ? [...(PAPEL[ps.paperSize] || PAPEL[9])].reverse() : PAPEL[ps.paperSize] || PAPEL[9];
  const mg = { left: 0.7, right: 0.7, top: 0.75, bottom: 0.75, header: 0.3, footer: 0.3, ...(ps.margins || {}) };
  const escala = (ps.scale || 100) / 100;

  // área de impresión (o lo que tenga contenido)
  let area = parsearRango(ps.printArea);
  if (!area) {
    area = { c1: 1, f1: 1, c2: 1, f2: 1 };
    ws.eachRow((fila, f) => fila.eachCell((c, n) => {
      if (c.value !== null && c.value !== '' || Object.keys(c.border || {}).length) { area.f2 = Math.max(area.f2, f); area.c2 = Math.max(area.c2, n); }
    }));
  }
  const anchoCol = c => { const col = ws.getColumn(c); return col.hidden ? 0 : Math.trunc(((256 * (col.width || ws.properties.defaultColWidth || 8.43) + Math.trunc(128 / 7)) / 256) * 7) * PT_POR_PX; };
  const altoFila = f => { const r = ws.getRow(f); return r.hidden ? 0 : r.height || ws.properties.defaultRowHeight || 15; };
  const cols = [], filas = [];
  for (let c = area.c1; c <= area.c2; c++) cols.push(anchoCol(c));
  for (let f = area.f1; f <= area.f2; f++) filas.push(altoFila(f));

  // celdas combinadas
  const principal = new Map(), cubierta = new Set();
  for (const r of ws.model.merges || []) {
    const m = parsearRango(r);
    if (!m) continue;
    principal.set(`${m.f1}:${m.c1}`, m);
    for (let f = m.f1; f <= m.f2; f++) for (let c = m.c1; c <= m.c2; c++) if (f !== m.f1 || c !== m.c1) cubierta.add(`${f}:${c}`);
  }
  // «Reducir hasta ajustar» como en el archivo generado: la celda siguiente a «NOMBRE:» y «PROFESIÓN:»
  const reducir = new Set();
  ws.eachRow((fila, f) => {
    let sig = false;
    fila.eachCell((c, n) => {
      if (sig && c.value != null && c.value !== '') { reducir.add(`${f}:${n}`); sig = false; return; }
      if (typeof c.value === 'string' && ['nombre:', 'profesion:'].includes(norm(c.value).trim())) sig = true;
    });
  });

  const tabla = document.createElement('table');
  tabla.className = 'vp-tabla';
  const cg = document.createElement('colgroup');
  for (const w of cols) { const col = document.createElement('col'); col.style.width = `${w}pt`; cg.append(col); }
  tabla.append(cg);
  const ajustar = [];
  // Texto de una línea que no cabe en su celda y sigue en las celdas vacías de la derecha: Excel no dibuja los bordes
  // verticales que el texto atraviesa (p. ej. «NOMBRE:» en una columna angosta).
  const sinBorde = new Set();
  const medir = (() => { try { return document.createElement('canvas').getContext('2d'); } catch { return null; } })();
  if (medir) for (let f = area.f1; f <= area.f2; f++) for (let c = area.c1; c < area.c2; c++) {
    const k = `${f}:${c}`;
    if (cubierta.has(k) || principal.has(k)) continue;
    const st = ws.getCell(f, c).style || {}, al = st.alignment || {}, fuente = st.font || {};
    if (al.wrapText || reducir.has(k) || (al.horizontal && !['left', 'general'].includes(al.horizontal))) continue;
    const v = valor(nombreHoja, numALetra(c) + f);
    const t = texto(v);
    if (!t || typeof v === 'number' || v instanceof Date || t.includes('\n')) continue;
    medir.font = `${fuente.bold ? 'bold ' : ''}${fuente.size || 11}pt "${fuente.name || 'Calibri'}", Calibri, Arial, sans-serif`;
    let falta = medir.measureText(t).width * 0.75 + 2 - cols[c - area.c1];
    for (let d = c + 1; falta > 0 && d <= area.c2; d++) {
      const kd = `${f}:${d}`;
      if (cubierta.has(kd) || principal.has(kd) || texto(valor(nombreHoja, numALetra(d) + f))) break;
      sinBorde.add(`${f}:${d - 1}:right`); sinBorde.add(`${f}:${d}:left`);
      falta -= cols[d - area.c1];
    }
  }
  for (let f = area.f1; f <= area.f2; f++) {
    const tr = document.createElement('tr');
    tr.style.height = `${filas[f - area.f1]}pt`;
    for (let c = area.c1; c <= area.c2; c++) {
      const k = `${f}:${c}`;
      if (cubierta.has(k)) continue;
      const m = principal.get(k);
      const f2 = Math.min(m ? m.f2 : f, area.f2), c2 = Math.min(m ? m.c2 : c, area.c2);
      const celda = ws.getCell(f, c);
      const td = document.createElement('td');
      if (f2 > f) td.rowSpan = f2 - f + 1;
      if (c2 > c) td.colSpan = c2 - c + 1;
      const st = celda.style || {}, fuente = st.font || {};
      let al = st.alignment || {};
      // como en el archivo generado: una línea, reducida; «justificado» pasa a izquierda
      if (reducir.has(k)) al = { ...al, wrapText: false, horizontal: ['justify', 'distributed'].includes(al.horizontal) ? 'left' : al.horizontal };
      const b = { top: ws.getCell(f, c).border?.top, left: ws.getCell(f, c).border?.left,
        bottom: ws.getCell(f2, c).border?.bottom, right: ws.getCell(f, c2).border?.right };
      for (const lado of ['top', 'right', 'bottom', 'left']) {
        if (sinBorde.has(`${f}:${lado === 'right' ? c2 : c}:${lado}`)) continue;
        const t = borde(b[lado]);
        if (t) td.style[`border-${lado}`] = t;
      }
      if (st.fill?.type === 'pattern' && st.fill.pattern && st.fill.pattern !== 'none') td.style.background = color(st.fill.fgColor, '');
      const v = valor(nombreHoja, numALetra(c) + f);
      const t = texto(v);
      if (t) {
        const alto = filas.slice(f - area.f1, f2 - area.f1 + 1).reduce((a, x) => a + x, 0);
        const div = document.createElement('div');
        div.className = 'vp-texto';
        div.textContent = t;
        Object.assign(div.style, {
          fontFamily: `"${fuente.name || 'Calibri'}", Calibri, Arial, sans-serif`, fontSize: `${fuente.size || 11}pt`,
          fontWeight: fuente.bold ? '700' : '400', fontStyle: fuente.italic ? 'italic' : 'normal',
          textDecoration: fuente.underline ? 'underline' : 'none', color: color(fuente.color, '#000'),
          height: `${alto}pt`,
          justifyContent: { top: 'flex-start', middle: 'center', center: 'center' }[al.vertical] || 'flex-end',
          textAlign: { left: 'left', center: 'center', centerContinuous: 'center', right: 'right', fill: 'left', justify: 'justify', distributed: 'justify' }[al.horizontal]
            || (typeof v === 'number' || v instanceof Date ? 'right' : 'left'),
          whiteSpace: al.wrapText ? 'pre-wrap' : 'pre',
          overflow: al.wrapText || reducir.has(k) ? 'hidden' : 'visible',
        });
        if (reducir.has(k)) ajustar.push(div);
        td.append(div);
      }
      tr.append(td);
    }
    tabla.append(tr);
  }

  // página
  const pagina = document.createElement('div');
  pagina.className = 'vp-pagina';
  Object.assign(pagina.style, { width: `${anchoPapel}pt`, height: `${altoPapel}pt` });
  const anchoTabla = cols.reduce((a, x) => a + x, 0) * escala;
  const izq = ps.horizontalCentered ? Math.max(mg.left * 72, (anchoPapel - anchoTabla) / 2) : mg.left * 72;
  const cont = document.createElement('div');
  cont.className = 'vp-contenido';
  Object.assign(cont.style, { left: `${izq}pt`, top: `${mg.top * 72}pt`, transform: `scale(${escala})` });
  cont.append(tabla);

  // foto
  const rf = parsearRango(mt.foto?.rango);
  if (foto?.url && rf) {
    const suma = (arr, a, b) => arr.slice(a, b).reduce((s, x) => s + x, 0);
    const margen = parseInt(mt.foto.margen_px ?? 4, 10) * PT_POR_PX;
    const img = document.createElement('img');
    img.className = 'vp-foto';
    img.src = foto.url;
    img.alt = 'Fotografía';
    Object.assign(img.style, {
      left: `${suma(cols, 0, rf.c1 - area.c1) + margen}pt`, top: `${suma(filas, 0, rf.f1 - area.f1) + margen}pt`,
      width: `${suma(cols, rf.c1 - area.c1, rf.c2 - area.c1 + 1) - 2 * margen}pt`, height: `${suma(filas, rf.f1 - area.f1, rf.f2 - area.f1 + 1) - 2 * margen}pt`,
      objectFit: mt.foto.ajuste === 'cubrir' ? 'cover' : 'contain', objectPosition: '50% 30%',
    });
    cont.append(img);
  }
  pagina.append(cont);

  // logos del encabezado y pie: escalados con el documento y a su tamaño, como Excel (no se achican para caber en el
  // margen; lo que pasa del borde del papel se corta)
  if (logos) {
    for (const l of await logosDe(logos.JSZip, logos.nombre, logos.bytes, nombreHoja)) {
      const enc = l.pos[1] === 'H';
      const k = Math.min(escala, (2 * anchoPapel) / (l.ancho || 1));
      const w = l.ancho * k, h = l.alto * k;
      const { l: cl, r: cr, t: ct, b: cb } = l.recorte;
      const caja = document.createElement('div');
      caja.className = 'vp-logo';
      Object.assign(caja.style, {
        width: `${w}pt`, height: `${h}pt`,
        backgroundImage: `url("${l.url}")`, backgroundRepeat: 'no-repeat',
        backgroundSize: `${w / Math.max(0.05, 1 - cl - cr)}pt ${h / Math.max(0.05, 1 - ct - cb)}pt`,
        backgroundPosition: `${-w * cl / Math.max(0.05, 1 - cl - cr)}pt ${-h * ct / Math.max(0.05, 1 - ct - cb)}pt`,
        [enc ? 'top' : 'bottom']: `${(enc ? mg.header : mg.footer) * 72}pt`,
      });
      if (l.pos[0] === 'L') caja.style.left = `${mg.left * 72}pt`;
      else if (l.pos[0] === 'R') caja.style.right = `${mg.right * 72}pt`;
      else { caja.style.left = '50%'; caja.style.transform = 'translateX(-50%)'; }
      pagina.append(caja);
    }
  }
  pagina._ajustar = () => { // «Reducir hasta ajustar»: se llama cuando la página ya está en pantalla
    for (const d of ajustar) {
      let pt = parseFloat(d.style.fontSize);
      while (d.scrollWidth > d.clientWidth + 1 && pt > 5) { pt -= 0.5; d.style.fontSize = `${pt}pt`; }
    }
  };
  return pagina;
}
