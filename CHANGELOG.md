# Registro de modificaciones

## 2026-12-14: entrega de la semana 2

Línea base comprobada antes de modificar: `npm ci --ignore-scripts`, diagnóstico correcto, 8/8 pruebas base y 6/40 comprobaciones del caso (34 pendientes), como indica `docs/VERIFICACION.md`.

### Código (siete tareas)

| Archivo | Cambio |
|---|---|
| `src/actividad.mjs` | Tarea 1 `analizarRiesgos`, tarea 2 `autorizarRPC` y tarea 3 `validarDependencia` |
| `contracts/ReglasOperativas.sol` | Tarea 4: `ReferenciaVacia`, `CantidadCero`, `LimiteUnitarioExcedido` |
| `contracts/RegistroV1.sol` | Tarea 5 `registrar` (validación, unicidad, límite diario, extensión V2, escrituras y evento); tarea 6 `_authorizeUpgrade` (rol ACTUALIZADOR y pausa) |
| `contracts/RegistroV2.sol` | Tarea 7 `_comprobarLimiteExtra` (`ConfiguracionV2Pendiente`, `LimiteGlobalExcedido`) |

No se modificaron firmas, variables, orden del almacenamiento, modificadores, herencia, datos ni pruebas.

### Documentación y evidencias

- `docs/INFORME.md`: informe completo (arquitectura, decisiones, evidencias, matriz, procedimiento de cambio, reflexión y recomendación).
- `evidencias/`: `resultados.json`, `almacenamiento.json`, `demostracion.json` y `recibos.json` de una misma ejecución, además de `diagnostico.log`, `ejecucion.log` y `pruebas.log`.
- `README.md`: sección «Entrega» con los resultados y los comandos de reproducción.

### Resultado

Diagnóstico correcto; grupos red 4/4, rpc 8/8, dependencias 6/6, contrato 13/13 y actualizacion 9/9; **40/40** comprobaciones del caso y **48/48** pruebas automáticas.

## 2026-12-15: revisión final

- `evidencias/*.log`: se añade al inicio la línea del comando ejecutado. Los resultados no cambian.
- `evidencias/SHA256SUMS.txt`: hashes de las cuatro evidencias JSON, para verificar que no se modificaron.
- `docs/INFORME.md`: identificador de entrega, terminología ("productor del bloque" en lugar de "minero") y nueva sección "Relación con el caso Nomad".
- `README.md`: instrucciones para verificar la integridad de las evidencias.

