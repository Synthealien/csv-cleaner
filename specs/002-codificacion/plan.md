# Plan 002 — Codificación del archivo
Estado: aprobado

## Archivos y responsabilidades
- js/cleaner.js: decidir la codificación y decodificar (funciones puras, sin DOM). `decodificarBytes` se mantiene sin cambios.
- js/parser.js: `parseCsvFile` usa la función nueva y completa el resultado.
- js/app.js e index.html: mostrar el aviso en la vista previa.
- tests/: tests con bytes reales.
- README.md: corregir la frase del BOM.
- Sin archivos de código nuevos.

## Funciones puras (js/cleaner.js)
- `decodificarArchivo(bytes)` -> `{ text, converted }`; lanza Error con el mensaje de RF-5 si se rechaza (RF-1, RF-2, RF-5, RF-9, RF-10).
- `tieneSecuenciaUtf8Valida(bytes)` -> boolean (archivo mixto, RF-5c).
- `decodificarWindows1252(bytes)` -> string, por bloques (RF-2).
- Constantes de texto: aviso (RF-3) y mensaje de rechazo (RF-5).

## Algoritmo (orden de decisión)
1. Algún byte 00 (`bytes.indexOf(0) !== -1`) -> rechazar (RF-10).
2. Empieza por ff fe o fe ff -> rechazar (RF-9).
3. `new TextDecoder("utf-8", { fatal: true, ignoreBOM: true })` funciona -> UTF-8, converted=false (RF-1). ignoreBOM:true conserva el BOM como hoy.
4. Empieza por ef bb bf -> rechazar (RF-5b).
5. Algún byte 81, 8d, 8f, 90 o 9d -> rechazar (RF-5a).
6. `tieneSecuenciaUtf8Valida` -> rechazar (RF-5c). Válidas (RFC 3629): c2-df + 1 cont (80-bf); e0 + a0-bf + cont; e1-ec + 2 cont; ed + 80-9f + cont; ee-ef + 2 cont; f0 + 90-bf + 2 cont; f1-f3 + 3 cont; f4 + 80-8f + 2 cont.
7. Si no -> `decodificarWindows1252`, converted=true (RF-2). Bytes 00-7f y a0-ff = su mismo código; 80-9f con tabla propia de 27 caracteres.

## Integración (js/parser.js)
- El orden actual (tamaño antes de decodificar) ya cumple RF-6.
- `parseCsvFile` llama a `decodificarArchivo`; si lanza, rechaza con ese mensaje (flujo actual).
- Si converted: `hasBom = true` (RF-8) y `encodingWarning` = texto del aviso (RF-3); si no, `encodingWarning = null`.
- La exportación ya usa `hasBom` y genera UTF-8 (RF-4, RF-7).

## Interfaz
- Elemento oculto en la vista previa; se rellena con textContent si hay `encodingWarning`; se oculta al cargar otro archivo, al volver al inicio y en errores.

## Decisiones (y alternativa descartada)
- Todo en cleaner.js: sin archivos nuevos (descartado: js/encoding.js, por AGENTS.md).
- Tabla propia de Windows-1252: igual en Node y navegador (RNF-2). Descartado: TextDecoder("windows-1252").
- Errores con throw: reutiliza el flujo actual. Descartado: objeto de error aparte.
- hasBom forzado a true en parseCsvFile: cambio mínimo. Descartado: bandera nueva en el exportador.
- `decodificarBytes` sin tocar, para no romper los 117 tests.

## Estrategia de tests (node --test, bytes reales)
- Decisión: ASCII, UTF-8 con tildes, UTF-8 con BOM, vacío; rechazos de 00, UTF-16, byte no definido, BOM UTF-8 + inválido, mixto; inválidos c0 80, ed a0 80, f4 90 80 80 no se leen como UTF-8; conversión e9->é, 80->€, a0->NBSP.
- parseCsvFile con File (si el entorno de tests lo permite): converted, hasBom true y aviso.
- Punta a punta: ANSI -> limpiar -> exportar empieza por ef bb bf, contiene c3 a9 y no ef bf bd.
- Manual: prueba_ansi.csv, archivo de 8,7 MB, comprobación de red.

## Cobertura de RF
RF-1/2/5/9/10: cleaner.js · RF-3: parser.js + app.js/index.html · RF-4/7/8: parser.js + exportador existente · RF-6: orden actual de parseCsvFile.
