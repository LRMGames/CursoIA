// Fechas y horas de la oficina como números, para compararlas sin depender del reloj del servidor:
// una fecha es la cantidad de días desde 1970-01-01, y una hora, los minutos desde las 00:00.
const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const MS_POR_DIA = 24 * 60 * 60 * 1000;

// `mes` va de 0 a 11. Se usa setUTCFullYear porque Date.UTC cambia los años 0 a 99 por 1900 a 1999.
function numeroDeDia(anio, mes, dia) {
  return new Date(0).setUTCFullYear(anio, mes, dia) / MS_POR_DIA;
}

// '2026-diciembre-22' → número de día; null si está mal escrita o no existe.
function leerFecha(texto) {
  const partes = typeof texto === 'string' && /^(\d{4})-([a-z]+)-(\d{2})$/.exec(texto);
  if (!partes) return null;

  const mes = MESES.indexOf(partes[2]);
  if (mes === -1) return null;

  const dia = Number(partes[3]);
  const numero = numeroDeDia(Number(partes[1]), mes, dia);
  // Un día que no existe (30 de febrero) se corre a otro mes y deja de coincidir.
  return new Date(numero * MS_POR_DIA).getUTCDate() === dia ? numero : null;
}

// '09:30' → minutos desde las 00:00; null si está mal escrita o fuera de rango.
function leerHora(texto) {
  const partes = typeof texto === 'string' && /^([01]\d|2[0-3]):([0-5]\d)$/.exec(texto);
  return partes ? Number(partes[1]) * 60 + Number(partes[2]) : null;
}

// Número de día de hoy en la zona horaria indicada.
function hoyEn(zonaHoraria) {
  const formato = new Intl.DateTimeFormat('en-US', { timeZone: zonaHoraria, year: 'numeric', month: 'numeric', day: 'numeric' });
  const { year, month, day } = Object.fromEntries(formato.formatToParts(new Date()).map((parte) => [parte.type, Number(parte.value)]));
  return numeroDeDia(year, month - 1, day);
}

module.exports = { leerFecha, leerHora, hoyEn };
