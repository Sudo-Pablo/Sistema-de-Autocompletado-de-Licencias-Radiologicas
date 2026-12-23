// Tipo de licencia sugerido. En GOB.EC el solicitante solo elige «Profesional» o «Auxiliar»: Especialista, Mantenimiento
// y OSR se deducen de lo que declara (títulos, práctica, funciones, equipos) y de los documentos que adjunta.
// Es una SUGERENCIA con sus razones: el técnico/revisor la confirma o la cambia. No depende del navegador.
import { norm } from './extractor.js';
import { tipoDesdePdf } from './llenador.js';

export const NOMBRES_TIPO = { 1: 'Profesional A', 2: 'Especialista', 3: 'Auxiliar tipo B', 4: 'Mantenimiento', 5: 'Oficial de Seguridad Radiológica (OSR)' };

const MANTENIMIENTO = /instalacion|mantenimiento|reparacion|servicio tecnico|soporte tecnico|ingenieria clinica|biomedic|calibracion de equipos|field service/;
const INGENIERIA_EQUIPOS = /ingenier.{0,25}(electronic|biomedic|electromecanic|electric|mecatronic|automatizacion|telecomunicacion)/;
const ESPECIALIDAD = /especialista|especializacion|posgrado|postgrado|subespecialid/;
const ODONTOLOGICA = /odont|endodon|periodon|ortodon|implanto|rehabilitacion oral|maxilo|bucal|dental/;
const AREA_MEDICA = /radiolog|imagenolog|imagen|traumatolog|ortoped|neurocirug|cardiolog|cirug|urolog|gastroenterolog|anestesiolog|medicina nuclear|radioterap|oncolog|neumolog|vascular|hemodinam|intervencion|pediatr|ginecolog|medic/;
const MEDICO = /^(medic[oa]s?\b(?! veterinari)|doctora? en medicina|medic[oa] ciruja|doctora? en medicina y cirugia)/;
const OSR = /oficial de seguridad radiologica|\bosr\b|oficial de proteccion radiologica/;
const AUXILIAR_TITULO = /^\s*(bachiller|bachillerato|tecnico (?!superior)|tecnica (?!superior))/;

const textoDe = (...xs) => norm(xs.flat().filter(Boolean).join(' \n ')).replace(/\s+/g, ' ');

/**
 * {tipo, razones: [texto], segun: 'solicitud'|'documentos'} — razones en lenguaje del técnico.
 * documentos: [{tipo, texto}] ya clasificados (opcional; mejoran la sugerencia de Mantenimiento).
 */
export function sugerirTipo(datos, documentos = []) {
  const d = datos || {};
  const titulos = [d.titulo, d.especialidad, ...(d.titulos_tercer_nivel || []), ...(d.titulos_cuarto_nivel || []), ...(d.estudios || []).map(e => e.titulo)]
    .map(x => String(x || '').trim()).filter(Boolean);
  const tTit = titulos.map(x => norm(x));
  const declarado = {
    practica: textoDe(d.inst_practica), funciones: textoDe(d.funciones),
    equipos: textoDe((d.equipos || []).map(e => [e.practica, e.tecnica])), tramite: textoDe(d.tramite, d.tipo_licencia),
  };
  const pdf = tipoDesdePdf(d);

  // OSR: lo dice el trámite o las funciones
  if (OSR.test(declarado.tramite) || OSR.test(declarado.funciones)) {
    return { tipo: '5', razones: ['la solicitud menciona «Oficial de Seguridad Radiológica»'] };
  }

  // Mantenimiento: instalación/mantenimiento en lo declarado, ingeniería de equipos y certificados del área
  const rm = [];
  let pm = 0;
  for (const [k, rotulo] of [['practica', 'la práctica / área de trabajo'], ['funciones', 'las funciones'], ['equipos', 'los equipos']]) {
    if (MANTENIMIENTO.test(declarado[k])) { pm += 2; rm.push(`${rotulo}: menciona instalación o mantenimiento`); }
  }
  const ing = titulos.find(x => INGENIERIA_EQUIPOS.test(norm(x)));
  if (ing) { pm += 1; rm.push(`título de ${ing.toLowerCase()}`); }
  const docs = documentos || [];
  if (docs.some(x => x.tipo === 'examen_especifico' && /mantenimiento/.test(norm(x.texto || '')))) { pm += 2; rm.push('adjunta el examen de mantenimiento'); }
  if (docs.some(x => ['capacitacion', 'laboral'].includes(x.tipo) && /install|maintenance|instalacion|mantenimiento|servicio tecnico|field service/.test(norm(x.texto || '')))) {
    pm += 1; rm.push('un certificado de capacitación o laboral es de instalación/mantenimiento');
  }
  if (pm >= 3) return { tipo: '4', razones: rm };

  // Especialista: licencia de los médicos (título de médico, con o sin especialidad o maestría; comprobado con las
  // licencias emitidas, por la estructura de la plantilla, 2026-12-23). Los odontólogos con especialidad van en Profesional A.
  const medico = titulos.find((x, i) => MEDICO.test(tTit[i]));
  if (medico) return { tipo: '2', razones: [`título de médico: ${medico.toLowerCase()}`] };
  // … o especialidad médica (no odontológica) aunque no declare el título de médico
  const esp = titulos.filter((x, i) => ESPECIALIDAD.test(tTit[i]) && AREA_MEDICA.test(tTit[i]) && !ODONTOLOGICA.test(tTit[i]));
  const odonto = tTit.some(x => ODONTOLOGICA.test(x));
  if (esp.length && !(odonto && !tTit.some(x => /\bmedic[oa]\b/.test(x) && !ODONTOLOGICA.test(x)))) {
    return { tipo: '2', razones: [`título de cuarto nivel médico: ${esp[0].toLowerCase()}`] };
  }

  // Auxiliar: lo dice GOB.EC o solo tiene bachillerato / título técnico
  if (pdf === '3') return { tipo: '3', razones: ['la solicitud de GOB.EC dice «Auxiliar»'] };
  if (tTit.length && tTit.every(x => AUXILIAR_TITULO.test(x))) return { tipo: '3', razones: [`solo declara título de ${titulos[0].toLowerCase()}`] };

  const razones = [pdf === '1' ? 'la solicitud de GOB.EC dice «Profesional»' : 'no hay señales de otro tipo'];
  if (esp.length === 0 && tTit.some(x => ESPECIALIDAD.test(x))) razones.push(odonto ? 'su especialidad es odontológica: los odontólogos van en Profesional A' : 'su especialidad no es del área médica');
  return { tipo: '1', razones };
}
