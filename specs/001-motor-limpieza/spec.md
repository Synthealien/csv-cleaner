# Spec 001 — Motor de limpieza del CSV
Estado: implementada

## Contexto y objetivo
El usuario ya puede cargar un CSV y ver una vista previa, pero el archivo sale
igual que entra: con espacios sobrantes en los bordes y con registros repetidos.
El objetivo es que la limpieza deje el archivo correcto sin perder ni alterar
datos que no debe tocar, y que el resultado se pueda descargar sin pisar el
original. La prioridad es la integridad del archivo por encima de la comodidad.

## Usuarios
- Persona que trabaja con CSV en el navegador (por ejemplo, datos de una lista
  de contactos o de ventas) y necesita un archivo limpio para abrirlo en Excel.

## Historias de usuario
- HU-1. Como usuario, quiero que se quiten los espacios sobrantes del principio
  y del final de cada celda para que los datos no fallen al buscar o filtrar.
- HU-2. Como usuario, quiero quedarme con una sola copia de cada registro
  repetido para no contar dos veces lo mismo.
- HU-3. Como usuario, quiero descargar el resultado con un nombre nuevo para no
  perder el archivo original.
- HU-4. Como usuario, quiero que el archivo limpio conserve la codificación
  (BOM), los saltos de línea y el separador del original para que se abra igual
  que el original en Excel, en los casos definidos en RF-7, RF-8 y RF-9.

## Definiciones
- **Registro**: una fila de datos, sin contar la fila de encabezados.
- **Duplicado exacto**: dos registros con los mismos valores, en el mismo orden
  y con el mismo número de columnas, comparados como texto después de aplicar
  RF-1. Dos registros que solo se diferencian en mayúsculas o en espacios
  internos NO son duplicados.
- **Primera aparición**: el registro duplicado que se conserva es el que aparece
  antes en el archivo original.
- **Celda recortada**: celda cuyo texto cambia al aplicar RF-1, incluidas las de
  la fila de encabezados. Una celda formada solo por espacios que queda vacía
  cuenta; una celda que no cambia no cuenta.

## Requisitos funcionales
- RF-1: EL SISTEMA quita del principio y del final de cada celda los espacios
  en blanco, entendidos como espacios, tabuladores y espacio de no separación
  (NBSP), incluidas las celdas de la fila de encabezados.
- RF-2: EL SISTEMA conserva sin cambios los espacios internos de cada celda.
- RF-3: EL SISTEMA mantiene la fila de encabezados separada de los registros:
  nunca la elimina y conserva su orden. Los encabezados repetidos o vacíos se
  conservan tal cual; si hay registros con más columnas que el encabezado, el
  encabezado no se amplía.
- RF-4: CUANDO dos registros son duplicados exactos, EL SISTEMA conserva la
  primera aparición y descarta las demás.
- RF-5: EL SISTEMA conserva el orden original de los registros que no se
  descartan.
- RF-6: EL SISTEMA ignora los registros sin ningún carácter y no los convierte
  en registros. Una línea que contiene solo comillas vacías ("") NO es una
  línea vacía: es un registro (o el encabezado, si es la primera línea). Los
  saltos de línea dentro de un campo entre comillas son contenido: no son
  registros vacíos y nunca se modifican.
- RF-7: EL SISTEMA conserva el separador detectado al cargar el archivo; si no
  se puede detectar (por ejemplo, una sola columna), usa la coma.
- RF-8: CUANDO todos los saltos de línea entre registros del original son
  CRLF, EL SISTEMA exporta con CRLF; CUANDO todos son LF, exporta con LF;
  CUANDO el original no tiene saltos o los tiene mezclados, exporta con LF. Los
  saltos dentro de un campo entre comillas son contenido y no se modifican.
- RF-9: SI el archivo original tiene BOM, ENTONCES EL SISTEMA añade BOM al
  archivo exportado; SI no lo tiene, ENTONCES exporta sin BOM.
  (Nota: excepción en archivos convertidos de Windows-1252, ver RF-8 de la spec 002.)
- RF-10: CUANDO el usuario pide descargar el resultado, EL SISTEMA genera un
  archivo nuevo cuyo nombre es el del original sin su extensión `.csv` (en
  mayúsculas o minúsculas) más `_cleaned.csv`; si el original no tiene extensión,
  se añade `_cleaned.csv` directamente.
- RF-11: EL SISTEMA no modifica el archivo original, y el archivo generado
  nunca tiene el mismo nombre que el original.
- RF-12: EL SISTEMA conserva cada registro con su número de columnas tal como
  viene: no rellena con celdas vacías ni recorta columnas sobrantes.
- RF-13: SI el archivo tiene comillas sin cerrar, ENTONCES EL SISTEMA no genera
  ningún archivo limpio, muestra un mensaje en inglés que indica que el archivo
  tiene comillas sin cerrar y que no se ha modificado nada, y deja el original
  intacto. Este requisito tiene prioridad sobre cualquier otro: si se cumple su
  condición, no se aplica ningún otro.
- RF-14: CUANDO el nombre del original ya termina en `_cleaned`, EL SISTEMA
  añade igualmente el sufijo (por ejemplo `datos_cleaned_cleaned.csv`).
- RF-15: SI el archivo está vacío (0 bytes, solo BOM o solo saltos de línea),
  ENTONCES EL SISTEMA muestra un mensaje en inglés indicando que el archivo
  está vacío y no genera archivo descargable.
- RF-16: CUANDO la limpieza termina correctamente, EL SISTEMA muestra en la
  pantalla de resultados cuatro números: registros antes de limpiar, registros
  después de limpiar, duplicados eliminados y celdas recortadas. Los registros
  después son siempre los registros antes menos los duplicados eliminados.
- RF-17: EL SISTEMA reconoce como fin de registro tanto CRLF como LF, aunque el
  archivo mezcle ambos, y nunca une dos registros en uno por culpa de un salto
  distinto. Los saltos dentro de un campo entre comillas siguen siendo
  contenido (RF-6).
- RF-18: CUANDO el original termina en salto de línea, EL SISTEMA exporta
  terminando en el salto que decide RF-8. CUANDO el original no termina en salto
  de línea, EL SISTEMA exporta sin salto final.
- RF-19: CUANDO un registro, o el encabezado, tiene exactamente una celda y su
  valor (ya recortado por RF-1) es vacío, EL SISTEMA lo escribe como `""` al
  exportar, para que la línea no desaparezca al volver a cargar el archivo. Esto
  aplica a cualquier registro de una sola celda, aunque el archivo tenga más
  columnas (filas irregulares, RF-12); el valor no cambia, solo cambia cómo se
  escribe. Todo lo demás se exporta igual que hoy.
- RF-20: SI la limpieza falla por un error inesperado, ENTONCES EL SISTEMA
  muestra un mensaje en inglés que indica que ha ocurrido un error inesperado y
  que no se ha modificado nada, no genera ningún archivo descargable y deja el
  original intacto. El detalle técnico del error solo se registra en la consola
  del navegador (no sale del navegador).
- RF-21: EL SISTEMA solo trata una comilla como apertura de un campo entre
  comillas cuando está al inicio de una celda; una comilla dentro de una celda
  sin comillas (por ejemplo `5" tubo`) es contenido y no cambia cómo se detectan
  los saltos de línea ni las líneas vacías.

## Requisitos no funcionales
- RNF-1: El archivo del usuario no sale del navegador en ningún momento.
- RNF-2: La limpieza no altera comas, comillas ni saltos de línea del contenido.
- RNF-3: La lógica de limpieza es independiente de la interfaz y se prueba con
  tests automáticos.
- RNF-4: La interfaz y los mensajes están en inglés; la documentación, en
  español.

## Casos límite
- Archivo vacío (0 bytes, solo BOM o solo saltos de línea): ver RF-15. Archivo
  con solo encabezados: se exporta con los encabezados, sin cambios salvo RF-1;
  el BOM se decide según RF-9.
- Archivo de una columna con una fila `""`: se conserva como registro.
- Archivo que solo contiene `""`: encabezado con una celda vacía y 0 registros;
  NO es un archivo vacío (RF-15 sigue siendo solo 0 bytes, solo BOM o solo
  saltos de línea).
- Exportar y volver a cargar un archivo debe devolver los mismos encabezados y
  registros.
- Una celda con solo espacios en un archivo de una columna queda vacía por RF-1
  y también se escribe como `""`.
- Archivo cuyo único encabezado es vacío y 0 registros: se exporta como `""`
  (no 0 bytes).
- Comillas sin cerrar: no se genera archivo y se muestra el mensaje de RF-13;
  no se limpia nada.
- Una celda formada solo por espacios queda vacía.
- Un registro cuyas celdas quedan todas vacías (por ejemplo ",") es un registro,
  no un registro vacío, y puede ser duplicado de otro igual.
- Celdas con NBSP: se recortan como cualquier otro espacio.
- Nombres de archivo con extensión `.CSV` o sin extensión: ver RF-10.
- Filas con distinto número de columnas: se conservan tal cual, sin rellenar ni
  recortar.
- BOM: se quita del primer encabezado al leer y se decide al exportar según el
  original.
- Archivo sin saltos de línea o con saltos mezclados: se exporta con LF.
- Los registros "a,b" y "a,b," son distintos (tienen distinto número de columnas)
  y no son duplicados.
- Una fila formada solo por separadores (por ejemplo ",,") NO es una línea
  vacía: es un registro y puede ser duplicado.
- Todos los registros son duplicados entre sí: se conserva uno.
- Archivo sin duplicados ni espacios sobrantes: los contadores de duplicados
  eliminados y de celdas recortadas muestran 0.
- Una comilla suelta en una celda sin comillas no altera los saltos de línea
  posteriores, con CRLF, con LF ni con líneas en blanco (RF-21).
- Dos comillas sueltas, o un número par, en una celda sin comillas se comportan
  igual que una sola: son contenido (RF-21).
- Un campo entre comillas real (por ejemplo `"a,b"` o con un salto de línea
  dentro) sigue tratándose como antes (RF-21).

## Fuera de alcance
- Detección y reparación de codificaciones no UTF-8 (se decide en otra spec).
  Limitación conocida: un archivo no UTF-8 saldrá con caracteres de reemplazo en
  las celdas afectadas; se tratará en la spec 002 (codificación).
- Mojibake (texto ya dañado dentro del archivo, "CafÃ©"): no se repara ni se
  avisa; el aviso se decide en la spec de codificación.
- Informe de reparaciones, Pro, pagos, login, base de datos y backend.
- Validar emails, fechas u otros formatos.
- Limpieza por columna o configuración de reglas por el usuario.
- Límite de tamaño de archivo: ya está implementado en el parser y no forma parte
  del motor de limpieza.
- Retorno de carro suelto (`\r` sin `\n`, típico de archivos muy antiguos) como
  fin de línea: en esta versión no se trata como salto de línea.

## Criterios de finalización
- Los requisitos funcionales RF-1 a RF-21 están cubiertos por tests automáticos
  en verde, y comprobación manual de que no se envían datos fuera del navegador
  al limpiar.
- Un CSV de prueba con duplicados, espacios sobrantes y BOM se limpia y se
  descarga con el nombre esperado, sin modificar el original.
- Con un CSV de prueba de resultado conocido, los cuatro números de la pantalla
  de resultados coinciden con lo esperado (no son los números de ejemplo
  escritos en el HTML).
- La spec está aprobada por el usuario.

## Dudas abiertas
- Ninguna por ahora.
