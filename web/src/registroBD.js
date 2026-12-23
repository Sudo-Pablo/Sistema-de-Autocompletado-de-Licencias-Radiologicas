// Base de datos personal del técnico (decisión 2026-12-23): el técnico sube su Excel con la hoja «base de datos» (o empieza
// uno nuevo con el encabezado de la matriz); durante el día cada licencia generada se agrega sola a ese Excel, que queda
// guardado en este navegador (IndexedDB); al terminar el día lo descarga actualizado y lo quita del navegador. Al día
// siguiente vuelve a subirlo. Funciona igual en Edge, Chrome, Firefox, Safari y Brave. Nada se envía a internet.
import { hojaBaseDatos, escribirRegistro, libroBaseDatos } from './baseDatos.js';

const BD_IDB = 'autorrelleno-licencias', ALMACEN = 'archivos', CLAVE = 'miBaseDatos';

function abrirIdb() {
  return new Promise((ok, mal) => {
    const p = indexedDB.open(BD_IDB, 1);
    p.onupgradeneeded = () => p.result.createObjectStore(ALMACEN);
    p.onsuccess = () => ok(p.result);
    p.onerror = () => mal(p.error);
  });
}
async function idb(modo, fn) {
  const db = await abrirIdb();
  try {
    return await new Promise((ok, mal) => {
      const t = db.transaction(ALMACEN, modo);
      const p = fn(t.objectStore(ALMACEN));
      t.oncomplete = () => ok(p?.result);
      t.onerror = () => mal(t.error);
    });
  } finally { db.close(); }
}

/** La base de datos cargada en este navegador: {nombre, bytes (ArrayBuffer), hoy: [{nombre, cedula, nuevo}], desde} o null. */
export async function baseCargada() {
  try { return (await idb('readonly', s => s.get(CLAVE))) || null; } catch { return null; }
}
const guardar = base => idb('readwrite', s => s.put(base, CLAVE));
export const quitarBase = () => idb('readwrite', s => s.delete(CLAVE));

/** El técnico sube su Excel; se verifica que tenga la hoja «base de datos». */
export async function subirBase(ExcelJS, archivo) {
  const bytes = await archivo.arrayBuffer();
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(bytes);
  const hoja = hojaBaseDatos(wb);
  if (!hoja) throw new Error(`«${archivo.name}» no tiene la hoja «base de datos» (con los encabezados CEDULA/LICENCIA … RESPONSABLE CIERRE).`);
  const base = { nombre: archivo.name, bytes, hoy: [], desde: new Date().toISOString() };
  await guardar(base);
  return base;
}

/** Excel nuevo con el encabezado de la matriz (para quien todavía no tiene su base de datos). */
export async function baseNueva(ExcelJS, encabezado, nombre) {
  const bytes = await libroBaseDatos(ExcelJS, encabezado, []).xlsx.writeBuffer();
  const base = { nombre, bytes, hoy: [], desde: new Date().toISOString() };
  await guardar(base);
  return base;
}

/**
 * Agrega (o actualiza: misma cédula + tipo + N° de renovación) la licencia en la base de datos cargada.
 * Devuelve {base, fila, numero, nuevo} o null si no hay base cargada.
 */
export async function registrar(ExcelJS, registro) {
  const base = await baseCargada();
  if (!base) return null;
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(base.bytes);
  const r = escribirRegistro(hojaBaseDatos(wb), registro);
  base.bytes = await wb.xlsx.writeBuffer();
  base.hoy = [...(base.hoy || []).filter(x => !(x.cedula === registro.cedula && x.tipo === registro.tipo && x.renovacion === registro.renovacion)),
    { nombre: registro.nombre, cedula: registro.cedula, tipo: registro.tipo, renovacion: registro.renovacion, nuevo: r.nuevo, numero: r.numero }];
  await guardar(base);
  return { base, ...r };
}
