# Informe de la práctica de la semana 2: CacaoAndes

Autor o integrantes: Leonardo Andres Carrio Campoverde (leonardo-3003), Jose Luis Chanahuano Azogue (JoseLuisCh), Denis Fernando Llamuca Melena (Monkyfernando15)
Fecha: 14 de diciembre de 2026
Versión de Node.js: 24.22.3 (Hardhat 3.0.9, ethers 6.15.0, solc 0.8.30, OpenZeppelin 5.4.0)
Identificador de entrega o commit: ver `git log` del repositorio `leonardo-3003/semana2-seguridad-blockchain` (implementación en el commit «Completar las siete tareas, evidencias e informe»; correcciones posteriores registradas en `CHANGELOG.md`)

Resultado verificado: diagnóstico correcto, **40/40 comprobaciones del caso** y **48/48 pruebas automáticas** (`evidencias/ejecucion.log`, `evidencias/pruebas.log`).

---

## Arquitectura y alcance

**Participantes.** Productor, cooperativa, transportista y exportador comparten un registro de autorizaciones de despacho expresadas en sacos. El piloto asigna cuatro funciones a cuentas distintas: administrador (configuración y roles), operador (registra), seguridad (pausa y reanuda) y actualizador (cambia la implementación). Una quinta cuenta externa comprueba que conocer la dirección del contrato no concede permisos.

**Componentes y límites de confianza.**

| Capa | Componente | Qué es real en el laboratorio | Qué es un supuesto |
|---|---|---|---|
| Red | `analizarRiesgos` sobre `datos/escenarios.json` | El cálculo de indicadores | Propietario de cada identidad, proveedor de cada par y confirmaciones: datos de entrada no verificados |
| Interfaz | Pasarela HTTP local (`src/pasarela.mjs`) + `autorizarRPC` | Peticiones HTTP reales a la EVM local, 401/403/413/429 | TLS, identidad empresarial del cliente, limitación distribuida |
| Dependencias | `validarDependencia` | Reglas de dominio, nonce, vigencia y fuentes | `pruebaValida` es un atributo preparado; el nonce no se persiste |
| Ejecución | EVM Hardhat en memoria (chainId 31337) | Bytecode, gas, recibos, logs, almacenamiento, proxy ERC‑1967/UUPS | Consenso entre organizaciones, finalidad, independencia de nodos |
| Gobierno | `AccessControl` + `Pausable` | Separación de cuatro cuentas | Multifirma, timelock, identidad real de cada responsable |

**Continuidad con la semana 1.** Se conserva el principio de que un registro firmado e íntegro permite trazabilidad. Esta entrega añade que la integridad del historial no basta: una operación correctamente firmada puede violar la política empresarial si la interfaz, los permisos o las dependencias la admiten. Por eso los controles se colocan en las capas que rodean al registro (red, RPC, entradas externas) y en la lógica que modifica su estado (roles, pausa, límites, actualización).

---

## Aplicación de las siete tareas

| Tarea | Requisito | Implementación | Comprobaciones relacionadas |
|---|---|---|---|
| 1 | Riesgos por recurso, identidad, pares y confirmación | `src/actividad.mjs` `analizarRiesgos`: agrupa `peso` por `operador` en un `Map` antes de comparar con la mitad (`p*2 > total`, estricto y sin decimales); solo si `modelo === 'PoW'` y `total > 0`. Identidades concentradas: >1 validador y un único operador. Pares: <2 proveedores distintos. Confirmación: observadas < requeridas. Devuelve los códigos ordenados. | R01 a R04 |
| 2 | Credencial, origen y métodos | `autorizarRPC`: compara `Bearer ${token}` con `timingSafeEqual` tras verificar igual longitud (401); luego origen exacto (403); luego método en lista blanca (403); si todo cumple, 200. | P01 a P04 y H01 a H04 |
| 3 | Dependencias y vigencia | `validarDependencia`: dominio igual y `pruebaValida === true`; `nonce` entero seguro > `ultimoNonce`; `edadSegundos` entero seguro en `[0, maxEdad]`; `fuentes` arreglo sin repetidos, con ≥2 elementos, todos en la lista permitida. | D01 a D06 |
| 4 | Validación elemental de operaciones | `ReglasOperativas.validarOperacion`: `ReferenciaVacia` → `CantidadCero` → `LimiteUnitarioExcedido` (`cantidad > limite`, por lo que el valor exacto se acepta). | C04 a C07 |
| 5 | Registro, unicidad, límite diario y eventos | `RegistroV1.registrar` (mantiene `onlyRole(OPERADOR) whenNotPaused`): biblioteca → `ReferenciaRepetida` → `dia = block.timestamp / 1 days` → `LimiteDiarioExcedido` → `_comprobarLimiteExtra` → escrituras (referencia, total, día) → `OperacionRegistrada`. Patrón *checks‑effects‑events*. | C01 a C13 |
| 6 | Actualización con rol y pausa | `_authorizeUpgrade`: `_checkRole(ACTUALIZADOR)` y después `_requirePaused()`. No se toca la herencia UUPS ni el slot. | U02 a U04 |
| 7 | Límite global y configuración segura | `RegistroV2._comprobarLimiteExtra`: `ConfiguracionV2Pendiente` si `limiteGlobal == 0` (falla cerrado) y `LimiteGlobalExcedido` si `totalProcesado + cantidad > limiteGlobal`. `limiteGlobal` queda al final (slot 5). | U05 a U09 |

---

## Registro de decisiones

| Decisión | Alternativa | Justificación | Riesgo o limitación |
|---|---|---|---|
| **Indicadores de red y confirmaciones.** Agrupar el peso por operador antes de calcular la mayoría; aplicar el umbral >50 % solo a PoW; “mitad exacta” no es mayoría. | Contar identidades o nodos; aplicar el mismo umbral a cualquier red. | En el escenario elevado ninguna identidad supera el 50 % (30, 25, 45), pero el operador A suma 55 %. Contar cuentas oculta la concentración (base de un ataque Sybil). En PoS o BFT permisionado los umbrales son de participación (stake) o ≥1/3 de validadores, no de cómputo. | Los propietarios y proveedores son declarados; una lista vacía (escenario mitigado) solo indica que no se detectaron esos cuatro patrones, no que la red sea segura. |
| **Métodos permitidos y autenticación RPC.** Credencial Bearer en tiempo constante → origen → lista blanca de lectura (`eth_chainId`, `eth_blockNumber`, `eth_call`, `eth_getTransactionReceipt`); escuchar en `127.0.0.1`; cuerpo ≤2048 B; ≤8 solicitudes por sesión; sin lotes. | Lista negra de métodos peligrosos; validar solo el origen; exponer `0.0.0.0` detrás de un firewall. | El inventario recibido exponía `admin_peers`, `personal_unlockAccount` y `eth_sendTransaction` en todas las interfaces sin autenticación ni límites. Una lista blanca falla cerrado ante métodos nuevos. El encabezado `Origin` lo fija el cliente y solo protege frente a navegadores; la credencial identifica al consumidor. El orden 401 → 403 evita revelar la política a quien no se ha autenticado. | Token generado aleatoriamente al iniciar la pasarela, compartido y fijo durante su funcionamiento, sin mecanismos de rotación durante la sesión, revocación individual ni autenticación empresarial. La comunicación no implementa TLS y el límite de solicitudes no es distribuido. Las escrituras deben ir por un canal firmado distinto, no por esta interfaz. |
| **Verificación y conservación de datos externos.** Rechazar dominio distinto, prueba ausente, nonce ≤ último, edad fuera de rango, fuentes repetidas o desconocidas, y tipos no enteros. | Aceptar si la mayoría de campos son válidos; deduplicar fuentes en silencio. | Cada control corta un ataque distinto: dominio (mensajes de otra red), nonce (repetición), edad (datos viejos), fuentes distintas (una sola fuente con dos nombres). Rechazar repetidos en lugar de deduplicar deja rastro de la anomalía. | `pruebaValida` no es verificación criptográfica y el nonce no se persiste: dos procesos podrían aceptar el mismo mensaje. Nombres distintos no prueban independencia. Ver “Garantías faltantes” más abajo. |
| **Roles y responsabilidad administrativa.** Cuatro roles en cuentas distintas (el inicializador rechaza coincidencias); seguridad pausa sin poder registrar; el operador no puede pausar ni actualizar. | Un único `owner` (Ownable). | Separar funciones limita el impacto de comprometer una clave: el operador comprometido puede registrar dentro de los límites pero no cambiar el código. C03 y C12 lo demuestran. | `DEFAULT_ADMIN_ROLE` puede otorgarse a sí mismo cualquier rol (incluido ACTUALIZADOR), por lo que la separación es operativa, no criptográfica. |
| **Límites por operación, día y acumulado global.** Unitario 800, diario 1.400 por día UTC (`block.timestamp / 1 days`), global 2.000 en V2; comparaciones `<=` (frontera aceptada). | Ventana móvil de 24 h; límites fuera de la cadena. | Los límites en el contrato se aplican aunque la aplicación o la RPC fallen. El día calendario es barato y determinista. | Con días calendario, un operador puede registrar 1.400 a las 23:59 y 1.400 a las 00:00 (2.800 en dos minutos); el global de V2 lo acota. `block.timestamp` lo propone el productor del bloque (desvío de segundos). |
| **Procedimiento de actualización.** UUPS con `_authorizeUpgrade` = rol ACTUALIZADOR + pausa previa; V2 añade variables solo al final; `initializeV2` (admin, en pausa, `reinitializer(2)`, global ≥ acumulado); V2 sin configurar falla cerrado. | Transparent proxy; actualizar sin pausa; configurar V2 en la misma llamada `upgradeToAndCall`. | La pausa crea una ventana sin operaciones para verificar el estado; el fallo cerrado impide operar con V2 sin límite global. Separar la configuración (admin) del cambio de código (actualizador) exige la participación de dos cuentas. | Sin timelock ni multifirma; el layout se compara solo para las variables del caso; el `reinitializer(2)` impide reconfigurar, por lo que un valor erróneo exigiría una V3. |

---

## Evidencias

Todos los archivos de `evidencias/` provienen de la misma ejecución de `node scripts/ejecutar.mjs` (14/12/2026, 15:19). Las direcciones y hashes cambian entre ejecuciones; el gas es determinista para el mismo código.

| Requisito | Comando o prueba | Esperado | Obtenido | Archivo y lectura del resultado |
|---|---|---|---|---|
| Consulta y transacción | C01, C02, H04 | La consulta `view`/`eth_call` no crea bloque ni modifica storage; la transacción sí, con evento y gas | C02: `eth_blockNumber` igual antes y después. C01: status 1, gas 105 537, evento `OperacionRegistrada` | `resultados.json` (C01 `evidencia`); `recibos.json` «registro V1 primera»: bloque 4, 1 log, `data` = 600, acumulado 600, día 0x5102 |
| Reversión con gas y sin logs | C09 y demostración | Recibo status 0, gas > 0, logs vacíos, acumulado sin cambio | «rechazo del exceso diario»: bloque 6, status 0, gas 40 422, 0 logs; total se mantiene en 1 300 | `recibos.json`; `demostracion.json` `antesActualizacion.total = 1300` |
| Acceso sin rol y pausa | C03, C11, C12, U09 | Externo → `AccessControlUnauthorizedAccount`; operador en pausa → `EnforcedPause`; operador no puede pausar | C03: status 0, gas 29 459, 0 logs. C11/C12/U09 OK | `resultados.json` (C03 `evidencia`) |
| Fronteras unitarias y diarias | C04–C07, C10, U09 | 0 y referencia vacía rechazadas; 801 rechazada; 800 aceptada; 800+600=1 400 aceptado; +1 rechazado | OK en V1 y en V2 | `resultados.json` |
| RPC autorizado y rechazado | P01–P04, H01–H03 | 200 con credencial, origen y método válidos; 401 credencial; 403 origen y métodos admin/escritura; 429 al superar la sesión | H01 devuelve chainId 31337; H02 401; H03 200, 200, 429 | `resultados.json`; `ejecucion.log` |
| Dependencia no admitida | D02–D06 | `false` para prueba ausente, otra red, nonce 10, edad 61, fuentes `[A,A]` y `[A,desconocida]` | OK; D01 positivo con nonce 11, edad 10, fuentes A y B | `resultados.json` |
| Preservación del storage y roles | U01, U03 | Prefijo idéntico (slots 0–4) y `limiteGlobal` en slot 5; misma dirección y código del proxy; cambia el slot de implementación; roles y referencias intactos | Slots 0–2 = 0x514 (1 300), 0x320 (800), 0x578 (1 400) antes y después; slot 5 pasa de 0 a 0x7d0 (2 000); implementación `…53b1aaba…` → `…945130f5…`; proxy `0xb7A0…8D85` en ambos | `almacenamiento.json`; `demostracion.json` `antesActualizacion`/`despuesActualizacion`; `resultados.json` U03 |
| Frontera global exacta | U06–U08 y demostración | Nuevo día: 800 rechazada (2 100), 600 aceptada (1 900), 100 aceptada (2 000), +1 rechazada | Bloque 12 status 0 (44 877 gas); bloque 13 status 1, acumulado 0x76c = 1 900; bloque 14 status 1, 0x7d0 = 2 000; bloque 15 status 0 | `recibos.json`; `demostracion.json` `final.total = 2000` |

**Lectura de los recibos.** Las tres reversiones (bloques 6, 12 y 15) fueron *incluidas*: tienen hash, bloque y gas consumido, pero `logs: []` y el total no cambia. Esto distingue tres cosas que a veces se confunden: la **simulación previa** (`staticCall`/`eth_call`), que identifica el error por nombre sin crear bloque; la **transacción revertida**, que paga gas y deja un recibo de fallo; y la **transacción aceptada**, que modifica el estado y deja logs. Un mensaje de consola no basta: la evidencia es la combinación de estado anterior, estado posterior, `status`, `gasUsed` y `logs`. El evento del día 0x5103 (bloques 13 y 14) frente a 0x5102 (bloques 4 y 5) muestra el cambio de día UTC que reinicia el criterio diario.

**Aislamiento.** Las 40 comprobaciones se ejecutan cada una dentro de `evm_snapshot`/`evm_revert`; los recibos de `demostracion.json` son de un recorrido posterior sin retrocesos, por eso sus bloques son consecutivos (4–15; el bloque 11 es el `evm_mine` del cambio de día).

### Una prueba positiva y una negativa por capa

| Capa | Positiva | Negativa | Qué respalda |
|---|---|---|---|
| Red | R02: escenario distribuido → `[]` | R01: cuatro indicadores; R04: 50/50 no es mayoría | Agrupar por operador y no confundir “sin indicadores” con “seguro” |
| RPC | H01: `eth_chainId` → 31337 | P04: `admin_peers`, `personal_unlockAccount`, `eth_sendTransaction` → 403; H02 → 401 | La interfaz solo lee y exige credencial |
| Dependencias | D01: mensaje válido → `true` | D04: nonce repetido → `false` | La entrada externa no se acepta por coincidencia parcial |
| Contrato V1 | C07: 800 exactos aceptados | C08: referencia repetida → `ReferenciaRepetida`, status 0 | Las reglas se aplican antes de escribir y los límites incluyen la frontera |
| Actualización V2 | U07: 600 en día nuevo → total 1 900 | U02: operador → `AccessControlUnauthorizedAccount`; actualizador sin pausa → `ExpectedPause` | El cambio exige rol y pausa, conserva estado y añade el control global |

### Matriz de requisitos, pruebas y evidencias

| Requisito del reto | Tarea | Comprobaciones | Prueba automática | Evidencia |
|---|---|---|---|---|
| Analizar concentración, identidades, pares y confirmaciones | 1 | R01–R04 | `test/actividad.test.mjs` | `resultados.json` |
| Restringir RPC: credencial, origen, lectura, cuerpo, sesión | 2 | P01–P04, H01–H04 | `test/base.test.mjs` B01–B08 + actividad | `resultados.json`, `ejecucion.log` |
| Validar dominio, nonce, vigencia y fuentes | 3 | D01–D06 | actividad | `resultados.json` |
| Validar referencia, cero y límite unitario | 4 | C04–C07 | actividad | `resultados.json` |
| Registro único, límite diario, evento, roles y pausa | 5 | C01–C13 | actividad | `resultados.json`, `recibos.json` |
| Actualización con rol y pausa, conservación del estado | 6 | U01–U04 | actividad | `almacenamiento.json`, `demostracion.json` |
| Límite global, fallo cerrado y regresión en V2 | 7 | U05–U09 | actividad | `recibos.json`, `demostracion.json` |

---

## Procedimiento de cambio

| Paso | Responsable | Acción | Evidencia que permite avanzar | Condición para detener |
|---|---|---|---|---|
| 1. Propuesta | Equipo técnico | Publicar el código de V2, el diff respecto a V1 y `package-lock.json` | Commit identificado, compilación reproducible con solc 0.8.30 | Dependencias no fijadas o diferencias no explicadas |
| 2. Revisión | Seguridad + revisor independiente | Revisión de código y dependencias; `node scripts/diagnostico.mjs`; comparación de almacenamiento | `almacenamiento.json` con `compatible: true`, variables nuevas solo al final; 48/48 pruebas | Cualquier cambio de etiqueta, slot, offset o tipo del prefijo; una prueba fallida |
| 3. Aprobación | Comité del consorcio | Aprobar dirección de implementación, valor de `limiteGlobal` y ventana de mantenimiento | Acta con el hash del bytecode desplegado | Falta de quórum o desacuerdo sobre el límite |
| 4. Pausa | Seguridad (`pausar`) | Detener registros | Recibo status 1 con evento `Paused`; `paused() == true` | — |
| 5. Instantánea | Seguridad | Registrar estado antes: total, límites, slots 0–5, slot de implementación, roles, referencias de muestra | `demostracion.json.antesActualizacion` | — |
| 6. Actualización | Actualizador (`upgradeToAndCall(V2, 0x)`) | Cambiar implementación | Evento `Upgraded(V2)`; slot ERC‑1967 = V2; misma dirección y código del proxy | Recibo status 0, o slot distinto de la implementación aprobada |
| 7. Configuración | Administrador (`initializeV2(2000)`) | Fijar el límite global (≥ acumulado) | Evento `Initialized(2)`; slot 5 = 2 000 | `ConfiguracionInvalida` o valor distinto del aprobado |
| 8. Verificación | Seguridad + operador | Comparar estado después contra la instantánea; `eth_call` de `version()`, roles y referencias; regresión en una copia (fork) | Total, límites, roles y referencias idénticos; `version() == "V2"` | Cualquier diferencia: **mantener la pausa** |
| 9. Reanudación | Seguridad (`reanudar`) | Reabrir el registro | Evento `Unpaused`; primera operación legítima con status 1 | — |

**Por qué se separan los pasos 6 y 7.** `upgradeToAndCall` permitiría configurar en la misma transacción, pero `initializeV2` exige `DEFAULT_ADMIN_ROLE`, que el actualizador no tiene. Mientras tanto, V2 falla cerrado (`ConfiguracionV2Pendiente`, U05): aunque alguien reanudara antes de configurar, ninguna operación se aceptaría.

**Sustitución posterior o reversión.** Volver a V1 no es automáticamente seguro: V1 ignora el slot 5 y eliminaría el control global sin borrar el dato, y `reinitializer(2)` ya consumido impide reconfigurar V2 con otro valor. Una corrección debería desplegarse como V3 que conserve el prefijo completo (slots 0–5), con su propio `reinitializer(3)` y la misma revisión de los pasos 1–9. Antes de cualquier cambio de implementación hay que revisar también los almacenamientos *namespaced* de OpenZeppelin (ERC‑7201), que la comparación preparada no cubre.

---

## Reflexión crítica

1. **Mayoría PoW y número de cuentas.** El PoW asigna influencia por cómputo, no por identidad. En el escenario elevado hay tres identidades de poder y ninguna supera el 50 %, pero dos pertenecen a A y suman 55 %. Contar cuentas invierte el error: crear identidades es gratis (Sybil), y lo que importa es el recurso escaso que controla cada *operador*. En PoS el recurso es el stake, y en una red permisionada BFT la seguridad depende de que menos de un tercio de validadores falle; por eso R03 no aplica el indicador fuera de PoW.

2. **Sybil, eclipse y reorganizaciones.** El escenario elevado combina tres condiciones: (a) un operador controla todos los validadores bajo identidades distintas, lo que favorece Sybil; (b) todos los pares dependen del mismo proveedor, de modo que ese proveedor podría aislar el nodo y entregarle una vista parcial (eclipse); (c) con 1 de 3 confirmaciones y un operador mayoritario, una decisión tomada sobre ese bloque podría quedar en una historia reorganizada. Los datos **no** demuestran que haya ocurrido ningún ataque: los propietarios y proveedores son declaraciones. Comprobar independencia real exigiría registros mercantiles o KYC de los operadores, ASN o proveedor verificables de cada par, distribución geográfica y jurisdiccional, y claves de validador custodiadas en HSM distintos.

3. **Credencial RPC frente a origen.** La credencial permite autenticar la solicitud mediante la posesión del token, aunque el laboratorio no implementa mecanismos de identificación ni revocación individual del consumidor; comparada en tiempo constante, no revela por temporización cuántos caracteres coinciden. El encabezado `Origin` solo lo respeta un navegador: `curl` o un servidor pueden falsificarlo, por eso P03 se evalúa *después* de la credencial y nunca la sustituye. Ninguna de las dos protege el canal (falta TLS), ni evita el abuso de un consumidor legítimo (para eso están los límites de cuerpo y sesión) ni impide escrituras si se publicaran métodos de escritura (para eso está la lista blanca).

4. **`pruebaValida` y nombres de fuentes.** Falta la verificación criptográfica de origen (firma de un comité de oráculos, prueba de Merkle o de cliente ligero contra una cabecera finalizada), la persistencia atómica del nonce y la vinculación con la ejecución. En una arquitectura real, un relé o servicio de oráculo produciría la prueba; un contrato verificador (o el propio registro) la comprobaría y guardaría `ultimoNonce[redOrigen]` en storage, actualizándolo en la *misma transacción* que la operación autorizada, de modo que la repetición revierta en la cadena y no dependa del proceso Node. Dos fuentes con nombres distintos pueden ser el mismo proveedor; la independencia debe acreditarse con claves distintas y responsables conocidos. Aun así, el contrato limita el daño de una dependencia comprometida: incluso un dato aceptado no puede superar 800 por operación, 1 400 por día ni 2 000 en total.

5. **`view` frente a transacción revertida.** Una consulta `view` se ejecuta con `eth_call` en el nodo consultado: no se firma, no entra en un bloque y no paga gas (C02, H04). Una transacción enviada se incluye en un bloque aunque revierta: el productor del bloque ejecutó el código hasta el `revert`, por lo que se cobra el gas consumido (40 422 en el bloque 6), pero la EVM descarta sus escrituras y sus logs. Por eso C09 comprueba además que la referencia rechazada siga en `false`.

6. **Qué conservar además de la dirección.** Conservar la dirección del proxy solo garantiza que los integradores sigan apuntando al mismo lugar. Hay que conservar también el *significado* de cada slot (prefijo 0–4 con mismo tipo y offset), los valores (1 300, 800, 1 400), los mapeos de días y referencias (`BASE-1` sigue en `true`), los roles (operador y actualizador siguen asignados), el estado de pausa y el bytecode del proxy (U03 compara `eth_getCode`). Lo que sí debe cambiar es el slot ERC‑1967 de implementación.

   **Alcance de la verificación y controles complementarios.** La comprobación U03 verifica explícitamente la conservación de los roles de operador y actualizador, la referencia `BASE-1`, el acumulado diario, los límites operativos, la dirección y el bytecode del proxy. Sin embargo, esta comprobación no valida de manera exhaustiva todos los roles ni todas las referencias registradas.

   Para una implementación empresarial, se recomienda complementar el procedimiento de actualización con una comparación del estado anterior y posterior que incluya los cuatro roles, las referencias de las operaciones registradas, los acumulados diarios y globales, y la configuración administrativa. Asimismo, se deberá verificar que no existan permisos adicionales no autorizados y que el contrato permanezca pausado hasta completar satisfactoriamente las verificaciones.

   Cualquier inconsistencia deberá impedir la reanudación de las operaciones hasta que sea analizada y resuelta por los responsables del cambio.


7. **Poder del administrador.** `DEFAULT_ADMIN_ROLE` puede conceder o revocar cualquier rol, incluido el suyo, y configurar V2. Una sola clave comprometida podría otorgarse ACTUALIZADOR, pedir la pausa a SEGURIDAD o retirarle el rol, y desplegar una implementación arbitraria. Una multifirma (por ejemplo, 3 de 4 organizaciones) convierte la decisión en plural; un timelock (por ejemplo, 48 h) hace visible el cambio programado y da tiempo a que seguridad pause o a que los participantes salgan. Cuatro cuentas de desarrollo en una misma máquina no equivalen a un gobierno institucional independiente.

8. **48 pruebas no son una auditoría.** Las pruebas comprueban los casos previstos con datos preparados en una EVM de un solo proceso. No cubren análisis estático o fuzzing, invariantes bajo secuencias arbitrarias, el almacenamiento interno de OpenZeppelin, la infraestructura real (nodos, TLS, custodia de claves), los procesos de gobierno ni ataques económicos. Demuestran que las reglas implementadas funcionan, no que no falten reglas.

---
## Seguridad de la cadena de suministro de software

Como control complementario de seguridad, se ejecutó una auditoría de las dependencias del proyecto mediante el comando `npm audit`, identificando nueve vulnerabilidades: una de severidad baja, una moderada y siete altas.

Entre las dependencias afectadas se identificó el paquete `zod`, relacionado con `@nomicfoundation/hardhat-zod-utils`. La herramienta propone una actualización forzada a Hardhat 3.25.0, versión que se encuentra fuera del rango establecido en las dependencias del proyecto.

| Control aplicado | Justificación |
|---|---|
| Instalación mediante `npm ci --ignore-scripts` | Mantiene las versiones fijadas y evita la ejecución automática de scripts de instalación de terceros. |
| Conservación de `package-lock.json` | Facilita la reproducibilidad y el control de las versiones de las dependencias directas y transitivas. |
| Ejecución de `npm audit` | Permite identificar vulnerabilidades conocidas sin aplicar correcciones automáticas. |
| Control de actualizaciones | Evita introducir versiones no evaluadas que puedan afectar la compilación, ejecución o compatibilidad del laboratorio. |
| Pruebas de regresión | Permiten verificar que las reglas de seguridad implementadas continúan funcionando después de cualquier actualización autorizada. |

**Decisión técnica:** conservar las versiones establecidas para el laboratorio académico y no ejecutar `npm audit fix --force`, debido al riesgo de introducir incompatibilidades. Esta decisión mantiene la reproducibilidad del ejercicio, pero no elimina las vulnerabilidades identificadas.

Las 40/40 comprobaciones del caso y las 48/48 pruebas automáticas satisfactorias demuestran el cumplimiento de los escenarios evaluados; sin embargo, no garantizan la ausencia de vulnerabilidades en la cadena de suministro de software.

Para una eventual implementación empresarial, se recomienda identificar las vulnerabilidades y sus rutas de dependencia, evaluar su aplicabilidad al entorno, establecer responsables y plazos de remediación, probar las actualizaciones en un ambiente aislado y aprobar su incorporación únicamente después de superar las pruebas de regresión correspondientes.

Las vulnerabilidades de severidad alta deberán ser evaluadas y tratadas antes de autorizar un despliegue productivo.

---


## Relación con el caso Nomad

En agosto de 2022, el puente Nomad perdió más de USD 186 millones (Coinbase, 2022) sin que fallaran el consenso ni la criptografía. Una actualización del contrato `Replica` preaprobó la raíz nula, y como un mensaje sin prueba tenía esa misma raíz por defecto, se aceptaron retiros no demostrados. Cientos de billeteras participaron copiando transacciones anteriores y cambiando la dirección de destino (Halborn, 2022). El piloto aplica, a escala de laboratorio, los controles que faltaron:

| Falla en Nomad | Control en CacaoAndes | Evidencia |
|---|---|---|
| Un valor por defecto se trató como autorizado | Fallo cerrado: V2 sin configurar rechaza (`ConfiguracionV2Pendiente`); `pruebaValida` debe ser `true` exacto | U05, D02 |
| La actualización cambió la validación sin pausa ni verificación posterior | Actualizar exige rol ACTUALIZADOR y pausa previa; el estado se compara antes y después | U02, U03 |
| Sin límites, un defecto vació el puente | Límites unitario (800), diario (1.400) y global (2.000) dentro del contrato | C06, C09, U08 |
| Cualquier cuenta podía copiar la transacción y cambiar la dirección de destino | Solo el rol OPERADOR registra: la misma llamada desde otra cuenta se rechaza. Las referencias únicas y el nonce evitan repeticiones exactas, pero por sí solos no habrían detenido estas copias modificadas | C03 (C08 y D04 para repeticiones exactas) |
| El monitoreo vigilaba el compromiso de la clave del actualizador (*Updater*), no los errores del contrato (Nomad, 2022) | Pausa a cargo de un rol de seguridad separado; falta un monitor automático de comportamiento (ver mejoras) | C11, C12 |

Lección: un error de lógica no debe poder convertirse en una pérdida ilimitada. Los límites acotan el daño aunque una validación falle, y la pausa permite contener el incidente mientras se investiga.

Las fuentes completas están en `docs/REFERENCIAS.md`.

---

## Recomendación y mejoras

**Decisión: continuar como piloto, con ajustes; no aprobar todavía la operación empresarial.**

*Resultados técnicos demostrados:* las reglas de cantidad, unicidad, límites diario y global, roles, pausa y actualización funcionan y se conservan después del cambio de versión (40/40, 48/48, recibos de la demostración). La interfaz RPC objetivo bloquea métodos administrativos y de escritura y exige credencial.

*Supuestos organizacionales pendientes* (no demostrados por el laboratorio): identidad e independencia de los cuatro operadores, consenso distribuido real, origen verificable de los datos externos y un gobierno plural del administrador y del actualizador.

| Mejora | Evidencia que la motiva | Responsable | Riesgo que reduce |
|---|---|---|---|
| **1. Gobierno plural del cambio:** asignar `DEFAULT_ADMIN_ROLE` y `ACTUALIZADOR` a una multifirma (≥3 de 4 organizaciones) detrás de un `TimelockController` de 48 h; seguridad conserva la pausa inmediata. | El procedimiento demostrado (recibos «pausa», «upgrade V2», «configuración V2») depende de cuentas individuales; el administrador puede reasignar cualquier rol. | Comité del consorcio (aprueba) y equipo de seguridad (implementa y prueba la regresión) | Que una sola clave comprometida cambie la lógica o los permisos sin aviso ni consenso |
| **2. Nonce y prueba de origen en la cadena:** mover la validación de dependencias a un contrato verificador que compruebe firmas de un comité de oráculos (k de n claves registradas), guarde `ultimoNonce` por dominio y lo actualice en la misma transacción que `registrar`. | D04 rechaza el nonce repetido solo en memoria; `pruebaValida` es un atributo preparado (D02). | Equipo de integración (desarrolla) y comité (registra las claves de las fuentes) | Repetición de mensajes entre procesos y aceptación de datos de una fuente única o falsificada |

Otras condiciones para la fase empresarial: desplegar nodos en organizaciones y proveedores distintos y medir los indicadores con datos reales (no declarados); TLS y credenciales por consumidor con rotación en la RPC; y evaluar una ventana móvil de 24 h si el riesgo de concentrar 2 800 sacos alrededor de medianoche no es aceptable.
