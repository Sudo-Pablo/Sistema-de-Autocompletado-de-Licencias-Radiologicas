// Formatos de archivo del expediente: qué se lee y qué no (con un aviso para el técnico).
// No depende del navegador (las pruebas lo ejecutan en Node).

/** Solicitud de GOB.EC, certificados, exámenes y demás documentos. */
export const EXT_PDF = /\.pdf$/i;
/**
 * Fotografía y documentos escaneados como imagen: formatos que Edge, Chrome, Firefox, Safari y Brave dibujan
 * (la foto se convierte a JPEG para el Excel; las imágenes de documentos se leen con OCR).
 */
export const EXT_IMAGEN = /\.(jpe?g|jfif|png|webp|bmp|gif|avif)$/i;
export const FORMATOS_IMAGEN = 'JPG / JPEG, PNG, WEBP, BMP, GIF o AVIF';
/** Para el selector de archivos (atributo accept). */
export const ACEPTA = ['.pdf', '.jpg', '.jpeg', '.jfif', '.png', '.webp', '.bmp', '.gif', '.avif', '.zip', '.rar',
  'application/pdf', 'image/jpeg', 'image/png', 'image/webp', 'image/bmp', 'image/gif', 'image/avif',
  'application/zip', 'application/x-zip-compressed', 'application/vnd.rar', 'application/x-rar-compressed'].join(',');

export const MIME = { pdf: 'application/pdf', jpg: 'image/jpeg', jpeg: 'image/jpeg', jfif: 'image/jpeg', png: 'image/png',
  webp: 'image/webp', bmp: 'image/bmp', gif: 'image/gif', avif: 'image/avif' };
export const tipoMime = nombre => MIME[String(nombre).split('.').pop().toLowerCase()] || 'application/octet-stream';

// Formatos que NO se leen y qué hacer con ellos (el técnico ve el aviso; el resto del expediente se lee igual)
const NO_ADMITIDOS = [
  [/\.(docx?|docm|odt|rtf|pages|wpd)$/i, 'documento de Word o de texto: guárdelo como PDF y vuelva a cargarlo'],
  [/\.(xlsx?|xlsm|xlsb|ods|csv|numbers)$/i, 'hoja de cálculo: guárdela como PDF si es parte del expediente'],
  [/\.(pptx?|odp|key)$/i, 'presentación: guárdela como PDF si es parte del expediente'],
  [/\.(heic|heif)$/i, 'foto HEIC/HEIF (iPhone): conviértala a JPG (en el iPhone: Ajustes › Cámara › Formatos › «Más compatible»)'],
  [/\.(tiff?)$/i, 'imagen TIFF: conviértala a JPG, PNG o PDF'],
  [/\.(7z|tar|gz|tgz|bz2|xz|cab|iso)$/i, 'comprimido que no se puede abrir aquí (solo .zip y .rar): descomprímalo y cargue los archivos'],
  [/\.(txt|eml|msg|html?|mht|xml|json)$/i, 'texto o correo: imprímalo como PDF si es parte del expediente'],
  [/\.(svg|psd|ai|eps|cdr|raw|cr2|nef|dng|ico)$/i, 'imagen en un formato que no se puede leer: conviértala a JPG o PNG'],
  [/\.(mp4|mov|avi|wmv|mkv|mp3|wav|m4a|ogg)$/i, 'video o audio: no se usa en el expediente'],
  [/\.(lnk|url|exe|msi|bat|cmd|dll|js|vbs)$/i, 'acceso directo o programa: no se abre'],
];
// archivos del sistema que aparecen en las carpetas y comprimidos: no se avisan
const DEL_SISTEMA = /^(thumbs\.db|desktop\.ini|\.ds_store|icon\r?)$|^~\$|^\._|^\./i;

/** ¿Se lee este archivo? (PDF o imagen) */
export const esLegible = nombre => EXT_PDF.test(nombre) || EXT_IMAGEN.test(nombre);

/**
 * Aviso para un archivo que no se puede leer (formato no admitido), o null si es un archivo del sistema que se ignora.
 * ruta: cómo se muestra al técnico (carpeta › archivo o comprimido › archivo).
 */
export function avisoFormato(nombre, ruta = nombre) {
  const base = String(nombre).split(/[\\/]/).pop();
  if (!base || DEL_SISTEMA.test(base)) return null;
  const ext = base.includes('.') ? base.split('.').pop().toLowerCase() : '';
  const motivo = NO_ADMITIDOS.find(([re]) => re.test(base))?.[1]
    || (ext ? `formato .${ext} no admitido: use PDF para los documentos y ${FORMATOS_IMAGEN} para la foto` : 'archivo sin extensión: no se sabe qué es');
  return `«${ruta}» no se leyó: ${motivo}.`;
}

/** Lista para la ayuda y la documentación: formatos que no se leen. */
export const LISTA_NO_ADMITIDOS = 'Word (.doc, .docx, .odt, .rtf), Excel (.xls, .xlsx, .csv), PowerPoint, fotos HEIC/HEIF de iPhone, TIFF, '
  + 'texto y correos guardados (.txt, .eml, .msg, .html), otros comprimidos (.7z, .tar, .gz), video y audio';
