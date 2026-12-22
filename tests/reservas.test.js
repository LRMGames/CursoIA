// Pruebas de «Crear una reserva» (docs/specs/001-crear-reserva.md). Datos inventados.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const http = require('node:http');
const os = require('node:os');
const path = require('node:path');
const { crearApp } = require('../src/app');
const { limpiarReservas } = require('../src/reservas');

const OCUPADA = 'La sala ya está ocupada en ese horario o no quedan 5 minutos de descanso';
const DURACION = 'La reserva debe durar entre 10 minutos y 3 horas';
const FIN_ANTES = 'La hora de fin debe ser posterior a la de inicio';
const ANTICIPACION = 'Solo se puede reservar con hasta 30 días de anticipación';
const FECHA_HORA = 'La fecha o la hora no es válida';
const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];

const VALIDA = {
  fecha: '2026-diciembre-01',
  horaInicio: '09:00',
  horaFin: '10:00',
  nombre: 'Ana',
  correo: 'ana@ejemplo.com',
  asistentes: 4,
};

// Los valores aprobados de data/limites.json.
const LIMITES = {
  descansoMinutos: 5,
  duracionMinimaMinutos: 10,
  duracionMaximaHoras: 3,
  anticipacionMaximaDias: 30,
  zonaHoraria: 'America/Guayaquil',
  nombreMaximoCaracteres: 100,
  correoMaximoCaracteres: 254,
  asistentesMaximo: 100,
  cuerpoMaximoBytes: 10240,
};

async function levantar(opciones) {
  const app = crearApp(opciones).listen(0, '127.0.0.1');
  await new Promise((listo) => app.once('listening', listo));
  return { app, url: `http://127.0.0.1:${app.address().port}` };
}

let servidor;
let base;
test.before(async () => {
  ({ app: servidor, url: base } = await levantar());
});
test.after(() => servidor.close());
test.beforeEach(() => limpiarReservas());

async function enviar(cuerpo, sala = 1, url = base) {
  const res = await fetch(`${url}/api/salas/${sala}/reservas`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: typeof cuerpo === 'string' ? cuerpo : JSON.stringify(cuerpo),
  });
  return { estado: res.status, datos: await res.json() };
}

// La reserva válida, cambiando solo lo que se indica.
const reservar = (cambios = {}, sala = 1) => enviar({ ...VALIDA, ...cambios }, sala);

async function esperarCreada(cambios, sala) {
  const { estado, datos } = await reservar(cambios, sala);
  assert.strictEqual(estado, 201, `${JSON.stringify(cambios)}: ${JSON.stringify(datos)}`);
  return datos;
}

async function esperarError(cambios, codigo, mensaje, sala) {
  const { estado, datos } = await reservar(cambios, sala);
  assert.strictEqual(estado, codigo, JSON.stringify(cambios));
  assert.deepStrictEqual(datos, { error: mensaje }, JSON.stringify(cambios));
}

// Deja fijo el reloj (solo Date) a mediodía en la oficina: si pasa la medianoche
// mientras corre una prueba, «hoy» no cambia a mitad de camino.
function fijarReloj(t) {
  t.mock.timers.enable({ apis: ['Date'], now: new Date('2026-12-21T12:00:00-05:00') });
}

// Fecha de hoy en la oficina más los días indicados, con el mes en letras.
function dentroDe(dias) {
  const formato = new Intl.DateTimeFormat('en-US', { timeZone: LIMITES.zonaHoraria, year: 'numeric', month: 'numeric', day: 'numeric' });
  const hoy = Object.fromEntries(formato.formatToParts(new Date()).map((p) => [p.type, Number(p.value)]));
  const f = new Date(Date.UTC(hoy.year, hoy.month - 1, hoy.day + dias));
  return `${f.getUTCFullYear()}-${MESES[f.getUTCMonth()]}-${String(f.getUTCDate()).padStart(2, '0')}`;
}

test('CA-01 crea la reserva y responde 201 solo con el id', async () => {
  const datos = await esperarCreada();
  assert.deepStrictEqual(Object.keys(datos), ['id']);
  assert.ok(datos.id !== null && datos.id !== undefined);
});

test('CA-02 acepta una reserva que empieza 5 minutos después de otra', async () => {
  await esperarCreada();
  await esperarCreada({ horaInicio: '10:05', horaFin: '11:00' });
});

test('CA-02 acepta una reserva que termina 5 minutos antes de otra', async () => {
  await esperarCreada();
  await esperarCreada({ horaInicio: '08:00', horaFin: '08:55' });
});

test('CA-02 rechaza con 409 los cruces y los descansos de menos de 5 minutos', async () => {
  await esperarCreada();
  await esperarError({ horaInicio: '10:04', horaFin: '11:00' }, 409, OCUPADA);
  await esperarError({ horaInicio: '09:30', horaFin: '10:30' }, 409, OCUPADA);
  await esperarError({ horaInicio: '08:00', horaFin: '08:56' }, 409, OCUPADA);
});

test('CA-02 acepta la misma hora en otra sala', async () => {
  await esperarCreada();
  await esperarCreada({}, 2);
});

test('CA-03 acepta duraciones de 10 minutos y de 3 horas exactas', async () => {
  await esperarCreada({ horaFin: '09:10' });
  limpiarReservas();
  await esperarCreada({ horaFin: '12:00' });
});

test('CA-03 rechaza duraciones de 9 y de 181 minutos', async () => {
  await esperarError({ horaFin: '09:09' }, 400, DURACION);
  await esperarError({ horaFin: '12:01' }, 400, DURACION);
});

test('CA-03 rechaza una hora de fin que no es posterior a la de inicio', async () => {
  await esperarError({ horaInicio: '10:00', horaFin: '10:00' }, 400, FIN_ANTES);
  await esperarError({ horaInicio: '23:00', horaFin: '01:00' }, 400, FIN_ANTES);
});

test('CA-04 avisa cuántas personas quedarían sin asiento', async () => {
  const datos = await esperarCreada({ asistentes: 6 }, 3);
  assert.deepStrictEqual(Object.keys(datos).sort(), ['aviso', 'id']);
  assert.strictEqual(datos.aviso, 'Reserva creada. La Sala Caribe tiene 4 sillas y van 6 asistentes: 2 quedarían sin asiento.');
});

test('CA-04 el aviso va en singular cuando sobra una sola persona', async () => {
  const datos = await esperarCreada({ asistentes: 5 }, 3);
  assert.strictEqual(datos.aviso, 'Reserva creada. La Sala Caribe tiene 4 sillas y van 5 asistentes: 1 quedaría sin asiento.');
});

test('CA-04 no avisa cuando los asistentes igualan la capacidad', async () => {
  const datos = await esperarCreada({ asistentes: 4 }, 3);
  assert.deepStrictEqual(Object.keys(datos), ['id']);
});

test('CA-05 acepta una fecha pasada y el día 30 de anticipación', async (t) => {
  fijarReloj(t);
  await esperarCreada({ fecha: '2020-enero-15' });
  await esperarCreada({ fecha: dentroDe(30) });
});

test('CA-05 rechaza el día 31 de anticipación', async (t) => {
  fijarReloj(t);
  await esperarError({ fecha: dentroDe(31) }, 400, ANTICIPACION);
});

test('CA-05 rechaza fechas y horas mal escritas o que no existen', async () => {
  for (const fecha of ['2026-12-01', '2026-febrero-30', '2026-Enero-05', '2026-enero-5']) {
    await esperarError({ fecha }, 400, FECHA_HORA);
  }
  await esperarError({ horaFin: '25:00' }, 400, FECHA_HORA);
  await esperarError({ horaInicio: '9:00' }, 400, FECHA_HORA);
});

test('CA-06 rechaza la reserva si falta cualquiera de los seis datos', async () => {
  for (const campo of Object.keys(VALIDA)) {
    // JSON.stringify omite los campos con valor undefined: es como no enviarlos.
    await esperarError({ [campo]: undefined }, 400, `Falta el campo: ${campo}`);
  }
});

test('CA-06 rechaza un correo sin dominio o sin @', async () => {
  await esperarError({ correo: 'ana@' }, 400, 'El correo no es válido');
  await esperarError({ correo: 'ana.ejemplo.com' }, 400, 'El correo no es válido');
});

test('CA-06 rechaza 0 o 2.5 asistentes', async () => {
  for (const asistentes of [0, 2.5]) {
    await esperarError({ asistentes }, 400, 'El número de asistentes debe ser 1 o más');
  }
});

test('CA-06 rechaza un JSON roto', async () => {
  const { estado, datos } = await enviar('{"fecha":');
  assert.strictEqual(estado, 400);
  assert.deepStrictEqual(datos, { error: 'El cuerpo de la petición no es válido' });
});

test('CA-06 responde 404 si la sala no existe', async () => {
  await esperarError({}, 404, 'La sala no existe', 9);
});

test('CA-02 rechaza con 409 el mismo horario y los que contienen, quedan dentro o pisan el inicio', async () => {
  await esperarCreada();
  for (const [horaInicio, horaFin] of [['09:00', '10:00'], ['09:15', '09:45'], ['08:00', '11:00'], ['08:30', '09:30']]) {
    await esperarError({ horaInicio, horaFin }, 409, OCUPADA);
  }
});

test('CA-02 compara con todas las reservas de la sala, no solo con una', async () => {
  for (const [horaInicio, horaFin] of [['08:00', '09:00'], ['12:00', '13:00'], ['16:00', '17:00']]) {
    await esperarCreada({ horaInicio, horaFin });
  }
  for (const [horaInicio, horaFin] of [['08:15', '08:45'], ['12:15', '12:45'], ['16:15', '16:45']]) {
    await esperarError({ horaInicio, horaFin }, 409, OCUPADA);
  }
});

test('CA-02 exige los 5 minutos de descanso también a través de la medianoche', async () => {
  await esperarCreada({ fecha: '2025-diciembre-31', horaInicio: '22:00', horaFin: '23:58' });
  await esperarError({ fecha: '2026-enero-01', horaInicio: '00:02', horaFin: '01:00' }, 409, OCUPADA);
  await esperarCreada({ fecha: '2026-enero-01', horaInicio: '00:03', horaFin: '01:00' });
});

test('CA-02/CA-03 una reserva rechazada no queda guardada', async () => {
  await esperarCreada();
  await esperarError({ horaInicio: '09:30', horaFin: '10:30' }, 409, OCUPADA);
  await esperarError({ horaInicio: '10:40', horaFin: '10:45' }, 400, DURACION);
  await esperarCreada({ horaInicio: '10:05', horaFin: '11:00' });
});

test('CA-05 el límite de 30 días cuenta la fecha, no la hora', async (t) => {
  // Solo se simula el reloj (Date): 21 de diciembre de 2026 a las 00:05 en la oficina (UTC-5).
  t.mock.timers.enable({ apis: ['Date'], now: new Date('2026-12-21T00:05:00-05:00') });
  await esperarCreada({ fecha: '2027-enero-20', horaInicio: '22:00', horaFin: '23:00' });
  await esperarError({ fecha: '2027-enero-21', horaInicio: '00:00', horaFin: '01:00' }, 400, ANTICIPACION);

  t.mock.timers.setTime(new Date('2026-12-21T23:55:00-05:00').getTime());
  await esperarCreada({ fecha: '2027-enero-20', horaInicio: '08:00', horaFin: '09:00' });
  await esperarError({ fecha: '2027-enero-21', horaInicio: '00:00', horaFin: '01:00' }, 400, ANTICIPACION);
});

test('CA-05 acepta fines de semana y cualquier hora del día', async () => {
  // Sábado y domingo ya pasados: se aceptan sea cual sea el día en que corra la prueba.
  for (const fecha of ['2026-diciembre-05', '2026-diciembre-06']) {
    await esperarCreada({ fecha, horaInicio: '00:00', horaFin: '01:00' });
    await esperarCreada({ fecha, horaInicio: '22:59', horaFin: '23:59' });
    // Sin esto, las 23:59 del sábado y las 00:00 del domingo quedarían a 1 minuto (409).
    limpiarReservas();
  }
});

test('CA-04 el aviso usa el nombre y la capacidad de cada sala', async () => {
  const datos = await esperarCreada({ asistentes: 8 }, 1);
  assert.strictEqual(datos.aviso, 'Reserva creada. La Sala Andes tiene 6 sillas y van 8 asistentes: 2 quedarían sin asiento.');
});

test('CA-04 no avisa cuando 20 asistentes llenan la sala 4', async () => {
  const datos = await esperarCreada({ asistentes: 20 }, 4);
  assert.deepStrictEqual(Object.keys(datos), ['id']);
});

test('CA-01 cada reserva tiene un id distinto', async () => {
  const primera = await esperarCreada();
  const segunda = await esperarCreada({ horaInicio: '11:00', horaFin: '12:00' });
  assert.notStrictEqual(primera.id, segunda.id);
});

test('CA-05 acepta los doce meses escritos en letras y el 29 de febrero de un año bisiesto', async () => {
  for (const mes of MESES) {
    await esperarCreada({ fecha: `2025-${mes}-15` });
  }
  await esperarCreada({ fecha: '2024-febrero-29' });
});

test('CA-05 rechaza días que no existen, meses mal escritos y horas fuera de rango', async () => {
  for (const fecha of ['2025-febrero-29', '2025-abril-31', '2025-enero-00', '2025-setiembre-05', '2025-dic-05']) {
    await esperarError({ fecha }, 400, FECHA_HORA);
  }
  await esperarError({ horaInicio: '09:60', horaFin: '11:00' }, 400, FECHA_HORA);
  await esperarError({ horaInicio: '22:00', horaFin: '24:00' }, 400, FECHA_HORA);
});

test('CA-06 acepta 1 asistente', async () => {
  await esperarCreada({ asistentes: 1 });
});

test('CA-06 rechaza un número negativo de asistentes', async () => {
  await esperarError({ asistentes: -1 }, 400, 'El número de asistentes debe ser 1 o más');
});

test('CA-06 rechaza un correo sin nada antes de la @', async () => {
  await esperarError({ correo: '@ejemplo.com' }, 400, 'El correo no es válido');
});

const CUERPO_MALO = 'El cuerpo de la petición no es válido';
const CORREO_MALO = 'El correo no es válido';
const NOMBRE_MALO = 'El nombre no es válido';
const ASISTENTES_MALOS = 'El número de asistentes debe ser 1 o más';
// Correo válido del largo pedido ('@ejemplo.com' ocupa 12).
const correoDe = (largo) => `${'a'.repeat(largo - 12)}@ejemplo.com`;

test('CA-06 un campo vacío, con solo espacios o null cuenta como faltante', async () => {
  for (const campo of Object.keys(VALIDA)) {
    for (const vacio of ['', '   ', null]) {
      await esperarError({ [campo]: vacio }, 400, `Falta el campo: ${campo}`);
    }
  }
});

test('CA-06 rechaza tipos incorrectos sin convertirlos', async () => {
  await esperarError({ asistentes: '4' }, 400, ASISTENTES_MALOS);
  await esperarError({ nombre: 123 }, 400, NOMBRE_MALO);
  await esperarError({ correo: 123 }, 400, CORREO_MALO);
  await esperarError({ fecha: 20261201 }, 400, FECHA_HORA);
  await esperarError({ horaInicio: 900 }, 400, FECHA_HORA);
  await esperarError({ horaFin: ['10:00'] }, 400, FECHA_HORA);
});

test('CA-06 rechaza correos sin punto en el dominio, con dos @ o con espacios', async () => {
  for (const correo of ['ana@ejemplo', 'ana@@ejemplo.com', 'ana @ejemplo.com']) {
    await esperarError({ correo }, 400, CORREO_MALO);
  }
});

test('CA-06 rechaza un envío vacío o que no es un conjunto de campos', async () => {
  for (const cuerpo of ['[]', '5', '"hola"', 'null', '']) {
    const { estado, datos } = await enviar(cuerpo);
    assert.strictEqual(estado, 400, `cuerpo: ${cuerpo}`);
    assert.deepStrictEqual(datos, { error: CUERPO_MALO }, `cuerpo: ${cuerpo}`);
  }
});

test('CA-06 acepta los límites exactos de nombre, correo y asistentes', async () => {
  await esperarCreada({ nombre: 'a'.repeat(100), correo: correoDe(254), asistentes: 100 });
});

test('CA-06 rechaza un nombre, un correo o unos asistentes por encima del límite', async () => {
  await esperarError({ nombre: 'a'.repeat(101) }, 400, NOMBRE_MALO);
  await esperarError({ correo: correoDe(255) }, 400, CORREO_MALO);
  await esperarError({ asistentes: 101 }, 400, 'El número de asistentes no puede superar 100');
});

test('CA-06 responde 413 si el envío supera los 10240 bytes', async () => {
  await esperarError({ nombre: 'a'.repeat(11000) }, 413, 'La petición es demasiado grande');
});

test('CA-06 con varios errores responde primero la sala y después el cuerpo', async () => {
  const sinSala = await enviar('{"fecha":', 9);
  assert.strictEqual(sinSala.estado, 404);
  assert.deepStrictEqual(sinSala.datos, { error: 'La sala no existe' });
});

test('CA-06 los campos faltantes van antes que formatos y reglas, en su orden', async () => {
  await esperarError({ fecha: undefined, correo: undefined }, 400, 'Falta el campo: fecha');
  await esperarError({ correo: undefined, fecha: '2026-12-01' }, 400, 'Falta el campo: correo');
  await esperarError({ correo: undefined, horaFin: '14:00' }, 400, 'Falta el campo: correo');
});

test('CA-06 los formatos van antes que las reglas y las reglas antes que el cruce', async () => {
  await esperarError({ correo: 'ana@', horaFin: '14:00' }, 400, CORREO_MALO);
  await esperarCreada();
  await esperarError({ horaFin: '14:00' }, 400, DURACION);
});

test('CA-03 las reglas se avisan en orden: fin, duración y anticipación', async () => {
  const lejos = dentroDe(60);
  await esperarError({ fecha: lejos, horaInicio: '10:00', horaFin: '09:00' }, 400, FIN_ANTES);
  await esperarError({ fecha: lejos, horaFin: '14:00' }, 400, DURACION);
});

test('CA-05 «hoy» es la fecha de la zona configurada, no la del servidor', async (t) => {
  // En este instante es 21 de diciembre en Guayaquil y 22 en UTC y en Kiritimati (UTC+14).
  t.mock.timers.enable({ apis: ['Date'], now: new Date('2026-12-22T02:00:00Z') });
  await esperarError({ fecha: '2027-enero-21' }, 400, ANTICIPACION);

  const { app, url } = await levantar({ limites: { ...LIMITES, zonaHoraria: 'Pacific/Kiritimati' } });
  t.after(() => app.close());
  const { estado } = await enviar({ ...VALIDA, fecha: '2027-enero-21' }, 1, url);
  assert.strictEqual(estado, 201);
});

test('CA-02/CA-03/CA-05/CA-06 data/limites.json tiene los valores aprobados', () => {
  const archivo = path.join(__dirname, '..', 'data', 'limites.json');
  assert.deepStrictEqual(JSON.parse(fs.readFileSync(archivo, 'utf8')), LIMITES);
});

test('CA-02/CA-03/CA-05/CA-06 el comportamiento y los mensajes salen de los límites configurados', async (t) => {
  fijarReloj(t);
  const limites = {
    ...LIMITES,
    descansoMinutos: 15,
    duracionMinimaMinutos: 20,
    duracionMaximaHoras: 4,
    anticipacionMaximaDias: 7,
    nombreMaximoCaracteres: 5,
    correoMaximoCaracteres: 20,
    asistentesMaximo: 10,
    cuerpoMaximoBytes: 500,
  };
  const { app, url } = await levantar({ limites });
  t.after(() => app.close());
  const probar = async (cambios, estado, error) => {
    const res = await enviar({ ...VALIDA, ...cambios }, 1, url);
    assert.strictEqual(res.estado, estado, JSON.stringify(cambios));
    if (error) assert.deepStrictEqual(res.datos, { error }, JSON.stringify(cambios));
  };

  await probar({}, 201);
  await probar({ horaInicio: '10:14', horaFin: '11:00' }, 409, 'La sala ya está ocupada en ese horario o no quedan 15 minutos de descanso');
  await probar({ horaInicio: '10:15', horaFin: '14:15' }, 201);
  await probar({ horaInicio: '15:00', horaFin: '15:19' }, 400, 'La reserva debe durar entre 20 minutos y 4 horas');
  await probar({ fecha: dentroDe(8) }, 400, 'Solo se puede reservar con hasta 7 días de anticipación');
  await probar({ nombre: 'abcdef' }, 400, NOMBRE_MALO);
  await probar({ correo: correoDe(21) }, 400, CORREO_MALO);
  await probar({ asistentes: 11 }, 400, 'El número de asistentes no puede superar 10');
  await probar({ nombre: 'a'.repeat(600) }, 413, 'La petición es demasiado grande');
});

test('CA-06 con varios formatos mal avisa el primero según el orden de los campos', async () => {
  await esperarError({ fecha: '2026-12-01', correo: 'ana@' }, 400, FECHA_HORA);
  await esperarError({ horaFin: '25:00', nombre: 123 }, 400, FECHA_HORA);
  await esperarError({ nombre: 123, correo: 'ana@' }, 400, NOMBRE_MALO);
  await esperarError({ correo: 'ana@', asistentes: 0 }, 400, CORREO_MALO);
});

test('CA-02 de dos peticiones simultáneas para el mismo horario solo se crea una', async () => {
  const respuestas = await Promise.all([reservar(), reservar()]);
  assert.deepStrictEqual(respuestas.map((r) => r.estado).sort(), [201, 409]);
});

test('CA-06 acepta un envío de 10240 bytes exactos y rechaza uno de 10241', async () => {
  // Los espacios al final no cambian el JSON: solo lo alargan hasta el tamaño pedido.
  const deBytes = (bytes) => {
    const json = JSON.stringify(VALIDA);
    return json + ' '.repeat(bytes - Buffer.byteLength(json));
  };
  const enElLimite = await enviar(deBytes(10240));
  assert.strictEqual(enElLimite.estado, 201);
  limpiarReservas();
  const pasado = await enviar(deBytes(10241));
  assert.strictEqual(pasado.estado, 413);
  assert.deepStrictEqual(pasado.datos, { error: 'La petición es demasiado grande' });
});

test('CA-06 el límite del nombre cuenta caracteres, no bytes', async () => {
  await esperarCreada({ nombre: 'ñ'.repeat(100) });
});

test('CA-06 acepta correos válidos con puntos, signo más y subdominio', async () => {
  for (const correo of ['ana.perez@correo.ejemplo.com', 'ana+salas@ejemplo.org']) {
    await esperarCreada({ correo });
    limpiarReservas();
  }
});

test('CA-02 exige el descanso a través de la medianoche también si la reserva posterior se creó primero', async () => {
  await esperarCreada({ fecha: '2026-enero-01', horaInicio: '00:02', horaFin: '01:00' });
  await esperarError({ fecha: '2025-diciembre-31', horaInicio: '22:00', horaFin: '23:58' }, 409, OCUPADA);
  await esperarCreada({ fecha: '2025-diciembre-31', horaInicio: '22:00', horaFin: '23:57' });
});

test('CA-02/CA-04 una reserva con aviso queda guardada y la sala 3 rechaza el cruce', async () => {
  const datos = await esperarCreada({ asistentes: 6 }, 3);
  assert.ok(datos.aviso);
  await esperarError({ asistentes: 6 }, 409, OCUPADA, 3);
});

test('CA-05 rechaza fechas y horas con espacios, segundos o dígitos de más', async () => {
  for (const fecha of [' 2025-enero-05', '2025-enero-05 ', '2025-enero-051', '12025-enero-05', '25-enero-05', '2025-enero-05T00']) {
    await esperarError({ fecha }, 400, FECHA_HORA);
  }
  for (const hora of [' 09:00', '09:00 ', '09:00:30', '109:00']) {
    await esperarError({ horaInicio: hora }, 400, FECHA_HORA);
  }
});

test('CA-06 rechaza correos con espacios al principio, al final o en el dominio, y con dos @ separadas', async () => {
  for (const correo of [' ana@ejemplo.com', 'ana@ejemplo.com ', 'ana@ejem plo.com', 'ana@otra@ejemplo.com']) {
    await esperarError({ correo }, 400, CORREO_MALO);
  }
});

test('CA-06 acepta correos con números, guiones y dominio terminado en .ec', async () => {
  for (const correo of ['ana1@ejemplo.ec', 'ANA_p-z@ejemplo.com.ec']) {
    await esperarCreada({ correo });
    limpiarReservas();
  }
});

test('CA-06 rechaza asistentes con decimales, booleanos, listas u objetos', async () => {
  for (const asistentes of [0.5, 1.5, true, false, [4], {}]) {
    await esperarError({ asistentes }, 400, ASISTENTES_MALOS);
  }
});

test('CA-01 el id es un texto no vacío o un número, y no se repite entre salas', async () => {
  const primera = await esperarCreada();
  const segunda = await esperarCreada({}, 2);
  for (const { id } of [primera, segunda]) {
    assert.ok(['string', 'number'].includes(typeof id) && id !== '', `id: ${JSON.stringify(id)}`);
  }
  assert.notStrictEqual(primera.id, segunda.id);
});

test('CA-04 el aviso concuerda el singular y el plural con otras cifras', async () => {
  const una = await esperarCreada({ asistentes: 7 }, 1);
  assert.strictEqual(una.aviso, 'Reserva creada. La Sala Andes tiene 6 sillas y van 7 asistentes: 1 quedaría sin asiento.');
  const muchas = await esperarCreada({ asistentes: 100 }, 3);
  assert.strictEqual(muchas.aviso, 'Reserva creada. La Sala Caribe tiene 4 sillas y van 100 asistentes: 96 quedarían sin asiento.');
});

test('CA-06 entre dos campos seguidos que faltan avisa el primero', async () => {
  await esperarError({ horaInicio: undefined, horaFin: undefined }, 400, 'Falta el campo: horaInicio');
  await esperarError({ horaFin: undefined, nombre: undefined }, 400, 'Falta el campo: horaFin');
  await esperarError({ nombre: undefined, correo: undefined }, 400, 'Falta el campo: nombre');
  await esperarError({ correo: undefined, asistentes: undefined }, 400, 'Falta el campo: correo');
});

test('CA-06 el correo va antes que los asistentes, y los datos mal escritos o fuera de límite antes que las reglas', async () => {
  await esperarError({ correo: 'ana@', asistentes: 101 }, 400, CORREO_MALO);
  await esperarError({ horaFin: '09:00', asistentes: 101 }, 400, 'El número de asistentes no puede superar 100');
  await esperarError({ horaFin: '08:00', nombre: 123 }, 400, NOMBRE_MALO);
});

test('CA-05/CA-06 la anticipación se comprueba antes que el cruce', async (t) => {
  fijarReloj(t);
  await esperarCreada({ fecha: '2027-enero-20' });
  // Un día antes, esa misma fecha queda a 31 días y además está ocupada.
  t.mock.timers.setTime(new Date('2026-12-20T12:00:00-05:00').getTime());
  await esperarError({ fecha: '2027-enero-20' }, 400, ANTICIPACION);
});

test('CA-06 el límite de 10240 cuenta bytes, no caracteres', async () => {
  const cuerpo = JSON.stringify({ ...VALIDA, nombre: 'ñ'.repeat(5200) });
  assert.ok(cuerpo.length < 10240 && Buffer.byteLength(cuerpo) > 10240);
  const { estado, datos } = await enviar(cuerpo);
  assert.strictEqual(estado, 413);
  assert.deepStrictEqual(datos, { error: 'La petición es demasiado grande' });
});

test('CA-06 responde 413 a un envío grande por trozos y sin Content-Length', async () => {
  // Cada trozo cabe en el límite; la suma no. Sin el límite, el JSON sería una reserva válida.
  const trozos = [JSON.stringify(VALIDA), ' '.repeat(6000), ' '.repeat(6000)];
  const flujo = new ReadableStream({
    start(control) {
      for (const trozo of trozos) control.enqueue(new TextEncoder().encode(trozo));
      control.close();
    },
  });
  const res = await fetch(`${base}/api/salas/1/reservas`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: flujo,
    duplex: 'half',
  });
  assert.strictEqual(res.status, 413);
  assert.deepStrictEqual(await res.json(), { error: 'La petición es demasiado grande' });
});

test('CA-06 no daña una ñ partida entre dos trozos', async () => {
  const cuerpo = Buffer.from(JSON.stringify({ ...VALIDA, nombre: 'ñ'.repeat(100) }));
  const corte = cuerpo.indexOf(0xb1); // segundo byte de la primera ñ
  const estado = await new Promise((resolver, rechazar) => {
    const peticion = http.request(
      `${base}/api/salas/1/reservas`,
      { method: 'POST', headers: { 'Content-Type': 'application/json' } },
      (res) => {
        res.resume();
        resolver(res.statusCode);
      },
    );
    peticion.on('error', rechazar);
    peticion.write(cuerpo.subarray(0, corte));
    setTimeout(() => peticion.end(cuerpo.subarray(corte)), 50);
  });
  assert.strictEqual(estado, 201);
});

test('CA-06 responde 404 con salas 0, -1, abc y 1abc', async () => {
  for (const sala of ['0', '-1', 'abc', '1abc']) {
    await esperarError({}, 404, 'La sala no existe', sala);
  }
});

test('CA-01/CA-06 las respuestas de éxito y de error son JSON', async () => {
  for (const [sala, estado] of [[1, 201], [9, 404]]) {
    const res = await fetch(`${base}/api/salas/${sala}/reservas`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(VALIDA),
    });
    assert.strictEqual(res.status, estado);
    assert.match(res.headers.get('content-type'), /^application\/json/);
    await res.json();
  }
});

test('CA-05 acepta una fecha muy antigua', async () => {
  await esperarCreada({ fecha: '1990-enero-15' });
});

test('CA-01 un PUT no crea ninguna reserva', async () => {
  const res = await fetch(`${base}/api/salas/1/reservas`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(VALIDA),
  });
  await res.arrayBuffer(); // qué responde no está definido: no se comprueba
  await esperarCreada();
});

test('CA-06 la aplicación lee los valores de data/limites.json', async (t) => {
  // Copia temporal de src/ y data/ con un valor cambiado: no toca los archivos del proyecto.
  const copia = fs.mkdtempSync(path.join(os.tmpdir(), 'reservas-'));
  t.after(() => fs.rmSync(copia, { recursive: true, force: true }));
  for (const carpeta of ['src', 'data']) {
    fs.cpSync(path.join(__dirname, '..', carpeta), path.join(copia, carpeta), { recursive: true });
  }
  fs.writeFileSync(path.join(copia, 'data', 'limites.json'), JSON.stringify({ ...LIMITES, asistentesMaximo: 10 }));
  const app = require(path.join(copia, 'src', 'app.js')).crearApp().listen(0, '127.0.0.1');
  t.after(() => app.close());
  await new Promise((listo) => app.once('listening', listo));

  const respuesta = await enviar({ ...VALIDA, asistentes: 11 }, 1, `http://127.0.0.1:${app.address().port}`);
  assert.deepStrictEqual(respuesta, { estado: 400, datos: { error: 'El número de asistentes no puede superar 10' } });
});

// Cada caso: qué se estropea y el nombre del valor que el error debe mencionar.
const CONFIGURACIONES_MALAS = [
  ['falta un valor', { descansoMinutos: undefined }, 'descansoMinutos'],
  ['hay un nombre desconocido', { descansoMinuto: 5 }, 'descansoMinuto'],
  ['una cifra es texto', { descansoMinutos: '5' }, 'descansoMinutos'],
  ['una cifra no es entera', { asistentesMaximo: 2.5 }, 'asistentesMaximo'],
  ['una cifra es negativa', { anticipacionMaximaDias: -5 }, 'anticipacionMaximaDias'],
  ['la duración mínima es cero', { duracionMinimaMinutos: 0 }, 'duracionMinimaMinutos'],
  ['la duración máxima es cero', { duracionMaximaHoras: 0 }, 'duracionMaximaHoras'],
  ['el máximo del nombre es cero', { nombreMaximoCaracteres: 0 }, 'nombreMaximoCaracteres'],
  ['el máximo del correo es cero', { correoMaximoCaracteres: 0 }, 'correoMaximoCaracteres'],
  ['el máximo de asistentes es cero', { asistentesMaximo: 0 }, 'asistentesMaximo'],
  ['el tamaño máximo es cero', { cuerpoMaximoBytes: 0 }, 'cuerpoMaximoBytes'],
  ['la mínima supera la máxima', { duracionMinimaMinutos: 200 }, 'duracionMinimaMinutos'],
  ['la zona horaria no existe', { zonaHoraria: 'America/Guayaqil' }, 'zonaHoraria'],
  ['falta la zona horaria', { zonaHoraria: undefined }, 'zonaHoraria'],
];

for (const [caso, cambios, clave] of CONFIGURACIONES_MALAS) {
  test(`CA-06 la aplicación no arranca si ${caso}`, () => {
    // Pasar por JSON quita los valores undefined: la clave queda ausente.
    const limites = JSON.parse(JSON.stringify({ ...LIMITES, ...cambios }));
    assert.throws(() => crearApp({ limites }), new RegExp(`limites\\.json.*\\b${clave}\\b`));
  });
}

test('CA-06 la aplicación arranca con descanso y anticipación en cero', () => {
  assert.doesNotThrow(() => crearApp({ limites: { ...LIMITES, descansoMinutos: 0, anticipacionMaximaDias: 0 } }));
});
