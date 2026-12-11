// Interfaz del navegador. Todo ocurre en este equipo: no hay servidor ni conexión a internet.
import * as pdfjsLib from 'pdfjs-dist/legacy/build/pdf.mjs';
import * as pdfjsWorker from 'pdfjs-dist/legacy/build/pdf.worker.mjs';
import ExcelJS from 'exceljs/dist/exceljs.min.js';
import JSZip from 'jszip';
import { plantillas as PLANTILLAS_B64, mapeo as MAPEO } from 'recursos:datos';
import { extraer, advertencias, norm } from './extractor.js';
import { llenar, planificar, variables, tipoDesdePdf, buscarPlantilla, nombreArchivo } from './llenador.js';

// pdf.js corre en la misma página (sin "worker" aparte): funciona igual con doble clic (file://) que en la web,
// en Edge, Chrome, Firefox y Safari. Los PDF de GOB.EC son pequeños, así que no se nota.
globalThis.pdfjsWorker = pdfjsWorker;

const libs = { ExcelJS, JSZip };
const $ = id => document.getElementById(id);
const NOMBRES_PLANTILLAS = Object.keys(PLANTILLAS_B64);
const EXT_IMAGEN = /\.(jpe?g|png)$/i;
const FOTO_LADO_MAX = 900; // px: de sobra para imprimir la foto de la licencia y el Excel queda liviano

const ETIQUETAS = {
  cedula: 'Cédula', nombres: 'Nombres', apellidos: 'Apellidos', titulo: 'Título obtenido (profesión)',
  renovacion: 'N° de renovación', tipo_licencia: 'Tipo de licencia (según el PDF)', codigo: 'Código N°',
  tramite: 'Trámite', genero: 'Género', fecha_nacimiento: 'Fecha de nacimiento', nacionalidad: 'Nacionalidad',
  provincia: 'Provincia', ciudad: 'Ciudad', direccion: 'Dirección', telefono_convencional: 'Teléfono convencional',
  codigo_postal: 'Código postal', celular: 'Celular', correo: 'Correo personal', foto_archivo: 'Archivo de fotografía',
  inst_ruc: 'RUC de la institución', inst_razon_social: 'Institución de trabajo', inst_tipo: 'Tipo de institución',
  inst_provincia: 'Provincia (institución)', inst_ciudad: 'Ciudad (institución)', inst_telefono: 'Teléfono (institución)',
  inst_direccion: 'Dirección (institución)', inst_correo: 'Correo (institución)', inst_practica: 'Práctica (área donde trabaja)',
  inst_horas: 'Horas de trabajo por semana', trabaja_otra_institucion: '¿Trabaja en otra institución?',
  institucion_educativa: 'Institución educativa', registro_senescyt: 'N° registro SENESCYT',
  experiencia_area: 'Experiencia: área', experiencia_meses: 'Experiencia: meses', funciones: 'Funciones',
  descripcion_actualizacion: 'Descripción de la actualización', tipo_identificacion: 'Tipo de identificación (solicitante)',
  documento_identificacion: 'Documento del solicitante', nombres_y_apellidos: 'Nombres y apellidos (solicitante)',
  razon_social_empresa: 'Razón social (solicitante)', correo_solicitante: 'Correo (solicitante)',
  telefono_solicitante: 'Teléfono (solicitante)', reingreso: 'Reingreso por cierre de trámite',
  fact_ruc_cedula: 'Facturación: RUC / cédula', fact_razon_social: 'Facturación: razón social', fact_direccion: 'Facturación: dirección',
  fact_telefono: 'Facturación: teléfono', fact_correo: 'Facturación: correo',
};
const LISTAS = {
  equipos: { titulo: 'Equipos generadores de radiación', prefijo: 'equipo', columnas: { practica: 'Práctica', tecnica: 'Técnica (equipo)', energia: 'Energía / potencial máx.', ma_maximo: 'mA máximo' } },
  fuentes: { titulo: 'Fuentes radiactivas', prefijo: 'fuente', columnas: { nombre: 'Fuente (radioisótopo)', practica: 'Práctica', actividad: 'Actividad máxima' } },
  otras_instituciones: { titulo: 'Otras instituciones de trabajo', prefijo: 'institucion', columnas: { razon_social: 'Nombre o razón social', ruc: 'RUC', practica: 'Práctica', horas: 'Horas/semana' } },
};
const ANCHOS = new Set(['titulo', 'inst_razon_social', 'direccion', 'inst_direccion', 'funciones', 'tramite', 'descripcion_actualizacion']);

const estado = { datos: null, original: null, tipo: '1', foto: null, pdf: '', imagenes: [] };
const cacheHojas = new Map(); // plantilla -> hoja de datos (solo lectura, para la vista previa)

// ----------------------------------------------------------------------------- utilidades
const b64aBytes = b64 => { const s = atob(b64); const u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); return u; };
const leerBytes = f => (f.arrayBuffer ? f.arrayBuffer() : new Response(f).arrayBuffer()).then(b => new Uint8Array(b));
const textoValor = v => (v instanceof Date ? `${String(v.getUTCDate()).padStart(2, '0')}/${String(v.getUTCMonth() + 1).padStart(2, '0')}/${v.getUTCFullYear()}` : String(v));
const sinExt = n => norm(String(n).replace(/^.*[\\/]/, '').replace(/\.[^.]+$/, '')).trim();
function el(etiqueta, attrs = {}, ...hijos) {
  const e = document.createElement(etiqueta);
  for (const [k, v] of Object.entries(attrs)) {
    if (k === 'class') e.className = v; else if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else if (v !== undefined) e.setAttribute(k, v);
  }
  for (const h of hijos) if (h != null) e.append(h);
  return e;
}
function mensaje(id, texto, clase = '') { const p = $(id); p.textContent = texto; p.className = `estado ${clase}`; }
let temporizador;
const despues = fn => { clearTimeout(temporizador); temporizador = setTimeout(fn, 350); };

function oficina() { return document.querySelector('input[name=oficina]:checked')?.value || ''; }
function guardarPreferencia(k, v) { try { localStorage.setItem(k, v); } catch { /* Safari en modo privado o file:// */ } }
function leerPreferencia(k) { try { return localStorage.getItem(k); } catch { return null; } }

// ----------------------------------------------------------------------------- archivos de entrada
/** Recorre carpetas arrastradas (Edge, Chrome, Firefox y Safari usan webkitGetAsEntry). */
async function archivosDeArrastre(dt) {
  const entradas = [...(dt.items || [])].map(i => i.webkitGetAsEntry?.()).filter(Boolean);
  if (!entradas.length) return [...dt.files];
  const res = [];
  const leerDir = dir => new Promise((ok, mal) => {
    const lector = dir.createReader(), todas = [];
    const lote = () => lector.readEntries(es => (es.length ? (todas.push(...es), lote()) : ok(todas)), mal);
    lote();
  });
  const visitar = async e => {
    if (e.isFile) res.push(await new Promise((ok, mal) => e.file(ok, mal)));
    else if (e.isDirectory) for (const h of await leerDir(e)) await visitar(h);
  };
  for (const e of entradas) await visitar(e);
  return res;
}

/** Separa PDF e imágenes; las imágenes dentro de un .zip también cuentan. */
async function clasificar(archivos) {
  const pdfs = [], imagenes = [];
  for (const f of archivos) {
    if (f.name.startsWith('.') || f.name.startsWith('~$')) continue;
    if (/\.pdf$/i.test(f.name)) pdfs.push(f);
    else if (EXT_IMAGEN.test(f.name)) imagenes.push(f);
    else if (/\.zip$/i.test(f.name)) {
      try {
        const zip = await JSZip.loadAsync(await leerBytes(f));
        for (const e of Object.values(zip.files)) {
          if (!e.dir && EXT_IMAGEN.test(e.name) && !e.name.startsWith('__MACOSX/')) {
            const nombre = e.name.split('/').pop();
            imagenes.push(new File([await e.async('uint8array')], nombre, { type: /\.png$/i.test(nombre) ? 'image/png' : 'image/jpeg' }));
          }
        }
      } catch { /* zip dañado: se ignora */ }
    }
  }
  return { pdfs, imagenes };
}

/** Elige la foto: la que se llama como indica el PDF; si hay una sola, esa. */
function elegirFoto(imagenes, datos) {
  if (!imagenes.length) return null;
  if (imagenes.length === 1) return imagenes[0];
  const buscado = sinExt(datos.foto_archivo || '');
  return (buscado && imagenes.find(f => sinExt(f.name) === buscado))
    || (buscado && imagenes.find(f => sinExt(f.name).includes(buscado) || buscado.includes(sinExt(f.name))))
    || imagenes[0];
}

/** Aplica la orientación de la cámara (EXIF), reduce el tamaño y la deja en JPEG con fondo blanco. */
async function prepararFoto(archivo) {
  const url = URL.createObjectURL(archivo);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const esc = Math.min(1, FOTO_LADO_MAX / Math.max(img.naturalWidth, img.naturalHeight));
    const ancho = Math.max(1, Math.round(img.naturalWidth * esc)), alto = Math.max(1, Math.round(img.naturalHeight * esc));
    const lienzo = document.createElement('canvas');
    lienzo.width = ancho; lienzo.height = alto;
    const ctx = lienzo.getContext('2d');
    ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, ancho, alto);
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, 0, 0, ancho, alto);
    const blob = await new Promise((ok, mal) => lienzo.toBlob(b => (b ? ok(b) : mal(new Error('No se pudo convertir la foto'))), 'image/jpeg', 0.9));
    return { datos: await leerBytes(blob), extension: 'jpeg', ancho, alto, url: URL.createObjectURL(blob), nombre: archivo.name };
  } finally {
    URL.revokeObjectURL(url);
  }
}

async function ponerFoto(archivo) {
  if (estado.foto?.url) URL.revokeObjectURL(estado.foto.url);
  estado.foto = null;
  const marco = $('fotoMarco');
  marco.replaceChildren(el('span', {}, 'Sin fotografía'));
  $('quitarFoto').classList.add('oculto');
  if (!archivo) return;
  try {
    estado.foto = await prepararFoto(archivo);
    marco.replaceChildren(el('img', { src: estado.foto.url, alt: `Fotografía: ${archivo.name}` }));
    marco.title = archivo.name;
    $('quitarFoto').classList.remove('oculto');
  } catch {
    marco.replaceChildren(el('span', {}, 'No se pudo leer la foto'));
  }
}

// ----------------------------------------------------------------------------- carga del expediente
async function cargar(archivos) {
  mensaje('estado', 'Leyendo el expediente…');
  try {
    const { pdfs, imagenes } = await clasificar(archivos);
    if (!pdfs.length) {
      if (imagenes.length && estado.datos) { await ponerFoto(elegirFoto(imagenes, estado.datos)); actualizar(); mensaje('estado', 'Fotografía actualizada.', 'ok'); return; }
      throw new Error('No se encontró ningún PDF. Arrastre el PDF de la solicitud de GOB.EC (y la foto).');
    }
    // Si hay varios PDF se usa el que tiene datos de una solicitud de licencia
    let datos = null, pdf = null;
    for (const f of pdfs) {
      let d;
      try { d = await extraer(pdfjsLib, await leerBytes(f)); } catch { continue; }
      if (d.cedula || d.tipo_licencia) { datos = d; pdf = f; break; }
    }
    if (!datos) throw new Error('El PDF no parece una solicitud de licencia de GOB.EC (no se encontraron cédula ni tipo de licencia). Si es un documento escaneado, no tiene texto que leer.');
    estado.datos = datos;
    estado.original = structuredClone(datos);
    estado.pdf = pdf.name + (pdfs.length > 1 ? `  (se usó este de ${pdfs.length} PDF)` : '');
    estado.imagenes = imagenes;
    const tipo = tipoDesdePdf(datos);
    estado.tipoDetectado = tipo;
    estado.tipo = tipo || '1';
    $('tipo').value = estado.tipo;
    await ponerFoto(elegirFoto(imagenes, datos));
    $('archivoPdf').textContent = `PDF: ${estado.pdf}`;
    $('paso3').classList.remove('oculto');
    $('paso4').classList.remove('oculto');
    mensaje('estado', `Listo: ${[datos.nombres, datos.apellidos].filter(Boolean).join(' ') || 'solicitud leída'}. Revise los datos abajo.`, 'ok');
    mensaje('estadoGenerar', '');
    dibujarCampos();
    actualizar();
    $('paso3').scrollIntoView({ behavior: 'smooth', block: 'start' });
  } catch (e) {
    mensaje('estado', e.message || String(e), 'error');
  }
}

// ----------------------------------------------------------------------------- campos editables
/** Campos del PDF que usa el mapeo del tipo elegido. */
function camposUsados(tipo) {
  const mt = MAPEO.tipos[tipo];
  const usados = new Set(), listas = new Set();
  for (const c of mt.columnas || []) {
    for (const [, campo] of String(c.valor).matchAll(/\{([^{}]+)\}/g)) {
      const m = campo.match(/^(equipo|fuente|curso|institucion)(\d+)(?:_(.+))?$/);
      if (!m) usados.add(campo);
      else if (m[1] === 'equipo') listas.add('equipos');
      else if (m[1] === 'fuente') listas.add('fuentes');
      else if (m[1] === 'institucion') { usados.add('inst_razon_social'); if (+m[2] > 1) listas.add('otras_instituciones'); }
    }
  }
  usados.delete('tipo_corto');
  return { usados: [...usados], listas: [...listas] };
}

function inputCampo(clave, contenedor = estado.datos, original = estado.original) {
  const inp = el('input', { type: 'text', value: contenedor[clave] ?? '', 'data-campo': clave, spellcheck: 'false', autocomplete: 'off' });
  const marcar = () => inp.classList.toggle('cambiado', (original?.[clave] ?? '') !== inp.value);
  inp.addEventListener('input', () => { contenedor[clave] = inp.value; marcar(); despues(actualizar); });
  marcar();
  return inp;
}

function dibujarCampos() {
  const d = estado.datos;
  const { usados, listas } = camposUsados(estado.tipo);
  const principales = $('camposPrincipales');
  principales.replaceChildren(...usados.map(k => el('label', { class: ANCHOS.has(k) ? 'ancho' : '' }, ETIQUETAS[k] || k, inputCampo(k))));

  const cont = $('listas');
  cont.replaceChildren(...listas.map(nombre => {
    const def = LISTAS[nombre];
    d[nombre] = d[nombre] || [];
    const orig = estado.original?.[nombre] || [];
    const cols = Object.keys(def.columnas);
    const cuerpo = el('tbody');
    const dibujar = () => {
      cuerpo.replaceChildren(...d[nombre].map((fila, i) => el('tr', {},
        ...cols.map(c => el('td', {}, inputCampo(c, fila, orig[i] || {}))),
        el('td', {}, el('button', { type: 'button', class: 'enlace', title: 'Quitar esta fila', onclick: () => { d[nombre].splice(i, 1); dibujar(); actualizar(); } }, 'Quitar')))));
    };
    dibujar();
    return el('div', { class: 'lista' },
      el('h4', {}, def.titulo),
      el('table', {}, el('thead', {}, el('tr', {}, ...cols.map(c => el('th', {}, def.columnas[c])), el('th'))), cuerpo),
      el('button', { type: 'button', class: 'enlace', onclick: () => { d[nombre].push(Object.fromEntries(cols.map(c => [c, '']))); dibujar(); actualizar(); } }, '+ Agregar fila'));
  }));

  const otros = Object.keys(d).filter(k => !Array.isArray(d[k]) && !usados.includes(k));
  $('camposOtros').replaceChildren(...otros.map(k => el('label', { class: ANCHOS.has(k) ? 'ancho' : '' }, ETIQUETAS[k] || k, inputCampo(k))));
}

// ----------------------------------------------------------------------------- vista previa y avisos
async function hojaDatos(nombre, mt) {
  if (!cacheHojas.has(nombre)) {
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(b64aBytes(PLANTILLAS_B64[nombre]));
    cacheHojas.set(nombre, wb.getWorksheet(mt.hoja_datos));
  }
  return cacheHojas.get(nombre);
}

let turno = 0;
async function actualizar() {
  if (!estado.datos) return;
  const yo = ++turno;
  const avisos = [];
  const tipo = estado.tipo, mt = MAPEO.tipos[tipo], ofi = oficina();
  if (estado.tipoDetectado && estado.tipoDetectado !== tipo) avisos.push(`El PDF indica «${estado.datos.tipo_licencia}», pero se eligió otro tipo de licencia.`);
  if (!estado.tipoDetectado) avisos.push('No se pudo reconocer el tipo de licencia en el PDF: elíjalo en la lista.');
  $('tipoAyuda').textContent = estado.tipoDetectado ? `Según el PDF: ${estado.datos.tipo_licencia}` : '';
  avisos.push(...advertencias(estado.datos));
  if (!estado.foto) avisos.push(estado.imagenes.length ? 'No se pudo leer la fotografía.' : 'No se encontró la fotografía: la licencia saldrá sin foto (puede agregarla con «Cambiar foto…»).');
  else if (estado.imagenes.length > 1) avisos.push(`Había ${estado.imagenes.length} imágenes; se eligió «${estado.foto.nombre}». Verifique que sea la correcta.`);

  const v = variables(estado.datos, mt);
  $('nombreSalida').textContent = `Archivo: ${nombreArchivo(MAPEO, v)}`;
  let escrituras = [];
  if (!ofi) {
    $('plantilla').textContent = 'Elija la oficina técnica en el paso 1.';
    $('generar').disabled = true;
  } else {
    try {
      const nombre = buscarPlantilla(NOMBRES_PLANTILLAS, mt, ofi);
      $('plantilla').textContent = `Plantilla: ${nombre}`;
      const plan = planificar(await hojaDatos(nombre, mt), mt, v);
      escrituras = plan.escrituras;
      avisos.push(...plan.avisos);
      $('generar').disabled = false;
    } catch (e) {
      $('plantilla').textContent = e.message;
      $('generar').disabled = true;
    }
  }
  if (yo !== turno) return; // llegó una edición más nueva

  const caja = $('avisos');
  caja.classList.toggle('oculto', !avisos.length);
  caja.replaceChildren(el('b', {}, 'Revise antes de generar:'), el('ul', {}, ...avisos.map(a => el('li', {}, a))));
  $('numCeldas').textContent = escrituras.length;
  $('tablaVista').replaceChildren(...escrituras.map(e => el('tr', {}, el('td', {}, colLetra(e.col)), el('td', {}, e.encabezado), el('td', {}, textoValor(e.valor)))));
}
const colLetra = n => { let s = ''; for (; n > 0; n = Math.floor((n - 1) / 26)) s = String.fromCharCode(65 + ((n - 1) % 26)) + s; return s; };

// ----------------------------------------------------------------------------- generar y descargar
async function generar() {
  const boton = $('generar');
  const ofi = oficina();
  if (!ofi) { mensaje('estadoGenerar', 'Elija la oficina técnica en el paso 1.', 'error'); return; }
  boton.disabled = true;
  mensaje('estadoGenerar', 'Generando la licencia…');
  try {
    const mt = MAPEO.tipos[estado.tipo];
    const nombre = buscarPlantilla(NOMBRES_PLANTILLAS, mt, ofi);
    const res = await llenar(libs, { datos: estado.datos, tipo: estado.tipo, mapeo: MAPEO, plantilla: b64aBytes(PLANTILLAS_B64[nombre]), foto: estado.foto });
    descargar(res.archivo, res.nombre);
    // los demás avisos ya se muestran en el paso 3; aquí solo lo nuevo (p. ej. si la foto no se pudo insertar)
    const extra = res.avisos.filter(a => a.startsWith('No se pudo insertar') || a.startsWith('El mapeo no define'));
    mensaje('estadoGenerar', `Descargado: ${res.nombre}. Ábralo en Excel y complete lo que corresponde a los revisores.${extra.length ? ' Aviso: ' + extra.join(' · ') : ''}`, extra.length ? 'error' : 'ok');
  } catch (e) {
    mensaje('estadoGenerar', `No se pudo generar: ${e.message || e}`, 'error');
  } finally {
    boton.disabled = false;
  }
}

function descargar(bytes, nombre) {
  const blob = new Blob([bytes], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
  const url = URL.createObjectURL(blob);
  const a = el('a', { href: url, download: nombre });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

// ----------------------------------------------------------------------------- eventos
function iniciar() {
  $('version').textContent = `Versión ${__VERSION__}`;
  const guardada = leerPreferencia('oficina');
  const radio = guardada && document.querySelector(`input[name=oficina][value="${guardada}"]`);
  if (radio) radio.checked = true;
  for (const r of document.querySelectorAll('input[name=oficina]')) {
    r.addEventListener('change', () => { guardarPreferencia('oficina', r.value); actualizar(); });
  }
  $('tipo').addEventListener('change', () => { estado.tipo = $('tipo').value; dibujarCampos(); actualizar(); });

  const zona = $('zona');
  // Evita que el navegador abra el archivo si se suelta fuera de la zona
  for (const ev of ['dragover', 'drop']) window.addEventListener(ev, e => e.preventDefault());
  zona.addEventListener('dragenter', e => { e.preventDefault(); zona.classList.add('encima'); });
  zona.addEventListener('dragover', e => { e.preventDefault(); zona.classList.add('encima'); });
  zona.addEventListener('dragleave', e => { if (!zona.contains(e.relatedTarget)) zona.classList.remove('encima'); });
  zona.addEventListener('drop', async e => {
    e.preventDefault();
    zona.classList.remove('encima');
    cargar(await archivosDeArrastre(e.dataTransfer));
  });
  for (const id of ['elegirArchivos', 'elegirCarpeta']) {
    $(id).addEventListener('change', e => { const fs = [...e.target.files]; e.target.value = ''; if (fs.length) cargar(fs); });
  }
  $('cambiarFoto').addEventListener('change', async e => {
    const fs = [...e.target.files]; e.target.value = '';
    const { imagenes } = await clasificar(fs);
    if (!imagenes.length) return;
    estado.imagenes = [imagenes[0]];
    await ponerFoto(imagenes[0]);
    actualizar();
  });
  $('quitarFoto').addEventListener('click', async () => { estado.imagenes = []; await ponerFoto(null); actualizar(); });
  $('generar').addEventListener('click', generar);
}

iniciar();
