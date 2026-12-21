// Lectura de texto en imágenes (OCR) dentro del navegador, sin internet: Tesseract (tesseract.js-core) + modelo de español.
// El núcleo y el idioma van dentro del HTML (recursos:ocr). El OCR corre en un "worker" para no congelar la página.
import { nucleo, idiomaGz } from 'recursos:ocr';
import { ungzip } from 'pako';

/** Código del worker: se ejecuta en otro hilo, junto con el núcleo de Tesseract. */
function trabajador() {
  let M = null, api = null;
  self.onmessage = async ({ data }) => {
    try {
      if (data.tipo === 'iniciar') {
        M = await self.TesseractCore({ print: () => {}, printErr: () => {} }); // sin mensajes internos en la consola
        M.FS.writeFile('/spa.traineddata', data.idioma);
        api = new M.TessBaseAPI();
        if (api.Init(null, 'spa', 1) === -1) throw new Error('No se pudo iniciar el lector de imágenes.'); // 1 = solo LSTM
        api.SetVariable('tessedit_pageseg_mode', '3'); // página completa, columnas automáticas
        self.postMessage({ id: data.id, ok: true });
      } else {
        M.FS.writeFile('/input', data.imagen);
        // 3: página completa (columnas automáticas); 6: un solo bloque (lee mejor las tablas, p. ej. una licencia escaneada)
        api.SetVariable('tessedit_pageseg_mode', String(data.psm || 3));
        if (api.SetImageFile(1, 0) === 1) throw new Error('Imagen no legible.');
        api.Recognize(null);
        const texto = api.GetUTF8Text();
        self.postMessage({ id: data.id, ok: true, texto });
      }
    } catch (e) {
      self.postMessage({ id: data.id, ok: false, error: String((e && e.message) || e) });
    }
  };
}

let worker = null, listo = null, siguiente = 0;
const pendientes = new Map();

function pedir(mensaje, transferir) {
  const id = ++siguiente;
  return new Promise((ok, mal) => {
    pendientes.set(id, { ok, mal });
    worker.postMessage({ ...mensaje, id }, transferir || []);
  });
}

function iniciar() {
  if (listo) return listo;
  const codigo = `${nucleo}\n;(${trabajador.toString()})();`;
  const url = URL.createObjectURL(new Blob([codigo], { type: 'text/javascript' }));
  worker = new Worker(url);
  worker.onmessage = ({ data }) => {
    const p = pendientes.get(data.id);
    if (!p) return;
    pendientes.delete(data.id);
    if (data.ok) p.ok(data.texto ?? ''); else p.mal(new Error(data.error));
  };
  worker.onerror = e => { for (const p of pendientes.values()) p.mal(new Error(e.message || 'Error del lector de imágenes')); pendientes.clear(); };
  const idioma = ungzip(Uint8Array.from(atob(idiomaGz), c => c.charCodeAt(0)));
  listo = pedir({ tipo: 'iniciar', idioma }, [idioma.buffer]).catch(e => { listo = null; worker.terminate(); throw e; });
  return listo;
}

/** Texto de una imagen PNG/JPEG (bytes). Las llamadas se atienden de una en una. psm: modo de segmentación (ver arriba). */
let cola = Promise.resolve();
export function leerImagen(bytes, { psm = 3 } = {}) {
  const tarea = cola.then(async () => {
    await iniciar();
    const copia = bytes.slice();
    return pedir({ tipo: 'leer', imagen: copia, psm }, [copia.buffer]);
  });
  cola = tarea.catch(() => {});
  return tarea;
}
