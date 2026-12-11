// Interfaz del navegador. Todo ocurre en este equipo: no hay servidor ni conexión a internet.
import * as pdfjsLib from 'pdfjs-dist/legacy/build/pdf.mjs';
import * as pdfjsWorker from 'pdfjs-dist/legacy/build/pdf.worker.mjs';
import ExcelJS from 'exceljs/dist/exceljs.min.js';
import JSZip from 'jszip';
import { plantillas as PLANTILLAS_B64, mapeo as MAPEO } from 'recursos:datos';
import { extraer, advertencias, norm } from './extractor.js';
import { llenar, planificar, variables, tipoDesdePdf, buscarPlantilla, nombreArchivo } from './llenador.js';
import { REGLAS, PROVINCIAS, NOMBRES_PROVINCIAS, provinciaOficial, ciudadOficial, provinciaDeCiudad, conTildes, fechaDdMmAaaa, generoOficial } from './campos.js';

// pdf.js corre en la misma página (sin "worker" aparte): funciona igual con doble clic (file://) que en la web,
// en Edge, Chrome, Firefox y Safari. Los PDF de GOB.EC son pequeños, así que no se nota.
globalThis.pdfjsWorker = pdfjsWorker;

const libs = { ExcelJS, JSZip };
const $ = id => document.getElementById(id);
const NOMBRES_PLANTILLAS = Object.keys(PLANTILLAS_B64);
const EXT_IMAGEN = /\.(jpe?g|png)$/i;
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
  { titulo: 'Prácticas solicitadas', campos: ['renovacion'], listas: ['equipos', 'fuentes'] },
];
const OCULTOS = new Set(['codigo']); // no va en la licencia
const ANCHOS = new Set(['titulo', 'especialidad', 'inst_razon_social', 'direccion', 'correo', 'inst_direccion', 'funciones', 'tramite', 'descripcion_actualizacion']);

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
    estado.datos = normalizar(datos);
    estado.original = structuredClone(estado.datos);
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
/** Arreglos al leer la solicitud: mayúsculas, tildes del título, fecha dd/mm/aaaa y nombres oficiales de provincia/ciudad. */
function normalizar(d) {
  for (const k of ['nombres', 'apellidos']) if (d[k]) d[k] = String(d[k]).toUpperCase().replace(/\s+/g, ' ').trim();
  const titulo = t => conTildes(String(t || '').replace(/\s+/g, ' ').trim());
  if (d.titulo) d.titulo = titulo(d.titulo);
  d.especialidad = titulo(d.especialidad);
  d.titulos_tercer_nivel = (d.titulos_tercer_nivel || []).map(titulo);
  d.titulos_cuarto_nivel = (d.titulos_cuarto_nivel || []).map(titulo);
  if (d.fecha_nacimiento) d.fecha_nacimiento = fechaDdMmAaaa(d.fecha_nacimiento);
  if (d.genero) d.genero = generoOficial(d.genero);
  const prov = provinciaOficial(d.provincia) || (!d.provincia && provinciaDeCiudad(d.ciudad));
  if (prov) {
    d.provincia = prov;
    d.ciudad = ciudadOficial(prov, d.ciudad) || d.ciudad || '';
  }
  return d;
}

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
  for (const k of OCULTOS) usados.delete(k);
  return { usados, listas };
}

let idCampo = 0;
const botonRestablecer = alPulsar => el('button', { type: 'button', class: 'restablecer', title: 'Volver al valor leído de la solicitud',
  'aria-label': 'Restablecer el valor leído de la solicitud', onclick: alPulsar }, '↻');

/**
 * Un campo: entrada (o menú) + botón amarillo para restablecer + aviso naranja.
 * cont/orig: objeto con el valor actual y con el leído de la solicitud (null = fila nueva, sin restablecer).
 */
function crearCampo(k, cont, orig, { etiqueta, regla, opciones, compacto = false, alCambiar, aviso: avisoPropio, error: fnError, nota, maximo } = {}) {
  const r = REGLAS[regla ?? k] || {};
  const fnAviso = avisoPropio || r.aviso;
  const id = `campo${++idCampo}`;
  let entrada;
  if (opciones) {
    entrada = el('select', { id, 'data-campo': k });
    const poner = () => {
      const ops = opciones();
      const v = cont[k] ?? '';
      const lista = [['', '— Elija —'], ...ops.map(o => [o, o])];
      if (v && !ops.includes(v)) lista.push([v, `${v} (según la solicitud)`]);
      entrada.replaceChildren(...lista.map(([val, txt]) => el('option', { value: val }, txt)));
      entrada.value = v;
    };
    entrada.poner = poner;
    poner();
    entrada.addEventListener('change', () => { cont[k] = entrada.value; alCambiar?.(); refrescar(); despues(actualizar); });
  } else {
    entrada = el('input', { id, 'data-campo': k, type: 'text', value: cont[k] ?? '', spellcheck: 'false', autocomplete: 'off',
      inputmode: r.teclado, placeholder: r.marcador, maxlength: r.max });
    entrada.addEventListener('input', () => {
      if (r.filtro) {
        const pos = entrada.selectionStart ?? entrada.value.length;
        const nuevo = r.filtro(entrada.value);
        if (nuevo === null) entrada.value = cont[k] ?? '';                 // tecla rechazada (p. ej. más de 168 horas)
        else if (nuevo !== entrada.value) {
          const antes = r.filtro(entrada.value.slice(0, pos));
          entrada.value = nuevo;
          const c = Math.min(antes === null ? nuevo.length : antes.length, nuevo.length);
          try { entrada.setSelectionRange(c, c); } catch { /* sin cursor */ }
        }
      }
      cont[k] = entrada.value;
      refrescar();
      despues(actualizar);
    });
    // 'blur' y no 'change': Safari no avisa 'change' si el valor se reescribió mientras se tecleaba (mayúsculas)
    entrada.addEventListener('blur', () => {
      if (!r.alSalir) return;
      const final = r.alSalir(entrada.value);
      if (final === entrada.value) return;
      entrada.value = final;
      cont[k] = entrada.value;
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
const maximoDe = k => MAPEO.tipos[estado.tipo]?.max_caracteres?.[k];
function errorLargo(k, v) {
  const max = maximoDe(k);
  if (!max || String(v).length <= max) return '';
  return k === 'especialidad'
    ? `La especialidad se insertó automáticamente y el texto introducido por el solicitante es muy extenso (${String(v).length} caracteres; máximo ${max}). Se requiere que se verifique la cantidad de caracteres máximos para este campo.`
    : `${etiquetaDe(k)}: el texto es muy extenso (${String(v).length} caracteres; máximo ${max}).`;
}
/** Errores que impiden generar (en rojo). Los avisos naranjas no impiden nada. */
const bloqueos = () => (estado.visibles || []).map(k => errorLargo(k, estado.datos[k] ?? '')).filter(Boolean);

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
  return el('div', { class: 'lista' },
    el('h4', {}, def.titulo),
    el('table', {}, el('thead', {}, el('tr', {}, ...cols.map(c => el('th', {}, def.columnas[c][0])), el('th'))), cuerpo),
    d[nombre].length ? null : el('p', { class: 'vacia' }, 'La solicitud no declara ninguna.'),
    el('button', { type: 'button', class: 'enlace', onclick: () => {
      const nueva = Object.fromEntries(cols.map(c => [c, '']));
      Object.defineProperty(nueva, '_nueva', { value: true }); // no se exporta al Excel
      d[nombre].push(nueva); dibujar(); actualizar();
    } }, '+ Agregar fila'));
}

function dibujarCampos() {
  const d = estado.datos, o = estado.original;
  const { usados, listas } = camposUsados(estado.tipo);
  const ubicados = new Set();
  const bloques = [];
  for (const s of SECCIONES) {
    const hijos = [];
    for (const k of s.campos || []) {
      if (!usados.has(k)) continue;
      ubicados.add(k);
      if (k === 'ciudad') continue;
      if (k === 'provincia') { ubicados.add('ciudad'); hijos.push(...camposProvinciaCiudad()); continue; }
      const extra = k === 'genero' ? { opciones: () => ['Masculino', 'Femenino'] }
        : k === 'especialidad' ? {
          aviso: v => (v ? '' : 'La solicitud no declara un título de cuarto nivel: verifique si corresponde.'),
          error: v => errorLargo(k, v), maximo: maximoDe(k),
          nota: 'solo se deben agregar especialidades relacionadas con la práctica que solicita el usuario.' }
        : k === 'titulo' ? { aviso: () => (!d.titulos_tercer_nivel?.length && d.titulos_cuarto_nivel?.length ? 'La solicitud solo declara títulos de cuarto nivel: escriba aquí el título de tercer nivel.' : '') }
        : {};
      const caja = crearCampo(k, d, o, { etiqueta: etiquetaDe(k), ...extra });
      if (ANCHOS.has(k)) caja.classList.add('ancho');
      const otros = k === 'titulo' ? d.titulos_tercer_nivel : k === 'especialidad' ? d.titulos_cuarto_nivel : null;
      if (otros?.length > 1 || (k === 'especialidad' && otros?.length && !d.especialidad)) caja.append(sugerencias(caja, otros));
      hijos.push(caja);
    }
    if (s.titulo === 'Datos personales') {   // campos del mapeo que no tienen sección propia
      for (const k of usados) if (!ubicados.has(k) && !SECCIONES.some(x => x.campos?.includes(k))) { ubicados.add(k); hijos.push(crearCampo(k, d, o, { etiqueta: etiquetaDe(k) })); }
    }
    const tablas = (s.listas || []).filter(n => listas.has(n)).map(tablaLista);
    if (!hijos.length && !tablas.length) continue;
    bloques.push(el('section', { class: 'seccion' }, el('h3', {}, s.titulo),
      hijos.length ? el('div', { class: 'grilla-campos' }, ...hijos) : null, ...tablas));
  }
  $('camposPrincipales').replaceChildren(...bloques);
  $('notaRevisores').textContent = `fechas de emisión, actualización y expiración${usados.has('especialidad') ? '' : ', especialidad'} y firmas. La herramienta no los llena.`;
  estado.visibles = [...ubicados];

  const otros = Object.keys(d).filter(k => !Array.isArray(d[k]) && !ubicados.has(k) && !OCULTOS.has(k));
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
      : k === 'especialidad' ? (d.especialidad ? '' : 'la solicitud no declara un título de cuarto nivel.')
      : k === 'titulo' && !d.titulos_tercer_nivel?.length && d.titulos_cuarto_nivel?.length ? 'la solicitud solo declara títulos de cuarto nivel.'
      : REGLAS[k]?.aviso?.(String(d[k] ?? ''));
    if (t) res.push(`${etiquetaDe(k)}: ${t}`);
  }
  (d.otras_instituciones || []).forEach((f, i) => { const t = REGLAS.ruc.aviso(String(f.ruc ?? '')); if (t) res.push(`Otra institución ${i + 1}: ${t}`); });
  return res;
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
  avisos.push(...avisosDeCampos(), ...advertencias(estado.datos).filter(a => !a.startsWith('Cédula con formato dudoso')));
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
      const plan = planificar(await hojaDatos(nombre, mt), mt, v);
      escrituras = plan.escrituras;
      avisos.push(...plan.avisos);
      habilitar = true;
    } catch (e) {
      textoPlantilla = e.message;
    }
  }
  if (yo !== turno) return; // llegó una edición más nueva: solo la última actualiza la pantalla
  const errores = bloqueos();
  $('plantilla').textContent = textoPlantilla;
  $('generar').disabled = !habilitar || errores.length > 0;
  for (const id of ['bloqueos', 'bloqueos4']) {
    $(id).classList.toggle('oculto', !errores.length);
    $(id).replaceChildren(el('b', {}, 'No se puede generar la licencia hasta corregir:'), el('ul', {}, ...errores.map(a => el('li', {}, a))));
  }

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
  if (bloqueos().length) { actualizar(); return; }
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
    const res = await llenar(libs, { datos: estado.datos, tipo: estado.tipo, mapeo: MAPEO, plantilla: b64aBytes(PLANTILLAS_B64[nombre]), foto: estado.foto });
    descargar(res.archivo, res.nombre);
    // los demás avisos ya se muestran en el paso 3; aquí solo lo nuevo (p. ej. si la foto no se pudo insertar)
    const extra = res.avisos.filter(a => a.startsWith('No se pudo insertar') || a.startsWith('El mapeo no define'));
    mensaje('estadoGenerar', `Descargado: ${res.nombre}. Ábralo en Excel y complete lo que corresponde a los revisores.${extra.length ? ' Aviso: ' + extra.join(' · ') : ''}`, extra.length ? 'error' : 'ok');
  } catch (e) {
    mensaje('estadoGenerar', `No se pudo generar: ${e.message || e}`, 'error');
  } finally {
    actualizar(); // reactiva el botón solo si no hay errores en rojo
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
