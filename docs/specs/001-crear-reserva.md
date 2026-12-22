# Especificación: Crear una reserva

- **Función:** 1 · Crear una reserva (`docs/requerimiento.md`)
- **Estado:** aprobada

## Qué problema resuelve

Las salas se reservan en una planilla compartida y todos los días hay cruces: dos equipos llegan a la misma sala a la misma hora. Esta función registra reservas y rechaza las que se cruzan.

## Decisiones (preguntas abiertas resueltas)

| Pregunta | Decisión | Quién decidió |
|---|---|---|
| ¿Pueden ir dos reservas seguidas en la misma sala? | No: debe haber al menos 5 minutos entre ellas. Si una termina a las 10:00, la siguiente empieza a las 10:05 o después. | Usuario |
| ¿Hay horario laboral? | No: todos los días, a cualquier hora. | Usuario |
| ¿Cuánto dura una reserva? | De 10 minutos a 3 horas (ambos incluidos), con horas libres. | Usuario |
| ¿Y si los asistentes superan la capacidad? | Se permite y se avisa. La capacidad de la sala son sus sillas y es el máximo recomendado. | Usuario |
| ¿Se puede reservar en el pasado? | Sí, sin límite, para registrar usos espontáneos (por ejemplo, para auditoría). | Usuario |
| ¿Con cuánta anticipación? | Hasta 30 días. | Usuario |
| ¿Cómo se escriben la fecha y la hora? | El mes en letras (`2026-diciembre-22`), hora de 24 horas, hora local de la oficina. | Usuario |
| ¿Puede cruzar la medianoche? | No: empieza y termina el mismo día. Para eso se hacen dos reservas, también con 5 minutos entre ellas. | Usuario |
| ¿Qué códigos se usan? | 201, 400, 404, 409 y 413. | Usuario |
| ¿Qué mensajes ve la persona? | Los de los criterios de aceptación. | Usuario |
| ¿Cómo se envía la reserva? | `POST /api/salas/{id}/reservas` con un JSON: `fecha`, `horaInicio`, `horaFin`, `nombre`, `correo`, `asistentes`. | Usuario |
| ¿Qué responde al crear? | Solo el `id`; si supera la capacidad, además `aviso`. No devuelve datos personales. | Usuario |
| ¿Qué formato exacto se acepta? | Estricto: mes completo en minúsculas (`enero` … `septiembre` … `diciembre`), día y hora con dos dígitos (`2026-enero-05`, `09:00`). | Usuario |
| ¿El día 30 de anticipación cuenta? | Sí: hoy + 30 días se acepta; hoy + 31 se rechaza. Cuenta la fecha, no la hora. | Usuario |
| ¿Qué dice el aviso de capacidad? | «Reserva creada. La Sala Caribe tiene 4 sillas y van 6 asistentes: 2 quedarían sin asiento.» (con el nombre y los números de cada caso). | Usuario |
| ¿Y si sobra una sola persona? | El aviso termina en «1 quedaría sin asiento». | Usuario |
| ¿Cuál es la zona horaria de la oficina? | `America/Guayaquil`, sin depender del reloj del servidor. | Usuario |
| ¿Y si hay varios errores? | Solo el primero, en este orden: sala, cuerpo legible, campos faltantes, formatos, reglas y cruce. | Usuario |
| ¿Y si hay varios del mismo paso? | Campos: `fecha`, `horaInicio`, `horaFin`, `nombre`, `correo`, `asistentes`. Reglas: fin posterior al inicio, duración y anticipación. Formatos: se avisa el primero según el orden de los campos. | Usuario |
| ¿Y un campo vacío, con solo espacios o `null`? | Cuenta como faltante. | Usuario |
| ¿Y un tipo incorrecto? | Se rechaza con 400, sin convertir. Los textos deben ser texto y los asistentes, número. | Usuario |
| ¿Qué correo es válido? | Una sola `@`, algo antes, dominio con punto y sin espacios. | Usuario |
| ¿Y un JSON que no es un objeto, o un envío vacío? | 400 «El cuerpo de la petición no es válido». | Usuario |
| ¿Hay límites de tamaño? | Nombre 100 caracteres, correo 254, asistentes 100, envío 10 KB (413). | Usuario |
| ¿Dónde se guardan los valores ajustables? | Todos en `data/limites.json`, que se lee al arrancar. | Usuario |
| ¿Y si `limites.json` está mal? | La aplicación no arranca y el error nombra el valor. Está mal si: falta un valor, hay un nombre desconocido, una cifra no es entera o es negativa, es cero (salvo descanso y anticipación), la duración mínima supera la máxima o la zona horaria no existe. | Usuario |

`data/limites.json` debe contener:

```json
{
  "descansoMinutos": 5,
  "duracionMinimaMinutos": 10,
  "duracionMaximaHoras": 3,
  "anticipacionMaximaDias": 30,
  "zonaHoraria": "America/Guayaquil",
  "nombreMaximoCaracteres": 100,
  "correoMaximoCaracteres": 254,
  "asistentesMaximo": 100,
  "cuerpoMaximoBytes": 10240
}
```

Los mensajes que mencionan una cifra la toman de estos valores. Para las pruebas, `crearApp({ limites })` permite usar otros; sin ese dato, usa los del archivo. Los nombres de las claves, `crearApp({ limites })` y que 10 KB son 10240 bytes los aprobó el usuario.

## Criterios de aceptación

Los errores responden `{ "error": "mensaje" }`. «Reserva válida»: sala 1, fecha `2026-diciembre-01`, de `09:00` a `10:00`, nombre `Ana`, correo `ana@ejemplo.com`, 4 asistentes. Cada caso cambia solo lo que se indica. Las cifras son las de `data/limites.json`; si cambian ahí, cambian el comportamiento y los mensajes (CA-02, CA-03, CA-05 y CA-06). «Hoy» es la fecha en `America/Guayaquil`.

- **CA-01** · Dado que no hay reservas, cuando se envía la reserva válida, entonces responde **201** con un cuerpo que tiene solo `id` (sin `aviso`, `nombre` ni `correo`).
- **CA-02** · Dada la reserva válida ya creada, cuando se pide en la misma sala y fecha de `10:05` a `11:00`, responde **201**; de `10:04` a `11:00` o de `09:30` a `10:30`, o de `08:00` a `08:56`, responde **409** «La sala ya está ocupada en ese horario o no quedan 5 minutos de descanso»; de `09:00` a `10:00` en la sala 2, responde **201**.
- **CA-03** · Cuando dura 10 minutos o 3 horas exactas, responde **201**; si dura 9 o 181 minutos, **400** «La reserva debe durar entre 10 minutos y 3 horas»; si la hora de fin no es posterior a la de inicio (`10:00`–`10:00` o `23:00`–`01:00`), **400** «La hora de fin debe ser posterior a la de inicio».
- **CA-04** · Cuando en la sala 3 (capacidad 4) van 6 asistentes, responde **201** con `id` y `aviso` «Reserva creada. La Sala Caribe tiene 4 sillas y van 6 asistentes: 2 quedarían sin asiento.»; con 5, el `aviso` termina en «van 5 asistentes: 1 quedaría sin asiento.»; con 4, responde **201** sin `aviso`.
- **CA-05** · Cuando la fecha es `2020-enero-15` u hoy + 30 días, responde **201**; hoy + 31 días, **400** «Solo se puede reservar con hasta 30 días de anticipación»; con `2026-12-01`, `2026-febrero-30` o la hora `25:00`, **400** «La fecha o la hora no es válida».
- **CA-06** · Sin `correo`, responde **400** «Falta el campo: correo» (igual con cada uno de los seis datos); con el correo `ana@`, **400** «El correo no es válido»; con 0 o 2.5 asistentes, **400** «El número de asistentes debe ser 1 o más»; con un JSON roto, **400** «El cuerpo de la petición no es válido»; en la sala 9, **404** «La sala no existe».
  - Un campo `""`, `"   "` o `null` responde «Falta el campo: …».
  - Tipos incorrectos: `asistentes` `"4"` da su mensaje; `nombre` `123`, **400** «El nombre no es válido»; `correo`, fecha u horas que no sean texto, su mensaje de formato.
  - `ana@ejemplo`, `ana@@ejemplo.com` y `ana @ejemplo.com` dan «El correo no es válido».
  - `[]`, `5`, `"hola"`, `null` o un envío vacío dan «El cuerpo de la petición no es válido».
  - Un nombre de 101 caracteres da «El nombre no es válido»; un correo de 255, «El correo no es válido»; 101 asistentes, **400** «El número de asistentes no puede superar 100»; un envío de más de 10240 bytes, **413** «La petición es demasiado grande». En los límites exactos (100, 254, 100) responde **201**.
  - Con varios errores responde solo el primero, en el orden de la tabla de decisiones.
  - Con una configuración mal escrita (ver la tabla de decisiones), la aplicación no arranca y el error menciona `limites.json` y el valor.

## Fuera de alcance

- Ver las reservas de una sala (función 2), cancelar (función 3) y la página (función 4).
- Editar reservas o repetirlas cada semana.
- Usuarios, contraseñas y permisos.
- Guardar las reservas en disco: siguen en memoria y se pierden al reiniciar.
- Reservas que crucen la medianoche.

**Pendiente antes de ir a producción** (no entra en esta entrega): HTTPS, identificación de usuarios y permisos, y guardar las reservas en disco.

## Cómo se comprueba

- Pruebas: `tests/reservas.test.js`, una o más por criterio, con `CA-01` … `CA-06` en el nombre.
- Comando: `npm test` termina con `fail 0`.
