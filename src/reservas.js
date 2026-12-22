// Reservas en memoria: se pierden al reiniciar el servidor (no hay base de datos).
const { randomUUID } = require('node:crypto');
const { ErrorApi } = require('./errores');
const { validarReserva } = require('./validacion');

const reservas = [];

// Las pruebas llaman a esto para empezar cada caso sin reservas.
function limpiarReservas() {
  reservas.length = 0;
}

// Dos reservas chocan si se cruzan o si queda menos descanso del exigido entre ellas.
function chocan(una, otra, descansoMinutos) {
  return una.inicio < otra.fin + descansoMinutos && otra.inicio < una.fin + descansoMinutos;
}

function avisoDeCapacidad(sala, asistentes) {
  const sinAsiento = asistentes - sala.capacidad;
  const verbo = sinAsiento === 1 ? 'quedaría' : 'quedarían';
  return `Reserva creada. La ${sala.nombre} tiene ${sala.capacidad} sillas y van ${asistentes} asistentes: ${sinAsiento} ${verbo} sin asiento.`;
}

// Valida y guarda una reserva. Devuelve el `id` y, si se supera la capacidad, un `aviso`.
// Lanza ErrorApi si no se puede crear. Es síncrona a propósito: entre comprobar el cruce y
// guardar no puede colarse otra petición.
function crearReserva(sala, datos, limites) {
  const nueva = { id: randomUUID(), salaId: sala.id, ...validarReserva(datos, limites) };

  const { descansoMinutos } = limites;
  if (reservas.some((reserva) => reserva.salaId === sala.id && chocan(reserva, nueva, descansoMinutos))) {
    throw new ErrorApi(409, `La sala ya está ocupada en ese horario o no quedan ${descansoMinutos} minutos de descanso`);
  }
  reservas.push(nueva);

  if (nueva.asistentes <= sala.capacidad) return { id: nueva.id };
  return { id: nueva.id, aviso: avisoDeCapacidad(sala, nueva.asistentes) };
}

module.exports = { reservas, limpiarReservas, crearReserva };
