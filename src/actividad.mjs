/** Complete estas tres funciones. Las otras cuatro tareas están en contracts/. */
import { timingSafeEqual } from 'node:crypto';

export function analizarRiesgos(escenario) {
  const riesgos = [];
  if (escenario.modelo === 'PoW') {
    // Agrupar por operador: varias identidades de un mismo operador suman su poder.
    const porOperador = new Map();
    let total = 0;
    for (const { operador, peso } of escenario.poder ?? []) {
      porOperador.set(operador, (porOperador.get(operador) ?? 0) + peso);
      total += peso;
    }
    if (total > 0 && [...porOperador.values()].some(p => p * 2 > total)) riesgos.push('POW_MAYORITARIO');
  }
  const validadores = escenario.validadores ?? [];
  if (validadores.length > 1 && new Set(validadores.map(v => v.operador)).size === 1) riesgos.push('IDENTIDADES_CONCENTRADAS');
  if (new Set((escenario.pares ?? []).map(p => p.proveedor)).size < 2) riesgos.push('PARES_SIN_DIVERSIDAD');
  if (escenario.confirmaciones < escenario.confirmacionesRequeridas) riesgos.push('CONFIRMACION_INSUFICIENTE');
  return riesgos.sort();
}

export function autorizarRPC(solicitud, politica) {
  const recibida = Buffer.from(String(solicitud.autorizacion ?? ''));
  const esperada = Buffer.from(`Bearer ${politica.token}`);
  // timingSafeEqual exige igual longitud; compararla antes evita la excepción.
  if (recibida.length !== esperada.length || !timingSafeEqual(recibida, esperada)) return { permitido: false, codigo: 401 };
  if (solicitud.origen !== politica.origen) return { permitido: false, codigo: 403 };
  if (!politica.metodos.includes(solicitud.metodo)) return { permitido: false, codigo: 403 };
  return { permitido: true, codigo: 200 };
}

export function validarDependencia(mensaje, politica) {
  const { redOrigen, pruebaValida, nonce, edadSegundos, fuentes } = mensaje;
  if (redOrigen !== politica.redOrigen || pruebaValida !== true) return false;
  if (!Number.isSafeInteger(nonce) || nonce <= politica.ultimoNonce) return false;
  if (!Number.isSafeInteger(edadSegundos) || edadSegundos < 0 || edadSegundos > politica.maxEdadSegundos) return false;
  if (!Array.isArray(fuentes) || new Set(fuentes).size !== fuentes.length || fuentes.length < 2) return false;
  return fuentes.every(f => politica.fuentesPermitidas.includes(f));
}
