// Valida los datos de una reserva. Avisa solo el primer error, en el orden de la
// especificación 001: cuerpo, campos faltantes, formatos y reglas.
const { ErrorApi } = require('./errores');
const { leerFecha, leerHora, hoyEn } = require('./fechas');

const MINUTOS_POR_DIA = 24 * 60;
// El orden importa: es el orden en que se avisan los campos que faltan.
const CAMPOS = ['fecha', 'horaInicio', 'horaFin', 'nombre', 'correo', 'asistentes'];
// Una sola @, algo antes, dominio con punto y sin espacios.
const FORMATO_CORREO = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function exigir(condicion, mensaje) {
  if (!condicion) throw new ErrorApi(400, mensaje);
}

function esObjeto(valor) {
  return typeof valor === 'object' && valor !== null && !Array.isArray(valor);
}

function estaVacio(valor) {
  return valor === undefined || valor === null || (typeof valor === 'string' && valor.trim() === '');
}

function exigirCampos(datos) {
  for (const campo of CAMPOS) {
    exigir(!estaVacio(datos[campo]), `Falta el campo: ${campo}`);
  }
}

function leerFormatos({ fecha, horaInicio, horaFin, nombre, correo, asistentes }, limites) {
  const dia = leerFecha(fecha);
  const minutoInicio = leerHora(horaInicio);
  const minutoFin = leerHora(horaFin);

  exigir(dia !== null && minutoInicio !== null && minutoFin !== null, 'La fecha o la hora no es válida');
  exigir(typeof nombre === 'string' && nombre.length <= limites.nombreMaximoCaracteres, 'El nombre no es válido');
  exigir(
    typeof correo === 'string' && correo.length <= limites.correoMaximoCaracteres && FORMATO_CORREO.test(correo),
    'El correo no es válido',
  );
  exigir(Number.isInteger(asistentes) && asistentes >= 1, 'El número de asistentes debe ser 1 o más');
  exigir(asistentes <= limites.asistentesMaximo, `El número de asistentes no puede superar ${limites.asistentesMaximo}`);

  return { dia, minutoInicio, minutoFin, nombre, correo, asistentes };
}

function exigirReglas({ dia, minutoInicio, minutoFin }, limites) {
  const { duracionMinimaMinutos, duracionMaximaHoras, anticipacionMaximaDias, zonaHoraria } = limites;
  const duracion = minutoFin - minutoInicio;

  exigir(duracion > 0, 'La hora de fin debe ser posterior a la de inicio');
  exigir(
    duracion >= duracionMinimaMinutos && duracion <= duracionMaximaHoras * 60,
    `La reserva debe durar entre ${duracionMinimaMinutos} minutos y ${duracionMaximaHoras} horas`,
  );
  exigir(
    dia - hoyEn(zonaHoraria) <= anticipacionMaximaDias,
    `Solo se puede reservar con hasta ${anticipacionMaximaDias} días de anticipación`,
  );
}

// Devuelve los datos listos para guardar. `inicio` y `fin` son minutos desde 1970-01-01 (hora
// de la oficina): así se comparan también reservas de días distintos.
function validarReserva(datos, limites) {
  exigir(esObjeto(datos), 'El cuerpo de la petición no es válido');
  exigirCampos(datos);
  const leidos = leerFormatos(datos, limites);
  exigirReglas(leidos, limites);

  const { dia, minutoInicio, minutoFin, nombre, correo, asistentes } = leidos;
  const medianoche = dia * MINUTOS_POR_DIA;
  return { inicio: medianoche + minutoInicio, fin: medianoche + minutoFin, nombre, correo, asistentes };
}

module.exports = { validarReserva };
