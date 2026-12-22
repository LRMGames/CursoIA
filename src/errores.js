// Error esperado de la API: lleva el código HTTP y el mensaje que ve la persona.
class ErrorApi extends Error {
  constructor(estado, mensaje) {
    super(mensaje);
    this.name = 'ErrorApi';
    this.estado = estado;
  }
}

module.exports = { ErrorApi };
