// La aplicación: recibe cada petición y decide qué responder.
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { pipeline } = require('node:stream');
const { ErrorApi } = require('./errores');
const { leerLimites, validarLimites } = require('./limites');
const { crearReserva } = require('./reservas');
const { listarSalas, buscarSala } = require('./salas');

const CARPETA_PUBLICA = path.join(__dirname, '..', 'public');
const TIPOS = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8' };
const RUTA_RESERVAS = /^\/api\/salas\/([^/]+)\/reservas$/;

function responderJson(res, estado, datos) {
  res.writeHead(estado, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(datos));
}

// Lee el cuerpo JSON de un POST o PUT. Si está vacío o no es JSON válido, devuelve null.
// Si supera `maximoBytes`, lanza un ErrorApi 413.
async function leerCuerpo(req, maximoBytes = leerLimites().cuerpoMaximoBytes) {
  const partes = [];
  let bytes = 0;
  for await (const parte of req) {
    bytes += parte.length;
    // Lo que sobra se descarta sin guardarlo. No se corta la lectura porque eso cerraría la
    // conexión y quien envía no recibiría la respuesta.
    if (bytes <= maximoBytes) partes.push(parte);
  }
  if (bytes > maximoBytes) throw new ErrorApi(413, 'La petición es demasiado grande');

  try {
    // Se unen los bytes antes de convertirlos: una tilde puede llegar partida entre dos trozos.
    return JSON.parse(Buffer.concat(partes).toString('utf8'));
  } catch {
    return null;
  }
}

function servirArchivo(res, ruta) {
  const archivo = path.join(CARPETA_PUBLICA, ruta === '/' ? 'index.html' : ruta);
  if (!archivo.startsWith(CARPETA_PUBLICA) || !fs.existsSync(archivo) || fs.statSync(archivo).isDirectory()) {
    return responderJson(res, 404, { error: 'Ruta no encontrada' });
  }
  res.writeHead(200, { 'Content-Type': TIPOS[path.extname(archivo)] || 'application/octet-stream' });
  // Si falla la lectura, pipeline cierra la respuesta; sin esto, el error derribaría el servidor.
  pipeline(fs.createReadStream(archivo), res, (error) => {
    const cortoElCliente = error?.code === 'ERR_STREAM_PREMATURE_CLOSE';
    if (error && !cortoElCliente) console.error('Error al servir un archivo:', error);
  });
}

async function atenderCrearReserva(req, res, idSala, limites) {
  const sala = buscarSala(idSala);
  if (!sala) throw new ErrorApi(404, 'La sala no existe');

  const datos = await leerCuerpo(req, limites.cuerpoMaximoBytes);
  return responderJson(res, 201, crearReserva(sala, datos, limites));
}

async function manejar(req, res, limites) {
  if (!req.url.startsWith('/')) {
    return responderJson(res, 404, { error: 'Ruta no encontrada' });
  }
  // Se concatena en vez de usar una base: con una base, '//api/salas' se leería como un servidor llamado 'api'.
  const ruta = new URL(`http://localhost${req.url}`).pathname;

  if (req.method === 'GET' && ruta === '/api/salud') {
    return responderJson(res, 200, { estado: 'ok' });
  }
  if (req.method === 'GET' && ruta === '/api/salas') {
    return responderJson(res, 200, listarSalas());
  }
  const rutaReservas = RUTA_RESERVAS.exec(ruta);
  if (req.method === 'POST' && rutaReservas) {
    return atenderCrearReserva(req, res, rutaReservas[1], limites);
  }
  if (ruta.startsWith('/api/')) {
    return responderJson(res, 404, { error: 'Ruta no encontrada' });
  }
  if (req.method === 'GET') {
    return servirArchivo(res, ruta);
  }
  return responderJson(res, 405, { error: 'Método no permitido' });
}

function responderError(res, error) {
  if (error instanceof ErrorApi) {
    return responderJson(res, error.estado, { error: error.message });
  }
  // Solo el error: el cuerpo de la petición tiene datos personales y no se registra.
  console.error('Error interno:', error);
  return responderJson(res, 500, { error: 'Error interno' });
}

// `limites` permite usar otros valores en las pruebas (deben venir todos); por defecto, los de
// data/limites.json. Lanza un Error si alguno está mal.
function crearApp({ limites = leerLimites() } = {}) {
  validarLimites(limites);
  return http.createServer((req, res) => {
    manejar(req, res, limites).catch((error) => responderError(res, error));
  });
}

module.exports = { crearApp, leerCuerpo, responderJson };
