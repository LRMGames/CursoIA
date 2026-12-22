# Reservas de salas

API para reservar salas de reunión y evitar que dos equipos lleguen a la misma sala a la misma hora. Hecha en Node.js **sin dependencias** y sin base de datos.

Proyecto integrador del curso «Desarrollo con agentes de código (Claude Code)».

## Qué está construido

**Función 1 · Crear una reserva** de [`docs/requerimiento.md`](docs/requerimiento.md). Sus reglas están en la [especificación 001](docs/specs/001-crear-reserva.md) y la entrega en [`docs/proyecto-final.md`](docs/proyecto-final.md).

Todavía **no** se puede ver ni cancelar reservas, ni reservar desde la página: la página solo muestra las salas.

## Cómo se corre

Necesita Node.js 20 o superior. No hace falta `npm install`.

```
npm start
```

La aplicación queda en http://localhost:3000, solo en tu computadora. Se detiene con `Ctrl+C`. Las reservas se guardan en memoria: se pierden al detenerla.

## Cómo se crea una reserva

`POST /api/salas/{id}/reservas`, donde `{id}` es la sala (las salas están en `GET /api/salas`). Con la aplicación en marcha, en PowerShell:

```powershell
Invoke-RestMethod -Method Post -Uri http://localhost:3000/api/salas/1/reservas -ContentType 'application/json' -Body '{"fecha":"2026-diciembre-01","horaInicio":"09:00","horaFin":"10:00","nombre":"Ana","correo":"ana@ejemplo.com","asistentes":4}'
```

Responde `201` con el `id` de la reserva. Si la repites, responde `409` porque la sala ya está ocupada.

| Regla | Valor |
|---|---|
| Descanso entre reservas de una sala | 5 minutos como mínimo |
| Duración | De 10 minutos a 3 horas, sin cruzar la medianoche |
| Fechas | Pasado sin límite; hasta 30 días hacia adelante |
| Formato | Fecha `2026-diciembre-01`, hora de 24 horas `09:00` |
| Zona horaria | `America/Guayaquil` |
| Capacidad | Se puede superar; la respuesta trae un `aviso` |

Las cifras y la zona horaria se cambian en [`data/limites.json`](data/limites.json) y se aplican al reiniciar. Si el archivo está mal escrito, la aplicación no arranca y dice qué valor revisar.

## Cómo se prueban los criterios

```
npm test
```

Termina con `fail 0`. Cada prueba de [`tests/reservas.test.js`](tests/reservas.test.js) empieza con el criterio que comprueba. Para correr solo uno:

```
node --test --test-name-pattern="CA-02"
```

| Criterio | Qué comprueba | Una prueba de ejemplo |
|---|---|---|
| CA-01 | Crear una reserva responde `201` con el `id` | `crea la reserva y responde 201 solo con el id` |
| CA-02 | Cruces y descanso responden `409` | `rechaza con 409 los cruces y los descansos de menos de 5 minutos` |
| CA-03 | Duración y orden de las horas | `rechaza duraciones de 9 y de 181 minutos` |
| CA-04 | Aviso de capacidad | `avisa cuántas personas quedarían sin asiento` |
| CA-05 | Fechas, anticipación y formato | `rechaza el día 31 de anticipación` |
| CA-06 | Datos no válidos, límites y configuración | `rechaza la reserva si falta cualquiera de los seis datos` |

## Antes de usarlo en producción

Faltan HTTPS, usuarios y permisos, y guardar las reservas en disco. Además, otra página web abierta en el mismo equipo podría intentar crear reservas.

## Qué hay aquí

| Carpeta o archivo | Para qué |
|---|---|
| `server.js`, `src/`, `public/` | La aplicación |
| `data/` | Salas y valores ajustables |
| `tests/` | Las pruebas |
| `docs/` | Requerimiento, especificación y entrega |
| `.claude/`, `CLAUDE.md` | Reglas, hooks y agentes usados con Claude Code |
| `.github/workflows/pruebas.yml` | Corre `npm test` en GitHub en cada push |

Los datos de las pruebas y los ejemplos son inventados.
