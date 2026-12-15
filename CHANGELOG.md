# Registro de modificaciones
## 2026-12-14: mejoras documentales y revisión de seguridad

**Autor:** Jose Luis Chanahuano (JoseLuisCh)

**Rama:** `aporte-JoseLuisCh`

### Modificaciones realizadas

| Archivo | Cambio realizado | Commit |
|---|---|---|
| `evidencias/diagnostico.log`, `ejecucion.log` y `pruebas.log` | Incorporación de los comandos asociados a las salidas de consola, conservando los resultados originales. | `ff30c5c` |
| `README.md` | Corrección de las instrucciones de clonación y diferenciación entre los resultados iniciales y finales del laboratorio. | `f1da5ab` |
| `docs/INFORME.md` | Precisión sobre la generación, autenticación y limitaciones de las credenciales RPC. | `7f6024c` |
| `docs/INFORME.md` | Incorporación del análisis de seguridad de la cadena de suministro de software, considerando las vulnerabilidades detectadas mediante `npm audit`. | `a6b88e4` |
| `docs/INFORME.md` | Precisión del alcance de la comprobación U03 y recomendaciones complementarias para la actualización segura de V1 a V2. | `edcd5c8` |

### Alcance de las modificaciones

Las contribuciones son exclusivamente documentales. No se modificaron las funciones JavaScript, los contratos Solidity, las firmas de funciones, las variables de almacenamiento, los modificadores, la herencia, los datos, las pruebas ni las versiones de las dependencias.

Se conservaron los archivos JSON de evidencia de la ejecución original.

---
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

## 2026-12-14: revisión final

- `evidencias/*.log`: se añade al inicio la línea del comando ejecutado. Los resultados no cambian.
- `evidencias/SHA256SUMS.txt`: hashes de las cuatro evidencias JSON, para verificar que no se modificaron.
- `docs/INFORME.md`: identificador de entrega, terminología ("productor del bloque" en lugar de "minero") y nueva sección "Relación con el caso Nomad".
- `README.md`: instrucciones para verificar la integridad de las evidencias.
- `.gitattributes`: evita la conversión de fin de línea en `evidencias/`, que hacía fallar la verificación de hashes en Windows.
- `docs/INFORME.md` y `docs/REFERENCIAS.md`: fuentes del caso Nomad, corrección de la fila sobre transacciones copiadas y sustitución de una cifra de direcciones sin fuente.

