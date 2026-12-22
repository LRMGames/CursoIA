// Valores ajustables de data/limites.json. Si alguno está mal, la aplicación no arranca: un valor
// que falta podría, por ejemplo, dejar de detectar los cruces sin que nadie lo note.

// Cada cifra con el menor valor que admite.
const MINIMOS = {
  descansoMinutos: 0,
  duracionMinimaMinutos: 1,
  duracionMaximaHoras: 1,
  anticipacionMaximaDias: 0,
  nombreMaximoCaracteres: 1,
  correoMaximoCaracteres: 1,
  asistentesMaximo: 1,
  cuerpoMaximoBytes: 1,
};
const CLAVES = [...Object.keys(MINIMOS), 'zonaHoraria'];

function exigir(condicion, problema) {
  if (!condicion) throw new Error(`Error en data/limites.json: ${problema}`);
}

function existeZonaHoraria(zona) {
  // Sin esta comprobación, Intl usaría la zona del servidor cuando el valor es undefined.
  if (typeof zona !== 'string') return false;
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: zona });
    return true;
  } catch {
    return false;
  }
}

function leerLimites() {
  try {
    return require('../data/limites.json');
  } catch (error) {
    // Solo la primera línea: las demás son la lista interna de módulos de Node.
    throw new Error(`No se pudo leer data/limites.json: ${error.message.split('\n')[0]}`, { cause: error });
  }
}

// Lanza un Error que nombra el primer valor que está mal.
function validarLimites(limites) {
  exigir(typeof limites === 'object' && limites !== null && !Array.isArray(limites), 'debe contener un objeto con los valores');

  for (const clave of Object.keys(limites)) {
    exigir(CLAVES.includes(clave), `el nombre ${clave} no se reconoce`);
  }
  for (const clave of CLAVES) {
    exigir(Object.hasOwn(limites, clave), `falta el valor ${clave}`);
  }
  for (const [clave, minimo] of Object.entries(MINIMOS)) {
    const valor = limites[clave];
    exigir(Number.isInteger(valor) && valor >= minimo, `${clave} debe ser un número entero de ${minimo} o más`);
  }
  exigir(
    limites.duracionMinimaMinutos <= limites.duracionMaximaHoras * 60,
    'duracionMinimaMinutos no puede superar duracionMaximaHoras',
  );
  exigir(existeZonaHoraria(limites.zonaHoraria), 'zonaHoraria no es una zona horaria que exista');
}

module.exports = { leerLimites, validarLimites };
