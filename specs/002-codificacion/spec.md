# Spec 002 — Codificación del archivo
Estado: implementada


## Contexto y objetivo
La spec 001 limpia el archivo, pero siempre lo lee como UTF-8. Con un archivo
guardado en ANSI (la codificación que suele usar Excel en español en Windows),
las letras con tilde y la ñ salen del archivo descargado como caracteres de
reemplazo (bytes `ef bf bd`) y la web no avisa. El usuario recibe un archivo
dañado sin saberlo.

El objetivo es que los archivos en Windows-1252 se lean con sus letras
correctas, que el usuario sepa cuándo ha pasado, y que la web nunca entregue
datos dañados en silencio. La prioridad sigue siendo la integridad del archivo.

Convertir a UTF-8 y añadir BOM (RF-4 y RF-8) cambia bytes del archivo, pero es
intencional: es lo que permite que Excel en Windows abra el archivo limpio con
las tildes correctas.


## Usuarios
- Persona que trabaja con CSV guardados desde Excel en Windows y necesita un
  archivo limpio sin perder tildes ni ñ.


## Historias de usuario
- HU-1. Como usuario, quiero cargar un CSV guardado en ANSI y ver mis tildes y
  mi ñ correctas, para que el archivo limpio conserve mis datos.
- HU-2. Como usuario, quiero que la web me avise cuando ha leído el archivo con
  una codificación distinta de UTF-8, para comprobar en la vista previa que se
  ve bien antes de limpiar.
- HU-3. Como usuario, quiero que la web rechace un archivo cuya codificación no
  es compatible o parece mixta, para no descargar un archivo con datos dañados.


## Definiciones
- **UTF-8 válido**: archivo cuyos bytes forman texto UTF-8 correcto según el
  estándar (RFC 3629): sin secuencias incompletas, sobrelargas, sustitutos ni
  valores por encima de U+10FFFF. Un archivo con solo caracteres ASCII es UTF-8
  válido.
- **Windows-1252**: codificación de un byte por carácter, habitual en Excel en
  español sobre Windows (a menudo llamada "ANSI"). Ejemplo: el byte `e9` es "é".
- **Byte no definido**: cada uno de los bytes `81`, `8d`, `8f`, `90` y `9d`,
  que Windows-1252 no asigna a ningún carácter.
- **Archivo convertido**: archivo que no es UTF-8 válido y se lee como
  Windows-1252 (RF-2).
- **Archivo mixto**: archivo que no es UTF-8 válido pero contiene al menos una
  secuencia UTF-8 válida de dos o más bytes (por ejemplo `c3 a9` para "é") junto
  a bytes que no forman UTF-8 válido.
- **Aviso de codificación**: mensaje en inglés que informa de que el archivo se
  ha leído como Windows-1252 (RF-3).
- **Convención de referencias**: un RF o un caso citado sin más es de esta spec;
  los de la spec 001 se citan siempre con "de la spec 001".


## Requisitos funcionales
- RF-1: CUANDO el archivo es UTF-8 válido y no contiene ningún byte `00`
  (RF-10), EL SISTEMA lo lee como UTF-8 y no muestra aviso de codificación.
- RF-2: CUANDO el archivo no es UTF-8 válido, no contiene ningún byte no
  definido, no es un archivo mixto (RF-5) y no empieza por un BOM de UTF-16
  (RF-9) ni por el de UTF-8 (RF-5), EL SISTEMA lo lee como Windows-1252: cada byte se convierte en el carácter
  que Windows-1252 le asigna (por ejemplo, `e9` pasa a "é").
- RF-3: CUANDO el archivo es un archivo convertido, EL SISTEMA muestra en la
  vista previa, antes de limpiar, el aviso en inglés "Detected non-UTF-8
  encoding; read as Windows-1252."
- RF-4: CUANDO el usuario descarga el resultado de un archivo convertido, EL
  SISTEMA exporta el archivo en UTF-8, con las mismas letras que mostró la vista
  previa.
- RF-5: SI el archivo no es UTF-8 válido y cumple al menos una de estas tres
  condiciones: (a) contiene algún byte no definido; (b) empieza por el BOM de
  UTF-8 (`ef bb bf`); (c) es un archivo mixto; ENTONCES EL SISTEMA no limpia
  nada, no genera ningún archivo descargable, muestra el mensaje en inglés
  "This file's encoding is not supported. Nothing was changed." y deja el
  original intacto. Un archivo UTF-8 válido con BOM nunca cumple esta regla
  (RF-1).
- RF-6: EL SISTEMA comprueba primero el límite de tamaño de la spec 001 (10 MB)
  y después decide la codificación, antes de cualquier otro análisis del
  contenido. Los requisitos de la spec 001 (comillas sin cerrar, archivo vacío,
  etc.) se aplican después, sobre el texto ya leído.
- RF-7: EL SISTEMA aplica a un archivo convertido las mismas reglas de limpieza,
  conteo, separador, saltos de línea y nombre de descarga de la spec 001, y
  mantiene sin cambios el comportamiento de los archivos UTF-8 válidos
  (incluido el BOM, según RF-9 de la spec 001). Las únicas excepciones son el BOM
  de los archivos convertidos (RF-8) y los archivos con bytes `00` (RF-10).
- RF-8: CUANDO el usuario descarga el resultado de un archivo convertido, EL
  SISTEMA añade BOM al archivo exportado, aunque el original no lo tuviera. Esta
  regla es una excepción a RF-9 de la spec 001 y se aplica solo a los archivos
  convertidos.
- RF-9: SI el archivo empieza por los bytes `ff fe` o `fe ff` (BOM de UTF-16),
  ENTONCES EL SISTEMA lo rechaza igual que en RF-5: no limpia nada, no genera
  ningún archivo descargable, muestra el mismo mensaje de RF-5 y deja el
  original intacto.
- RF-10: SI el archivo contiene algún byte `00`, sea o no UTF-8 válido, ENTONCES
  EL SISTEMA lo rechaza igual que en RF-5: no limpia nada, no genera ningún
  archivo descargable, muestra el mismo mensaje de RF-5 y deja el original
  intacto. Un archivo de texto en Windows-1252 nunca contiene el byte `00`.


## Requisitos no funcionales
- RNF-1: El archivo del usuario no sale del navegador en ningún momento; no se
  usa ningún servicio externo para detectar la codificación.
- RNF-2: La detección es determinista: el mismo archivo da siempre la misma
  decisión.
- RNF-3: La lógica de decisión de codificación es independiente de la interfaz
  y se prueba con tests automáticos que usan bytes reales.
- RNF-4: La interfaz y los mensajes están en inglés; la documentación, en
  español (el README, en inglés, según la constitución).


## Casos límite
- Archivo solo con ASCII: es UTF-8 válido, sin aviso (RF-1).
- Archivo UTF-8 con tildes (por ejemplo `c3 a9` para "é"): UTF-8 válido, sin
  aviso. No se confunde con Windows-1252.
- Archivo UTF-8 con BOM y contenido válido: UTF-8 válido, comportamiento de la
  spec 001.
- Archivo de prueba `prueba_ansi.csv` (José, Bogotá, María, Medellín en ANSI):
  se lee como Windows-1252, se muestra el aviso, y el archivo descargado
  empieza por el BOM (`ef bb bf`), contiene los bytes `c3 a9` para "é" y
  ningún `ef bf bd`.
- Byte `a0` en un archivo convertido: Windows-1252 lo asigna al espacio de no
  separación (NBSP), que la spec 001 (RF-1) recorta en los bordes de la celda.
- Byte `80` en un archivo convertido: es el símbolo "€".
- Archivo con una parte en UTF-8 y otra en ANSI (archivo mixto): se rechaza
  (RF-5), tenga o no letras como Á o Í; el resultado no depende del contenido.
  Nunca se lee como Windows-1252.
- Archivo que empieza por el BOM de UTF-8 (`ef bb bf`) pero tiene bytes
  inválidos más adelante: se rechaza (RF-5); nunca se lee como Windows-1252.
- Archivo con algún byte `00` (por ejemplo, un `.xlsx` o un `.zip` renombrado a
  `.csv`, o un UTF-16 sin BOM): se rechaza (RF-10), sea o no UTF-8 válido.
- Archivo UTF-16 con BOM (`ff fe` o `fe ff`): se rechaza (RF-9); nunca se lee
  como Windows-1252.
- Archivo convertido con comillas sin cerrar: manda el error de la spec 001
  (RF-13); no hay vista previa ni aviso.
- Archivo vacío o solo con BOM: es UTF-8 válido; aplica RF-15 de la spec 001.
- Archivo convertido que es un archivo de una columna, con duplicados o con
  CRLF: se limpia igual que uno UTF-8 (RF-7).


## Fuera de alcance
- Otras codificaciones (UTF-16, ISO-8859-x, Mac Roman, etc.). UTF-16 solo se
  reconoce para rechazarlo: por su BOM (RF-9) o por contener bytes `00`
  (RF-10).
- Distinguir ISO-8859-1 u otras codificaciones de un byte de Windows-1252: no se
  puede; el aviso de RF-3 afirma Windows-1252 aunque el archivo venga de otra
  codificación parecida (los bytes `80` a `9f` significan otra cosa en
  ISO-8859-1).
- Garantizar que la detección de archivos mixtos es exacta: es una heurística
  (RF-5).
- Mojibake (texto ya dañado dentro del archivo, "CafÃ©"): no se repara ni se
  avisa.
- Que el usuario elija la codificación a mano.
- Exportar en una codificación distinta de UTF-8.
- Informe de reparaciones, Pro, pagos, login, base de datos, backend y analítica.


## Criterios de finalización
- Los requisitos funcionales RF-1 a RF-10 están cubiertos por tests automáticos
  en verde (`node --test`), con bytes reales, y los 117 tests anteriores siguen
  en verde.
- Con `prueba_ansi.csv`: la vista previa muestra las tildes correctas y el
  aviso; el archivo descargado, mirado con `od -An -tx1`, empieza por
  `ef bb bf`, contiene `c3 a9` y no contiene `ef bf bd`.
- Un archivo UTF-8 con tildes se carga sin aviso y se descarga igual que antes.
- Un archivo con un byte no definido (por ejemplo `81`) muestra el error de RF-5
  y no genera descarga.
- Un archivo UTF-16 con BOM muestra el error de RF-9 y no genera descarga.
- Un archivo con un byte `00` (por ejemplo, un UTF-16 sin BOM) muestra el error
  de RF-10 y no genera descarga.
- Un archivo que empieza por `ef bb bf` y tiene un byte inválido más adelante
  muestra el error de RF-5 y no genera descarga.
- Un archivo mixto (por ejemplo `c3 a9` y un `e9` suelto) muestra el error de
  RF-5 y no genera descarga.
- Un archivo de 8,7 MB (el de la spec 001) se carga, y se decide su
  codificación, sin bloquear la página de forma apreciable.
- La spec 001 (RF-9) incluye una nota que remite a la excepción de RF-8 de esta
  spec, para que las dos specs no se contradigan.
- Comprobación manual de que no se envían datos fuera del navegador.
- La frase del README sobre el BOM queda corregida y describe con exactitud lo
  que hace la web: el BOM se conserva si el original lo traía y siempre se añade
  en los archivos convertidos de Windows-1252.
- Si se dispone de Excel, comprobación manual de que abre el archivo descargado
  de `prueba_ansi.csv` con las tildes correctas.
- La spec está aprobada por el usuario.


## Dudas abiertas
- Ninguna por ahora.
