// Abre los comprimidos del expediente (.zip y .rar, también uno dentro de otro) y devuelve sus PDF e imágenes.
// El .rar se lee con node-unrar-js (WebAssembly incluido en el HTML: no se descarga nada).
import JSZip from 'jszip';
import { createExtractorFromData } from 'node-unrar-js/esm/index.esm.js';
import { unrarWasm } from 'recursos:unrar';

export const EXT_COMPRIMIDO = /\.(zip|rar)$/i;
const OTROS_COMPRIMIDOS = /\.(7z|tar|gz|tgz|bz2|xz)$/i;
const MAX_NIVEL = 3; // comprimido dentro de comprimido, hasta 3 niveles

let wasm;
const wasmBinary = () => (wasm ||= Uint8Array.from(atob(unrarWasm), c => c.charCodeAt(0)).buffer);

const tipoMime = nombre => (/\.pdf$/i.test(nombre) ? 'application/pdf' : /\.png$/i.test(nombre) ? 'image/png' : /\.(jpe?g)$/i.test(nombre) ? 'image/jpeg' : 'application/octet-stream');

/** Entradas de un .zip: [{nombre, bytes()}]. */
async function entradasZip(bytes) {
  const zip = await JSZip.loadAsync(bytes);
  return Object.values(zip.files)
    .filter(e => !e.dir && !e.name.startsWith('__MACOSX/'))
    .map(e => ({ nombre: e.name.split('/').pop(), bytes: () => e.async('uint8array') }));
}

/** Entradas de un .rar (RAR4 y RAR5). Uno con contraseña lanza un error con motivo 'clave'. */
async function entradasRar(bytes) {
  const datos = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength);
  const extractor = await createExtractorFromData({ wasmBinary: wasmBinary(), data: datos });
  const lista = extractor.getFileList();
  const cabeceras = [...lista.fileHeaders];
  if (lista.arcHeader.flags.headerEncrypted || cabeceras.some(h => h.flags.encrypted)) throw Object.assign(new Error('rar con contraseña'), { motivo: 'clave' });
  const { files } = extractor.extract();
  const res = [];
  for (const f of files) {
    if (f.fileHeader.flags.directory || !f.extraction) continue;
    const contenido = f.extraction;
    res.push({ nombre: f.fileHeader.name.split(/[\\/]/).pop(), bytes: async () => contenido });
  }
  return res;
}

/**
 * Abre un comprimido y agrega a «salida» sus archivos (File con «ruta» = «comprimido › archivo»).
 * Los comprimidos que no se pudieron abrir quedan en salida.avisos (y en salida.sinAbrir, el archivo).
 */
export async function abrirComprimido(archivo, bytes, salida, { esUtil, conRuta, ruta = archivo.name, nivel = 1 }) {
  try {
    const entradas = /\.rar$/i.test(archivo.name) ? await entradasRar(bytes) : await entradasZip(bytes);
    for (const e of entradas) {
      if (!e.nombre || e.nombre.startsWith('.') || e.nombre.startsWith('~$')) continue;
      const rutaHija = `${ruta} › ${e.nombre}`;
      if (EXT_COMPRIMIDO.test(e.nombre) && nivel < MAX_NIVEL) {
        const interno = new File([], e.nombre);
        await abrirComprimido(interno, await e.bytes(), salida, { esUtil, conRuta, ruta: rutaHija, nivel: nivel + 1 });
      } else if (OTROS_COMPRIMIDOS.test(e.nombre)) {
        salida.avisos.push(`«${rutaHija}»: este tipo de comprimido no se puede abrir aquí (solo .zip y .rar). Descomprímalo y cargue los archivos.`);
      } else if (esUtil(e.nombre)) {
        salida.archivos.push(conRuta(new File([await e.bytes()], e.nombre, { type: tipoMime(e.nombre) }), rutaHija));
      }
    }
  } catch (err) {
    if (nivel === 1) salida.sinAbrir?.push(archivo); // se guarda tal cual en el expediente ordenado
    salida.avisos.push(err?.motivo === 'clave' || /password/i.test(String(err?.reason || err?.message))
      ? `«${ruta}» tiene contraseña: no se pudo abrir. Descomprímalo con la contraseña y cargue los archivos.`
      : `«${ruta}» no se pudo abrir (comprimido dañado o incompleto). Descomprímalo y cargue los archivos.`);
  }
}
