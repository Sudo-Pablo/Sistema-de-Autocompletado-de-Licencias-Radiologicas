// Interfaz del navegador. Todo ocurre en este equipo: no hay servidor ni conexión a internet.
import * as pdfjsLib from 'pdfjs-dist/legacy/build/pdf.mjs';
import * as pdfjsWorker from 'pdfjs-dist/legacy/build/pdf.worker.mjs';
import ExcelJS from 'exceljs/dist/exceljs.min.js';
import JSZip from 'jszip';
import { abrirComprimido, EXT_COMPRIMIDO } from './comprimidos.js';
import { plantillas as PLANTILLAS_B64, mapeo as MAPEO, catalogo as CATALOGO, encabezadoBD as ENCABEZADO_BD } from 'recursos:datos';
import { registroDeLicencia } from './baseDatos.js';
import * as BD from './registroBD.js';
import { extraer, extraerDeOcr, advertencias, norm, sinTildes, esCuartoNivel, textoPdf } from './extractor.js';
import { sugerirTipo, NOMBRES_TIPO } from './tipoLicencia.js';
import { llenar, planificar, variables, tipoDesdePdf, buscarPlantilla, nombreArchivo, planFirmantes, planCodigo } from './llenador.js';
import { TRAMITES, tramiteDeSolicitud, leerLicenciaAnterior, avisosRenovacion, normalizarCodigo, codigoValido, practicasAmpliadas } from './renovacion.js';
import { sugerirPracticas, agrupar, valoresPorDefecto, requisitos, tecnicasDe, filaCatalogo, destinoPorDefecto,
  practicasDeFila, tecnicasDeFila, destinosDe, FILAS, DESTINOS, REQUISITOS, CAMPOS_FILA, esVacio, llevaTecnica, sugerirPorFormacion, requiereBulto, bultoDeSolicitud, TIPO_MANTENIMIENTO, mismoIsotopo } from './practicas.js';
import { cabeEnCelda } from './capacidad.js';
import { leerImagen } from './ocr.js';
import { dibujarVistaPrevia } from './vistaPrevia.js';
import { textoDePagina, caracteresUtiles, titulosDeTabla } from './textoPdf.js';
import { TIPOS_DOC, VIGENCIA_MESES, EXAMEN_EN_LUGAR_DE, analizarDocumento, listaDeControl, avisosDocumentos, vigencia, aDate, ddmmaaaa, titulosDatoSeguro,
  empleadorDeLaboral, institucionDeclarada, tituloTercerNivel } from './documentos.js';
import { REGLAS, PROVINCIAS, NOMBRES_PROVINCIAS, provinciaOficial, ciudadOficial, provinciaDeCiudad, fechaDdMmAaaa, generoOficial, tituloSegunGenero } from './campos.js';

// pdf.js corre en la misma página (sin "worker" aparte): funciona igual con doble clic (file://) que en la web,
// en Edge, Chrome, Firefox y Safari. Los PDF de GOB.EC son pequeños, así que no se nota.
globalThis.pdfjsWorker = pdfjsWorker;

const libs = { ExcelJS, JSZip };
const $ = id => document.getElementById(id);
const NOMBRES_PLANTILLAS = Object.keys(PLANTILLAS_B64);
import { EXT_IMAGEN, ACEPTA, FORMATOS_IMAGEN, LISTA_NO_ADMITIDOS, esLegible, avisoFormato } from './formatos.js';
const FOTO_LADO_MAX = 900; // px: de sobra para imprimir la foto de la licencia y el Excel queda liviano

const ETIQUETAS = {
  cedula: 'Cédula', nombres: 'Nombres', apellidos: 'Apellidos', titulo: 'Título obtenido (profesión)', especialidad: 'Especialidad',
  renovacion: 'N° de renovación', tipo_licencia: 'Tipo de licencia (según el PDF)', codigo: 'Código N°',
  tramite: 'Trámite', genero: 'Género', fecha_nacimiento: 'Fecha de nacimiento', nacionalidad: 'Nacionalidad',
  provincia: 'Provincia', ciudad: 'Ciudad', direccion: 'Dirección', telefono_convencional: 'Teléfono convencional',
  codigo_postal: 'Código postal', celular: 'Celular', correo: 'Correo electrónico personal', foto_archivo: 'Archivo de fotografía',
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
// columnas: clave -> [encabezado, regla de campos.js ('-' = texto libre)]
const LISTAS = {
  equipos: { titulo: 'Equipos generadores de radiación', columnas: { practica: ['Práctica'], tecnica: ['Técnica (equipo)'], energia: ['Energía / potencial máx.'], ma_maximo: ['mA máximo'] } },
  fuentes: { titulo: 'Fuentes radiactivas', columnas: { nombre: ['Fuente (radioisótopo)'], practica: ['Práctica'], actividad: ['Actividad máxima'] } },
  otras_instituciones: { titulo: 'Otras instituciones de trabajo', columnas: { razon_social: ['Nombre o razón social'], ruc: ['RUC', 'ruc'], practica: ['Práctica', 'practica_inst'], horas: ['Horas/semana', 'horas'] } },
};
// Orden en pantalla. Solo se muestran los campos que usa la plantilla del tipo elegido.
const SECCIONES = [
  { titulo: 'Datos personales', campos: ['cedula', 'nombres', 'apellidos', 'genero', 'fecha_nacimiento', 'provincia', 'ciudad', 'direccion', 'celular', 'correo'] },
  { titulo: 'Datos profesionales', campos: ['titulo', 'especialidad'] },
  { titulo: 'Institución de trabajo', campos: ['inst_razon_social'], listas: ['otras_instituciones'] },
  { titulo: 'Prácticas solicitadas', campos: ['renovacion'], practicas: true },
];
const OCULTOS = new Set(['codigo']); // no va en la licencia
const ANCHOS = new Set(['titulo', 'especialidad', 'inst_razon_social', 'direccion', 'correo', 'inst_direccion', 'funciones', 'tramite', 'descripcion_actualizacion']);

// tramite: 'primera' | 'renovacion' (lo elige el técnico en el menú inicial)
const estado = { tramite: null, datos: null, original: null, tipo: '1', foto: null, pdf: '', imagenes: [] };
const esRenovacion = () => estado.tramite === 'renovacion';
const cacheHojas = new Map(); // plantilla -> libro (solo lectura: plan de llenado y vista previa)

// ----------------------------------------------------------------------------- utilidades
const b64aBytes = b64 => { const s = atob(b64); const u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); return u; };
const leerBytes = f => (f.arrayBuffer ? f.arrayBuffer() : new Response(f).arrayBuffer()).then(b => new Uint8Array(b));
const textoValor = v => (v == null ? '' : v instanceof Date ? `${String(v.getUTCDate()).padStart(2, '0')}/${String(v.getUTCMonth() + 1).padStart(2, '0')}/${v.getUTCFullYear()}` : String(v));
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

/** Nombre para mostrar: con la carpeta o el .zip de donde salió. */
const conRuta = (f, ruta) => { Object.defineProperty(f, 'ruta', { value: ruta }); return f; };
const rutaDe = f => f.ruta || (f.webkitRelativePath ? f.webkitRelativePath.split('/').slice(1).join(' › ') : '') || f.name;

/** Separa PDF e imágenes; las imágenes y los PDF dentro de un .zip o .rar (también anidados) también cuentan. */
async function clasificar(archivos) {
  const pdfs = [], imagenes = [], salida = { archivos: [], avisos: [] }, fallidos = [];
  const esUtil = esLegible;
  for (const f of archivos) {
    if (f.name.startsWith('.') || f.name.startsWith('~$')) continue;
    if (esUtil(f.name)) salida.archivos.push(f);
    else if (EXT_COMPRIMIDO.test(f.name)) {
      // un comprimido que no se puede abrir (ruta demasiado larga, archivo dañado) no detiene el expediente: se avisa
      let bytes;
      try { bytes = await leerBytes(f); } catch (e) {
        const motivo = motivoNoAbre(e);
        fallidos.push({ nombre: rutaDe(f), motivo });
        salida.avisos.push(`«${rutaDe(f)}» no se pudo abrir: ${motivo}.`);
        continue;
      }
      await abrirComprimido(f, bytes, salida, { esUtil, conRuta, ruta: rutaDe(f) });
    }
    else {
      // Word, Excel, HEIC, .7z…: no se leen; se avisa cuáles (el resto del expediente se lee igual)
      const aviso = avisoFormato(f.name, rutaDe(f));
      if (aviso) salida.avisos.push(aviso);
    }
  }
  for (const f of salida.archivos) (/\.pdf$/i.test(f.name) ? pdfs : imagenes).push(f);
  return { pdfs, imagenes, avisos: salida.avisos, fallidos };
}

/** Motivo breve por el que el navegador no pudo abrir un archivo. */
function motivoNoAbre(e) {
  return e?.name === 'NotFoundError' || e?.name === 'NotReadableError'
    ? 'la ruta de la carpeta es demasiado larga para Windows (más de 260 caracteres) o el archivo ya no está; mueva el expediente a una carpeta más corta, p. ej. C:\\Expedientes'
    : `presenta un error al abrirlo (${e?.message || e})`;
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
    liberarUrl(url);
  }
}

/** Libera una URL «blob» más tarde: Safari la sigue usando un momento después de decodificar la imagen
 * (si se libera ya, anota «Failed to load resource» en la consola). */
function liberarUrl(url) { setTimeout(() => URL.revokeObjectURL(url), 10_000); }

async function ponerFoto(archivo) {
  // la foto anterior se libera después: la vista previa todavía la muestra hasta redibujarse (si se libera ya,
  // Safari/Brave anotan «Failed to load resource» en la consola)
  const vieja = estado.foto?.url;
  if (vieja) setTimeout(() => URL.revokeObjectURL(vieja), 30_000);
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
// ----------------------------------------------------------------------------- recepción visual de los archivos (paso 2)
const MAX_CHIPS = 60;
const tipoChip = n => (/\.pdf$/i.test(n) ? 'pdf' : EXT_IMAGEN.test(n) ? 'img' : EXT_COMPRIMIDO.test(n) ? 'zip' : avisoFormato(n) ? 'no' : '');
/** Muestra los archivos recibidos, uno a uno, con su tipo (los no admitidos tachados). */
function mostrarRecepcion(archivos) {
  const zona = $('zona');
  zona.classList.remove('listo', 'con-error');
  zona.classList.add('cargando');
  $('zonaProgreso').classList.remove('oculto');
  const lista = archivos.filter(f => tipoChip(f.name));
  const carpeta = archivos.find(f => f.webkitRelativePath)?.webkitRelativePath.split('/')[0];
  $('zpTitulo').textContent = carpeta ? `Recibiendo la carpeta «${carpeta}»…` : `Recibiendo ${lista.length === 1 ? 'el archivo' : 'los archivos'}…`;
  $('zpCuenta').textContent = `${lista.length} archivo(s)`;
  const items = lista.slice(0, MAX_CHIPS).map((f, i) => {
    const t = tipoChip(f.name);
    const li = el('li', { class: `t-${t}`, style: `--i:${i}`, title: t === 'no' ? avisoFormato(f.name, rutaDe(f)) : rutaDe(f) },
      el('span', { class: 'ext' }, (f.name.split('.').pop() || '?').toUpperCase().slice(0, 4)), el('span', {}, f.name));
    li.dataset.archivo = f.name;
    return li;
  });
  if (lista.length > MAX_CHIPS) items.push(el('li', { class: 'mas' }, `+${lista.length - MAX_CHIPS} más`));
  $('zpArchivos').replaceChildren(...items);
}
function terminarRecepcion(ok, texto) {
  const zona = $('zona');
  zona.classList.remove('cargando');
  zona.classList.toggle('listo', ok);
  zona.classList.toggle('con-error', !ok);
  $('zpTitulo').textContent = texto;
  if (ok) for (const li of $('zpArchivos').querySelectorAll('.t-zip')) li.classList.add('leido'); // su contenido ya se abrió
}
/** Marca como leído (✓) el archivo en la lista de recepción. */
function marcarLeido(f) {
  for (const li of $('zpArchivos').children) if (li.dataset.archivo === f.name) { li.classList.add('leido'); break; }
}

async function cargar(archivos) {
  if (!estado.tramite) return; // primero se elige el tipo de trámite en el menú inicial
  mensaje('estado', 'Leyendo el expediente…');
  mostrarRecepcion(archivos);
  try {
    const { pdfs, imagenes, avisos: avisosComprimidos, fallidos } = await clasificar(archivos);
    if (!pdfs.length) {
      if (imagenes.length && estado.datos) { await ponerFoto(elegirFoto(imagenes, estado.datos)); actualizar(); mensaje('estado', 'Fotografía actualizada.', 'ok'); return; }
      throw new Error(`No se encontró ningún PDF. Cargue el PDF de la solicitud de GOB.EC (y la foto), o la carpeta completa del expediente.${avisosComprimidos.length ? ` ${avisosComprimidos.join(' ')}` : ''}`);
    }
    // Si hay varios PDF se usa el que tiene datos de una solicitud de licencia
    let datos = null, pdf = null;
    for (const f of pdfs) {
      let d;
      try { d = await extraer(pdfjsLib, await leerBytes(f)); } catch { continue; }
      if (d.cedula || d.tipo_licencia) { datos = d; pdf = f; break; }
    }
    // ninguno tiene texto de solicitud: puede ser una solicitud escaneada (solo imagen); se lee con OCR
    let textoOcr = '';
    if (!datos) ({ datos, pdf, textoOcr } = await solicitudEscaneada(pdfs));
    if (!datos) throw new Error('No se encontró la solicitud de licencia de GOB.EC: ningún PDF tiene cédula ni tipo de licencia (tampoco leyendo sus imágenes con OCR).');
    estado.ultimosArchivos = archivos; // para volver a leerlos si el técnico cambia de tipo de trámite desde el aviso
    estado.datos = normalizar(datos);
    if (avisosComprimidos.length) estado.datos.ajustes = [...(estado.datos.ajustes || []), ...avisosComprimidos];
    estado.archivoSolicitud = pdf;
    estado.noAbiertos = fallidos;
    estado.solicitudOcr = !!textoOcr;
    if (textoOcr) estado.textoSolicitud = textoOcr;
    else try { estado.textoSolicitud = await textoPdf(pdfjsLib, await leerBytes(pdf)); } catch { estado.textoSolicitud = ''; }
    // ¿la solicitud es del tipo de trámite elegido? (si no, aviso que ofrece cambiar; no bloquea)
    estado.tramiteSolicitud = tramiteDeSolicitud(estado.datos, estado.textoSolicitud);
    estado.codigoSolicitud = estado.datos.codigo || '';
    estado.pdf = pdf.name + (pdfs.length > 1 ? `  (se usó este de ${pdfs.length} PDF)` : '');
    estado.imagenes = imagenes;
    // tipo de licencia: GOB.EC solo distingue Profesional/Auxiliar; el sistema sugiere el tipo con sus razones
    estado.tipoDetectado = tipoDesdePdf(datos);
    estado.tipoSugerido = sugerirTipo(estado.datos);
    estado.tipo = estado.tipoSugerido.tipo;
    estado.tipoManual = false;   // el técnico no ha cambiado el tipo a mano
    estado.tipoCambiado = null;  // cambio automático después de leer los documentos
    estado.codigoDeLicencia = estado.renovacionDeLicencia = false; // renovación: datos tomados de la última licencia
    $('tipo').value = estado.tipo;
    // las prácticas después del tipo: en Mantenimiento la licencia las escribe en un solo bloque
    // (sin los documentos del expediente anterior: todavía no se leyeron los de este)
    turnoDocs++;
    estado.documentos = [];
    estado.docsListo = false;
    iniciarPracticas(estado.datos);
    estado.original = structuredClone(estado.datos);
    const foto = elegirFoto(imagenes, datos);
    await ponerFoto(foto);
    // los demás archivos (certificados, título, etc.) se leen en segundo plano; el mismo archivo repetido (p. ej. también en un .zip) una sola vez
    const vistos = new Set();
    const otros = [...pdfs.filter(f => f !== pdf), ...imagenes.filter(f => f !== foto)].filter(f => {
      const k = `${f.name}|${f.size}`;
      if (vistos.has(k)) return false;
      vistos.add(k);
      return true;
    });
    analizarDocumentos(otros);
    $('archivoPdf').textContent = `PDF: ${estado.pdf}`;
    $('paso3').classList.remove('oculto');
    $('paso4').classList.remove('oculto');
    $('columnaDerecha').classList.remove('oculto');
    $('disposicion').classList.add('activa'); // recién ahora la página deja lugar a la columna derecha
    mensaje('estado', `Listo: ${[estado.datos.apellidos, estado.datos.nombres].filter(Boolean).join(' ') || 'solicitud leída'}. Revise los datos abajo.${avisosComprimidos.length ? ` Atención: ${avisosComprimidos.length} archivo(s) no se pudieron leer (formato no admitido o comprimido dañado): ${avisosComprimidos.join(' ')}` : ''}`, avisosComprimidos.length ? 'aviso' : 'ok');
    mensaje('estadoGenerar', '');
    dibujarCampos();
    actualizar();
    dibujarAvisoTramite();
    marcarLeido(pdf); if (foto) marcarLeido(foto);
    terminarRecepcion(true, `Expediente recibido: solicitud${foto ? ', fotografía' : ' (sin fotografía)'} y ${otros.length} documento(s) más${avisosComprimidos.length ? ` · ${avisosComprimidos.length} no se pudieron leer` : ''}. Los documentos se marcan ✓ a medida que se leen.`);
    $('paso3').scrollIntoView({ behavior: 'smooth', block: 'start' });
  } catch (e) {
    mensaje('estado', mensajeError(e), 'error');
    terminarRecepcion(false, 'No se pudo cargar el expediente: vea el mensaje de abajo.');
  }
}

/**
 * Solicitud escaneada: PDF sin texto (o con muy poco). Se prueban primero los que por el nombre parecen la solicitud
 * (017Y-… o 017Z-…, «solicitud») y se leen sus páginas con OCR. Sirve aunque el formato no sea exactamente el de GOB.EC: se usa
 * lo que se reconozca y el técnico completa el resto (aviso para verificar todo contra el PDF).
 */
async function solicitudEscaneada(pdfs) {
  const prioridad = f => (/017[a-z]-/i.test(f.name) ? 0 : /solicitud|formulario|request/i.test(f.name) ? 1 : 2);
  const candidatos = [...pdfs].sort((a, b) => prioridad(a) - prioridad(b)).slice(0, 3);
  for (const f of candidatos) {
    let tarea;
    try {
      tarea = pdfjsLib.getDocument({ data: await leerBytes(f), verbosity: 0, disableFontFace: true });
      const doc = await tarea.promise;
      const partes = [];
      for (let n = 1; n <= Math.min(doc.numPages, 8); n++) {
        const pagina = await doc.getPage(n);
        const t = await textoDePagina(pagina);
        if (caracteresUtiles(t) >= MIN_CARACTERES) partes.push(t);
        else {
          mensaje('estado', `La solicitud «${f.name}» parece escaneada: leyendo la imagen de la página ${n} de ${doc.numPages}…`);
          partes.push(`${t}\n${await ocrDePagina(pagina)}`);
        }
        pagina.cleanup();
      }
      const texto = partes.join('\n');
      const d = extraerDeOcr(texto, f.name);
      if (d.cedula || d.tipo_licencia || d.solicitud_no) {
        d.ajustes = [...(d.ajustes || []), `La solicitud «${f.name}» es una imagen (escaneada): sus datos se leyeron con OCR y pueden tener errores o faltar. Verifique TODOS los campos contra el PDF («Revisar documento» en la sección Documentos).`];
        return { datos: d, pdf: f, textoOcr: texto };
      }
    } catch { /* se prueba el siguiente */ } finally { tarea?.destroy(); }
  }
  return { datos: null, pdf: null, textoOcr: '' };
}

/** Mensaje de error comprensible; el de archivo no encontrado suele deberse a una ruta demasiado larga en Windows. */
function mensajeError(e) {
  if (e?.name === 'NotFoundError' || e?.name === 'NotReadableError') {
    return 'El navegador no pudo abrir el archivo. Suele pasar cuando la ruta completa (carpetas + nombre del archivo) supera los 260 caracteres que admite Windows. Opciones: mueva la carpeta del expediente a una ubicación más corta (por ejemplo, el Escritorio o C:\\Expedientes), acorte los nombres de las carpetas, o comprímala en un .zip (clic derecho › Enviar a › Carpeta comprimida) y cargue el .zip.';
  }
  return e?.message || String(e);
}

// ----------------------------------------------------------------------------- campos editables
/** Quita las tildes de todos los textos leídos (también dentro de las listas: equipos, fuentes, instituciones…). */
function sinTildesProfundo(x) {
  if (typeof x === 'string') return sinTildes(x);
  if (Array.isArray(x)) return x.map(sinTildesProfundo);
  if (x && typeof x === 'object' && Object.getPrototypeOf(x) === Object.prototype) {
    for (const k of Object.keys(x)) x[k] = sinTildesProfundo(x[k]);
  }
  return x;
}
/**
 * Arreglos al leer la solicitud: sin tildes (los campos no las llevan, decisión 2026-12-21), profesión según el género,
 * fecha dd/mm/aaaa y nombres oficiales de provincia/ciudad. Mayúsculas/minúsculas quedan como vienen de la solicitud.
 */
function normalizar(d) {
  sinTildesProfundo(d);
  for (const k of ['nombres', 'apellidos']) if (d[k]) d[k] = String(d[k]).replace(/\s+/g, ' ').trim();
  if (d.genero) d.genero = generoOficial(d.genero);
  // títulos en la forma del género del solicitante (LICENCIADO → LICENCIADA)
  const base = t => sinTildes(String(t || '').replace(/\s+/g, ' ').trim());
  const titulo = t => tituloSegunGenero(base(t), d.genero);
  // forma leída del PDF (sin ajustar al género), para rehacerla si el técnico cambia el género
  estado.basesTitulo = { titulo: base(d.titulo), especialidad: base(d.especialidad),
    tercer: (d.titulos_tercer_nivel || []).map(base), cuarto: (d.titulos_cuarto_nivel || []).map(base) };
  estado.generoTitulos = d.genero;
  if (d.titulo) d.titulo = titulo(d.titulo);
  // la solicitud solo trae títulos de cuarto nivel: la profesión NO es la especialidad; se busca en los documentos
  estado.profesionPendiente = !(d.titulos_tercer_nivel || []).length && !!(d.titulos_cuarto_nivel || []).length;
  estado.fuenteProfesion = '';
  if (estado.profesionPendiente || (d.titulo && esCuartoNivel(d.titulo))) { d.titulo = ''; estado.basesTitulo.titulo = ''; estado.profesionPendiente = true; }
  d.especialidad = titulo(d.especialidad);
  d.titulos_tercer_nivel = (d.titulos_tercer_nivel || []).map(titulo);
  d.titulos_cuarto_nivel = (d.titulos_cuarto_nivel || []).map(titulo);
  if (d.fecha_nacimiento) d.fecha_nacimiento = fechaDdMmAaaa(d.fecha_nacimiento);
  // primera vez: la solicitud no trae el número de renovación: primera emisión = 0 (como en las licencias emitidas); editable.
  // renovación: el número lo indica la solicitud («Número de renovación: N»); el código se conserva (p. ej. «C-2012»)
  if (esRenovacion()) {
    d.renovacion = String(d.renovacion ?? '').replace(/\D/g, '').slice(0, 2);
    d.codigo = normalizarCodigo(d.codigo);
  } else if (!String(d.renovacion ?? '').trim()) d.renovacion = '0';
  const prov = provinciaOficial(d.provincia) || (!d.provincia && provinciaDeCiudad(d.ciudad));
  if (prov) {
    d.provincia = prov;
    d.ciudad = ciudadOficial(prov, d.ciudad) || d.ciudad || '';
  }
  return d;
}

/**
 * Al cambiar el género se rehacen profesión y especialidad desde lo leído del PDF, salvo que el técnico las haya escrito a mano.
 * Las sugerencias de títulos también cambian de forma.
 */
function ajustarTitulosAlGenero(d) {
  const antes = estado.generoTitulos, b = estado.basesTitulo || {};
  const todas = [b.titulo, b.especialidad, ...(b.tercer || []), ...(b.cuarto || [])].filter(Boolean);
  for (const k of ['titulo', 'especialidad']) {
    const base = todas.find(t => tituloSegunGenero(t, antes) === d[k]);
    if (base) d[k] = tituloSegunGenero(base, d.genero); // escrito a mano: no se toca
  }
  d.titulos_tercer_nivel = (b.tercer || []).map(t => tituloSegunGenero(t, d.genero));
  d.titulos_cuarto_nivel = (b.cuarto || []).map(t => tituloSegunGenero(t, d.genero));
  estado.generoTitulos = d.genero;
  dibujarCampos();
}

/** Campos del PDF que usa el mapeo del tipo elegido. */
function camposUsados(tipo) {
  const mt = MAPEO.tipos[tipo];
  const usados = new Set(), listas = new Set(), filas = new Set();
  for (const c of mt.columnas || []) {
    for (const [, campo] of String(c.valor).matchAll(/\{([^{}]+)\}/g)) {
      const m = campo.match(/^(equipo|fuente|curso|institucion)(\d+)(?:_(.+))?$/);
      const f = campo.match(/^(gen|sel|abi)_[a-z]+$/);
      if (f) filas.add(f[1]);
      else if (campo === 'practicas') filas.add('todas');
      else if (campo === 'instituciones') { usados.add('inst_razon_social'); listas.add('otras_instituciones'); }
      else if (!m) usados.add(campo);
      else if (m[1] === 'equipo') listas.add('equipos');
      else if (m[1] === 'fuente') listas.add('fuentes');
      else if (m[1] === 'institucion') { usados.add('inst_razon_social'); if (+m[2] > 1) listas.add('otras_instituciones'); }
    }
  }
  usados.delete('tipo_corto');
  for (const k of OCULTOS) usados.delete(k);
  return { usados, listas, filas };
}

let idCampo = 0;
const botonRestablecer = alPulsar => el('button', { type: 'button', class: 'restablecer', title: 'Volver al valor leído de la solicitud',
  'aria-label': 'Restablecer el valor leído de la solicitud', onclick: alPulsar }, '↻');

/**
 * Un campo: entrada (o menú) + botón amarillo para restablecer + aviso naranja.
 * cont/orig: objeto con el valor actual y con el leído de la solicitud (null = fila nueva, sin restablecer).
 */
function crearCampo(k, cont, orig, { etiqueta, regla, opciones, compacto = false, alCambiar, aviso: avisoPropio, error: fnError, nota, maximo, multilinea, vacia = '— Elija —' } = {}) {
  const r = REGLAS[regla ?? k] || {};
  const fnAviso = avisoPropio || r.aviso;
  const id = `campo${++idCampo}`;
  let entrada;
  if (opciones) {
    entrada = el('select', { id, 'data-campo': k });
    const poner = () => {
      const ops = opciones().map(o => (Array.isArray(o) ? o : [o, o])); // [valor, texto]
      const v = cont[k] ?? '';
      const lista = [['', vacia], ...ops];
      if (v && !ops.some(o => o[0] === v)) lista.push([v, `${v} (según la solicitud)`]);
      entrada.replaceChildren(...lista.map(([val, txt]) => el('option', { value: val }, txt)));
      entrada.value = v;
    };
    entrada.poner = poner;
    poner();
    entrada.addEventListener('change', () => { cont[k] = entrada.value; alCambiar?.(); refrescar(); despues(actualizar); });
  } else {
    entrada = multilinea
      ? el('textarea', { id, 'data-campo': k, rows: multilinea, spellcheck: 'false', autocomplete: 'off' })
      : el('input', { id, 'data-campo': k, type: 'text', spellcheck: 'false', autocomplete: 'off', inputmode: r.teclado, placeholder: r.marcador, maxlength: r.max });
    entrada.value = sinTildes(cont[k] ?? '');
    // ningún campo admite tildes (la ñ sí): se quitan mientras se escribe o se pega (decisión 2026-12-21)
    const filtro = v => (r.filtro ? r.filtro(sinTildes(v)) : sinTildes(v));
    entrada.addEventListener('input', () => {
      {
        const pos = entrada.selectionStart ?? entrada.value.length;
        const nuevo = filtro(entrada.value);
        if (nuevo === null) entrada.value = cont[k] ?? '';                 // tecla rechazada (p. ej. más de 168 horas)
        else if (nuevo !== entrada.value) {
          const antes = filtro(entrada.value.slice(0, pos));
          entrada.value = nuevo;
          const c = Math.min(antes === null ? nuevo.length : antes.length, nuevo.length);
          try { entrada.setSelectionRange(c, c); } catch { /* sin cursor */ }
        }
      }
      cont[k] = entrada.value;
      alCambiar?.();
      refrescar();
      despues(actualizar);
    });
    // 'blur' y no 'change': Safari no avisa 'change' si el valor se reescribió mientras se tecleaba
    entrada.addEventListener('blur', () => {
      if (!r.alSalir) return;
      const final = r.alSalir(entrada.value);
      if (final === entrada.value) return;
      entrada.value = final;
      cont[k] = entrada.value;
      alCambiar?.();
      refrescar();
      despues(actualizar);
    });
  }
  const boton = botonRestablecer(() => {
    cont[k] = orig[k] ?? '';
    if (entrada.poner) entrada.poner(); else entrada.value = cont[k];
    alCambiar?.(true);
    refrescar();
    actualizar();
  });
  const aviso = el('small', { class: 'aviso-campo', 'aria-live': 'polite' });
  const error = el('small', { class: 'error-campo', 'aria-live': 'assertive' });
  const contador = maximo ? el('small', { class: 'contador' }) : null;
  const caja = el('div', { class: `campo${compacto ? ' compacto' : ''}` },
    nota ? el('p', { class: 'nota-campo', id: `${id}-nota` }, el('b', {}, 'Nota: '), nota) : null,
    compacto ? null : el('label', { for: id }, etiqueta),
    el('div', { class: 'control' }, entrada, boton),
    error, aviso, contador,
    !compacto && r.ayuda ? el('small', { class: 'ayuda-campo' }, r.ayuda) : null);
  if (nota) entrada.setAttribute('aria-describedby', `${id}-nota`); // los lectores de pantalla leen la nota con el campo
  if (compacto) entrada.setAttribute('aria-label', etiqueta);
  function refrescar() {
    const cambiado = !!orig && String(orig[k] ?? '') !== String(cont[k] ?? '');
    caja.classList.toggle('cambiado', cambiado);
    boton.hidden = !cambiado;
    const texto = fnAviso ? fnAviso(String(cont[k] ?? '')) : '';
    aviso.textContent = texto;
    caja.classList.toggle('con-aviso', !!texto);
    const err = fnError ? fnError(String(cont[k] ?? '')) : '';
    error.textContent = err;
    caja.classList.toggle('con-error', !!err);
    if (contador) {
      const n = String(cont[k] ?? '').length;
      contador.textContent = `${n} / ${maximo} caracteres`;
      contador.classList.toggle('excede', n > maximo);
    }
  }
  caja.refrescar = refrescar;
  caja.entrada = entrada;
  refrescar();
  return caja;
}

const etiquetaDe = k => ETIQUETAS[k] || k;

// Largo máximo por campo (mapeo.json → max_caracteres): por encima, el texto no se puede leer en la licencia impresa.
// Solo se controla en los campos que se imprimen (hoja FORMATO; lo calcula construir.js → en_formato).
const maximoDe = k => {
  const mt = MAPEO.tipos[estado.tipo];
  if (mt?.en_formato && !mt.en_formato.includes(k)) return undefined;
  return mt?.max_caracteres?.[k];
};
// Campos cuyo exceso de largo NO impide generar: la licencia se genera y el técnico ajusta el campo a mano en Excel.
const AJUSTE_MANUAL = new Set(['especialidad']);
const PARTES_NOMBRE = new Set(['apellidos', 'nombres']);
function errorLargo(k, v) {
  if (k === 'titulo' && !String(v ?? '').trim()) {
    return estado.docsListo === false && estado.profesionPendiente
      ? 'Falta la profesión (título de tercer nivel): la solicitud no la trae; se está buscando en los documentos…'
      : 'Falta la profesión (título de tercer nivel): no está en la solicitud ni en los documentos (título, SENESCYT, Dato Seguro). Es obligatorio registrarla.';
  }
  if (PARTES_NOMBRE.has(k)) { // el nombre de la licencia es «apellidos nombres»: el máximo es del conjunto
    const max = maximoDe('nombre_completo');
    const n = [estado.datos.apellidos, estado.datos.nombres].map(x => String(x ?? '').trim()).filter(Boolean).join(' ').length;
    return max && n > max ? `Nombre (apellidos y nombres): el texto es muy extenso para la licencia (${n} caracteres; máximo ${max}). Abrevie un segundo nombre o apellido si corresponde.` : '';
  }
  const max = maximoDe(k);
  if (!max || String(v).length <= max) return '';
  return k === 'especialidad'
    ? `La especialidad es muy extensa para la licencia (${String(v).length} caracteres; máximo ${max}). Se puede generar, pero luego hay que ajustar a mano en Excel las dimensiones de este campo (o abreviarla aquí).`
    : `${etiquetaDe(k)}: el texto es muy extenso para la licencia (${String(v).length} caracteres; máximo ${max}). Abrévielo.`;
}
/** Errores que impiden generar (en rojo). Los avisos naranjas no impiden nada. */
const bloqueos = () => [...new Set((estado.visibles || []).filter(k => !AJUSTE_MANUAL.has(k)).map(k => errorLargo(k, estado.datos[k] ?? '')).filter(Boolean))];
/** Campos que exceden el largo pero dejan generar: [{campo, error}]. */
const ajustesManuales = () => (estado.visibles || []).filter(k => AJUSTE_MANUAL.has(k))
  .map(k => ({ campo: k, error: errorLargo(k, estado.datos[k] ?? '') })).filter(x => x.error);

/** Botones con los títulos encontrados en la solicitud, para cambiar el elegido con un clic. */
function sugerencias(caja, titulos) {
  return el('div', { class: 'sugerencias' }, el('span', {}, 'En la solicitud:'), ...titulos.map(t => el('button', {
    type: 'button', class: 'sugerencia', title: 'Usar este título',
    onclick: () => { caja.entrada.value = t; caja.entrada.dispatchEvent(new Event('input', { bubbles: true })); },
  }, t)));
}

/** Provincia y ciudad: dos menús; la lista de ciudades depende de la provincia elegida. */
function camposProvinciaCiudad() {
  const d = estado.datos, o = estado.original;
  let cajaCiudad;
  const cajaProv = crearCampo('provincia', d, o, {
    etiqueta: etiquetaDe('provincia'), opciones: () => NOMBRES_PROVINCIAS, aviso: () => avisoProvincia(d),
    alCambiar: restablecido => {
      // al cambiar de provincia la ciudad se conserva solo si pertenece a la nueva provincia
      d.ciudad = restablecido ? (o.ciudad ?? '') : (ciudadOficial(d.provincia, d.ciudad) || '');
      cajaCiudad.entrada.poner();
      cajaCiudad.refrescar();
    },
  });
  cajaCiudad = crearCampo('ciudad', d, o, { etiqueta: etiquetaDe('ciudad'), opciones: () => PROVINCIAS[d.provincia] || [], aviso: () => avisoCiudad(d) });
  return [cajaProv, cajaCiudad];
}
const avisoProvincia = d => (!d.provincia ? 'Elija la provincia.' : !PROVINCIAS[d.provincia] ? 'No es una provincia del Ecuador: elíjala de la lista.' : '');
const avisoCiudad = d => (!d.ciudad ? 'Elija la ciudad.'
  : PROVINCIAS[d.provincia] && !PROVINCIAS[d.provincia].includes(d.ciudad) ? `No figura entre los cantones de ${d.provincia}: verifíquela.` : '');

function tablaLista(nombre) {
  const def = LISTAS[nombre];
  const d = estado.datos;
  d[nombre] = d[nombre] || [];
  const orig = estado.original?.[nombre] || [];
  const cols = Object.keys(def.columnas);
  const cuerpo = el('tbody');
  const dibujar = () => {
    cuerpo.replaceChildren(...d[nombre].map((fila, i) => el('tr', {},
      ...cols.map(c => el('td', {}, crearCampo(c, fila, fila._nueva ? null : orig[i] || null,
        { etiqueta: def.columnas[c][0], regla: def.columnas[c][1] || '-', compacto: true }))),
      el('td', {}, el('button', { type: 'button', class: 'enlace', title: 'Quitar esta fila', onclick: () => { d[nombre].splice(i, 1); dibujar(); actualizar(); } }, 'Quitar')))));
  };
  dibujar();
  return el('div', { class: 'lista', 'data-lista': nombre },
    el('h4', {}, def.titulo),
    el('table', {}, el('thead', {}, el('tr', {}, ...cols.map(c => el('th', {}, def.columnas[c][0])), el('th'))), cuerpo),
    d[nombre].length ? null : el('p', { class: 'vacia' }, 'La solicitud no declara ninguna.'),
    el('button', { type: 'button', class: 'enlace', onclick: () => {
      const nueva = Object.fromEntries(cols.map(c => [c, '']));
      Object.defineProperty(nueva, '_nueva', { value: true }); // no se exporta al Excel
      d[nombre].push(nueva); dibujar(); actualizar();
    } }, '+ Agregar fila'));
}

// ----------------------------------------------------------------------------- prácticas (catálogo oficial)
// Lo que escribe el solicitante en GOB.EC es libre: el sistema SUGIERE prácticas del catálogo y el técnico/revisor decide.
let idAsignada = 0;
function iniciarPracticas(d) {
  const { asignadas, sinReconocer } = sugerirPracticas(CATALOGO, d);
  estado.practicasPorFormacion = null;
  d.practicas_asignadas = conFila(asignadas.length ? asignadas : sugerenciaPorFormacion(d));
  d.practicas_sin_reconocer = sinReconocer;
  d.filas_licencia = {};
  recalcularFilas(d);
}
/** Fila de cada práctica sugerida (si el catálogo admite varias, la que corresponda a lo declarado). */
function conFila(asignadas) {
  return asignadas.flatMap(a => {
    let destino = a.destino;
    if (!destino && a.practica) { // práctica con técnicas de varias filas: la que corresponda a lo declarado
      const filas = new Set(tecnicasDe(CATALOGO, a.practica).flatMap(r => destinosDe(r.destino)));
      const pide = (a.origen || []).find(x => x.pide)?.pide || ((a.origen || []).some(x => x.lista === 'equipos') ? ['gen'] : ['sel', 'abi']);
      const ok = pide.filter(x => filas.has(x));
      destino = ok.includes('sel') && ok.includes('abi') && !ok.includes('gen') ? 'sel+abi' : ok[0] || '';
    }
    // «Fuentes selladas y abiertas»: una entrada en cada fila
    return (destino === 'sel+abi' ? ['sel', 'abi'] : [destino]).map(x => ({ ...a, destino: x, id: ++idAsignada }));
  });
}
/**
 * La solicitud no declara prácticas reconocibles: se sugieren por la formación del solicitante (especialidad, títulos y,
 * cuando ya se leyeron los documentos, la profesión de los documentos) y por las prácticas que nombran los correos.
 */
function sugerenciaPorFormacion(d) {
  const formacion = [
    ...(d.especialidad ? [{ texto: d.especialidad, etiqueta: `Especialidad: ${d.especialidad}` }] : []),
    ...(d.titulos_cuarto_nivel || []).filter(t => t !== d.especialidad).map(t => ({ texto: t, etiqueta: `Título: ${t}` })),
    ...[d.titulo, ...(d.titulos_tercer_nivel || [])].filter(Boolean).filter((t, i, l) => l.indexOf(t) === i).map(t => ({ texto: t, etiqueta: `Profesión: ${t}` })),
  ];
  const correos = (estado.documentos || []).filter(x => !['foto', 'solicitud'].includes(x.tipo) && x.texto)
    .map(c => ({ texto: c.texto, etiqueta: `${c.tipo === 'correo' ? 'Correo' : 'Documento'} «${c.nombre}»`, fuentes: /\b(Cs|Co|Am|Ir|Sr|Kr|Ra|Se|Tc|I|F|Ga|Lu|Y|Ni|Cf)\s*-\s*\d{1,3}\b/.test(c.texto || '') }));
  const res = sugerirPorFormacion(CATALOGO, formacion, correos);
  // Mantenimiento sin prácticas declaradas: «Instalación y mantenimiento» para lo que nombran sus documentos
  if (String(estado.tipo) === TIPO_MANTENIMIENTO && !res.some(a => /instalacion y mantenimiento/.test(norm(a.practica)))) {
    const docs = correos.map(c => norm(c.texto)).join(' ');
    const fila = t => CATALOGO.find(r => /instalacion y mantenimiento/.test(norm(r.practica)) && norm(r.tecnica).includes(t));
    const etiqueta = 'Tipo de licencia: Mantenimiento';
    if (/rayos x|\brx\b|tomograf|mamograf|fluorosc|panoramic|periapical|arco en c|angiograf/.test(docs) || !correos.length) {
      const r = fila('generadores'); if (r) res.unshift({ practica: r.practica, tecnica: r.tecnica, destino: '', origen: [{ lista: 'formacion', i: 0, etiqueta, pide: ['gen'] }] });
    }
    if (/fuente(s)? radiactiva|\b(cs|co|am|ir|sr)-\d{2,3}\b/.test(docs)) {
      const r = fila('fuentes'); if (r) res.push({ practica: r.practica, tecnica: r.tecnica, destino: '', origen: [{ lista: 'formacion', i: 0, etiqueta, pide: ['sel', 'abi'] }] });
    }
    for (const a of res) if (!a.destino) a.destino = destinoPorDefecto(CATALOGO, a.practica, a.tecnica);
  }
  estado.practicasPorFormacion = res.length ? res.map(a => `${a.practica} (${a.origen.map(o => o.etiqueta).join('; ')})`) : null;
  return res;
}
/** Después de leer los documentos: si sigue sin prácticas y el técnico no agregó ninguna, se vuelve a sugerir con lo leído. */
function practicasConDocumentos() {
  const d = estado.datos;
  if ((d.practicas_asignadas || []).length || (estado.original?.practicas_asignadas || []).length) return;
  const nuevas = conFila(sugerenciaPorFormacion(d));
  if (!nuevas.length) return;
  d.practicas_asignadas = nuevas;
  recalcularFilas(d);
  estado.original.practicas_asignadas = structuredClone(d.practicas_asignadas);
  estado.original.filas_licencia = structuredClone(d.filas_licencia);
  redibujarPracticas?.();
  dibujarListaControl();
}

/** Valores de cada fila: los del catálogo, salvo lo que el técnico haya escrito a mano. */
/** Celda de la licencia impresa donde va un campo (tamaño y fuente; ver construir.js). */
const celdaDe = k => MAPEO.tipos[estado.tipo]?.celdas_formato?.[k];
function recalcularFilas(d) {
  const cabe = (f, texto) => { const r = cabeEnCelda(texto, celdaDe(`${f}_practica`)); return !r || r.cabe; };
  const grupos = agrupar(CATALOGO, d.practicas_asignadas, d);
  const def = valoresPorDefecto(grupos, estado.tipo, { cabe, tecnicasAparte: f => camposDeFila(f).includes('tecnicas'), bulto: bultoDeSolicitud(estado.textoSolicitud) });
  for (const [f, valores] of Object.entries(def)) {
    const cur = d.filas_licencia[f] = d.filas_licencia[f] || {};
    const ant = cur._def || {};
    for (const [c, v] of Object.entries(valores)) if (cur[c] === undefined || cur[c] === (ant[c] ?? '')) cur[c] = v;
    cur.practica = valores.practica; // la práctica sale siempre de los menús (no se escribe a mano)
    // sin transporte ni importación no hay tipo de bulto (XXXXXXXX); sin radioisótopo en la matriz, tampoco radioisótopo
    if (f !== 'todas' && !grupos[f]?.some(p => requiereBulto(p.practica))) cur.bulto = '';
    if (f !== 'todas' && grupos[f]?.length && grupos[f].every(p => p.sinIsotopo)) cur.radioisotopo = '';
    cur._def = valores;
  }
}

const reglaFila = (f, c) => (c === 'practica' ? 'lic_practica' : c === 'energia' ? 'lic_energia' : c === 'ma' ? 'lic_ma' : 'lic_texto');
const ROTULOS_FILA = { practica: 'Práctica (una por línea)', tecnicas: 'Técnicas (una línea por práctica)', energia: 'Potencial / energía máxima', ma: 'mA máximo',
  radioisotopo: 'Radioisótopo con su rango (uno o varios por práctica)', actividad: 'Actividad máxima', bulto: 'Tipo de bulto / categoría de bulto' };
const FALTA_FILA = { tecnicas: 'Faltan las técnicas: escríbalas o elija la técnica en el menú de la práctica.', radioisotopo: 'Falta el radioisótopo: la solicitud no lo declara y la técnica admite varios. Escríbalo (vea abajo los de la matriz).',
  bulto: 'Falta el tipo de bulto / categoría de bulto: la solicitud no lo indica. Escríbalo (lo exige la práctica de transporte o importación).' };
/**
 * Columnas de cada fila de prácticas que tiene la plantilla del tipo elegido, además de la práctica (según mapeo.json):
 * Profesional A y Auxiliar B: técnicas y, en fuentes, radioisótopo; Mantenimiento: solo técnicas (sin radioisótopo desde 2026-12-29); OSR: radioisótopo y bulto.
 */
function camposDeFila(f, tipo = estado.tipo) {
  const usados = new Set();
  for (const c of MAPEO.tipos[tipo]?.columnas || []) for (const [, x] of String(c.valor).matchAll(/\{([^{}]+)\}/g)) usados.add(x);
  return CAMPOS_FILA[f].slice(1).filter(c => usados.has(`${f}_${c}`));
}
/** ¿La plantilla tiene columna «TÉCNICAS» aparte? (la práctica va sola y sus técnicas en esa columna) */
const tecnicasAparte = (tipo = estado.tipo) => ['gen', 'sel', 'abi'].some(f => camposDeFila(f, tipo).includes('tecnicas'));
const nombreDestino = dest => (DESTINOS[dest] || 'sin fila elegida').replace(/ \(.*\)$/, '');
const lineasDe = v => Math.max(1, String(v ?? '').split('\n').length);

/**
 * Renovación: prácticas o técnicas que no estaban en la última licencia emitida (el usuario las agrega en esta renovación,
 * sin ampliación previa). Se muestran en el paso 4, junto a lo que se va a llenar, y como aviso.
 */
function dibujarAmpliacion(avisos) {
  const caja = $('ampliacion');
  const lic = esRenovacion() && estado.docsListo ? licenciaAnterior() : null;
  const nuevas = lic ? practicasAmpliadas(estado.datos?.practicas_asignadas, lic.doc.texto, llevaTecnica) : [];
  const texto = x => (x.que === 'practica' ? `la práctica «${x.practica}»` : `la técnica «${x.tecnica}» de «${x.practica}»`);
  for (const x of nuevas) avisos.push(`Renovación: ${texto(x)} fue aumentada en comparación con la última licencia emitida para este solicitante («${lic.doc.nombre}»). Verifique que la solicite.`);
  caja.classList.toggle('oculto', !nuevas.length);
  caja.replaceChildren(...(nuevas.length ? [el('b', {}, 'Aumentado en esta renovación respecto a la última licencia emitida:'),
    el('ul', {}, ...nuevas.map(x => el('li', {}, `${x.que === 'practica' ? 'Práctica' : 'Técnica'}: ${x.que === 'practica' ? x.practica : `${x.tecnica} (${x.practica})`}`)))] : []));
}

/** Práctica sin fila: la matriz no dice si sus fuentes son selladas, abiertas o ambas (p. ej. Importación y comercialización – Para fuentes). */
function sinFilaTexto(a) {
  const nombre = `«${a.practica}${a.tecnica ? ` – ${a.tecnica}` : ''}»`;
  return /fuente/i.test(`${a.tecnica} ${a.practica}`) || /importacion/.test(norm(a.practica))
    ? `${nombre} puede ser con fuentes selladas, abiertas o ambas: elija con los botones según lo que solicita el usuario: solo selladas, solo abiertas o las dos.`
    : `${nombre}: la matriz no indica en qué fila de la licencia va: elíjala.`;
}

/** Avisos naranjas de la sección de prácticas (no impiden generar). */
function avisosPracticas(filasVis) {
  const d = estado.datos, res = [];
  const asignadas = d.practicas_asignadas || [];
  for (const e of d.practicas_sin_reconocer || []) res.push(`no se reconoció en el catálogo «${e}»: asígnelo a mano si corresponde.`);
  if (estado.practicasPorFormacion && asignadas.length) res.push(`la solicitud no declara prácticas reconocibles: se sugirió por la formación del solicitante o por lo que dicen sus documentos: ${estado.practicasPorFormacion.join(' · ')}. Verifique.`);
  if (!asignadas.length) res.push('no hay prácticas asignadas: las filas de prácticas quedarán como en la plantilla (XXXXXXXX). Agréguelas si corresponde.');
  for (const a of asignadas) {
    if (!a.practica) { res.push('hay una línea sin práctica elegida: elíjala en el menú o quítela.'); continue; }
    if (!a.destino) res.push(sinFilaTexto(a));
    for (const o of a.origen || []) {
      const declarado = o.lista === 'fuentes' ? 'fuente' : 'equipo generador';
      if ((o.lista === 'fuentes' && a.destino === 'gen') || (o.lista === 'equipos' && ['sel', 'abi', 'sel+abi'].includes(a.destino))) {
        res.push(`«${o.etiqueta}» se declaró como ${declarado}, pero en el catálogo corresponde a «${nombreDestino(a.destino)}».`);
      }
    }
  }
  const grupoFilas = agrupar(CATALOGO, asignadas, d);
  // práctica sin técnica elegida: van todas sus técnicas de esa fila (se avisa para revisar la vista previa)
  for (const f of ['gen', 'sel', 'abi']) {
    if (!filasVis.has(f)) continue;
    for (const p of grupoFilas[f] || []) {
      if (!p.tecnicas.length && (p.tecnicasFila || []).length > 1 && (camposDeFila(f).includes('tecnicas') || f !== 'gen' || estado.tipo === '4')) {
        res.push(`${FILAS[f]}: no se eligió técnica para «${p.practica}», así que se agregaron sus ${p.tecnicasFila.length} técnicas (${p.tecnicasFila.join(', ')}). Elija solo las que solicita y revise la vista previa para verificar que el texto no se corte.`);
      }
    }
  }
  for (const f of ['gen', 'sel', 'abi']) {
    const fila = d.filas_licencia?.[f];
    if (!filasVis.has(f) || !fila?.practica) continue;
    // técnicas, radioisótopos y actividades: una línea por práctica; kV y mA: un solo valor (el mayor), salvo en Mantenimiento (un bloque)
    const n = estado.tipo === '4' ? 1 : new Set(asignadas.filter(a => a.destino === f && a.practica).map(a => a.practica)).size;
    // ¿cabe el texto de la práctica (y de sus técnicas) en su celda del formato?
    const aparte = camposDeFila(f).includes('tecnicas');
    for (const c of ['practica', ...(aparte ? ['tecnicas'] : [])]) {
      const r = cabeEnCelda(fila[c], celdaDe(`${f}_${c}`));
      if (r && !r.cabe) {
        res.push(`${FILAS[f]}: el texto de «${c === 'practica' ? 'Práctica' : 'Técnicas'}» ocupa unas ${r.lineas} líneas y en el formato caben unas ${r.caben}. `
          + (aparte ? 'Puede acortar las técnicas (elija solo las que solicita) o ajustar la celda en Excel.'
            : estado.tipo === '4' ? 'Ya se usan las abreviaturas de las prácticas: revise la vista previa y, si hace falta, ajuste la celda en Excel.'
              : 'Puede quitar la técnica de alguna práctica (casillas «Técnica en la licencia») o ajustar la celda en Excel.'));
      }
    }
    const ps = grupoFilas[f] || [];
    for (const c of camposDeFila(f)) {
      if (c === 'bulto' && !ps.some(p => requiereBulto(p.practica))) continue; // sin transporte ni importación: XXXXXXXX
      if (c === 'radioisotopo' && ps.length && ps.every(p => p.sinIsotopo)) continue; // la técnica no lleva radioisótopo
      if (c === 'radioisotopo' && ps.length && estado.tipo !== TIPO_MANTENIMIENTO) { // un menú por práctica: lo que falta en cada una
        const ls = String(fila[c] ?? '').split('\n');
        ps.forEach((p, i) => { if (!p.sinIsotopo && !String(ls[i] ?? '').trim()) res.push(`${FILAS[f]}: falta «${ROTULOS_FILA[c]}» de «${p.practica}»: elíjalo en el menú (puede marcar varios).`); });
        continue;
      }
      const v = String(fila[c] ?? '').trim();
      if (!v) res.push(`${FILAS[f]}: ${c === 'bulto' ? FALTA_FILA.bulto.replace(/^F/, 'f') : `falta «${ROTULOS_FILA[c]}»: escríbalo.`}`);
      else if (n > 1 && !['energia', 'ma', 'bulto'].includes(c) && lineasDe(v) !== n) res.push(`${FILAS[f]}: hay ${n} prácticas pero ${lineasDe(v)} línea(s) en «${ROTULOS_FILA[c]}»: escriba un valor por práctica, en el mismo orden.`);
    }
  }
  return res;
}

/** Radioisótopos y actividades que menciona un texto libre (p. ej. un correo de aclaración): «Cs-137, Am-241/Be · 8 mCi, 40 mCi». */
function pistasCorreo(texto) {
  const t = String(texto || '');
  const iso = [...new Set([...t.matchAll(/\b([A-Z][a-z]?)\s*[-–]\s*(\d{1,3})(\s*\/\s*Be)?\b(?!\s*[-/]\s*\d)/g)]
    .filter(m => /^(Cs|Co|Am|Ir|Sr|Kr|Ra|Se|Tc|I|F|Ga|Lu|Y|Ni|Fe|Cd|Ba|Na|Cf|Pu|Pm|Tl|Ge|Bi|Po|C|H|Sm|Ra|U|Th|Yb|Cr|Mo|In|Xe|Rb)$/.test(m[1]))
    .map(m => `${m[1]}-${m[2]}${m[3] ? '/Be' : ''}`))];
  const act = [...new Set([...t.matchAll(/\b(\d+(?:[.,]\d+)?)\s*(mCi|Ci|µCi|uCi|GBq|MBq|TBq|kBq)\b/g)].map(m => `${m[1]} ${m[2]}`))];
  return [iso.join(', '), act.join(', ')].filter(Boolean).join(' · ');
}

/** Fuentes que declaró el solicitante para una práctica («Cs-137: 30 mCi»). */
function declaradosDe(p) {
  const d = estado.datos, limpio = v => String(v ?? '').trim();
  return (p.origen || []).filter(x => x.lista === 'fuentes').map(x => (dd => dd && [dd.nombre, dd.actividad].map(limpio).filter(Boolean).join(': '))(d.fuentes?.[x.i])).filter(Boolean);
}

/** Radioisótopos (con su rango de actividad) que admite la matriz para las técnicas de la práctica: [{valor, iso}]. */
function opcionesRadioisotopo(p) {
  const vistos = new Set();
  return (p.isotoposMatriz || []).map(x => ({ valor: sinTildes(`${x.isotopo}${x.actividad ? `: ${x.actividad}` : ''}`), iso: x.isotopo }))
    .filter(o => !vistos.has(norm(o.valor)) && vistos.add(norm(o.valor)));
}

/**
 * Radioisótopo de una fila de fuentes (selladas o abiertas): por cada práctica, un menú desplegable con los radioisótopos
 * que la matriz admite para su técnica, con su rango; se pueden marcar varios por práctica. Si la matriz no da valores para
 * la práctica, un campo de texto. Se guarda en cur.radioisotopo: una línea por práctica (en el orden de la licencia),
 * varios en la misma línea separados por «; ». Lo que no está en el menú (declarado por el solicitante y ausente de la
 * matriz) aparece marcado al final, para que el técnico decida si lo deja.
 */
function campoRadioisotopo(f, cur, ps, cambio) {
  const def = cur._def || {};
  const lineas = () => String(cur.radioisotopo ?? '').split('\n');
  const poner = (i, valor) => {
    const ls = lineas();
    while (ls.length < ps.length) ls.push('');
    ls[i] = valor;
    cur.radioisotopo = ls.map(x => x.trim()).join('\n').replace(/\n+$/, '');
    refrescar();
    despues(actualizar);
  };
  const boton = botonRestablecer(() => { cur.radioisotopo = def.radioisotopo ?? ''; cambio(); });
  boton.title = 'Volver a lo sugerido (lo declarado en la solicitud con el rango de la matriz)';
  const refrescos = [];
  const partes = ps.map((p, i) => {
    const nombre = el('span', { class: 'radio-practica-nombre' }, p.practica);
    if (p.sinIsotopo) return el('div', { class: 'radio-practica' }, nombre, el('small', { class: 'ayuda-campo' }, 'Su técnica no lleva radioisótopo.'));
    const ops = opcionesRadioisotopo(p);
    const aviso = el('small', { class: 'aviso-campo' });
    if (!ops.length) { // la matriz no da radioisótopos para esta práctica: texto libre
      const entrada = el('input', { type: 'text', spellcheck: 'false', autocomplete: 'off', 'aria-label': `Radioisótopo de ${p.practica}`, ...(i ? {} : { 'data-campo': 'radioisotopo' }) });
      entrada.value = sinTildes(lineas()[i] ?? '');
      entrada.addEventListener('input', () => { entrada.value = sinTildes(entrada.value).replace(/\n/g, ' '); poner(i, entrada.value); });
      refrescos.push(() => { aviso.textContent = entrada.value.trim() ? '' : 'La matriz no da radioisótopos para esta técnica: escríbalo.'; });
      return el('div', { class: 'radio-practica' }, nombre, entrada, aviso);
    }
    // elegidos: los de la línea de esta práctica; los que coinciden con una opción (mismo radioisótopo) la marcan
    const elegidos = new Set(), extras = [];
    for (const item of (lineas()[i] ?? '').split(/\s*;\s*/).map(x => x.trim()).filter(Boolean)) {
      const k = ops.findIndex(o => norm(o.valor) === norm(item)) >= 0 ? ops.findIndex(o => norm(o.valor) === norm(item))
        : ops.findIndex((o, j) => !elegidos.has(j) && mismoIsotopo(item.split(':')[0], o.iso));
      if (k >= 0) elegidos.add(k); else extras.push({ valor: item, marcado: true });
    }
    const resumen = el('summary', { class: 'iso-resumen', ...(i ? {} : { 'data-campo': 'radioisotopo' }) });
    const guardar = () => poner(i, [...ops.filter((o, j) => elegidos.has(j)).map(o => o.valor), ...extras.filter(x => x.marcado).map(x => x.valor)].join('; '));
    const opcion = (texto, marcado, alCambiar, clase = '') => el('label', { class: `iso-opcion${clase}` },
      el('input', { type: 'checkbox', ...(marcado ? { checked: '' } : {}), onchange: e => { alCambiar(e.target.checked); guardar(); } }), ` ${texto}`);
    const menu = el('details', { class: 'iso-menu' }, resumen,
      el('div', { class: 'iso-opciones', role: 'group', 'aria-label': `Radioisótopos de ${p.practica}` },
        ...ops.map((o, j) => opcion(o.valor, elegidos.has(j), v => (v ? elegidos.add(j) : elegidos.delete(j)))),
        ...extras.map(x => opcion(`${x.valor} (declarado; no está en la matriz para esta técnica)`, true, v => { x.marcado = v; }, ' fuera-matriz'))));
    refrescos.push(() => {
      const sel = [...ops.filter((o, j) => elegidos.has(j)).map(o => o.valor), ...extras.filter(x => x.marcado).map(x => x.valor)];
      resumen.textContent = sel.length ? sel.join(' · ') : '— Elija uno o varios —';
      resumen.classList.toggle('vacio', !sel.length);
      aviso.textContent = sel.length ? '' : 'Falta: elija uno o varios radioisótopos.';
    });
    return el('div', { class: 'radio-practica' }, nombre, menu, aviso);
  });
  const caja = el('div', { class: 'campo ancho campo-radioisotopo' },
    el('div', { class: 'control' }, el('label', {}, ROTULOS_FILA.radioisotopo), boton),
    el('small', { class: 'ayuda-campo' }, 'Despliegue el menú de cada práctica y marque los radioisótopos que solicita; los valores son los que admite la matriz para su técnica, con su rango de actividad.'),
    ...partes);
  caja.dataset.fila = f;
  function refrescar() {
    for (const r of refrescos) r();
    const cambiado = String(def.radioisotopo ?? '') !== String(cur.radioisotopo ?? '');
    caja.classList.toggle('cambiado', cambiado);
    boton.hidden = !cambiado;
    caja.classList.toggle('con-aviso', partes.some(x => x.querySelector('.aviso-campo')?.textContent));
  }
  refrescar();
  return caja;
}
// los menús de selección múltiple se cierran al hacer clic fuera de ellos o con Escape
document.addEventListener('click', e => { for (const d of document.querySelectorAll('details.iso-menu[open]')) if (!d.contains(e.target)) d.open = false; });
document.addEventListener('keydown', e => { if (e.key === 'Escape') for (const d of document.querySelectorAll('details.iso-menu[open]')) { d.open = false; d.querySelector('summary')?.focus(); } });

let redibujarPracticas = null;
function panelPracticas(filasVis) {
  const caja = el('div', { class: 'practicas' });
  const dibujar = redibujarPracticas = () => caja.replaceChildren(...contenidoPracticas(filasVis, () => { recalcularFilas(estado.datos); dibujar(); dibujarListaControl(); despues(actualizar); }));
  dibujar();
  return caja;
}

function contenidoPracticas(filasVis, cambio) {
  const d = estado.datos, o = estado.original || {};
  const asignadas = d.practicas_asignadas = d.practicas_asignadas || [];
  const grupos = agrupar(CATALOGO, asignadas, d);
  const res = [];

  // 1) Lo declarado (solo referencia)
  const decl = [
    ...(d.equipos || []).map((e, i) => ({ lista: 'equipos', i, como: 'Equipo generador', texto: [e.practica, e.tecnica], valores: [e.energia, e.ma_maximo && `${e.ma_maximo} mA`.replace(/mA mA$/i, 'mA')] })),
    ...(d.fuentes || []).map((f, i) => ({ lista: 'fuentes', i, como: `Fuente${f.tipo_de_fuente ? ` (${f.tipo_de_fuente.toLowerCase()})` : ''}`, texto: [f.nombre, f.practica], valores: [f.actividad] })),
  ].filter(x => x.texto.some(t => !esVacio(t))); // "NA", "N/A", "0"…: no declaró nada
  const limpio = v => String(v ?? '').trim();
  const asignadoA = (lista, i) => asignadas.filter(a => a.origen?.some(x => x.lista === lista && x.i === i))
    .map(a => `${a.practica}${a.tecnica ? ` – ${a.tecnica}` : ''} → ${nombreDestino(a.destino)}`);
  // licencias que no imprimen valores (Especialista: solo el nombre de la práctica; Profesional A y Auxiliar B:
  // práctica, técnicas y radioisótopo; Mantenimiento: práctica y técnicas; sin kV, mA ni actividad): no se muestran ni se piden
  const VALORES = ['energia', 'ma', 'radioisotopo', 'actividad'];
  const conValores = ['gen', 'sel', 'abi'].some(f => filasVis.has(f) && camposDeFila(f).some(c => VALORES.includes(c)));
  res.push(el('h4', {}, 'Lo que declaró el solicitante'),
    el('p', { class: 'ayuda-campo' }, 'Texto libre de GOB.EC: solo sirve de referencia. Lo que va en la licencia se decide abajo.'),
    decl.length ? el('table', { class: 'declarado' },
      el('thead', {}, el('tr', {}, ...['Declarado como', 'Práctica / técnica / nombre', ...(conValores ? ['Valores'] : []), 'Sugerencia del sistema'].map(t => el('th', {}, t)))),
      el('tbody', {}, ...decl.map(x => {
        const sug = asignadoA(x.lista, x.i);
        return el('tr', {}, el('td', {}, `${x.como} ${x.i + 1}`), el('td', {}, x.texto.filter(t => !esVacio(t)).map(limpio).join(' · ') || '—'),
          conValores ? el('td', {}, x.valores.filter(t => !esVacio(t)).map(limpio).join(' / ') || '—') : null,
          el('td', { class: sug.length ? '' : 'sin-sugerencia' }, sug.length ? sug.join('; ') : 'Sin coincidencia en el catálogo'));
      }))) : el('p', { class: 'vacia' }, 'La solicitud no declara equipos ni fuentes.'));

  // 2) Así quedará en la licencia: por fila, menús de práctica y técnica del catálogo (no se escribe texto libre)
  const bloques = [];
  const nuevaEntrada = f => ({ practica: '', tecnica: '', destino: f === 'todas' ? '' : f, origen: [], id: ++idAsignada });
  for (const f of ['gen', 'sel', 'abi', 'todas']) {
    if (!filasVis.has(f)) continue;
    const cur = d.filas_licencia[f] = d.filas_licencia[f] || {};
    const campos = f === 'todas' ? [] : camposDeFila(f);
    const entradas = asignadas.filter(a => (f === 'todas' ? destinosDe(a.destino).length || (!a.destino && !a.practica) : destinosDe(a.destino).includes(f)));
    const lineas = entradas.map(a => {
      const origA = (o.practicas_asignadas || []).find(x => x.id === a.id) || null;
      const tecnica = crearCampo('tecnica', a, origA, { etiqueta: 'Técnica', compacto: true, vacia: a.practica ? '— Todas / sin precisar —' : '— Elija primero la práctica —',
        opciones: () => (a.practica ? tecnicasDeFila(CATALOGO, a.practica, f) : []),
        alCambiar: () => { if (f === 'todas') a.destino = destinoPorDefecto(CATALOGO, a.practica, a.tecnica) || a.destino; cambio(); } });
      tecnica.entrada.disabled = !a.practica;
      const cat = filaCatalogo(CATALOGO, a.practica, a.tecnica);
      return el('tr', {},
        el('td', {}, crearCampo('practica', a, origA, { etiqueta: 'Práctica', compacto: true, vacia: '— Elija la práctica —',
          opciones: () => practicasDeFila(CATALOGO, f),
          alCambiar: () => {
            const ts = tecnicasDeFila(CATALOGO, a.practica, f);
            a.tecnica = ts.length === 1 ? ts[0] : '';
            if (f === 'todas') { const ds = tecnicasDe(CATALOGO, a.practica).map(r => r.destino).filter(x => destinosDe(x).length); a.destino = destinoPorDefecto(CATALOGO, a.practica, a.tecnica) || ds[0] || ''; }
            cambio();
          } })),
        el('td', {}, tecnica),
        el('td', { class: 'centro' }, cat?.categoria || '—'),
        el('td', { class: 'origen', title: (a.origen || []).map(x => x.etiqueta).join('\n') },
          a.origen?.length ? `Sugerida por: ${a.origen.map(x => x.etiqueta).join(' · ')}` : 'Agregada por el técnico'),
        el('td', {}, el('button', { type: 'button', class: 'enlace', title: 'Quitar esta práctica de la fila',
          onclick: () => { const k = asignadas.indexOf(a); if (k >= 0) asignadas.splice(k, 1); cambio(); } }, 'Quitar')));
    });
    const textoLicencia = String(cur.practica || '').trim();
    const ps = f === 'todas' ? [] : grupos[f];
    const refs = !campos.some(c => VALORES.includes(c)) ? [] : ps.filter(p => f === 'gen' || !p.isotoposMatriz?.length || declaradosDe(p).length).map(p => {
      // fuentes: radioisótopos de la matriz con su actividad; generadores (licencias con kV / mA): valores del catálogo
      const vals = f !== 'gen' && p.isotoposMatriz?.length
        ? [...new Set(p.isotoposMatriz.map(x => `${x.isotopo}${x.actividad ? `: ${x.actividad}` : ''}`))]
        : tecnicasDe(CATALOGO, p.practica).map(r => r.valores).filter(Boolean);
      const declarados = (p.origen || []).map(x => (x.lista === 'equipos' ? (dd => dd && [dd.energia, dd.ma_maximo].map(limpio).filter(Boolean).join(' / '))(d.equipos?.[x.i])
        : (dd => dd && [dd.nombre, dd.actividad].map(limpio).filter(Boolean).join(': '))(d.fuentes?.[x.i]))).filter(Boolean);
      if (f !== 'gen' && p.isotoposMatriz?.length) return el('li', {}, el('b', {}, `${p.practica}: `), `declarado por el solicitante: ${[...new Set(declarados)].join(' · ')}`);
      return el('li', {}, el('b', {}, `${p.practica}: `), `${f !== 'gen' && p.isotoposMatriz?.length ? 'matriz' : 'catálogo'} ${[...new Set(vals)].join(' · ') || 'sin valores todavía'}`,
        declarados.length ? ` — declarado por el solicitante: ${[...new Set(declarados)].join(' · ')}` : '');
    });
    // técnica en la licencia: el técnico puede quitarla si el texto no alcanza en el formato (la técnica sigue asignada)
    const conTecnica = f === 'todas' || estado.tipo === '4' || campos.includes('tecnicas') ? [] : ps.filter(p => llevaTecnica(p.practica) && p.tecnicas.some(t => norm(t) !== norm(p.practica)));
    const casillas = conTecnica.length ? el('div', { class: 'tecnica-licencia' }, el('span', { class: 'ayuda-campo' }, 'Técnica en la licencia:'),
      ...conTecnica.map(p => el('label', { class: 'casilla' },
        el('input', { type: 'checkbox', ...(p.ocultarTecnica ? {} : { checked: '' }), onchange: e => {
          for (const a of asignadas) if (a.practica === p.practica && destinosDe(a.destino).includes(f)) a.sinTecnica = !e.target.checked;
          cambio();
        } }), ` ${p.practica}`))) : null;
    bloques.push(el('div', { class: 'fila-licencia', 'data-fila': f },
      el('h5', {}, f === 'todas' ? 'Práctica(s) de la licencia' : FILAS[f]),
      entradas.length ? el('table', { class: 'asignadas' },
        el('thead', {}, el('tr', {}, ...['Práctica', 'Técnica', 'Cat.', 'Origen', ''].map(t => el('th', {}, t)))),
        el('tbody', {}, ...lineas)) : null,
      el('div', { class: 'botones-practicas' },
        el('button', { type: 'button', class: 'enlace', onclick: () => { asignadas.push(nuevaEntrada(f)); cambio(); } }, '+ Agregar práctica')),
      textoLicencia
        ? el('p', { class: 'texto-licencia' }, el('span', {}, 'En la licencia: '), el('b', {}, textoLicencia.split('\n').join(' · ')))
        : el('p', { class: 'ayuda-campo' }, 'Sin prácticas: esta fila queda como XXXXXXXX.'),
      textoLicencia ? casillas : null,
      campos.length && textoLicencia ? el('div', { class: 'grilla-campos' }, ...campos.filter(c => c !== 'bulto' || ps.some(p => requiereBulto(p.practica)))
        .filter(c => c !== 'radioisotopo' || !ps.every(p => p.sinIsotopo)).map(c => {
        if (c === 'radioisotopo' && estado.tipo !== TIPO_MANTENIMIENTO) return campoRadioisotopo(f, cur, ps, cambio);
        const caja = crearCampo(c, cur, cur._def || {}, { etiqueta: ROTULOS_FILA[c], regla: reglaFila(f, c), multilinea: Math.max(lineasDe(cur[c]), c === 'bulto' ? 1 : ps.length || 1),
          aviso: v => (!v.trim() ? FALTA_FILA[c] || 'Falta el valor máximo de la práctica: escríbalo.' : '') });
        caja.dataset.fila = f;
        return caja;
      })) : null,
      refs.length && textoLicencia ? el('ul', { class: 'referencias' }, ...refs) : null));
  }
  // prácticas sugeridas que no ocupan fila (servicios de apoyo) o cuya fila no se pudo decidir
  const apoyo = asignadas.filter(a => a.practica && a.destino === 'ninguna');
  const sinFila = asignadas.filter(a => a.practica && !a.destino);
  const elegirFila = (a, destino) => el('button', { type: 'button', class: 'boton-fila', onclick: () => { a.destino = destino; cambio(); } }, DESTINOS[destino].replace(/ \(.*\)$/, ''));
  const otras = [...apoyo, ...sinFila].map(a => el('li', { class: a.destino ? '' : 'sin-fila' }, a.destino === 'ninguna'
    ? `${a.practica}${a.tecnica ? ` – ${a.tecnica}` : ''}: servicio de apoyo, no ocupa ninguna fila (queda XXXXXXXX). `
    : el('span', {}, el('b', {}, '⚠ '), sinFilaTexto(a), ' ', el('span', { class: 'botones-fila' }, elegirFila(a, 'sel'), elegirFila(a, 'abi'), elegirFila(a, 'sel+abi'))),
    ' ', el('button', { type: 'button', class: 'enlace', onclick: () => { asignadas.splice(asignadas.indexOf(a), 1); cambio(); } }, 'Quitar')));
  res.push(el('h4', {}, 'Así quedará en la licencia'),
    el('p', { class: 'nota-campo' }, el('b', {}, 'Nota: '), 'el sistema sugiere las prácticas según lo declarado. Verifique qué solicita realmente el usuario y elija en los menús la práctica y la técnica del catálogo oficial.'),
    el('p', { class: 'ayuda-campo' }, tecnicasAparte()
      ? `La práctica va en mayúsculas y sus técnicas en la columna «Técnicas», una línea por práctica y en el mismo orden (sin técnica elegida van todas las de la práctica)${estado.tipo === '4' ? '; en Mantenimiento la práctica es «INSTALACION Y MANTENIMIENTO» y cada línea de técnicas lleva la sigla de la práctica del equipo (RM, RO…)' : ''}.${['sel', 'abi'].some(x => camposDeFila(x).includes('radioisotopo')) ? ' En las fuentes, el radioisótopo de cada práctica se elige en su menú (uno o varios), entre los que admite la matriz para su técnica con su rango de actividad; se propone el declarado en la solicitud (si la técnica tiene un solo radioisótopo, ese).' : ''} Todo puede corregirse; «↻» vuelve a lo sugerido. Sin tildes, como en la licencia.`
      : conValores
        ? 'Radiodiagnóstico y radiología intervencionista van sin técnica; las demás prácticas llevan debajo su técnica entre paréntesis (si no alcanza el espacio, puede quitarla con «Técnica en la licencia»). Con varias prácticas en una fila, kV y mA llevan el mayor valor. Los valores máximos salen del catálogo; puede corregirlos y «↻» vuelve al valor del catálogo.'
        : 'Esta licencia lleva solo el nombre de la práctica (sin técnica ni valores de energía, corriente o actividad).'),
    ...bloques,
    otras.length ? el('ul', { class: 'referencias' }, ...otras) : null,
    el('div', { class: 'botones-practicas' },
      el('button', { type: 'button', class: 'enlace', title: 'Descartar los cambios de esta sección y volver a lo que sugirió el sistema',
        onclick: () => { d.practicas_asignadas = structuredClone(o.practicas_asignadas || []); d.filas_licencia = structuredClone(o.filas_licencia || {}); cambio(); } }, '↻ Volver a la sugerencia')));

  // 3) Aclaraciones del solicitante (correos): ayudan a interpretar qué práctica y fuentes pide
  const correos = (estado.documentos || []).filter(x => x.tipo === 'correo');
  if (correos.length) {
    res.push(el('div', { class: 'aclaraciones' }, el('b', {}, 'Aclaraciones del solicitante en el expediente (correos):'),
      ...correos.map(c => {
        const pistas = pistasCorreo(c.texto);
        return el('details', {}, el('summary', {}, `«${c.nombre}»${pistas ? ` — menciona: ${pistas}` : ''}`), el('pre', { class: 'texto-doc' }, c.texto.slice(0, 6000)));
      })));
  }

  // 4) Requisitos
  const req = requisitosActuales();
  res.push(el('div', { class: 'requisitos' }, el('b', {}, 'Requisitos según la matriz de prácticas y los formatos de la Dirección (verifique que estén en el expediente):'),
    el('ul', {}, ...Object.entries(NOMBRES_REQUISITOS()).map(([k, nombre]) => el('li', {}, `${nombre}: `,
      el('b', { class: `req-${(req[k].valor || 'nada').replace(/\s+/g, '-').toLowerCase()}` }, req[k].valor || '—'),
      req[k].valor === 'Sin información' ? (req[k].nota ? ` (${req[k].nota}: ${req[k].por.join(', ')})` : ' (la matriz no lo indica o falta elegir la técnica)')
        : req[k].valor === 'Sí' && req[k].por?.length && !['medico', 'psicologico', 'generadores', 'fuentes'].includes(k) ? ` (${req[k].por.join(', ')})` : '')))));
  return res.filter(Boolean);
}

// ----------------------------------------------------------------------------- renovación: última licencia emitida
/** La última licencia emitida del expediente (tipo «licencia_anterior», también si el técnico lo corrigió) y sus datos. */
function licenciaAnterior() {
  const doc = (estado.documentos || []).find(x => x.tipo === 'licencia_anterior');
  return doc ? { ...leerLicenciaAnterior(doc.texto), doc } : null;
}
/** Resumen de la última licencia emitida, junto al número de renovación y el código. */
function contenidoLicAnterior() {
  if (!estado.documentos || estado.docsListo === false && !licenciaAnterior()) return [el('p', { class: 'ayuda-campo' }, 'Última licencia emitida: buscándola entre los documentos del expediente…')];
  const lic = licenciaAnterior();
  if (!lic) return [el('p', { class: 'ayuda-campo aviso-texto' }, 'No se encontró la última licencia emitida en el expediente (requisito de la renovación). Si está, elija «Última licencia emitida» como tipo de documento en la tabla de documentos.')];
  const dato = (rot, v) => (v ? el('span', { class: 'dato-lic' }, `${rot}: `, el('b', {}, v)) : null);
  return [el('p', { class: 'titulo-lic' }, 'Última licencia emitida: ', el('span', {}, `«${lic.doc.nombre}»`), ' ',
    lic.doc.archivo ? el('button', { type: 'button', class: 'enlace', onclick: () => abrirVisor(lic.doc.nombre, lic.doc.archivo) }, 'Revisar documento') : null),
  el('p', { class: 'datos-lic' }, dato('Código', lic.codigo), dato('Renovación N°', lic.renovacion), dato('Tipo', NOMBRES_TIPO[lic.tipo]),
    dato('Expedición', lic.expedicion), dato('Expiración', lic.expiracion),
    !lic.codigo || !lic.renovacion ? el('span', { class: 'ayuda-campo' }, `No se pudo leer ${!lic.codigo && !lic.renovacion ? 'el código ni el N° de renovación' : !lic.codigo ? 'el código' : 'el N° de renovación'} (¿escaneo poco legible?): revíselo en el documento.`) : null)];
}
function dibujarLicAnterior() {
  const caja = $('infoLicAnterior');
  if (caja) caja.replaceChildren(...contenidoLicAnterior());
}
/**
 * Con la última licencia leída: el código se conserva (si el técnico no lo cambió, se toma de la licencia), el número de
 * renovación se completa si la solicitud no lo trae y el tipo de licencia es el de la licencia (en la renovación no cambia).
 */
function aplicarLicenciaAnterior() {
  const d = estado.datos, o = estado.original, lic = licenciaAnterior();
  if (!esRenovacion() || !d || !lic) return;
  if (lic.codigo && String(d.codigo ?? '') === String(o.codigo ?? '') && d.codigo !== lic.codigo) {
    d.codigo = o.codigo = lic.codigo;
    estado.codigoDeLicencia = true;
  }
  if (lic.renovacion !== '' && !String(d.renovacion ?? '').trim() && !String(o.renovacion ?? '').trim()) {
    d.renovacion = o.renovacion = String(+lic.renovacion + 1);
    estado.renovacionDeLicencia = true;
  }
  if (lic.tipo && !estado.tipoManual && lic.tipo !== estado.tipo) {
    estado.tipoCambiado = { de: estado.tipo, a: lic.tipo };
    estado.tipo = lic.tipo;
    $('tipo').value = estado.tipo;
    recalcularFilas(d);
  }
}
/** Tipo sugerido: en la renovación, el de la última licencia emitida; si no, el que deduce el sistema. */
function tipoSugeridoActual() {
  const lic = esRenovacion() ? licenciaAnterior() : null;
  if (lic?.tipo) return { tipo: lic.tipo, segun: 'licencia', razones: [`así dice la última licencia emitida («${lic.doc.nombre}»); en la renovación el tipo de licencia no cambia`] };
  return sugerirTipo(estado.datos, estado.documentos || []);
}

/** Secciones en pantalla: en la renovación, el número y el código van en su propia sección, con la última licencia. */
const seccionesActuales = () => (esRenovacion()
  ? SECCIONES.flatMap(s => (s.practicas ? [{ titulo: 'Renovación', campos: ['renovacion', 'codigo'], renovacion: true }, { ...s, campos: [] }] : [s]))
  : SECCIONES);

function dibujarCampos() {
  const d = estado.datos, o = estado.original;
  const { usados, listas, filas } = camposUsados(estado.tipo);
  if (esRenovacion()) usados.add('codigo'); // no está en el mapeo: va a la celda «LOA» de la licencia impresa (llenador.planCodigo)
  const ubicados = new Set();
  const bloques = [];
  for (const s of seccionesActuales()) {
    const hijos = [];
    for (const k of s.campos || []) {
      if (!usados.has(k)) continue;
      ubicados.add(k);
      if (k === 'ciudad') continue;
      if (k === 'provincia') { ubicados.add('ciudad'); hijos.push(...camposProvinciaCiudad()); continue; }
      const extra = k === 'genero' ? { opciones: () => ['Masculino', 'Femenino'], alCambiar: () => ajustarTitulosAlGenero(d) }
        : k === 'especialidad' ? {
          aviso: v => (v || estado.tipo !== '2' ? '' : 'La solicitud no declara un título de cuarto nivel: verifique si corresponde.'),
          error: v => errorLargo(k, v), maximo: maximoDe(k),
          nota: 'solo se deben agregar especialidades relacionadas con la práctica que solicita el usuario.' }
        : k === 'titulo' ? { aviso: v => (estado.fuenteProfesion && v ? `La solicitud no trae el título de tercer nivel: se tomó de «${estado.fuenteProfesion}». Verifíquelo.` : ''),
          error: v => errorLargo(k, v) }
        : {};
      // largo máximo (mapeo.json → max_caracteres): en rojo, impide generar
      if (maximoDe(k) || (PARTES_NOMBRE.has(k) && maximoDe('nombre_completo'))) {
        extra.error = v => errorLargo(k, v);
        if (maximoDe(k)) extra.maximo = maximoDe(k);
      }
      const caja = crearCampo(k, d, o, { etiqueta: etiquetaDe(k), ...extra });
      if (ANCHOS.has(k)) caja.classList.add('ancho');
      const otros = k === 'titulo' ? d.titulos_tercer_nivel : k === 'especialidad' ? d.titulos_cuarto_nivel : null;
      if (otros?.length > 1 || (k === 'especialidad' && otros?.length && !d.especialidad)) caja.append(sugerencias(caja, otros));
      hijos.push(caja);
    }
    if (s.titulo === 'Datos personales') {   // campos del mapeo que no tienen sección propia
      for (const k of usados) if (!ubicados.has(k) && !seccionesActuales().some(x => x.campos?.includes(k))) { ubicados.add(k); hijos.push(crearCampo(k, d, o, { etiqueta: etiquetaDe(k) })); }
    }
    const tablas = (s.listas || []).filter(n => listas.has(n)).map(tablaLista);
    if (s.practicas && filas.size) tablas.push(panelPracticas(filas));
    if (s.renovacion) tablas.unshift(el('div', { id: 'infoLicAnterior', class: 'lic-anterior' }, ...contenidoLicAnterior()));
    if (!hijos.length && !tablas.length) continue;
    bloques.push(el('section', { class: `seccion${s.renovacion ? ' seccion-renovacion' : ''}` }, el('h3', {}, s.titulo),
      hijos.length ? el('div', { class: 'grilla-campos' }, ...hijos) : null, ...tablas));
  }
  $('camposPrincipales').replaceChildren(...bloques);
  $('notaRevisores').textContent = `fechas de emisión, actualización y expiración${usados.has('especialidad') ? '' : ', especialidad'} y firmas. La herramienta no los llena.`;
  estado.visibles = [...ubicados];
  estado.filasVisibles = filas;

  const otros = Object.keys(d).filter(k => (d[k] === null || typeof d[k] !== 'object') && !ubicados.has(k) && !OCULTOS.has(k));
  $('camposOtros').replaceChildren(...otros.map(k => {
    const caja = crearCampo(k, d, o, { etiqueta: etiquetaDe(k), regla: '-' });
    if (ANCHOS.has(k)) caja.classList.add('ancho');
    return caja;
  }));
}

/** Avisos de formato de los campos visibles (los mismos que se ven en naranja junto a cada campo). */
function avisosDeCampos() {
  const d = estado.datos, res = [];
  for (const k of estado.visibles || []) {
    const t = k === 'provincia' ? avisoProvincia(d) : k === 'ciudad' ? avisoCiudad(d)
      : k === 'especialidad' ? (d.especialidad || estado.tipo !== '2' ? '' : 'la solicitud no declara un título de cuarto nivel.')
      : k === 'titulo' && !d.titulos_tercer_nivel?.length && d.titulos_cuarto_nivel?.length ? 'la solicitud solo declara títulos de cuarto nivel.'
      : REGLAS[k]?.aviso?.(String(d[k] ?? ''));
    if (t) res.push(`${etiquetaDe(k)}: ${t}`);
  }
  (d.otras_instituciones || []).forEach((f, i) => { const t = REGLAS.ruc.aviso(String(f.ruc ?? '')); if (t) res.push(`Otra institución ${i + 1}: ${t}`); });
  if (estado.filasVisibles?.size) res.push(...avisosPracticas(estado.filasVisibles).map(a => `Prácticas: ${a}`));
  return res;
}

// ----------------------------------------------------------------------------- documentos del expediente
// Certificados, título, comprobantes…: se leen en segundo plano (texto del PDF; si es escaneo o foto, OCR) para
// decir de qué tipo es cada uno, su fecha y si está vigente a la fecha del trámite. El técnico puede corregir tipo y fecha.
const PAGINAS_TEXTO = 8, PAGINAS_OCR = 3, MIN_CARACTERES = 150, LADO_OCR = 2000;
let turnoDocs = 0;

async function aPng(lienzo) {
  const blob = await new Promise((ok, mal) => lienzo.toBlob(b => (b ? ok(b) : mal(new Error('No se pudo convertir la imagen'))), 'image/png'));
  return leerBytes(blob);
}

/**
 * Escala para el OCR: el lado largo a unos 2000 px (se AMPLÍAN las imágenes pequeñas, hasta 3 veces: el OCR lee mal las
 * letras pequeñas). Las tiras (p. ej. una franja con la fecha) se amplían más para que el texto tenga altura suficiente.
 */
function escalaOcr(ancho, alto) {
  const largo = Math.max(ancho, alto), corto = Math.max(1, Math.min(ancho, alto));
  const tira = largo / corto > 4;
  return Math.min(3, (tira ? 3200 : LADO_OCR) / largo, Math.sqrt(16e6 / (ancho * alto)));
}
/**
 * Escala de grises y contraste (niveles automáticos): ayuda con escaneos claros, sellos y fondos de color.
 * minimo: el gris es el canal más oscuro, así el texto de color (p. ej. los datos en rojo de una licencia) queda negro.
 */
function prepararParaOcr(lienzo, minimo = false) {
  const ctx = lienzo.getContext('2d', { willReadFrequently: true });
  const im = ctx.getImageData(0, 0, lienzo.width, lienzo.height), d = im.data;
  const hist = new Uint32Array(256);
  for (let i = 0; i < d.length; i += 4) {
    const y = minimo ? Math.min(d[i], d[i + 1], d[i + 2]) : (d[i] * 299 + d[i + 1] * 587 + d[i + 2] * 114) / 1000 | 0;
    d[i] = y; hist[y]++;
  }
  const total = d.length / 4;
  let bajo = 0, alto = 255;
  for (let a = 0, v = 0; v < 256; v++) { a += hist[v]; if (a > total * 0.01) { bajo = v; break; } }
  for (let a = 0, v = 255; v >= 0; v--) { a += hist[v]; if (a > total * 0.05) { alto = v; break; } }
  const rango = Math.max(40, alto - bajo);
  for (let i = 0; i < d.length; i += 4) {
    const y = Math.max(0, Math.min(255, ((d[i] - bajo) * 255) / rango));
    d[i] = d[i + 1] = d[i + 2] = y;
  }
  ctx.putImageData(im, 0, 0);
}
async function ocrDeLienzo(c) {
  prepararParaOcr(c);
  return leerImagen(await aPng(c));
}
/** Dibuja una página del PDF en un lienzo del tamaño adecuado para el OCR. */
async function lienzoDePagina(pagina) {
  const v1 = pagina.getViewport({ scale: 1 });
  const vp = pagina.getViewport({ scale: escalaOcr(v1.width, v1.height) });
  const c = document.createElement('canvas');
  c.width = Math.ceil(vp.width); c.height = Math.ceil(vp.height);
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, c.width, c.height);
  await pagina.render({ canvasContext: ctx, viewport: vp }).promise;
  return c;
}
/** Dibuja una página del PDF y la lee con OCR. */
async function ocrDePagina(pagina) {
  return ocrDeLienzo(await lienzoDePagina(pagina));
}
/** Dibuja una imagen (foto o escaneo) en un lienzo del tamaño adecuado para el OCR. */
async function lienzoDeImagen(f) {
  const url = URL.createObjectURL(f);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const esc = escalaOcr(img.naturalWidth, img.naturalHeight);
    const c = document.createElement('canvas');
    c.width = Math.round(img.naturalWidth * esc); c.height = Math.round(img.naturalHeight * esc);
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, c.width, c.height);
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, 0, 0, c.width, c.height);
    return c;
  } finally { liberarUrl(url); }
}
/**
 * Segunda lectura de una licencia escaneada (renovación): sus datos van en color dentro de una tabla, que la lectura
 * normal suele saltarse. Se lee la primera página con el canal más oscuro, como página completa y como un solo bloque.
 */
async function ocrLicencia(f) {
  let c;
  if (EXT_IMAGEN.test(f.name)) c = await lienzoDeImagen(f);
  else {
    const tarea = pdfjsLib.getDocument({ data: await leerBytes(f), verbosity: 0, disableFontFace: true });
    try { const doc = await tarea.promise; const pagina = await doc.getPage(1); c = await lienzoDePagina(pagina); pagina.cleanup(); } finally { tarea.destroy(); }
  }
  prepararParaOcr(c, true);
  const png = await aPng(c);
  return `${await leerImagen(png, { psm: 3 })}\n${await leerImagen(png, { psm: 6 })}`;
}

/**
 * Texto de un archivo: {texto, lectura: 'texto'|'imagen'|'texto+imagen'|'foto'|'error'}.
 * forzarOcr: lee también con OCR las páginas que tienen texto (p. ej. la fecha está en una imagen dentro del PDF).
 */
async function leerDocumento(f, avance, forzarOcr = false) {
  if (EXT_IMAGEN.test(f.name)) {
    if (/foto/i.test(f.name)) return { texto: '', lectura: 'foto' };
    avance('leyendo la imagen');
    return { texto: await ocrDeLienzo(await lienzoDeImagen(f)), lectura: 'imagen' };
  }
  const tarea = pdfjsLib.getDocument({ data: await leerBytes(f), verbosity: 0, disableFontFace: true });
  const doc = await tarea.promise;
  try {
    const partes = [];
    const titulosTabla = { tercer: [], cuarto: [] };
    let ocr = 0, conTexto = 0;
    for (let n = 1; n <= Math.min(doc.numPages, PAGINAS_TEXTO); n++) {
      const pagina = await doc.getPage(n);
      let t = await textoDePagina(pagina);
      if (/T[ií]tulos (de )?(Tercer|Cuarto) Nivel/i.test(t)) { // tabla de títulos del Dato Seguro: se lee por columnas
        const x = await titulosDeTabla(pagina);
        titulosTabla.tercer.push(...x.tercer); titulosTabla.cuarto.push(...x.cuarto);
      }
      const util = caracteresUtiles(t) >= MIN_CARACTERES;
      if (util) conTexto++;
      if ((!util || forzarOcr) && ocr < PAGINAS_OCR) {
        // página escaneada o con el contenido en una imagen: se dibuja y se lee con OCR
        ocr++;
        avance(`leyendo la imagen de la página ${n}`);
        t = `${t}\n${await ocrDePagina(pagina)}`;
      }
      partes.push(t);
      pagina.cleanup();
    }
    return { texto: partes.join('\n'), lectura: ocr && conTexto ? 'texto+imagen' : ocr ? 'imagen' : 'texto', titulosTabla };
  } finally { tarea.destroy(); }
}

async function analizarDocumentos(archivos) {
  const yo = ++turnoDocs;
  estado.documentos = [];
  estado.docsListo = false;
  dibujarDocumentos();
  for (const [i, f] of archivos.entries()) {
    if (yo !== turnoDocs) return;
    const nombre = rutaDe(f);
    const avance = que => mensaje('estadoDocs', `Leyendo documentos (${i + 1} de ${archivos.length}): «${nombre}», ${que}…`);
    avance('texto');
    let leido;
    try { leido = await leerDocumento(f, avance); } catch (e) {
      leido = { texto: '', lectura: 'error', error: mensajeError(e) };
    }
    if (yo !== turnoDocs) return;
    let doc = analizarDocumento({ nombre, texto: leido.texto, lectura: leido.lectura }, estado.datos);
    // PDF con texto pero sin fecha reconocida: la fecha suele estar en una imagen (franja, sello, escaneo pegado): OCR
    if (leido.lectura === 'texto' && !doc.emision && /\.pdf$/i.test(f.name) && (doc.tipo in VIGENCIA_MESES || doc.tipo === 'capacitacion')) {
      avance('buscando la fecha en las imágenes');
      try {
        const otra = await leerDocumento(f, avance, true);
        if (yo !== turnoDocs) return;
        const doc2 = analizarDocumento({ nombre, texto: otra.texto, lectura: otra.lectura }, estado.datos);
        if (doc2.emision) { doc = doc2; leido = { ...leido, texto: otra.texto, lectura: otra.lectura }; }
      } catch { /* se queda con lo leído */ }
    }
    // última licencia emitida escaneada sin sus datos (código, renovación, expiración): segunda lectura afinada
    if (doc.tipo === 'licencia_anterior' && /imagen/.test(leido.lectura)) {
      const lic = leerLicenciaAnterior(doc.texto);
      if (!lic.codigo || !lic.renovacion || !lic.expiracion) {
        avance('leyendo con más detalle la última licencia emitida');
        try {
          const extra = await ocrLicencia(f);
          if (yo !== turnoDocs) return;
          doc = analizarDocumento({ nombre, texto: `${leido.texto}\n${extra}`, lectura: leido.lectura }, estado.datos);
          if (doc.tipo !== 'licencia_anterior') doc.tipo = 'licencia_anterior'; // ya se había reconocido así
        } catch { /* se queda con lo leído */ }
      }
    }
    if (leido.lectura === 'foto') doc.tipo = 'foto';
    doc.id = i + 1;
    Object.defineProperty(doc, 'archivo', { value: f }); // para «Revisar documento» (no se copia con el resto)
    doc.error = leido.error;
    doc.titulosTabla = leido.titulosTabla;
    doc.original = { tipo: doc.tipo, emision: doc.emision };
    estado.documentos.push(doc);
    marcarLeido(f);
    dibujarDocumentos();
  }
  estado.docsListo = true;
  dibujarIlegibles();
  profesionDeDocumentos();
  practicasConDocumentos();
  const antes = JSON.stringify([estado.tipo, estado.datos.codigo, estado.datos.renovacion]);
  aplicarLicenciaAnterior(); // renovación: código, número y tipo según la última licencia emitida
  if (antes !== JSON.stringify([estado.tipo, estado.datos.codigo, estado.datos.renovacion])) dibujarCampos();
  estado.tipoSugerido = tipoSugeridoActual();
  // con todo el expediente leído el tipo sugerido puede cambiar: se aplica si el técnico no eligió el tipo a mano
  // (decisión tentativa 2026-12-16: se puede revertir y dejar solo el aviso)
  if (!estado.tipoManual && estado.tipoSugerido.tipo !== estado.tipo) {
    estado.tipoCambiado = { de: estado.tipo, a: estado.tipoSugerido.tipo };
    estado.tipo = estado.tipoSugerido.tipo;
    $('tipo').value = estado.tipo;
    recalcularFilas(estado.datos);
    dibujarCampos();
  }
  if (estado.documentos.some(x => x.tipo === 'correo')) redibujarPracticas?.();
  dibujarLicAnterior();
  const n = estado.documentos.length;
  mensaje('estadoDocs', n ? `Se revisaron ${n} documento(s). Verifique el tipo y la fecha de cada uno: puede corregirlos.` : 'El expediente no trae otros documentos además de la solicitud y la foto.', 'ok');
  dibujarDocumentos();
  actualizar();
}

const ESTADOS = {
  vigente: ['✔ Vigente', 'ok'], vencido: ['✖ Vencido', 'mal'], posterior: ['⚠ Fecha posterior al trámite', 'duda'],
  sin_fecha: ['⚠ Sin fecha: escríbala', 'duda'], sin_vigencia: ['Presentado', 'ok'],
};
const lecturaTexto = { texto: 'Texto del PDF', imagen: 'Leído de la imagen', 'texto+imagen': 'Texto del PDF + imagen', foto: 'Fotografía (no se lee)', error: 'No se pudo leer' };

/**
 * Requisitos de las prácticas asignadas (catálogo y reglas de la Dirección). En la renovación, además: la última
 * licencia emitida y un curso de capacitación reciente (decisiones 2026-12-21; el título y la SENESCYT no se piden).
 */
const POR_RENOVACION = 'renovación (curso de actualización)';
function requisitosActuales() {
  const req = requisitos(CATALOGO, estado.datos?.practicas_asignadas || [], estado.tipo);
  if (!esRenovacion()) return { ...req, licencia_anterior: { valor: 'No', por: [] } };
  req.licencia_anterior = { valor: 'Sí', por: ['requisito de la renovación'] };
  // desde la 2da renovación, el examen de generadores / fuentes vale en lugar del curso (matriz, columna «EXÁMENES»)
  if (+estado.datos?.renovacion >= 2) for (const k of ['generadores', 'fuentes']) if (req[k].examen) req[k].aceptaExamen = true;
  req.capacitacion = req.capacitacion.valor === 'Sí' ? { valor: 'Sí', por: [...req.capacitacion.por, POR_RENOVACION] } : { valor: 'Sí', por: [POR_RENOVACION] };
  return req;
}
const NOMBRES_REQUISITOS = () => ({ ...(esRenovacion() ? { licencia_anterior: 'Última licencia emitida' } : {}), ...REQUISITOS });

function listaActual() {
  return listaDeControl(estado.documentos || [], requisitosActuales(), estado.datos);
}

function dibujarListaControl() {
  const d = estado.datos;
  if (!d) return;
  const tramite = aDate(d.fecha_solicitud);
  $('fechaTramite').textContent = tramite
    ? `Fecha del trámite (según la solicitud): ${ddmmaaaa(tramite)}. La vigencia se calcula con esta fecha, aunque el documento se haya subido después (subsanación): médico y laboral ${VIGENCIA_MESES.medico} meses; psicológico, generadores, fuentes, sus exámenes y examen específico ${VIGENCIA_MESES.psicologico} meses.`
    : 'No se encontró la fecha del trámite en la solicitud.';
  // solo lo que se exige (decisión 2026-12-15); «Sin información»/«Depende del título» solo si se presentó el documento
  const lista = listaActual().filter(f => f.exige === 'Sí' || (f.exige !== 'No' && f.doc));
  const exigeTexto = e => (e === 'Sí' ? 'Sí' : e === 'No' ? 'No' : e === 'Sin información' ? 'Sin información' : e || '—');
  const filas = lista.map(f => {
    const dd = f.doc;
    let estadoTxt, clase;
    if (!dd) {
      [estadoTxt, clase] = f.exige === 'Sí' ? ['✖ Falta', 'mal'] : f.exige === 'Sin información' ? ['⚠ No encontrado: verifique si se exige', 'duda'] : f.requisito === 'capacitacion' ? ['No presentado', 'neutro'] : ['No se exige', 'neutro'];
      if (!estado.docsListo) [estadoTxt, clase] = ['…', 'neutro'];
    } else [estadoTxt, clase] = dd.posterior ? ['✔ Vigente (emitido después de la solicitud)', 'ok'] : ESTADOS[dd.estado] || ['—', 'neutro'];
    const nota = [f.requisito === 'capacitacion' && f.exige !== 'Sí' ? 'Solo si el título de tercer nivel no cubre la práctica: lo decide el técnico.'
      : f.exige === 'Sí' && f.por?.length && ['examen_especifico', 'capacitacion', 'laboral'].includes(f.requisito) ? `Se exige por: ${f.por.join(', ')}.`
        : f.nota ? `${f.nota[0].toUpperCase()}${f.nota.slice(1)} (${f.por.join(', ')}).` : '',
    f.aceptaExamen ? `Desde la 2da renovación vale el certificado del curso o el ${TIPOS_DOC[EXAMEN_EN_LUGAR_DE[f.requisito]].toLowerCase()}.` : ''].filter(Boolean).join(' ');
    return el('tr', {},
      el('td', {}, TIPOS_DOC[f.tipo], f.aceptaExamen ? ` o ${TIPOS_DOC[EXAMEN_EN_LUGAR_DE[f.requisito]].toLowerCase()}` : ''), el('td', {}, exigeTexto(f.exige)),
      el('td', {}, dd ? dd.nombre : '—', f.otros.length ? el('small', { class: 'ayuda-campo' }, ` (+${f.otros.length} más)`) : null, nota ? el('div', { class: 'ayuda-campo' }, nota) : null),
      el('td', {}, dd?.emision || '—'), el('td', {}, dd?.vence || '—'),
      el('td', { class: `estado-doc ${clase}` }, estadoTxt));
  });
  $('listaControl').replaceChildren(!filas.length ? el('p', { class: 'vacia' }, 'Las prácticas asignadas no exigen certificados.') : el('table', { class: 'tabla-docs' },
    el('thead', {}, el('tr', {}, ...['Requisito', '¿Se exige?', 'Documento', 'Emisión', 'Válido hasta', 'Estado'].map(t => el('th', {}, t)))),
    el('tbody', {}, ...filas)));
}

/** «Revisar documento» y «Ver texto leído» de un archivo del expediente. */
function accionesDoc(nombre, archivo, texto) {
  return el('div', { class: 'acciones-doc' },
    archivo ? el('button', { type: 'button', class: 'enlace', onclick: () => abrirVisor(nombre, archivo) }, 'Revisar documento') : null,
    texto ? el('details', { class: 'texto-doc' }, el('summary', {}, 'Ver texto leído'), el('pre', {}, texto.trim().slice(0, 4000))) : null);
}

/**
 * Documentos que no se pudieron leer: el archivo no se abre (dañado, con contraseña, error al abrirlo) o es un escaneo
 * del que no se reconoce texto. Incluye la solicitud. [{nombre, motivo}]
 */
function documentosIlegibles() {
  const res = [];
  const utiles = t => String(t || '').replace(/[^A-Za-z0-9ÁÉÍÓÚÑáéíóúñ]/g, '').length;
  const sol = estado.archivoSolicitud;
  if (sol && estado.datos && !String(estado.datos.cedula || '').trim() && !String(estado.datos.apellidos || '').trim()) {
    res.push({ nombre: rutaDe(sol), motivo: utiles(estado.textoSolicitud) < 80 ? 'escaneo ilegible: no se reconoce texto' : 'no se encontraron sus datos (formato no reconocido)' });
  }
  for (const f of estado.noAbiertos || []) res.push(f);
  for (const d of estado.documentos || []) {
    if (d.tipo === 'foto') continue;
    if (d.lectura === 'error') res.push({ nombre: d.nombre, motivo: `no se pudo abrir el archivo${d.error ? ` (${d.error})` : ': está dañado o presenta un error al abrirlo'}` });
    else if (utiles(d.texto) < 60) res.push({ nombre: d.nombre, motivo: /imagen/.test(d.lectura) ? 'escaneo ilegible: no se reconoce texto' : 'no tiene texto legible (escaneado o en blanco)' });
  }
  return res;
}
function dibujarIlegibles() {
  const lista = estado.docsListo ? documentosIlegibles() : [];
  const caja = $('docsIlegibles');
  caja.classList.toggle('oculto', !lista.length);
  caja.replaceChildren(...(lista.length ? [
    el('b', {}, `⚠ ${lista.length === 1 ? 'Un documento no se pudo leer' : `${lista.length} documentos no se pudieron leer`}`),
    el('p', {}, 'El sistema no pudo leerlos: están escaneados con poca calidad (formato que el sistema no detecta) o presentan un error al abrirlos. Revíselos con «Revisar documento» y, si hace falta, pida al usuario que los vuelva a subir.'),
    el('ul', {}, ...lista.map(x => el('li', {}, el('b', {}, `«${x.nombre}»`), `: ${x.motivo}.`)))] : []));
}

function dibujarDocumentos() {
  dibujarIlegibles();
  const docs = estado.documentos || [];
  const tramite = aDate(estado.datos?.fecha_solicitud);
  // la solicitud de GOB.EC también se puede revisar (su tipo y fecha no se editan: la fecha del trámite es la base de las vigencias)
  const sol = estado.archivoSolicitud;
  const filaSol = sol ? el('tr', { class: 'fila-solicitud', 'data-doc': rutaDe(sol) },
    el('td', { class: 'archivo' }, rutaDe(sol), accionesDoc(rutaDe(sol), sol, estado.textoSolicitud)),
    el('td', {}, 'Solicitud de licencia (GOB.EC)'),
    el('td', {}, tramite ? ddmmaaaa(tramite) : '—', el('div', { class: 'ayuda-campo' }, 'Fecha del trámite')),
    el('td', {}, '—'), el('td', {}, 'Texto del PDF')) : null;
  $('numDocs').textContent = docs.length + (sol ? 1 : 0);
  $('tablaDocs').replaceChildren(docs.length || sol ? el('table', { class: 'tabla-docs editable' },
    el('thead', {}, el('tr', {}, ...['Archivo', 'Tipo', 'Fecha de emisión', 'Válido hasta', 'Lectura'].map(t => el('th', {}, t)))),
    el('tbody', {}, filaSol, ...docs.map(doc => {
      const v = vigencia(doc.tipo, doc.emision, tramite);
      const titulos = doc.tipo === 'identidad' ? titulosDatoSeguro(doc.texto) : '';
      const empleo = doc.tipo === 'laboral' ? empleadorEnDoc(doc) : null;
      return el('tr', { 'data-doc': doc.nombre },
        el('td', { class: 'archivo' }, doc.nombre,
          empleo ? el('div', { class: `empleador ${empleo.declarada ? '' : 'no-declarada'}` }, 'Lugar de trabajo: ', el('b', {}, empleo.nombre),
            empleo.declarada ? ' ✔ declarado en la solicitud' : ' ⚠ no está entre las instituciones de la solicitud',
            !empleo.declarada && empleo.usaInstituciones ? el('button', { type: 'button', class: 'enlace', onclick: () => agregarInstitucion(empleo.nombre) }, ' Agregar como institución de trabajo') : null) : null,
          titulos ? el('details', { class: 'texto-doc', open: '' }, el('summary', {}, 'Títulos registrados (SENESCYT, según Dato Seguro)'), el('pre', {}, titulos)) : null,
          accionesDoc(doc.nombre, doc.archivo, doc.texto)),
        el('td', {}, crearCampo('tipo', doc, doc.original, { etiqueta: 'Tipo de documento', compacto: true, opciones: () => Object.entries(TIPOS_DOC),
          alCambiar: () => {
            dibujarDocumentos(); redibujarPracticas?.();
            if (esRenovacion()) { aplicarLicenciaAnterior(); estado.tipoSugerido = tipoSugeridoActual(); dibujarCampos(); despues(actualizar); }
          } })),
        el('td', {}, crearCampo('emision', doc, doc.original, { etiqueta: 'Fecha de emisión', regla: 'fecha_doc', compacto: true,
          alCambiar: () => { dibujarListaControl(); despues(actualizar); } })),
        el('td', {}, (doc.tipo === 'licencia_anterior' ? leerLicenciaAnterior(doc.texto).expiracion : v.vence) || '—'),
        el('td', {}, lecturaTexto[doc.lectura] || doc.lectura, doc.error ? el('div', { class: 'ayuda-campo' }, doc.error) : null));
    }))) : el('p', { class: 'vacia' }, estado.docsListo ? 'No hay otros documentos.' : 'Leyendo…'));
  dibujarListaControl();
}

/** Instituciones de trabajo declaradas (principal + otras). */
const institucionesDeclaradas = d => [d.inst_razon_social, ...(d.otras_instituciones || []).map(o => o.razon_social)].filter(x => String(x || '').trim());
/** ¿La licencia elegida imprime los lugares de trabajo? (Especialista, Mantenimiento, OSR) */
const usaInstituciones = () => camposUsados(estado.tipo).usados.has('inst_razon_social');
function empleadorEnDoc(doc) {
  const nombre = empleadorDeLaboral(doc.texto);
  if (!nombre) return null;
  return { nombre, declarada: institucionDeclarada(nombre, institucionesDeclaradas(estado.datos)), usaInstituciones: usaInstituciones() };
}
function agregarInstitucion(nombre) {
  const d = estado.datos;
  nombre = sinTildes(nombre); // los campos no llevan tildes
  if (!String(d.inst_razon_social || '').trim()) d.inst_razon_social = nombre;
  else (d.otras_instituciones = d.otras_instituciones || []).push({ razon_social: nombre });
  dibujarCampos();
  dibujarDocumentos();
  actualizar();
}

/** Profesión (título de tercer nivel) desde el título SENESCYT o el Dato Seguro, si la solicitud no la trae. */
function profesionDeDocumentos() {
  const d = estado.datos;
  if (!estado.profesionPendiente || String(d.titulo || '').trim()) return; // ya la escribió el técnico
  let r = tituloTercerNivel(estado.documentos || [], [d.titulo, d.especialidad, ...(d.titulos_cuarto_nivel || [])].join(' '));
  // renovación: la profesión que figura en la última licencia emitida
  const lic = !r && esRenovacion() ? licenciaAnterior() : null;
  if (lic?.profesion) r = { titulo: lic.profesion, fuente: lic.doc.nombre };
  if (!r) { dibujarCampos(); return; }
  const base = sinTildes(String(r.titulo).replace(/\s+/g, ' ').trim());
  estado.basesTitulo.titulo = base;
  estado.basesTitulo.tercer = [base];
  d.titulo = tituloSegunGenero(base, d.genero);
  d.titulos_tercer_nivel = [d.titulo];
  estado.original.titulo = d.titulo;
  estado.fuenteProfesion = r.fuente;
  estado.tipoSugerido = sugerirTipo(d, estado.documentos);
  dibujarCampos();
}

// ----------------------------------------------------------------------------- vista previa y avisos
async function libroPlantilla(nombre) {
  if (!cacheHojas.has(nombre)) {
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(b64aBytes(PLANTILLAS_B64[nombre]));
    cacheHojas.set(nombre, wb);
  }
  return cacheHojas.get(nombre);
}
async function hojaDatos(nombre, mt) {
  return (await libroPlantilla(nombre)).getWorksheet(mt.hoja_datos);
}

// ----------------------------------------------------------------------------- avisos que llevan al lugar del problema
const campoEn = k => (k ? document.querySelector(`#camposPrincipales [data-campo="${k}"]`) || document.querySelector(`#camposOtros [data-campo="${k}"]`) : null);
const filaDoc = nombre => [...document.querySelectorAll('#tablaDocs tr[data-doc]')].find(tr => tr.dataset.doc === nombre) || null;
/** «Título obtenido (profesión)» -> el campo con esa etiqueta. */
function campoPorEtiqueta(t) {
  const n = norm(t).trim();
  if (!n) return null;
  for (const [k, e] of Object.entries(ETIQUETAS)) if (norm(e) === n || norm(e).startsWith(`${n} (`)) { const c = campoEn(k); if (c) return c; }
  return campoEn(Object.keys(estado.datos || {}).find(k => norm(k) === n));
}
// Del texto del aviso al lugar de la página donde se corrige (se busca al hacer clic: la página pudo redibujarse)
const LUGAR_AVISO = [
  [/^Trámite: /, () => $('avisoTramite')],
  [/^Renovación: /, () => $('infoLicAnterior') || $('listaControl')],
  [/^Tipo de licencia|tipo de licencia en el PDF/i, () => $('tipo')],
  [/^Paso 1: faltan las siglas de la directora/, () => $('dirIniciales')],
  [/^Paso 1: faltan las siglas/, () => $('elabIniciales')],
  [/^Paso 1: no indicó quién/, () => $('elabNombre')],
  [/^Paso 1: .*responsable/, () => $('respNombre')],
  [/^Lugar de trabajo: el certificado laboral «([^»]+)»/, m => filaDoc(m[1])],
  [/^Documentos: todavía/, () => $('documentos')],
  [/^Documentos: .*?«([^»]+)»/, m => filaDoc(m[1]) || $('listaControl')],
  [/^Documentos: /, () => $('listaControl')],
  [/^La solicitud «/, () => document.querySelector('.fila-solicitud') || $('listaControl')],
  [/^Prácticas: ([^:]+): el texto de la práctica/, m => { // no cabe en la celda: las casillas de técnica de esa fila
    const f = Object.keys(FILAS).find(x => FILAS[x] === m[1]);
    return f ? document.querySelector(`.practicas .fila-licencia[data-fila="${f}"] .texto-licencia`) : null;
  }],
  [/^Prácticas: ([^:]+): .*?«([^»]+)»/, m => { // el valor de una fila: «Equipos generadores de radiación: falta «mA máximo»»
    const f = Object.keys(FILAS).find(x => FILAS[x] === m[1]), c = Object.keys(ROTULOS_FILA).find(x => ROTULOS_FILA[x] === m[2]);
    return f && c ? document.querySelector(`.practicas [data-fila="${f}"] [data-campo="${c}"]`) : null;
  }],
  [/^Prácticas: /, () => document.querySelector('.practicas')],
  [/^Equipo sin energía/, () => document.querySelector('[data-lista="equipos"]') || document.querySelector('.practicas')],
  [/^Otra institución/, () => document.querySelector('[data-lista="otras_instituciones"]') || campoEn('inst_razon_social')],
  [/^Nombres completados/, () => campoEn('nombres')],
  [/^Nombre \(apellidos y nombres\)/, () => campoEn('apellidos')],
  [/^Falta la profesión/, () => campoEn('titulo')],
  [/^La especialidad/, () => campoEn('especialidad')],
  [/cédula de Datos Personales/, () => campoEn('cedula')],
  [/fotograf|imágenes; se eligió/i, () => $('fotoMarco')],
  [/^Encabezado no encontrado|^La columna '/, () => $('vista')],
  [/^Campo vacío: (.+)$/, m => campoPorEtiqueta(m[1])],
  [/^([^:]{2,60}):/, m => campoPorEtiqueta(m[1])],
];
function destinoDeAviso(texto) {
  for (const [re, fn] of LUGAR_AVISO) { const m = String(texto).match(re); if (m) { const e = fn(m); if (e) return e; } }
  return null;
}
/** Lleva a un elemento: abre lo plegado, lo centra, lo resalta un momento y, si es un campo, lo deja listo para escribir. */
function irA(e) {
  if (!e) return;
  for (let p = e.parentElement; p; p = p.parentElement) if (p.tagName === 'DETAILS') p.open = true;
  const marco = e.matches('input, select, textarea') ? e.closest('.campo, td, label') || e : e;
  // lo alto (p. ej. todo el panel de prácticas) se muestra desde arriba; lo demás, centrado
  marco.scrollIntoView({ behavior: 'smooth', block: marco.getBoundingClientRect().height > innerHeight * 0.7 ? 'start' : 'center' });
  marco.classList.remove('resaltado');
  void marco.offsetWidth; // reinicia la animación
  marco.classList.add('resaltado');
  setTimeout(() => marco.classList.remove('resaltado'), 2300);
  if (e.matches('input, select, textarea')) e.focus({ preventScroll: true });
}
const itemAviso = a => {
  const destino = destinoDeAviso(a);
  return el('li', {}, destino
    ? el('button', { type: 'button', class: 'aviso-ir', title: 'Ir al lugar del aviso', onclick: () => irA(destinoDeAviso(a)) }, a)
    : a);
};

// ----------------------------------------------------------------------------- visor de documentos (solo para mirar)
const visor = { archivo: null, zoom: 1, giro: 0, turno: 0, volver: null };
const MAX_PIXELES = 16e6; // límite de los lienzos en Safari
function abrirVisor(nombre, archivo) {
  Object.assign(visor, { archivo, zoom: 1, giro: 0, volver: document.activeElement });
  $('visorTitulo').textContent = nombre;
  $('visor').classList.remove('oculto');
  document.body.classList.add('con-visor');
  $('visorCerrar').focus();
  dibujarVisor();
}
function cerrarVisor() {
  if ($('visor').classList.contains('oculto')) return;
  visor.turno++;
  $('visor').classList.add('oculto');
  document.body.classList.remove('con-visor');
  $('visorCuerpo').replaceChildren();
  visor.volver?.focus?.();
}
/** Lienzo de una página: ancho en pantalla «ancho» px, nítido en pantallas de alta densidad, sin pasar el límite de píxeles. */
function lienzo(anchoPx, altoPx, ancho) {
  let dpr = Math.min(2, window.devicePixelRatio || 1);
  const alto = ancho * altoPx / anchoPx;
  dpr = Math.min(dpr, Math.sqrt(MAX_PIXELES / (ancho * alto)));
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.floor(ancho * dpr)); c.height = Math.max(1, Math.floor(alto * dpr));
  c.style.width = `${Math.round(ancho)}px`;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, c.width, c.height);
  return { c, ctx, esc: c.width / anchoPx };
}
async function dibujarVisor() {
  const yo = ++visor.turno, cuerpo = $('visorCuerpo'), f = visor.archivo;
  $('visorZoom').textContent = `${Math.round(visor.zoom * 100)} %`;
  cuerpo.replaceChildren(el('p', { class: 'vacia' }, 'Cargando…'));
  const ancho = Math.min(1000, Math.max(240, cuerpo.clientWidth - 40)) * visor.zoom;
  let primera = true;
  const poner = c => { if (yo !== visor.turno) return; if (primera) { cuerpo.replaceChildren(); primera = false; } cuerpo.append(c); };
  try {
    if (EXT_IMAGEN.test(f.name)) {
      const url = URL.createObjectURL(f);
      try {
        const img = new Image(); img.src = url; await img.decode();
        const gira = visor.giro % 180 !== 0, w = img.naturalWidth, h = img.naturalHeight;
        const { c, ctx, esc } = lienzo(gira ? h : w, gira ? w : h, ancho);
        ctx.translate(c.width / 2, c.height / 2); ctx.rotate(visor.giro * Math.PI / 180);
        ctx.drawImage(img, -w * esc / 2, -h * esc / 2, w * esc, h * esc);
        poner(c);
      } finally { liberarUrl(url); }
      return;
    }
    const tarea = pdfjsLib.getDocument({ data: await leerBytes(f), verbosity: 0, disableFontFace: true });
    try {
      const pdf = await tarea.promise;
      const n = Math.min(pdf.numPages, 30);
      for (let i = 1; i <= n; i++) {
        if (yo !== visor.turno) return;
        const pag = await pdf.getPage(i);
        const rotation = (pag.rotate + visor.giro) % 360;
        const v1 = pag.getViewport({ scale: 1, rotation });
        const { c, ctx, esc } = lienzo(v1.width, v1.height, ancho);
        await pag.render({ canvasContext: ctx, viewport: pag.getViewport({ scale: esc, rotation }) }).promise;
        pag.cleanup();
        poner(c);
      }
      if (pdf.numPages > n) poner(el('p', { class: 'vacia' }, `Se muestran las primeras ${n} de ${pdf.numPages} páginas.`));
    } finally { tarea.destroy(); }
  } catch (e) {
    if (yo === visor.turno) cuerpo.replaceChildren(el('p', { class: 'vacia' }, `No se pudo mostrar el documento: ${mensajeError(e)}`));
  }
}

// ----------------------------------------------------------------------------- vista previa de la licencia (solo para mirar)
const cacheBytes = new Map();
async function actualizarVistaPrevia(nombre, mt, escrituras, yo) {
  const caja = $('vistaPrevia');
  if (!nombre) { caja.replaceChildren(el('p', { class: 'vacia' }, 'Elija la oficina técnica en el paso 1 para ver la licencia.')); return; }
  try {
    if (!cacheBytes.has(nombre)) cacheBytes.set(nombre, b64aBytes(PLANTILLAS_B64[nombre]));
    const pagina = await dibujarVistaPrevia({ wb: await libroPlantilla(nombre), mt, escrituras, foto: estado.foto,
      logos: { JSZip, nombre, bytes: cacheBytes.get(nombre) } });
    if (yo !== turno) return;
    caja.replaceChildren(pagina);
    pagina._ajustar();
    ajustarEscalaPrevia.k = 0;
    ajustarEscalaPrevia();
  } catch (e) {
    caja.replaceChildren(el('p', { class: 'vacia' }, `No se pudo dibujar la vista previa: ${e.message}`));
  }
}
/** Ancho de una barra de desplazamiento clásica (0 si el sistema usa barras superpuestas, p. ej. macOS). */
let anchoBarra = null;
function barraDesplazamiento() {
  if (anchoBarra === null) {
    const d = el('div', { style: 'position:absolute;top:-999px;width:100px;height:100px;overflow:scroll' });
    document.body.append(d);
    anchoBarra = d.offsetWidth - d.clientWidth;
    d.remove();
  }
  return anchoBarra;
}
/**
 * La página (A4 en puntos) se reduce para caber a lo ancho de la columna. El ancho disponible se calcula como si la
 * columna tuviera SIEMPRE barra de desplazamiento: si no, al aparecer la barra la vista se achica, la barra desaparece,
 * la vista crece y vuelve a aparecer… (parpadeo).
 */
function ajustarEscalaPrevia() {
  const pagina = $('vistaPrevia').firstElementChild, marco = $('vpMarco'), col = $('columnaDerecha');
  // (con «Ampliar» la barra es la del recuadro ampliado)
  if (!pagina?.classList.contains('vp-pagina')) { $('vistaPrevia').style.transform = ''; marco.style.height = ''; return; }
  const caja = $('vistaPreviaCaja');
  const contenedor = caja.classList.contains('ampliada') ? caja : col; // el que tiene la barra de desplazamiento
  const desplaza = getComputedStyle(contenedor).overflowY !== 'visible';
  const estilo = getComputedStyle(contenedor);
  const barraActual = desplaza ? contenedor.offsetWidth - contenedor.clientWidth - parseFloat(estilo.borderLeftWidth) - parseFloat(estilo.borderRightWidth) : 0;
  const ancho = marco.clientWidth + (desplaza ? barraActual - barraDesplazamiento() : 0);
  const k = Math.max(0.1, Math.min(1.5, (ancho - 2) / pagina.offsetWidth));
  if (Math.abs(k - (ajustarEscalaPrevia.k || 0)) < 0.002 && marco.style.height) return; // sin cambios: no tocar (evita ciclos)
  ajustarEscalaPrevia.k = k;
  $('vistaPrevia').style.transform = `scale(${k})`;
  marco.style.height = `${pagina.offsetHeight * k + 2}px`;
}

let turno = 0;
async function actualizar() {
  if (!estado.datos) return;
  const yo = ++turno;
  const avisos = [];
  const tipo = estado.tipo, mt = MAPEO.tipos[tipo], ofi = oficina();
  const sug = estado.tipoSugerido;
  const otroTramite = tramiteEquivocado();
  if (otroTramite) avisos.push(`Trámite: ${textoTramiteEquivocado(otroTramite)}`);
  if (sug && sug.tipo !== tipo) {
    avisos.push(sug.segun === 'licencia'
      ? `Tipo de licencia: la última licencia emitida es «${NOMBRES_TIPO[sug.tipo]}» y en una renovación el tipo no cambia, pero se eligió «${NOMBRES_TIPO[tipo]}». Verifique.`
      : `Tipo de licencia: el sistema sugiere «${NOMBRES_TIPO[sug.tipo]}» (${sug.razones.join('; ')}), pero se eligió «${NOMBRES_TIPO[tipo]}». Verifique.`);
  }
  if (estado.tipoCambiado) avisos.push(`Tipo de licencia: después de leer los documentos se cambió de «${NOMBRES_TIPO[estado.tipoCambiado.de]}» a «${NOMBRES_TIPO[estado.tipoCambiado.a]}» (${sug.razones.join('; ')}). Verifique; puede cambiarlo en el menú.`);
  if (!estado.tipoDetectado) avisos.push('No se pudo reconocer el tipo de licencia en el PDF: verifique el tipo elegido.');
  if (usaInstituciones()) for (const doc of estado.documentos || []) {
    const e = doc.tipo === 'laboral' ? empleadorEnDoc(doc) : null;
    if (e && !e.declarada) avisos.push(`Lugar de trabajo: el certificado laboral «${doc.nombre}» es de «${e.nombre}», que no está entre las instituciones de la solicitud. Si corresponde, agréguelo (sección Documentos).`);
  }
  const fir = firmantesActuales();
  if (fir && !fir.elaborado.trim()) avisos.push('Paso 1: no indicó quién realiza la licencia: el nombre y sus siglas quedarán vacíos.');
  if (fir && fir.elaborado.trim() && !fir.elabIniciales.trim()) avisos.push('Paso 1: faltan las siglas de quien realiza la licencia.');
  if (fir && fir.directora.trim() && !fir.dirIniciales.trim()) avisos.push(`Paso 1: faltan las siglas de la directora: en la licencia se usarán las de la plantilla (${MAPEO.siglas_direccion || '—'}).`);
  if (fir && !fir.responsable.trim()) avisos.push(`Paso 1: no indicó el responsable de la oficina técnica; se usará el de ${fir.oficina}: ${MAPEO.oficinas?.[fir.oficina]?.responsable || '(ninguno)'}.`);
  avisos.push(...ajustesManuales().map(x => x.error));
  $('tipoAyuda').replaceChildren(...(sug ? [el('b', {}, `Sugerido: ${NOMBRES_TIPO[sug.tipo]}`), ` — ${sug.razones.join('; ')}.`,
    estado.datos.tipo_licencia ? ` En GOB.EC eligió: «${estado.datos.tipo_licencia}».` : ''] : []));
  const llevaValores = estado.filasVisibles?.has('gen'); // Especialista: la licencia no imprime kV ni mA
  avisos.push(...(estado.datos.ajustes || []), ...avisosDeCampos(), ...advertencias(estado.datos).filter(a => !a.startsWith('Cédula con formato dudoso') && !a.startsWith('RUC/Cédula de facturación') && a !== 'Campo vacío: Título obtenido'
    && !(a.startsWith('Equipo sin energía') && !llevaValores)));
  if (esRenovacion()) {
    const d = estado.datos, lic = licenciaAnterior();
    if (estado.codigoDeLicencia && estado.codigoSolicitud && normalizarCodigo(estado.codigoSolicitud) !== d.codigo && d.codigo === lic?.codigo) {
      avisos.push(`Código N°: la solicitud decía «${estado.codigoSolicitud}»${codigoValido(normalizarCodigo(estado.codigoSolicitud)) ? '' : ' (no es un código de licencia)'}; se usó «${lic.codigo}», el de la última licencia emitida. Verifique.`);
    }
    if (estado.renovacionDeLicencia && d.renovacion === String(+lic?.renovacion + 1)) avisos.push(`N° de renovación: la solicitud no lo indica; se puso ${d.renovacion} (la última licencia emitida es la renovación N° ${lic.renovacion}). Verifique.`);
    avisos.push(...avisosRenovacion(d, lic, { docsListo: !!estado.docsListo }));
  }
  dibujarAmpliacion(avisos);
  if (estado.docsListo) {
    const ilegibles = documentosIlegibles();
    if (ilegibles.length) avisos.push(`Documentos que no se pudieron leer (${ilegibles.length}): ${ilegibles.map(x => `«${x.nombre}» (${x.motivo})`).join('; ')}. Revíselos.`);
    avisos.push(...avisosDocumentos(listaActual(), estado.datos).map(a => `Documentos: ${a}`));
  }
  else if (estado.documentos) avisos.push('Documentos: todavía se están leyendo los certificados (ver «Documentos del expediente»).');
  if (!estado.foto) avisos.push(estado.imagenes.length ? 'No se pudo leer la fotografía.' : 'No se encontró la fotografía: la licencia saldrá sin foto (puede agregarla con «Cambiar foto…»).');
  else if (estado.imagenes.length > 1) avisos.push(`Había ${estado.imagenes.length} imágenes; se eligió «${estado.foto.nombre}». Verifique que sea la correcta.`);

  const v = variables(estado.datos, mt);
  $('nombreSalida').textContent = `Archivo: ${nombreArchivo(MAPEO, v)}`;
  let escrituras = [], habilitar = false, textoPlantilla;
  if (!ofi) {
    textoPlantilla = 'Elija la oficina técnica en el paso 1.';
  } else {
    try {
      const nombre = buscarPlantilla(NOMBRES_PLANTILLAS, mt, ofi);
      textoPlantilla = `Plantilla: ${nombre}`;
      const hoja = await hojaDatos(nombre, mt);
      const plan = planificar(hoja, mt, v);
      escrituras = [...plan.escrituras, ...planFirmantes(hoja, parseInt(mt.fila_datos, 10), firmantesActuales(), MAPEO),
        ...planCodigo(await libroPlantilla(nombre), mt, codigoParaLicencia())];
      avisos.push(...plan.avisos);
      habilitar = true;
    } catch (e) {
      textoPlantilla = e.message;
    }
  }
  if (yo !== turno) return; // llegó una edición más nueva: solo la última actualiza la pantalla
  actualizarVistaPrevia(ofi ? (() => { try { return buscarPlantilla(NOMBRES_PLANTILLAS, mt, ofi); } catch { return ''; } })() : '', mt, escrituras, yo);
  const errores = bloqueos();
  $('plantilla').textContent = textoPlantilla;
  $('generar').disabled = !habilitar || errores.length > 0;
  for (const id of ['bloqueos', 'bloqueos4']) {
    $(id).classList.toggle('oculto', !errores.length);
    $(id).replaceChildren(el('b', {}, 'No se puede generar la licencia hasta corregir:'), el('ul', {}, ...errores.map(itemAviso)));
  }

  const caja = $('avisos');
  caja.classList.toggle('oculto', !avisos.length);
  caja.replaceChildren(el('b', {}, 'Revise antes de generar:'), el('ul', {}, ...avisos.map(itemAviso)));
  $('panelPista').classList.toggle('oculto', !avisos.length && !errores.length);
  const panel = $('panelAvisos');
  panel.classList.toggle('oculto', !avisos.length && !errores.length);
  panel.classList.toggle('con-errores', errores.length > 0);
  $('panelTitulo').textContent = [errores.length ? `✖ ${errores.length} por corregir` : '', avisos.length ? `⚠ ${avisos.length} aviso${avisos.length > 1 ? 's' : ''}` : ''].filter(Boolean).join(' · ');
  const conDato = escrituras.filter(e => !/^X{4,}$/i.test(String(textoValor(e.valor)).trim())); // las que quedan XXXXXXXX no se listan
  $('numCeldas').textContent = conDato.length;
  $('tablaVista').replaceChildren(...conDato.map(e => el('tr', {}, el('td', {}, e.hoja ? `${e.hoja}!${colLetra(e.col)}${e.fila}` : colLetra(e.col)), el('td', {}, e.encabezado), el('td', {}, textoValor(e.valor)))));
}
/**
 * Código que va a la licencia impresa: solo en la renovación y solo si tiene forma de código (p. ej. «C-2012»; no una
 * cédula escrita por error en GOB.EC). Si no, la plantilla queda con «LOA» y el campo lo avisa.
 */
// en la licencia, en mayúsculas (el campo no las fuerza)
const codigoParaLicencia = () => { const c = esRenovacion() ? String(estado.datos?.codigo || '').trim().toUpperCase() : ''; return codigoValido(c) ? c : ''; };
const colLetra = n => { let s = ''; for (; n > 0; n = Math.floor((n - 1) / 26)) s = String.fromCharCode(65 + ((n - 1) % 26)) + s; return s; };

// ----------------------------------------------------------------------------- firmantes (paso 1)
// Responsable de la OT (por oficina), quien elabora, la directora (nombre y siglas) y el subsecretario (solo el nombre):
// se proponen los de mapeo.json, el técnico los cambia y el navegador los recuerda.
const TITULOS_NOMBRE = new Set(['ing', 'msc', 'mgs', 'mg', 'mgtr', 'dr', 'dra', 'lic', 'lcda', 'lcdo', 'abg', 'arq', 'tlgo', 'tlga', 'phd', 'bqf', 'econ', 'sr', 'sra']);
/** «ING. GABRIELA ALTAMIRANO M.» -> «GAM» (primera letra de cada palabra, sin títulos). */
function inicialesDe(nombre) {
  return String(nombre || '').split(/\s+/).map(w => w.replace(/[^A-Za-zÁÉÍÓÚÑáéíóúñ]/g, ''))
    .filter(w => w && !TITULOS_NOMBRE.has(w.toLowerCase())).map(w => w[0]).join('').toLocaleUpperCase('es');
}
const leerJson = k => { try { return JSON.parse(leerPreferencia(k) || 'null'); } catch { return null; } };
const datosOficina = ofi => MAPEO.oficinas?.[ofi] || {};
function firmantesActuales() {
  if (!oficina()) return null;
  return { oficina: oficina(), responsable: $('respNombre').value, respIniciales: $('respIniciales').value, elaborado: $('elabNombre').value, elabIniciales: $('elabIniciales').value,
    directora: $('dirNombre').value, dirIniciales: $('dirIniciales').value, subsecretario: $('subNombre').value };
}
const PARES_FIRMANTES = [['respNombre', 'respIniciales'], ['elabNombre', 'elabIniciales'], ['dirNombre', 'dirIniciales']];
const directoraPorDefecto = () => ({ nombre: MAPEO.directora || '', iniciales: MAPEO.siglas_direccion || '' });
const subsecretarioPorDefecto = () => ({ nombre: MAPEO.subsecretario || '' });
/** Ayuda bajo la directora / el subsecretario: el nombre por defecto y, si se cambió, un botón para volver a él. */
function ayudaPorDefecto(id, texto, cambiado, volver) {
  $(id).replaceChildren(texto, ...(cambiado ? [' ', el('button', { type: 'button', class: 'enlace', onclick: volver }, '↻ Volver al nombre por defecto')] : []));
}
async function mostrarFirmantes() {
  const ofi = oficina();
  $('firmantes').classList.toggle('oculto', !ofi);
  if (!ofi) return;
  const o = datosOficina(ofi);
  // responsable: el de la oficina (mapeo.json → oficinas), salvo que el técnico lo haya cambiado en este navegador
  const resp = leerJson(`responsable:${ofi}`) || { nombre: o.responsable || '', iniciales: o.iniciales || '' };
  const elab = leerJson('elaborado') || { nombre: '', iniciales: '' };
  $('respNombre').value = resp.nombre; $('respIniciales').value = resp.iniciales;
  $('elabNombre').value = elab.nombre; $('elabIniciales').value = elab.iniciales;
  const dir = leerJson('directora') || directoraPorDefecto();
  $('dirNombre').value = dir.nombre; $('dirIniciales').value = dir.iniciales;
  $('subNombre').value = (leerJson('subsecretario') || subsecretarioPorDefecto()).nombre;
  for (const [nom, ini] of PARES_FIRMANTES) $(ini).dataset.manual = $(ini).value && $(ini).value !== inicialesDe($(nom).value) ? '1' : '';
  $('respAyuda').textContent = o.responsable ? `Responsable de ${ofi}${o.ciudad ? ` (${o.ciudad})` : ''}: ${o.responsable} (${o.iniciales || 'sin siglas'}).` : '';
  refrescarFirmantes();
}
function refrescarFirmantes() {
  const f = firmantesActuales();
  if (!f) return;
  const ini = x => String(x || '').toLocaleUpperCase('es').replace(/[^A-ZÁÉÍÓÚÑ]/g, '');
  const o = datosOficina(f.oficina);
  const resp = f.responsable.trim() ? ini(f.respIniciales) : ini(o.iniciales);
  const dir = (f.directora.trim() ? ini(f.dirIniciales) : '') || ini(MAPEO.siglas_direccion) || '…';
  $('siglasVista').textContent = `${f.elaborado.trim() ? ini(f.elabIniciales) : ''}/${resp}/${dir}`;
  $('elabAyuda').textContent = f.elaborado.trim() ? '' : 'Escriba su nombre y sus siglas: si lo deja vacío, el nombre y las siglas de quien elabora quedarán vacíos.';
  // directora y subsecretario: vacíos, la licencia lleva los de por defecto (mapeo.json)
  const dd = directoraPorDefecto(), sd = subsecretarioPorDefecto();
  const mismo = (a, b) => sinTildes(String(a || '')).replace(/\s+/g, ' ').trim().toLocaleUpperCase('es') === sinTildes(String(b || '')).replace(/\s+/g, ' ').trim().toLocaleUpperCase('es');
  ayudaPorDefecto('dirAyuda', f.directora.trim() ? `Por defecto: ${dd.nombre} (${dd.iniciales}). Su nombre va en la firma y sus siglas al final de las siglas de la licencia.`
    : `Vacío: en la licencia irá ${dd.nombre} (${dd.iniciales}).`, !mismo(f.directora, dd.nombre) || !mismo(f.dirIniciales, dd.iniciales),
  () => { $('dirNombre').value = dd.nombre; $('dirIniciales').value = dd.iniciales; $('dirIniciales').dataset.manual = ''; guardarFirmantes(); });
  ayudaPorDefecto('subAyuda', f.subsecretario.trim() ? `Por defecto: ${sd.nombre}. Solo su nombre va en la licencia (sin siglas).`
    : `Vacío: en la licencia irá ${sd.nombre}.`, !mismo(f.subsecretario, sd.nombre),
  () => { $('subNombre').value = sd.nombre; guardarFirmantes(); });
}
function iniciarFirmantes() {
  $('subNombre').addEventListener('input', guardarFirmantes);
  for (const [nom, ini] of PARES_FIRMANTES) {
    // las siglas se proponen a partir del nombre mientras el técnico no las escriba a mano
    $(nom).addEventListener('input', () => {
      if (!$(ini).dataset.manual) $(ini).value = inicialesDe($(nom).value);
      guardarFirmantes();
    });
    $(ini).addEventListener('input', () => { $(ini).dataset.manual = $(ini).value ? '1' : ''; guardarFirmantes(); });
  }
}
function guardarFirmantes() {
  const ofi = oficina();
  if (!ofi) return;
  guardarPreferencia(`responsable:${ofi}`, JSON.stringify({ nombre: $('respNombre').value, iniciales: $('respIniciales').value }));
  guardarPreferencia('elaborado', JSON.stringify({ nombre: $('elabNombre').value, iniciales: $('elabIniciales').value }));
  guardarPreferencia('directora', JSON.stringify({ nombre: $('dirNombre').value, iniciales: $('dirIniciales').value }));
  guardarPreferencia('subsecretario', JSON.stringify({ nombre: $('subNombre').value }));
  refrescarFirmantes();
  despues(actualizar);
}

// ----------------------------------------------------------------------------- generar y descargar
async function generar() {
  const boton = $('generar');
  const ofi = oficina();
  if (!ofi) { mensaje('estadoGenerar', 'Elija la oficina técnica en el paso 1.', 'error'); return; }
  if (bloqueos().length) { actualizar(); return; }
  const ajustes = ajustesManuales();
  if (ajustes.length && !(await confirmarAjustes(ajustes.map(x => etiquetaDe(x.campo))))) return;
  boton.disabled = true;
  mensaje('estadoGenerar', 'Generando la licencia…');
  try {
    const mt = MAPEO.tipos[estado.tipo];
    const nombre = buscarPlantilla(NOMBRES_PLANTILLAS, mt, ofi);
    // por si se generó sin salir del último campo editado: mismos arreglos que al salir de cada campo
    for (const k of estado.visibles || []) {
      const r = REGLAS[k];
      if (r?.alSalir && typeof estado.datos[k] === 'string') estado.datos[k] = r.alSalir(estado.datos[k]);
    }
    for (const [f, fila] of Object.entries(estado.datos.filas_licencia || {})) {
      for (const c of Object.keys(fila)) if (typeof fila[c] === 'string') fila[c] = REGLAS[reglaFila(f, c)].alSalir(fila[c]);
    }
    const res = await llenar(libs, { datos: estado.datos, tipo: estado.tipo, mapeo: MAPEO, plantilla: b64aBytes(PLANTILLAS_B64[nombre]), foto: estado.foto, firmantes: firmantesActuales(), codigo: codigoParaLicencia() });
    descargar(res.archivo, res.nombre);
    // los demás avisos ya se muestran en el paso 3; aquí solo lo nuevo (p. ej. si la foto no se pudo insertar)
    const extra = res.avisos.filter(a => a.startsWith('No se pudo insertar') || a.startsWith('El mapeo no define'));
    mensaje('estadoGenerar', `Descargado: ${res.nombre}. Ábralo en Excel y complete lo que corresponde a los revisores.${extra.length ? ' Aviso: ' + extra.join(' · ') : ''}`, extra.length ? 'error' : 'ok');
    await registrarEnBase(mt);
  } catch (e) {
    mensaje('estadoGenerar', `No se pudo generar: ${e.message || e}`, 'error');
  } finally {
    actualizar(); // reactiva el botón solo si no hay errores en rojo
  }
}

// ----------------------------------------------------------------------------- base de datos (registroBD.js)
/** Agrega la licencia recién generada a la base de datos del técnico (si subió su Excel). Nunca impide la descarga. */
async function registrarEnBase(mt) {
  try {
    const registro = registroDeLicencia(estado.datos, { tipo: estado.tipo, nombreTipo: NOMBRES_TIPO[estado.tipo], mapeoTipo: mt,
      elaborado: firmantesActuales()?.elaborado || '', fecha: new Date() });
    const r = await BD.registrar(ExcelJS, registro);
    const quien = registro.nombre || registro.cedula;
    if (!r) mensaje('estadoBD', 'Esta licencia no se registró: no hay una base de datos cargada. Suba su Excel o empiece una base nueva para registrar las siguientes.', 'aviso');
    else mensaje('estadoBD', `✔ ${quien} ${r.nuevo ? `se agregó a su base de datos con el N° ${r.numero}` : `ya estaba en su base de datos (N° ${r.numero}): se actualizó su fila`}.`, 'ok');
  } catch (e) {
    mensaje('estadoBD', `No se pudo registrar la licencia en la base de datos (${e.message || e}). La licencia sí se descargó.`, 'aviso');
  }
  await mostrarBaseDatos();
}

async function mostrarBaseDatos() {
  const base = await baseCargadaSegura();
  const ver = (id, si) => $(id).classList.toggle('oculto', !si);
  ver('bdSubirEt', !base); ver('bdNueva', !base && !!ENCABEZADO_BD); ver('bdDescargar', !!base); ver('bdTerminar', !!base);
  $('baseDatos').classList.toggle('activa', !!base);
  const hoy = base?.hoy || [];
  $('bdEstado').textContent = base
    ? `Base de datos cargada: «${base.nombre}». Cada licencia que genere se agrega sola. ${hoy.length ? `Hoy: ${hoy.length} licencia(s).` : 'Todavía no se ha registrado ninguna licencia.'} Al terminar, use «Terminar el día»: descarga el Excel actualizado y lo quita de este navegador.`
    : 'Suba su Excel de la base de datos al empezar el día (o empiece una base nueva): cada licencia que genere se agregará sola, una vez por cédula + tipo + N° de renovación. Al terminar el día, descárguelo actualizado.';
  ver('bdHoy', hoy.length > 0);
  $('bdHoy').replaceChildren(...hoy.map(x => el('li', {}, el('b', {}, `N° ${x.numero}`), ` ${x.nombre || x.cedula} · ${x.tipo}${x.nuevo ? '' : ' (actualizada)'}`)));
}
const baseCargadaSegura = () => BD.baseCargada().catch(() => null);

function prepararBaseDatos() {
  const fallo = e => mensaje('estadoBD', `Base de datos: ${e.message || e}`, 'error');
  const bajar = base => descargar(base.bytes, base.nombre.replace(/\.xlsx$/i, '') + '.xlsx');
  $('bdSubir').addEventListener('change', async e => {
    const f = e.target.files[0]; e.target.value = '';
    if (!f) return;
    try { await BD.subirBase(ExcelJS, f); mensaje('estadoBD', `✔ «${f.name}» cargado: las licencias que genere se agregarán a este Excel.`, 'ok'); } catch (err) { fallo(err); }
    mostrarBaseDatos();
  });
  $('bdNueva').addEventListener('click', async () => {
    try { await BD.baseNueva(ExcelJS, ENCABEZADO_BD, `BASE DE DATOS ${firmantesActuales()?.elabIniciales || 'LICENCIAS'} ${new Date().toISOString().slice(0, 10)}.xlsx`); mensaje('estadoBD', '✔ Base nueva creada con el encabezado de la matriz.', 'ok'); } catch (err) { fallo(err); }
    mostrarBaseDatos();
  });
  $('bdDescargar').addEventListener('click', async () => {
    const base = await baseCargadaSegura();
    if (base) { bajar(base); mensaje('estadoBD', `Se descargó «${base.nombre}» actualizado. Sigue cargado: puede seguir generando licencias.`, 'ok'); }
  });
  $('bdTerminar').addEventListener('click', async () => {
    const base = await baseCargadaSegura();
    if (!base) return;
    bajar(base);
    await BD.quitarBase();
    mensaje('estadoBD', `✔ Se descargó «${base.nombre}» con ${base.hoy?.length || 0} licencia(s) de hoy y se quitó de este navegador. Mañana vuelva a subirlo.`, 'ok');
    mostrarBaseDatos();
  });
  mostrarBaseDatos();
}

/** Mensaje emergente antes de generar cuando un campo excede su largo pero se deja generar. */
function confirmarAjustes(campos) {
  return new Promise(resolver => {
    const caja = $('ajusteManual');
    $('ajusteCampos').textContent = campos.map(c => c.toLocaleUpperCase('es')).join(', ');
    $('ajusteEtiqueta').textContent = campos.length > 1 ? 'de los siguientes campos' : 'del siguiente campo';
    caja.classList.remove('oculto');
    document.body.classList.add('con-visor');
    const antes = document.activeElement;
    const cerrar = ok => {
      caja.classList.add('oculto');
      document.body.classList.remove('con-visor');
      $('ajusteAceptar').removeEventListener('click', aceptar);
      document.removeEventListener('keydown', tecla, true);
      antes?.focus?.();
      resolver(ok);
    };
    const aceptar = () => cerrar(true);
    const tecla = e => { if (e.key === 'Escape') { e.stopPropagation(); cerrar(false); } };
    $('ajusteAceptar').addEventListener('click', aceptar);
    document.addEventListener('keydown', tecla, true);
    $('ajusteAceptar').focus();
  });
}

function descargar(bytes, nombre, tipo = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet') {
  const blob = new Blob([bytes], { type: tipo });
  const url = URL.createObjectURL(blob);
  const a = el('a', { href: url, download: nombre });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

// ----------------------------------------------------------------------------- tipo de trámite (menú inicial)
// Al abrir la página el técnico elige «Primera vez» o «Renovación»; el resto de la página queda inactivo y desenfocado
// detrás del menú hasta que elija. Desde la cabecera puede cambiarlo («Cambiar tipo de trámite»): se descarta lo cargado.
const FONDO_MENU = ['cabecera', 'disposicion', 'pie'];
function abrirMenuTramite() {
  const cambio = !!estado.tramite;
  $('menuCancelar').classList.toggle('oculto', !cambio);
  $('menuAviso').classList.toggle('oculto', !(cambio && estado.datos));
  for (const b of document.querySelectorAll('.opcion-tramite')) b.classList.toggle('actual', b.dataset.tramite === estado.tramite);
  for (const id of FONDO_MENU) $(id)?.setAttribute('inert', ''); // ni el teclado ni el ratón llegan a lo de atrás
  $('menuTramite').classList.remove('oculto');
  document.body.classList.add('con-menu');
  (document.querySelector('.opcion-tramite.actual') || document.querySelector('.opcion-tramite')).focus();
}
function cerrarMenuTramite() {
  $('menuTramite').classList.add('oculto');
  document.body.classList.remove('con-menu');
  for (const id of FONDO_MENU) $(id)?.removeAttribute('inert');
}
/** Elige el tipo de trámite; si cambia y ya había un expediente, se descarta (o se vuelve a leer con el nuevo tipo). */
function elegirTramite(tramite, { releer = false } = {}) {
  const cambia = tramite !== estado.tramite;
  const archivos = estado.ultimosArchivos;
  estado.tramite = tramite;
  cerrarMenuTramite();
  $('tramiteNombre').textContent = TRAMITES[tramite];
  $('tramiteActual').classList.remove('oculto');
  document.body.dataset.tramite = tramite;
  $('ayudaZona').textContent = tramite === 'renovacion'
    ? 'Renovación: incluya la solicitud de renovación de GOB.EC, la última licencia emitida, la foto y los certificados.'
    : 'Primera vez: incluya la solicitud de GOB.EC, la foto y los certificados.';
  if (!cambia) return;
  if (estado.datos) reiniciarExpediente();
  if (releer && archivos) cargar(archivos);
  else $('paso1').scrollIntoView({ behavior: 'smooth', block: 'start' });
}
/** Descarta el expediente cargado (los archivos originales no se tocan) y deja la página como al abrirla. */
function reiniciarExpediente() {
  turnoDocs++; turno++; // cancela la lectura de documentos y las actualizaciones pendientes
  cerrarVisor();
  Object.assign(estado, { datos: null, original: null, documentos: null, docsListo: undefined, archivoSolicitud: null,
    imagenes: [], textoSolicitud: '', tramiteSolicitud: '', ultimosArchivos: null, tipoSugerido: null, tipoCambiado: null, tipoManual: false });
  ponerFoto(null);
  for (const id of ['paso3', 'paso4', 'columnaDerecha', 'avisoTramite']) $(id).classList.add('oculto');
  $('disposicion').classList.remove('activa');
  for (const id of ['camposPrincipales', 'camposOtros', 'tablaDocs', 'listaControl', 'vistaPrevia', 'tablaVista', 'avisos', 'bloqueos', 'bloqueos4']) $(id).replaceChildren();
  for (const id of ['estado', 'estadoDocs', 'estadoGenerar']) mensaje(id, '');
}
/** La solicitud cargada es de otro tipo de trámite que el elegido: devuelve el que corresponde, o '' si está bien. */
function tramiteEquivocado() {
  const s = estado.tramiteSolicitud;
  if (!estado.datos || !s) return '';
  if (esRenovacion() && s === 'primera') return 'primera';
  if (!esRenovacion() && s === 'renovacion') return 'renovacion';
  return '';
}
const textoTramiteEquivocado = otro => (otro === 'renovacion'
  ? 'la solicitud cargada es de RENOVACIÓN, pero eligió «Primera vez». Si corresponde, cambie a «Renovación» (botón en la parte superior del paso 3).'
  : 'la solicitud cargada es de PRIMERA VEZ (emisión), pero eligió «Renovación». Si corresponde, cambie a «Primera vez» (botón en la parte superior del paso 3).');
/** Recuadro naranja al inicio del paso 3 que ofrece cambiar de tipo de trámite y volver a leer el expediente. */
function dibujarAvisoTramite() {
  const caja = $('avisoTramite'), otro = tramiteEquivocado();
  caja.classList.toggle('oculto', !otro);
  if (!otro) { caja.replaceChildren(); return; }
  caja.replaceChildren(
    el('p', {}, el('b', {}, 'Atención: '), otro === 'renovacion'
      ? 'esta solicitud de GOB.EC es de renovación, pero se eligió «Primera vez».'
      : 'esta solicitud de GOB.EC es de primera vez (emisión), pero se eligió «Renovación».',
    ' Puede seguir así si lo considera correcto.'),
    el('button', { type: 'button', class: 'boton secundario', onclick: () => elegirTramite(otro, { releer: true }) },
      `Cambiar a «${TRAMITES[otro]}» y volver a leer el expediente`));
}

// ----------------------------------------------------------------------------- eventos
function iniciar() {
  // menú inicial: el tipo de trámite se elige siempre al abrir la página
  for (const b of document.querySelectorAll('.opcion-tramite')) b.addEventListener('click', () => elegirTramite(b.dataset.tramite));
  $('cambiarTramite').addEventListener('click', abrirMenuTramite);
  $('menuCancelar').addEventListener('click', cerrarMenuTramite);
  $('menuTramite').addEventListener('keydown', e => {
    if (e.key === 'Escape' && estado.tramite) { e.stopPropagation(); cerrarMenuTramite(); $('cambiarTramite').focus(); }
    if (e.key === 'Tab') { // el foco no sale del menú
      const focos = [...$('menuTramite').querySelectorAll('button:not(.oculto)')];
      const i = focos.indexOf(document.activeElement);
      if (e.shiftKey && i <= 0) { e.preventDefault(); focos[focos.length - 1].focus(); }
      else if (!e.shiftKey && i === focos.length - 1) { e.preventDefault(); focos[0].focus(); }
    }
  });
  abrirMenuTramite();
  $('version').textContent = __VERSION__; // «Beta 1.13»… (web/package.json → versionPublica)
  const guardada = leerPreferencia('oficina');
  const radio = guardada && document.querySelector(`input[name=oficina][value="${guardada}"]`);
  if (radio) radio.checked = true;
  for (const r of document.querySelectorAll('input[name=oficina]')) {
    r.addEventListener('change', () => { guardarPreferencia('oficina', r.value); mostrarFirmantes().then(() => actualizar()); });
  }
  iniciarFirmantes();
  // panel de avisos: se puede plegar; el navegador recuerda cómo lo dejó
  const plegar = v => { $('panelAvisos').classList.toggle('minimizado', v); $('panelToggle').setAttribute('aria-expanded', String(!v)); };
  plegar(leerPreferencia('avisosPlegados') === '1');
  $('panelToggle').addEventListener('click', () => { const v = !$('panelAvisos').classList.contains('minimizado'); plegar(v); guardarPreferencia('avisosPlegados', v ? '1' : '0'); });
  mostrarFirmantes();
  // vista previa: se ajusta al ancho de la columna; «Ampliar» la muestra grande sobre la página
  // solo cuando cambia el ancho (cambiar la altura del marco también avisa al observador)
  let anchoMarco = 0;
  new ResizeObserver(() => {
    const w = $('vpMarco').clientWidth;
    if (w === anchoMarco) return;
    anchoMarco = w;
    requestAnimationFrame(ajustarEscalaPrevia);
  }).observe($('vpMarco'));
  const ampliar = v => {
    $('vistaPreviaCaja').classList.toggle('ampliada', v);
    $('vpAmpliar').textContent = v ? 'Cerrar' : 'Ampliar';
    $('vpAmpliar').setAttribute('aria-expanded', String(v));
    ajustarEscalaPrevia.k = 0;
    ajustarEscalaPrevia();
  };
  // visor de documentos
  const zoom = k => { visor.zoom = Math.min(3, Math.max(0.5, Math.round(visor.zoom * k * 100) / 100)); dibujarVisor(); };
  $('visorMas').addEventListener('click', () => zoom(1.25));
  $('visorMenos').addEventListener('click', () => zoom(0.8));
  $('visorGirar').addEventListener('click', () => { visor.giro = (visor.giro + 90) % 360; dibujarVisor(); });
  $('visorCerrar').addEventListener('click', cerrarVisor);
  $('visor').addEventListener('click', e => { if (e.target === $('visor')) cerrarVisor(); });
  window.addEventListener('keydown', e => { if (e.key === 'Escape') cerrarVisor(); });
  $('vpAmpliar').addEventListener('click', () => ampliar(!$('vistaPreviaCaja').classList.contains('ampliada')));
  window.addEventListener('keydown', e => { if (e.key === 'Escape' && $('vistaPreviaCaja').classList.contains('ampliada')) ampliar(false); });
  // clic (o Enter) en la licencia de la vista previa: se abre grande, sin buscar el botón «Ampliar»
  const marcoPrevia = $('vpMarco');
  marcoPrevia.setAttribute('tabindex', '0');
  marcoPrevia.setAttribute('role', 'button');
  marcoPrevia.setAttribute('aria-label', 'Ver la licencia en grande');
  marcoPrevia.title = 'Clic para ver la licencia en grande';
  const abrirPrevia = () => { if (!$('vistaPreviaCaja').classList.contains('ampliada') && $('vistaPrevia').querySelector('.vp-pagina')) ampliar(true); };
  marcoPrevia.addEventListener('click', abrirPrevia);
  marcoPrevia.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); abrirPrevia(); } });
  $('tipo').addEventListener('change', () => { estado.tipo = $('tipo').value; estado.tipoManual = true; estado.tipoCambiado = null; if (estado.datos) recalcularFilas(estado.datos); dibujarCampos(); actualizar(); });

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
  // formatos que se aceptan (formatos.js): el selector de archivos solo muestra esos; los demás se avisan al cargarlos
  $('elegirArchivos').accept = ACEPTA;
  $('cambiarFoto').accept = ACEPTA.split(',').filter(x => !/pdf|rar/.test(x)).join(',');
  $('formatosImagen').textContent = FORMATOS_IMAGEN;
  $('noAdmitidos').textContent = LISTA_NO_ADMITIDOS;
  for (const id of ['elegirArchivos', 'elegirCarpeta']) {
    $(id).addEventListener('change', e => { const fs = [...e.target.files]; e.target.value = ''; if (fs.length) cargar(fs); });
  }
  $('cambiarFoto').addEventListener('change', async e => {
    const fs = [...e.target.files]; e.target.value = '';
    const { imagenes, avisos } = await clasificar(fs);
    if (!imagenes.length) { mensaje('estado', avisos.length ? avisos.join(' ') : `La foto debe ser una imagen (${FORMATOS_IMAGEN}).`, 'error'); return; }
    estado.imagenes = [imagenes[0]];
    await ponerFoto(imagenes[0]);
    actualizar();
  });
  $('quitarFoto').addEventListener('click', async () => { estado.imagenes = []; await ponerFoto(null); actualizar(); });
  $('generar').addEventListener('click', generar);
  prepararBaseDatos();
}

iniciar();
// para las pruebas automáticas: resumen de los documentos leídos
globalThis.__estadoPracticas = () => ({ asignadas: estado.datos?.practicas_asignadas, filas: estado.datos?.filas_licencia, sinReconocer: estado.datos?.practicas_sin_reconocer, equipos: estado.datos?.equipos, fuentes: estado.datos?.fuentes, titulo: estado.datos?.titulo, t3: estado.datos?.titulos_tercer_nivel, t4: estado.datos?.titulos_cuarto_nivel, fuenteProfesion: estado.fuenteProfesion });
globalThis.__documentos = () => ({ listo: estado.docsListo, docs: (estado.documentos || []).map(({ nombre, tipo, emision, lectura, texto, error }) => ({ nombre, tipo, emision, lectura, texto, error })) });
