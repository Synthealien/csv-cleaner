# Tareas 001 — Motor de limpieza del CSV
Estado: implementada. Spec y plan aprobados.

- [x] **T1. Carga de tests y trimCell.** RF-1, RF-2
  - Archivos: tests/cleaner.test.js, js/cleaner.js.
  - Hecho cuando: `node --test` en verde con el test mínimo que carga
    `js/cleaner.js` con `fs.readFileSync` + `eval` y con los tests de
    `trimCell` (bordes sí, espacios internos no); `node --check js/cleaner.js`
    sin errores.
- [x] **T2. limpiar.** RF-3, RF-4, RF-5, RF-12, RF-16
  - Archivos: tests/cleaner.test.js, js/cleaner.js.
  - Hecho cuando: `node --test` en verde con tests que comprueban encabezados
    aparte y en orden, primera aparición conservada, filas con distinto número
    de columnas intactas, `antes` = filas recibidas, `despues` = `antes` -
    `duplicados` y `recortadas`; `node --check js/cleaner.js` sin errores.
- [x] **T3. Saltos de línea.** RF-8, RF-17
  - Archivos: tests/cleaner.test.js, js/cleaner.js.
  - Hecho cuando: `node --test` en verde con tests de `escanearSaltos`,
    `detectarSalto` (none, CRLF, LF, mixed) y `normalizarSaltos`, con saltos
    dentro de comillas y `""`; `node --check js/cleaner.js` sin errores.
- [x] **T4. BOM y salto final.** RF-9, RF-18
  - Archivos: tests/cleaner.test.js, js/cleaner.js.
  - Hecho cuando: `node --test` en verde con tests de `tieneBom`,
    `terminaEnSalto` y `decodificarBytes` (bytes EF BB BF más "a,b" empiezan
    por BOM); `node --check js/cleaner.js` sin errores.
- [x] **T5. Parser.** RF-6, RF-7, RF-9, RF-13, RF-15, RF-17
  - Archivos: tests/parser.test.js, js/parser.js.
  - Hecho cuando: `node --test` en verde con tests de líneas vacías,
    separador detectado (y coma si hay una sola columna), BOM fuera del
    primer encabezado, MissingQuotes, texto `\r\n\r\n`, 0 bytes y solo BOM
    con RF-15, y CRLF más LF; `node --check js/parser.js` sin errores.
- [x] **T6. nombreExportado.** RF-10, RF-11, RF-14
  - Archivos: tests/exporter.test.js, js/exporter.js.
  - Hecho cuando: `node --test` en verde con tests de `.csv`, `.CSV`, sin
    extensión y `datos_cleaned`; `node --check js/exporter.js` sin errores.
- [x] **T7. textoExportado.** RF-7, RF-8, RF-9, RF-12, RF-18
  - Archivos: tests/exporter.test.js, js/exporter.js.
  - Hecho cuando: `node --test` en verde con tests de separador (coma,
    punto y coma y tabulador), CRLF y LF, BOM sí y no, salto final sí y no,
    y salto dentro de comillas; `node --check js/exporter.js` sin errores.
- [x] **T8. index.html.** RF-16
  - Archivos: index.html.
  - Hecho cuando: `grep` encuentra `js/cleaner.js` y `js/exporter.js` en
    `index.html`, `cleaner.js` va antes que `parser.js`, los cuatro `li` de
    `state-results` llevan id y no queda ningún número de ejemplo en ese bloque.
- [x] **T9. app.js.** RF-10, RF-11, RF-13, RF-15, RF-16
  - Archivos: js/app.js, index.html.
  - Hecho cuando: `node --check js/app.js` sin errores y prueba a mano con un
    CSV con duplicados, espacios y BOM: los cuatro contadores coinciden con lo
    esperado y la descarga usa el nombre nuevo; un CSV con comillas sin cerrar
    muestra el mensaje en inglés de RF-13 y un archivo vacío muestra el de
    RF-15, sin ninguna descarga en ambos casos.
- [x] **T10. Verificación manual en el móvil.** RF-9, RF-11, RNF-1
  - Archivos: MEMORY.md.
  - Hecho cuando: a mano en el móvil, la descarga termina en `_cleaned.csv`,
    `head -c 3 <ruta de descargas>/archivo.csv | od -c` devuelve `357 273 277`;
    `grep -rnE "fetch|XMLHttpRequest|WebSocket|sendBeacon" js/ index.html
    --exclude-dir=vendor` no encuentra nada; y MEMORY.md queda actualizado con
    el estado de la spec 001 y las decisiones tomadas (BOM, saltos de línea y
    huella).
- [x] **T11. Líneas vacías con comillas.** RF-3, RF-6, RF-15, RF-17
  - Archivos: tests/cleaner.test.js, tests/parser.test.js, js/cleaner.js, js/parser.js.
  - Hecho cuando: tests escritos primero y vistos en rojo; después `node --test`
    en verde (los 83 anteriores + los nuevos) con tests de: texto `a`, `""`, `b`
    (en tres líneas) -> encabezado ["a"], registros [""] y ["b"]; texto `""`,
    `a` (en dos líneas) -> encabezado [""], registro ["a"]; texto que solo
    contiene `""` -> encabezado [""] y 0 registros (no es error); líneas
    realmente vacías en medio y al final siguen ignoradas; CRLF mezclado con
    LF; "   " sigue siendo registro; LF dentro de comillas intacto;
    "\r\n\r\n" sigue dando "This file is empty."; un test que mida cómo exporta
    `textoExportado` un encabezado `[""]`; `node --check` sin errores en los
    archivos JS tocados.
- [x] **T12. Exportar celda vacía única como "".** RF-3, RF-6, RF-19
  - Archivos: tests/exporter.test.js, js/exporter.js.
  - Hecho cuando: tests escritos primero; ida y vuelta de los 5 casos medidos
    devuelve la misma entrada; celda con solo espacios y fila irregular
    cubiertas; BOM, CRLF y salto final sin cambios; `node --test` en verde (los
    92 anteriores + los nuevos); `node --check js/exporter.js` sin errores.
- [x] **T13. Registrar el error inesperado en consola.** RF-20
  - Archivos: js/app.js.
  - Hecho cuando: el diff de app.js es una sola línea nueva
    (`console.error(error);`) dentro del catch de la limpieza;
    `node --check js/app.js` sin errores; `node --test` en verde (101 tests); a
    mano en el móvil, cargar un CSV de prueba, limpiar y descargar funciona igual.
- [x] **T14. Comilla suelta en celda sin comillas.** RF-6, RF-17, RF-21
  - Archivos: js/cleaner.js, tests/cleaner.test.js, tests/parser.test.js,
    tests/exporter.test.js.
  - Hecho cuando: tests escritos primero; los 4 casos medidos dan filas limpias;
    campo entre comillas real intacto; ida y vuelta con `5" tubo`; `node --test`
    en verde (los 101 anteriores + los nuevos); `node --check js/cleaner.js` sin
    errores.
- [x] **T15. Quitar la vista temporal por hash.** (sin RF)
  - Archivos: js/app.js, AGENTS.md.
  - Hecho cuando: app.js no contiene "hash" ni "hashchange";
    `showState("initial")` se llama al cargar; `node --check js/app.js` sin
    errores; `node --test` en verde (117 tests); a mano en el móvil, la página
    abre en el estado inicial, abrir `index.html#results` también muestra el
    estado inicial, y cargar un CSV, limpiar y descargar funciona igual.