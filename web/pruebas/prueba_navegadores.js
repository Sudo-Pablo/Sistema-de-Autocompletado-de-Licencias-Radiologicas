// Prueba la página construida en varios navegadores: Chromium (Chrome), Edge instalado, Firefox y WebKit (motor de Safari).
// Abre el HTML como con doble clic (file://) y servido por http (como GitHub Pages), carga expedientes reales,
// genera el Excel y guarda la descarga. Cualquier error de consola o bloqueo de seguridad (CSP) hace fallar la prueba.
// Uso: node pruebas/prueba_navegadores.js <carpeta_expedientes> <carpeta_descargas> [n_expedientes]
// TRAMITE=renovacion prueba el modo Renovación (opción del menú inicial; por defecto, Primera vez).
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { chromium, firefox, webkit } from 'playwright';

const [carpeta, salida, nArg] = process.argv.slice(2);
const WEB = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const HTML = path.join(WEB, 'distribucion', 'AutorrellenoLicencias.html');
fs.mkdirSync(salida, { recursive: true });

// Expedientes: el primero de cada tipo detectado por nombre de carpeta + los primeros hasta completar n
const dirs = fs.readdirSync(carpeta).sort().map(d => path.join(carpeta, d));
const n = parseInt(nArg || '3', 10);
const TRAMITE = process.env.TRAMITE || 'primera';
const elegidos = process.env.FILTRO ? dirs.filter(d => new RegExp(process.env.FILTRO).test(d)) : dirs.slice(0, n);

const servidor = http.createServer((req, res) => {
  res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
  fs.createReadStream(HTML).pipe(res);
}).listen(0);
const URL_HTTP = `http://127.0.0.1:${servidor.address().port}/`;
const URL_FILE = pathToFileURL(HTML).href;

const navegadores = [
  ['chromium', chromium, {}],
  ['edge', chromium, { channel: 'msedge' }],
  ['firefox', firefox, {}],
  ['webkit', webkit, {}],
];
let fallos = 0;
for (const [nombre, tipo, opciones] of navegadores) {
  let nav;
  try { nav = await tipo.launch(opciones); } catch (e) { console.log(`${nombre}: no disponible (${e.message.split('\n')[0]})`); continue; }
  for (const [modo, url] of [['file', URL_FILE], ['http', URL_HTTP]]) {
    const ctx = await nav.newContext({ acceptDownloads: true, locale: 'es-EC' });
    const pagina = await ctx.newPage();
    const errores = [];
    pagina.on('console', m => { if (m.type() === 'error') errores.push(m.text()); });
    pagina.on('pageerror', e => errores.push(String(e)));
    pagina.on('request', r => { if (!/^(file|data|blob):/.test(r.url()) && r.url() !== url) errores.push(`Petición de red: ${r.url()}`); });
    await pagina.addInitScript(() => document.addEventListener('securitypolicyviolation', e => console.error(`CSP bloqueó ${e.violatedDirective}: ${e.blockedURI}`)));
    await pagina.goto(url);
    // menú inicial: tipo de trámite (lo de atrás queda inactivo hasta elegir)
    await pagina.locator(`.opcion-tramite[data-tramite=${TRAMITE}]`).click();
    await pagina.locator('#menuTramite').waitFor({ state: 'hidden' });
    await pagina.locator('label:has(input[value=OTQ])').click();
    for (const [i, dir] of elegidos.entries()) {
      const t0 = Date.now();
      const archivos = fs.readdirSync(dir).map(f => path.join(dir, f));
      try {
        // el primer expediente se carga como carpeta (si el navegador lo permite), el resto como archivos sueltos
        if (i === 0 && nombre !== 'firefox') await pagina.locator('#elegirCarpeta').setInputFiles(dir);
        else await pagina.locator('#elegirArchivos').setInputFiles(archivos);
        await pagina.locator('#estado.ok, #estado.aviso').waitFor({ timeout: 60000 });
        await pagina.waitForFunction(() => document.getElementById('numCeldas').textContent !== '0', null, { timeout: 30000 }).catch(() => {});
        const cedula = await pagina.locator('input[data-campo=cedula]').first().inputValue();
        const foto = await pagina.locator('#fotoMarco img').count();
        const celdas = await pagina.locator('#numCeldas').textContent();
        const tipoSel = await pagina.locator('#tipo').inputValue();
        const espera = pagina.waitForEvent('download', { timeout: 60000 });
        await pagina.locator('#generar').click();
        const descarga = await espera;
        const destino = path.join(salida, `${nombre}_${modo}_${path.basename(dir).slice(0, 11)}_T${tipoSel}.xlsx`);
        await descarga.saveAs(destino);
        const nombreSug = descarga.suggestedFilename();
        // renovación: los expedientes de prueba no siempre traen la foto
        const ok = cedula.length === 10 && (foto === 1 || TRAMITE === 'renovacion') && +celdas > 5 && fs.statSync(destino).size > 10000 && nombreSug.endsWith('.xlsx');
        fallos += !ok;
        console.log(`${ok ? 'OK   ' : 'FALLA'} ${nombre}/${modo} ${path.basename(dir).slice(0, 11)}: tipo=${tipoSel} cédula=${cedula.length === 10 ? 'sí' : cedula} foto=${foto} celdas=${celdas} archivo=${nombreSug.endsWith('.xlsx') ? 'xlsx' : nombreSug} (${Date.now() - t0} ms)`);
      } catch (e) {
        fallos++;
        console.log(`FALLA ${nombre}/${modo} ${path.basename(dir).slice(0, 11)}: ${e.message.split('\n')[0]} | estado: ${await pagina.locator('#estado').textContent()}`);
      }
    }
    if (modo === 'file') await pagina.screenshot({ path: path.join(salida, `${nombre}.png`), fullPage: true });
    if (errores.length) { fallos++; console.log(`FALLA ${nombre}/${modo} errores de consola:\n  ${[...new Set(errores)].join('\n  ')}`); }
    await ctx.close();
  }
  await nav.close();
}
servidor.close();
console.log(`\nFallos: ${fallos}`);
process.exitCode = fallos ? 1 : 0;
