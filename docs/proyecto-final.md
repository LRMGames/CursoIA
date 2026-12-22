# Proyecto final

Completa este archivo en tu repositorio, en `main` (sin ramas), y guárdalo con un commit (o edítalo en la web de GitHub). Es tu entrega: si no te toca mostrar en vivo, el instructor lo revisa por escrito.

## Función elegida

Número y título en `docs/requerimiento.md`: 1 · Crear una reserva.

## Especificación

- Enlace a la especificación (`docs/specs/NNN-nombre.md`): [docs/specs/001-crear-reserva.md](specs/001-crear-reserva.md)
- Criterios de aceptación medibles (uno por línea, como máximo 6):
  - CA-01: una reserva válida responde 201 solo con el `id`.
  - CA-02: en la misma sala, un cruce o menos de 5 minutos de descanso responde 409.
  - CA-03: dura de 10 minutos a 3 horas y la hora de fin es posterior a la de inicio; si no, 400.
  - CA-04: si los asistentes superan las sillas, la reserva se crea (201) con un aviso.
  - CA-05: se puede reservar en el pasado y hasta 30 días adelante, con formato `2026-diciembre-22` y `09:00`; si no, 400.
  - CA-06: datos ausentes o no válidos responden 400, sala inexistente 404 y envío demasiado grande 413; con `limites.json` mal escrito la aplicación no arranca.
- Preguntas abiertas que resolviste y cómo (o supuestos que tomaste):
  - Reservas seguidas: al menos 5 minutos de descanso.
  - Horario: todos los días, a cualquier hora, sin cruzar la medianoche.
  - Duración: de 10 minutos a 3 horas, con horas libres.
  - Capacidad: se puede superar, con aviso de cuántos quedan sin asiento.
  - Fechas: pasado sin límite (auditoría) y hasta 30 días adelante, en hora de `America/Guayaquil`.
  - Privacidad: la respuesta no devuelve datos personales.
  - Valores ajustables: en `data/limites.json`, no escritos en el código.
- Qué queda fuera de alcance: ver y cancelar reservas, la página para reservar, editar o repetir reservas, usuarios y permisos, guardar en disco y reservas que crucen la medianoche. Antes de producción faltan HTTPS, usuarios y permisos, y guardar en disco.

## Evidencia

- Pruebas nuevas (archivo y nombre de cada una): 86 pruebas en `tests/reservas.test.js`, escritas antes del código:
  - `CA-01 cada reserva tiene un id distinto`
  - `CA-01 crea la reserva y responde 201 solo con el id`
  - `CA-01 el id es un texto no vacío o un número, y no se repite entre salas`
  - `CA-01 un PUT no crea ninguna reserva`
  - `CA-01/CA-06 las respuestas de éxito y de error son JSON`
  - `CA-02 acepta la misma hora en otra sala`
  - `CA-02 acepta una reserva que empieza 5 minutos después de otra`
  - `CA-02 acepta una reserva que termina 5 minutos antes de otra`
  - `CA-02 compara con todas las reservas de la sala, no solo con una`
  - `CA-02 de dos peticiones simultáneas para el mismo horario solo se crea una`
  - `CA-02 exige el descanso a través de la medianoche también si la reserva posterior se creó primero`
  - `CA-02 exige los 5 minutos de descanso también a través de la medianoche`
  - `CA-02 rechaza con 409 el mismo horario y los que contienen, quedan dentro o pisan el inicio`
  - `CA-02 rechaza con 409 los cruces y los descansos de menos de 5 minutos`
  - `CA-02/CA-03 una reserva rechazada no queda guardada`
  - `CA-02/CA-03/CA-05/CA-06 data/limites.json tiene los valores aprobados`
  - `CA-02/CA-03/CA-05/CA-06 el comportamiento y los mensajes salen de los límites configurados`
  - `CA-02/CA-04 una reserva con aviso queda guardada y la sala 3 rechaza el cruce`
  - `CA-03 acepta duraciones de 10 minutos y de 3 horas exactas`
  - `CA-03 las reglas se avisan en orden: fin, duración y anticipación`
  - `CA-03 rechaza duraciones de 9 y de 181 minutos`
  - `CA-03 rechaza una hora de fin que no es posterior a la de inicio`
  - `CA-04 avisa cuántas personas quedarían sin asiento`
  - `CA-04 el aviso concuerda el singular y el plural con otras cifras`
  - `CA-04 el aviso usa el nombre y la capacidad de cada sala`
  - `CA-04 el aviso va en singular cuando sobra una sola persona`
  - `CA-04 no avisa cuando 20 asistentes llenan la sala 4`
  - `CA-04 no avisa cuando los asistentes igualan la capacidad`
  - `CA-05 «hoy» es la fecha de la zona configurada, no la del servidor`
  - `CA-05 acepta fines de semana y cualquier hora del día`
  - `CA-05 acepta los doce meses escritos en letras y el 29 de febrero de un año bisiesto`
  - `CA-05 acepta una fecha muy antigua`
  - `CA-05 acepta una fecha pasada y el día 30 de anticipación`
  - `CA-05 el límite de 30 días cuenta la fecha, no la hora`
  - `CA-05 rechaza días que no existen, meses mal escritos y horas fuera de rango`
  - `CA-05 rechaza el día 31 de anticipación`
  - `CA-05 rechaza fechas y horas con espacios, segundos o dígitos de más`
  - `CA-05 rechaza fechas y horas mal escritas o que no existen`
  - `CA-05/CA-06 la anticipación se comprueba antes que el cruce`
  - `CA-06 acepta 1 asistente`
  - `CA-06 acepta correos con números, guiones y dominio terminado en .ec`
  - `CA-06 acepta correos válidos con puntos, signo más y subdominio`
  - `CA-06 acepta los límites exactos de nombre, correo y asistentes`
  - `CA-06 acepta un envío de 10240 bytes exactos y rechaza uno de 10241`
  - `CA-06 con varios errores responde primero la sala y después el cuerpo`
  - `CA-06 con varios formatos mal avisa el primero según el orden de los campos`
  - `CA-06 el correo va antes que los asistentes, y los datos mal escritos o fuera de límite antes que las reglas`
  - `CA-06 el límite de 10240 cuenta bytes, no caracteres`
  - `CA-06 el límite del nombre cuenta caracteres, no bytes`
  - `CA-06 entre dos campos seguidos que faltan avisa el primero`
  - `CA-06 la aplicación arranca con descanso y anticipación en cero`
  - `CA-06 la aplicación lee los valores de data/limites.json`
  - `CA-06 la aplicación no arranca si el máximo de asistentes es cero`
  - `CA-06 la aplicación no arranca si el máximo del correo es cero`
  - `CA-06 la aplicación no arranca si el máximo del nombre es cero`
  - `CA-06 la aplicación no arranca si el tamaño máximo es cero`
  - `CA-06 la aplicación no arranca si falta la zona horaria`
  - `CA-06 la aplicación no arranca si falta un valor`
  - `CA-06 la aplicación no arranca si hay un nombre desconocido`
  - `CA-06 la aplicación no arranca si la duración máxima es cero`
  - `CA-06 la aplicación no arranca si la duración mínima es cero`
  - `CA-06 la aplicación no arranca si la mínima supera la máxima`
  - `CA-06 la aplicación no arranca si la zona horaria no existe`
  - `CA-06 la aplicación no arranca si una cifra es negativa`
  - `CA-06 la aplicación no arranca si una cifra es texto`
  - `CA-06 la aplicación no arranca si una cifra no es entera`
  - `CA-06 los campos faltantes van antes que formatos y reglas, en su orden`
  - `CA-06 los formatos van antes que las reglas y las reglas antes que el cruce`
  - `CA-06 no daña una ñ partida entre dos trozos`
  - `CA-06 rechaza 0 o 2.5 asistentes`
  - `CA-06 rechaza asistentes con decimales, booleanos, listas u objetos`
  - `CA-06 rechaza correos con espacios al principio, al final o en el dominio, y con dos @ separadas`
  - `CA-06 rechaza correos sin punto en el dominio, con dos @ o con espacios`
  - `CA-06 rechaza la reserva si falta cualquiera de los seis datos`
  - `CA-06 rechaza tipos incorrectos sin convertirlos`
  - `CA-06 rechaza un correo sin dominio o sin @`
  - `CA-06 rechaza un correo sin nada antes de la @`
  - `CA-06 rechaza un envío vacío o que no es un conjunto de campos`
  - `CA-06 rechaza un JSON roto`
  - `CA-06 rechaza un nombre, un correo o unos asistentes por encima del límite`
  - `CA-06 rechaza un número negativo de asistentes`
  - `CA-06 responde 404 con salas 0, -1, abc y 1abc`
  - `CA-06 responde 404 si la sala no existe`
  - `CA-06 responde 413 a un envío grande por trozos y sin Content-Length`
  - `CA-06 responde 413 si el envío supera los 10240 bytes`
  - `CA-06 un campo vacío, con solo espacios o null cuenta como faltante`
- Salida de `npm test` (pega las últimas líneas):

```text
ℹ tests 89
ℹ suites 0
ℹ pass 89
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 470.4802
```
- Si una parte no es código (plan de pruebas, documentación): enlace al archivo y cómo lo comprobaste contra el código. No aplica: la entrega es código con sus pruebas.
- Workflow «Pruebas» en GitHub Actions (Node 22): quedó en verde en el commit `2c10cdd`: https://github.com/LRMGames/CursoIA/actions/runs/50962316275

## Revisión

- Algo que Claude propuso y rechazaste o corregiste, y por qué: Claude propuso una tabla de límites de tamaño; la acepté, pero pedí que los valores no estuvieran quemados en el código, sino en un archivo que sea la fuente de esa información (`data/limites.json`).
- Otras correcciones que le hice a la IA sobre cómo usarla:
  - En la especificación decidió preguntas por su cuenta: le exigí preguntarme una por una, con su recomendación, y decidir yo.
  - Le pedí ser más específica en las preguntas (no quedaba claro si las horas eran de la mañana o de la tarde) y explicarme el contexto de la aplicación antes de responder.
  - Cuestioné si los códigos HTTP que proponía eran los correctos, y no solo los que ya usaba el proyecto.
  - Le pedí tratar el proyecto con el rigor de uno que va a producción, sobre todo en seguridad.
  - No me quedé con sus primeras pruebas: pedí que otro agente las revisara y otro las corrigiera.
  - Le pedí cuidar qué modelo usa cada agente, para no gastar Opus en tareas mecánicas.
  - No quise trabajar en main: pedí una rama aparte, la preparación del entorno en el primer commit y commits detallados.
  - Para implementar, definí el proceso: un programador principal y revisores especializados de solo lectura en paralelo, y corregir solo cuando todos terminaran.
- Revisión de seguridad: ¿tu cambio expone datos de personas o secretos? ¿Cómo lo comprobaste? Las respuestas no devuelven nombre ni correo (prueba CA-01 y revisión del agente de seguridad), y las pruebas usan datos inventados. Para producción faltan usuarios y HTTPS, y otra página web abierta en el mismo equipo podría intentar crear reservas.

## Qué aprendí

Aprendí que, antes incluso de la parte exploratoria, debo definir las skills y los agentes mínimos para esas fases, aunque lo ideal sería tener ya un stack de skills y agentes. Además, la IA puede contestar preguntas aunque yo le indique que las contestaría yo en la entrevista.
